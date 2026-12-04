'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

// 'rail' = collapsed icon rail that expands on hover. 'full' = always expanded.
export type SidebarVariant = 'rail' | 'full';

// The current section gets a white label, a soft fill and a thin accent bar on its left edge.
const ACTIVE =
  'bg-white/[0.08] text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent';

function linkClasses(variant: SidebarVariant, active: boolean, tone: 'default' | 'accent') {
  const color = active
    ? ACTIVE
    : tone === 'accent'
      ? 'text-accent hover:bg-white/[0.06]'
      : 'text-white/[0.68] hover:bg-white/[0.06] hover:text-white';
  const base = `relative flex items-center rounded-lg text-[15px] font-medium transition-colors ${color}`;
  if (variant === 'full') return `${base} justify-start gap-3 px-3 py-2.5`;
  return `${base} justify-center gap-0 px-2.5 py-2.5 group-hover:justify-start group-hover:gap-3 group-hover:px-3`;
}

function labelClasses(variant: SidebarVariant) {
  if (variant === 'full') return '';
  return 'max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-[opacity,max-width] duration-200 group-hover:max-w-[180px] group-hover:opacity-100 group-hover:delay-150';
}

// A path is "in" a section when it is the section's page or one of its sub-pages
// (/members/jane is in /members; /membership is not).
function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNavLink({
  href,
  icon,
  label,
  variant,
  tone = 'default',
}: {
  href: string;
  icon: ReactNode;
  label: string;
  variant: SidebarVariant;
  tone?: 'default' | 'accent';
}) {
  const pathname = usePathname() ?? '';
  const active = isActive(pathname, href);
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={linkClasses(variant, active, tone)}>
      {icon}
      <span className={labelClasses(variant)}>{label}</span>
    </Link>
  );
}
