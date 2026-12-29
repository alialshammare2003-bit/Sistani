import {
  getDataset,
  type DatasetBundle,
  type RagDoc,
  type SourceType,
} from '@/lib/dataset';
import {
  normalizeArabic,
  queryTokens,
  reduceArabic,
  tokenVariants,
} from '@/lib/normalize';

export type FilterType = SourceType | 'all';

interface IndexedDoc {
  doc: RagDoc;
  /** النص الأساسي القابل للعرض في مقتطف النتيجة */
  primaryText: string;
  normalizedText: string;
  length: number;
}

interface SearchIndex {
  docs: IndexedDoc[];
  postings: Map<string, Map<number, number>>;
  df: Map<string, number>;
  avgdl: number;
  builtAt: string;
}

const INDEX_VERSION = 'v3';

const K1 = 1.25;
const B = 0.78;
const PHRASE_BONUS = 8;
const COVERAGE_BONUS = 3;
const EXACT_QUESTION_BONUS = 2;

function fieldEntries(doc: RagDoc): Array<{ text: string; weight: number }> {
  if (doc.source_type === 'qa') {
    return [
      { text: doc.topic ?? '', weight: 3 },
      { text: doc.question, weight: 3.5 },
      { text: doc.answer, weight: 1 },
    ];
  }
  return [
    { text: doc.book_title, weight: 2.5 },
    { text: doc.chapter_title ?? '', weight: 3 },
    { text: doc.raw_text, weight: 1 },
  ];
}

export function primaryTextOf(doc: RagDoc): string {
  if (doc.source_type === 'qa') {
    return doc.answer?.trim() ? doc.answer : doc.raw_text || doc.question;
  }
  return doc.raw_text;
}

function buildIndex(bundle: DatasetBundle): SearchIndex {
  const postings = new Map<string, Map<number, number>>();
  const df = new Map<string, number>();
  const docs: IndexedDoc[] = [];

  let totalLength = 0;

  bundle.docs.forEach((doc, docIndex) => {
    const terms = new Map<string, number>();
    let length = 0;

    for (const field of fieldEntries(doc)) {
      if (!field.text) continue;
      const tokens = field.text.match(/[\p{L}\p{N}]+/gu);
      if (!tokens) continue;

      for (const token of tokens) {
        const normalized = normalizeArabic(token);
        if (!normalized) continue;

        length += field.weight;
        addTerm(terms, normalized, field.weight);

        // مفتاح ثانوي مضغوط لمعالجة اختلاف تكرار الحروف (التيمّم / التيممم)
        const reduced = reduceArabic(normalized);
        if (reduced !== normalized) {
          addTerm(terms, reduced, field.weight * 0.45);
        }

        // مفاتيح اشتقاقية (أداة التعريف واللواحق) لتحسين الاسترجاع
        for (const variant of tokenVariants(normalized)) {
          if (variant === normalized) continue;
          addTerm(terms, variant, field.weight * 0.7);
          const reducedVariant = reduceArabic(variant);
          if (reducedVariant !== variant) {
            addTerm(terms, reducedVariant, field.weight * 0.35);
          }
        }
      }
    }

    const normalizedText = normalizeArabic(
      [doc.source_type === 'qa' ? doc.question : doc.book_title, primaryTextOf(doc)]
        .filter(Boolean)
        .join(' '),
    );

    docs.push({
      doc,
      primaryText: primaryTextOf(doc),
      normalizedText,
      length: Math.max(length, 1),
    });

    totalLength += Math.max(length, 1);

    for (const [term, tf] of terms) {
      let posting = postings.get(term);
      if (!posting) {
        posting = new Map<number, number>();
        postings.set(term, posting);
        df.set(term, 0);
      }
      posting.set(docIndex, tf);
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  });

  return {
    docs,
    postings,
    df,
    avgdl: docs.length > 0 ? totalLength / docs.length : 1,
    builtAt: new Date().toISOString(),
  };
}

function addTerm(terms: Map<string, number>, term: string, weight: number) {
  terms.set(term, (terms.get(term) ?? 0) + weight);
}

const globalForIndex = globalThis as unknown as {
  __sistaniSearchIndex?: SearchIndex;
  __sistaniIndexDatasetStamp?: string;
};

function getIndex(): { index: SearchIndex; bundle: DatasetBundle } {
  const bundle = getDataset();
  const stamp = `${INDEX_VERSION}|${bundle.loadedAt}|${bundle.docs.length}`;

  if (
    globalForIndex.__sistaniSearchIndex &&
    globalForIndex.__sistaniIndexDatasetStamp === stamp
  ) {
    return { index: globalForIndex.__sistaniSearchIndex, bundle };
  }

  const index = buildIndex(bundle);
  globalForIndex.__sistaniSearchIndex = index;
  globalForIndex.__sistaniIndexDatasetStamp = stamp;
  return { index, bundle };
}

export interface SearchHit {
  doc: RagDoc;
  score: number;
  snippet: string;
}

export interface SearchResult {
  hits: SearchHit[];
  total: number;
  tookMs: number;
  query: string;
  type: FilterType;
}

function idf(index: SearchIndex, term: string): number {
  const n = index.docs.length;
  const df = index.df.get(term) ?? 0;
  if (df === 0) return 0;
  return Math.log(1 + (n - df + 0.5) / (df + 0.5));
}

function scoreDoc(
  index: SearchIndex,
  docIndex: number,
  termGroups: string[][],
  phrase: string,
): number {
  const entry = index.docs[docIndex];
  let score = 0;
  let matchedGroups = 0;

  for (const group of termGroups) {
    let best = 0;

    for (const term of group) {
      const posting = index.postings.get(term);
      if (!posting) continue;
      const tf = posting.get(docIndex);
      if (!tf) continue;

      const denom = tf + K1 * (1 - B + (B * entry.length) / index.avgdl);
      const contribution = idf(index, term) * ((tf * (K1 + 1)) / denom);
      if (contribution > best) best = contribution;
    }

    if (best > 0) {
      matchedGroups += 1;
      score += best;
    }
  }

  if (score === 0) return 0;

  if (termGroups.length > 0) {
    score *= 1 + COVERAGE_BONUS * (matchedGroups / termGroups.length);
  }

  if (phrase.length >= 4 && entry.normalizedText.includes(phrase)) {
    score += PHRASE_BONUS;
  }

  return score;
}

export function makeSnippet(
  text: string,
  terms: string[],
  radius = 150,
): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (terms.length === 0) {
    return clean.length > radius * 2 ? `${clean.slice(0, radius * 2).trim()}…` : clean;
  }

  const termSet = new Set(terms);
  const termSetReduced = new Set(terms.map((t) => reduceArabic(t)));
  const tokenRe = /[\p{L}\p{N}]+/gu;

  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(clean)) !== null) {
    const normalized = normalizeArabic(match[0]);
    if (!normalized) continue;
    if (
      termSet.has(normalized) ||
      termSetReduced.has(reduceArabic(normalized))
    ) {
      const start = Math.max(0, match.index - radius);
      const end = Math.min(clean.length, match.index + match[0].length + radius);
      const slice = clean.slice(start, end).trim();
      return `${start > 0 ? '…' : ''}${slice}${end < clean.length ? '…' : ''}`;
    }
  }

  return clean.length > radius * 2 ? `${clean.slice(0, radius * 2).trim()}…` : clean;
}

