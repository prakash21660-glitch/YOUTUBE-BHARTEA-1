import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, Lock, RefreshCw, X } from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import { fetchCloudSyncStatus } from '../lib/cloudSync';

interface CloudSyncBannerProps {
  isOnline: boolean;
  isSyncing: boolean;
  isGoogleMode?: boolean;
  googleEmail?: string | null;
  isLocalMode?: boolean;
  notice: string | null;
  onDismissNotice: () => void;
  onSyncAll: () => void;
  onConnectLiveSync?: () => void;
  onLockAdmin: () => void;
}

export const CloudSyncBanner: React.FC<CloudSyncBannerProps> = ({
  isOnline,
  isSyncing,
  isGoogleMode = false,
  googleEmail = null,
  isLocalMode = false,
  notice,
  onDismissNotice,
  onSyncAll,
  onConnectLiveSync,
  onLockAdmin,
}) => {
  const [serverWriteReady, setServerWriteReady] = useState<boolean | null>(null);
  const [projectMismatch, setProjectMismatch] = useState<{
    saProject: string;
    appProject: string;
  } | null>(null);

  useEffect(() => {
    if (!isOnline || isLocalMode || isGoogleMode) {
      setServerWriteReady(isGoogleMode ? true : null);
      setProjectMismatch(null);
      return;
    }
    let active = true;
    void fetchCloudSyncStatus().then((status) => {
      if (!active || !status) return;
      setServerWriteReady(status.configured);
      if (status.projectMismatch && status.frontendProjectId) {
        setProjectMismatch({
          saProject: status.projectId,
          appProject: status.frontendProjectId,
        });
      } else {
        setProjectMismatch(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isOnline, isLocalMode, isGoogleMode]);

  const isHealthy =
    isOnline && !isLocalMode && (isGoogleMode || (serverWriteReady !== false && !projectMismatch));
  const heading = isLocalMode
    ? 'Local Admin Mode'
    : !isOnline
      ? 'Offline Mode'
      : isGoogleMode
        ? 'Google Admin Live Sync'
        : projectMismatch
          ? 'Firebase Project Mismatch'
          : serverWriteReady === false
            ? 'Server Sync Key Pending'
            : 'Firebase Connected';
  const subline = isLocalMode
    ? 'Saved on this device only · Sign in with Google for all-user sync'
    : !isOnline
      ? `${FIREBASE_PROJECT_ID} · Changes saved locally`
      : isGoogleMode
        ? `${googleEmail || 'Verified Admin'} · Live on ${FIREBASE_PROJECT_ID}`
        : projectMismatch
          ? `Key is for ${projectMismatch.saProject}, app uses ${projectMismatch.appProject}`
          : serverWriteReady === false
            ? `${FIREBASE_PROJECT_ID} · Add FIREBASE_SERVICE_ACCOUNT in Secrets`
            : `${FIREBASE_PROJECT_ID} · Free Live Sync`;

  return (
    <div className="space-y-2">
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 sm:px-4 ${
          isHealthy
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
            : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              isHealthy
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
            }`}
          >
            {isOnline && !isLocalMode ? (
              <Cloud className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CloudOff className="h-4 w-4" aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold text-white">{heading}</div>
            <div className="truncate text-[11px] text-neutral-300">{subline}</div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLocalMode && onConnectLiveSync && (
            <button
              type="button"
              disabled={!isOnline}
              onClick={onConnectLiveSync}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-600 px-3 text-[11px] font-bold text-white transition-colors hover:bg-amber-500 disabled:opacity-50 cursor-pointer disabled:cursor-default"
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          )}
          {!isLocalMode && (
            <button
              type="button"
              disabled={isSyncing || !isOnline}
              onClick={onSyncAll}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-600 px-3 text-[11px] font-bold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 cursor-pointer disabled:cursor-default"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Syncing...' : 'Sync All Live'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-black/25 px-2.5 text-[11px] font-bold text-neutral-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Lock</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-start justify-between gap-2 rounded-xl border border-white/12 bg-[#1a1a1d] px-3.5 py-2 text-[11px] text-neutral-200"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notice"
            className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
