import { NextResponse } from 'next/server';
import { DATASET_RELATIVE_PATH, SAMPLE_DATASET_RELATIVE_PATH } from '@/lib/dataset';
import { getStats } from '@/lib/search';
import { DEFAULT_GEMINI_MODEL } from '@/lib/gemini';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const stats = getStats();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  return NextResponse.json(
    {
      ok: true,
      dataset: {
        expectedPath: DATASET_RELATIVE_PATH,
        samplePath: SAMPLE_DATASET_RELATIVE_PATH,
        resolvedPath: stats.datasetPath,
        found: stats.datasetFound,
        usingSample: stats.usingSample,
        loadError: stats.loadError,
        loadedAt: stats.loadedAt,
        counts: stats.counts,
      },
      gemini: {
        keyConfigured: Boolean(apiKey),
        keyPreview: apiKey ? `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}` : null,
        model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
      },
      runtime: {
        node: process.version,
        cwd: process.cwd(),
        envFiles: '.env.local',
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
