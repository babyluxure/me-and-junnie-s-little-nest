import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  CheckSquare,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Music,
  NotebookPen,
  Palette,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NavSection } from '../types';
import type { CustomizeTab } from './CustomizeView';
import { NotificationsBell } from './NotificationsBell';
import { PWAInstallButton } from './PWAInstallButton';

export const NAV_TABS: Array<{
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}> = [
  { id: 'inicio', label: 'Inicio', shortLabel: 'HOME', icon: Home },
  { id: 'feed', label: 'Feed', shortLabel: 'Feed', icon: MessageCircle },
  { id: 'blog', label: 'Blog', shortLabel: 'Blog', icon: FileText },
  { id: 'fotos', label: 'Fotos', shortLabel: 'Fotos', icon: Camera },
  { id: 'notas', label: 'Notas', shortLabel: 'Notas', icon: NotebookPen },
  { id: 'listas', label: 'Listas', shortLabel: 'Listas', icon: CheckSquare },
  { id: 'planner', label: 'Planner', shortLabel: 'Planner', icon: Calendar },
  { id: 'playlist', label: 'Playlist', shortLabel: 'Playlist', icon: Music },
  { id: 'historias', label: 'Historias', shortLabel: 'Historias', icon: BookOpen },
];

export function FlowerSticker({
  className = '',
  size = 44,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 8C37.5 8 41 12.2 41 16.5C45.2 14.5 51 16 53.5 21C56 26 53.5 31.8 49.5 33.8C53.2 37.2 53.5 43.2 49 47.2C44.5 51.2 38.5 50.2 35.5 46.8C34.2 52 29.8 55.5 24.2 54.5C18.6 53.5 15.2 48.2 16 43C11.2 42.5 7 38.2 7.5 32.5C8 26.8 12.8 23.2 17.8 23.2C16.2 18.2 18.8 12.2 24 10C26.8 8.8 29.5 8 32 8Z"
        fill="#FFFFFF"
        stroke="#2A1F26"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle
        cx="31.5"
        cy="31.5"
        r="9.2"
        fill="#FFE97F"
        stroke="#2A1F26"
        strokeWidth="2.8"
      />
    </svg>
  );
}

interface NotebookShellProps {
  activeSection: NavSection;
  activeCustomizeTab: CustomizeTab;
  onSelectSection: (section: NavSection) => void;
  onOpenCustomize: (tab: CustomizeTab) => void;
  syncError?: string | null;
  onRetrySync?: () => void;
  children: React.ReactNode;
}

