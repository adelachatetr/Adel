import { jsPDF } from 'jspdf';
import { TransitDossier, TransitCheque } from '../types/transit';
import {
  CATEGORY_LABELS,
  CHEQUE_NATURE_LABELS,
  DOSSIER_STATUS_CONFIG,
  STATUS_CONFIG,
  formatShortDate
} from './storage';
import { GICA_LOGO_BASE64 } from '../data/logoData';

export interface GeneratedDossierPdf {
  blob: Blob;
  uint8Array: Uint8Array;
  filename: string;
  objectUrl: string;
  totalDebourseDossier: number;
  totalProvisionsDossier: number;
  balanceDossier: number;
  attachedChequesCount: number;
}

function pdfSafe(text?: string | number | null): string {
  if (text === undefined || text === null) return '';
  return String(text)
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/€/g, 'EUR')
    .replace(/•|·/g, '|');
}

function formatPdfMoney(amount: number, currency: string): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
    .format(safe)
    .replace(/[\u00A0\u202F]/g, ' ');
  return `${formatted} ${pdfSafe(currency)}`;
}

function sanitizeFilenameSegment(val: string): string {
  return (val || 'DOSSIER')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'DOSSIER';
}

export function generateDossierRecapPdf(params: {
  dossier: TransitDossier;
  cheques: TransitCheque[];
  companyName: string;
  agencyCity: string;
  agencyPhone: string;
  selectedCurrency: string;
  customNotes?: string;
}): GeneratedDossierPdf {
  const {
    dossier,
    cheques,
    companyName,
    agencyCity,
    agencyPhone,
    selectedCurrency,
    customNotes
  } = params;

  const attachedCheques = cheques.filter(
    c => c.dossierNumber.toLowerCase() === dossier.dossierNumber.toLowerCase()
  );

  const totalDebourseDossier = attachedCheques
    .filter(c => c.direction === 'EMIS' && c.status !== 'ANNULE')
    .reduce((sum, c) => {
      const val = typeof c.amount === 'number' ? c.amount : parseFloat(String(c.amount).replace(/[^0-9.-]+/g, ''));
      return sum + (isNaN(val) ? 0 : val);
    }, 0);

  const totalProvisionsDossier = (Number(dossier.totalProvisionsReceived) || 0) + attachedCheques
    .filter(c => c.direction === 'RECU' && c.status !== 'ANNULE')
    .reduce((sum, c) => {
      const val = typeof c.amount === 'number' ? c.amount : parseFloat(String(c.amount).replace(/[^0-9.-]+/g, ''));
      return sum + (isNaN(val) ? 0 : val);
    }, 0);

  const balanceDossier = totalProvisionsDossier - totalDebourseDossier;

  const statusCfg = DOSSIER_STATUS_CONFIG[dossier.status] || {
    label: dossier.status
  };

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 12;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 14;
    }
  };

  // ==================== HEADER ====================
  try {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y, 18, 13, 1.5, 1.5, 'FD');
    doc.addImage(GICA_LOGO_BASE64, 'PNG', margin + 1, y + 1, 16, 11);
  } catch {
    // fallback if logo fails to render
  }

  const textStartX = margin + 21;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(companyName).toUpperCase(), textStartX, y + 4.5);

  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text("GROUPE INDUSTRIEL DES CIMENTS D'ALGÉRIE (GICA) | FILIALE SCHB", textStartX, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Service Transit, Douane & Suivi des Débours', textStartX, y + 12);
  doc.text(pdfSafe(`${agencyCity} | Tél : ${agencyPhone}`), textStartX, y + 15.5);

  // Right header metadata box
  const rightX = pageWidth - margin;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  const badgeText = pdfSafe(`Fournisseur : ${dossier.dossierNumber}`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const badgeWidth = Math.min(72, Math.max(46, doc.getTextWidth(badgeText) + 6));
  doc.roundedRect(rightX - badgeWidth, y, badgeWidth, 6.5, 1, 1, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.text(badgeText, rightX - 3, y + 4.4, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const printDate = new Date().toISOString().slice(0, 10);
  doc.text(`Édité le : ${formatShortDate(printDate)}`, rightX, y + 10.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(21, 94, 117);
  doc.text('Réalisé par : NOUI ADEL', rightX, y + 14.5, { align: 'right' });

  y += 18;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // ==================== DOCUMENT TITLE ====================
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'FICHE RÉCAPITULATIVE & ÉTAT DE DÉBOURS DU DOSSIER DE TRANSIT',
    pageWidth / 2,
    y + 5.3,
    { align: 'center' }
  );
  y += 11;

  const bcEurStr = dossier.bcAmountEur !== undefined
    ? formatPdfMoney(dossier.bcAmountEur, 'EUR')
    : 'Non renseigné';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);
  const subtitleText = pdfSafe(
    `N° BC/CNT : ${dossier.clientName}   |   Fournisseur : ${dossier.dossierNumber}   |   Statut : ${statusCfg.label}   |   Montant BC EURO : ${bcEurStr}`
  );
  const subtitleLines = doc.splitTextToSize(subtitleText, contentWidth);
  doc.text(subtitleLines, pageWidth / 2, y, { align: 'center' });
  y += subtitleLines.length * 4 + 2;

  // ==================== DOSSIER INFORMATION GRID ====================
  const packagingLabel = dossier.containerUnit === 'CAISSE'
    ? 'Caisses Déclarées'
    : dossier.containerUnit === 'PALETTES'
      ? 'Palettes Déclarées'
      : 'Conteneurs Déclarés';
  const packagingValue = `${dossier.containerCount} ${
    dossier.containerUnit === 'CAISSE'
      ? 'caisse(s)'
      : dossier.containerUnit === 'PALETTES'
        ? 'palette(s)'
        : 'conteneur(s)'
  }`;

  const infoItems: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'FACTURE COMMERCIALE N°', value: (dossier.blNumber || '').toUpperCase() || '-' },
    { label: 'NATURE DE DEMANDE', value: dossier.demandNature || 'B/C' },
    { label: 'PORT / AÉROPORT DÉBARQ.', value: dossier.portOfDischarge || '-' },
    { label: 'MODE DE LIVRAISON', value: dossier.deliveryMode || dossier.vesselName || 'Non spécifié' },
    { label: packagingLabel.toUpperCase(), value: packagingValue },
    { label: '1. DATE ACCOSTAGE NAVIRE', value: dossier.berthingDate ? formatShortDate(dossier.berthingDate) : 'En attente' },
    { label: '2. DATE REÇU DOSSIER (BANQUE)', value: dossier.bankReceptionDate ? formatShortDate(dossier.bankReceptionDate) : 'En attente' },
    { label: '3. DATE REMISE TRANSITAIRE', value: dossier.forwarderHandoverDate ? formatShortDate(dossier.forwarderHandoverDate) : 'En attente' },
    { label: '4. DATE DÉCLARATION TRANS.', value: dossier.forwarderDeclarationDate ? formatShortDate(dossier.forwarderDeclarationDate) : 'En attente' },
    { label: 'DATE RÉCEPTION DOSSIER (MAGASIN)', value: dossier.receptionDate ? formatShortDate(dossier.receptionDate) : 'Non saisie', highlight: true },
    { label: 'N° RCP', value: dossier.rcpNumber ? dossier.rcpNumber : 'Non saisi', highlight: true },
    { label: 'DÉSIGNATION MARCHANDISES', value: dossier.goodsDescription || '-' }
  ];

  const cols = 4;
  const cellW = contentWidth / cols;
  const rowsCount = Math.ceil(infoItems.length / cols);
  const rowHeight = 11.5;
  const gridHeight = rowsCount * rowHeight + 4;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, gridHeight, 2, 2, 'FD');

  infoItems.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = margin + 3 + col * cellW;
    const cy = y + 4.5 + row * rowHeight;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe(item.label), cx, cy);

    doc.setFont('helvetica', item.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(item.highlight ? 49 : 15, item.highlight ? 46 : 23, item.highlight ? 129 : 42);
    const valLines = doc.splitTextToSize(pdfSafe(item.value), cellW - 5);
    doc.text(valLines.slice(0, 2), cx, cy + 4);
  });

  y += gridHeight + 4;

  // ==================== FINANCIAL SUMMARY CARDS ====================
  const cardGap = 3;
  const cardW = (contentWidth - cardGap * 2) / 3;
  const cardH = 14;

  const summaryCards = [
    {
      title: 'TOTAL DÉBOURS ÉMIS',
      value: formatPdfMoney(totalDebourseDossier, selectedCurrency),
      fill: [248, 250, 252] as [number, number, number],
      border: [203, 213, 225] as [number, number, number],
      titleColor: [100, 116, 139] as [number, number, number],
      valueColor: [15, 23, 42] as [number, number, number]
    },
    {
      title: 'AVANCES CLIENT REÇUES',
      value: formatPdfMoney(totalProvisionsDossier, selectedCurrency),
      fill: [236, 253, 245] as [number, number, number],
      border: [167, 243, 208] as [number, number, number],
      titleColor: [6, 95, 70] as [number, number, number],
      valueColor: [6, 78, 59] as [number, number, number]
    },
    {
      title: 'SOLDE NET DOSSIER',
      value: `${balanceDossier >= 0 ? '+' : ''}${formatPdfMoney(balanceDossier, selectedCurrency)}`,
      fill: (balanceDossier >= 0 ? [240, 253, 250] : [255, 241, 242]) as [number, number, number],
      border: (balanceDossier >= 0 ? [153, 246, 228] : [254, 205, 211]) as [number, number, number],
      titleColor: [71, 85, 105] as [number, number, number],
      valueColor: (balanceDossier >= 0 ? [17, 94, 89] : [159, 18, 57]) as [number, number, number]
    }
  ];

  summaryCards.forEach((card, i) => {
    const cx = margin + i * (cardW + cardGap);
    doc.setFillColor(...card.fill);
    doc.setDrawColor(...card.border);
    doc.roundedRect(cx, y, cardW, cardH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...card.titleColor);
    doc.text(card.title, cx + 3, y + 4.8);

    doc.setFontSize(9.5);
    doc.setTextColor(...card.valueColor);
    doc.text(card.value, cx + 3, y + 10.8);
  });

  y += cardH + 6;

  // ==================== ATTACHED CHEQUES TABLE ====================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(`CHÈQUES RATTACHÉS À CE DOSSIER (${attachedCheques.length})`, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tous montants en ${pdfSafe(selectedCurrency)}`, pageWidth - margin, y, { align: 'right' });
  y += 2.5;

  const colWidths = [8, 34, 42, 30, 24, 24, 24]; // Total = 186mm (contentWidth = 186mm)
  const headers = ['N°', 'Nature & Banque', 'Nature Dépense', 'Bénéficiaire', 'Coursier', 'Statut', 'Montant'];

  const drawTableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.35);
    doc.rect(margin, y, contentWidth, 7.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(30, 41, 59);

    let x = margin;
    headers.forEach((h, idx) => {
      const w = colWidths[idx];
      if (idx === headers.length - 1) {
        doc.text(h, x + w - 2, y + 4.9, { align: 'right' });
      } else {
        doc.text(h, x + 1.5, y + 4.9);
      }
      x += w;
    });
    y += 7.5;
  };

  drawTableHeader();

  if (attachedCheques.length === 0) {
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentWidth, 12);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      "Aucun chèque de débours n'a encore été émis ou enregistré pour ce dossier.",
      pageWidth / 2,
      y + 7.2,
      { align: 'center' }
    );
    y += 12;
  } else {
    attachedCheques.forEach((chq, idx) => {
      const cat = CATEGORY_LABELS[chq.category];
      const chqStatusCfg = STATUS_CONFIG[chq.status] || STATUS_CONFIG.BROUILLON;
      const natureLabel = CHEQUE_NATURE_LABELS[chq.chequeNature || 'ORDINAIRE']?.label || 'Chèque Ordinaire';
      const isBlankPending = chq.chequeNature === 'A_BLANC' && chq.amount === 0;

      const col1Lines = [String(idx + 1)];
      const col2Lines = [
        ...doc.splitTextToSize(pdfSafe(natureLabel), colWidths[1] - 3),
        ...doc.splitTextToSize(pdfSafe(chq.chequeNumber), colWidths[1] - 3),
        ...doc.splitTextToSize(pdfSafe(chq.bankName), colWidths[1] - 3)
      ];
      const expenseParts = [pdfSafe(cat?.label || chq.category)];
      if (chq.expenseNature) expenseParts.push(pdfSafe(chq.expenseNature));
      if (chq.containerInfo?.containerNumbers?.length) {
        expenseParts.push(pdfSafe(`Conteneurs: ${chq.containerInfo.containerNumbers.join(', ')}`));
      }
      const col3Lines = expenseParts.flatMap(p => doc.splitTextToSize(p, colWidths[2] - 3));
      const col4Lines = doc.splitTextToSize(pdfSafe(chq.beneficiary), colWidths[3] - 3);
      const col5Lines = doc.splitTextToSize(pdfSafe(chq.coursierName || 'Non assigné'), colWidths[4] - 3);
      const col6Lines = doc.splitTextToSize(pdfSafe(chqStatusCfg.label), colWidths[5] - 3);
      const amountStr = isBlankPending
        ? `0,00 ${pdfSafe(chq.currency)}`
        : formatPdfMoney(chq.amount, chq.currency);

      const maxLines = Math.max(
        col1Lines.length,
        col2Lines.length,
        col3Lines.length,
        col4Lines.length,
        col5Lines.length,
        col6Lines.length,
        1
      );
      const rowH = Math.max(8, maxLines * 3.2 + 3.2);

      if (y + rowH > pageHeight - 25) {
        doc.addPage();
        y = 14;
        drawTableHeader();
      }

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, contentWidth, rowH);

      let x = margin;
      colWidths.forEach((w, cIdx) => {
        if (cIdx > 0) {
          doc.line(x, y, x, y + rowH);
        }
        x += w;
      });

      const drawCellLines = (lines: string[], colIdx: number, bold = false, color: [number, number, number] = [30, 41, 59], fontSize = 6.6) => {
        let cx = margin;
        for (let i = 0; i < colIdx; i++) cx += colWidths[i];
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(...color);
        doc.text(lines, cx + 1.5, y + 3.8);
      };

      drawCellLines(col1Lines, 0, false, [30, 41, 59], 6.8);
      drawCellLines(col2Lines, 1, false, chq.chequeNature === 'A_BLANC' ? [185, 28, 28] : [30, 41, 59], 6.3);
      drawCellLines(col3Lines, 2, false, [30, 41, 59], 6.3);
      drawCellLines(col4Lines, 3, true, [15, 23, 42], 6.5);
      drawCellLines(col5Lines, 4, false, [71, 85, 105], 6.3);
      drawCellLines(col6Lines, 5, false, [30, 41, 59], 6.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(isBlankPending ? 185 : 15, isBlankPending ? 28 : 23, isBlankPending ? 28 : 42);
      doc.text(amountStr, margin + contentWidth - 2, y + 4.2, { align: 'right' });

      y += rowH;
    });
  }

  // Table Footer Row
  ensureSpace(10);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.rect(margin, y, contentWidth, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('TOTAL DÉBOURS DOSSIER :', margin + contentWidth - 36, y + 5.2, { align: 'right' });
  doc.setFontSize(8.5);
  doc.text(formatPdfMoney(totalDebourseDossier, selectedCurrency), margin + contentWidth - 2, y + 5.3, { align: 'right' });
  y += 11;

  // Custom notes if provided
  if (customNotes && customNotes.trim()) {
    const noteLines = doc.splitTextToSize(pdfSafe(`Observation : ${customNotes.trim()}`), contentWidth - 6);
    const noteH = noteLines.length * 4 + 4;
    ensureSpace(noteH + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, y, contentWidth, noteH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(noteLines, margin + 3, y + 4.5);
    y += noteH + 5;
  }

  // ==================== SIGNATURES ====================
  ensureSpace(32);
  y += 3;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  const sigLabels = [
    { title: 'Le Déclarant / Coursier :', sub: 'Signature' },
    { title: 'Chef de Service Achats Étrangers :', sub: 'Visa & Cachet Service' },
    { title: 'Chef de Département Approvisionnements :', sub: 'Visa & Approbation' }
  ];

  const sigW = contentWidth / 3;
  sigLabels.forEach((sig, i) => {
    const sx = margin + i * sigW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(30, 41, 59);
    doc.text(sig.title, sx, y);

    doc.setDrawColor(148, 163, 184);
    doc.line(sx, y + 14, sx + sigW - 12, y + 14);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sig.sub, sx, y + 18);
  });

  const arrayBuffer = doc.output('arraybuffer');
  const uint8Array = new Uint8Array(arrayBuffer);
  const blob = new Blob([uint8Array], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);

  const filename = `Fiche_Debours_${sanitizeFilenameSegment(dossier.dossierNumber)}_${sanitizeFilenameSegment(dossier.clientName)}.pdf`;

  return {
    blob,
    uint8Array,
    filename,
    objectUrl,
    totalDebourseDossier,
    totalProvisionsDossier,
    balanceDossier,
    attachedChequesCount: attachedCheques.length
  };
}
