'use client';

import { useMemo } from 'react';
import type { RagResponse } from '@/lib/types';
import { formatNumber, toArabicDigits } from '@/lib/types';
import { ResultCard } from '@/components/ResultCard';
import {
  AlertIcon,
  BookIcon,
  ExternalLinkIcon,
  ShieldIcon,
  SparklesIcon,
} from '@/components/Icons';

interface RagAnswerProps {
  data: RagResponse;
  terms: string[];
}

const URL_RE = /(https?:\/\/[^\s،؛)»"]+)/g;

function linkifyLine(line: string, keyPrefix: string) {
  const parts = line.split(URL_RE);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return (
        <a
          key={`${keyPrefix}-${index}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer nofollow"
          dir="ltr"
          className="inline-block break-all font-mono text-[12px] text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
        >
          {part}
        </a>
      );
    }
    return <span key={`${keyPrefix}-${index}`}>{part}</span>;
  });
}

function parseSections(text: string) {
  const clean = (text ?? '').replace(/\r/g, '').trim();
  if (!clean) return [];
  return clean
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function RagAnswer({ data, terms }: RagAnswerProps) {
  const lines = useMemo(() => parseSections(data.answer ?? ''), [data.answer]);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-emerald-800/15 bg-white shadow-card">
        <header className="flex flex-wrap items-center gap-2 border-b border-emerald-900/10 bg-gradient-to-l from-emerald-900 to-emerald-800 px-4 py-3 text-emerald-50">
          <SparklesIcon className="h-5 w-5" />
          <h2 className="text-sm font-bold">إجابة المساعد الذكي (مستندة إلى النصوص المسترجعة)</h2>
          <div className="ms-auto flex flex-wrap items-center gap-2 text-[11px] text-emerald-100/85">
            {data.model ? (
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono">{data.model}</span>
            ) : null}
            {typeof data.retrievalMs === 'number' ? (
              <span className="rounded-full bg-white/10 px-2 py-0.5">
                الاسترجاع {toArabicDigits(data.retrievalMs)} م.ث
              </span>
            ) : null}
            {typeof data.totalMs === 'number' ? (
              <span className="rounded-full bg-white/10 px-2 py-0.5">
                الكلي{' '}
                {data.totalMs >= 1000
                  ? `${toArabicDigits((data.totalMs / 1000).toFixed(1))} ث`
                  : `${toArabicDigits(data.totalMs)} م.ث`}
              </span>
            ) : null}
          </div>
        </header>

        <div className="space-y-3 px-4 py-4 text-[15px] leading-9 text-neutral-800">
          {lines.length === 0 ? (
            <p className="text-neutral-500">لا توجد إجابة لعرضها.</p>
          ) : (
            lines.map((line, index) => {
              const isHeading = /^(المصادر|تنبيه|ملاحظة|الخلاصة)\s*[:：]?$/u.test(line);
              const isCitation = /^\[?(المصدر\s*[٠-٩0-9]+)\]?/u.test(line);
              return (
                <p
                  key={index}
                  className={
                    isHeading
                      ? 'mt-2 text-sm font-bold text-emerald-900'
                      : isCitation
                        ? 'rounded-xl border-s-4 border-emerald-700/50 bg-sand-50 px-3 py-2 text-[14px]'
                        : ''
                  }
                >
                  {linkifyLine(line, `line-${index}`)}
                </p>
              );
            })
          )}
        </div>

        <div className="flex items-start gap-2 border-t border-amber-200/70 bg-amber-50 px-4 py-3 text-[12.5px] leading-7 text-amber-900">
          <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{data.disclaimer}</p>
        </div>
      </section>

      {data.sources.length > 0 ? (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <BookIcon className="h-4 w-4" />
            المصادر المسترجعة ({formatNumber(data.sources.length)}) — النصوص الحرفية
          </h3>
          {data.sources.map((hit) => (
            <ResultCard
              key={`${hit.id}-${hit.rank ?? hit.score}`}
              hit={hit}
              terms={terms}
              showRank
            />
          ))}
        </section>
      ) : (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-7 text-amber-900">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            لم يُسترجع أي نص مطابق من قاعدة البيانات، لذلك لم تُصغ الإجابة. جرّب كلمات مفتاحية
            أخرى، أو راجع الموقع الرسمي:{' '}
            <a
              href="https://www.sistani.org/arabic/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-semibold underline underline-offset-2"
            >
              sistani.org
              <ExternalLinkIcon className="mb-0.5 ms-1 inline h-3 w-3" />
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
