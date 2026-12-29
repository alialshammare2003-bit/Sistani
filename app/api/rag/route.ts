import { NextResponse } from 'next/server';
import { retrieveForRag, type FilterType } from '@/lib/search';
import { askGemini, RAG_DISCLAIMER } from '@/lib/gemini';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 90;

const MAX_QUESTION_LENGTH = 1200;
const TOP_K = 5;

function parseType(value: unknown): FilterType {
  return value === 'qa' || value === 'fatwa_book' ? value : 'all';
}

export async function POST(request: Request) {
  let payload: { question?: unknown; type?: unknown };

  try {
    payload = (await request.json()) as { question?: unknown; type?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: 'صيغة الطلب غير صالحة: يجب إرسال JSON يحتوي الحقل question.' },
      { status: 400 },
    );
  }

  const question =
    typeof payload.question === 'string' ? payload.question.trim() : '';

  if (!question) {
    return NextResponse.json(
      { ok: false, error: 'الرجاء كتابة سؤال أولاً.' },
      { status: 400 },
    );
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        error: `السؤال طويل جداً (الحد ${MAX_QUESTION_LENGTH} حرفاً). اختصره ثم أعد المحاولة.`,
      },
      { status: 413 },
    );
  }

  const type = parseType(payload.type);
  const retrievalStartedAt = Date.now();
  const { hits, terms } = retrieveForRag(question, TOP_K, type);
  const retrievalMs = Date.now() - retrievalStartedAt;

  const sources = hits.map((hit, index) => ({
    ...hit.doc,
    snippet: hit.snippet,
    score: hit.score,
    rank: index + 1,
  }));

  // لا نُرسل إلى Gemini دون نصوص مطابقة: الاعتذار الواضح هو السلوك المطلوب.
  if (sources.length === 0) {
    return NextResponse.json({
      ok: true,
      grounded: false,
      answer:
        'لم أجد نصاً مطابقاً في النصوص المسترجعة من قاعدة البيانات (استفتاءات وكتب فتوائية). لا يمكنني الإجابة دون نص مستند إليه. جرّب إعادة صياغة السؤال بكلمات أخرى، أو تصفّح الموقع الرسمي مباشرة.',
      model: null,
      reason: 'no_retrieval',
      terms,
      retrievalMs,
      totalMs: Date.now() - retrievalStartedAt,
      sources: [],
      disclaimer: RAG_DISCLAIMER,
    });
  }

  const gemini = await askGemini(question, hits);

  if (!gemini.ok) {
    const notConfigured = gemini.status === 503;
    return NextResponse.json(
      {
        ok: false,
        grounded: false,
        configured: !notConfigured,
        error: gemini.error,
        model: gemini.model,
        terms,
        retrievalMs,
        totalMs: Date.now() - retrievalStartedAt,
        sources,
        disclaimer: RAG_DISCLAIMER,
        hint: notConfigured
          ? 'يمكنك حتى ذلك الحين تصفّح النصوص الحرفية المسترجعة أدناه، ومراجعة صفحة /setup.'
          : 'يمكنك الاستفادة من النصوص الحرفية المسترجعة أدناه.',
      },
      { status: notConfigured ? 503 : 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    grounded: true,
    answer: gemini.answer,
    model: gemini.model,
    terms,
    retrievalMs,
    totalMs: Date.now() - retrievalStartedAt,
    sources,
    disclaimer: RAG_DISCLAIMER,
  });
}
