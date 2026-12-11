import { Button } from '@/components/ui';
import { SidebarDarkCard, SidebarStatsCard } from '@/components/shared/SidebarCards';
import type { PerkDto } from '@shared/resource';

// The Tools page's right-hand sidebar, built from the same cards as the Events and Members
// sidebars. "Pitch your product" is a mailto: link with a pre-filled template; there's no vendor
// submission backend.
const VENDOR_EMAIL = 'partners@growxq.com';
const VENDOR_SUBJECT = 'Product showcase on GrowXQ';
const VENDOR_BODY = `Hi GrowXQ team,

We'd like to showcase our product to GrowXQ members.

Company:
Product name:
Website:
What it does (2-3 lines):
Who it's for (finance / tax / law / other):
Offer for GrowXQ members (discount, extended trial, etc.):
Your name and role:

Thanks,
`;
const VENDOR_MAILTO = `mailto:${VENDOR_EMAIL}?subject=${encodeURIComponent(VENDOR_SUBJECT)}&body=${encodeURIComponent(VENDOR_BODY)}`;

export function PerksSidebar({ perks, categoryCount }: { perks: PerkDto[]; categoryCount: number }) {
  const categories = categoryCount;
  const picks = perks.filter((p) => p.isFeatured).length;
  const stats = [
    {
      num: perks.length.toLocaleString('en-GB'),
      label: (
        <>
          <b className="font-medium text-ink">Tools</b> reviewed and listed for the network.
        </>
      ),
    },
    {
      num: categories.toLocaleString('en-GB'),
      label: (
        <>
          <b className="font-medium text-ink">Categories</b>, from tax and legal to AI and productivity.
        </>
      ),
    },
    ...(picks > 0
      ? [
          {
            num: picks.toLocaleString('en-GB'),
            label: (
              <>
                <b className="font-medium text-ink">GrowXQ picks</b>: the tools we&apos;d start with.
              </>
            ),
          },
        ]
      : []),
  ];

  return (
    <aside className="flex flex-col gap-4">
      {perks.length > 0 && (
        <SidebarStatsCard
          title="Tools worth paying for."
          intro="Only products that earn a place in a finance, tax or law practice make the list."
          stats={stats}
        />
      )}

      <SidebarDarkCard>
        <span className="font-mono text-[9px] font-bold uppercase text-white/40 max-sm:text-[11px]">For vendors</span>
        <h3 className="mt-2 text-title text-bg-card">Built something professionals should use?</h3>
        <p className="mt-2 text-sm text-white/60">
          GrowXQ members are vetted finance, tax and law experts choosing the tools their practices run on. Show them
          your product, with an offer made for the network.
        </p>
        <Button href={VENDOR_MAILTO} variant="secondary-dark" className="mt-4" fullWidth>
          Pitch your product →
        </Button>
        <p className="mt-3 text-xs text-white/40">Opens an email to {VENDOR_EMAIL} with a short template.</p>
      </SidebarDarkCard>
    </aside>
  );
}
