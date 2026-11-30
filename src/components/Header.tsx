import React, { useState, useRef, useEffect } from 'react';
import { 
  FolderPlus, 
  Download, 
  RotateCcw, 
  Layers,
  Container,
  FolderArchive,
  Printer,
  Settings,
  FileText,
  User,
  KeyRound,
  Users,
  UserPlus,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Database,
  Mail
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { GICA_LOGO_BASE64 } from '../data/logoData';
import { UserAccount, ROLE_CONFIG } from '../types/auth';
import { googleSignInForGmail, SmtpEmailStatus } from '../utils/gmailAuth';

interface HeaderProps {
  activeTab: 'dashboard' | 'cheques' | 'cautions' | 'dossiers' | 'bordereaux';
  onTabChange: (tab: 'dashboard' | 'cheques' | 'cautions' | 'dossiers' | 'bordereaux') => void;
  onOpenNewChequeModal: () => void;
  onOpenNewDossierModal: () => void;
  onOpenBordereauModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenDatabaseModal: () => void;
  onExportCSV: () => void;
  onResetDemo: () => void;
  selectedCurrency: string;
  onCurrencyChange: (curr: string) => void;
  urgentCautionsCount: number;
  currentUser: UserAccount;
  onOpenChangePassword: () => void;
  onOpenUserManagement: () => void;
  onOpenCreateUser?: () => void;
  onLogout: () => void;
  syncStatus?: 'SYNCED' | 'SYNCING' | 'ERROR';
  lastSyncTime?: string;
  onForceSync?: () => void;
  gmailUser?: FirebaseUser | null;
  gmailToken?: string | null;
  smtpStatus?: SmtpEmailStatus;
  onGmailAuthUpdated?: (user: FirebaseUser | null, token: string | null) => void;
  onGmailNotice?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenNewChequeModal,
  onOpenNewDossierModal,
  onOpenBordereauModal,
  onOpenSettingsModal,
  onOpenDatabaseModal,
  onExportCSV,
  onResetDemo,
  selectedCurrency,
  onCurrencyChange,
  urgentCautionsCount,
  currentUser,
  onOpenChangePassword,
  onOpenUserManagement,
  onOpenCreateUser,
  onLogout,
  syncStatus = 'SYNCED',
  lastSyncTime,
  onForceSync,
  gmailUser,
  gmailToken,
  smtpStatus,
  onGmailAuthUpdated,
  onGmailNotice
}) => {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isConnectingGmail, setIsConnectingGmail] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const handleHeaderGoogleSignIn = async () => {
    setIsConnectingGmail(true);
    try {
      const { user, accessToken } = await googleSignInForGmail();
      onGmailAuthUpdated?.(user, accessToken);
      onGmailNotice?.('success', `Compte Google connecté : ${user?.email || 'Gmail prêt pour vos envois'}`);
    } catch (err: any) {
      onGmailNotice?.('error', err?.message || 'Impossible de connecter le compte Google.');
    } finally {
      setIsConnectingGmail(false);
    }
  };

  const roleCfg = ROLE_CONFIG[currentUser.role];
  const canManageUsers = currentUser.role === 'ADMIN' || currentUser.role === 'CHEF_TRANSIT';

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="border-b border-slate-200 bg-white/95 sticky top-0 z-30 backdrop-blur-md shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top bar with branding & primary controls */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-2.5 gap-2.5 border-b border-slate-200/80">
          
          {/* Left: Brand Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="bg-white p-1 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-center">
                <img
                  src={GICA_LOGO_BASE64}
                  alt="Logo Groupe GICA - SCHB"
                  className="h-9 sm:h-10 w-auto object-contain"
                />
              </div>
              <img
                src="/assets/aistudio/tttttttttttttttttttttt_3a5b8ed1.png"
                alt="Transit Maritime, Aérien et Terrestre"
                className="h-8 sm:h-10 w-auto object-contain mix-blend-multiply select-none"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900">
                  Transit <span className="text-cyan-700">SCHB</span>
                </span>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                  GICA · Filiale SCHB
                </span>
                <span className="text-[10px] font-bold text-slate-800 bg-slate-100/90 px-2.5 py-0.5 rounded-md border border-slate-300 flex items-center gap-1 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-600"></span>
                  <span>Réalisé par :</span>
                  <strong className="text-cyan-800 font-black">NOUI ADEL</strong>
                </span>

                {/* Multi-PC Live Server Synchronization Badge */}
                <button
                  type="button"
                  onClick={onForceSync}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer shadow-2xs ${
                    syncStatus === 'SYNCING'
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : syncStatus === 'ERROR'
                      ? 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                  }`}
                  title={`Base Centrale Partagée (Multi-PC)\nDossiers & chèques synchronisés en temps réel entre Adel Noui, Sofiane Belmili, Hamza Boulekroun et Ahmed Bouzidi.\n${lastSyncTime ? `Dernière synchro : ${lastSyncTime}\n` : ''}Cliquez pour actualiser immédiatement.`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    syncStatus === 'SYNCING' 
                      ? 'bg-amber-500 animate-spin' 
                      : syncStatus === 'ERROR' 
                      ? 'bg-rose-500' 
                      : 'bg-emerald-500 animate-pulse'
                  }`}></span>
                  <span>Base Centrale :</span>
                  <span className={`font-black ${
                    syncStatus === 'ERROR' 
                      ? 'text-rose-700' 
                      : syncStatus === 'SYNCING' 
                      ? 'text-amber-700' 
                      : 'text-emerald-700'
                  }`}>
                    {syncStatus === 'SYNCING' 
                      ? 'Synchro en cours...' 
                      : syncStatus === 'ERROR' 
                      ? 'Hors-ligne (Cliquer)' 
                      : 'Multi-PC Synchronisé'}
                  </span>
                  {lastSyncTime && syncStatus === 'SYNCED' && (
                    <span className="font-mono text-[9px] text-emerald-800 hidden sm:inline">({lastSyncTime})</span>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Suivi des chèques de transit, débours & cautions conteneurs
              </p>
            </div>
          </div>

          {/* Right: Actions, Currency & Logged-in User Account */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Quick action buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={onOpenNewDossierModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors shadow-2xs cursor-pointer"
                title="Créer un nouveau dossier de transit"
              >
                <FolderPlus className="h-4 w-4 text-cyan-700" />
                <span>Nouveau Dossier</span>
              </button>

              <button
                onClick={onOpenBordereauModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors shadow-2xs cursor-pointer"
                title="Générer un bordereau de remise ou décharge"
              >
                <Printer className="h-4 w-4 text-amber-600" />
                <span className="hidden md:inline">Bordereau</span>
              </button>

              <button
                onClick={onExportCSV}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors border border-slate-300 shadow-2xs cursor-pointer"
                title="Exporter toutes les données en CSV"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">CSV</span>
              </button>

              <button
                onClick={onOpenSettingsModal}
                className={`inline-flex items-center justify-center p-1.5 rounded-xl transition-colors border shadow-2xs cursor-pointer ${
                  currentUser.role === 'ADMIN'
                    ? 'text-slate-600 hover:text-cyan-700 hover:bg-slate-100 border-slate-300'
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 border-slate-200'
                }`}
                title={
                  currentUser.role === 'ADMIN'
                    ? "Paramètres du site & Base de Données (Administrateur)"
                    : "Paramètres du site (Lecture seule - Réservé Administrateur)"
                }
              >
                <Settings className="h-4 w-4" />
              </button>

              {smtpStatus?.configured ? (
                <button
                  type="button"
                  onClick={onOpenSettingsModal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold transition-colors shadow-2xs cursor-pointer"
                  title={`Envoi e-mail serveur permanent actif (${smtpStatus.senderEmail || 'SMTP'}) — Aucune reconnexion requise`}
                >
                  <Mail className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="hidden xl:inline max-w-[150px] truncate">{smtpStatus.senderEmail || 'E-mail Auto'}</span>
                  <span className="xl:hidden">E-mail Auto</span>
                </button>
              ) : gmailToken ? (
                <button
                  type="button"
                  onClick={onOpenSettingsModal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold transition-colors shadow-2xs cursor-pointer"
                  title={`Gmail connecté (${gmailUser?.email || 'Autorisé'}) — Envoi des fiches PDF prêt`}
                >
                  <Mail className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="hidden xl:inline max-w-[140px] truncate">{gmailUser?.email || 'Gmail prêt'}</span>
                  <span className="xl:hidden">Gmail</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleHeaderGoogleSignIn}
                  disabled={isConnectingGmail}
                  className="gsi-material-button inline-flex items-center justify-center bg-white hover:bg-slate-50 border border-[#747775] text-[#1f1f1f] rounded-full px-3 h-8 shadow-2xs transition-all cursor-pointer disabled:opacity-60"
                  title="Connecter votre compte Google une seule fois pour envoyer les fiches PDF par Gmail"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper flex items-center gap-1.5">
                    <div className="gsi-material-button-icon w-3.5 h-3.5 shrink-0">
                      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-full h-full block">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents font-semibold text-[11px] whitespace-nowrap">
                      {isConnectingGmail ? 'Gmail...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* User Profile & Password Menu Pill */}
            <div className="relative pl-2 border-l border-slate-200" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-2 p-1.5 pr-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-300 transition-all cursor-pointer shadow-2xs"
                title="Mon compte et mot de passe"
              >
                <div className={`w-8 h-8 rounded-xl bg-gradient-to-tr ${currentUser.avatarColor} text-white flex items-center justify-center font-bold text-xs shadow-xs`}>
                  {currentUser.fullName.split(' ').map(n => n[0]).join('').substring(0, 2)}
                </div>
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">
                    <span>{currentUser.fullName}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400" />
                  </div>
                  <div className="text-[10px] text-cyan-800 font-semibold leading-tight">
                    {roleCfg.label}
                  </div>
                </div>
              </button>

              {/* User dropdown menu */}
              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-scale-in">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{currentUser.fullName}</p>
                    <p className="text-[10px] text-slate-500 font-mono">@{currentUser.username}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${roleCfg.badgeClass}`}>
                        {roleCfg.label}
                      </span>
                      <span className="text-[10px] text-slate-500 truncate">{currentUser.department}</span>
                    </div>
                  </div>

                  <div className="py-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onOpenChangePassword();
                      }}
                      className="w-full text-left px-4 py-2 text-slate-700 hover:bg-cyan-50 hover:text-cyan-900 flex items-center gap-2.5 cursor-pointer font-medium"
                    >
                      <KeyRound className="h-4 w-4 text-cyan-700" />
                      <span>Modifier mon mot de passe</span>
                    </button>

                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onOpenUserManagement();
                        }}
                        className="w-full text-left px-4 py-2 text-slate-700 hover:bg-cyan-50 hover:text-cyan-900 flex items-center gap-2.5 cursor-pointer font-medium"
                      >
                        <Users className="h-4 w-4 text-cyan-700" />
                        <span>Gestion des utilisateurs & MDP</span>
                      </button>
                    )}

                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onOpenCreateUser?.();
                        }}
                        className="w-full text-left px-4 py-2 text-cyan-800 hover:bg-cyan-50 flex items-center gap-2.5 cursor-pointer font-bold"
                      >
                        <UserPlus className="h-4 w-4 text-cyan-700" />
                        <span>+ Créer un nouveau compte</span>
                      </button>
                    )}

                    {currentUser.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onOpenSettingsModal();
                        }}
                        className="w-full text-left px-4 py-2 text-slate-700 hover:bg-cyan-50 hover:text-cyan-900 flex items-center gap-2.5 cursor-pointer font-medium"
                      >
                        <Settings className="h-4 w-4 text-cyan-700" />
                        <span>Paramètres & Base de Données (Admin)</span>
                      </button>
                    )}

                    <div className="border-t border-slate-100 my-1"></div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-4 py-2 text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer font-bold"
                    >
                      <LogOut className="h-4 w-4 text-rose-600" />
                      <span>Changer d'utilisateur / Déconnexion</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto py-1.5 scrollbar-none text-xs">
          <button
            onClick={() => onTabChange('dashboard')}
            className={`flex items-center gap-2 py-2 px-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'dashboard'
                ? 'border-cyan-600 text-cyan-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Tableau de Bord</span>
          </button>

          <button
            onClick={() => onTabChange('cheques')}
            className={`flex items-center gap-2 py-2 px-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'cheques'
                ? 'border-cyan-600 text-cyan-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Registre des Chèques</span>
          </button>

          <button
            onClick={() => onTabChange('cautions')}
            className={`flex items-center gap-2 py-2 px-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'cautions'
                ? 'border-cyan-600 text-cyan-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Container className="h-4 w-4 text-amber-600" />
            <span>Cautions & Déconsignation</span>
            {urgentCautionsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded-md">
                {urgentCautionsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onTabChange('dossiers')}
            className={`flex items-center gap-2 py-2 px-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'dossiers'
                ? 'border-cyan-600 text-cyan-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderArchive className="h-4 w-4" />
            <span>Dossiers de Transit</span>
          </button>

          <button
            onClick={() => onTabChange('bordereaux')}
            className={`flex items-center gap-2 py-2 px-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'bordereaux'
                ? 'border-cyan-600 text-cyan-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>Bordereaux & Décharges</span>
          </button>
        </div>
      </div>
    </header>
  );
};
