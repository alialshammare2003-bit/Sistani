import { NextResponse } from 'next/server';
import { searchDocs, getStats, type FilterType } from '@/lib/search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function parseType(value: string | null): FilterType {
  return value === 'qa' || value === 'fatwa_book' ? value : 'all';
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get('q') ?? '';
  const type = parseType(url.searchParams.get('type'));
  const offset = Number(url.searchParams.get('offset') ?? '0') || 0;
  const limit = Number(url.searchParams.get('limit') ?? '10') || 10;

  try {
    const result = searchDocs(q, { type, offset, limit });
    const stats = getStats();

    return NextResponse.json(
      {
        ok: true,
        query: result.query,
        type: result.type,
        total: result.total,
        offset,
        limit,
        tookMs: result.tookMs,
        counts: stats.counts,
        dataset: {
          found: stats.datasetFound,
          usingSample: stats.usingSample,
          loadError: stats.loadError,
        },
        hits: result.hits.map((hit) => ({
          ...hit.doc,
          snippet: hit.snippet,
          score: hit.score,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `تعذّر تنفيذ البحث: ${error.message}`
            : 'تعذّر تنفيذ البحث.',
      },
      { status: 500 },
    );
  }
}
