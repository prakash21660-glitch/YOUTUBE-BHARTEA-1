import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Sparkles,
} from 'lucide-react';
import { getBuiltInDefaultThumb, getDefaultCategoryThumb } from '../utils/bharteaDefaults';
import {
  getYouTubeThumbUrls,
  type BharteaItem,
} from '../utils/bharteaStore';
import {
  downloadAndCacheThumbnail,
  getCachedThumbnailUrl,
  getMemoryCachedThumbnail,
  isCacheableExternalThumbUrl,
} from '../utils/thumbnailCache';

function buildThumbCandidates(item: BharteaItem): string[] {
  const list: string[] = [];
  const pushUnique = (u?: string | null) => {
    const trimmed = u?.trim();
    if (trimmed && !list.includes(trimmed)) {
      list.push(trimmed);
    }
  };

  const pushYouTubeThumbs = () => {
    if (!item.youtubeId) return;
    const yt = getYouTubeThumbUrls(item.youtubeId);
    if (item.isLive) {
      pushUnique(`https://i.ytimg.com/vi/${item.youtubeId}/mqdefault_live.jpg`);
      pushUnique(`https://i.ytimg.com/vi/${item.youtubeId}/hqdefault_live.jpg`);
    }
    pushUnique(yt.primary);
    pushUnique(yt.fallback);
    pushUnique(`https://img.youtube.com/vi/${item.youtubeId}/mqdefault.jpg`);
    pushUnique(`https://i.ytimg.com/vi/${item.youtubeId}/0.jpg`);
  };

  // In the VIDEO section, always use YouTube's own thumbnail by default
  if (item.category === 'video' && item.youtubeId) {
    pushYouTubeThumbs();
  }

  const builtIn = getBuiltInDefaultThumb(item.id);
  const storedThumb = item.thumbnailUrl?.trim() || '';
  const storedIsRemoteOrData = /^(https?:|data:|blob:)/i.test(storedThumb);

  // Prefer live bundled asset if built-in default has no remote override
  if (builtIn && !storedIsRemoteOrData) {
    pushUnique(builtIn);
  } else if (storedThumb && !(item.category === 'video' && item.youtubeId)) {
    pushUnique(storedThumb);
  }

  if (item.youtubeId && !(item.category === 'video')) {
    pushYouTubeThumbs();
  }

  if (item.kind === 'image' && item.url) {
    pushUnique(item.url);
  }

  if (builtIn) {
    pushUnique(builtIn);
  }

  // Auto-default bundled cover for POST and ANIMATION when no thumbnail is set
  const categoryDefault = getDefaultCategoryThumb(item.category);
  if (categoryDefault) {
    pushUnique(categoryDefault);
  }

  return list;
}

export const BharteaThumbImage: React.FC<{
  item: BharteaItem;
  className?: string;
}> = ({ item, className = 'h-full w-full object-cover' }) => {
  const candidates = useMemo(
    () => buildThumbCandidates(item),
    [item.id, item.category, item.isLive, item.thumbnailUrl, item.youtubeId, item.kind, item.url]
  );

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  const activeRemote = candidates[candidateIdx] ?? '';
  const [src, setSrc] = useState<string>(() => {
    if (!activeRemote) return '';
    if (!isCacheableExternalThumbUrl(activeRemote)) return activeRemote;
    return getMemoryCachedThumbnail(activeRemote) || '';
  });
  const [failed, setFailed] = useState(!activeRemote);

  // Reset to first candidate whenever the item or its source URLs change
  useEffect(() => {
    setCandidateIdx(0);
    setFailed(candidates.length === 0);
  }, [candidates]);

  // When internet returns after viewing a fallback card offline, retry real thumbnail
  useEffect(() => {
    if (!failed || candidates.length === 0 || typeof window === 'undefined') return;
    const handleOnline = () => {
      setCandidateIdx(0);
      setFailed(false);
      setRetryTick((t) => t + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [failed, candidates.length]);

  useEffect(() => {
    let cancelled = false;
    if (!activeRemote) {
      setSrc('');
      setFailed(true);
      return;
    }

    setFailed(false);

    if (!isCacheableExternalThumbUrl(activeRemote)) {
      setSrc(activeRemote);
      return;
    }

    const memHit = getMemoryCachedThumbnail(activeRemote);
    if (memHit) {
      setSrc(memHit);
      return;
    }

    const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
    if (onlineNow) {
      setSrc(activeRemote);
    }

    void (async () => {
      const cached = await getCachedThumbnailUrl(activeRemote);
      if (cancelled) return;
      if (cached) {
        setSrc(cached);
        setFailed(false);
        return;
      }

      if (!onlineNow) {
        if (candidateIdx + 1 < candidates.length) {
          setCandidateIdx((prev) => prev + 1);
        } else {
          setSrc('');
          setFailed(true);
        }
        return;
      }

      // Do NOT eagerly fetch here — let native loading="lazy" download only when scrolled into view,
      // then onLoad saves it permanently to IndexedDB for zero-data repeat views.
    })();

    return () => {
      cancelled = true;
    };
  }, [activeRemote, candidateIdx, candidates.length, retryTick]);

  const advanceOrFail = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => prev + 1);
    } else {
      setFailed(true);
    }
  };

  if (failed || !src) {
    const FallbackIcon =
      item.category === 'animation'
        ? Sparkles
        : item.kind === 'pdf'
          ? FileText
          : item.kind === 'video' || item.kind === 'youtube'
            ? Film
            : item.kind === 'image'
              ? ImageIcon
              : Link2;

    const posterBg =
      item.category === 'animation'
        ? 'from-amber-950 via-neutral-900 to-red-950 text-amber-200'
        : item.category === 'video'
          ? 'from-slate-900 via-zinc-900 to-red-950 text-sky-200'
          : 'from-rose-950 via-neutral-900 to-slate-900 text-rose-200';

    const categoryBadge =
      item.category === 'animation'
        ? 'ANIMATION'
        : item.category === 'video'
          ? 'VIDEO'
          : 'POST';

    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br p-2.5 sm:p-3 ${posterBg}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-white/95 backdrop-blur-xs">
            {categoryBadge}
          </span>
          <FallbackIcon className="h-4 w-4 shrink-0 opacity-85" strokeWidth={1.8} aria-hidden="true" />
        </div>
        <p className="line-clamp-2 text-left font-display text-[11px] font-bold leading-snug text-white drop-shadow-xs sm:text-xs">
          {item.title}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={item.title}
      loading="lazy"
      decoding="async"
      fetchPriority="low"
      draggable={false}
      referrerPolicy="no-referrer"
      className={className}
      onLoad={(e) => {
        // YouTube serves a 120x90 grey placeholder when a requested resolution is unavailable
        if (
          /i\.ytimg\.com|img\.youtube\.com/i.test(activeRemote) &&
          e.currentTarget.naturalWidth <= 120
        ) {
          advanceOrFail();
          return;
        }
        if (
          activeRemote &&
          !src.startsWith('blob:') &&
          isCacheableExternalThumbUrl(activeRemote)
        ) {
          void downloadAndCacheThumbnail(activeRemote);
        }
      }}
      onError={advanceOrFail}
    />
  );
};
