import Link from 'next/link';
import { WriteArticleCtaButton } from '@/components/articles/WriteArticleCtaButton';
import { LIBRARY_PATH, articlesList } from '@/lib/routes';

export type ArticlesTab = 'browse' | 'mine';

const TAB_CLASSES = (isActive: boolean) =>
  `-mb-px flex items-center gap-[7px] border-b-2 pb-3.5 text-[14.5px] font-medium transition-colors ${
    isActive ? 'border-ink font-semibold text-ink' : 'border-transparent text-ink-4 hover:text-ink-2'
  }`;

// Tabs are buttons when onTabChange is provided (client-side panel swap), plain links otherwise.
export function ArticlesTabsNav({
  canWrite,
  active,
  onTabChange,
}: {
  canWrite: boolean;
  active: ArticlesTab | null;
  onTabChange?: (tab: ArticlesTab) => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line max-[640px]:flex-col max-[640px]:items-stretch max-[640px]:gap-3">
      <div className="flex gap-7">
        {onTabChange ? (
          <>
            <button type="button" onClick={() => onTabChange('browse')} className={TAB_CLASSES(active === 'browse')}>
              Browse library
            </button>
            {canWrite && (
              <button type="button" onClick={() => onTabChange('mine')} className={TAB_CLASSES(active === 'mine')}>
                My articles
              </button>
            )}
          </>
        ) : (
          <>
            <Link href={LIBRARY_PATH} className={TAB_CLASSES(active === 'browse')}>
              Browse library
            </Link>
            {canWrite && (
              <Link href={articlesList({ tab: 'mine' })} className={TAB_CLASSES(active === 'mine')}>
                My articles
              </Link>
            )}
          </>
        )}
      </div>
      {canWrite && <WriteArticleCtaButton className="mb-2.5 flex-none" />}
    </div>
  );
}
