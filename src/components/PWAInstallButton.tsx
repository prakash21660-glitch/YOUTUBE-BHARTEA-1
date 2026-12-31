import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-black/15 bg-white px-3.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 dark:border-white/15 dark:bg-black/30 dark:text-neutral-100 dark:hover:bg-black/45 cursor-pointer whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Install offline app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-black/15 bg-white px-3.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 dark:border-white/15 dark:bg-black/30 dark:text-neutral-100 dark:hover:bg-black/45 cursor-pointer whitespace-nowrap"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Install on iPhone / iPad
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-black/12 bg-white p-6 text-neutral-900 shadow-2xl dark:border-white/15 dark:bg-[#242424] dark:text-neutral-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-neutral-900 dark:text-white">
                  Install BHARTEA on iOS
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                <li>1. Tap the <strong>Share</strong> button in Safari.</li>
                <li>2. Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                <li>3. Open BHARTEA anytime directly from your home screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-lg bg-[#3c3c3c] text-sm font-semibold text-white hover:bg-[#2a2a2a] dark:bg-[#f0f0f0] dark:text-[#141414] dark:hover:bg-white cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
