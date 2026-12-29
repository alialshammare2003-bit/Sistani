import fs from 'node:fs';
import path from 'node:path';

export type SourceType = 'qa' | 'fatwa_book';

export interface QaDoc {
  id: string;
  source_type: 'qa';
  topic?: string;
  question: string;
  answer: string;
  raw_text?: string;
  url: string;
}

export interface FatwaBookDoc {
  id: string;
  source_type: 'fatwa_book';
  book_id?: string;
  book_title: string;
  chapter_title?: string;
  raw_text: string;
  url: string;
}

export type RagDoc = QaDoc | FatwaBookDoc;

const DATA_DIR = 'data';
const DATASET_FILENAME = 'sistani_rag_dataset.json';
const SAMPLE_DATASET_FILENAME = 'sistani_rag_dataset.sample.json';

export const DATASET_RELATIVE_PATH = `${DATA_DIR}/${DATASET_FILENAME}`;
export const SAMPLE_DATASET_RELATIVE_PATH = `${DATA_DIR}/${SAMPLE_DATASET_FILENAME}`;

export interface DatasetBundle {
  docs: RagDoc[];
  datasetPath: string;
  datasetFound: boolean;
  usingSample: boolean;
  counts: { all: number; qa: number; fatwa_book: number };
  loadError: string | null;
  loadedAt: string;
}

function readJsonFile(absPath: string): unknown {
  const raw = fs.readFileSync(/*turbopackIgnore: true*/ absPath, 'utf8');
  return JSON.parse(raw);
}

/** يقبل المصفوفة المباشرة أو غلافاً مثل { items: [...] } أو { data: [...] } */
function extractArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of ['items', 'data', 'records', 'results', 'docs']) {
      if (Array.isArray(obj[key])) return obj[key] as unknown[];
    }
  }
  return [];
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return fallback;
}

function coerceDoc(input: unknown, index: number): RagDoc | null {
  if (!input || typeof input !== 'object') return null;
  const row = input as Record<string, unknown>;

  const id = asString(row.id, `doc-${index}`);
  const explicitType = asString(row.source_type).trim();
  const isBook =
    explicitType === 'fatwa_book' ||
    (!explicitType && (row.book_title || row.chapter_title));

  if (isBook) {
    const rawText = asString(row.raw_text) || asString(row.answer);
    if (!rawText.trim()) return null;
    return {
      id,
      source_type: 'fatwa_book',
      book_id: asString(row.book_id) || undefined,
      book_title: asString(row.book_title, 'كتاب فتوائي'),
      chapter_title: asString(row.chapter_title) || undefined,
      raw_text: rawText,
      url: asString(row.url),
    };
  }

  const question = asString(row.question);
  const answer = asString(row.answer);
  const rawText = asString(row.raw_text);
  if (!question.trim() && !answer.trim() && !rawText.trim()) return null;

  return {
    id,
    source_type: 'qa',
    topic: asString(row.topic) || undefined,
    question,
    answer,
    raw_text: rawText || [question, answer].filter(Boolean).join('\n\n'),
    url: asString(row.url),
  };
}

/** مسار ثابت داخل مجلد data (لا يُستخدم أي مسار ديناميكي هنا) */
function resolveDataPath(filename: string): string {
  return path.join(process.cwd(), DATA_DIR, filename);
}

export function countByType(docs: RagDoc[]) {
  let qa = 0;
  let fatwa_book = 0;
  for (const doc of docs) {
    if (doc.source_type === 'qa') qa += 1;
    else fatwa_book += 1;
  }
  return { all: docs.length, qa, fatwa_book };
}

export function loadDataset(): DatasetBundle {
  const datasetPath = resolveDataPath(DATASET_FILENAME);
  const samplePath = resolveDataPath(SAMPLE_DATASET_FILENAME);

  let spot = datasetPath;
  let datasetFound = fs.existsSync(datasetPath);
  let usingSample = false;
  let loadError: string | null = null;

  if (!datasetFound) {
    usingSample = fs.existsSync(samplePath);
    spot = samplePath;
  }

  let docs: RagDoc[] = [];

  if (fs.existsSync(spot)) {
    try {
      const rows = extractArray(readJsonFile(spot));
      docs = rows
        .map((row, index) => coerceDoc(row, index))
        .filter((doc): doc is RagDoc => doc !== null);
    } catch (error) {
      loadError =
        error instanceof Error
          ? `تعذّر قراءة ملف البيانات: ${error.message}`
          : 'تعذّر قراءة ملف البيانات.';
    }
  } else {
    loadError =
      'لم يُعثر على ملف البيانات data/sistani_rag_dataset.json ولا على الملف التجريبي.';
  }

  return {
    docs,
    datasetPath,
    datasetFound,
    usingSample,
    counts: countByType(docs),
    loadError,
    loadedAt: new Date().toISOString(),
  };
}

/**
 * التخزين المؤقت على مستوى العملية: يُقرأ الملف مرة واحدة ويُعاد استخدامه
 * بين الطلبات (وبين إعادات التحميل السريع في التطوير).
 */
const globalForDataset = globalThis as unknown as {
  __sistaniDataset?: DatasetBundle;
  __sistaniDatasetMtime?: number;
  __sistaniIndex?: unknown;
};

function datasetMtime(): number {
  const targets = [
    resolveDataPath(DATASET_FILENAME),
    resolveDataPath(SAMPLE_DATASET_FILENAME),
  ];
  let latest = 0;
  for (const target of targets) {
    try {
      latest = Math.max(latest, fs.statSync(/*turbopackIgnore: true*/ target).mtimeMs);
    } catch {
      /* الملف غير موجود */
    }
  }
  return latest;
}

/** يعيد بيانات المجموعة مع إعادة القراءة تلقائياً إذا تغيّر ملف JSON */
export function getDataset(): DatasetBundle {
  const mtime = datasetMtime();
  const cached = globalForDataset.__sistaniDataset;

  if (cached && globalForDataset.__sistaniDatasetMtime === mtime) {
    return cached;
  }

  const bundle = loadDataset();
  globalForDataset.__sistaniDataset = bundle;
  globalForDataset.__sistaniDatasetMtime = mtime;
  globalForDataset.__sistaniIndex = undefined;
  return bundle;
}

export function resetDatasetCache(): void {
  globalForDataset.__sistaniDataset = undefined;
  globalForDataset.__sistaniDatasetMtime = undefined;
  globalForDataset.__sistaniIndex = undefined;
}
