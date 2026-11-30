import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Plus, 
  FileText,
  Printer,
  ChevronDown,
  CheckSquare,
  Square,
  UserCheck,
  ExternalLink,
  Edit3,
  Trash2,
  Building2,
  Tag,
  X,
  AlertTriangle
} from 'lucide-react';
import { TransitCheque, TransitDossier, ChequeStatus, ChequeCategory, ChequeNature } from '../types/transit';
import { formatAmount, formatShortDate, STATUS_CONFIG, CATEGORY_LABELS, CHEQUE_NATURE_LABELS, CATEGORY_EXPENSE_NATURES, normalizeExpenseNature, findOrphanChequesWithoutDossier } from '../utils/storage';

interface ChequesTableViewProps {
  cheques: TransitCheque[];
  dossiers?: TransitDossier[];
  onOpenNewCheque: () => void;
  onOpenChequeDetail: (cheque: TransitCheque) => void;
  onEditCheque: (cheque: TransitCheque) => void;
  onDeleteCheque: (id: string) => void;
  onCleanupOrphanCheques?: (orphanIds: string[]) => void;
  onUpdateStatus: (id: string, newStatus: ChequeStatus, comment?: string) => void;
  onGenerateBordereauForSelection: (selectedCheques: TransitCheque[]) => void;
  onFilteredChequesChange?: (filtered: TransitCheque[], hasFilters: boolean) => void;
  selectedCurrency: string;
  initialFilter?: { type: string; value: string } | null;
}

