'use client';

import { useMemo, useState } from 'react';
import type { ApiHit } from '@/lib/types';
import { toArabicDigits } from '@/lib/types';
import { LiteralText } from '@/components/LiteralText';
import {
  BookIcon,
  CheckIcon,
  CopyIcon,
  ExpandIcon,
  ExternalLinkIcon,
  QuestionIcon,
} from '@/components/Icons';

interface ResultCardProps {
  hit: ApiHit;
  terms: string[];
  showRank?: boolean;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return 'sistani.org';
  }
}

function composeLiteral(hit: ApiHit): string {
  if (hit.source_type === 'qa') {
    const parts: string[] = [];
    if (hit.question) parts.push(`السؤال: ${hit.question}`);
    if (hit.answer) parts.push(`الجواب: ${hit.answer}`);
    return parts.join('\n\n');
  }
  return hit.raw_text ?? '';
}

export function ResultCard({ hit, terms, showRank = false }: ResultCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const isQa = hit.source_type === 'qa';
  const literal = composeLiteral(hit);
  const hasUrl = Boolean(hit.url && /^https?:\/\//i.test(hit.url));

  const metaLine = useMemo(() => {
    if (isQa) return hit.topic || 'استفتاء';
    const pieces = [hit.book_title];
    if (hit.chapter_title) pieces.push(hit.chapter_title);
    return pieces.filter(Boolean).join(' — ');
  }, [hit, isQa]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(literal);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className="group animate-fade-up overflow-hidden rounded-2xl border border-sand-200 bg-white/95 shadow-card transition hover:border-emerald-700/30">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-sand-100 bg-sand-50/70 px-4 py-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            isQa
              ? 'border-emerald-700/20 bg-emerald-700/10 text-emerald-900'
              : 'border-amber-700/20 bg-amber-600/10 text-amber-900'
          }`}
        >
          {isQa ? (
            <QuestionIcon className="h-3.5 w-3.5" />
          ) : (
            <BookIcon className="h-3.5 w-3.5" />
          )}
          {isQa ? 'استفتاء' : 'كتاب فتوائي'}
        </span>

        {showRank && hit.rank ? (
          <span className="rounded-full bg-emerald-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-50">
            المصدر {toArabicDigits(hit.rank)}
          </span>
        ) : null}

        <span className="min-w-0 flex-1 truncate text-xs text-neutral-600" title={metaLine}>
          {metaLine}
        </span>

        <span className="font-mono text-[10px] text-neutral-400" title="معرّف الوثيقة">
          {hit.id}
        </span>
      </header>

      <div className="space-y-3 px-4 py-4">
        {isQa && hit.question ? (
          <h3 className="text-[15px] font-bold leading-8 text-emerald-950">
            <LiteralText text={hit.question} terms={terms} />
          </h3>
        ) : null}

        {!isQa && hit.chapter_title ? (
          <h3 className="text-[15px] font-bold leading-8 text-emerald-950">
            <LiteralText text={hit.chapter_title} terms={terms} />
          </h3>
        ) : null}

        {!expanded ? (
          <p className="literal-text text-neutral-700">
            <LiteralText text={hit.snippet} terms={terms} />
          </p>
        ) : (
          <div className="space-y-3">
            {isQa ? (
              <>
                {hit.question ? (
                  <section>
                    <h4 className="mb-1 text-[11px] font-bold tracking-wide text-emerald-800">
                      السؤال (حرفياً)
                    </h4>
                    <div className="literal-text rounded-xl bg-sand-50 p-3 text-neutral-800 ring-1 ring-inset ring-sand-200/70">
                      <LiteralText text={hit.question} terms={terms} />
                    </div>
                  </section>
                ) : null}
                {hit.answer ? (
                  <section>
                    <h4 className="mb-1 text-[11px] font-bold tracking-wide text-emerald-800">
                      الجواب (حرفياً)
                    </h4>
                    <div className="literal-text rounded-xl bg-white p-3 text-neutral-800 ring-1 ring-inset ring-sand-200/70">
                      <LiteralText text={hit.answer} terms={terms} />
                    </div>
                  </section>
                ) : null}
              </>
            ) : (
              <section>
                <h4 className="mb-1 text-[11px] font-bold tracking-wide text-emerald-800">
                  النص الحرفي كما نُشر
                </h4>
                <div className="literal-text rounded-xl bg-white p-3 text-neutral-800 ring-1 ring-inset ring-sand-200/70">
                  <LiteralText text={hit.raw_text ?? ''} terms={terms} />
                </div>
              </section>
            )}

            {isQa && hit.raw_text && literal && hit.raw_text.trim() !== literal.trim() ? (
              <details className="rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-inset ring-sand-200/70">
                <summary className="cursor-pointer text-xs font-bold text-emerald-800">
                  النص الخام الكامل (raw_text)
                </summary>
                <div className="literal-text mt-2 text-neutral-700">
                  <LiteralText text={hit.raw_text} terms={terms} />
                </div>
              </details>
            ) : null}
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-sand-100 bg-sand-50/50 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-sand-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:border-emerald-700/40 hover:bg-emerald-50 active:scale-[0.98]"
        >
          <ExpandIcon
            className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
          {expanded ? 'طيّ النص' : 'عرض النص الحرفي كاملاً'}
        </button>

        {hasUrl ? (
          <a
            href={hit.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="tap-target inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-900 active:scale-[0.98]"
          >
            <ExternalLinkIcon className="h-3.5 w-3.5" />
            الرابط الأصلي
            <span className="hidden font-mono text-[10px] opacity-70 sm:inline">
              {hostOf(hit.url)}
            </span>
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-sand-300 px-3 py-1.5 text-xs text-neutral-400">
            الرابط غير متوفر في البيانات
          </span>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="tap-target ms-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-500 transition hover:bg-white hover:text-emerald-800"
        >
          {copied ? (
            <>
              <CheckIcon className="h-4 w-4 text-emerald-700" /> تم النسخ
            </>
          ) : (
            <>
              <CopyIcon className="h-4 w-4" /> نسخ النص
            </>
          )}
        </button>
      </footer>
    </article>
  );
}
