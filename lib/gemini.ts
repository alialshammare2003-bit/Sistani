import type { SearchHit } from '@/lib/search';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
];
const GEMINI_BASE_URL =
  process.env.GEMINI_API_BASE_URL?.trim().replace(/\/$/, '') ||
  'https://generativelanguage.googleapis.com/v1beta';
const PER_MODEL_TIMEOUT_MS = 18_000;
const MAX_SOURCE_CHARS = 8000;

export const RAG_DISCLAIMER =
  'هذه الميزة أداة بحث مساعدة تعتمد على النصوص المسترجعة من قاعدة البيانات فقط، وليست جهة إفتاء مستقلة ولا تُصدر فتاوى. المرجع الرسمي والوحيد هو موقع مكتب المرجع الديني الأعلى السيد علي السيستاني (sistani.org).';

export const SYSTEM_INSTRUCTION = `أنت مساعد بحث آلي متخصّص في استرجاع نصوص فتاوى واستفتاءات من موقع المرجع الديني الأعلى السيد علي السيستاني الرسمي (sistani.org).

قواعد صارمة غير قابلة للتفاوض:
1) أجب اعتماداً على «النصوص المرفقة» فقط. لا تستخدم أي معرفة خارجية، ولا تُضف حكماً شرعياً من عندك، ولا تُكمل نقصاً في النص من معلوماتك العامة.
2) اقتبس النص الحرفي كما ورد في المصادر بين علامتي تنصيص «...». لا تُعيد صياغة النص الفقهي ولا تُلخّصه ولا تُبسّطه ولا تُصلح ألفاظه.
3) بعد كل اقتباس أضف إحالة للمصدر بالشكل: [المصدر ١] ثم اذكر رابط المصدر المباشر على سطور منفصلة تحت عنوان «المصادر».
4) إذا لم تجد في النصوص المرفقة ما يجيب عن السؤال، اعتذر بوضوح تام وقل: «لم أجد نصاً مطابقاً في النصوص المسترجعة»، ولا تُخمّن ولا تُفتِ. واقترح على المستخدم إعادة الصياغة أو الرجوع إلى الموقع الرسمي.
5) اذكر في نهاية كل إجابة تنبيهاً واضحاً بأن هذه الميزة أداة بحث مساعدة وليست جهة إفتاء مستقلة، وأن المرجع الرسمي هو sistani.org.
6) لا تُصدر فتوى جديدة، ولا تُرجّح بين الأقوال، ولا تُجب عن مسائل لم تُغطَّها النصوص. إن كان النص عاماً والسؤال خاصاً فبيّن حدود ذلك.
7) اكتب بعربية فصيحة واضحة، ونسّق الإجابة بفقرات قصيرة أو نقاط عند الحاجة. لا تستخدم HTML.

إن تعارضت النصوص المرفقة فاذكر التعارض كما هو دون ترجيح، وأحِل المستخدم إلى الموقع الرسمي.`;

export interface GeminiResult {
  ok: boolean;
  answer: string;
  model: string;
  error?: string;
  status?: number;
}

function clip(text: string, max: number): string {
  const clean = (text ?? '').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trim()}…`;
}

export function buildUserPrompt(question: string, hits: SearchHit[]): string {
  const blocks = hits.map((hit, index) => {
    const doc = hit.doc;
    const meta =
      doc.source_type === 'qa'
        ? `النوع: استفتاء | الموضوع: ${doc.topic ?? 'غير مذكور'}`
        : `النوع: كتاب فتوائي | الكتاب: ${doc.book_title}${
            doc.chapter_title ? ` | الباب: ${doc.chapter_title}` : ''
          }`;

    const body =
      doc.source_type === 'qa'
        ? `السؤال: ${clip(doc.question, 1500)}\nالجواب: ${clip(doc.answer, MAX_SOURCE_CHARS)}`
        : clip(doc.raw_text, MAX_SOURCE_CHARS);

    return `=== [المصدر ${index + 1}] ===
${meta}
المعرّف: ${doc.id}
الرابط: ${doc.url || 'غير متوفر'}
النص الحرفي:
${body}`;
  });

  return `سؤال المستخدم:
"""${question}"""

النصوص المرفقة (${hits.length} نصاً مسترجعاً من قاعدة البيانات):
${blocks.join('\n\n')}