export const ChequesTableView: React.FC<ChequesTableViewProps> = ({
  cheques,
  dossiers,
  onOpenNewCheque,
  onOpenChequeDetail,
  onEditCheque,
  onDeleteCheque,
  onCleanupOrphanCheques,
  onUpdateStatus,
  onGenerateBordereauForSelection,
  onFilteredChequesChange,
  selectedCurrency,
  initialFilter
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ChequeStatus | 'ALL' | 'CIRCULATION'>(
    initialFilter?.type === 'status' ? (initialFilter.value as any) : 'ALL'
  );
  const [categoryFilter, setCategoryFilter] = useState<ChequeCategory | 'ALL'>(
    initialFilter?.type === 'category' ? (initialFilter.value as any) : 'ALL'
  );
  const [beneficiaryFilter, setBeneficiaryFilter] = useState<string>(
    initialFilter?.type === 'beneficiary' ? initialFilter.value : 'ALL'
  );
  const [expenseNatureFilter, setExpenseNatureFilter] = useState<string>('ALL');
  const [natureFilter, setNatureFilter] = useState<ChequeNature | 'ALL'>(
    initialFilter?.type === 'nature' ? (initialFilter.value as ChequeNature) : 'ALL'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quickStatusMenuId, setQuickStatusMenuId] = useState<string | null>(null);
  const [chequePendingDelete, setChequePendingDelete] = useState<TransitCheque | null>(null);

  // Sync initial filter if changed from external navigation
  useEffect(() => {
    if (initialFilter) {
      if (initialFilter.type === 'status') setStatusFilter(initialFilter.value as any);
      if (initialFilter.type === 'category') setCategoryFilter(initialFilter.value as any);
      if (initialFilter.type === 'beneficiary') setBeneficiaryFilter(initialFilter.value);
      if (initialFilter.type === 'nature') setNatureFilter(initialFilter.value as ChequeNature);
    }
  }, [initialFilter]);

  // Unique beneficiaries list with cheque count
  const uniqueBeneficiaries = useMemo(() => {
    const map = new Map<string, number>();
    cheques.forEach(c => {
      const b = c.beneficiary?.trim();
      if (b) {
        map.set(b, (map.get(b) || 0) + 1);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  }, [cheques]);

  // Filtered cheques
  const filteredCheques = useMemo(() => {
    return cheques.filter(c => {
      // Text search
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const natureLabel = (CHEQUE_NATURE_LABELS[c.chequeNature || 'ORDINAIRE']?.label || '').toLowerCase();
        const matchNature = natureLabel.includes(q);
        const matchNumber = c.chequeNumber.toLowerCase().includes(q);
        const matchDossier = c.dossierNumber.toLowerCase().includes(q);
        const matchClient = c.clientName.toLowerCase().includes(q);
        const matchBeneficiary = c.beneficiary.toLowerCase().includes(q);
        const matchBank = c.bankName.toLowerCase().includes(q);
        const matchCoursier = (c.coursierName || '').toLowerCase().includes(q);
        const matchExpenseNature = (c.expenseNature || '').toLowerCase().includes(q);
        const matchCategory = (CATEGORY_LABELS[c.category]?.label || '').toLowerCase().includes(q);
        const matchContainer = (c.containerInfo?.containerNumbers || []).some(cn => cn.toLowerCase().includes(q));
        const matchEIR = (c.containerInfo?.interchangeNumber || '').toLowerCase().includes(q);

        if (!matchNature && !matchNumber && !matchDossier && !matchClient && !matchBeneficiary && !matchBank && !matchCoursier && !matchExpenseNature && !matchCategory && !matchContainer && !matchEIR) {
          return false;
        }
      }

      // Status filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'CIRCULATION') {
          if (c.status !== 'REMIS_COURSIER' && c.status !== 'DEPOSE') return false;
        } else if (c.status !== statusFilter) {
          return false;
        }
      }

      // Category / Nature filter
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) {
        return false;
      }

      // Beneficiary filter
      if (beneficiaryFilter !== 'ALL' && c.beneficiary !== beneficiaryFilter) {
        return false;
      }

      // Expense nature filter
      if (expenseNatureFilter !== 'ALL' && normalizeExpenseNature(c.expenseNature) !== expenseNatureFilter) {
        return false;
      }

      // Cheque Nature filter (ordinaire / visé / à blanc)
      if (natureFilter !== 'ALL' && (c.chequeNature || 'ORDINAIRE') !== natureFilter) {
        return false;
      }

      return true;
    });
  }, [cheques, searchTerm, statusFilter, categoryFilter, beneficiaryFilter, expenseNatureFilter, natureFilter]);

  const handleCategoryFilterChange = (nextCategory: ChequeCategory | 'ALL') => {
    setCategoryFilter(nextCategory);
    if (
      nextCategory !== 'ALL' &&
      expenseNatureFilter !== 'ALL' &&
      !(CATEGORY_EXPENSE_NATURES[nextCategory] || []).includes(expenseNatureFilter)
    ) {
      setExpenseNatureFilter('ALL');
    }
  };

  // Active filters count
  const hasActiveFilters = searchTerm !== '' || 
    statusFilter !== 'ALL' || 
    categoryFilter !== 'ALL' || 
    beneficiaryFilter !== 'ALL' || 
    expenseNatureFilter !== 'ALL' ||
    natureFilter !== 'ALL';

  const resetAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setBeneficiaryFilter('ALL');
    setExpenseNatureFilter('ALL');
    setNatureFilter('ALL');
  };

  // Automatically reset manual row selections whenever filters change so stale cheques don't contaminate the filtered view
  useEffect(() => {
    setSelectedIds([]);
  }, [searchTerm, statusFilter, categoryFilter, beneficiaryFilter, expenseNatureFilter, natureFilter]);

  // Report filtered cheques up to parent so header buttons also stay in sync
  useEffect(() => {
    onFilteredChequesChange?.(filteredCheques, hasActiveFilters);
  }, [filteredCheques, hasActiveFilters, onFilteredChequesChange]);

  // Bulk selection handling
  const toggleSelectAll = () => {
    if (selectedIds.length === filteredCheques.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCheques.map(c => c.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handlePrintBordereau = () => {
    // If user has specific checkboxes selected that exist in the currently filtered list:
    const activeSelectedInFilter = selectedIds.filter(id => filteredCheques.some(c => c.id === id));
    
    if (activeSelectedInFilter.length > 0) {
      const selected = cheques.filter(c => activeSelectedInFilter.includes(c.id));
      onGenerateBordereauForSelection(selected);
    } else if (hasActiveFilters && filteredCheques.length > 0) {
      // Direct automatic printing of ALL filtered cheques (e.g. 2 cheques from Droits Douane)
      onGenerateBordereauForSelection(filteredCheques);
    } else if (filteredCheques.length > 0) {
      // No filter active, send all current cheques
      onGenerateBordereauForSelection(filteredCheques);
    } else {
      onGenerateBordereauForSelection([]);
    }
  };

  const totalFilteredAmount = filteredCheques
    .filter(c => c.direction === 'EMIS' && c.status !== 'ANNULE')
    .reduce((sum, c) => sum + c.amount, 0);

  return (
    <div className="space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Rechercher par nature (ordinaire, visé, à blanc), N° chèque, fournisseur, bénéficiaire, banque..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-cyan-600 focus:bg-white transition-all font-medium"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Quick Primary Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintBordereau}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                selectedIds.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/30 ring-2 ring-amber-400/50'
                  : hasActiveFilters && filteredCheques.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/30 ring-2 ring-amber-400/50'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-2xs'
              }`}
              title={
                selectedIds.length > 0
                  ? `Imprimer le bordereau pour les ${selectedIds.length} chèque(s) sélectionné(s)`
                  : hasActiveFilters && filteredCheques.length > 0
                  ? `Imprimer automatiquement le bordereau pour les ${filteredCheques.length} chèque(s) filtré(s)`
                  : 'Générer et imprimer un bordereau de remise ou décharge'
              }
            >
              <Printer className={`h-4 w-4 ${selectedIds.length > 0 || (hasActiveFilters && filteredCheques.length > 0) ? 'text-white' : 'text-amber-600'}`} />
              <span>
                {selectedIds.length > 0
                  ? `Imprimer Bordereau (${selectedIds.length} sélectionné${selectedIds.length > 1 ? 's' : ''})`
                  : hasActiveFilters && filteredCheques.length > 0
                  ? `Imprimer les ${filteredCheques.length} chèque${filteredCheques.length > 1 ? 's' : ''} filtré${filteredCheques.length > 1 ? 's' : ''}`
                  : 'Imprimer Bordereau'}
              </span>
            </button>

            <button
              onClick={onOpenNewCheque}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm shadow-cyan-600/30 transition-all whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Nouveau Chèque</span>
            </button>
          </div>
        </div>

        {/* Primary Dropdown Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 text-xs">
          {/* 1. Filtre par Nature (Catégorie) */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-cyan-700" />
              <span>Nature de Débours</span>
            </label>
            <select
              value={categoryFilter}
              onChange={e => handleCategoryFilterChange(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 focus:bg-white"
            >
              <option value="ALL">Toutes les natures ({cheques.length})</option>
              {Object.entries(CATEGORY_LABELS).map(([catKey, catVal]) => {
                const count = cheques.filter(c => c.category === catKey).length;
                if (catKey === 'AVANCE_PROVISION' && count === 0) return null;
                return (
                  <option key={catKey} value={catKey}>
                    {catVal.label} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* 2. Filtre par Bénéficiaire */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-cyan-700" />
              <span>Bénéficiaire</span>
            </label>
            <select
              value={beneficiaryFilter}
              onChange={e => setBeneficiaryFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 focus:bg-white truncate"
            >
              <option value="ALL">Tous les bénéficiaires ({uniqueBeneficiaries.length})</option>
              {uniqueBeneficiaries.map(([beneficiaryName, count]) => (
                <option key={beneficiaryName} value={beneficiaryName}>
                  {beneficiaryName} ({count})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Filtre par Nature de chèque */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <FileText className="h-3.5 w-3.5 text-cyan-700" />
              <span>Nature de chèque</span>
            </label>
            <select
              value={natureFilter}
              onChange={e => setNatureFilter(e.target.value as ChequeNature | 'ALL')}
              className={`w-full border rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer truncate ${
                natureFilter === 'A_BLANC'
                  ? 'bg-red-50 border-red-400 text-red-700 focus:border-red-600'
                  : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-600 focus:bg-white'
              }`}
            >
              <option value="ALL">Toutes natures de chèque ({cheques.length})</option>
              {(Object.entries(CHEQUE_NATURE_LABELS) as [ChequeNature, typeof CHEQUE_NATURE_LABELS['ORDINAIRE']][]).map(([key, val]) => {
                const count = cheques.filter(c => (c.chequeNature || 'ORDINAIRE') === key).length;
                return (
                  <option key={key} value={key} className={key === 'A_BLANC' ? 'text-red-700 font-bold' : ''}>
                    {val.label} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* 4. Filtre par Statut */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-cyan-700" />
              <span>Statut du Chèque</span>
            </label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 focus:bg-white"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="CIRCULATION">En circulation (Coursier / Déposé)</option>
              <option value="A_RECUPERER">À Récupérer (Vide rendu)</option>
              <option value="REMIS_COURSIER">Remis au coursier</option>
              <option value="DEPOSE">Déposé au guichet</option>
              <option value="DECAISSE">Décaissé (Débité)</option>
              <option value="RECUPERE">Caution Récupérée</option>
              <option value="EMIS">Émis (En caisse)</option>
              <option value="LITIGE">Litige / Surestarie</option>
              <option value="ANNULE">Annulé</option>
            </select>
          </div>

          {/* 5. Filtre par Nature de dépenses */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
              <FileText className="h-3.5 w-3.5 text-cyan-700" />
              <span>Nature de dépenses</span>
            </label>
            <select
              value={expenseNatureFilter}
              onChange={e => setExpenseNatureFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-cyan-600 focus:bg-white truncate"
            >
              <option value="ALL">Toutes natures de dépenses</option>
              {categoryFilter !== 'ALL' ? (
                (CATEGORY_EXPENSE_NATURES[categoryFilter] || []).map(item => {
                  const count = cheques.filter(
                    c => c.category === categoryFilter && normalizeExpenseNature(c.expenseNature) === item
                  ).length;
                  return (
                    <option key={item} value={item}>
                      {item} ({count})
                    </option>
                  );
                })
              ) : (
                Object.entries(CATEGORY_LABELS).map(([catKey, catVal]) => {
                  const items = CATEGORY_EXPENSE_NATURES[catKey as ChequeCategory] || [];
                  if (items.length === 0) return null;
                  return (
                    <optgroup key={catKey} label={catVal.label}>
                      {items.map(item => {
                        const count = cheques.filter(c => normalizeExpenseNature(c.expenseNature) === item).length;
                        return (
                          <option key={`${catKey}-${item}`} value={item}>
                            {item} ({count})
                          </option>
                        );
                      })}
                    </optgroup>
                  );
                })
              )}
            </select>
          </div>
        </div>

        {/* Quick Pills for Nature & Fast Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-bold uppercase mr-1">Accès rapide :</span>
            
            {/* Quick Nature de chèque buttons */}
            <button
              onClick={() => setNatureFilter(natureFilter === 'ORDINAIRE' ? 'ALL' : 'ORDINAIRE')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                natureFilter === 'ORDINAIRE'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300'
              }`}
              title="Filtrer les chèques ordinaires"
            >
              <span>Chèque Ordinaire</span>
              <span className={`text-[10px] px-1 rounded ${natureFilter === 'ORDINAIRE' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                {cheques.filter(c => (c.chequeNature || 'ORDINAIRE') === 'ORDINAIRE').length}
              </span>
            </button>

            <button
              onClick={() => setNatureFilter(natureFilter === 'VISE' ? 'ALL' : 'VISE')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                natureFilter === 'VISE'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100 border border-indigo-200'
              }`}
              title="Filtrer les chèques visés"
            >
              <span>Chèque visé</span>
              <span className={`text-[10px] px-1 rounded ${natureFilter === 'VISE' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-900'}`}>
                {cheques.filter(c => c.chequeNature === 'VISE').length}
              </span>
            </button>

            {/* Nature quick buttons */}
            <button
              onClick={() => handleCategoryFilterChange('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === 'ALL'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Toutes natures
            </button>
            <button
              onClick={() => handleCategoryFilterChange(categoryFilter === 'CAUTION_CONTENEUR' ? 'ALL' : 'CAUTION_CONTENEUR')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === 'CAUTION_CONTENEUR'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              Cautions &amp; Consign. (CC)
            </button>
            <button
              onClick={() => handleCategoryFilterChange(categoryFilter === 'DROITS_DOUANE' ? 'ALL' : 'DROITS_DOUANE')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === 'DROITS_DOUANE'
                  ? 'bg-emerald-600 text-white font-bold'
                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              Droits Douane (DTD)
            </button>
            <button
              onClick={() => handleCategoryFilterChange(categoryFilter === 'FRAIS_MARITIMES' ? 'ALL' : 'FRAIS_MARITIMES')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === 'FRAIS_MARITIMES'
                  ? 'bg-cyan-600 text-white font-bold'
                  : 'bg-cyan-50 text-cyan-900 border border-cyan-200 hover:bg-cyan-100'
              }`}
            >
              Fret &amp; Maritimes (FFM)
            </button>
            <button
              onClick={() => handleCategoryFilterChange(categoryFilter === 'MANUTENTION_PORT' ? 'ALL' : 'MANUTENTION_PORT')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === 'MANUTENTION_PORT'
                  ? 'bg-indigo-600 text-white font-bold'
                  : 'bg-indigo-50 text-indigo-900 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              Port &amp; Manutention (FPM)
            </button>

            <button
              onClick={() => setNatureFilter(natureFilter === 'A_BLANC' ? 'ALL' : 'A_BLANC')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                natureFilter === 'A_BLANC'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-red-50 text-red-700 border border-red-300 hover:bg-red-100'
              }`}
              title="Afficher les chèques à blanc (en attente de facture)"
            >
              <span>Chèques à Blanc</span>
              <span className={`text-[10px] px-1 rounded ${natureFilter === 'A_BLANC' ? 'bg-white/20 text-white' : 'bg-red-200/80 text-red-900'}`}>
                {cheques.filter(c => c.chequeNature === 'A_BLANC').length}
              </span>
            </button>
          </div>

          {/* Reset button if any filter is active */}
          {hasActiveFilters && (
            <button
              onClick={resetAllFilters}
              className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 hover:underline cursor-pointer ml-auto"
            >
              <X className="h-3.5 w-3.5" />
              <span>Effacer tous les filtres</span>
            </button>
          )}
        </div>

        {/* Active Filter Badges */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
            <span className="text-[11px] text-slate-500 font-medium">Filtres actifs :</span>
            
            {natureFilter !== 'ALL' && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                natureFilter === 'A_BLANC'
                  ? 'bg-red-100 text-red-800 border-red-300'
                  : 'bg-amber-100 text-amber-950 border-amber-300'
              }`}>
                Nature de chèque: {CHEQUE_NATURE_LABELS[natureFilter]?.label || natureFilter}
                <button onClick={() => setNatureFilter('ALL')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {categoryFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-amber-200">
                Catégorie: {CATEGORY_LABELS[categoryFilter]?.short || categoryFilter}
                <button onClick={() => setCategoryFilter('ALL')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {beneficiaryFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 bg-cyan-100 text-cyan-900 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-cyan-200">
                Bénéficiaire: {beneficiaryFilter}
                <button onClick={() => setBeneficiaryFilter('ALL')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {statusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 bg-slate-200 text-slate-800 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-slate-300">
                Statut: {statusFilter}
                <button onClick={() => setStatusFilter('ALL')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {expenseNatureFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 bg-teal-100 text-teal-900 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-teal-200">
                Nature de dépenses: {expenseNatureFilter}
                <button onClick={() => setExpenseNatureFilter('ALL')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {searchTerm && (
              <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-slate-200">
                Texte: "{searchTerm}"
                <button onClick={() => setSearchTerm('')} className="hover:text-black">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {/* Quick Direct Print Button for Filtered Cheques */}
            {filteredCheques.length > 0 && (
              <button
                onClick={handlePrintBordereau}
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer animate-fadeIn"
                title={`Imprimer automatiquement le bordereau pour les ${filteredCheques.length} chèque(s) filtré(s)`}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Imprimer les {filteredCheques.length} chèque{filteredCheques.length > 1 ? 's' : ''} filtré{filteredCheques.length > 1 ? 's' : ''}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Orphan cheques from already-deleted dossiers warning banner */}
      {(() => {
        if (!dossiers || !onCleanupOrphanCheques) return null;
        const orphans = findOrphanChequesWithoutDossier(cheques, dossiers);
        if (orphans.length === 0) return null;
        return (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 text-rose-900 font-semibold">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                <strong>{orphans.length}</strong> chèque(s) appartiennent à des dossiers supprimés ou inexistants.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCleanupOrphanCheques(orphans.map(o => o.id))}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Supprimer les {orphans.length} chèque(s) orphelin(s)</span>
            </button>
          </div>
        );
      })()}

      {/* Summary count and total */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 font-medium">
        <div className="flex items-center gap-2.5">
          <span>{filteredCheques.length} chèque(s) trouvé(s)</span>
          {hasActiveFilters && filteredCheques.length > 0 && (
            <button
              onClick={handlePrintBordereau}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold border border-amber-200 transition-colors cursor-pointer text-[11px]"
              title="Générer directement le bordereau d'émargement pour les chèques filtrés"
            >
              <Printer className="h-3 w-3 text-amber-700" />
              <span>Imprimer cette liste ({filteredCheques.length})</span>
            </button>
          )}
          {selectedIds.length > 0 && (
            <span className="text-cyan-700 font-bold">({selectedIds.length} sélectionné(s))</span>
          )}
        </div>
        <div className="font-mono">
          Total débours affichés : <span className="font-bold text-slate-900">{formatAmount(totalFilteredAmount, selectedCurrency)}</span>
        </div>
      </div>

      {/* Selected Cheques Action Banner */}
      {selectedIds.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs animate-fadeIn">
          <div className="flex items-center gap-2 text-amber-950 font-bold">
            <Printer className="h-4 w-4 text-amber-700 shrink-0" />
            <span>{selectedIds.length} chèque(s) sélectionné(s) pour le bordereau</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintBordereau}
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 shadow-sm shadow-amber-600/30 transition-all cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Générer le Bordereau d'Émargement</span>
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold transition-colors cursor-pointer"
            >
              Désélectionner tout
            </button>
          </div>
        </div>
      )}

      {/* Cheques Main Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 w-8">
                  <button 
                    onClick={toggleSelectAll}
                    className="text-slate-400 hover:text-slate-800 cursor-pointer"
                  >
                    {selectedIds.length > 0 && selectedIds.length === filteredCheques.length ? (
                      <CheckSquare className="h-4 w-4 text-cyan-600" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3 font-bold text-slate-700">Nature de chèque & Banque</th>
                <th className="py-3 px-3 font-bold text-slate-700">Fournisseur / N° BC</th>
                <th className="py-3 px-3 font-bold text-slate-700">Bénéficiaire & Nature</th>
                <th className="py-3 px-3 font-bold text-slate-700">Montant</th>
                <th className="py-3 px-3 font-bold text-slate-700">Déclarant / Coursier</th>
                <th className="py-3 px-4 font-bold text-slate-700 min-w-[200px]">Statut</th>
                <th className="py-3 px-3 font-bold text-slate-700">Échéance / Suivi</th>
                <th className="py-3 px-3 text-right font-bold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCheques.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <FileText className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                    Aucun chèque de transit ne correspond aux critères de recherche.
                  </td>
                </tr>
              ) : (
                filteredCheques.map(chq => {
                  const statusCfg = STATUS_CONFIG[chq.status] || STATUS_CONFIG.BROUILLON;
                  const catCfg = CATEGORY_LABELS[chq.category];
                  const natureCfg = CHEQUE_NATURE_LABELS[chq.chequeNature || 'ORDINAIRE'];
                  const isBlankPending = chq.chequeNature === 'A_BLANC' && chq.amount === 0;
                  const isSelected = selectedIds.includes(chq.id);

                  return (
                    <tr 
                      key={chq.id}
                      className={`hover:bg-slate-50 transition-colors ${
                        isSelected ? 'bg-cyan-50/50' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3">
                        <button
                          onClick={() => toggleSelectOne(chq.id)}
                          className="text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-cyan-600" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      {/* Nature de chèque, Ref & Bank */}
                      <td className="py-3 px-3">
                        <div 
                          onClick={() => onOpenChequeDetail(chq)}
                          className="cursor-pointer flex flex-wrap items-center gap-1.5"
                        >
                          <span className={`text-[11px] px-2 py-0.5 rounded-md border font-bold ${natureCfg.bgClass} ${natureCfg.textClass} ${natureCfg.borderClass}`}>
                            {natureCfg.label}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-600 hover:text-cyan-700">
                            {chq.chequeNumber}
                          </span>
                          {chq.direction === 'RECU' && (
                            <span className="text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded font-sans border border-teal-300 font-bold">
                              Reçu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[170px] font-medium flex items-center gap-1" title={chq.bankName}>
                          {chq.bankName.toLowerCase().includes('bea') ? (
                            <span className="text-[9px] bg-blue-100 text-blue-900 font-extrabold px-1 py-0.2 rounded border border-blue-200 tracking-wider">
                              BEA
                            </span>
                          ) : null}
                          <span className="truncate">{chq.bankName}</span>
                        </div>
                      </td>

                      {/* Fournisseur & N° Bon de Commande */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-cyan-900 truncate max-w-[170px]" title={`Fournisseur: ${chq.dossierNumber}`}>
                          {chq.dossierNumber}
                        </div>
                        <div className="text-xs text-slate-700 truncate max-w-[170px] font-semibold font-mono" title={`N° BC: ${chq.clientName}`}>
                          BC: {chq.clientName}
                        </div>
                      </td>

                      {/* Beneficiary & Category */}
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 truncate max-w-[200px]" title={chq.beneficiary}>
                          {chq.beneficiary}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 font-medium flex-wrap">
                          <span>{catCfg?.short || chq.category}</span>
                          {chq.expenseNature && (
                            <span className="text-[11px] text-cyan-800 font-semibold">
                              · {chq.expenseNature}
                            </span>
                          )}
                          {chq.containerInfo && (
                            <span className="text-amber-800 font-mono text-[11px] font-bold">
                              ({chq.containerInfo.shippingLine})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-3 px-3">
                        {isBlankPending ? (
                          <div>
                            <div className="font-mono font-bold text-red-700 text-sm">
                              0,00&nbsp;{chq.currency}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="text-[10px] text-red-700 font-semibold">
                                En attente facture
                              </span>
                              <button
                                type="button"
                                onClick={() => onEditCheque(chq)}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 hover:bg-red-200 text-red-800 border border-red-300 font-bold cursor-pointer transition-colors"
                              >
                                Saisir montant
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-mono font-bold text-slate-900 text-sm">
                              {formatAmount(chq.amount, chq.currency)}
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              Remis transitaires le {formatShortDate(chq.dateEmission)}
                            </div>
                          </>
                        )}
                        {(chq.dateDemandeCheque || chq.dateRecuChequeDfc) && (
                          <div className="text-[10px] text-slate-500 font-medium mt-0.5 space-y-0.5">
                            {chq.dateDemandeCheque && <div>Demande: {formatShortDate(chq.dateDemandeCheque)}</div>}
                            {chq.dateRecuChequeDfc && <div>DFC: {formatShortDate(chq.dateRecuChequeDfc)}</div>}
                          </div>
                        )}
                      </td>

                      {/* Coursier / Déclarant */}
                      <td className="py-3 px-3">
                        {chq.coursierName ? (
                          <div className="flex items-center gap-1 text-slate-700 font-medium">
                            <UserCheck className="h-3.5 w-3.5 text-cyan-700 flex-shrink-0" />
                            <span className="truncate max-w-[130px]" title={chq.coursierName}>
                              {chq.coursierName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Non assigné</span>
                        )}
                        {chq.dateRemiseCoursier && (
                          <div className="text-[11px] text-slate-400 font-medium">
                            Remis: {formatShortDate(chq.dateRemiseCoursier)}
                          </div>
                        )}
                      </td>

                      {/* Status with quick change menu */}
                      <td className="py-3 px-4 relative min-w-[200px]">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center whitespace-nowrap text-xs px-2.5 py-0.5 rounded-md border font-medium ${statusCfg.bgClass} ${statusCfg.textClass} ${statusCfg.borderClass}`}>
                            {statusCfg.label}
                          </span>
                          
                          <button
                            onClick={() => setQuickStatusMenuId(quickStatusMenuId === chq.id ? null : chq.id)}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Modifier le statut du chèque"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Quick status dropdown */}
                        {quickStatusMenuId === chq.id && (
                          <div className="absolute left-0 mt-1 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-20 py-1 text-xs">
                            <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                              Passer au statut :
                            </div>
                            <button
                              onClick={() => {
                                onUpdateStatus(chq.id, 'REMIS_COURSIER', 'Chèque remis au déclarant pour dépôt');
                                setQuickStatusMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-amber-50 text-amber-800 font-medium cursor-pointer"
                            >
                              Remis au coursier
                            </button>
                            <button
                              onClick={() => {
                                onUpdateStatus(chq.id, 'DEPOSE', 'Déposé au guichet du bénéficiaire');
                                setQuickStatusMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-cyan-50 text-cyan-800 font-medium cursor-pointer"
                            >
                              Déposé (Guichet)
                            </button>
                            <button
                              onClick={() => {
                                onUpdateStatus(chq.id, 'DECAISSE', 'Débit bancaire constaté');
                                setQuickStatusMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-emerald-800 font-medium cursor-pointer"
                            >
                              Décaissé (Débité)
                            </button>
                            {chq.category === 'CAUTION_CONTENEUR' && (
                              <>
                                <button
                                  onClick={() => {
                                    onUpdateStatus(chq.id, 'A_RECUPERER', 'Conteneur vide rendu - Chèque caution en attente');
                                    setQuickStatusMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-2 hover:bg-orange-50 text-orange-900 font-bold cursor-pointer"
                                >
                                  À récupérer (Vide rendu)
                                </button>
                                <button
                                  onClick={() => {
                                    onUpdateStatus(chq.id, 'RECUPERE', 'Chèque de caution physique récupéré');
                                    setQuickStatusMenuId(null);
                                  }}
                                  className="w-full text-left px-3 py-2 hover:bg-purple-50 text-purple-900 font-bold cursor-pointer"
                                >
                                  Caution Récupérée !
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                onUpdateStatus(chq.id, 'ANNULE', 'Annulation du chèque');
                                setQuickStatusMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-800 border-t border-slate-100 font-medium cursor-pointer"
                            >
                              Annulé
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Échéance / Spécifique conteneur */}
                      <td className="py-3 px-3">
                        {chq.category === 'CAUTION_CONTENEUR' && chq.containerInfo ? (
                          <div>
                            <div className="font-mono text-xs font-bold text-amber-900">
                              {chq.containerInfo.containerNumbers.length} conteneur(s)
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              {chq.containerInfo.restitutionStatus === 'VIDE_RESTITUE' ? (
                                <span className="text-emerald-700 font-bold">EIR validé</span>
                              ) : chq.containerInfo.restitutionStatus === 'SURESTARIE_RISQUE' ? (
                                <span className="text-rose-700 font-bold">Surestarie !</span>
                              ) : (
                                <span>Retour max: {formatShortDate(chq.containerInfo.restitutionDeadline)}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="text-slate-600 text-xs font-medium">
                            {chq.dateEcheance ? `Éch: ${formatShortDate(chq.dateEcheance)}` : 'À vue'}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onGenerateBordereauForSelection([chq])}
                            className="p-1.5 text-slate-500 hover:text-amber-700 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                            title={`Imprimer le bordereau de remise / décharge pour le chèque N° ${chq.chequeNumber}`}
                          >
                            <Printer className="h-4 w-4 text-amber-600" />
                          </button>

                          <button
                            onClick={() => onOpenChequeDetail(chq)}
                            className="p-1.5 text-slate-500 hover:text-cyan-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Consulter l'historique et les détails"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => onEditCheque(chq)}
                            className="p-1.5 text-slate-500 hover:text-amber-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Modifier ce chèque"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => setChequePendingDelete(chq)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de confirmation de suppression de chèque */}
      {chequePendingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Supprimer le chèque</h3>
                  <p className="text-xs text-slate-500 font-medium">Confirmation requise</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChequePendingDelete(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Êtes-vous sûr de vouloir supprimer définitivement le chèque{' '}
              <strong>{CHEQUE_NATURE_LABELS[chequePendingDelete.chequeNature || 'ORDINAIRE']?.label}</strong>{' '}
              (<span className="font-mono font-bold">{chequePendingDelete.chequeNumber}</span> ·{' '}
              {formatAmount(chequePendingDelete.amount, chequePendingDelete.currency)}) ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChequePendingDelete(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCheque(chequePendingDelete.id);
                  setChequePendingDelete(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer shadow-sm"
              >
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
