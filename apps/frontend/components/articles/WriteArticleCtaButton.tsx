import Link from 'next/link';
import { ARTICLE_WRITE_PATH } from '@/lib/routes';

const STAR_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </svg>
);

export function WriteArticleCtaButton({ className = '' }: { className?: string }) {
  return (
    <Link
      href={ARTICLE_WRITE_PATH}
      className={`inline-flex items-center gap-2 rounded-[10px] bg-cta px-[18px] py-2.5 text-[13.5px] font-semibold text-bg-card transition-all hover:-translate-y-px hover:bg-cta-hover ${className}`.trim()}
    >
      {STAR_ICON}
      Write an Article
    </Link>
  );
}
