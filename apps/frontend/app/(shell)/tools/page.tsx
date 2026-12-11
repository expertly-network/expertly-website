import { getPerksServer, getResourceCollectionsServer } from '@/lib/api/resources.server';
import { PerksLibrary } from '@/components/resources/PerksLibrary';
import { getSessionUser } from '@/lib/auth/session-claims';
import { TOOLS_PATH } from '@/lib/routes';
export const metadata = {
  title: 'Tools — GrowXQ',
  description:
    'Exclusive discounts on the software and services finance, tax & law professionals use, negotiated for GrowXQ members.',
  alternates: { canonical: TOOLS_PATH },
};
export default async function PerksPage() {
  const [perks, stacks, categories, user] = await Promise.all([
    getPerksServer(),
    getResourceCollectionsServer('perk_stack'),
    getResourceCollectionsServer('perk_category'),
    getSessionUser(),
  ]);
  // Categories reach the browser as ids only: their items are already in `perks`.
  return (
    <PerksLibrary
      perks={perks}
      stacks={stacks}
      categories={categories.map(({ id, title, itemIds }) => ({ id, title, itemIds }))}
      signedIn={!!user}
    />
  );
}
