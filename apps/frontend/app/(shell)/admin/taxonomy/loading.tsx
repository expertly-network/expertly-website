import { PageContainer } from '@/components/layout/PageContainer';

export default function AdminTaxonomyLoading() {
  return (
    <div role="status" aria-label="Loading the service taxonomy" className="animate-pulse">
      <div className="h-56 bg-ink" />
      <PageContainer className="py-8">
        <div className="mb-6 h-14 max-w-md rounded-input bg-bg-alt" />
        <div className="space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <div className="mb-2 h-7 w-48 rounded-input bg-bg-alt" />
              <div className="h-48 rounded-card bg-bg-alt" />
            </div>
          ))}
        </div>
      </PageContainer>
    </div>
  );
}
