import { SearchApp } from '@/components/SearchApp';
import { SiteHeader } from '@/components/SiteHeader';
import { getStats } from '@/lib/search';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const stats = getStats();

  return (
    <>
      <SiteHeader />
      <SearchApp
        initialCounts={stats.counts}
        initialDataset={{
          found: stats.datasetFound,
          usingSample: stats.usingSample,
          loadError: stats.loadError,
        }}
      />
    </>
  );
}