export function searchDocs(
  rawQuery: string,
  options: { type?: FilterType; offset?: number; limit?: number } = {},
): SearchResult {
  const startedAt = Date.now();
  const type = options.type ?? 'all';
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.min(Math.max(1, options.limit ?? 10), 50);
  const query = (rawQuery ?? '').trim();

  const { index } = getIndex();
  const pool = index.docs
    .map((entry, docIndex) => ({ entry, docIndex }))
    .filter(({ entry }) => type === 'all' || entry.doc.source_type === type);

  if (!query) {
    const total = pool.length;
    const hits = pool.slice(offset, offset + limit).map(({ entry }) => ({
      doc: entry.doc,
      score: 0,
      snippet: makeSnippet(entry.primaryText, []),
    }));
    return { hits, total, tookMs: Date.now() - startedAt, query, type };
  }

  const terms = Array.from(new Set(queryTokens(query)));
  const phrase = terms.length > 1 ? normalizeArabic(query) : '';

  if (terms.length === 0) {
    return { hits: [], total: 0, tookMs: Date.now() - startedAt, query, type };
  }

  // كل كلمة في الاستعلام تُوسَّع إلى مشتقاتها (تعريف/لواحق) للمطابقة فقط
  const termGroups = terms.map((term) => {
    const variants = tokenVariants(term);
    const expanded = new Set<string>();
    for (const variant of [...variants, ...variants.map(reduceArabic)]) {
      expanded.add(variant);
    }
    return Array.from(expanded);
  });

  const scored: Array<{ docIndex: number; score: number }> = [];
  for (const { docIndex } of pool) {
    const score = scoreDoc(index, docIndex, termGroups, phrase);
    if (score > 0) scored.push({ docIndex, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const total = scored.length;
  const hits = scored.slice(offset, offset + limit).map(({ docIndex, score }) => ({
    doc: index.docs[docIndex].doc,
    score: Number(score.toFixed(3)),
    snippet: makeSnippet(index.docs[docIndex].primaryText, terms),
  }));

  return { hits, total, tookMs: Date.now() - startedAt, query, type };
}

/** استرجاع أفضل K نصوص لميزة RAG */
export function retrieveForRag(
  question: string,
  topK = 5,
  type: FilterType = 'all',
): { hits: SearchHit[]; tookMs: number; terms: string[] } {
  const startedAt = Date.now();
  const result = searchDocs(question, { type, offset: 0, limit: topK });
  return {
    hits: result.hits,
    tookMs: Date.now() - startedAt,
    terms: Array.from(new Set(queryTokens(question))),
  };
}

export function getStats() {
  const { bundle } = getIndex();
  return {
    counts: bundle.counts,
    datasetFound: bundle.datasetFound,
    usingSample: bundle.usingSample,
    datasetPath: bundle.datasetPath,
    loadError: bundle.loadError,
    loadedAt: bundle.loadedAt,
  };
}

export function getBundleSnapshot(): DatasetBundle {
  return getDataset();
}

export type { RagDoc };
