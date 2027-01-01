import Link from 'next/link';

export const metadata = {
  title: 'الصفحة غير موجودة — البحث الذكي في فتاوى السيد السيستاني',
  robots: { index: false, follow: true },
};

const links = [
  { href: '/', label: 'البحث في الاستفتاءات', note: 'ابحث في النصوص الحرفية مع روابط المصادر' },
  { href: '/setup', label: 'إعداد المفتاح', note: 'تهيئة متغيرات البيئة لتشغيل الإجابات' },
];

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-5 py-16">
      <p className="text-sm font-semibold text-emerald-800">٤٠٤</p>
      <h1 className="mt-2 text-2xl font-bold text-emerald-950 sm:text-3xl">هذه الصفحة غير موجودة</h1>
      <p className="mt-3 text-neutral-600">
        الرابط الذي طلبته غير متاح أو تغيّر. يمكنك المتابعة من أحد المسارين التاليين.
      </p>
      <ul className="mt-7 space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="block rounded-xl border border-emerald-900/15 bg-white px-4 py-3 transition hover:border-emerald-800/40 hover:bg-emerald-50"
            >
              <span className="font-bold text-emerald-900">{l.label}</span>
              <span className="mt-1 block text-sm text-neutral-500">{l.note}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs text-neutral-400">
        البحث الذكي في فتاوى واستفتاءات السيد السيستاني
      </p>
    </main>
  );
}
