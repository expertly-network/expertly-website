import { PageContainer } from '@/components/layout/PageContainer';

// Dark hero band, then the stat strip, toolbar and inbox rows of the consultations page.
export default function ConsultationsLoading() {
  return (
    <div role="status" aria-label="Loading consultations" className="animate-pulse">
      <section className="bg-ink py-12 sm:py-16">
        <PageContainer>
          <div className="h-3 w-24 rounded bg-white/10" />
          <div className="mt-3 h-12 w-80 max-w-full rounded-md bg-white/10" />
          <div className="mt-4 h-4 w-1/2 rounded bg-white/10" />
        </PageContainer>
      </section>
      <PageContainer className="flex flex-col gap-6 py-12">
        <div className="h-11 w-full rounded-input bg-bg-alt sm:w-72" />
        <div className="grid grid-cols-2 overflow-hidden rounded-panel border border-line lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2 p-5">
              <div className="h-3 w-16 rounded bg-bg-alt" />
              <div className="h-7 w-10 rounded bg-bg-alt" />
              <div className="h-3 w-20 rounded bg-bg-alt" />
            </div>
          ))}
        </div>
        <div className="h-11 w-full rounded-input bg-bg-alt sm:w-72" />
        <div className="-mx-5 divide-y divide-line border-y border-line sm:mx-0 sm:rounded-panel sm:border">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-10 w-10 flex-none rounded-full bg-bg-alt" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-40 max-w-full rounded bg-bg-alt" />
                <div className="h-3 w-64 max-w-full rounded bg-bg-alt" />
              </div>
              <div className="h-3 w-16 rounded bg-bg-alt" />
            </div>
          ))}
        </div>
      </PageContainer>
      <span className="sr-only">Loading consultations…</span>
    </div>
  );
}
