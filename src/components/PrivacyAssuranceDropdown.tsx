import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';

interface PrivacyAssurancePanelProps {
  variant?: 'full-bleed' | 'card';
  onHide: () => void;
  className?: string;
}

export const YouTubeLinkPrivacyPanel: React.FC<PrivacyAssurancePanelProps> = ({
  variant = 'full-bleed',
  onHide,
  className = '',
}) => {
  const panelClass =
    variant === 'card'
      ? 'w-full rounded-2xl border border-black/10 bg-white px-4 py-5 text-neutral-900 shadow-xs dark:border-white/12 dark:bg-[#1e1e1e] dark:text-[#f5f5f5] sm:px-6 sm:py-6'
      : 'w-full border-y border-black/10 bg-white px-4 py-5 text-neutral-900 dark:border-white/12 dark:bg-[#1e1e1e] dark:text-[#f5f5f5] sm:px-6 sm:py-6';

  return (
    <section
      aria-label="YouTube video link privacy policy and guidelines"
      className={`${panelClass} ${className}`}
    >
      <div className="flex items-start gap-3 border-b border-black/10 pb-3.5 dark:border-white/12">
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-extrabold leading-snug text-neutral-900 dark:text-white sm:text-base">
            YouTube Video Link Privacy Policy &amp; Guidelines
          </h2>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-emerald-700 dark:text-emerald-400">
            Zero server storage, zero watch history — every pasted YouTube link stays strictly temporary and private.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-neutral-700 dark:text-neutral-200 sm:text-sm">
        <li className="flex items-start gap-2">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-bold text-neutral-900 dark:text-white">
              Never Saved on Our App or Server:
            </strong>{' '}
            Any YouTube link you paste or play here is never uploaded, logged, or stored on our servers, databases, or admin panel. We cannot see or track which YouTube videos you open or watch.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-bold text-neutral-900 dark:text-white">
              Automatic Zero-History Cleanup:
            </strong>{' '}
            Pasted video links exist only in active session memory while you view them. Pasting a new link immediately discards the previous video, and closing or exiting the app erases everything—nothing is written to cookies, app cache, browser history, or device storage.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-bold text-neutral-900 dark:text-white">
              Privacy-Enhanced Direct Streaming:
            </strong>{' '}
            Videos stream directly from YouTube through its official privacy-enhanced embed domain (<code className="rounded bg-black/5 px-1 py-0.5 text-[11px] dark:bg-white/10">youtube-nocookie.com</code>). The stream stays between your device and YouTube under YouTube&apos;s Privacy Policy and Terms of Service without passing through any server of ours.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-bold text-neutral-900 dark:text-white">
              No Account, Login, or Watch Profiling:
            </strong>{' '}
            You never need to sign in or link a Google/YouTube account. Playback here never builds watch lists, activity logs, or recommendation profiles inside this app.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            <strong className="font-bold text-neutral-900 dark:text-white">
              Supported Links &amp; Usage Guidelines:
            </strong>{' '}
            Supports standard YouTube, Shorts, <code className="rounded bg-black/5 px-1 py-0.5 text-[11px] dark:bg-white/10">youtu.be</code>, and YouTube Music video links. Only paste links you are authorized to view; restricted, private, or embed-disabled videos follow the creator&apos;s YouTube playback settings.
          </span>
        </li>
      </ul>

      <p className="mt-4 border-t border-black/10 pt-3 text-center text-[11px] text-neutral-500 dark:border-white/12 dark:text-neutral-400">
        YouTube link privacy inquiries:{' '}
        <span className="font-semibold text-neutral-700 dark:text-neutral-200">
          <span className="double-click-spectrum-text font-extrabold tracking-wide">AKB</span>
          hartea@gmail.com
        </span>
      </p>

      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={onHide}
          aria-label="Hide YouTube link privacy policy"
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-bold text-red-600 hover:bg-red-500/10 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-red-400 dark:hover:bg-red-500/15 dark:hover:text-red-300 cursor-pointer"
        >
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
          <span>Hide</span>
        </button>
      </div>
    </section>
  );
};

interface PrivacyAssuranceDropdownProps {
  variant?: 'full-bleed' | 'card';
  resetKey?: string | number;
  className?: string;
}

export const PrivacyAssuranceDropdown: React.FC<PrivacyAssuranceDropdownProps> = ({
  variant = 'full-bleed',
  resetKey,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (resetKey !== undefined) {
      setIsOpen(false);
    }
  }, [resetKey]);

  return (
    <div className={`flex w-full flex-col items-center ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Hide YouTube link privacy policy' : 'Show YouTube link privacy policy'}
        className="flex h-9 w-12 items-center justify-center bg-transparent p-0 text-neutral-600/80 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-neutral-300/80 dark:hover:text-white cursor-pointer"
      >
        <ChevronDown className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </button>

      {isOpen && (
        <YouTubeLinkPrivacyPanel
          variant={variant}
          onHide={() => setIsOpen(false)}
          className="mt-2"
        />
      )}
    </div>
  );
};
