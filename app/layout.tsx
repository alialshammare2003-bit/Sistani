import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'البحث الذكي في فتاوى واستفتاءات السيد السيستاني',
    verification: { google: '8p8gcA11RMFObeovj_mA9T-AdqI1pF6AumcUnEoCUIA' },
  description:
    'محرك بحث فوري (RTL) في فتاوى واستفتاءات موقع المرجع الديني الأعلى السيد علي السيستاني، مع عرض النصوص الحرفية وروابطها الأصلية وإجابات مساعدة (RAG) مستندة إلى النصوص فقط.',
  applicationName: 'البحث الذكي في الفتاوى والاستفتاءات',
  keywords: [
    'السيستاني',
    'استفتاءات',
    'فتاوى',
    'منهاج الصالحين',
    'sistani.org',
    'RAG',
    'بحث',
  ],
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#064e3b',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
