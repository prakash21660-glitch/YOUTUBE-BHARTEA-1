import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ADMIN_GOOGLE_EMAIL,
  changeAdminPassword,
  fetchAdminStatus,
  isAuthorizedGoogleAdminUser,
  signInAdminWithGoogle,
  unlockAdminWithPassword,
  type AdminPasswordSource,
} from '../lib/adminAuth';
import { auth } from '../lib/firebase';

const MAX_ADMIN_PASSWORD_LENGTH = 64;
const MIN_SERVER_PASSWORD_LENGTH = 6;

interface AdminAccessModalProps {
  isOpen: boolean;
  isEnabled: boolean;
  isGoogleUnlocked?: boolean;
  googleEmail?: string | null;
  isSessionUnlocked: boolean;
  isLocalUnlocked?: boolean;
  onUnlocked: (token: string | null, mode: 'google' | 'server' | 'local') => void;
  onToggleEnabled: (next: boolean) => void;
  onClose: () => void;
  onProceedToAdmin: () => void;
  onLockSession: () => void;
}

export const AdminAccessModal: React.FC<AdminAccessModalProps> = ({
  isOpen,
  isEnabled,
  isGoogleUnlocked = false,
  googleEmail = null,
  isSessionUnlocked,
  isLocalUnlocked = false,
  onUnlocked,
  onToggleEnabled,
  onClose,
  onProceedToAdmin,
  onLockSession,
}) => {
  const [step, setStep] = useState<'loading' | 'google' | 'password' | 'controls'>('loading');
  const [passwordSource, setPasswordSource] = useState<AdminPasswordSource>('unset');
  const [serverConfigured, setServerConfigured] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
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
    setShowPassword(false);
    setErrorMsg('');
    setShowChangeCode(false);
    setNewPassword('');
    setChangeMsg('');

    const googleReady = isGoogleUnlocked || isAuthorizedGoogleAdminUser(auth.currentUser);
    if (googleReady || isSessionUnlocked || isLocalUnlocked) {
      setStep('controls');
      setPasswordSource(googleReady ? 'google' : isLocalUnlocked ? 'local' : 'env');
      return () => {
        active = false;
      };
    }

    setStep('google');
    void fetchAdminStatus()
      .then((status) => {
        if (!active) return;
        setPasswordSource(status.source);
        setServerConfigured(status.configured);
      })
      .catch(() => {
        if (!active) return;
        setServerConfigured(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, isGoogleUnlocked, isSessionUnlocked, isLocalUnlocked]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);
    setErrorMsg('');
    try {
      await signInAdminWithGoogle();
      onUnlocked(null, 'google');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      const rawMessage = err instanceof Error ? err.message : '';
      if (code === 'auth/unauthorized-domain' || /unauthorized-domain/i.test(rawMessage)) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setErrorMsg(
          `Add "${host}" to Firebase Console → Authentication → Settings → Authorized domains, then tap Sign in with Google again.`
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Sign-in popup was blocked. Please allow popups in Chrome and try again.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google sign-in was closed before finishing. Please try again.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('No internet connection. Check mobile data or Wi-Fi and try again.');
      } else {
        setErrorMsg(rawMessage || 'Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = passwordInput.trim();
    if (!pwd) {
      setErrorMsg('Please enter your password.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const result = await unlockAdminWithPassword(pwd);
      setPasswordSource(result.source);
      setPasswordInput('');
      onUnlocked(result.token, 'server');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPassword.trim();
    if (trimmed.length < MIN_SERVER_PASSWORD_LENGTH) {
      setChangeMsg(`Use at least ${MIN_SERVER_PASSWORD_LENGTH} characters.`);
      return;
    }
    setIsSubmitting(true);
    setChangeMsg('');
    try {
      await changeAdminPassword(trimmed);
      setNewPassword('');
      setChangeMsg('Password updated successfully.');
    } catch (err) {
      setChangeMsg(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeEmail = googleEmail || auth.currentUser?.email || ADMIN_GOOGLE_EMAIL;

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
                {step === 'controls'
                  ? 'Admin Access'
                  : step === 'password'
                    ? 'Server Password'
                    : 'Admin Google Sign-In'}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {step === 'controls'
                  ? isGoogleUnlocked || isAuthorizedGoogleAdminUser(auth.currentUser)
                    ? `${activeEmail} · Live Cloud Sync`
                    : isLocalUnlocked
                      ? 'Local Mode — Saved on this device only'
                      : 'Unlocked with server password'
                  : step === 'password'
                    ? 'Enter your configured server password'
                    : 'Sign in with Google to sync live to all users'}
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
        ) : step === 'google' ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 text-[11px] leading-relaxed text-neutral-700 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-100">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>1-Tap Live Sync via Google</span>
              </div>
              <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                Sign in with <strong className="font-semibold">{ADMIN_GOOGLE_EMAIL}</strong> — works on mobile, Chrome &amp; Cloudflare without Secrets or JSON keys.
              </p>
            </div>

            <button
              type="button"
              disabled={isGoogleSigningIn}
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-black/15 bg-white px-4 text-sm font-extrabold text-neutral-900 shadow-sm transition-colors hover:bg-neutral-50 active:scale-[0.99] disabled:opacity-60 dark:border-white/20 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-100 cursor-pointer"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.74-2.49 1.17-4.225 1.17-3.24 0-5.98-2.18-6.96-5.12H1.04v3.14C3.055 21.18 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.04 14.04A7.18 7.18 0 0 1 4.66 12c0-.71.13-1.4.38-2.04V6.82H1.04A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.04 5.18l4-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.78c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.19 15.3 0 12 0 7.21 0 3.055 2.82 1.04 6.82l4 3.14C6.02 6.96 8.76 4.78 12 4.78Z"
                />
              </svg>
              <span>{isGoogleSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-semibold leading-snug text-red-600 dark:text-red-400"
              >
                {errorMsg}
              </p>
            )}

            <div className="flex flex-col gap-1.5 border-t border-black/10 pt-2.5 dark:border-white/10">
              {serverConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('password');
                    window.setTimeout(() => inputRef.current?.focus(), 60);
                  }}
                  className="min-h-[34px] w-full rounded-lg border border-black/12 px-3 text-[11px] font-bold text-neutral-700 transition-colors hover:bg-black/5 dark:border-white/15 dark:text-neutral-300 dark:hover:bg-white/10 cursor-pointer"
                >
                  Use Server Password Instead
                </button>
              )}
              <button
                type="button"
                onClick={() => onUnlocked(null, 'local')}
                className="min-h-[34px] w-full rounded-lg px-3 text-[11px] font-semibold text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                Open Offline / Local Mode (This Device Only)
              </button>
            </div>
          </div>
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

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep('google');
                }}
                className="text-[11px] font-bold text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
              >
                ← Google Sign-In
              </button>
              <div className="flex items-center gap-2">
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
              {passwordSource === 'google' ? (
                <span className="truncate text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {activeEmail}
                </span>
              ) : passwordSource === 'env' ? (
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Managed via <span className="font-mono font-semibold">ADMIN_PASSWORD</span>
                </span>
              ) : passwordSource === 'claimed' ? (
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
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('google')}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 cursor-pointer"
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Connect Google Live Sync</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onLockSession();
                  setStep('google');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 cursor-pointer"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>

            {showChangeCode && passwordSource === 'claimed' && (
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
