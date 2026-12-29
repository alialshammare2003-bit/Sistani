import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import {
  DATASET_RELATIVE_PATH,
  SAMPLE_DATASET_RELATIVE_PATH,
} from '@/lib/dataset';
import { getStats } from '@/lib/search';
import { DEFAULT_GEMINI_MODEL } from '@/lib/gemini';
import { formatNumber } from '@/lib/types';
import { AlertIcon, CheckIcon, ExternalLinkIcon, SettingsIcon } from '@/components/Icons';

export const dynamic = 'force-dynamic';

const QA_EXAMPLE = `{
  "id": "qa-0001",
  "source_type": "qa",
  "topic": "الطهارة / التيمّم",
  "question": "ما حكم التيمّم عند فقدان الماء؟",
  "answer": "النص الحرفي للجواب كما نُشر في الموقع…",
  "raw_text": "السؤال والجواب كاملين كما وردا…",
  "url": "https://www.sistani.org/arabic/qa/0000/"
}`;

const BOOK_EXAMPLE = `{
  "id": "book-0001",
  "source_type": "fatwa_book",
  "book_id": "manhaj",
  "book_title": "منهاج الصالحين",
  "chapter_title": "كتاب الطهارة — أحكام التيمّم",
  "raw_text": "النص الحرفي للفقرة الفتوائية كما نُشر…",
  "url": "https://www.sistani.org/arabic/book/1/1234/"
}`;

const ENV_EXAMPLE = `# ملف: .env.local  (لا تُرفعه إلى مستودع Git)
GEMINI_API_KEY=ضع_مفتاحك_هنا
# اختياري: اسم الموديل (الافتراضي أدناه)
GEMINI_MODEL=${DEFAULT_GEMINI_MODEL}`;

