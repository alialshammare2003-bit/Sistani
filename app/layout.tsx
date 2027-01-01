import type { Metadata, Viewport } from 'next';
import './globals.css';

const SITE = 'https://sistani-five.vercel.app';
const DESC =
  'بحث فوري في فتاوى واستفتاءات السيد السيستاني بالنصوص الحرفية وروابطها الأصلية والمصادر المعتمدة، مع إظهار المرجع لكل إجابة في موسوعة منهاج الصالحين.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'البحث الذكي في فتاوى واستفتاءات السيد السيستاني',
  description: DESC,
  applicationName: 'البحث الذكي في الفتاوى والاستفتاءات',
  keywords: ['السيستاني', 'استفتاءات', 'فتاوى', 'منهاج الصالحين', 'sistani.org', 'RAG', 'بحث'],
  authors: [{ name: 'البحث الذكي في الفتاوى والاستفتاءات', url: SITE }],
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  openGraph: {
    type: 'website',
    locale: 'ar_AR',
    url: SITE,
    siteName: 'البحث الذكي في فتاوى السيد السيستاني',
    title: 'البحث الذكي في فتاوى واستفتاءات السيد السيستاني',
    description: DESC,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'البحث الذكي في فتاوى السيد السيستاني' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'البحث الذكي في فتاوى واستفتاءات السيد السيستاني',
    description: DESC,
    images: ['/og.png'],
  },
  verification: { google: '8p8gcA11RMFObeovj_mA9T-AdqI1pF6AumcUnEoCUIA' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#064e3b',
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      url: SITE,
      name: 'البحث الذكي في فتاوى السيد السيستاني',
      description: DESC,
      inLanguage: 'ar',
      publisher: { '@id': `${SITE}/#org` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE}/#org`,
      name: 'البحث الذكي في الفتاوى والاستفتاءات',
      url: SITE,
    },
    {
      '@type': 'WebApplication',
      name: 'البحث الذكي في فتاوى واستفتاءات السيد السيستاني',
      url: SITE,
      applicationCategory: 'ReferenceApplication',
      operatingSystem: 'Web',
      inLanguage: 'ar',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        {children}
      </body>
    </html>
  );
}
