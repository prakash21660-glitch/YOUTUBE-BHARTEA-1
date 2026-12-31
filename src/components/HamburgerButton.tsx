import React from 'react';

interface HamburgerButtonProps {
  isOpen: boolean;
  onClick: () => void;
  lightText?: boolean;
}

/** Smooth animated 3-horizontal-line menu trigger in the top navigation bar (icon only, no box). */
export const HamburgerButton: React.FC<HamburgerButtonProps> = ({
  isOpen,
  onClick,
  lightText = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
    aria-expanded={isOpen}
    aria-controls="bhartea-side-drawer"
    className={`group relative flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-lg bg-transparent transition-all duration-200 hover:opacity-75 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40 cursor-pointer sm:h-9 sm:w-9 ${
      lightText
        ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]'
        : 'text-neutral-900 dark:text-white'
    }`}
  >
    <span className="sr-only">{isOpen ? 'Close menu' : 'Open menu'}</span>
    <span className="relative flex h-4 w-[18px] flex-col justify-between">
      <span
        className={`block h-[2px] w-full origin-center rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'translate-y-[7px] rotate-45' : ''
        }`}
      />
      <span
        className={`block h-[2px] w-full rounded-full bg-current transition-all duration-200 ease-out ${
          isOpen ? 'scale-x-0 opacity-0' : 'scale-x-100 opacity-100'
        }`}
      />
      <span
        className={`block h-[2px] w-full origin-center rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? '-translate-y-[7px] -rotate-45' : ''
        }`}
      />
    </span>
  </button>
);
