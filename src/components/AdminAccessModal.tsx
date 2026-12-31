import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  changeAdminPassword,
  changeLocalAdminPasscode,
  fetchAdminStatus,
  setupAdminPassword,
  setupLocalAdminPasscode,
  unlockAdminWithPassword,
  verifyLocalAdminPasscode,
  type AdminPasswordSource,
} from '../lib/adminAuth';

const MAX_ADMIN_PASSWORD_LENGTH = 64;
const MIN_LOCAL_PASSCODE_LENGTH = 4;
const MIN_SERVER_PASSWORD_LENGTH = 6;

interface AdminAccessModalProps {
  isOpen: boolean;
  isEnabled: boolean;
  isSessionUnlocked: boolean;
  isLocalUnlocked?: boolean;
  onUnlocked: (token: string | null, mode: 'server' | 'local') => void;
  onToggleEnabled: (next: boolean) => void;
  onClose: () => void;
  onProceedToAdmin: () => void;
  onLockSession: () => void;
}

export const AdminAccessModal: React.FC<AdminAccessModalProps> = ({
  isOpen,
  isEnabled,
  isSessionUnlocked,
  isLocalUnlocked = false,
  onUnlocked,
  onToggleEnabled,
  onClose,
  onProceedToAdmin,
  onLockSession,
}) => {
  const [step, setStep] = useState<'loading' | 'setup' | 'password' | 'controls'>('loading');
  const [passwordSource, setPasswordSource] = useState<AdminPasswordSource>('unset');
  const [serverAvailable, setServerAvailable] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showChangeCode, setShowChangeCode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [changeMsg, setChangeMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setPasswordInput('');
    setConfirmInput('');
    setShowPassword(false);
    setErrorMsg('');
    setShowChangeCode(false);
    setNewPassword('');
    setChangeMsg('');

    if (isSessionUnlocked || isLocalUnlocked) {
      setStep('controls');
      setPasswordSource(isLocalUnlocked ? 'local' : 'env');
      setServerAvailable(!isLocalUnlocked);
      void fetchAdminStatus()
        .then((status) => {
          if (!active) return;
          setPasswordSource(isLocalUnlocked ? 'local' : status.source);
          setServerAvailable(status.serverAvailable);
        })
        .catch(() => {
          // ignore status fetch error when already unlocked
        });
      return () => {
        active = false;
      };
    }

    setStep('loading');
    void fetchAdminStatus()
      .then((status) => {
        if (!active) return;
        setPasswordSource(status.source);
        setServerAvailable(status.serverAvailable);
        setStep(status.configured ? 'password' : 'setup');
        window.setTimeout(() => inputRef.current?.focus(), 60);
      })
      .catch(() => {
        if (!active) return;
        setPasswordSource('unset');
        setServerAvailable(false);
        setStep('setup');
      });

    return () => {
      active = false;
    };
  }, [isOpen, isSessionUnlocked, isLocalUnlocked]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = passwordInput.trim();
    const minLen = serverAvailable ? MIN_SERVER_PASSWORD_LENGTH : MIN_LOCAL_PASSCODE_LENGTH;
    if (pwd.length < minLen) {
      setErrorMsg(`Use at least ${minLen} characters.`);
      return;
    }
    if (pwd !== confirmInput.trim()) {
      setErrorMsg('Codes do not match.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      if (serverAvailable) {
        const result = await setupAdminPassword(pwd);
        setPasswordSource(result.source);
        setPasswordInput('');
        setConfirmInput('');
        onUnlocked(result.token, 'server');
        return;
      }
      await setupLocalAdminPasscode(pwd);
      setPasswordSource('local');
      setPasswordInput('');
      setConfirmInput('');
      onUnlocked(null, 'local');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = passwordInput.trim();
    if (!pwd) {
      setErrorMsg('Please enter your code.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      if (serverAvailable && (passwordSource === 'env' || passwordSource === 'claimed')) {
        const result = await unlockAdminWithPassword(pwd);
        setPasswordSource(result.source);
        setPasswordInput('');
        onUnlocked(result.token, 'server');
        return;
      }
      const ok = await verifyLocalAdminPasscode(pwd);
      if (!ok) {
        setErrorMsg('Incorrect code. Please try again.');
        return;
      }
      setPasswordInput('');
      onUnlocked(null, 'local');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Incorrect code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPassword.trim();
    const minLen =
      serverAvailable && passwordSource !== 'local'
        ? MIN_SERVER_PASSWORD_LENGTH
        : MIN_LOCAL_PASSCODE_LENGTH;
    if (trimmed.length < minLen) {
      setChangeMsg(`Use at least ${minLen} characters.`);
      return;
    }
    setIsSubmitting(true);
    setChangeMsg('');
    try {
      if (serverAvailable && passwordSource !== 'local') {
        await changeAdminPassword(trimmed);
      } else {
        await changeLocalAdminPasscode(trimmed);
      }
      setNewPassword('');
      setChangeMsg('Code updated successfully.');
    } catch (err) {
      setChangeMsg(err instanceof Error ? err.message : 'Could not update code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin Panel Access"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-black/10 bg-white p-5 shadow-2xl dark:border-white/15 dark:bg-[#1e1e1e]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/12 text-red-600 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-400">
              {step === 'controls' ? (
                <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight text-neutral-900 dark:text-white">
                {step === 'setup'
                  ? 'Set Admin Password'
                  : step === 'controls'
                    ? 'Admin Access'
                    : 'Admin Panel'}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {step === 'setup'
                  ? 'Create a password for password-only access'
                  : step === 'controls'
                    ? 'Unlocked with password — no login needed'
                    : 'Enter password to unlock Admin Panel'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {step === 'loading' ? (
          <div className="mt-5 flex justify-center py-4">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-red-500/30 border-t-red-500" />
          </div>
        ) : step === 'setup' ? (
          <form onSubmit={(e) => void handleSetupPassword(e)} className="mt-4 space-y-3">
            <div className="relative">
              <input
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                maxLength={MAX_ADMIN_PASSWORD_LENGTH}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value.slice(0, MAX_ADMIN_PASSWORD_LENGTH));
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={
                  serverAvailable ? 'Set admin password (min 6 chars)' : 'Set admin code (min 4 chars)'
                }
                aria-label="Set admin code"
                autoComplete="new-password"
                className="min-h-[44px] w-full rounded-xl border border-black/15 bg-neutral-50 pl-3.5 pr-10 text-sm font-semibold text-neutral-900 placeholder:font-normal placeholder:text-neutral-400 focus:border-red-500 focus:outline-none dark:border-white/15 dark:bg-black/40 dark:text-white dark:placeholder:text-neutral-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <input
              type={showPassword ? 'text' : 'password'}
              maxLength={MAX_ADMIN_PASSWORD_LENGTH}
              value={confirmInput}
              onChange={(e) => {
                setConfirmInput(e.target.value.slice(0, MAX_ADMIN_PASSWORD_LENGTH));
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Confirm password"
              aria-label="Confirm password"
              autoComplete="new-password"
              className="min-h-[44px] w-full rounded-xl border border-black/15 bg-neutral-50 px-3.5 text-sm font-semibold text-neutral-900 placeholder:font-normal placeholder:text-neutral-400 focus:border-red-500 focus:outline-none dark:border-white/15 dark:bg-black/40 dark:text-white dark:placeholder:text-neutral-500"
            />

            {errorMsg && (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {errorMsg}
              </p>
            )}

            <p className="text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
              {serverAvailable
                ? 'Creates a server session for live cloud sync to all users. Also set ADMIN_PASSWORD in Secrets before sharing.'
                : 'Offline/local fallback — changes stay on this device until connected to server.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-xl border border-black/12 px-3.5 text-xs font-bold text-neutral-700 transition-colors hover:bg-black/5 dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[38px] rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Saving...' : 'Save & Open'}
              </button>
            </div>
          </form>
        ) : step === 'password' ? (
          <form onSubmit={(e) => void handleVerifyPassword(e)} className="mt-4 space-y-3">
            <div className="relative">
              <input
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                maxLength={MAX_ADMIN_PASSWORD_LENGTH}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value.slice(0, MAX_ADMIN_PASSWORD_LENGTH));
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter admin password"
                aria-label="Enter admin password"
                autoComplete="current-password"
                className="min-h-[44px] w-full rounded-xl border border-black/15 bg-neutral-50 pl-3.5 pr-10 text-sm font-semibold text-neutral-900 placeholder:font-normal placeholder:text-neutral-400 focus:border-red-500 focus:outline-none dark:border-white/15 dark:bg-black/40 dark:text-white dark:placeholder:text-neutral-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-xl border border-black/12 px-3.5 text-xs font-bold text-neutral-700 transition-colors hover:bg-black/5 dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[38px] rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Checking...' : 'Unlock'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-3.5">
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              onClick={() => onToggleEnabled(!isEnabled)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                isEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 dark:border-emerald-400/35 dark:bg-emerald-500/12'
                  : 'border-black/12 bg-neutral-50 hover:bg-neutral-100 dark:border-white/12 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-neutral-900 dark:text-white sm:text-sm">
                  {isEnabled ? 'Enabled' : 'Disabled'}
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                  Show Add button in POST, ANIMATION &amp; VIDEO and unlock Admin Panel
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  isEnabled ? 'bg-emerald-600' : 'bg-black/20 dark:bg-white/25'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    isEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={onProceedToAdmin}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-red-700 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Open Admin Panel</span>
            </button>

            <div className="flex items-center justify-between gap-2 border-t border-black/8 pt-2.5 dark:border-white/10">
              {passwordSource === 'env' ? (
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Managed via <span className="font-mono font-semibold">ADMIN_PASSWORD</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowChangeCode((v) => !v);
                    setChangeMsg('');
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showChangeCode ? 'Hide password' : 'Change password'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onLockSession();
                  setStep('password');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 cursor-pointer"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Lock</span>
              </button>
            </div>

            {showChangeCode && passwordSource !== 'env' && (
              <form onSubmit={(e) => void handleSaveNewPassword(e)} className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    maxLength={MAX_ADMIN_PASSWORD_LENGTH}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value.slice(0, MAX_ADMIN_PASSWORD_LENGTH));
                      if (changeMsg) setChangeMsg('');
                    }}
                    placeholder="New password (min 6 chars)"
                    aria-label="New admin password"
                    autoComplete="new-password"
                    className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-black/15 bg-neutral-50 px-2.5 text-xs font-semibold text-neutral-900 placeholder:font-normal placeholder:text-neutral-400 focus:border-red-500 focus:outline-none dark:border-white/15 dark:bg-black/40 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[36px] shrink-0 rounded-lg bg-neutral-900 px-3 text-[11px] font-bold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                {changeMsg && (
                  <p
                    role="status"
                    className={`text-[11px] font-semibold ${
                      changeMsg.includes('updated')
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {changeMsg}
                  </p>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
