import { ArticlesHeroSearch } from '@/components/articles/ArticlesHeroSearch';
import { PageHero } from '@/components/layout/PageHero';

// The Library page's header. `query` is the keyword search currently applied (?q=).
export function ArticlesHero({ query = '' }: { query?: string }) {
  return (
    <PageHero
      eyebrow="Library"
      title={
        <>
          Insights from <span className="text-accent">practitioners.</span>
        </>
      }
      lede="Peer-reviewed analysis and expert commentary from verified finance, tax & law professionals."
      search={<ArticlesHeroSearch query={query} />}
    />
  );
}
