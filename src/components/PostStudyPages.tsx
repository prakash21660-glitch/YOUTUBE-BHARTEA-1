import React, { useMemo, useRef } from 'react';
import { BookOpen, CheckCircle2, Quote } from 'lucide-react';
import { buildPostStudyPages, type PostPackSpec } from '../utils/postPack';

interface PostStudyPagesProps {
  spec: PostPackSpec;
}

export const PostStudyPages: React.FC<PostStudyPagesProps> = ({ spec }) => {
  const pages = useMemo(() => buildPostStudyPages(spec), [spec]);
  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);

  const jumpToPage = (idx: number) => {
    const el = pageRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Compact 4-page navigation strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-black/10 bg-neutral-100/90 px-3 py-2 dark:border-white/12 dark:bg-white/[0.05]">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-800 dark:text-neutral-100">
          <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>4 पृष्ठ · सचित्र अध्ययन पुस्तिका</span>
        </span>
        <div className="flex items-center gap-1.5">
          {pages.map((pg, idx) => (
            <button
              key={pg.pageNumber}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                jumpToPage(idx);
              }}
              aria-label={`पृष्ठ ${pg.pageNumber} पर जाएं`}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/12 bg-white text-xs font-extrabold text-neutral-800 shadow-xs transition-colors hover:border-amber-500 hover:bg-amber-50 dark:border-white/15 dark:bg-neutral-800 dark:text-white dark:hover:border-amber-400 dark:hover:bg-neutral-700 cursor-pointer"
            >
              {pg.pageNumber}
            </button>
          ))}
        </div>
      </div>

      {/* 4 full-bleed PDF-style illustrated Hindi study pages */}
      {pages.map((pg, idx) => (
        <div
          key={pg.pageNumber}
          ref={(el) => {
            pageRefs.current[idx] = el;
          }}
          className="w-full overflow-hidden border-y border-black/12 bg-white dark:border-white/15 dark:bg-[#171717]"
        >
          {/* Page header bar */}
          <div className="flex items-center justify-between gap-2 border-b border-black/10 bg-neutral-50 px-3.5 py-2 dark:border-white/10 dark:bg-white/[0.04]">
            <span className="text-[11px] font-extrabold tracking-wide text-neutral-700 dark:text-neutral-200">
              {pg.badge}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              {spec.subCategory}
            </span>
          </div>

          {/* Embedded 16:9 illustration image on every page */}
          <div className="w-full bg-black">
            <img
              src={pg.imageUrl}
              alt={pg.imageCaption}
              loading="lazy"
              draggable={false}
              className="block aspect-video w-full object-cover"
            />
          </div>

          {/* Page content body */}
          <div className="space-y-3.5 px-4 py-4 sm:px-5 sm:py-5">
            <h3 className="font-display text-base font-extrabold leading-snug text-neutral-900 dark:text-white sm:text-lg">
              {pg.heading}
            </h3>

            <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
              {pg.leadText}
            </p>

            <ul className="space-y-2 border-t border-black/8 pt-3 dark:border-white/10">
              {pg.points.map((pt, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm leading-snug text-neutral-800 dark:text-neutral-100"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <blockquote className="flex items-start gap-2.5 rounded-xl border-l-4 border-amber-500 bg-amber-50/75 px-3.5 py-2.5 text-xs font-bold leading-relaxed text-neutral-800 dark:border-amber-400 dark:bg-amber-950/25 dark:text-amber-100 sm:text-sm">
              <Quote
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{pg.callout}</span>
            </blockquote>

            <div className="flex items-center justify-between border-t border-black/8 pt-2.5 text-[10px] font-semibold text-neutral-400 dark:border-white/10 dark:text-neutral-500">
              <span>{pg.imageCaption}</span>
              <span>पृष्ठ {pg.pageNumber} / 4</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
