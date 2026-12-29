/**
 * تطبيع النص العربي — يُستخدم في البحث فقط.
 * النصوص المعروضة للمستخدم تبقى حرفية كما نُشرت تماماً (raw_text / question / answer).
 *
 * خطوات التطبيع:
 * 1) تحويل الأرقام العربية-الهندية والفارسية إلى أرقام لاتينية.
 * 2) حذف التشكيل (الحركات) والتنوين والتطويل.
 * 3) توحيد الألف: أ / إ / آ / ٱ  ->  ا
 * 4) توحيد التاء المربوطة: ة -> ه
 * 5) توحيد الألف المقصورة والياء: ى -> ي
 * 6) توحيد الهمزات على الواو والياء: ؤ -> و ، ئ -> ي
 * 7) معالجة الشدّة المكررة: ضغط أي حرف متكرر أكثر من مرة (التيمّم -> التيمم ، التيممم -> التيمم)
 * 8) توحيد المسافات وعلامات الترقيم العربية.
 */

const ARABIC_DIACRITICS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1\u08E3-\u08FF]/g;

const TATWEEL = /\u0640/g;

const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g;

function toLatinDigits(input: string): string {
  return input
    .replace(ARABIC_INDIC_DIGITS, (d) =>
      String(d.charCodeAt(0) - 0x0660),
    )
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) =>
      String(d.charCodeAt(0) - 0x06f0),
    );
}

/** تطبيع كامل للاستخدام في الفهرسة والمطابقة */
export function normalizeArabic(input: string): string {
  if (!input) return '';

  let text = input.normalize('NFKC');

  text = toLatinDigits(text);
  text = text.replace(ARABIC_DIACRITICS, '');
  text = text.replace(TATWEEL, '');

  // توحيد الألف بجميع صورها
  text = text.replace(/[\u0622\u0623\u0625\u0671\u0672\u0673\u0675]/g, '\u0627');
  // توحيد التاء المربوطة
  text = text.replace(/\u0629/g, '\u0647');
  // توحيد الألف المقصورة
  text = text.replace(/\u0649/g, '\u064A');
  // الهمزة على الواو والياء
  text = text.replace(/\u0624/g, '\u0648');
  text = text.replace(/\u0626/g, '\u064A');
  // همزة القطع/الوصل المتبقية (ٱ)
  text = text.replace(/\u0670/g, '');

  // ضغط الحروف المكررة (الشدّة المكررة أو الأخطاء الشائعة في الكتابة)
  text = text.replace(/(.)\1+/gu, '$1');

  // علامات ترقيم عربية -> مسافة
  text = text.replace(/[^\p{L}\p{N}]+/gu, ' ');

  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * صيغة "مضغوطة" إضافية: تُستخدم كمفتاح ثانوي للفهرسة
 * حتى تتطابق الكلمات التي تختلف في تكرار الحرف مثل «التيمّم» و«التيممم».
 */
export function reduceArabic(normalized: string): string {
  return normalized.replace(/(.)\1+/gu, '$1');
}

const TOKEN_RE = /[\p{L}\p{N}]+/gu;

/** تقسيم النص إلى كلمات مطبَّعة (مع إزالة التشكيل والتوحيد) */
export function tokenize(input: string): string[] {
  const normalized = normalizeArabic(input);
  if (!normalized) return [];
  return normalized.match(TOKEN_RE) ?? [];
}

/** كلمات الوقف العربية الشائعة — تُستبعد من الاستعلام فقط لتحسين الدقة */
const STOPWORDS = new Set(
  [
    'من',
    'في',
    'علي',
    'على',
    'عن',
    'هل',
    'ما',
    'ماذا',
    'هو',
    'هي',
    'هذا',
    'هذه',
    'ذلك',
    'التي',
    'الذي',
    'الذين',
    'و',
    'او',
    'ثم',
    'ان',
    'اذا',
    'لماذا',
    'كيف',
    'متي',
    'اين',
    'اي',
    'ايه',
    'كل',
    'بعض',
    'مع',
    'الي',
    'انا',
    'نحن',
    'يمكن',
    'يجب',
    'حكم',
    'ما هو',
    'ما هي',
    'هل يجوز',
    'يجوز',
    'حكمه',
    'حكمها',
  ]
    .map((w) => normalizeArabic(w))
    .filter(Boolean),
);

const PREFIXES: Array<{ prefix: string; minRest: number }> = [
  { prefix: 'وال', minRest: 2 },
  { prefix: 'بال', minRest: 2 },
  { prefix: 'كال', minRest: 2 },
  { prefix: 'فال', minRest: 2 },
  { prefix: 'لل', minRest: 2 },
  { prefix: 'ال', minRest: 3 },
  { prefix: 'و', minRest: 4 },
  { prefix: 'ف', minRest: 4 },
  { prefix: 'ب', minRest: 4 },
  { prefix: 'ك', minRest: 4 },
  { prefix: 'ل', minRest: 4 },
];

const SUFFIXES: Array<{ suffix: string; minRest: number }> = [
  { suffix: 'هما', minRest: 3 },
  { suffix: 'ها', minRest: 3 },
  { suffix: 'هم', minRest: 3 },
  { suffix: 'هن', minRest: 3 },
  { suffix: 'كم', minRest: 3 },
  { suffix: 'نا', minRest: 3 },
  { suffix: 'ات', minRest: 3 },
  { suffix: 'ون', minRest: 3 },
  { suffix: 'ين', minRest: 3 },
  { suffix: 'ه', minRest: 3 },
  { suffix: 'ي', minRest: 3 },
];

/**
 * مشتقات الكلمة لأغراض المطابقة فقط:
 * «التيمم» -> «تيمم»، «الوضوء» -> «وضوء»، «المسلمين» -> «المسلم» …
 * لا تُستخدم أبداً في العرض.
 */
export function tokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);

  let core = token;
  for (const { prefix, minRest } of PREFIXES) {
    if (core.startsWith(prefix) && core.length - prefix.length >= minRest) {
      core = core.slice(prefix.length);
      variants.add(core);
    }
  }

  for (const base of Array.from(variants)) {
    for (const { suffix, minRest } of SUFFIXES) {
      if (base.endsWith(suffix) && base.length - suffix.length >= minRest) {
        variants.add(base.slice(0, base.length - suffix.length));
      }
    }
  }

  return Array.from(variants).filter((variant) => variant.length >= 2);
}

