export type ChequeDirection = 'EMIS' | 'RECU';

export type ChequeNature = 'ORDINAIRE' | 'VISE' | 'A_BLANC';

export type ChequeCategory = 
  | 'CAUTION_CONTENEUR'    // Consignation conteneur maritime (caution à récupérer)
  | 'DROITS_DOUANE'        // Droits et taxes Trésor Public / Douane
  | 'FRAIS_MARITIMES'      // Fret, échange B/L, BAD, frais d'escale, surestaries
  | 'MANUTENTION_PORT'     // Acconage, magasinage terminal, pesage VGM, scanner
  | 'TRANSPORT_TRACTION'   // Transporteur routier / traction port-client
  | 'CX'                   // Frais CX
  | 'ASSURANCE_CAAT'       // Assurance transport / marchandises CAAT
  | 'AVANCE_PROVISION'     // Provision reçue du client importateur
  | 'HONORAIRES_TRANSIT'   // Rémunération de la prestation transitaire
  | 'AUTRE_DEBOURS';       // Frais vétérinaires, phytosanitaires, escorte, etc.

export type ChequeStatus =
  | 'BROUILLON'           // En préparation / validation financière
  | 'EMIS'                // Chèque signé en caisse
  | 'REMIS_COURSIER'      // Remis au déclarant / coursier pour dépôt
  | 'DEPOSE'              // Déposé au guichet (compagnie, douane, port, banque)
  | 'DECAISSE'            // Débit bancaire confirmé (pour chèque émis)
  | 'ENCAISSE'            // Crédit bancaire confirmé (pour chèque reçu)
  | 'A_RECUPERER'         // Caution conteneur: conteneur vide rendu, chèque en attente de déconsignation
  | 'RECUPERE'            // Chèque de caution physique récupéré / déconsigné / détruit
  | 'ANNULE'              // Chèque annulé ou remplacé
  | 'LITIGE';             // Contestation surestaries, chèque égaré ou rejeté

export type ContainerRestitutionStatus = 
  | 'CHEZ_CLIENT'         // Conteneur en cours de déchargement chez le client
  | 'VIDE_RESTITUE'       // Conteneur vide retourné au parc sous douane (avec EIR)
  | 'SURESTARIE_RISQUE';  // Franchise dépassée ou imminente

export interface ContainerInfo {
  containerNumbers: string[];
  containerType: '20_DRY' | '40_DRY' | '40_HC' | 'REEFER' | 'OPEN_TOP' | 'AUTRE';
  shippingLine: string;       // ex: "CMA CGM", "MSC", "Maersk", "Hapag-Lloyd", "Cosco"
  franchiseDays: number;      // ex: 14 jours
  restitutionDeadline: string;// Date limite de retour vide
  actualReturnDate?: string;  // Date effective retour
  interchangeNumber?: string; // EIR (Equipment Interchange Receipt)
  depotLocation?: string;     // ex: "Parc à Conteneurs Sud - Terminal 2"
  restitutionStatus: ContainerRestitutionStatus;
  deconsignationRequestDate?: string;
}

export interface ChequeAuditLog {
  id: string;
  date: string;
  action: string;
  actor: string;
  comment?: string;
}

export interface TransitCheque {
  id: string;
  chequeNumber: string;
  chequeNature?: ChequeNature;
  bankName: string;
  direction: ChequeDirection;
  category: ChequeCategory;
  expenseNature?: string;     // Nature de dépenses liée à la catégorie
  amount: number;
  currency: string;
  dossierNumber: string;      // Réf Dossier Transit (ex: DOS-2026-084)
  clientName: string;         // Nom du client importateur/exportateur
  beneficiary: string;        // Bénéficiaire (Compagnie maritime, Douane, Port, etc.)
  dateEmission: string;       // Date d'émission
  dateDemandeCheque?: string; // Date Demande Chèque
  dateRecuChequeDfc?: string; // Date Reçu de Chèque (DFC)
  dateEcheance?: string;      // Date d'échéance / validité
  dateRemiseCoursier?: string;
  coursierName?: string;      // Nom du déclarant/coursier
  dateEncaissement?: string;  // Date de débit ou encaissement effectif
  status: ChequeStatus;
  containerInfo?: ContainerInfo;
  observations?: string;
  attachmentsCount?: number;
  updatedAt?: string;
  auditTrail: ChequeAuditLog[];
}

