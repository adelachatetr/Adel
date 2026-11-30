import { TransitCheque, TransitDossier, ChequeStatus, ChequeCategory, ChequeDirection, ChequeNature, DossierStatus } from '../types/transit';
import { INITIAL_CHEQUES, INITIAL_DOSSIERS } from '../data/mockTransitData';

const CHEQUES_STORAGE_KEY = 'transit_cheques_data_v1';
const DOSSIERS_STORAGE_KEY = 'transit_dossiers_data_v1';
const SETTINGS_STORAGE_KEY = 'transit_settings_data_v1';
const DELETED_DOSSIERS_STORAGE_KEY = 'transit_deleted_dossiers_v1';
const DELETED_CHEQUES_STORAGE_KEY = 'transit_deleted_cheques_v1';

export function loadDeletedDossierIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_DOSSIERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDeletedDossierId(id: string): void {
  try {
    const current = loadDeletedDossierIds();
    if (!current.includes(id)) {
      const updated = [...current, id];
      localStorage.setItem(DELETED_DOSSIERS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (e) {
    console.error('Failed to save deleted dossier ID', e);
  }
}

export function removeDeletedDossierId(id: string): void {
  try {
    const current = loadDeletedDossierIds();
    const updated = current.filter(existingId => existingId !== id);
    localStorage.setItem(DELETED_DOSSIERS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to remove deleted dossier ID', e);
  }
}

export function loadDeletedChequeIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_CHEQUES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDeletedChequeId(id: string): void {
  try {
    const current = loadDeletedChequeIds();
    if (!current.includes(id)) {
      const updated = [...current, id];
      localStorage.setItem(DELETED_CHEQUES_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (e) {
    console.error('Failed to save deleted cheque ID', e);
  }
}

export function removeDeletedChequeId(id: string): void {
  try {
    const current = loadDeletedChequeIds();
    const updated = current.filter(existingId => existingId !== id);
    localStorage.setItem(DELETED_CHEQUES_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to remove deleted cheque ID', e);
  }
}

export interface AppSettings {
  defaultCurrency: string;
  companyName: string;
  agencyCity: string;
  agencyPhone: string;
  defaultBankName: string;
  bankAgency?: string;
  bankRib?: string;
  notificationEmail?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: 'DA',
  companyName: 'TRANSIT SCHB',
  agencyCity: 'Constantine / Hamma Bouziane & Ports',
  agencyPhone: '+213 (0) 31 88 99 00',
  defaultBankName: 'BEA Constantine (Banque Extérieure d\'Algérie)',
  bankAgency: 'Agence Constantine - 002',
  bankRib: '002 00012 1234567890 44',
  notificationEmail: 'adelachatetr@gmail.com'
};

export function loadStoredCheques(): TransitCheque[] {
  try {
    const deletedIds = loadDeletedChequeIds();
    const raw = localStorage.getItem(CHEQUES_STORAGE_KEY);
    if (!raw) {
      return INITIAL_CHEQUES.filter(c => !deletedIds.includes(c.id));
    }
    const parsed: TransitCheque[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return INITIAL_CHEQUES.filter(c => !deletedIds.includes(c.id));
    }
    return parsed
      .filter(c => !deletedIds.includes(c.id))
      .map(c => ({
        ...c,
        currency: 'DA',
        expenseNature: normalizeExpenseNature(c.expenseNature) || c.expenseNature,
        bankName: (!c.bankName || !c.bankName.toUpperCase().includes('BEA') || c.bankName === 'BEA (Banque Extérieure d\'Algérie)')
          ? 'BEA Constantine (Banque Extérieure d\'Algérie)'
          : c.bankName,
        coursierName: c.coursierName === 'Noui Adel' ? 'Hamza Boulekroune' : c.coursierName
      }));
  } catch (e) {
    console.error('Failed to load cheques from storage', e);
    const deletedIds = loadDeletedChequeIds();
    return INITIAL_CHEQUES.filter(c => !deletedIds.includes(c.id));
  }
}

export function saveStoredCheques(cheques: TransitCheque[]): void {
  try {
    localStorage.setItem(CHEQUES_STORAGE_KEY, JSON.stringify(cheques));
  } catch (e) {
    console.error('Failed to save cheques to storage', e);
  }
}

export function loadStoredDossiers(): TransitDossier[] {
  try {
    const deletedIds = loadDeletedDossierIds();
    const raw = localStorage.getItem(DOSSIERS_STORAGE_KEY);
    if (!raw) {
      return INITIAL_DOSSIERS.filter(d => !deletedIds.includes(d.id));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return INITIAL_DOSSIERS.filter(d => !deletedIds.includes(d.id));
    }
    return parsed.filter((d: TransitDossier) => !deletedIds.includes(d.id));
  } catch (e) {
    console.error('Failed to load dossiers from storage', e);
    const deletedIds = loadDeletedDossierIds();
    return INITIAL_DOSSIERS.filter(d => !deletedIds.includes(d.id));
  }
}

export function hasLocalChequesSaved(): boolean {
  try {
    return localStorage.getItem(CHEQUES_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function hasLocalDossiersSaved(): boolean {
  try {
    return localStorage.getItem(DOSSIERS_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function mergeServerAndLocalRecords<T extends { id: string; updatedAt?: string }>(params: {
  localItems: T[];
  serverItems: T[];
  localDeletedIds: string[];
  serverDeletedIds: string[];
  hasLocalSaved: boolean;
  seedIdPattern: RegExp;
}): { merged: T[]; localNeedsPush: boolean } {
  const { localItems, serverItems, localDeletedIds, serverDeletedIds, hasLocalSaved, seedIdPattern } = params;
  const allDeleted = new Set([...localDeletedIds, ...serverDeletedIds]);
  const resultMap = new Map<string, T>();
  let localNeedsPush = false;

  for (const item of serverItems) {
    if (item && item.id && !allDeleted.has(item.id)) {
      resultMap.set(item.id, item);
    }
  }

  if (hasLocalSaved) {
    for (const localItem of localItems) {
      if (!localItem || !localItem.id || allDeleted.has(localItem.id)) continue;
      const existingServer = resultMap.get(localItem.id);
      if (!existingServer) {
        // Keep user-created records (timestamp IDs) or explicitly modified seed records if server cold-started without them
        const isSeedPlaceholder = seedIdPattern.test(localItem.id) && !localItem.updatedAt;
        if (!isSeedPlaceholder) {
          resultMap.set(localItem.id, localItem);
          localNeedsPush = true;
        }
      } else {
        const localTime = localItem.updatedAt ? Date.parse(localItem.updatedAt) : 0;
        const serverTime = existingServer.updatedAt ? Date.parse(existingServer.updatedAt) : 0;
        if (localTime > serverTime) {
          resultMap.set(localItem.id, localItem);
          localNeedsPush = true;
        }
      }
    }
  }

  return {
    merged: Array.from(resultMap.values()),
    localNeedsPush
  };
}

export function saveStoredDossiers(dossiers: TransitDossier[]): void {
  try {
    localStorage.setItem(DOSSIERS_STORAGE_KEY, JSON.stringify(dossiers));
  } catch (e) {
    console.error('Failed to save dossiers to storage', e);
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return DEFAULT_SETTINGS;
    }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings', e);
  }
}

const ORPHAN_CLEANUP_KEY = 'transit_orphan_cheques_cleaned_v1';

export function hasOrphanChequesCleanupRun(): boolean {
  try {
    return localStorage.getItem(ORPHAN_CLEANUP_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOrphanChequesCleanupDone(): void {
  try {
    localStorage.setItem(ORPHAN_CLEANUP_KEY, '1');
  } catch {}
}

export function findLinkedChequesForDossier(
  targetDossier: TransitDossier,
  remainingDossiers: TransitDossier[],
  cheques: TransitCheque[]
): TransitCheque[] {
  const norm = (v?: string) => (v || '').trim().toLowerCase();
  const targetNum = norm(targetDossier.dossierNumber);
  if (!targetNum) return [];
  const targetClient = norm(targetDossier.clientName);
  const hasSameDossierNumber = remainingDossiers.some(d => norm(d.dossierNumber) === targetNum);

  return cheques.filter(c => {
    if (norm(c.dossierNumber) !== targetNum) return false;
    if (hasSameDossierNumber && targetClient) {
      return norm(c.clientName) === targetClient;
    }
    return true;
  });
}

export function findOrphanChequesWithoutDossier(
  cheques: TransitCheque[],
  dossiers: TransitDossier[]
): TransitCheque[] {
  const norm = (v?: string) => (v || '').trim().toLowerCase();
  const activeDossierNums = new Set(dossiers.map(d => norm(d.dossierNumber)).filter(Boolean));
  return cheques.filter(c => {
    const num = norm(c.dossierNumber);
    return !num || !activeDossierNums.has(num);
  });
}

export function resetAllDataToDemo(): { cheques: TransitCheque[]; dossiers: TransitDossier[] } {
  localStorage.removeItem(DELETED_DOSSIERS_STORAGE_KEY);
  localStorage.removeItem(DELETED_CHEQUES_STORAGE_KEY);
  localStorage.setItem(CHEQUES_STORAGE_KEY, JSON.stringify(INITIAL_CHEQUES));
  localStorage.setItem(DOSSIERS_STORAGE_KEY, JSON.stringify(INITIAL_DOSSIERS));
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
  return { cheques: INITIAL_CHEQUES, dossiers: INITIAL_DOSSIERS };
}

// Format number with non-breaking spaces as thousand separators and before currency to prevent wrapping
export function formatAmount(amount: number, currency: string = 'DA'): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount).replace(/\s/g, '\u00A0');
  return `${formatted}\u00A0${currency}`;
}

export function formatEuroAmount(amount: number): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount).replace(/\s/g, '\u00A0');
  return `${formatted}\u00A0€`;
}

export function parseDecimalInput(raw: string): number {
  const cleaned = raw.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.');
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

export function formatDecimalInput(amount: number): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(safeAmount)
    .replace(/[\u00A0\u202F]/g, ' ');
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(d);
  } catch {
    return dateStr;
  }
}

// Helpers for Nature de chèque
export const CHEQUE_NATURE_LABELS: Record<ChequeNature, { label: string; short: string; bgClass: string; textClass: string; borderClass: string }> = {
  ORDINAIRE: {
    label: 'Chèque Ordinaire',
    short: 'Ordinaire',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300'
  },
  VISE: {
    label: 'Chèque visé',
    short: 'Visé',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-200'
  },
  A_BLANC: {
    label: 'Chèque à Blanc',
    short: 'À Blanc',
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    borderClass: 'border-red-300'
  }
};

// Helpers for Category info
export const CATEGORY_LABELS: Record<ChequeCategory, { label: string; short: string; color: string }> = {
  FRAIS_MARITIMES: {
    label: '1. FFM – Fret et frais maritimes',
    short: 'FFM · Fret & Maritimes',
    color: 'sky'
  },
  MANUTENTION_PORT: {
    label: '2. FPM – Frais portuaires et manutention',
    short: 'FPM · Port & Manutention',
    color: 'indigo'
  },
  DROITS_DOUANE: {
    label: '3. DTD – Droits et taxes douaniers',
    short: 'DTD · Droits Douane',
    color: 'emerald'
  },
  HONORAIRES_TRANSIT: {
    label: '4. HFT – Honoraires et frais de transit',
    short: 'HFT · Honoraires Transit',
    color: 'blue'
  },
  TRANSPORT_TRACTION: {
    label: '5. FTT – Transport terrestre',
    short: 'FTT · Transport Terrestre',
    color: 'purple'
  },
  ASSURANCE_CAAT: {
    label: '6. ASS – Assurance importation',
    short: 'ASS · Assurance Import',
    color: 'rose'
  },
  CAUTION_CONTENEUR: {
    label: '7. CC – Cautions et consignations',
    short: 'CC · Cautions & Consign.',
    color: 'amber'
  },
  CX: {
    label: '8. Pénalités & Amendes (CX)',
    short: 'Pénalités & Amendes (CX)',
    color: 'orange'
  },
  AUTRE_DEBOURS: {
    label: '9. AFD – Autres frais et débours',
    short: 'AFD · Autres Débours',
    color: 'slate'
  },
  AVANCE_PROVISION: {
    label: 'Avance & Provision Client',
    short: 'Avance Client',
    color: 'teal'
  }
};

export const MERGED_FFM_FRET_NATURE = 'Fret maritime & Frais CMA CGM, MSC, Maersk';

export function normalizeExpenseNature(expenseNature?: string): string {
  const trimmed = (expenseNature || '').trim();
  if (trimmed === 'Fret maritime' || trimmed === 'Frais CMA CGM, MSC, Maersk') {
    return MERGED_FFM_FRET_NATURE;
  }
  return trimmed;
}

export const CATEGORY_EXPENSE_NATURES: Record<ChequeCategory, string[]> = {
  FRAIS_MARITIMES: [
    MERGED_FFM_FRET_NATURE,
    'Frais d\'échange documentaire (Exchange)',
    'Frais de connaissement (B/L)',
    'Frais BAD (Bon à délivrer)',
    'Surestaries (Demurrage)',
    'Détention (Detention)'
  ],
  MANUTENTION_PORT: [
    'Débarquement',
    'Manutention et acconage',
    'Magasinage portuaire',
    'Stationnement portuaire',
    'Pesage et scanner',
    'Déplacement de conteneur',
    'Gardiennage portuaire'
  ],
  DROITS_DOUANE: [
    'Droits de douane',
    'TVA à l\'importation',
    'Taxes parafiscales',
    'Redevances douanières',
    'Autres taxes à l\'importation'
  ],
  HONORAIRES_TRANSIT: [
    'Honoraires du transitaire',
    'Frais d\'ouverture de dossier',
    'Déclaration en douane',
    'Formalités douanières',
    'Suivi et traitement du dossier'
  ],
  TRANSPORT_TRACTION: [
    'Transport port-usine',
    'Transport par camion',
    'Camionnage',
    'Transport exceptionnel',
    'Chargement et déchargement',
    'Frais d\'attente des camions'
  ],
  ASSURANCE_CAAT: [
    'Assurance maritime',
    'Assurance terrestre',
    'Assurance marchandises transportées',
    'Prime d\'assurance',
    'Extension de garantie'
  ],
  CAUTION_CONTENEUR: [
    'Caution conteneur',
    'Consignation conteneur',
    'Dépôt de garantie',
    'Garantie de restitution du conteneur'
  ],
  CX: [
    'Pénalité CX pour retard de déclaration douanière',
    'Amendes douanières',
    'Pénalités administratives',
    'Sanctions pour irrégularités documentaires'
  ],
  AUTRE_DEBOURS: [
    'Sortie fourrière (Sortie Fourrière)',
    'Frais administratifs exceptionnels',
    'Frais de légalisation',
    'Frais de traduction',
    'Frais de photocopies',
    'Frais DHL, UPS et FedEx',
    'Frais de dossier divers',
    'Autres dépenses exceptionnelles'
  ],
  AVANCE_PROVISION: [
    'Provision client'
  ]
};

export const STATUS_CONFIG: Record<ChequeStatus, { label: string; textClass: string; bgClass: string; borderClass: string; iconName: string }> = {
  BROUILLON: {
    label: 'Brouillon',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
    iconName: 'FileEdit'
  },
  EMIS: {
    label: 'Émis (En caisse)',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
    iconName: 'CheckCircle2'
  },
  REMIS_COURSIER: {
    label: 'Remis au coursier',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    iconName: 'Send'
  },
  DEPOSE: {
    label: 'Déposé (En circulation)',
    textClass: 'text-cyan-800',
    bgClass: 'bg-cyan-50',
    borderClass: 'border-cyan-200',
    iconName: 'Building2'
  },
  DECAISSE: {
    label: 'Décaissé (Débité)',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    iconName: 'CheckCheck'
  },
  ENCAISSE: {
    label: 'Encaissé (Crédité)',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50',
    borderClass: 'border-teal-200',
    iconName: 'ArrowDownToLine'
  },
  A_RECUPERER: {
    label: 'À Récupérer (Vide rendu)',
    textClass: 'text-orange-900 font-semibold',
    bgClass: 'bg-orange-100',
    borderClass: 'border-orange-300',
    iconName: 'AlertTriangle'
  },
  RECUPERE: {
    label: 'Caution Récupérée',
    textClass: 'text-purple-800',
    bgClass: 'bg-purple-50',
    borderClass: 'border-purple-200',
    iconName: 'ShieldCheck'
  },
  ANNULE: {
    label: 'Annulé / Rejeté',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
    iconName: 'XCircle'
  },
  LITIGE: {
    label: 'En Litige / Surestarie',
    textClass: 'text-red-900',
    bgClass: 'bg-red-100',
    borderClass: 'border-red-300',
    iconName: 'Flame'
  }
};

export const DOSSIER_STATUS_CONFIG: Record<DossierStatus, { label: string; textClass: string; bgClass: string; borderClass: string }> = {
  EN_ATTENTE_RECEPTION: {
    label: 'En attente de réception',
    textClass: 'text-sky-800 font-semibold',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-200'
  },
  RECEPTIONNE: {
    label: 'Réceptionné',
    textClass: 'text-indigo-800 font-semibold',
    bgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200'
  },
  OUVERT: {
    label: 'Ouvert / Préparation',
    textClass: 'text-slate-800 font-medium',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-300'
  },
  ARRIVEE_PARTIELLE: {
    label: 'Arrivée partielle',
    textClass: 'text-orange-800 font-semibold',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200'
  },
  MANQUE_SUR_LIVRAISON: {
    label: 'Manque sur livraison',
    textClass: 'text-rose-800 font-bold',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-300'
  },
  EN_DEDOUANEMENT: {
    label: 'En Dédouanement',
    textClass: 'text-amber-800 font-semibold',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200'
  },
  BON_A_DELIVRER: {
    label: 'Bon à Délivrer (BAD)',
    textClass: 'text-cyan-800 font-semibold',
    bgClass: 'bg-cyan-50',
    borderClass: 'border-cyan-200'
  },
  TRANSMIS_POUR_PAIEMENT: {
    label: 'Transmis pour paiement',
    textClass: 'text-emerald-800 font-bold',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300'
  },
  SORTI_PORT: {
    label: 'Sorti Port / Livré',
    textClass: 'text-emerald-800 font-semibold',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200'
  },
  EN_LITIGE: {
    label: 'En Litige',
    textClass: 'text-red-800 font-bold',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-300'
  },
  SOLDE_ARCHIVE: {
    label: 'Soldé & Archivé',
    textClass: 'text-purple-800 font-semibold',
    bgClass: 'bg-purple-50',
    borderClass: 'border-purple-200'
  }
};

export function exportChequesToCSV(cheques: TransitCheque[]): void {
  const headers = [
    'Nature de chèque',
    'Réf. Chèque',
    'Direction',
    'Statut',
    'Catégorie',
    'Nature de dépenses',
    'Nom Fournisseur',
    'N° Bon de Commande',
    'Bénéficiaire',
    'Montant',
    'Devise',
    'Banque',
    'Date Demande Chèque',
    'Date Reçu de Chèque (DFC)',
    'Date Remis à Transitaires',
    'Date Échéance',
    'Coursier / Déclarant',
    'N° Conteneurs',
    'Armateur / Ligne',
    'Date Restitution Conteneur',
    'N° Bon EIR',
    'Observations'
  ];

  const rows = cheques.map(c => [
    `"${CHEQUE_NATURE_LABELS[c.chequeNature || 'ORDINAIRE']?.label || 'Chèque Ordinaire'}"`,
    `"${c.chequeNumber || ''}"`,
    `"${c.direction === 'EMIS' ? 'Émis (Débours)' : 'Reçu (Client)'}"`,
    `"${STATUS_CONFIG[c.status]?.label || c.status}"`,
    `"${CATEGORY_LABELS[c.category]?.label || c.category}"`,
    `"${(c.expenseNature || '').replace(/"/g, '""')}"`,
    `"${c.dossierNumber || ''}"`,
    `"${(c.clientName || '').replace(/"/g, '""')}"`,
    `"${(c.beneficiary || '').replace(/"/g, '""')}"`,
    `"${(Number.isFinite(Number(c.amount)) ? Number(c.amount) : 0).toFixed(2).replace('.', ',')}"`,
    `"${c.currency}"`,
    `"${(c.bankName || '').replace(/"/g, '""')}"`,
    `"${c.dateDemandeCheque || ''}"`,
    `"${c.dateRecuChequeDfc || ''}"`,
    `"${c.dateEmission || ''}"`,
    `"${c.dateEcheance || ''}"`,
    `"${(c.coursierName || '').replace(/"/g, '""')}"`,
    `"${(c.containerInfo?.containerNumbers || []).join('; ')}"`,
    `"${(c.containerInfo?.shippingLine || '').replace(/"/g, '""')}"`,
    `"${c.containerInfo?.actualReturnDate || ''}"`,
    `"${c.containerInfo?.interchangeNumber || ''}"`,
    `"${(c.observations || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `TransitCheq_Export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportBackupJSON(cheques: TransitCheque[], dossiers: TransitDossier[]): void {
  const data = {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    cheques,
    dossiers
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `TransitCheq_Backup_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ==================== SHARED SERVER DATABASE API ====================

/**
 * Returns the correct API URL.
 * Uses same-origin relative endpoints (/api/...) ensuring full compatibility on
 * localhost:3000, Google AI Studio preview, and Vercel (https://schbtransit.vercel.app/api/...)
 * without triggering CORS blocks, external 302 redirects, or "Failed to fetch" errors.
 */
export function getApiUrl(endpoint: string): string {
  return endpoint;
}

/**
 * Safely parses JSON response. If response is HTML (e.g. Vercel SPA rewrite fallback <!doctype html>),
 * it cleanly returns null without throwing an unhandled SyntaxError.
 */
export async function safeParseJsonResponse(res: Response): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    const trimmed = text.trim();

    // Catch any HTML responses (like Vercel index.html fallback)
    if (trimmed.startsWith('<') || (!contentType.includes('application/json') && !trimmed.startsWith('{') && !trimmed.startsWith('['))) {
      return { 
        ok: false, 
        error: 'Le serveur a renvoyé une page HTML (redirection SPA Vercel)' 
      };
    }

    const data = JSON.parse(text);
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Erreur d\'analyse JSON' };
  }
}

export async function fetchServerDatabase(): Promise<{
  success: boolean;
  persistentStorage?: boolean;
  dossiers?: TransitDossier[];
  cheques?: TransitCheque[];
  deletedDossierIds?: string[];
  deletedChequeIds?: string[];
  settings?: AppSettings;
  users?: any[];
  version?: number;
  error?: string;
}> {
  try {
    const url = getApiUrl(`/api/sync?t=${Date.now()}`);
    const res = await fetch(url, {
      cache: 'no-store',
      headers: {
        'X-Action-Path': '/api/sync'
      }
    });
    if (!res.ok) {
      // Fallback to local browser cache so the user is never blocked by a server hiccup
      const localDossiers = loadStoredDossiers();
      const localCheques = loadStoredCheques();
      const localSettings = loadAppSettings();
      return { 
        success: true, 
        dossiers: localDossiers, 
        cheques: localCheques,
        deletedDossierIds: loadDeletedDossierIds(),
        deletedChequeIds: loadDeletedChequeIds(),
        settings: localSettings,
        version: 1 
      };
    }
    const parsed = await safeParseJsonResponse(res);
    if (!parsed.ok || !parsed.data) {
      return { success: false, error: parsed.error || 'Réponse serveur invalide' };
    }
    const serverDeletedCheques: string[] = Array.isArray(parsed.data.deletedChequeIds) ? parsed.data.deletedChequeIds : [];
    const serverDeletedDossiers: string[] = Array.isArray(parsed.data.deletedDossierIds) ? parsed.data.deletedDossierIds : [];
    const deletedChequeIds = Array.from(new Set([...loadDeletedChequeIds(), ...serverDeletedCheques]));
    const deletedDossierIds = Array.from(new Set([...loadDeletedDossierIds(), ...serverDeletedDossiers]));

    const cheques = Array.isArray(parsed.data.cheques)
      ? parsed.data.cheques
          .filter((c: any) => !deletedChequeIds.includes(c.id))
          .map((c: any) => ({
            ...c,
            bankName: (!c.bankName || !c.bankName.toUpperCase().includes('BEA') || c.bankName === 'BEA (Banque Extérieure d\'Algérie)')
              ? 'BEA Constantine (Banque Extérieure d\'Algérie)'
              : c.bankName
          }))
      : [];

    const rawDossiers = Array.isArray(parsed.data.dossiers) ? parsed.data.dossiers : [];
    const dossiers = rawDossiers.filter((d: any) => !deletedDossierIds.includes(d.id));

    return {
      success: true,
      ...parsed.data,
      dossiers,
      cheques,
      deletedDossierIds: serverDeletedDossiers,
      deletedChequeIds: serverDeletedCheques
    };
  } catch (e: any) {
    // On network failure or offline mode, fall back to local browser cache seamlessly
    const localDossiers = loadStoredDossiers();
    const localCheques = loadStoredCheques();
    const localSettings = loadAppSettings();
    return { 
      success: true, 
      dossiers: localDossiers, 
      cheques: localCheques,
      settings: localSettings,
      version: 1 
    };
  }
}

export async function pushServerDatabase(payload: {
  dossiers?: TransitDossier[];
  cheques?: TransitCheque[];
  settings?: AppSettings;
  users?: any[];
  actor?: string;
  deletedDossierIds?: string[];
  deletedChequeIds?: string[];
}): Promise<{ success: boolean; version?: number; error?: string }> {
  try {
    const url = getApiUrl('/api/sync');
    const enrichedPayload = {
      ...payload,
      deletedDossierIds: payload.deletedDossierIds || loadDeletedDossierIds(),
      deletedChequeIds: payload.deletedChequeIds || loadDeletedChequeIds()
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Action-Path': '/api/sync'
      },
      body: JSON.stringify(enrichedPayload)
    });
    if (!res.ok) {
      return { success: false, error: `Erreur HTTP ${res.status}` };
    }
    const parsed = await safeParseJsonResponse(res);
    if (!parsed.ok || !parsed.data) {
      return { success: false, error: parsed.error };
    }
    return { success: true, version: parsed.data?.version };
  } catch (e: any) {
    const isNetworkErr = e?.message?.includes('Failed to fetch') || e?.name === 'TypeError';
    return { 
      success: false, 
      error: isNetworkErr 
        ? 'Serveur central momentanément inaccessible (vérifiez la connexion réseau)' 
        : (e?.message || 'Erreur réseau') 
    };
  }
}

export async function saveServerDossier(dossier: TransitDossier, actor?: string): Promise<{ success: boolean; version?: number; dossiers?: TransitDossier[] }> {
  try {
    removeDeletedDossierId(dossier.id);
    const url = getApiUrl('/api/dossiers');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Action-Path': '/api/dossiers'
      },
      body: JSON.stringify({ dossier, actor })
    });
    if (!res.ok) return { success: false };
    const parsed = await safeParseJsonResponse(res);
    return parsed.ok && parsed.data ? parsed.data : { success: false };
  } catch (e) {
    return { success: false };
  }
}

export async function deleteServerDossier(
  dossierId: string, 
  actor?: string, 
  remainingDossiers?: TransitDossier[],
  remainingCheques?: TransitCheque[],
  deletedLinkedChequeIds?: string[]
): Promise<{ success: boolean; version?: number; dossiers?: TransitDossier[] }> {
  try {
    // 1. Mark in permanent client tombstones immediately
    saveDeletedDossierId(dossierId);
    if (Array.isArray(deletedLinkedChequeIds)) {
      deletedLinkedChequeIds.forEach(cId => saveDeletedChequeId(cId));
    }

    const currentDeletedCheques = loadDeletedChequeIds();

    // 2. Send DELETE and POST /api/dossiers/delete
    const url = getApiUrl(`/api/dossiers/${encodeURIComponent(dossierId)}?actor=${encodeURIComponent(actor || '')}`);
    const deletePromise = fetch(url, {
      method: 'DELETE',
      headers: { 
        'Content-Type': 'application/json',
        'X-Action-Path': `/api/dossiers/${encodeURIComponent(dossierId)}`
      },
      body: JSON.stringify({
        id: dossierId,
        actor,
        deletedDossierIds: loadDeletedDossierIds(),
        deletedChequeIds: currentDeletedCheques
      })
    }).catch(() => null);

    // Also call POST /api/dossiers/delete for maximum compatibility
    const postDeletePromise = fetch(getApiUrl('/api/dossiers/delete'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Action-Path': '/api/dossiers/delete'
      },
      body: JSON.stringify({
        id: dossierId,
        actor,
        deletedDossierIds: loadDeletedDossierIds(),
        deletedChequeIds: currentDeletedCheques
      })
    }).catch(() => null);

    // 3. Await state sync to guarantee persistence across cold starts
    let syncRes = null;
    if (Array.isArray(remainingDossiers)) {
      syncRes = await pushServerDatabase({
        dossiers: remainingDossiers,
        ...(Array.isArray(remainingCheques) ? { cheques: remainingCheques } : {}),
        deletedDossierIds: loadDeletedDossierIds(),
        deletedChequeIds: currentDeletedCheques,
        actor
      });
    }

    await Promise.allSettled([deletePromise, postDeletePromise]);
    return { success: true, version: syncRes?.version };
  } catch (e) {
    return { success: true };
  }
}

export async function saveServerCheque(cheque: TransitCheque, actor?: string): Promise<{ success: boolean; version?: number; cheques?: TransitCheque[] }> {
  try {
    removeDeletedChequeId(cheque.id);
    const url = getApiUrl('/api/cheques');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Action-Path': '/api/cheques'
      },
      body: JSON.stringify({ cheque, actor })
    });
    if (!res.ok) return { success: false };
    const parsed = await safeParseJsonResponse(res);
    return parsed.ok && parsed.data ? parsed.data : { success: false };
  } catch (e) {
    return { success: false };
  }
}

export async function deleteServerCheque(
  chequeId: string, 
  actor?: string, 
  remainingCheques?: TransitCheque[]
): Promise<{ success: boolean; version?: number; cheques?: TransitCheque[] }> {
  try {
    saveDeletedChequeId(chequeId);

    const url = getApiUrl(`/api/cheques/${encodeURIComponent(chequeId)}?actor=${encodeURIComponent(actor || '')}`);
    const deletePromise = fetch(url, {
      method: 'DELETE',
      headers: { 
        'Content-Type': 'application/json',
        'X-Action-Path': `/api/cheques/${encodeURIComponent(chequeId)}`
      },
      body: JSON.stringify({ id: chequeId, actor, deletedChequeIds: loadDeletedChequeIds() })
    }).catch(() => null);

    const postDeletePromise = fetch(getApiUrl('/api/cheques/delete'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Action-Path': '/api/cheques/delete'
      },
      body: JSON.stringify({ id: chequeId, actor, deletedChequeIds: loadDeletedChequeIds() })
    }).catch(() => null);

    let syncRes = null;
    if (Array.isArray(remainingCheques)) {
      syncRes = await pushServerDatabase({
        cheques: remainingCheques,
        deletedChequeIds: loadDeletedChequeIds(),
        actor
      });
    }

    await Promise.allSettled([deletePromise, postDeletePromise]);
    return { success: true, version: syncRes?.version };
  } catch (e) {
    return { success: true };
  }
}

export async function fetchDatabaseInfo(): Promise<any> {
  try {
    const url = getApiUrl(`/api/database/info?t=${Date.now()}`);
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const parsed = await safeParseJsonResponse(res);
    return parsed.ok ? parsed.data : null;
  } catch (e) {
    return null;
  }
}