export function queryTokens(input: string): string[] {
  const all = tokenize(input);
  const filtered = all.filter((t) => !STOPWORDS.has(t) && t.length > 1);
  return filtered.length > 0 ? filtered : all;
}

/** يحوّل النص الحرفي إلى مقاطع مع تمييز الكلمات المطابقة (دون تغيير النص) */
export type HighlightSegment = { text: string; hit: boolean };

export function highlightLiteral(
  literal: string,
  normalizedTerms: Set<string>,
): HighlightSegment[] {
  if (!literal) return [];
  if (normalizedTerms.size === 0) return [{ text: literal, hit: false }];

  const segments: HighlightSegment[] = [];
  const parts = literal.split(/(\s+)/); // يحافظ على المسافات والأسطر كما هي

  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      appendSegment(segments, part, false);
      continue;
    }

    const bare = part.replace(/[^\p{L}\p{N}]+/gu, '');
    const norm = normalizeArabic(bare);
    const isHit =
      norm.length > 0 &&
      tokenVariants(norm).some(
        (variant) =>
          normalizedTerms.has(variant) ||
          normalizedTerms.has(reduceArabic(variant)),
      );

    appendSegment(segments, part, isHit);
  }

  return segments;
}

function appendSegment(
  segments: HighlightSegment[],
  text: string,
  hit: boolean,
): void {
  const last = segments[segments.length - 1];
  if (last && last.hit === hit) {
    last.text += text;
  } else {
    segments.push({ text, hit });
  }
}
