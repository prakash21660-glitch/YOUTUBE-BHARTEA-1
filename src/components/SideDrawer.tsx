import React, { useEffect, useRef } from 'react';
import {
  Home,
  Moon,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export { HamburgerButton } from './HamburgerButton';

interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isOnHome: boolean;
  isOnAdminPanel: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenHome: () => void;
  onOpenAdminPanel: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  isOpen,
  onClose,
  isOnHome,
  isOnAdminPanel,
  isDark,
  onToggleTheme,
  onOpenHome,
  onOpenAdminPanel,
}) => {
  const adminTapCountRef = useRef(0);
  const adminTapTimerRef = useRef<number | null>(null);

  const resetAdminTaps = () => {
    adminTapCountRef.current = 0;
    if (adminTapTimerRef.current !== null) {
      window.clearTimeout(adminTapTimerRef.current);
      adminTapTimerRef.current = null;
    }
  };

  // Reset tap counter whenever drawer closes
  useEffect(() => {
    if (!isOpen) resetAdminTaps();
  }, [isOpen]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => resetAdminTaps();
  }, []);

  const handleSelect = (action: () => void) => {
    resetAdminTaps();
    onClose();
    action();
  };

  const handleAdminPanelTap = () => {
    if (isOnAdminPanel) {
      resetAdminTaps();
      onClose();
      return;
    }
    adminTapCountRef.current += 1;
    if (adminTapTimerRef.current !== null) {
      window.clearTimeout(adminTapTimerRef.current);
    }
    if (adminTapCountRef.current >= 5) {
      resetAdminTaps();
      onClose();
      onOpenAdminPanel();
      return;
    }
    adminTapTimerRef.current = window.setTimeout(() => {
      adminTapCountRef.current = 0;
      adminTapTimerRef.current = null;
    }, 2500);
  };

  return (
    <div
      className={`fixed inset-0 z-[70] transition-[visibility] duration-300 ${
        isOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Sliding drawer panel */}
      <aside
        id="bhartea-side-drawer"
        role="dialog"
        aria-modal={isOpen}
        aria-label="Side navigation menu"
        className={`absolute inset-y-0 left-0 flex w-[284px] max-w-[84vw] flex-col border-r border-black/10 bg-white shadow-2xl transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/10 dark:bg-[#191919] ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Clean Brand Header */}
        <div className="shrink-0 border-b border-black/10 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-display text-base font-extrabold tracking-tight text-neutral-900 dark:text-white">
                BHARTEA
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-neutral-500 dark:text-neutral-400">
                POST · ANIMATION · VIDEO
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close side menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Organized Navigation Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {/* 1. Primary Destinations */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Menu
            </div>

            <button
              type="button"
              onClick={() => handleSelect(onOpenHome)}
              className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors cursor-pointer ${
                isOnHome
                  ? 'bg-[#3c3c3c] text-white shadow-xs dark:bg-[#f0f0f0] dark:text-[#141414]'
                  : 'text-neutral-800 hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Home className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="flex-1 truncate">Home</span>
            </button>

            <button
              type="button"
              onClick={handleAdminPanelTap}
              className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors cursor-pointer select-none ${
                isOnAdminPanel
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-neutral-800 hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08]'
              }`}
            >
              <Shield className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="flex-1 truncate">Admin Panel</span>
            </button>
          </div>

          {/* 2. Appearance */}
          <div className="space-y-1 border-t border-black/8 pt-4 dark:border-white/8">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Appearance
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-neutral-800 transition-colors hover:bg-black/[0.05] dark:text-neutral-100 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px] shrink-0 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px] shrink-0 text-neutral-600" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  isDark ? 'bg-white/25' : 'bg-black/20'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                    isDark ? 'translate-x-4' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          </div>
        </nav>

        {/* Minimal Footer */}
        <div className="shrink-0 space-y-2 border-t border-black/10 px-3 py-2.5 pb-safe dark:border-white/10">
          <PWAInstallButton />
          <p className="double-click-spectrum-text text-center font-display text-xs font-extrabold tracking-wider uppercase">
            ANUJ KUMAR BHARTEA
          </p>
        </div>
      </aside>
    </div>
  );
};
