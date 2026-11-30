import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            prompt?: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

function buildGoogleProvider(options?: { forceAccountSelect?: boolean; loginHint?: string }) {
  const p = new GoogleAuthProvider();
  GMAIL_SCOPES.forEach(scope => p.addScope(scope));
  const customParams: Record<string, string> = {};
  if (options?.forceAccountSelect) {
    customParams.prompt = 'select_account';
  }
  if (options?.loginHint) {
    customParams.login_hint = options.loginHint;
  }
  if (Object.keys(customParams).length > 0) {
    p.setCustomParameters(customParams);
  }
  return p;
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

async function waitForGisOAuth2(timeoutMs = 3000): Promise<NonNullable<NonNullable<Window['google']>['accounts']>['oauth2'] | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const oauth2 = window.google?.accounts?.oauth2;
    if (oauth2) return oauth2;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return window.google?.accounts?.oauth2 || null;
}

async function requestGisAccessToken(options: {
  prompt: string;
  hint?: string;
}): Promise<string> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) {
    throw new Error('Client OAuth Google manquant dans la configuration.');
  }

  const oauth2 = await waitForGisOAuth2(options.prompt === '' ? 2500 : 4000);
  if (!oauth2) {
    throw new Error('Service Google Identity indisponible.');
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Délai d\'autorisation Google dépassé.'));
      }
    }, options.prompt === '' ? 6000 : 60000);

    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: GMAIL_SCOPES.join(' '),
        hint: options.hint,
        prompt: options.prompt,
        callback: (resp: GisTokenResponse) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          if (resp.error || !resp.access_token) {
            reject(new Error(resp.error_description || resp.error || 'Autorisation Gmail refusée.'));
            return;
          }
          setInMemoryToken(resp.access_token, Number(resp.expires_in) || 3500);
          resolve(resp.access_token);
        },
        error_callback: (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          reject(new Error(err?.message || err?.type || 'Popup Google bloquée ou fermée.'));
        }
      });

      client.requestAccessToken({
        prompt: options.prompt,
        ...(options.hint ? { hint: options.hint } : {})
      });
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(err);
      }
    }
  });
}

export async function trySilentGmailTokenRefresh(emailHint?: string): Promise<string | null> {
  if (isTokenFresh() && cachedAccessToken) {
    return cachedAccessToken;
  }
  try {
    const token = await requestGisAccessToken({
      prompt: '',
      hint: emailHint || auth.currentUser?.email || undefined
    });
    return token;
  } catch {
    return null;
  }
}

export async function ensureValidGmailToken(): Promise<string | null> {
  if (isTokenFresh() && cachedAccessToken) {
    return cachedAccessToken;
  }
  if (auth.currentUser) {
    return trySilentGmailTokenRefresh(auth.currentUser.email || undefined);
  }
  return null;
}

export const initGmailAuth = (
  onAuthState: (state: { user: User | null; token: string | null; isRefreshing: boolean }) => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (isTokenFresh() && cachedAccessToken) {
        onAuthState({ user, token: cachedAccessToken, isRefreshing: false });
      } else if (!isSigningIn) {
        onAuthState({ user, token: null, isRefreshing: true });
        const silentToken = await trySilentGmailTokenRefresh(user.email || undefined);
        onAuthState({ user, token: silentToken, isRefreshing: false });
      }
    } else {
      setInMemoryToken(null);
      onAuthState({ user: null, token: null, isRefreshing: false });
    }
  });
};

export const googleSignInForGmail = async (options?: {
  forceAccountSelect?: boolean;
}): Promise<{ user: User | null; accessToken: string }> => {
  try {
    isSigningIn = true;
    const currentEmail = !options?.forceAccountSelect ? auth.currentUser?.email || undefined : undefined;
    const provider = buildGoogleProvider({
      forceAccountSelect: options?.forceAccountSelect,
      loginHint: currentEmail
    });

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setInMemoryToken(credential.accessToken, 3500);
        return { user: result.user, accessToken: credential.accessToken };
      }
      // Fallback to GIS token request if Firebase didn't return OAuth access token directly
      const gisToken = await requestGisAccessToken({
        prompt: options?.forceAccountSelect ? 'select_account' : '',
        hint: result.user.email || currentEmail
      });
      return { user: result.user, accessToken: gisToken };
    } catch (firebaseErr: any) {
      const code = firebaseErr?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request'
      ) {
        throw new Error('La fenêtre de connexion Google a été bloquée par votre navigateur. Veuillez autoriser les pop-ups pour ce site puis réessayer.');
      }
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Connexion Google annulée (fenêtre fermée).');
      }
      // Fallback to direct Google Identity Services popup if Firebase Auth popup hits iframe/domain issues
      if (
        code === 'auth/unauthorized-domain' ||
        code === 'auth/operation-not-supported-in-iframe' ||
        code === 'auth/internal-error'
      ) {
        const gisToken = await requestGisAccessToken({
          prompt: options?.forceAccountSelect ? 'select_account' : 'consent',
          hint: currentEmail
        });
        return { user: auth.currentUser, accessToken: gisToken };
      }
      throw firebaseErr;
    }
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
    chunkBase64(utf8ToBase64(textBody)),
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
