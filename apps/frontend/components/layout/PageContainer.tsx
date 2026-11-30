import type { ReactNode } from 'react';

// The single source of truth for page content width — wrap section content in this instead
// of a one-off max-width. App pages run up to 1760px so wide monitors aren't left with empty
// margins; the homepage keeps its tuned 1520px (`width="home"`), matching its hero and firms band.
const MAX_WIDTH = { app: 'max-w-[1760px]', home: 'max-w-[1520px]' } as const;

export function PageContainer({
  children,
  className = '',
  width = 'app',
}: {
  children: ReactNode;
  className?: string;
  width?: keyof typeof MAX_WIDTH;
}) {
  return <div className={`mx-auto ${MAX_WIDTH[width]} px-8 max-[720px]:px-5 ${className}`.trim()}>{children}</div>;
}
