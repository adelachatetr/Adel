import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Mail,
  Send,
  X,
  FileText,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  ShieldCheck
} from 'lucide-react';
import { User } from 'firebase/auth';
import { TransitDossier, TransitCheque } from '../types/transit';
import { formatAmount, formatEuroAmount, formatShortDate } from '../utils/storage';
import { generateDossierRecapPdf } from '../utils/dossierPdfGenerator';
import {
  RecipientEmailsInput,
  isValidEmailAddress,
  parseEmailListString
} from './RecipientEmailsInput';
import {
  getGmailAccessToken,
  getCurrentGmailUser,
  googleSignInForGmail,
  sendDossierPdfViaGmail,
  sendDossierPdfViaServerSmtp,
  signOutGmail,
  SmtpEmailStatus
} from '../utils/gmailAuth';

interface DossierReceptionEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: TransitDossier | null;
  cheques: TransitCheque[];
  companyName: string;
  agencyCity: string;
  agencyPhone: string;
  selectedCurrency: string;
  defaultRecipientEmail?: string;
  gmailUser: User | null;
  gmailToken: string | null;
  smtpStatus?: SmtpEmailStatus;
  onGmailAuthUpdated: (user: User | null, token: string | null) => void;
  onEmailSentSuccess: (recipient: string, dossier: TransitDossier) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatEmailLineHtml(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  const trimmed = escaped.trim();

  if (trimmed.startsWith('- ')) {
    const body = trimmed.slice(2);
    const formattedParts = body.split(/\s+\|\s+/).map((part, idx) => {
      const prefix = idx === 0 ? '- ' : '';
      const colonIdx = part.indexOf(':');
      if (colonIdx > 0) {
        return `<strong>${prefix}${part.slice(0, colonIdx + 1)}</strong>${part.slice(colonIdx + 1)}`;
      }
      return `${prefix}${part}`;
    });
    return formattedParts.join(' &nbsp;|&nbsp; ');
  }

  return escaped;
}

function buildFormattedEmailHtml(fullTextBody: string, companyName: string): string {
  const paragraphs = fullTextBody
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);

  const htmlParagraphs = paragraphs.map((paragraph, index) => {
    const linesHtml = paragraph
      .split('\n')
      .map(line => formatEmailLineHtml(line))
      .join('<br/>');
    const marginBottom = index === paragraphs.length - 1 ? '0' : '13px';
    return `<p style="margin: 0 0 ${marginBottom} 0; font-size: 13px; line-height: 1.5; color: #0f172a;">${linesHtml}</p>`;
  });

  return `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.5; max-width: 680px; margin: 0;">
      <div style="background-color: #0e7490; color: #ffffff; padding: 14px 18px; border-radius: 8px 8px 0 0;">
        <div style="font-size: 14px; font-weight: 700; letter-spacing: 0.4px; margin: 0 0 2px 0;">${escapeHtml(companyName)} &middot; GROUPE GICA</div>
        <div style="font-size: 12px; color: #e0f2fe; margin: 0;">Fiche R&eacute;capitulative &amp; &Eacute;tat de D&eacute;bours du Dossier de Transit</div>
      </div>
      <div style="border: 1px solid #cbd5e1; border-top: none; padding: 16px 18px; border-radius: 0 0 8px 8px; background-color: #ffffff;">
        ${htmlParagraphs.join('\n        ')}
      </div>
    </div>
  `.trim();
}

