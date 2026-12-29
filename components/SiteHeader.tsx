import Link from 'next/link';
import { ExternalLinkIcon, MosqueIcon, SettingsIcon } from '@/components/Icons';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-emerald-950/10 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-3 py-2.5 sm:px-5">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-xl px-1 py-1 transition hover:bg-emerald-50"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-emerald-100 shadow-sm">
            <MosqueIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-extrabold leading-5 text-emerald-950 sm:text-sm">
              البحث الذكي في الفتاوى والاستفتاءات
            </span>
            <span className="block truncate text-[10.5px] leading-4 text-neutral-500">
              أرشيف موقع المرجع الديني الأعلى السيد علي السيستاني
            </span>
          </span>
        </Link>

        <nav className="ms-auto flex items-center gap-1.5">
          <Link
            href="/setup"
            className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-sand-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-emerald-900 transition hover:border-emerald-700/40 hover:bg-emerald-50"
          >
            <SettingsIcon className="h-4 w-4" />
            <span className="hidden sm:inline">الإعداد</span>
          </Link>
          <a
            href="https://www.sistani.org/arabic/"
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="tap-target inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-emerald-900"
          >
            <ExternalLinkIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">sistani.org</span>
            <span className="sm:hidden">الموقع</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
