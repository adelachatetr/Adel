import React, { useState, useEffect } from 'react';
import { X, Check, Container, FileText, AlertCircle } from 'lucide-react';
import { TransitCheque, TransitDossier, ChequeDirection, ChequeCategory, ChequeStatus, ChequeNature } from '../types/transit';
import { SHIPPING_LINES, TRANSIT_AGENTS } from '../data/mockTransitData';
import { CATEGORY_EXPENSE_NATURES, normalizeExpenseNature, parseDecimalInput, formatDecimalInput } from '../utils/storage';

interface ChequeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (chequeData: Partial<TransitCheque>) => void;
  editingCheque?: TransitCheque | null;
  dossiers: TransitDossier[];
  defaultCurrency: string;
  defaultBankName?: string;
  preselectedDossierNumber?: string;
  preselectedClientName?: string;
}

export const ChequeFormModal: React.FC<ChequeFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingCheque,
  dossiers,
  defaultCurrency,
  defaultBankName,
  preselectedDossierNumber,
  preselectedClientName
}) => {
  const [chequeNature, setChequeNature] = useState<ChequeNature>('ORDINAIRE');
  const [chequeNumber, setChequeNumber] = useState('');
  const [direction, setDirection] = useState<ChequeDirection>('EMIS');
  const [category, setCategory] = useState<ChequeCategory>('CAUTION_CONTENEUR');
  const [expenseNature, setExpenseNature] = useState<string>(CATEGORY_EXPENSE_NATURES.CAUTION_CONTENEUR[0]);
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [dossierNumber, setDossierNumber] = useState(preselectedDossierNumber || '');
  const [clientName, setClientName] = useState(preselectedClientName || '');
  const [beneficiary, setBeneficiary] = useState('');
  const [dateEmission, setDateEmission] = useState(new Date().toISOString().slice(0, 10));
  const [dateDemandeCheque, setDateDemandeCheque] = useState('');
  const [dateRecuChequeDfc, setDateRecuChequeDfc] = useState('');
  const [dateEcheance, setDateEcheance] = useState('');
  const [coursierName, setCoursierName] = useState(TRANSIT_AGENTS[0]);
  const [status, setStatus] = useState<ChequeStatus>('EMIS');
  const [observations, setObservations] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Container specific fields
  const [isContainerCaution, setIsContainerCaution] = useState(true);
  const [containerNumbersStr, setContainerNumbersStr] = useState('');
  const [containerType, setContainerType] = useState<'20_DRY' | '40_DRY' | '40_HC' | 'REEFER' | 'OPEN_TOP' | 'AUTRE'>('40_HC');
  const [shippingLine, setShippingLine] = useState(SHIPPING_LINES[0]);
  const [franchiseDays, setFranchiseDays] = useState(14);
  const [restitutionDeadline, setRestitutionDeadline] = useState('');
  const [depotLocation, setDepotLocation] = useState('');

  useEffect(() => {
    setFormError(null);
    if (editingCheque) {
      const nature: ChequeNature = editingCheque.chequeNature || 'ORDINAIRE';
      setChequeNature(nature);
      setChequeNumber(editingCheque.chequeNumber);
      setDirection(editingCheque.direction);
      setCategory(editingCheque.category);
      setExpenseNature(
        normalizeExpenseNature(editingCheque.expenseNature) || CATEGORY_EXPENSE_NATURES[editingCheque.category]?.[0] || ''
      );
      setAmount(
        nature === 'A_BLANC' && (editingCheque.amount === 0 || !editingCheque.amount)
          ? '0,00'
          : formatDecimalInput(editingCheque.amount || 0)
      );
      setCurrency(editingCheque.currency || defaultCurrency);
      setDossierNumber(editingCheque.dossierNumber);
      setClientName(editingCheque.clientName);
      setBeneficiary((editingCheque.beneficiary || '').toUpperCase());
      setDateEmission(editingCheque.dateEmission);
      setDateDemandeCheque(editingCheque.dateDemandeCheque || '');
      setDateRecuChequeDfc(editingCheque.dateRecuChequeDfc || '');
      setDateEcheance(editingCheque.dateEcheance || '');
      setCoursierName(editingCheque.coursierName || TRANSIT_AGENTS[0]);
      setStatus(editingCheque.status);
      setObservations(editingCheque.observations || '');

      const isCaution = editingCheque.category === 'CAUTION_CONTENEUR';
      setIsContainerCaution(isCaution);
      if (isCaution && editingCheque.containerInfo) {
        setContainerNumbersStr(editingCheque.containerInfo.containerNumbers.join(', '));
        setContainerType(editingCheque.containerInfo.containerType || '40_HC');
        setShippingLine(editingCheque.containerInfo.shippingLine || SHIPPING_LINES[0]);
        setFranchiseDays(editingCheque.containerInfo.franchiseDays || 14);
        setRestitutionDeadline(editingCheque.containerInfo.restitutionDeadline || '');
        setDepotLocation(editingCheque.containerInfo.depotLocation || '');
      }
    } else {
      // New form reset
      setChequeNature('ORDINAIRE');
      setChequeNumber(`CHQ-${Math.floor(100000 + Math.random() * 900000)}`);
      setDirection('EMIS');
      setCategory('CAUTION_CONTENEUR');
      setExpenseNature(CATEGORY_EXPENSE_NATURES.CAUTION_CONTENEUR[0]);
      setAmount('');
      setCurrency(defaultCurrency);
      setDossierNumber(preselectedDossierNumber || (dossiers[0]?.dossierNumber || ''));
      setClientName(preselectedClientName || (dossiers[0]?.clientName || ''));
      setBeneficiary('MSC MEDITERRANEAN SHIPPING COMPANY');
      setDateEmission(new Date().toISOString().slice(0, 10));
      setDateDemandeCheque('');
      setDateRecuChequeDfc('');
      
      const defaultExp = new Date();
      defaultExp.setMonth(defaultExp.getMonth() + 1);
      setDateEcheance(defaultExp.toISOString().slice(0, 10));

      const defaultDead = new Date();
      defaultDead.setDate(defaultDead.getDate() + 14);
      setRestitutionDeadline(defaultDead.toISOString().slice(0, 10));

      setCoursierName(TRANSIT_AGENTS[0]);
      setStatus('EMIS');
      setObservations('');
      setIsContainerCaution(true);
      setContainerNumbersStr('MSCU9182301, MSCU9182302');
      setContainerType('40_HC');
      setShippingLine(SHIPPING_LINES[0]);
      setFranchiseDays(14);
      setDepotLocation('Terminal à Conteneurs Port');
    }
  }, [editingCheque, isOpen, preselectedDossierNumber, preselectedClientName, defaultCurrency, defaultBankName, dossiers]);

  // When dossier changes, auto-fill client
  const handleDossierChange = (dossierNum: string) => {
    setDossierNumber(dossierNum);
    const found = dossiers.find(d => d.dossierNumber.toLowerCase() === dossierNum.toLowerCase());
    if (found) {
      setClientName(found.clientName);
    }
  };

  // When category changes, adjust suggestions & dependent Nature de dépenses
  const handleCategoryChange = (cat: ChequeCategory) => {
    setCategory(cat);
    const availableNatures = CATEGORY_EXPENSE_NATURES[cat] || [];
    setExpenseNature(availableNatures[0] || '');
    const isCaution = cat === 'CAUTION_CONTENEUR';
    setIsContainerCaution(isCaution);

    if (cat === 'DROITS_DOUANE') {
      setBeneficiary('RECEVEUR DES DOUANES (TRÉSOR PUBLIC)');
    } else if (cat === 'CAUTION_CONTENEUR') {
      setBeneficiary(
        (shippingLine ? `${shippingLine} - CAUTIONS ET CONSIGNATIONS CC` : 'MSC MEDITERRANEAN SHIPPING COMPANY').toUpperCase()
      );
    } else if (cat === 'FRAIS_MARITIMES') {
      setBeneficiary('COMPAGNIE MARITIME (FFM - FRET ET FRAIS MARITIMES)');
    } else if (cat === 'MANUTENTION_PORT') {
      setBeneficiary('ENTREPRISE PORTUAIRE (FPM - FRAIS PORTUAIRES ET MANUTENTION)');
    } else if (cat === 'TRANSPORT_TRACTION') {
      setBeneficiary('TRANSPORTEUR ROUTIER AGRÉÉ (FTT)');
    } else if (cat === 'HONORAIRES_TRANSIT') {
      setBeneficiary('TRANSITAIRE AGRÉÉ (HFT)');
    } else if (cat === 'ASSURANCE_CAAT') {
      setBeneficiary("COMPAGNIE D'ASSURANCE (ASS)");
    } else if (cat === 'CX') {
      setBeneficiary('RECEVEUR DES DOUANES / TRÉSOR (PAD)');
    } else if (cat === 'AVANCE_PROVISION') {
      setDirection('RECU');
      setBeneficiary('NOTRE AGENCE DE TRANSIT');
    }
  };

  const handleChequeNatureChange = (nature: ChequeNature) => {
    setChequeNature(nature);
    setFormError(null);
    if (nature === 'A_BLANC') {
      setAmount('0,00');
    } else if (amount === '0,00' || amount === '0.00' || amount === '0') {
      setAmount('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = amount.trim() === ''
      ? (chequeNature === 'A_BLANC' ? 0 : NaN)
      : parseDecimalInput(amount);

    if (chequeNature === 'A_BLANC') {
      if (isNaN(parsedAmount) || parsedAmount < 0) {
        setFormError('Pour un chèque à blanc, le montant doit être 0,00 DA ou un montant positif.');
        return;
      }
    } else if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Veuillez saisir un montant valide supérieur à 0,00 DA.');
      return;
    }

    const finalChequeNumber = chequeNumber.trim() || `CHQ-${Math.floor(100000 + Math.random() * 900000)}`;

    const payload: Partial<TransitCheque> = {
      chequeNumber: finalChequeNumber,
      chequeNature,
      bankName: editingCheque?.bankName && editingCheque.bankName.toUpperCase().includes('BEA')
        ? editingCheque.bankName
        : (defaultBankName || 'BEA Constantine (Banque Extérieure d\'Algérie)'),
      direction,
      category,
      expenseNature: expenseNature || undefined,
      amount: parsedAmount,
      currency,
      dossierNumber: dossierNumber.trim(),
      clientName: clientName.trim(),
      beneficiary: beneficiary.trim().toUpperCase(),
      dateEmission,
      dateDemandeCheque: dateDemandeCheque || undefined,
      dateRecuChequeDfc: dateRecuChequeDfc || undefined,
      dateEcheance: dateEcheance || undefined,
      coursierName: coursierName || undefined,
      status,
      observations: observations.trim() || undefined,
    };

    if (category === 'CAUTION_CONTENEUR') {
      const containerNumbers = containerNumbersStr
        .split(',')
        .map(s => s.trim().toUpperCase())
        .filter(Boolean);

      payload.containerInfo = {
        containerNumbers: containerNumbers.length > 0 ? containerNumbers : ['CNTR-AUTO-01'],
        containerType,
        shippingLine,
        franchiseDays: Number(franchiseDays) || 14,
        restitutionDeadline: restitutionDeadline || dateEmission,
        depotLocation: depotLocation || undefined,
        restitutionStatus: editingCheque?.containerInfo?.restitutionStatus || 'CHEZ_CLIENT',
        actualReturnDate: editingCheque?.containerInfo?.actualReturnDate,
        interchangeNumber: editingCheque?.containerInfo?.interchangeNumber
      };
    }

    onSave(payload);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto backdrop-blur-xs">
      <div className="bg-white border border-slate-300 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-100 text-cyan-800 border border-cyan-200">
              <FileText className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900">
              {editingCheque ? 'Modifier le Chèque de Transit' : 'Émettre un Nouveau Chèque de Transit'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800 font-semibold text-xs">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          
          {/* Section 1: Nature de chèque & Montant du Chèque */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Nature de chèque <span className="text-rose-500">*</span>
              </label>
              <select
                value={chequeNature}
                onChange={e => handleChequeNatureChange(e.target.value as ChequeNature)}
                className={`w-full border rounded-xl p-2.5 font-bold focus:outline-none cursor-pointer transition-colors ${
                  chequeNature === 'A_BLANC'
                    ? 'bg-red-50 border-red-400 text-red-700 focus:border-red-600'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-cyan-600'
                }`}
              >
                <option value="ORDINAIRE" className="text-slate-900">Chèque Ordinaire</option>
                <option value="VISE" className="text-indigo-800">Chèque visé</option>
                <option value="A_BLANC" className="text-red-700 font-bold">Chèque à Blanc</option>
              </select>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">Réf. chèque :</span>
                <input
                  type="text"
                  value={chequeNumber}
                  onChange={e => setChequeNumber(e.target.value)}
                  placeholder="ex: CHQ-804192"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-800 font-mono font-semibold focus:outline-none focus:border-cyan-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1 gap-2">
                <label className="block text-slate-700 font-semibold">
                  Montant du Chèque {chequeNature !== 'A_BLANC' && <span className="text-rose-500">*</span>}
                </label>
                {chequeNature === 'A_BLANC' && (
                  <span className="text-[10px] bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded border border-red-300 whitespace-nowrap">
                    Chèque à Blanc · 0,00
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  required={chequeNature !== 'A_BLANC'}
                  placeholder="0,00"
                  value={amount}
                  onChange={e => {
                    const sanitized = e.target.value.replace(/[^0-9.,\s]/g, '');
                    setAmount(sanitized);
                    if (formError) setFormError(null);
                  }}
                  onFocus={() => {
                    if (amount.trim()) {
                      setAmount(amount.replace(/[\s\u00A0\u202F]/g, ''));
                    }
                  }}
                  onBlur={() => {
                    if (amount.trim() === '') return;
                    const parsed = parseDecimalInput(amount);
                    if (Number.isFinite(parsed) && parsed >= 0) {
                      setAmount(formatDecimalInput(parsed));
                    }
                  }}
                  className={`flex-1 min-w-0 border rounded-xl p-2.5 font-mono font-bold text-sm focus:outline-none ${
                    chequeNature === 'A_BLANC'
                      ? 'border-red-400 bg-red-50/40 text-red-700 focus:border-red-600'
                      : 'bg-white border-slate-300 text-slate-900 focus:border-cyan-600'
                  }`}
                />
                <div className="w-16 bg-slate-100 border border-slate-300 rounded-xl px-2 py-2.5 text-slate-900 font-mono font-extrabold flex items-center justify-center text-center text-xs select-none shrink-0">
                  DA
                </div>
              </div>
              {chequeNature === 'A_BLANC' && (
                <p className="text-[11px] text-red-700 font-medium mt-1">
                  {editingCheque
                    ? 'Saisissez le montant définitif ci-dessus dès réception des factures.'
                    : 'Le montant reste à 0,00 DA à l\'émission. Modifiez ce chèque dès réception des factures.'}
                </p>
              )}
            </div>
          </div>

          {/* Section 2: Catégorie & Nature de dépenses dépendante */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Catégorie <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={e => handleCategoryChange(e.target.value as ChequeCategory)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 cursor-pointer"
              >
                <option value="FRAIS_MARITIMES">1. FFM – Fret et frais maritimes</option>
                <option value="MANUTENTION_PORT">2. FPM – Frais portuaires et manutention</option>
                <option value="DROITS_DOUANE">3. DTD – Droits et taxes douaniers</option>
                <option value="HONORAIRES_TRANSIT">4. HFT – Honoraires et frais de transit</option>
                <option value="TRANSPORT_TRACTION">5. FTT – Transport terrestre</option>
                <option value="ASSURANCE_CAAT">6. ASS – Assurance importation</option>
                <option value="CAUTION_CONTENEUR">7. CC – Cautions et consignations</option>
                <option value="CX">8. Pénalités & Amendes (CX)</option>
                <option value="AUTRE_DEBOURS">9. AFD – Autres frais et débours</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Nature de dépenses <span className="text-rose-500">*</span>
              </label>
              <select
                value={expenseNature}
                onChange={e => setExpenseNature(e.target.value)}
                className="w-full bg-cyan-50/50 border border-cyan-300 rounded-xl p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 cursor-pointer"
              >
                {(CATEGORY_EXPENSE_NATURES[category] || []).map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
                {expenseNature && !(CATEGORY_EXPENSE_NATURES[category] || []).includes(expenseNature) && (
                  <option value={expenseNature}>{expenseNature}</option>
                )}
              </select>
            </div>
          </div>

          {/* Section 3: Fournisseur & N° Bon de Commande & Bénéficiaire */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Nom Fournisseur <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                list="dossiers-list"
                value={dossierNumber}
                onChange={e => handleDossierChange(e.target.value)}
                placeholder="ex: FLSMIDTH, SINOMA..."
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-bold focus:outline-none focus:border-cyan-600"
              />
              <datalist id="dossiers-list">
                {dossiers.map(d => (
                  <option key={d.id} value={d.dossierNumber}>
                    BC: {d.clientName} (Facture {d.blNumber})
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                N° BC/CNT <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                placeholder="ex: BC-2026-04192 / CNT-2026-015"
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-bold font-mono focus:outline-none focus:border-cyan-600"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Bénéficiaire du chèque <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={beneficiary}
                onChange={e => setBeneficiary(e.target.value.toUpperCase())}
                placeholder="EX: CMA CGM, DOUANE, PORT..."
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-semibold uppercase focus:outline-none focus:border-cyan-600"
              />
            </div>
          </div>

          {/* Specific container caution box */}
          {isContainerCaution && (
            <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                <Container className="h-4 w-4 text-amber-700" />
                <span>Détails de la Consignation & Cautions Conteneurs</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">
                    Numéros des conteneurs (séparés par des virgules) :
                  </label>
                  <input
                    type="text"
                    value={containerNumbersStr}
                    onChange={e => setContainerNumbersStr(e.target.value)}
                    placeholder="MSCU8129031, MSCU8129047..."
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono font-bold focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Armateur / Compagnie :
                  </label>
                  <select
                    value={shippingLine}
                    onChange={e => {
                      setShippingLine(e.target.value);
                      if (!beneficiary || beneficiary.toUpperCase().includes('MARITIME')) {
                        setBeneficiary(`${e.target.value} - CONSIGNATION`.toUpperCase());
                      }
                    }}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-amber-500"
                  >
                    {SHIPPING_LINES.map(line => (
                      <option key={line} value={line}>{line}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Type de conteneurs :
                  </label>
                  <select
                    value={containerType}
                    onChange={e => setContainerType(e.target.value as any)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:outline-none focus:border-amber-500"
                  >
                    <option value="40_HC">40' High Cube</option>
                    <option value="20_DRY">20' Dry Standard</option>
                    <option value="40_DRY">40' Dry Standard</option>
                    <option value="REEFER">Reefer (Frigorifique)</option>
                    <option value="OPEN_TOP">Open Top</option>
                    <option value="AUTRE">Autre équipement</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Franchise (jours) :
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={franchiseDays}
                    onChange={e => {
                      const val = parseInt(e.target.value) || 14;
                      setFranchiseDays(val);
                      const d = new Date(dateEmission || Date.now());
                      d.setDate(d.getDate() + val);
                      setRestitutionDeadline(d.toISOString().slice(0, 10));
                    }}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono font-bold focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Date limite retour vide :
                  </label>
                  <input
                    type="date"
                    value={restitutionDeadline}
                    onChange={e => setRestitutionDeadline(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Dates de suivi chèque (Demande, Reçu DFC, Émission) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-cyan-50/50 p-3.5 rounded-2xl border border-cyan-200/80">
            <div>
              <label className="block text-slate-800 font-bold mb-1">
                Date Demande Chèque
              </label>
              <input
                type="date"
                value={dateDemandeCheque}
                onChange={e => setDateDemandeCheque(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:outline-none focus:border-cyan-600"
              />
            </div>

            <div>
              <label className="block text-slate-800 font-bold mb-1">
                Date Reçu de Chèque (DFC)
              </label>
              <input
                type="date"
                value={dateRecuChequeDfc}
                onChange={e => setDateRecuChequeDfc(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:outline-none focus:border-cyan-600"
              />
            </div>

            <div>
              <label className="block text-slate-800 font-bold mb-1">
                Date Remis à Transitaires
              </label>
              <input
                type="date"
                required
                value={dateEmission}
                onChange={e => setDateEmission(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:outline-none focus:border-cyan-600"
              />
            </div>
          </div>

          {/* Section 4B: Logistique coursier & statut */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-700 font-semibold">
                  Déclarant / Coursier Assigné <span className="text-cyan-700 font-normal text-xs">(2 choix)</span>
                </label>
                <span className="text-[10px] text-cyan-800 font-bold bg-cyan-50 px-2 py-0.5 rounded-full border border-cyan-200">
                  2 Déclarants
                </span>
              </div>
              <select
                value={coursierName}
                onChange={e => setCoursierName(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-bold focus:outline-none focus:border-cyan-600 cursor-pointer"
              >
                {TRANSIT_AGENTS.map(agent => (
                  <option key={agent} value={agent}>{agent}</option>
                ))}
              </select>

              {/* 2 choix directs cliquables */}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {TRANSIT_AGENTS.map(agent => (
                  <button
                    key={agent}
                    type="button"
                    onClick={() => setCoursierName(agent)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      coursierName === agent
                        ? 'bg-cyan-100 text-cyan-950 border-cyan-400 ring-1 ring-cyan-500 font-bold shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {agent}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Statut du Chèque
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as ChequeStatus)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-cyan-600"
              >
                <option value="EMIS">Émis (En caisse)</option>
                <option value="REMIS_COURSIER">Remis au coursier</option>
                <option value="DEPOSE">Déposé (Au guichet)</option>
                <option value="DECAISSE">Décaissé (Débité)</option>
                <option value="ENCAISSE">Encaissé (Si reçu)</option>
                <option value="A_RECUPERER">À Récupérer (Vide rendu)</option>
                <option value="RECUPERE">Caution Récupérée</option>
                <option value="LITIGE">En Litige / Surestarie</option>
                <option value="ANNULE">Annulé</option>
              </select>
            </div>
          </div>

          {/* Observations */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Observations, références & notes de transit :
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={e => setObservations(e.target.value)}
              placeholder="ex: Conteneur destiné à l'usine d'Oran, déconsignation prioritaire..."
              className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-cyan-600"
            />
          </div>

          {/* Footer buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors text-xs cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-md shadow-cyan-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>{editingCheque ? 'Enregistrer les Modifications' : 'Créer le Chèque'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