export type DossierStatus = 
  | 'EN_ATTENTE_RECEPTION'      // En attente de réception
  | 'RECEPTIONNE'               // Dossier réceptionné à l'agence / documents reçus
  | 'OUVERT'                    // Ouvert / En cours de constitution & préparation
  | 'ARRIVEE_PARTIELLE'         // Arrivée partielle de la marchandise
  | 'MANQUE_SUR_LIVRAISON'      // Manque constaté sur livraison
  | 'EN_DEDOUANEMENT'           // En cours de déclaration / visite douane
  | 'BON_A_DELIVRER'            // Bon à Délivrer (BAD) obtenu
  | 'TRANSMIS_POUR_PAIEMENT'    // Transmis pour paiement (Direction des Finances / Comptabilité / Caisse)
  | 'SORTI_PORT'                // Marchandise sortie du port / livrée
  | 'EN_LITIGE'                 // Dossier en litige
  | 'SOLDE_ARCHIVE';            // Dossier financièrement soldé & archivé

export type DeliveryMode = 'CFR' | 'FOB';

export type DemandNature = 'B/C' | 'Contrat';

export type PackagingUnit = 'CONTENEURS' | 'CONTENEURS_20' | 'CONTENEURS_40' | 'CAISSE' | 'PALETTES';

export function getPackagingGridLabel(unit?: PackagingUnit): string {
  switch (unit) {
    case 'CAISSE':
      return 'Caisses Déclarées';
    case 'PALETTES':
      return 'Palettes Déclarées';
    case 'CONTENEURS_20':
      return 'Conteneurs 20 pieds';
    case 'CONTENEURS_40':
      return 'Conteneurs 40 pieds';
    default:
      return 'Conteneurs Déclarés';
  }
}

export function formatPackagingUnitText(count: number, unit?: PackagingUnit, capitalized = false): string {
  const safeCount = Number.isFinite(count) ? count : 0;
  let label = 'conteneur(s)';
  switch (unit) {
    case 'CAISSE':
      label = capitalized ? 'Caisse(s)' : 'caisse(s)';
      break;
    case 'PALETTES':
      label = capitalized ? 'Palette(s)' : 'palette(s)';
      break;
    case 'CONTENEURS_20':
      label = capitalized ? 'Conteneur(s) 20 pieds' : 'conteneur(s) 20 pieds';
      break;
    case 'CONTENEURS_40':
      label = capitalized ? 'Conteneur(s) 40 pieds' : 'conteneur(s) 40 pieds';
      break;
    default:
      label = capitalized ? 'Conteneur(s)' : 'conteneur(s)';
      break;
  }
  return `${safeCount} ${label}`;
}

export interface TransitDossier {
  id: string;
  dossierNumber: string;
  clientName: string;
  clientContact?: string;
  regime?: 'IMPORT_DIRECT' | 'EXPORT' | 'TRANSIT_SOUS_DOUANE' | 'ADMISSION_TEMPORAIRE' | 'ENTREPOT';
  bcAmountEur?: number;        // Montant du Bon de Commande en EURO (€)
  transportDocType?: 'BL' | 'LTA'; // Choix entre B/L Connaissement ou LTA
  blNumber: string;            // Bill of Lading (Connaissement) ou LTA (Lettre de Transport Aérien)
  demandNature?: DemandNature; // Nature De Demande : B/C ou Contrat
  declarationNumber?: string;  // Référence héritée Déclaration en Douane
  deliveryMode?: DeliveryMode; // Mode de livraison : CFR, FOB
  vesselName?: string;         // Référence héritée / mode de livraison
  eta?: string;                // Date arrivée prévue
  berthingDate?: string;       // Date d'accostage du navire au port
  bankReceptionDate?: string;  // Date de réception du dossier par la banque
  forwarderDeclarationDate?: string; // Date de déclaration du transitaire
  forwarderHandoverDate?: string;    // Date remise dossier transitaire
  receptionDate?: string;      // Date de réception du dossier (statut Réceptionné)
  rcpNumber?: string;          // N° RCP associé à la réception du dossier
  recipientEmails?: string[];  // Adresses e-mail destinataires pour la fiche PDF à la réception
  portOfDischarge: string;     // Port / Aéroport
  goodsDescription: string;    // Désignation marchandise
  containerCount: number;
  containerUnit?: PackagingUnit; // Choix Conteneurs (20'/40'), Caisse ou Palettes
  status: DossierStatus;
  openedDate: string;
  updatedAt?: string;
  totalProvisionsReceived?: number;
}

export interface FilterState {
  search: string;
  status: ChequeStatus | 'ALL';
  category: ChequeCategory | 'ALL';
  direction: ChequeDirection | 'ALL';
  beneficiary?: string;
  bank?: string;
  shippingLine: string;
  dossier: string;
  period: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'OVERDUE_CAUTION';
}