const RUN_STEPS = `npm install
npm run dev     # http://localhost:3000
# للإنتاج
npm run build && npm run start`;

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${
        ok
          ? 'border-emerald-700/25 bg-emerald-700/10 text-emerald-900'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-900'
      }`}
    >
      {ok ? <CheckIcon className="h-3.5 w-3.5" /> : <AlertIcon className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

function CodeBlock({ code, title }: { code: string; title?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-sand-200 bg-emerald-950 text-emerald-50">
      {title ? (
        <div className="border-b border-white/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200/80">
          {title}
        </div>
      ) : null}
      <pre
        dir="ltr"
        className="overflow-x-auto px-3 py-3 text-left text-[11.5px] leading-6"
      >
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

function Section({
  id,
  title,
  children,
  icon,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-sand-200 bg-white p-4 shadow-card sm:p-5"
    >
      <h2 className="mb-3 flex items-center gap-2 text-[14.5px] font-extrabold text-emerald-950">
        {icon}
        {title}
      </h2>
      <div className="space-y-3 text-[13px] leading-7 text-neutral-700">{children}</div>
    </section>
  );
}

export default function SetupPage() {
  const stats = getStats();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const datasetOk = stats.datasetFound && !stats.usingSample;

  return (
    <>
      <SiteHeader />
      <main className="bg-ornament min-h-dvh">
        <div className="mx-auto w-full max-w-3xl px-3 pb-16 pt-5 sm:px-5 sm:pt-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h1 className="flex items-center gap-2 text-[19px] font-extrabold text-emerald-950 sm:text-[22px]">
              <SettingsIcon className="h-5 w-5 text-emerald-800" />
              إعداد التطبيق
            </h1>
            <Link
              href="/"
              className="rounded-lg border border-sand-200 bg-white px-3 py-1.5 text-[12px] font-bold text-emerald-900 transition hover:bg-emerald-50"
            >
              ← رجوع إلى البحث
            </Link>
          </div>

          {/* الحالة الحالية */}
          <section className="mb-3 rounded-2xl border border-sand-200 bg-white p-4 shadow-card sm:p-5">
            <h2 className="mb-3 text-[14.5px] font-extrabold text-emerald-950">
              الحالة الحالية للخادم
            </h2>
            <div className="flex flex-wrap gap-2">
              <StatusPill
                ok={datasetOk}
                label={
                  datasetOk
                    ? 'ملف البيانات الحقيقي موجود'
                    : stats.usingSample
                      ? 'يُستخدم ملف بيانات تجريبي'
                      : 'ملف البيانات غير موجود'
                }
              />
              <StatusPill
                ok={Boolean(apiKey)}
                label={
                  apiKey ? 'GEMINI_API_KEY مهيّأ' : 'GEMINI_API_KEY غير مهيّأ'
                }
              />
              <StatusPill
                ok={stats.counts.all > 0}
                label={`${formatNumber(stats.counts.all)} سجل`}
              />
            </div>

            <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-[12.5px] sm:grid-cols-2">
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">المسار المتوقع</dt>
                <dd className="font-mono text-[11.5px] text-emerald-900" dir="ltr">
                  {DATASET_RELATIVE_PATH}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">المسار المقروء فعلياً</dt>
                <dd
                  className="truncate font-mono text-[11.5px] text-emerald-900"
                  dir="ltr"
                  title={stats.datasetPath}
                >
                  {stats.datasetPath}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">الاستفتاءات</dt>
                <dd className="font-mono text-emerald-900">{formatNumber(stats.counts.qa)}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">الكتب الفتوائية</dt>
                <dd className="font-mono text-emerald-900">
                  {formatNumber(stats.counts.fatwa_book)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">موديل Gemini</dt>
                <dd className="font-mono text-[11.5px] text-emerald-900" dir="ltr">
                  {model}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-dashed border-sand-200 py-1">
                <dt className="text-neutral-500">المفتاح (مقنّع)</dt>
                <dd className="font-mono text-[11.5px] text-emerald-900" dir="ltr">
                  {apiKey ? `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}` : '—'}
                </dd>
              </div>
            </dl>

            {stats.loadError ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                {stats.loadError}
              </p>
            ) : null}
          </section>

          <div className="space-y-3">
            <Section
              id="dataset"
              title="١) ملف البيانات"
              icon={<span className="grid h-6 w-6 place-items-center rounded-lg bg-emerald-700/10 text-[11px] font-bold text-emerald-900">١</span>}
            >
              <p>
                ضع ملف JSON في جِذر المشروع بالمسار التالي (يُقرأ على الخادم فقط، ولا يُرسل إلى
                المتصفح كاملاً):
              </p>
              <CodeBlock code={'# جذر المشروع\n' + DATASET_RELATIVE_PATH} />
              <ul className="list-disc space-y-1.5 pe-5">
                <li>
                  يقبل الملف مصفوفة مباشرة من السجلات، أو غلافاً مثل{' '}
                  <code className="rounded bg-sand-100 px-1 font-mono text-[11.5px]">
                    {'{ "items": [ … ] }'}
                  </code>
                  .
                </li>
                <li>
                  الاستفتاءات: <code className="font-mono text-[11.5px]">source_type: &quot;qa&quot;</code>{' '}
                  (حقول: topic, question, answer, raw_text, url).
                </li>
                <li>
                  الكتب الفتوائية:{' '}
                  <code className="font-mono text-[11.5px]">source_type: &quot;fatwa_book&quot;</code>{' '}
                  (حقول: book_id, book_title, chapter_title, raw_text, url).
                </li>
                <li>
                  يُعاد بناء فهرس البحث تلقائياً عند تغيير الملف (يُرصد وقت التعديل)، دون إعادة
                  تشغيل الخادم.
                </li>
                <li>
                  إن غاب الملف الحقيقي ولم يوجد بديل، يُستخدم{' '}
                  <code className="rounded bg-sand-100 px-1 font-mono text-[11.5px]">
                    {SAMPLE_DATASET_RELATIVE_PATH}
                  </code>{' '}
                  (بيانات توضيحية فقط) وتظهر لافتة تحذيرية في الواجهة.
                </li>
              </ul>

              <div className="grid gap-2 sm:grid-cols-2">
                <CodeBlock title="سجل استفتاء (qa)" code={QA_EXAMPLE} />
                <CodeBlock title="سجل كتاب فتوائي (fatwa_book)" code={BOOK_EXAMPLE} />
              </div>
            </Section>

            <Section
              id="env"
              title="٢) مفتاح Gemini في .env.local"
              icon={<span className="grid h-6 w-6 place-items-center rounded-lg bg-emerald-700/10 text-[11px] font-bold text-emerald-900">٢</span>}
            >
              <p>
                أنشئ ملف <code className="font-mono text-[11.5px]">.env.local</code> في جذر
                المشروع وضع فيه المفتاح. لا يُستخدم المتغير إلا داخل مسار الخادم{' '}
                <code className="font-mono text-[11.5px]">POST /api/rag</code>، ولا يظهر أبداً في
                كود الواجهة أو في الاستجابات.
              </p>
              <CodeBlock code={ENV_EXAMPLE} title=".env.local" />
              <ul className="list-disc space-y-1.5 pe-5">
                <li>
                  احصل على المفتاح من{' '}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-bold text-emerald-800 underline underline-offset-2"
                  >
                    Google AI Studio
                    <ExternalLinkIcon className="mb-0.5 ms-1 inline h-3 w-3" />
                  </a>
                  .
                </li>
                <li>بعد تعديل ملف البيئة يجب إعادة تشغيل خادم التطوير ليُقرأ المتغير.</li>
                <li>
                  متغير اختياري إضافي{' '}
                  <code className="font-mono text-[11.5px]">GEMINI_API_BASE_URL</code> لتغيير
                  عنوان الواجهة (مفيد عند استخدام وكيل/شبكة داخلية)، والافتراضي هو واجهة Google
                  الرسمية.
                </li>
                <li>
                  الحقل الاختياري{' '}
                  <code className="font-mono text-[11.5px]">GEMINI_MODEL</code> يغيّر الموديل
                  المستخدم (الافتراضي{' '}
                  <code className="font-mono text-[11.5px]">{DEFAULT_GEMINI_MODEL}</code>).
                </li>
              </ul>
            </Section>

            <Section
              id="run"
              title="٣) التشغيل والتحقق"
              icon={<span className="grid h-6 w-6 place-items-center rounded-lg bg-emerald-700/10 text-[11px] font-bold text-emerald-900">٣</span>}
            >
              <CodeBlock code={RUN_STEPS} title="terminal" />
              <p>للتحقق السريع من الحالة والمسارات:</p>
              <CodeBlock
                code={`curl -s localhost:3000/api/health\ncurl -s "localhost:3000/api/search?q=%D8%A7%D9%84%D8%AA%D9%8A%D9%85%D9%85&type=all&limit=5"\ncurl -s -X POST localhost:3000/api/rag -H 'Content-Type: application/json' -d '{"question":"ما حكم التيمم؟"}'`}
                title="terminal"
              />
              <p className="rounded-xl bg-sand-50 px-3 py-2 text-[12px] leading-6 text-neutral-600">
                ملاحظة: يستخدم البحث تطبيعاً عربياً (أ/إ/آ/ا، ة/ه، ى/ي، حذف التشكيل، وضغط الحروف
                المكررة مثل «التيمّم»/«التيممم»). التطبيع يخصّ المطابقة فقط، أما العرض فيبقى
                حرفياً كما نُشر.
              </p>
            </Section>
          </div>

          <p className="mt-5 text-center text-[11.5px] leading-6 text-neutral-500">
            هذا التطبيق أداة بحث مساعدة وليس جهة إفتاء. المرجع الرسمي:{' '}
            <a
              href="https://www.sistani.org/arabic/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-bold text-emerald-800 underline underline-offset-2"
            >
              sistani.org
            </a>
          </p>
        </div>
      </main>
    </>
  );
}
