import nodemailer from 'nodemailer';

const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\s@"]+@[^\s@<>()[\]\\,;:\s@"]+\.[^\s@<>()[\]\\,;:\s@"]{2,}$/;

export interface SmtpStatus {
  configured: boolean;
  senderEmail: string | null;
}

export interface ServerDossierEmailPayload {
  recipients: unknown;
  subject: unknown;
  textBody: unknown;
  companyName?: unknown;
  pdfFilename: unknown;
  pdfBase64: unknown;
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const portRaw = parseInt(process.env.SMTP_PORT || '465', 10);
  const port = Number.isFinite(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 465;
  const from = (process.env.SMTP_FROM || '').trim();

  return { user, pass, host, port, from };
}

export function getSmtpStatus(): SmtpStatus {
  const { user, pass } = getSmtpConfig();
  const configured = Boolean(user && pass);
  return {
    configured,
    senderEmail: configured ? user : null
  };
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

export async function sendDossierEmailViaSmtp(payload: ServerDossierEmailPayload): Promise<{
  messageId: string;
  senderEmail: string;
}> {
  const { user, pass, host, port, from } = getSmtpConfig();
  if (!user || !pass) {
    throw new Error(
      'Envoi serveur SMTP non configuré. Veuillez définir SMTP_USER et SMTP_PASS dans les variables d\'environnement du serveur.'
    );
  }

  if (!Array.isArray(payload.recipients) || payload.recipients.length === 0 || payload.recipients.length > 20) {
    throw new Error('Veuillez fournir entre 1 et 20 adresses e-mail destinataires valides.');
  }

  const cleanRecipients: string[] = [];
  for (const item of payload.recipients) {
    if (typeof item !== 'string') {
      throw new Error('Adresse e-mail destinataire invalide.');
    }
    const email = item.trim();
    if (/[\r\n]/.test(email) || !EMAIL_REGEX.test(email) || email.length > 254) {
      throw new Error(`Adresse e-mail invalide : ${email.slice(0, 60)}`);
    }
    cleanRecipients.push(email);
  }

  if (typeof payload.subject !== 'string' || !payload.subject.trim()) {
    throw new Error('L\'objet de l\'e-mail est obligatoire.');
  }
  const cleanSubject = payload.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 300);

  if (typeof payload.textBody !== 'string' || !payload.textBody.trim()) {
    throw new Error('Le message de l\'e-mail est obligatoire.');
  }
  const cleanTextBody = payload.textBody.slice(0, 20000);

  const cleanCompanyName =
    typeof payload.companyName === 'string' && payload.companyName.trim()
      ? payload.companyName.replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
      : 'TRANSIT SCHB';

  if (typeof payload.pdfFilename !== 'string' || !payload.pdfFilename.trim()) {
    throw new Error('Nom du fichier PDF manquant.');
  }
  const rawFilename = payload.pdfFilename
    .replace(/[\r\n/\\:"*?<>|]/g, '_')
    .trim()
    .slice(0, 160);
  const cleanFilename = rawFilename.toLowerCase().endsWith('.pdf') ? rawFilename : `${rawFilename}.pdf`;

  if (typeof payload.pdfBase64 !== 'string' || !payload.pdfBase64.trim()) {
    throw new Error('Contenu PDF manquant.');
  }
  const sanitizedBase64 = payload.pdfBase64.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(sanitizedBase64)) {
    throw new Error('Format de pièce jointe PDF invalide.');
  }
  const pdfBuffer = Buffer.from(sanitizedBase64, 'base64');
  if (pdfBuffer.length < 8 || pdfBuffer.length > 8 * 1024 * 1024) {
    throw new Error('La taille du fichier PDF doit être comprise entre 8 octets et 8 Mo.');
  }
  if (!pdfBuffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Le fichier joint n\'est pas un document PDF valide.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass
    }
  });

  const safeFromHeader = from && !/[\r\n]/.test(from)
    ? from
    : `"${cleanCompanyName.replace(/"/g, '')}" <${user}>`;

  const info = await transporter.sendMail({
    from: safeFromHeader,
    to: cleanRecipients.join(', '),
    subject: cleanSubject,
    text: cleanTextBody.replace(/\r?\n/g, '\r\n'),
    html: buildFormattedEmailHtml(cleanTextBody, cleanCompanyName),
    attachments: [
      {
        filename: cleanFilename,
        content: pdfBuffer,
        contentType: 'application/pdf'
      }
    ]
  });

  return {
    messageId: info.messageId || 'sent',
    senderEmail: user
  };
}
