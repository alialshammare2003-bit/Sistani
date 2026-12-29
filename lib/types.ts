export type SourceType = 'qa' | 'fatwa_book';
export type FilterType = SourceType | 'all';

export interface ApiHit {
  id: string;
  source_type: SourceType;
  topic?: string;
  question?: string;
  answer?: string;
  raw_text?: string;
  book_id?: string;
  book_title?: string;
  chapter_title?: string;
  url: string;
  snippet: string;
  score: number;
  rank?: number;
}

export interface Counts {
  all: number;
  qa: number;
  fatwa_book: number;
}

export interface SearchResponse {
  ok: boolean;
  query: string;
  type: FilterType;
  total: number;
  offset: number;
  limit: number;
  tookMs: number;
  counts: Counts;
  dataset: { found: boolean; usingSample: boolean; loadError: string | null };
  hits: ApiHit[];
  error?: string;
}

export interface RagResponse {
  ok: boolean;
  grounded?: boolean;
  configured?: boolean;
  answer?: string;
  model?: string | null;
  reason?: string;
  error?: string;
  hint?: string;
  terms?: string[];
  retrievalMs?: number;
  totalMs?: number;
  sources: ApiHit[];
  disclaimer: string;
}

export const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]);
}

export function formatNumber(value: number): string {
  return toArabicDigits(new Intl.NumberFormat('en-US').format(value));
}
