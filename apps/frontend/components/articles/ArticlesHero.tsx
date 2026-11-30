import { ArticlesHeroSearch } from '@/components/articles/ArticlesHeroSearch';
import { PageHero } from '@/components/layout/PageHero';

// Shared by /library and /library/articles/write so the write flow keeps this header.
export function ArticlesHero() {
  return (
    <PageHero
      eyebrow="Library"
      title={
        <>
          Insights from <span className="text-accent">practitioners.</span>
        </>
      }
      lede="Peer-reviewed analysis and expert commentary from verified finance, tax & law professionals."
      search={<ArticlesHeroSearch />}
    />
  );
}
