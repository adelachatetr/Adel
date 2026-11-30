import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

function buildGoogleProvider(options?: { forceAccountSelect?: boolean; loginHint?: string }) {
  const provider = new GoogleAuthProvider();
  GMAIL_SCOPES.forEach(scope => provider.addScope(scope));
  const customParams: Record<string, string> = {};
  if (options?.forceAccountSelect) {
    customParams.prompt = 'select_account';
  }
  if (options?.loginHint) {
    customParams.login_hint = options.loginHint;
  }
  if (Object.keys(customParams).length > 0) {
    provider.setCustomParameters(customParams);
  }
  return provider;
}

// Flag indicating an active sign-in flow
let isSigningIn = false;
// In-memory cache ONLY (never persisted to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

function setInMemoryToken(token: string | null, expiresInSeconds = 3500) {
  cachedAccessToken = token;
  tokenExpiresAt = token ? Date.now() + Math.max(60, expiresInSeconds - 120) * 1000 : 0;
}

function isTokenFresh(): boolean {
  return Boolean(cachedAccessToken) && Date.now() < tokenExpiresAt;
}

export const initGmailAuth = (
  onAuthState: (state: { user: User | null; token: string | null }) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (isTokenFresh() && cachedAccessToken) {
        onAuthState({ user, token: cachedAccessToken });
      } else if (!isSigningIn) {
        setInMemoryToken(null);
        onAuthState({ user, token: null });
      }
    } else {
      setInMemoryToken(null);
      onAuthState({ user: null, token: null });
    }
  });
};

export const googleSignInForGmail = async (options?: {
  forceAccountSelect?: boolean;
}): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const currentEmail = !options?.forceAccountSelect ? auth.currentUser?.email || undefined : undefined;
    const provider = buildGoogleProvider({
      forceAccountSelect: options?.forceAccountSelect,
      loginHint: currentEmail
    });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Impossible d\'obtenir le jeton d\'autorisation Gmail depuis Firebase Auth.');
    }

    setInMemoryToken(credential.accessToken, 3500);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/popup-blocked') {
      throw new Error('La fenêtre Google a été bloquée par le navigateur. Veuillez autoriser les fenêtres pop-up pour ce site puis réessayer.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Connexion Google annulée (fenêtre fermée).');
    }
    if (code === 'auth/unauthorized-domain' || String(err?.message || '').includes('unauthorized-domain')) {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'ce domaine';
      throw new Error(
        `Le domaine actuel (${currentHost}) n'est pas autorisé dans Firebase Authentication (projet ${firebaseConfig.projectId}). Ajoutez « ${currentHost} » dans Firebase Console > Authentication > Paramètres > Domaines autorisés, ou utilisez le lien de l'application AI Studio.`
      );
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const getGmailAccessToken = (): string | null => (isTokenFresh() ? cachedAccessToken : null);

export const getCurrentGmailUser = (): User | null => auth.currentUser;

export const signOutGmail = async (): Promise<void> => {
  setInMemoryToken(null);
  await auth.signOut();
};

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return uint8ArrayToBase64(bytes);
}

function utf8ToBase64Url(str: string): string {
  return utf8ToBase64(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function chunkBase64(b64: string, lineLength = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += lineLength) {
    lines.push(b64.slice(i, i + lineLength));
  }
  return lines.join('\r\n');
}

function encodeMimeHeaderUtf8(value: string): string {
  return `=?UTF-8?B?${utf8ToBase64(value)}?=`;
}

export interface SendDossierPdfEmailParams {
  accessToken: string;
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  pdfFilename: string;
  pdfBytes: Uint8Array;
}

export async function sendDossierPdfViaGmail(params: SendDossierPdfEmailParams): Promise<{ id: string }> {
  const { accessToken, to, subject, textBody, htmlBody, pdfFilename, pdfBytes } = params;

  const mixedBoundary = `----=_Part_Mixed_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const altBoundary = `----=_Part_Alt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const safeFilename = pdfFilename.replace(/["\r\n]/g, '_');
  const pdfBase64 = chunkBase64(uint8ArrayToBase64(pdfBytes));

  const mimeLines = [
    `To: ${to}`,
    `Subject: ${encodeMimeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,
    '',
    `--${mixedBoundary}`,
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    '',
    `--${altBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    chunkBase64(utf8ToBase64(textBody.replace(/\r?\n/g, '\r\n'))),
    '',
    `--${altBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    chunkBase64(utf8ToBase64(htmlBody)),
    '',
    `--${altBoundary}--`,
    '',
    `--${mixedBoundary}`,
    `Content-Type: application/pdf; name="${safeFilename}"`,
    `Content-Disposition: attachment; filename="${safeFilename}"`,
    'Content-Transfer-Encoding: base64',
    '',
    pdfBase64,
    '',
    `--${mixedBoundary}--`,
    ''
  ];

  const rawMime = mimeLines.join('\r\n');
  const raw = utf8ToBase64Url(rawMime);

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw })
  });

  if (response.status === 401 || response.status === 403) {
    setInMemoryToken(null);
    throw new Error('Votre session Google Gmail a expiré ou les autorisations d\'envoi sont manquantes. Veuillez vous reconnecter avec Google.');
  }

  if (!response.ok) {
    let detail = `Erreur Gmail (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  const result = await response.json();
  return { id: result.id };
}

export interface SmtpEmailStatus {
  configured: boolean;
  senderEmail: string | null;
}

export async function fetchServerEmailStatus(): Promise<SmtpEmailStatus> {
  try {
    const res = await fetch(`/api/email/status?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'X-Action-Path': '/api/email/status'
      }
    });
    if (!res.ok) {
      return { configured: false, senderEmail: null };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { configured: false, senderEmail: null };
    }
    const data = await res.json();
    return {
      configured: Boolean(data?.configured),
      senderEmail: typeof data?.senderEmail === 'string' ? data.senderEmail : null
    };
  } catch {
    return { configured: false, senderEmail: null };
  }
}

export interface SendDossierPdfServerSmtpParams {
  recipients: string[];
  subject: string;
  textBody: string;
  companyName: string;
  pdfFilename: string;
  pdfBytes: Uint8Array;
}

export async function sendDossierPdfViaServerSmtp(
  params: SendDossierPdfServerSmtpParams
): Promise<{ id: string; senderEmail: string }> {
  const pdfBase64 = uint8ArrayToBase64(params.pdfBytes);
  const response = await fetch('/api/email/send-dossier', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Action-Path': '/api/email/send-dossier'
    },
    body: JSON.stringify({
      recipients: params.recipients,
      subject: params.subject,
      textBody: params.textBody,
      companyName: params.companyName,
      pdfFilename: params.pdfFilename,
      pdfBase64
    })
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Le serveur d\'envoi e-mail n\'a pas répondu au format attendu.');
  }

  const data = await response.json();
  if (!response.ok || !data?.success) {
    throw new Error(data?.error || `Erreur serveur lors de l'envoi (${response.status}).`);
  }

  return {
    id: data.messageId || 'sent',
    senderEmail: data.senderEmail || ''
  };
}

