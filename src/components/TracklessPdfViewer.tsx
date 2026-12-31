import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';

interface TracklessPdfViewerProps {
  src: string;
  title: string;
  className?: string;
}

/**
 * Renders PDF pages onto crisp canvases inside a scrollbar-free container
 * so scrolling through PDFs never shows a browser PDF side tracker/scrollbar.
 * Falls back cleanly to a minimal external viewer frame if a remote URL blocks CORS.
 */
export const TracklessPdfViewer: React.FC<TracklessPdfViewerProps> = ({
  src,
  title,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !src) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;
    let loadingTask: { destroy: () => void | Promise<void> } | null = null;
    let pdfDoc: {
      numPages: number;
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: {
          canvasContext: CanvasRenderingContext2D;
          viewport: { width: number; height: number };
          canvas?: HTMLCanvasElement;
        }) => { promise: Promise<void> };
        cleanup?: () => void;
      }>;
      destroy?: () => void | Promise<void>;
    } | null = null;

    setStatus('loading');
    setErrorMsg(null);
    setPageCount(0);
    container.innerHTML = '';

    void (async () => {
      try {
        const [pdfjsLib, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        if (cancelled) return;

        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

        const pdfAssetOpts = {
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          wasmUrl: '/pdfjs/wasm/',
          iccUrl: '/pdfjs/iccs/',
          useSystemFonts: true,
        };
        let task = pdfjsLib.getDocument({
          url: src,
          rangeChunkSize: 262144,
          ...pdfAssetOpts,
        });
        loadingTask = task;
        let doc: Awaited<typeof task.promise>;
        try {
          doc = await task.promise;
        } catch (rangeErr) {
          const errName = (rangeErr as { name?: string })?.name ?? '';
          if (errName === 'PasswordException' || errName === 'InvalidPDFException') {
            throw rangeErr;
          }
          try {
            await task.destroy();
          } catch {
            // ignore
          }
          const res = await fetch(src);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const bytes = new Uint8Array(await res.arrayBuffer());
          task = pdfjsLib.getDocument({
            data: bytes,
            ...pdfAssetOpts,
          });
          loadingTask = task;
          doc = await task.promise;
        }
        if (cancelled) {
          void task.destroy();
          return;
        }
        pdfDoc = doc as unknown as typeof pdfDoc;
        setPageCount(doc.numPages);
        setStatus('ready');

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssWidth = Math.max(240, container.clientWidth || window.innerWidth);

        // Read first page aspect ratio once to size all lazy placeholders instantaneously
        let defaultAspect = 1.414;
        try {
          const p1 = await doc.getPage(1);
          const vp1 = p1.getViewport({ scale: 1 });
          if (vp1.width > 0) defaultAspect = vp1.height / vp1.width;
        } catch {
          // keep A4 fallback aspect
        }
        if (cancelled) return;

        const renderedSet = new Set<number>();
        const queuedSet = new Set<number>();
        const queue: number[] = [];
        let activeCount = 0;
        const MAX_CONCURRENT = 2;

        const renderPageSlot = async (pageNum: number) => {
          if (cancelled || renderedSet.has(pageNum)) return;
          const wrapper = container.querySelector<HTMLDivElement>(
            `div[data-pdf-page="${pageNum}"]`
          );
          if (!wrapper) return;

          try {
            const page = await doc.getPage(pageNum);
            if (cancelled) return;

            const baseViewport = page.getViewport({ scale: 1 });
            const displayScale = cssWidth / baseViewport.width;
            const renderViewport = page.getViewport({ scale: displayScale * dpr });

            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.floor(renderViewport.width));
            canvas.height = Math.max(1, Math.floor(renderViewport.height));
            canvas.style.width = '100%';
            canvas.style.height = 'auto';
            canvas.style.display = 'block';
            canvas.setAttribute('aria-label', `${titleRef.current} page ${pageNum}`);
            canvas.className = 'bg-white';

            const ctx = canvas.getContext('2d', { alpha: false });
            if (!ctx) return;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({
              canvasContext: ctx,
              viewport: renderViewport,
              canvas,
            }).promise;
            page.cleanup?.();

            if (cancelled) {
              canvas.width = 0;
              canvas.height = 0;
              return;
            }

            wrapper.innerHTML = '';
            wrapper.style.aspectRatio = '';
            wrapper.appendChild(canvas);
            renderedSet.add(pageNum);
          } catch {
            // keep placeholder if individual page render fails
          }
        };

        const pumpQueue = () => {
          while (!cancelled && activeCount < MAX_CONCURRENT && queue.length > 0) {
            const nextPage = queue.shift()!;
            activeCount += 1;
            void renderPageSlot(nextPage).finally(() => {
              activeCount -= 1;
              pumpQueue();
            });
          }
        };

        const schedulePage = (pageNum: number) => {
          if (renderedSet.has(pageNum) || queuedSet.has(pageNum)) return;
          queuedSet.add(pageNum);
          queue.push(pageNum);
          pumpQueue();
        };

        const frag = document.createDocumentFragment();
        const wrappers: HTMLDivElement[] = [];
        for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
          const slot = document.createElement('div');
          slot.dataset.pdfPage = String(pageNum);
          slot.className = 'w-full bg-white dark:bg-[#1a1a1a] flex items-center justify-center';
          slot.style.aspectRatio = `1 / ${defaultAspect.toFixed(3)}`;
          slot.innerHTML = `<span class="text-[11px] font-medium text-neutral-400">Page ${pageNum}</span>`;
          frag.appendChild(slot);
          wrappers.push(slot);
        }
        container.appendChild(frag);

        // Eagerly render first 3 pages immediately for instant feedback
        const eagerCount = Math.min(3, doc.numPages);
        for (let p = 1; p <= eagerCount; p++) {
          schedulePage(p);
        }

        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                const el = entry.target as HTMLElement;
                const pageNum = Number(el.dataset.pdfPage || 0);
                if (pageNum > 0) {
                  schedulePage(pageNum);
                  observer?.unobserve(el);
                }
              }
            },
            { rootMargin: '650px 0px', threshold: 0.01 }
          );
          for (const w of wrappers) {
            observer.observe(w);
          }
        } else {
          for (let p = eagerCount + 1; p <= doc.numPages; p++) {
            schedulePage(p);
          }
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : null);
        setStatus('fallback');
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      void loadingTask?.destroy?.();
      void pdfDoc?.destroy?.();
    };
  }, [src]);

  if (status === 'fallback') {
    const isSafePdfUrl = /^(blob:|https?:\/\/)/i.test(src.trim());
    const cleanSrc = isSafePdfUrl
      ? src.includes('#')
        ? src
        : `${src}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`
      : '';
    if (!isSafePdfUrl) {
      return (
        <div className={`flex w-full items-center justify-center bg-neutral-100 p-4 text-xs text-neutral-600 dark:bg-[#1e1e1e] dark:text-neutral-300 ${className}`}>
          Unable to preview this PDF link.
        </div>
      );
    }
    return (
      <div className={`relative flex w-full flex-col overflow-hidden bg-white dark:bg-[#1e1e1e] ${className}`}>
        <iframe
          src={cleanSrc}
          title={title}
          scrolling="no"
          className="h-full w-full border-0 bg-white"
        />
        {errorMsg && /^https?:\/\//i.test(src) && (
          <div className="flex shrink-0 items-center justify-end border-t border-black/10 bg-white px-3 py-2 dark:border-white/12 dark:bg-[#1e1e1e]">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open PDF
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-x-hidden overflow-y-auto bg-neutral-200 dark:bg-black/80 ${className}`}
    >
      {status === 'loading' && (
        <div className="flex h-full min-h-[180px] w-full items-center justify-center bg-white dark:bg-[#1a1a1a]">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Loading PDF...
          </p>
        </div>
      )}
      <div
        ref={containerRef}
        data-page-count={pageCount}
        className="flex w-full flex-col gap-1.5"
      />
    </div>
  );
};
