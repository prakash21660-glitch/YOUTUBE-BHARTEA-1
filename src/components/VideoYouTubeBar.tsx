import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link2,
  Loader2,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  getYouTubeThumbUrls,
  parseVideoLink,
  type BharteaItem,
} from '../utils/bharteaStore';
import {
  isUnsafeText,
  isUnsafeUrl,
  SAFETY_BLOCK_MESSAGE,
} from '../utils/contentSafety';

export interface EduSearchResult {
  id: string;
  title: string;
  channel: string;
  duration: string;
  isLive: boolean;
  thumbUrl: string;
  url: string;
}

interface VideoYouTubeBarProps {
  isOnline: boolean;
  onRequireInternet?: () => void;
  onPlayItem: (item: BharteaItem) => void;
  onSearchActiveChange?: (active: boolean) => void;
}

export const VideoYouTubeBar: React.FC<VideoYouTubeBarProps> = ({
  isOnline,
  onRequireInternet,
  onPlayItem,
  onSearchActiveChange,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<EduSearchResult[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [thumbSrc, setThumbSrc] = useState<string | null>(null);
  const [thumbTitle, setThumbTitle] = useState<string>('');
  const [thumbAuthor, setThumbAuthor] = useState<string>('');
  const [urlBlocked, setUrlBlocked] = useState<boolean>(false);
  const [urlCheckedSafe, setUrlCheckedSafe] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parsedLink = useMemo(() => parseVideoLink(input), [input]);
  const isUrlMode = Boolean(parsedLink);
  const detectedYoutubeId =
    parsedLink?.type === 'youtube-video' ? parsedLink.videoId : null;
  const detectedIsLive =
    parsedLink?.type === 'youtube-video'
      ? parsedLink.isLive
      : parsedLink?.type === 'youtube-live-channel';

  // Auto-load YouTube thumbnail & title whenever a valid YouTube link is pasted
  useEffect(() => {
    if (!parsedLink) {
      setThumbSrc(null);
      setThumbTitle('');
      setThumbAuthor('');
      setUrlBlocked(false);
      setUrlCheckedSafe(false);
      return;
    }

    const rawUrlToCheck =
      parsedLink.type === 'youtube-video' ||
      parsedLink.type === 'youtube-live-channel' ||
      parsedLink.type === 'youtube-playlist' ||
      parsedLink.type === 'external-embed'
        ? parsedLink.canonicalUrl
        : parsedLink.url;

    if (isUnsafeUrl(rawUrlToCheck) || isUnsafeUrl(input)) {
      setThumbSrc(null);
      setThumbTitle('');
      setThumbAuthor('');
      setUrlBlocked(true);
      setUrlCheckedSafe(false);
      setErrorMsg(SAFETY_BLOCK_MESSAGE);
      return;
    }

    setUrlBlocked(false);
    setErrorMsg(null);

    if (parsedLink.type === 'youtube-video') {
      const urls = getYouTubeThumbUrls(parsedLink.videoId);
      setThumbSrc(urls.primary);
      setThumbTitle('');
      setThumbAuthor('');
      setUrlCheckedSafe(false);

      let active = true;
      const onlineNow = isOnline && (typeof navigator === 'undefined' ? true : navigator.onLine);
      if (onlineNow) {
        void fetch(`/api/youtube-oembed?url=${encodeURIComponent(parsedLink.canonicalUrl)}`)
          .then(async (r) => {
            if (r.status === 403) {
              if (!active) return null;
              setThumbSrc(null);
              setThumbTitle('');
              setThumbAuthor('');
              setUrlBlocked(true);
              setUrlCheckedSafe(false);
              setErrorMsg(SAFETY_BLOCK_MESSAGE);
              return null;
            }
            return r.ok ? r.json() : null;
          })
          .then((meta: { title?: string; author?: string; unsafe?: boolean } | null) => {
            if (!active || !meta) return;
            if (meta.unsafe || isUnsafeText(`${meta.title ?? ''} ${meta.author ?? ''}`)) {
              setThumbSrc(null);
              setThumbTitle('');
              setThumbAuthor('');
              setUrlBlocked(true);
              setUrlCheckedSafe(false);
              setErrorMsg(SAFETY_BLOCK_MESSAGE);
              return;
            }
            if (meta.title) setThumbTitle(meta.title);
            if (meta.author) setThumbAuthor(meta.author);
            setUrlCheckedSafe(true);
          })
          .catch(() => {
            // Keep thumbnail preview visible; play action re-checks safety if needed
          });
      }
      return () => {
        active = false;
      };
    }

    setUrlCheckedSafe(true);
    setThumbSrc(null);
    setThumbTitle(
      parsedLink.type === 'youtube-live-channel'
        ? 'YouTube Live Stream'
        : parsedLink.type === 'youtube-playlist'
          ? 'YouTube Playlist'
          : parsedLink.type === 'external-embed'
            ? parsedLink.provider
            : parsedLink.isLive
              ? 'Live Video Stream'
              : 'Online Video'
    );
    setThumbAuthor('');
  }, [parsedLink, input, isOnline]);

  const ensureOnline = (): boolean => {
    const onlineNow = isOnline && (typeof navigator === 'undefined' ? true : navigator.onLine);
    if (!onlineNow) {
      onRequireInternet?.();
      return false;
    }
    return true;
  };

  const buildItemFromParsed = (raw: string): BharteaItem | null => {
    const parsed = parseVideoLink(raw);
    if (!parsed) return null;
    const now = Date.now();
    if (parsed.type === 'youtube-video') {
      return {
        id: `ext-yt-${parsed.videoId}-${now}`,
        category: 'video',
        kind: 'youtube',
        sourceType: 'url',
        title:
          thumbTitle.trim() ||
          (parsed.isLive ? `YouTube Live (${parsed.videoId})` : `YouTube Video (${parsed.videoId})`),
        subtitle: thumbAuthor.trim() || undefined,
        url: parsed.canonicalUrl,
        youtubeId: parsed.videoId,
        isLive: parsed.isLive,
        thumbnailUrl: getYouTubeThumbUrls(parsed.videoId).primary,
        hidden: false,
        createdAt: now,
        order: 0,
        hasBlob: false,
      };
    }
    if (parsed.type === 'youtube-live-channel') {
      return {
        id: `ext-yt-live-${parsed.channelId}-${now}`,
        category: 'video',
        kind: 'link',
        sourceType: 'url',
        title: thumbTitle.trim() || 'YouTube Live Stream',
        url: parsed.embedUrl,
        isLive: true,
        hidden: false,
        createdAt: now,
        order: 0,
        hasBlob: false,
      };
    }
    if (parsed.type === 'youtube-playlist') {
      return {
        id: `ext-yt-pl-${now}`,
        category: 'video',
        kind: 'link',
        sourceType: 'url',
        title: thumbTitle.trim() || 'YouTube Playlist',
        url: parsed.embedUrl,
        hidden: false,
        createdAt: now,
        order: 0,
        hasBlob: false,
      };
    }
    if (parsed.type === 'external-embed') {
      return {
        id: `ext-embed-${now}`,
        category: 'video',
        kind: 'link',
        sourceType: 'url',
        title: thumbTitle.trim() || parsed.provider || 'Video Link',
        url: parsed.embedUrl,
        isLive: parsed.isLive,
        hidden: false,
        createdAt: now,
        order: 0,
        hasBlob: false,
      };
    }
    return {
      id: `ext-vid-${now}`,
      category: 'video',
      kind: 'video',
      sourceType: 'url',
      title: thumbTitle.trim() || (parsed.isLive ? 'Live Video Stream' : 'Online Video'),
      url: parsed.url,
      isLive: parsed.isLive,
      hidden: false,
      createdAt: now,
      order: 0,
      hasBlob: false,
    };
  };

  const playPastedLink = async (rawValue: string) => {
    if (!ensureOnline()) return;
    if (urlBlocked || isUnsafeUrl(rawValue)) {
      setErrorMsg(SAFETY_BLOCK_MESSAGE);
      return;
    }
    const item = buildItemFromParsed(rawValue);
    if (!item) return;
    if (isUnsafeUrl(item.url) || isUnsafeText(`${item.title} ${item.subtitle ?? ''}`)) {
      setUrlBlocked(true);
      setErrorMsg(SAFETY_BLOCK_MESSAGE);
      return;
    }

    if (item.kind === 'youtube' && !urlCheckedSafe) {
      setLoading(true);
      try {
        const resp = await fetch(`/api/check-video-safety?url=${encodeURIComponent(item.url ?? '')}`);
        const data = (await resp.json()) as { safe?: boolean; message?: string };
        if (data.safe === false) {
          setThumbSrc(null);
          setUrlBlocked(true);
          setErrorMsg(data.message || SAFETY_BLOCK_MESSAGE);
          return;
        }
      } catch {
        // Continue if safety endpoint is temporarily unreachable
      } finally {
        setLoading(false);
      }
    }

    setErrorMsg(null);
    onPlayItem(item);
  };

  const runEducationSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    if (!ensureOnline()) return;

    if (isUnsafeText(q)) {
      setLoading(false);
      setResults([]);
      setSearchTerm(q);
      setErrorMsg(SAFETY_BLOCK_MESSAGE);
      onSearchActiveChange?.(true);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSearchTerm(q);
    onSearchActiveChange?.(true);

    try {
      const resp = await fetch(`/api/youtube-edu-search?q=${encodeURIComponent(q)}`);
      const data = (await resp.json()) as {
        results?: EduSearchResult[];
        blocked?: boolean;
        message?: string;
        error?: string;
      };

      if (!resp.ok) {
        setResults([]);
        setErrorMsg(data.error || 'Could not search YouTube right now.');
        return;
      }

      if (data.blocked) {
        setResults([]);
        setErrorMsg(data.message || 'Only Education category videos can be searched here.');
        return;
      }

      const safeResults = Array.isArray(data.results)
        ? data.results.filter((v) => !isUnsafeText(`${v.title} ${v.channel}`) && !isUnsafeUrl(v.url))
        : [];
      setResults(safeResults);
    } catch {
      setResults([]);
      setErrorMsg('Could not reach YouTube search. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    if (parsedLink) {
      void playPastedLink(trimmed);
    } else {
      void runEducationSearch(trimmed);
    }
  };

  const clearAll = () => {
    setInput('');
    setResults(null);
    setSearchTerm('');
    setErrorMsg(null);
    setLoading(false);
    setThumbSrc(null);
    setThumbTitle('');
    setThumbAuthor('');
    setUrlBlocked(false);
    setUrlCheckedSafe(false);
    onSearchActiveChange?.(false);
    inputRef.current?.focus();
  };

  const handlePlayResult = (vid: EduSearchResult) => {
    if (!ensureOnline()) return;
    const item: BharteaItem = {
      id: `edu-yt-${vid.id}`,
      category: 'video',
      kind: 'youtube',
      sourceType: 'url',
      title: vid.title,
      subtitle: vid.channel,
      url: vid.url,
      youtubeId: vid.id,
      isLive: vid.isLive,
      thumbnailUrl: getYouTubeThumbUrls(vid.id).primary,
      hidden: false,
      createdAt: Date.now(),
      order: 0,
      hasBlob: false,
    };
    onPlayItem(item);
  };

  const showResultsPanel = !isUrlMode && (loading || results !== null || errorMsg !== null);

  useEffect(() => {
    onSearchActiveChange?.(showResultsPanel);
  }, [showResultsPanel, onSearchActiveChange]);

  useEffect(() => {
    return () => {
      onSearchActiveChange?.(false);
    };
  }, [onSearchActiveChange]);

  return (
    <div
      className={
        showResultsPanel
          ? 'flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#f2f3f5] dark:bg-[#141414]'
          : 'w-full shrink-0 px-3 pt-4 pb-1 sm:px-5 sm:pt-5 md:px-6 lg:px-8'
      }
    >
      <form
        onSubmit={handleSubmit}
        className={
          showResultsPanel
            ? 'w-full shrink-0 px-3 pt-4 pb-2 sm:px-5 sm:pt-5 md:px-6 lg:px-8'
            : 'w-full'
        }
      >
        <div className="relative flex w-full items-center">
          <span className="pointer-events-none absolute left-3.5 flex items-center text-neutral-600 dark:text-neutral-300">
            {isUrlMode ? (
              <Link2 className="h-4 w-4 text-rose-500" aria-hidden="true" />
            ) : loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-rose-500" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
          </span>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              const next = e.target.value;
              setInput(next);
              if (errorMsg) setErrorMsg(null);
              if (!next.trim()) {
                setResults(null);
                setSearchTerm('');
                onSearchActiveChange?.(false);
              }
            }}
            placeholder="Paste any video link or search Education..."
            aria-label="Paste any video link, or search YouTube Education videos"
            autoComplete="off"
            spellCheck={false}
            className="search-outer-spectrum min-h-[42px] w-full rounded-full pl-10 pr-10 text-xs font-medium text-neutral-900 placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400 sm:text-sm"
          />

          {(input || showResultsPanel) && (
            <button
              type="button"
              onClick={clearAll}
              aria-label="Clear link or search"
              className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 hover:bg-black/10 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/15 dark:hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {/* Blocked adult/negative link notice */}
      {isUrlMode && urlBlocked && (
        <div className="mt-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-center text-xs font-semibold text-rose-600 dark:text-rose-400">
          {errorMsg || SAFETY_BLOCK_MESSAGE}
        </div>
      )}

      {/* Auto-loaded centered thumbnail preview below the link box & above the first video */}
      {isUrlMode && !urlBlocked && (
        <div className="mt-3 flex w-full justify-center">
          <button
            type="button"
            onClick={() => void playPastedLink(input)}
            aria-label={thumbTitle || 'Play video'}
            className="group relative mx-auto block w-full max-w-sm overflow-hidden rounded-xl border border-black/15 bg-black shadow-md transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-white/20 sm:max-w-md cursor-pointer"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
              {thumbSrc && detectedYoutubeId ? (
                <img
                  src={thumbSrc}
                  alt={thumbTitle || 'YouTube thumbnail preview'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  onLoad={(e) => {
                    if (
                      detectedYoutubeId &&
                      thumbSrc.includes('maxresdefault.jpg') &&
                      e.currentTarget.naturalWidth <= 120
                    ) {
                      setThumbSrc(getYouTubeThumbUrls(detectedYoutubeId).fallback);
                    }
                  }}
                  onError={() => {
                    if (detectedYoutubeId && thumbSrc !== `https://i.ytimg.com/vi/${detectedYoutubeId}/mqdefault.jpg`) {
                      setThumbSrc(`https://i.ytimg.com/vi/${detectedYoutubeId}/mqdefault.jpg`);
                    } else if (detectedYoutubeId && thumbSrc !== `https://i.ytimg.com/vi/${detectedYoutubeId}/hqdefault.jpg`) {
                      setThumbSrc(`https://i.ytimg.com/vi/${detectedYoutubeId}/hqdefault.jpg`);
                    } else {
                      setThumbSrc(null);
                    }
                  }}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-900 via-zinc-900 to-rose-950 p-4 text-center">
                  <Play className="h-8 w-8 text-rose-400" aria-hidden="true" />
                  <span className="line-clamp-2 text-xs font-bold text-white">
                    {thumbTitle || 'Tap to Play Video'}
                  </span>
                </div>
              )}

              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/30"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600/95 text-white shadow-lg ring-2 ring-white/30 transition-transform group-hover:scale-105">
                  <Play className="h-5 w-5 translate-x-0.5 fill-current" />
                </span>
              </span>

              {detectedIsLive && (
                <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
              )}
            </div>

            {thumbTitle && (
              <div className="bg-neutral-950/95 px-3 py-2 text-center">
                <p className="line-clamp-1 text-xs font-bold text-white">
                  {thumbTitle}
                </p>
                {thumbAuthor && (
                  <p className="truncate text-[10px] font-medium text-neutral-400">
                    {thumbAuthor}
                  </p>
                )}
              </div>
            )}
          </button>
        </div>
      )}

      {showResultsPanel && (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#f2f3f5] dark:bg-[#141414]">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/5 px-2.5 py-1.5 dark:border-white/10 sm:px-4 md:px-6 lg:px-8">
            <span className="truncate text-[11px] font-bold text-neutral-700 dark:text-neutral-200 sm:text-xs">
              {loading
                ? 'Searching YouTube Education...'
                : errorMsg
                  ? 'Education Only'
                  : `Education Results${searchTerm ? ` · "${searchTerm}"` : ''}`}
            </span>
            <button
              type="button"
              onClick={clearAll}
              className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 py-2 pb-14 sm:px-3 sm:py-2.5 md:px-4 md:py-3 lg:px-6 lg:py-4">
            {loading ? (
              <div className="flex h-full min-h-[200px] items-center justify-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 sm:text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-rose-500" aria-hidden="true" />
                <span>Finding YouTube Education videos...</span>
              </div>
            ) : errorMsg ? (
              <div className="flex h-full min-h-[200px] items-center justify-center px-4">
                <p className="text-center text-xs font-semibold text-rose-600 dark:text-rose-400 sm:text-sm">
                  {errorMsg}
                </p>
              </div>
            ) : results && results.length === 0 ? (
              <div className="flex h-full min-h-[200px] items-center justify-center px-4">
                <p className="text-center text-xs text-neutral-500 dark:text-neutral-400 sm:text-sm">
                  No Education videos found for this search.
                </p>
              </div>
            ) : (
              <div className="grid w-full grid-cols-2 gap-x-2 gap-y-2.5 sm:gap-x-3 sm:gap-y-3.5 lg:grid-cols-4 lg:gap-4">
                {(results ?? []).map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => handlePlayResult(vid)}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-black/10 bg-white text-left shadow-xs transition-colors hover:border-rose-500/60 dark:border-white/10 dark:bg-[#1e1e22] cursor-pointer"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={vid.thumbUrl.replace(
                          /\/(?:maxresdefault|sddefault|hqdefault)\.jpg/i,
                          '/mqdefault.jpg'
                        )}
                        alt={vid.title}
                        loading="lazy"
                        decoding="async"
                        fetchPriority="low"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white shadow">
                          <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                        </span>
                      </span>
                      {vid.isLive ? (
                        <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow">
                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                          LIVE
                        </span>
                      ) : vid.duration ? (
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          {vid.duration}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-0.5 p-2 sm:p-2.5">
                      <span className="line-clamp-2 text-[11px] font-bold leading-snug text-neutral-900 dark:text-white sm:text-xs">
                        {vid.title}
                      </span>
                      <span className="truncate text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                        {vid.channel}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
