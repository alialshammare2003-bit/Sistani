'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { ApiHit, Counts, FilterType, RagResponse, SearchResponse } from '@/lib/types';
import { formatNumber, toArabicDigits } from '@/lib/types';
import { queryTokens } from '@/lib/normalize';
import { ResultCard } from '@/components/ResultCard';
import { RagAnswer } from '@/components/RagAnswer';
import {
  AlertIcon,
  BookIcon,
  QuestionIcon,
  SearchIcon,
  SparklesIcon,
  SpinnerIcon,
} from '@/components/Icons';

const PAGE_SIZE = 10;

const SUGGESTIONS = [
  'التيمّم',
  'الوضوء',
  'صلاة الجمعة',
  'الصلاة في السفر',
  'الخمس',
  'زكاة الفطرة',
  'الغسل',
  'الصيام',
];

const TABS: Array<{ key: FilterType; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'qa', label: 'الاستفتاءات' },
  { key: 'fatwa_book', label: 'الكتب الفتوائية' },
];

type Mode = 'search' | 'rag';

interface SearchAppProps {
  initialCounts: Counts;
  initialDataset: { found: boolean; usingSample: boolean; loadError: string | null };
}

export function SearchApp({ initialCounts, initialDataset }: SearchAppProps) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [mode, setMode] = useState<Mode>('search');
  const [type, setType] = useState<FilterType>('all');

  const [hits, setHits] = useState<ApiHit[]>([]);
  const [terms, setTerms] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [tookMs, setTookMs] = useState(0);
  const [counts, setCounts] = useState<Counts>(initialCounts);
  const [dataset, setDataset] = useState(initialDataset);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [ragLoading, setRagLoading] = useState(false);
  const [ragData, setRagData] = useState<RagResponse | null>(null);
  const [ragError, setRagError] = useState<string | null>(null);
  const [ragQuestion, setRagQuestion] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ragRef = useRef<HTMLDivElement>(null);

  /* ---------------- البحث الفوري (مع تأخير بسيط) ---------------- */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const runSearch = useCallback(
    async (q: string, currentType: FilterType, offset: number) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (offset === 0) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const params = new URLSearchParams({
          q,
          type: currentType,
          offset: String(offset),
          limit: String(PAGE_SIZE),
        });
        const response = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const payload = (await response.json()) as SearchResponse;

        if (!response.ok || !payload.ok) {
          throw new Error(payload.error ?? 'تعذّر تنفيذ البحث.');
        }

        setHits((previous) =>
          offset === 0 ? payload.hits : [...previous, ...payload.hits],
        );
        setTotal(payload.total);
        setTookMs(payload.tookMs);
        setCounts(payload.counts);
        setDataset(payload.dataset);
        setTerms(queryTokens(q));
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : 'خطأ غير متوقع.');
        if (offset === 0) {
          setHits([]);
          setTotal(0);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void runSearch(debouncedQuery, type, 0);
    return () => abortRef.current?.abort();
  }, [debouncedQuery, type, runSearch]);

  /* ---------------- ميزة RAG ---------------- */
  const ask = useCallback(async () => {
    const question = query.trim();
    if (question.length < 3) {
      setRagError('اكتب سؤالاً أوضح (٣ أحرف على الأقل) قبل طلب الإجابة.');
      return;
    }

    setRagLoading(true);
    setRagError(null);
    setRagData(null);
    setRagQuestion(question);

    try {
      const response = await fetch('/api/rag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, type }),
      });
      const payload = (await response.json()) as RagResponse;
      setRagData(payload);
      setTerms(payload.terms?.length ? payload.terms : queryTokens(question));

      if (!payload.ok) {
        setRagError(payload.error ?? 'تعذّر الحصول على إجابة من المساعد الذكي.');
      }
    } catch (caught) {
      setRagError(
        caught instanceof Error
          ? `تعذّر الاتصال بالخادم: ${caught.message}`
          : 'تعذّر الاتصال بالخادم.',
      );
    } finally {
      setRagLoading(false);
    }
  }, [query, type]);

  useEffect(() => {
    if (ragData || ragLoading) {
      ragRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [ragData, ragLoading]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === '/' && document.activeElement !== inputRef.current) {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape' && document.activeElement === inputRef.current) {
        setQuery('');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const remaining = Math.max(0, total - hits.length);
  const activeTabIndex = useMemo(
    () => TABS.findIndex((tab) => tab.key === type),
    [type],
  );

  return (
    <div className="bg-ornament min-h-dvh">
      <div className="mx-auto w-full max-w-4xl px-3 pb-16 pt-5 sm:px-5 sm:pt-7">
        {/* ------------------ العنوان ------------------ */}
        <section className="mb-4 text-center sm:mb-6">
          <h1 className="text-balance text-[20px] font-extrabold leading-9 text-emerald-950 sm:text-[26px] sm:leading-relaxed">
            ابحث في فتاوى واستفتاءات المرجع الديني الأعلى
            <span className="mx-1 text-emerald-800">السيد علي السيستاني</span>
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-[12.5px] leading-7 text-neutral-600 sm:text-[13.5px]">
            بحث عربي فوري مع تطبيع ذكي للحروف والتشكيل، وعرض النصوص{' '}
            <strong className="font-bold text-emerald-900">حرفياً كما نُشرت</strong> مع روابطها
            الأصلية من sistani.org، وإمكانية توليد إجابة مساعدة (RAG) مستندة إلى النصوص
            المسترجعة فقط.
          </p>
        </section>

        {/* ------------------ شريط البحث ------------------ */}
        <section className="sticky top-[57px] z-20 -mx-1 rounded-2xl border border-sand-200 bg-white/92 p-2.5 shadow-card backdrop-blur-md sm:p-3">
          <div className="mb-2 flex items-center gap-1 rounded-xl bg-sand-100 p-1">
            <button
              type="button"
              onClick={() => setMode('search')}
              aria-pressed={mode === 'search'}
              className={`tap-target flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-[12.5px] font-bold transition ${
                mode === 'search'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'text-neutral-500 hover:text-emerald-800'
              }`}
            >
              <SearchIcon className="mb-0.5 me-1.5 inline h-4 w-4" />
              بحث فوري
            </button>
            <button
              type="button"
              onClick={() => setMode('rag')}
              aria-pressed={mode === 'rag'}
              className={`tap-target flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-[12.5px] font-bold transition ${
                mode === 'rag'
                  ? 'bg-emerald-800 text-white shadow-sm'
                  : 'text-neutral-500 hover:text-emerald-800'
              }`}
            >
              <SparklesIcon className="mb-0.5 me-1.5 inline h-4 w-4" />
              المساعد الذكي
            </button>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (mode === 'rag') void ask();
            }}
            className="flex items-stretch gap-2"
          >
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-800/50" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  mode === 'rag'
                    ? 'اكتب سؤالك الفقهي… مثال: ما حكم التيمّم عند فقدان الماء؟'
                    : 'ابحث بكلمة أو عبارة… مثال: التيمّم، صلاة المسافر'
                }
                enterKeyHint={mode === 'rag' ? 'send' : 'search'}
                aria-label="حقل البحث"
                dir="rtl"
                className="h-12 w-full rounded-xl border border-sand-200 bg-white ps-11 pe-11 text-[14px] text-neutral-800 outline-none transition placeholder:text-neutral-400 focus:border-emerald-700/50 focus:ring-4 focus:ring-emerald-700/10 [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="مسح البحث"
                  className="absolute end-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-xs font-bold text-neutral-400 transition hover:bg-sand-100 hover:text-neutral-700"
                >
                  ✕
                </button>
              ) : null}
            </div>

            {mode === 'rag' ? (
              <button
                type="submit"
                disabled={ragLoading}
                className="tap-target inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-[13px] font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {ragLoading ? (
                  <SpinnerIcon className="h-4 w-4 animate-spin" />
                ) : (
                  <SparklesIcon className="h-4 w-4" />
                )}
                اسأل
              </button>
            ) : null}
          </form>

          {/* التبويبات */}
          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {TABS.map((tab) => {
              const active = type === tab.key;
              const count = counts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setType(tab.key)}
                  aria-pressed={active}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition ${
                    active
                      ? 'border-emerald-800 bg-emerald-800 text-white shadow-sm'
                      : 'border-sand-200 bg-white text-neutral-600 hover:border-emerald-700/40 hover:text-emerald-900'
                  }`}
                >
                  {tab.key === 'qa' ? (
                    <QuestionIcon className="mb-0.5 me-1 inline h-3.5 w-3.5" />
                  ) : null}
                  {tab.key === 'fatwa_book' ? (
                    <BookIcon className="mb-0.5 me-1 inline h-3.5 w-3.5" />
                  ) : null}
                  {tab.label}
                  <span
                    className={`ms-1.5 rounded px-1 py-0.5 font-mono text-[10.5px] ${
                      active ? 'bg-white/20' : 'bg-sand-100 text-neutral-500'
                    }`}
                  >
                    {formatNumber(count)}
                  </span>
                </button>
              );
            })}
            <span className="ms-auto hidden shrink-0 self-center text-[10.5px] text-neutral-400 sm:block">
              {activeTabIndex >= 0 ? 'التصفية تسري على البحث والمساعد معاً' : ''}
            </span>
          </div>
        </section>

        {/* ------------------ تنبيه البيانات التجريبية ------------------ */}
        {!dataset.found || dataset.usingSample ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-[12px] leading-6 text-amber-900">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong className="font-bold">تنبيه:</strong>{' '}
              {dataset.loadError
                ? dataset.loadError
                : 'لم يُعثر على ملف البيانات الحقيقي، وتُعرض حالياً بيانات تجريبية للعرض فقط (نصوص توضيحية وليست فتاوى).'}{' '}
              ضع ملف البيانات في{' '}
              <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px]">
                data/sistani_rag_dataset.json
              </code>{' '}
              — راجع{' '}
              <Link href="/setup" className="font-bold underline underline-offset-2">
                صفحة الإعداد
              </Link>
              .
            </p>
          </div>
        ) : null}

        {/* ------------------ المحتوى ------------------ */}
        <div ref={ragRef} className="mt-4 scroll-mt-[17rem] sm:mt-5">
          {mode === 'rag' ? (
            <div className="space-y-4">
              {!ragData && !ragLoading && !ragError ? (
                <div className="rounded-2xl border border-sand-200 bg-white/90 px-4 py-6 text-center shadow-card">
                  <SparklesIcon className="mx-auto h-8 w-8 text-emerald-700/70" />
                  <h2 className="mt-2 text-sm font-bold text-emerald-950">
                    اسأل، وسنسترجع النصوص المطابقة ثم نصوغ إجابة مستندة إليها
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-xl text-[12.5px] leading-7 text-neutral-600">
                    يجري البحث عن أفضل ٥ نصوص مطابقة (BM25 مع تطبيع عربي)، ثم تُرسل إلى نموذج
                    Gemini مع تعليمة صارمة تمنع الإجابة من خارج النصوص، وتُلزم بالاقتباس الحرفي
                    وإرفاق روابط المصادر، والاعتذار عند عدم وجود نص مطابق.
                  </p>
                  <p className="mx-auto mt-2 max-w-xl rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] leading-6 text-amber-900">
                    هذه الأداة للمساعدة في البحث فقط وليست جهة إفتاء، والمرجع الرسمي هو
                    sistani.org.
                  </p>
                </div>
              ) : null}

              {ragLoading ? (
                <div className="space-y-2 rounded-2xl border border-emerald-800/15 bg-white px-4 py-5 shadow-card">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                    <SpinnerIcon className="h-4 w-4 animate-spin" />
                    جارٍ استرجاع النصوص ثم صياغة الإجابة…
                  </div>
                  <p className="text-[12px] leading-6 text-neutral-500">
                    السؤال: <span className="font-semibold text-neutral-700">{ragQuestion}</span>
                  </p>
                  <div className="mt-2 space-y-2">
                    <div className="h-3 w-11/12 animate-pulse rounded bg-sand-100" />
                    <div className="h-3 w-9/12 animate-pulse rounded bg-sand-100" />
                    <div className="h-3 w-10/12 animate-pulse rounded bg-sand-100" />
                  </div>
                </div>
              ) : null}

              {ragError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-[12.5px] leading-7 text-red-900">
                  <div className="flex items-start gap-2">
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-bold">تعذّر توليد الإجابة</p>
                      <p className="mt-0.5 break-words">{ragError}</p>
                      {ragData?.hint ? (
                        <p className="mt-1 text-red-800/90">{ragData.hint}</p>
                      ) : null}
                      {ragData?.configured === false ? (
                        <Link
                          href="/setup"
                          className="mt-1 inline-block font-bold underline underline-offset-2"
                        >
                          طريقة تهيئة GEMINI_API_KEY
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {ragData && ragData.ok ? (
                <RagAnswer data={ragData} terms={terms} />
              ) : null}

              {ragData && !ragData.ok && ragData.sources.length > 0 ? (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                    <BookIcon className="h-4 w-4" />
                    النصوص الحرفية المسترجعة ({formatNumber(ragData.sources.length)}) — يمكنك
                    مراجعتها مباشرة
                  </h3>
                  {ragData.sources.map((hit) => (
                    <ResultCard
                      key={`${hit.id}-${hit.rank ?? hit.score}`}
                      hit={hit}
                      terms={terms}
                      showRank
                    />
                  ))}
                </section>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11.5px] text-neutral-500">
                {loading ? (
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <SpinnerIcon className="h-3.5 w-3.5 animate-spin" /> جارٍ البحث…
                  </span>
                ) : error ? (
                  <span className="font-semibold text-red-700">{error}</span>
                ) : (
                  <>
                    <span>
                      <strong className="font-bold text-emerald-900">
                        {formatNumber(total)}
                      </strong>{' '}
                      نتيجة
                      {debouncedQuery ? (
                        <>
                          {' '}
                          عن «<span className="font-semibold">{debouncedQuery}</span>»
                        </>
                      ) : (
                        ' (تصفح كامل الأرشيف)'
                      )}
                    </span>
                    <span className="text-neutral-300">|</span>
                    <span>زمن البحث {toArabicDigits(tookMs)} م.ث</span>
                    <span className="text-neutral-300">|</span>
                    <span>النصوص معروضة حرفياً دون تلخيص أو تعديل</span>
                  </>
                )}
              </div>

              {!debouncedQuery && !loading ? (
                <div className="rounded-2xl border border-sand-200 bg-white/80 px-4 py-3.5 shadow-card">
                  <p className="mb-2 text-[12px] font-bold text-emerald-950">
                    مواضيع شائعة للتجربة:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          setQuery(suggestion);
                          inputRef.current?.focus();
                        }}
                        className="rounded-full border border-sand-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-emerald-900 transition hover:border-emerald-700/40 hover:bg-emerald-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {loading && hits.length === 0 ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((index) => (
                    <div
                      key={index}
                      className="rounded-2xl border border-sand-200 bg-white/70 p-4 shadow-card"
                    >
                      <div className="h-3 w-24 animate-pulse rounded bg-sand-100" />
                      <div className="mt-3 h-4 w-10/12 animate-pulse rounded bg-sand-100" />
                      <div className="mt-2 h-3 w-full animate-pulse rounded bg-sand-100" />
                      <div className="mt-2 h-3 w-8/12 animate-pulse rounded bg-sand-100" />
                    </div>
                  ))}
                </div>
              ) : null}

              {!loading && !error && hits.length === 0 ? (
                <div className="rounded-2xl border border-sand-200 bg-white px-5 py-10 text-center shadow-card">
                  <SearchIcon className="mx-auto h-9 w-9 text-neutral-300" />
                  <h2 className="mt-3 text-sm font-bold text-emerald-950">
                    لا توجد نتائج مطابقة
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-7 text-neutral-600">
                    جرّب كلمة واحدة فقط، أو صيغة أخرى للكلمة (مثل «التيمم» بدلاً من «التيمّم»)،
                    أو أعد التصفية إلى «الكل». التطبيع يتعامل تلقائياً مع التشكيل وشدّة الحروف.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {SUGGESTIONS.slice(0, 5).map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setQuery(suggestion)}
                        className="rounded-full border border-sand-200 bg-sand-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-900 hover:bg-emerald-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {hits.map((hit) => (
                <ResultCard key={`${hit.id}-${hit.score}`} hit={hit} terms={terms} />
              ))}

              {remaining > 0 ? (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => void runSearch(debouncedQuery, type, hits.length)}
                    disabled={loadingMore}
                    className="tap-target w-full rounded-xl border border-emerald-800/25 bg-white py-3 text-[13px] font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50 disabled:opacity-60"
                  >
                    {loadingMore ? (
                      <SpinnerIcon className="mx-auto h-4 w-4 animate-spin" />
                    ) : (
                      <>تحميل المزيد ({formatNumber(remaining)} متبقية)</>
                    )}
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* ------------------ تذييل ------------------ */}
        <footer className="mt-10 border-t border-sand-200 pt-5 text-center text-[11.5px] leading-7 text-neutral-500">
          <p>
            النصوص المعروضة مقتبسة حرفياً من قاعدة بيانات محلية تحتوي{' '}
            <strong className="font-bold text-emerald-900">{formatNumber(counts.all)}</strong>{' '}
            سجلاً ({formatNumber(counts.qa)} استفتاءً، {formatNumber(counts.fatwa_book)} نصاً من
            الكتب الفتوائية).
          </p>
          <p className="mt-1">
            هذا التطبيق أداة بحث ومساعدة، وليس جهة إفتاء. المصدر الرسمي للفتاوى هو{' '}
            <a
              href="https://www.sistani.org/arabic/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-bold text-emerald-800 underline underline-offset-2"
            >
              موقع مكتب السيد علي السيستاني
            </a>
            .
          </p>
          <p className="mt-1 text-neutral-400">
            اختصارات: <kbd className="rounded bg-white px-1 font-mono">/</kbd> للتركيز على البحث،{' '}
            <kbd className="rounded bg-white px-1 font-mono">Esc</kbd> للمسح.
          </p>
        </footer>
      </div>
    </div>
  );
}