export const DossierReceptionEmailModal: React.FC<DossierReceptionEmailModalProps> = ({
  isOpen,
  onClose,
  dossier,
  cheques,
  companyName,
  agencyCity,
  agencyPhone,
  selectedCurrency,
  defaultRecipientEmail,
  gmailUser,
  gmailToken,
  smtpStatus,
  onGmailAuthUpdated,
  onEmailSentSuccess
}) => {
  const [recipientEmails, setRecipientEmails] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generatedPdf = useMemo(() => {
    if (!isOpen || !dossier) return null;
    return generateDossierRecapPdf({
      dossier,
      cheques,
      companyName,
      agencyCity,
      agencyPhone,
      selectedCurrency,
      customNotes
    });
  }, [isOpen, dossier, cheques, companyName, agencyCity, agencyPhone, selectedCurrency, customNotes]);

  useEffect(() => {
    return () => {
      if (generatedPdf?.objectUrl) {
        URL.revokeObjectURL(generatedPdf.objectUrl);
      }
    };
  }, [generatedPdf]);

  useEffect(() => {
    if (!isOpen || !dossier) return;
    setErrorMsg(null);
    setCustomNotes('');

    const dossierRecipients = dossier.recipientEmails && dossier.recipientEmails.length > 0
      ? dossier.recipientEmails
      : parseEmailListString(defaultRecipientEmail || gmailUser?.email || 'adelachatetr@gmail.com');
    setRecipientEmails(
      dossierRecipients.length > 0 ? dossierRecipients : ['adelachatetr@gmail.com']
    );

    const rcpPart = dossier.rcpNumber ? ` | N° RCP : ${dossier.rcpNumber}` : '';
    const recDatePart = dossier.receptionDate ? formatShortDate(dossier.receptionDate) : 'Aujourd\'hui';

    setSubject(
      `[TRANSIT SCHB] Dossier Réceptionné - ${dossier.dossierNumber} (${dossier.clientName})${rcpPart}`
    );

    const attachedCount = cheques.filter(
      c => c.dossierNumber.toLowerCase() === dossier.dossierNumber.toLowerCase()
    ).length;

    const totalDebours = cheques
      .filter(
        c =>
          c.dossierNumber.toLowerCase() === dossier.dossierNumber.toLowerCase() &&
          c.direction === 'EMIS' &&
          c.status !== 'ANNULE'
      )
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    setMessageBody(
      [
        'Bonjour,',
        '',
        `Le dossier de transit ci-dessous vient de passer au statut « Réceptionné » :`,
        `- Fournisseur : ${dossier.dossierNumber}`,
        `- N° BC / CNT : ${dossier.clientName}`,
        `- Facture Commerciale N° : ${(dossier.blNumber || '').toUpperCase()}`,
        `- Montant BC EURO : ${dossier.bcAmountEur !== undefined ? formatEuroAmount(dossier.bcAmountEur).replace(/[\u00A0\u202F]/g, ' ') : 'Non renseigné'}`,
        `- Date de réception du dossier (Magasin) : ${recDatePart}`,
        `- N° RCP : ${dossier.rcpNumber || 'Non renseigné'}`,
        `- Port / Aéroport : ${dossier.portOfDischarge}`,
        `- Chèques rattachés : ${attachedCount} | Total Débours Émis : ${formatAmount(totalDebours, selectedCurrency).replace(/[\u00A0\u202F]/g, ' ')}`,
        '',
        'Veuillez trouver en pièce jointe la FICHE RÉCAPITULATIVE & ÉTAT DE DÉBOURS DU DOSSIER DE TRANSIT au format PDF.',
        '',
        'Cordialement,',
        `${companyName} · Service Transit, Douane & Suivi des Débours`
      ].join('\n')
    );
  }, [isOpen, dossier, defaultRecipientEmail, gmailUser?.email, cheques, selectedCurrency, companyName]);

  if (!isOpen || !dossier || !generatedPdf) return null;

  const useServerSmtp = Boolean(smtpStatus?.configured);
  const activeToken = gmailToken || getGmailAccessToken();
  const activeUser = gmailUser || getCurrentGmailUser();
  const needsAuth = !useServerSmtp && !activeToken;

  const handleGoogleLogin = async (forceSelect = false) => {
    setErrorMsg(null);
    setIsLoggingIn(true);
    try {
      const { user, accessToken } = await googleSignInForGmail({ forceAccountSelect: forceSelect });
      onGmailAuthUpdated(user, accessToken);
      if (recipientEmails.length === 0 && user?.email) {
        setRecipientEmails([user.email]);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.code === 'auth/popup-closed-by-user'
          ? 'Connexion Google annulée. Veuillez autoriser la fenêtre Google pour envoyer le PDF.'
          : err?.message || 'Échec de la connexion avec Google.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    setErrorMsg(null);
    await signOutGmail();
    onGmailAuthUpdated(null, null);
    await handleGoogleLogin(true);
  };

  const handleDownloadPdf = () => {
    const link = document.createElement('a');
    link.href = generatedPdf.objectUrl;
    link.download = generatedPdf.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirmAndSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const recipients = recipientEmails
      .map(s => s.trim())
      .filter(Boolean);

    if (recipients.length === 0 || recipients.some(r => !isValidEmailAddress(r))) {
      setErrorMsg('Veuillez saisir et ajouter au moins une adresse e-mail de destinataire valide.');
      return;
    }

    const tokenToUse = activeToken || getGmailAccessToken();
    if (!useServerSmtp && !tokenToUse) {
      setErrorMsg('Veuillez d\'abord vous connecter avec Google pour envoyer cet e-mail.');
      return;
    }

    setIsSending(true);
    try {
      const fullTextBody = customNotes.trim()
        ? `${messageBody}\n\nObservation : ${customNotes.trim()}`
        : messageBody;

      if (useServerSmtp) {
        await sendDossierPdfViaServerSmtp({
          recipients,
          subject: subject.trim(),
          textBody: fullTextBody,
          companyName,
          pdfFilename: generatedPdf.filename,
          pdfBytes: generatedPdf.uint8Array
        });
      } else {
        const htmlBody = buildFormattedEmailHtml(fullTextBody, companyName);

        await sendDossierPdfViaGmail({
          accessToken: tokenToUse!,
          to: recipients.join(', '),
          subject: subject.trim(),
          textBody: fullTextBody,
          htmlBody,
          pdfFilename: generatedPdf.filename,
          pdfBytes: generatedPdf.uint8Array
        });
      }

      onEmailSentSuccess(recipients.join(', '), dossier);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Erreur lors de l\'envoi de l\'e-mail via Gmail.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('expiré') || msg.toLowerCase().includes('reconnecter')) {
        onGmailAuthUpdated(activeUser, null);
      }
    } finally {
      setIsSending(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto backdrop-blur-xs">
      <div className="bg-white border border-slate-300 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-indigo-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-xs">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Confirmation d&apos;envoi PDF par Gmail — Dossier Réceptionné
              </h2>
              <p className="text-xs text-slate-600 font-medium">
                {dossier.dossierNumber} · N° BC/CNT : <span className="font-mono font-bold text-indigo-900">{dossier.clientName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleConfirmAndSend} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Summary Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-indigo-900 font-bold">
                <FileText className="h-4 w-4 text-indigo-700 shrink-0" />
                <span>FICHE RÉCAPITULATIVE &amp; ÉTAT DE DÉBOURS (PDF)</span>
              </div>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[11px] transition-colors cursor-pointer shadow-2xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Télécharger / Vérifier le PDF</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-200/80 text-[11px]">
              <div>
                <span className="text-slate-500 block">Date réception (Magasin)</span>
                <strong className="font-mono text-slate-900">
                  {dossier.receptionDate ? formatShortDate(dossier.receptionDate) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">N° RCP</span>
                <strong className="font-mono text-slate-900">{dossier.rcpNumber || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Chèques joints</span>
                <strong className="font-mono text-slate-900">{generatedPdf.attachedChequesCount} chèque(s)</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Total Débours</span>
                <strong className="font-mono text-slate-900">
                  {formatAmount(generatedPdf.totalDebourseDossier, selectedCurrency)}
                </strong>
              </div>
            </div>

            <div className="text-[11px] text-slate-600 font-mono bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 truncate">
              Pièce jointe : <strong className="text-slate-900">{generatedPdf.filename}</strong>
            </div>
          </div>

          {/* Email Sender / Auth Section */}
          <div className={`p-3.5 rounded-xl border ${
            needsAuth
              ? 'bg-amber-50/80 border-amber-300'
              : 'bg-emerald-50/70 border-emerald-300'
          }`}>
            {useServerSmtp ? (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    Envoi permanent actif (Serveur SMTP) :{' '}
                    <strong className="font-mono">{smtpStatus?.senderEmail || 'Configuré'}</strong>
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-800">
                  Aucune reconnexion Google requise
                </span>
              </div>
            ) : needsAuth ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>
                      {activeUser?.email
                        ? `Autorisation Gmail pour ${activeUser.email}`
                        : 'Connexion Google requise pour envoyer via Gmail'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    La connexion Google navigateur reste valide tant que l&apos;onglet reste ouvert. Pour un envoi permanent sans reconnexion, configurez <code className="font-mono">SMTP_USER</code> et <code className="font-mono">SMTP_PASS</code> sur le serveur.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleGoogleLogin(false)}
                  disabled={isLoggingIn}
                  className="gsi-material-button shrink-0 inline-flex items-center justify-center bg-white hover:bg-slate-50 border border-[#747775] text-[#1f1f1f] rounded-full px-4 h-10 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper flex items-center gap-2.5">
                    <div className="gsi-material-button-icon w-[18px] h-[18px] shrink-0">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        className="w-full h-full block"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents font-semibold text-xs whitespace-nowrap">
                      {isLoggingIn ? 'Connexion...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    Compte Google connecté :{' '}
                    <strong className="font-mono">{activeUser?.email || 'Autorisé'}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchGoogleAccount}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-semibold cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Changer de compte</span>
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-semibold flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Email Fields */}
          <div className="space-y-3">
            <RecipientEmailsInput
              emails={recipientEmails}
              onChange={setRecipientEmails}
              required
              label="Adresse(s) e-mail du / des destinataire(s)"
              placeholder="Saisir un e-mail puis Entrée ou + Ajouter (ex: adelachatetr@gmail.com)"
              helperText="Vous pouvez ajouter un ou plusieurs destinataires. Appuyez sur Entrée, virgule (,) ou cliquez sur + Ajouter."
            />

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Objet de l&apos;e-mail <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={e => setSubject(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Observation additionnelle dans le PDF (optionnelle) :
              </label>
              <input
                type="text"
                value={customNotes}
                onChange={e => setCustomNotes(e.target.value)}
                placeholder="ex: Dossier complet réceptionné et transmis avec N° RCP..."
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">Message :</label>
              <textarea
                rows={11}
                value={messageBody}
                onChange={e => setMessageBody(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-800 font-sans leading-relaxed focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-slate-500">
              L&apos;envoi ne s&apos;effectue qu&apos;après votre confirmation explicite.
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSending}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSending || needsAuth}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl flex items-center gap-1.5 shadow-md shadow-indigo-600/25 cursor-pointer transition-all"
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Envoi en cours...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>{useServerSmtp ? 'Confirmer et Envoyer' : 'Confirmer et Envoyer par Gmail'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