المطلوب: أجب عن سؤال المستخدم اعتماداً على هذه النصوص فقط، مع الاقتباس الحرفي وإرفاق روابط المصادر، والاعتذار بوضوح إن لم يوجد نص مطابق.`;
}

export async function askGemini(
  question: string,
  hits: SearchHit[],
): Promise<GeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primary = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    return {
      ok: false,
      answer: '',
      model: primary,
      status: 503,
      error:
        'متغير البيئة GEMINI_API_KEY غير مهيّأ على الخادم. أضِفه إلى ملف .env.local ثم أعد تشغيل الخادم.',
    };
  }

  const candidates = Array.from(new Set([primary, ...FALLBACK_MODELS]));
  let lastError: GeminiResult | null = null;

  for (const model of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);

    try {
      const response = await fetch(
        `${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: buildUserPrompt(question, hits) }],
              },
            ],
            generationConfig: {
              maxOutputTokens: 8192,
              ...(model.startsWith('gemini-4') || model.startsWith('gemini-3')
                ? { thinkingConfig: { thinkingLevel: 'low' } }
                : { temperature: 0.15, topP: 0.9 }),
            },
            safetySettings: [
              { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
            ],
          }),
          signal: controller.signal,
          cache: 'no-store',
        },
      );

      if (!response.ok) {
        const details = await safeReadText(response);
        lastError = {
          ok: false,
          answer: '',
          model,
          status: response.status,
          error: describeHttpError(response.status, details),
        };
        if ([404, 429, 500, 503, 504].includes(response.status)) {
          continue;
        }
        return lastError;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          finishReason?: string;
        }>;
        promptFeedback?: { blockReason?: string };
      };

      if (payload.promptFeedback?.blockReason) {
        return {
          ok: false,
          answer: '',
          model,
          status: 451,
          error: `تم حجب الطلب من واجهة Gemini (${payload.promptFeedback.blockReason}).`,
        };
      }

      const candidate = payload.candidates?.[0];
      const text =
        candidate?.content?.parts
          ?.filter((part) => !part.thought)
          .map((part) => part.text ?? '')
          .join('')
          .trim() ?? '';

      if (!text) {
        lastError = {
          ok: false,
          answer: '',
          model,
          status: 502,
          error: `لم تُعِد واجهة Gemini أي نص (finishReason: ${
            candidate?.finishReason ?? 'غير معروف'
          }).`,
        };
        continue;
      }

      return { ok: true, answer: text, model };
    } catch (error) {
      const aborted = error instanceof Error && error.name === 'AbortError';
      lastError = {
        ok: false,
        answer: '',
        model,
        status: aborted ? 504 : 502,
        error: aborted
          ? 'انتهت مهلة الاتصال بواجهة Gemini قبل استلام الإجابة.'
          : `تعذّر الاتصال بواجهة Gemini: ${
              error instanceof Error ? error.message : 'خطأ غير معروف'
            }`,
      };
      continue;
    } finally {
      clearTimeout(timeout);
    }
  }

  return (
    lastError ?? {
      ok: false,
      answer: '',
      model: primary,
      status: 503,
      error: 'تعذّر الحصول على إجابة من جميع نماذج Gemini الاحتياطية حالياً.',
    }
  );
}

async function safeReadText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 600);
  } catch {
    return '';
  }
}

/** يستخرج رسالة خطأ مختصرة من استجابة Google JSON */
function summarizeDetails(details: string): string {
  try {
    const parsed = JSON.parse(details) as {
      error?: {
        message?: string;
        status?: string;
        details?: Array<{ reason?: string }>;
      };
    };
    const err = parsed.error;
    if (err) {
      const reason = err.details?.find((item) => item?.reason)?.reason;
      return [err.status, err.message, reason].filter(Boolean).join(' — ');
    }
  } catch {
    /* ليست JSON */
  }
  return details.replace(/\s+/g, ' ').slice(0, 220);
}

function describeHttpError(status: number, rawDetails: string): string {
  const details = summarizeDetails(rawDetails);
  const lowered = details.toLowerCase();

  if (
    lowered.includes('api_key_invalid') ||
    lowered.includes('api key not valid') ||
    lowered.includes('api key expired')
  ) {
    return 'مفتاح GEMINI_API_KEY غير صالح أو غير مفعّل. تحقّق من المفتاح في ملف .env.local ثم أعد تشغيل الخادم.';
  }

  const base: Record<number, string> = {
    400: 'طلب غير صالح إلى Gemini — تحقق من اسم الموديل في GEMINI_MODEL.',
    401: 'مفتاح GEMINI_API_KEY غير صالح.',
    403: 'تم رفض الوصول إلى Gemini — قد يكون المفتاح محظوراً أو غير مفعّل.',
    404: 'لم يُعثر على الموديل المطلوب في Gemini.',
    429: 'تم تجاوز حدّ الاستخدام المسموح لدى Gemini، حاول بعد قليل.',
    500: 'خطأ داخلي في خدمة Gemini.',
    503: 'خدمة Gemini غير متاحة حالياً (قد يكون الازدحام مؤقتاً).',
  };
  const message = base[status] ?? `فشل طلب Gemini بحالة HTTP ${status}.`;
  return details ? `${message} (${details})` : message;
}

export function sourcesPayload(hits: SearchHit[]) {
  return hits.map((hit, index) => ({
    index: index + 1,
    id: hit.doc.id,
    source_type: hit.doc.source_type,
    score: hit.score,
    url: hit.doc.url,
  }));
}
