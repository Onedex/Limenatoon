import React from 'react';
import { Compass, Bookmark, Search, Home, PenTool, User, ShieldCheck, Coffee } from 'lucide-react';
import { LimenaMark } from './LimenaLogo';
import { LIMENATOON_DEFAULT_SAWERIA_URL, type SafeUser } from '../utils/auth';

export type NavTab = 'home' | 'schedule' | 'write' | 'library';

interface NavbarProps {
  currentTab: NavTab;
  currentUser: SafeUser | null;
  onSelectTab: (tab: NavTab) => void;
  onOpenSearch: () => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  currentUser,
  onSelectTab,
  onOpenSearch,
  onOpenAuth,
}) => {
  const initial = currentUser?.fullName?.trim().charAt(0).toUpperCase() || '';

  return (
    <>
      {/* Desktop / Sticky Top Header */}
      <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip border-b border-[#2A2A2A] bg-[#141414]/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 py-3 sm:px-6">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] rounded-xl cursor-pointer min-w-0 flex-1 md:flex-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30 group-hover:bg-[#4A121C] transition-colors shrink-0">
              <LimenaMark size={22} inkColor="#F7F5F0" accentColor="#141414" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="font-editorial text-lg font-semibold tracking-wide text-[#F7F5F0] block leading-none truncate">
                Limenatoon
              </span>
              <span className="text-[9px] text-[#D49FA8] font-semibold tracking-[0.1em] uppercase mt-1 block truncate">
                BY LIMENA &bull; PT LINTAS MENARA NALAR
              </span>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400" aria-label="Navigasi Utama">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                currentTab === 'home'
                  ? 'text-[#F7F5F0] font-semibold border-[#6B1D2A]'
                  : 'border-transparent hover:text-[#F7F5F0]'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('schedule')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                currentTab === 'schedule'
                  ? 'text-[#F7F5F0] font-semibold border-[#6B1D2A]'
                  : 'border-transparent hover:text-[#F7F5F0]'
              }`}
            >
              Jadwal
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('write')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                currentTab === 'write'
                  ? 'text-[#F7F5F0] font-semibold border-[#6B1D2A]'
                  : 'border-transparent hover:text-[#F7F5F0]'
              }`}
            >
              Tulis
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('library')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                currentTab === 'library'
                  ? 'text-[#F7F5F0] font-semibold border-[#6B1D2A]'
                  : 'border-transparent hover:text-[#F7F5F0]'
              }`}
            >
              Pustaka
            </button>
          </nav>

          {/* Right Actions: Support + Search + Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={LIMENATOON_DEFAULT_SAWERIA_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Dukung Limenatoon via Saweria"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/10 px-2.5 sm:px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors min-h-[40px] shrink-0 whitespace-nowrap"
            >
              <Coffee className="w-4 h-4 shrink-0" />
              <span>Dukung</span>
            </a>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Cari novel atau buku"
              className="hidden md:flex items-center gap-2 rounded-xl border border-[#2A2A2A] bg-[#1F1F1F] px-3 py-2 text-xs text-zinc-300 hover:border-zinc-600 hover:text-[#F7F5F0] transition-colors cursor-pointer min-h-[40px]"
            >
              <Search className="w-4 h-4 text-[#D49FA8]" />
              <span className="hidden lg:inline whitespace-nowrap">Cari judul...</span>
            </button>

            <button
              type="button"
              onClick={() => (currentUser ? onSelectTab('library') : onOpenAuth())}
              aria-label={currentUser ? `Profil ${currentUser.fullName}` : 'Masuk atau daftar akun'}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2A2A2A] bg-[#1F1F1F] px-2.5 sm:px-3 py-2 text-xs font-semibold text-[#F7F5F0] hover:border-[#6B1D2A] transition-colors cursor-pointer min-h-[40px]"
            >
              {currentUser ? (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6B1D2A] text-[11px] font-bold text-[#F7F5F0]">
                    {currentUser.role === 'admin' ? <ShieldCheck className="w-3.5 h-3.5" /> : initial}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {currentUser.username}
                  </span>
                </>
              ) : (
                <>
                  <User className="w-4 h-4 text-[#D49FA8]" />
                  <span className="hidden sm:inline whitespace-nowrap">Masuk</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (5 Tabs: Beranda | Jadwal | Tulis | Pustaka | Cari) */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 inset-x-0 z-40 w-full max-w-full overflow-x-clip md:hidden border-t border-[#2A2A2A] bg-[#141414]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 w-full px-1.5">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            aria-current={currentTab === 'home' ? 'page' : undefined}
            className={`flex w-full min-w-0 flex-col items-center justify-center gap-1 h-full rounded-xl transition-colors cursor-pointer ${
              currentTab === 'home'
                ? 'text-[#F7F5F0] font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                currentTab === 'home' ? 'bg-[#6B1D2A] text-[#F7F5F0]' : ''
              }`}
            >
              <Home className="w-4 h-4" />
            </span>
            <span className={`text-[10px] leading-none truncate max-w-full ${currentTab === 'home' ? 'text-[#D49FA8]' : ''}`}>
              Beranda
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('schedule')}
            aria-current={currentTab === 'schedule' ? 'page' : undefined}
            className={`flex w-full min-w-0 flex-col items-center justify-center gap-1 h-full rounded-xl transition-colors cursor-pointer ${
              currentTab === 'schedule'
                ? 'text-[#F7F5F0] font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                currentTab === 'schedule' ? 'bg-[#6B1D2A] text-[#F7F5F0]' : ''
              }`}
            >
              <Compass className="w-4 h-4" />
            </span>
            <span className={`text-[10px] leading-none truncate max-w-full ${currentTab === 'schedule' ? 'text-[#D49FA8]' : ''}`}>
              Jadwal
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('write')}
            aria-current={currentTab === 'write' ? 'page' : undefined}
            className={`flex w-full min-w-0 flex-col items-center justify-center gap-1 h-full rounded-xl transition-colors cursor-pointer ${
              currentTab === 'write'
                ? 'text-[#F7F5F0] font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                currentTab === 'write'
                  ? 'bg-[#6B1D2A] text-[#F7F5F0]'
                  : 'bg-[#6B1D2A]/25 text-[#D49FA8]'
              }`}
            >
              <PenTool className="w-4 h-4" />
            </span>
            <span className={`text-[10px] leading-none truncate max-w-full ${currentTab === 'write' ? 'text-[#D49FA8]' : ''}`}>
              Tulis
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('library')}
            aria-current={currentTab === 'library' ? 'page' : undefined}
            className={`flex w-full min-w-0 flex-col items-center justify-center gap-1 h-full rounded-xl transition-colors cursor-pointer ${
              currentTab === 'library'
                ? 'text-[#F7F5F0] font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span
              className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                currentTab === 'library' ? 'bg-[#6B1D2A] text-[#F7F5F0]' : ''
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </span>
            <span className={`text-[10px] leading-none truncate max-w-full ${currentTab === 'library' ? 'text-[#D49FA8]' : ''}`}>
              Pustaka
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex w-full min-w-0 flex-col items-center justify-center gap-1 h-full rounded-xl text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <span className="flex h-7 w-9 items-center justify-center rounded-full">
              <Search className="w-4 h-4" />
            </span>
            <span className="text-[10px] leading-none truncate max-w-full">Cari</span>
          </button>
        </div>
      </nav>
    </>
  );
};