export function NotebookShell({
  activeSection,
  activeCustomizeTab,
  onSelectSection,
  onOpenCustomize,
  syncError,
  onRetrySync,
  children,
}: NotebookShellProps) {
  const { profile, signOutUser, authError, clearAuthError } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSlug = profile?.handle || 'nido';
  const symbolicUrl = `https://our-safe-space.app/@${handleSlug}`;

  function go(section: NavSection) {
    onSelectSection(section);
    setMobileMenuOpen(false);
  }

  function goCustomize(tab: CustomizeTab) {
    onOpenCustomize(tab);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-pastel-grid text-[#2A1F26]">
      {/* Browser-Style Top Frame Bar (clean, zero duplicate customize buttons) */}
      <header className="sticky top-0 z-40 h-10 nido-bar-bg border-b-[3px] px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => go('inicio')}
            className="text-xs sm:text-[13px] font-semibold text-white tracking-tight truncate cursor-pointer hover:underline"
          >
            {symbolicUrl}
          </button>
        </div>

        {/* Notifications bell + decorative dots + mobile menu button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <NotificationsBell />
          <div className="hidden sm:flex items-center gap-1.5 pl-1" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-white" />
            <span className="w-2.5 h-2.5 rounded-full bg-white" />
            <span className="w-2.5 h-2.5 rounded-full bg-white" />
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir secciones"
            className="lg:hidden p-1 text-white hover:bg-white/20 rounded-md cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer (Main tabs + Personalizar section + Install + Logout) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-[#2A1F26]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full bg-[#FFF9FB] border-l-[3px] border-[#2A1F26] flex flex-col p-4">
            <div className="flex items-center justify-between pb-3 mb-3 border-b-2 border-[#F2DCE5]">
              <span className="font-display font-bold text-[#2A1F26]">
                nuestro pequeño nido
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="p-1 text-[#6E5A65] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto space-y-1">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => go(tab.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF7EA5] text-white border-[#2A1F26]'
                        : 'text-[#5C4752] border-transparent hover:bg-[#FDEBF2]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              {/* Dedicated Personalizar group inside side menu */}
              <div className="pt-3 mt-3 border-t-2 border-[#F2DCE5] space-y-1">
                <p className="px-3 pb-1 text-[10px] font-mono font-bold uppercase tracking-widest text-[#9A7F8C]">
                  Personalizar
                </p>
                <button
                  type="button"
                  onClick={() => goCustomize('perfil')}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                    activeSection === 'personalizar' && activeCustomizeTab === 'perfil'
                      ? 'bg-[#FF7EA5] text-white border-[#2A1F26]'
                      : 'text-[#5C4752] border-transparent hover:bg-[#FDEBF2]'
                  }`}
                >
                  <UserCog className="w-4 h-4 shrink-0" />
                  <span>Editar perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => goCustomize('apariencia')}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                    activeSection === 'personalizar' && activeCustomizeTab === 'apariencia'
                      ? 'bg-[#FF7EA5] text-white border-[#2A1F26]'
                      : 'text-[#5C4752] border-transparent hover:bg-[#FDEBF2]'
                  }`}
                >
                  <Palette className="w-4 h-4 shrink-0" />
                  <span>Apariencia</span>
                </button>
              </div>
            </nav>

            <div className="pt-3 mt-3 border-t-2 border-[#F2DCE5] space-y-2">
              <PWAInstallButton variant="drawer" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOutUser();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold rounded-xl bg-white text-[#C83D6B] border-2 border-[#F2C3D4] hover:bg-[#FFF0F5] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Centered Notebook Cover Stage */}
      <div className="flex-1 w-full max-w-[1280px] mx-auto px-2 sm:px-6 lg:px-8 py-4 sm:py-8 flex items-start justify-center">
        <div className="relative w-full min-w-0 flex items-stretch">
          {/* Decorative corner white flowers (hidden in Calm sensory mode) */}
          <FlowerSticker
            size={46}
            className="nido-sticker hidden sm:block absolute -top-5 left-2 z-30 -rotate-12 pointer-events-none drop-shadow-xs"
          />
          <FlowerSticker
            size={56}
            className="nido-sticker hidden sm:block absolute -top-6 right-[112px] z-30 rotate-12 pointer-events-none drop-shadow-xs"
          />
          <FlowerSticker
            size={48}
            className="nido-sticker hidden sm:block absolute -bottom-5 right-[108px] z-30 -rotate-6 pointer-events-none drop-shadow-xs"
          />
          <FlowerSticker
            size={42}
            className="nido-sticker hidden sm:block absolute -bottom-5 left-5 z-30 rotate-12 pointer-events-none drop-shadow-xs"
          />

          {/* Outer Notebook Cover */}
          <div className="flex-1 min-w-0 nido-cover-bg border-[3px] rounded-[24px] sm:rounded-[30px] p-2 sm:p-4 shadow-[0_14px_34px_-18px_rgba(42,31,38,0.42)]">
            {/* Inner Subtle Graph-Paper Notebook Container */}
            <div className="bg-notebook-grid border-[2px] nido-inner-border rounded-[16px] sm:rounded-[22px] min-h-[calc(100vh-140px)] flex flex-col min-w-0">
              {/* Mobile quick horizontal pill strip (only main tabs, no duplicate Salir) */}
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto px-3 py-2 border-b-2 border-[#F2DCE5] bg-white/90 rounded-t-[16px]">
                {NAV_TABS.map((tab) => {
                  const active = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => go(tab.id)}
                      className={`px-3 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap shrink-0 cursor-pointer border ${
                        active
                          ? 'bg-[#FF7EA5] text-white border-[#2A1F26]'
                          : 'bg-[#FFF0F5] text-[#7D4B63] border-[#F2CEDC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="mx-4 mt-4 px-4 py-2.5 text-xs bg-[#FFF0F4] text-[#B83B64] border border-[#F5C6D6] rounded-xl flex items-center justify-between gap-3"
                >
                  <span>{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="underline font-medium shrink-0 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              )}

              {syncError && (
                <div
                  role="alert"
                  className="mx-4 mt-4 px-4 py-2.5 text-xs bg-[#FFF6EA] text-[#8F5314] border border-[#F0CFA4] rounded-xl flex items-center justify-between gap-3"
                >
                  <span>{syncError}</span>
                  {onRetrySync && (
                    <button
                      type="button"
                      onClick={onRetrySync}
                      className="underline font-semibold shrink-0 cursor-pointer"
                    >
                      Reintentar
                    </button>
                  )}
                </div>
              )}

              <div className="flex-1 p-2.5 sm:p-5 lg:p-6 min-w-0">{children}</div>
            </div>
          </div>

          {/* Right-Edge Vertical Bookmark Menu Bar (Desktop) */}
          <nav
            aria-label="Menú principal del cuaderno"
            className="hidden lg:flex flex-col justify-between py-6 -ml-[6px] z-20 w-[118px] shrink-0"
          >
            <div className="flex flex-col gap-1.5">
              {NAV_TABS.map((tab) => {
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => go(tab.id)}
                    className={`relative text-center px-2.5 py-2.5 text-[12px] font-display font-bold tracking-wide rounded-r-xl border-y-[2.5px] border-r-[2.5px] transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white border-[#2A1F26] text-[#E84D85] -ml-1 pl-3.5 shadow-[3px_3px_0px_rgba(42,31,38,0.12)]'
                        : 'bg-[#FFE7F0] border-[#D98BA8] text-[#C85983] hover:bg-white hover:border-[#2A1F26] hover:text-[#E84D85]'
                    }`}
                  >
                    {tab.shortLabel}
                  </button>
                );
              })}

              {/* Dedicated Personalizar section inside the right menu bar */}
              <div className="pt-3 mt-2 flex flex-col gap-1.5 border-t border-[#E6B8CB]/70">
                <span className="px-2 text-[9px] font-mono font-bold uppercase tracking-widest text-[#9C6C81] text-center">
                  Personalizar
                </span>
                <button
                  type="button"
                  onClick={() => goCustomize('perfil')}
                  className={`relative inline-flex items-center justify-center gap-1 px-2 py-2 text-[11px] font-display font-bold rounded-r-xl border-y-[2.5px] border-r-[2.5px] transition-all cursor-pointer whitespace-nowrap ${
                    activeSection === 'personalizar' && activeCustomizeTab === 'perfil'
                      ? 'bg-white border-[#2A1F26] text-[#E84D85] -ml-1 pl-3 shadow-[3px_3px_0px_rgba(42,31,38,0.12)]'
                      : 'bg-[#F5F2FC] border-[#B9AEDD] text-[#6A5A9E] hover:bg-white hover:border-[#2A1F26]'
                  }`}
                >
                  <UserCog className="w-3.5 h-3.5 shrink-0" />
                  <span>Editar perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => goCustomize('apariencia')}
                  className={`relative inline-flex items-center justify-center gap-1 px-2 py-2 text-[11px] font-display font-bold rounded-r-xl border-y-[2.5px] border-r-[2.5px] transition-all cursor-pointer whitespace-nowrap ${
                    activeSection === 'personalizar' && activeCustomizeTab === 'apariencia'
                      ? 'bg-white border-[#2A1F26] text-[#E84D85] -ml-1 pl-3 shadow-[3px_3px_0px_rgba(42,31,38,0.12)]'
                      : 'bg-[#F5F2FC] border-[#B9AEDD] text-[#6A5A9E] hover:bg-white hover:border-[#2A1F26]'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span>Apariencia</span>
                </button>
              </div>
            </div>

            {/* Instalar app + Cerrar sesión inside the right-side menu bar */}
            <div className="mt-4 flex flex-col gap-1.5">
              <PWAInstallButton variant="sidebar" />
              <button
                type="button"
                onClick={() => void signOutUser()}
                title="Cerrar sesión"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 text-[11px] font-display font-bold tracking-wide rounded-r-xl border-y-[2.5px] border-r-[2.5px] bg-[#FFF0F5] border-[#2A1F26] text-[#B83B64] hover:bg-[#E84D85] hover:text-white transition-colors cursor-pointer whitespace-nowrap shadow-[2px_2px_0px_rgba(42,31,38,0.12)]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Salir</span>
              </button>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
