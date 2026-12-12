import Image from 'next/image';
import { COUNTRY_CODES } from '@/lib/members/country-codes';

/**
 * A country's flag (3:2, self-hosted SVG from public/flags), decorative: the country's name is always
 * written next to it or in its control's label. Not emoji, which Windows shows as letters.
 * Renders nothing for a name without a known code.
 */
export function CountryFlag({ country, className = 'h-3 w-[18px]' }: { country: string; className?: string }) {
  const code = COUNTRY_CODES[country];
  if (!code) return null;
  return (
    <Image
      src={`/flags/${code.toLowerCase()}.svg`}
      alt=""
      aria-hidden="true"
      width={18}
      height={12}
      unoptimized
      className={`flex-none rounded-sm object-cover ring-1 ring-ink/10 ${className}`}
    />
  );
}
