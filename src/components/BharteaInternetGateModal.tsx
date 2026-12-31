import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';

interface BharteaInternetGateModalProps {
  isOpen: boolean;
  isOnline: boolean;
  isChecking: boolean;
  retryNotice: string | null;
  target?: 'bhartea' | 'animation';
  onClose: () => void;
  onRetry: () => void;
}

export const BharteaInternetGateModal: React.FC<BharteaInternetGateModalProps> = ({
  isOpen,
  isOnline,
  isChecking,
  retryNotice,
  target = 'bhartea',
  onClose,
  onRetry,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bhartea-internet-gate-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] overflow-hidden rounded-3xl border border-black/10 bg-white shadow-[0_24px_60px_-12px_rgba(0,0,0,0.4)] dark:border-white/15 dark:bg-[#1f1f1f]"
          >
            {/* Subtle top accent bar */}
            <div
              aria-hidden="true"
              className={`h-1.5 w-full ${
                isOnline
                  ? 'bg-gradient-to-r from-emerald-400 via-teal-500 to-emerald-600'
                  : 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500'
              }`}
            />

            <div className="p-6 text-center">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute right-3.5 top-4 flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div
                className={`relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border shadow-sm transition-colors ${
                  isOnline
                    ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300'
                    : 'border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-orange-500/12 to-red-500/10 text-amber-600 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300'
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-8 w-8" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <WifiOff className="h-8 w-8" strokeWidth={1.9} aria-hidden="true" />
                )}
              </div>

              <h2
                id="bhartea-internet-gate-title"
                className="mt-4 font-display text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white"
              >
                {isOnline
                  ? 'Connection Restored'
                  : target === 'animation'
                    ? 'Turn On Internet to Watch'
                    : 'Internet Required'}
              </h2>

              <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                {isOnline
                  ? target === 'animation'
                    ? 'Your internet is ready! Tap below to open the first BHARTEA animation video.'
                    : 'Your internet is back online. You can now open BHARTEA smoothly without any interruption.'
                  : target === 'animation'
                    ? 'Please turn on mobile data or Wi-Fi to step inside the BHARTEA Animation section and enjoy the videos smoothly.'
                    : 'Please turn on mobile data or Wi-Fi to access BHARTEA. Posts, animations, videos, and pop-up messages require an active internet connection.'}
              </p>

              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-left text-xs font-medium text-neutral-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-neutral-200">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>
                  Previously cached thumbnails &amp; offline pop-up messages stay available on your device.
                </span>
              </div>

              {retryNotice && !isOnline && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-200"
                >
                  {retryNotice}
                </p>
              )}

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-black/15 bg-neutral-50 px-4 text-xs font-bold text-neutral-800 transition-colors hover:bg-neutral-100 dark:border-white/15 dark:bg-white/[0.06] dark:text-neutral-100 dark:hover:bg-white/[0.12] cursor-pointer"
                >
                  Stay Offline
                </button>
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isChecking}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-65 cursor-pointer disabled:cursor-default ${
                    isOnline
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isOnline
                      ? target === 'animation'
                        ? 'Open Animations'
                        : 'Open BHARTEA'
                      : isChecking
                        ? 'Checking...'
                        : 'Check Again'}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
