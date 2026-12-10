import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { getAdminCategoriesServer, getAdminServiceLinesServer } from '@/lib/api/taxonomy.server';
import { ApiError } from '@/lib/api/client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHero } from '@/components/layout/PageHero';
import { Button, Card } from '@/components/ui';
import { AdminTaxonomy } from '@/components/admin/taxonomy/AdminTaxonomy';

export const metadata = { title: 'Service taxonomy — Admin — GrowXQ' };

// No design mockup exists for this page; styled to match the other admin pages.
export default async function AdminTaxonomyPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?returnTo=/admin/taxonomy');
  if (user.role !== 'admin') redirect('/');

  let data;
  try {
    data = await Promise.all([getAdminServiceLinesServer(), getAdminCategoriesServer()]);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'PERMISSION_REQUIRED')
      return (
        <PageContainer className="py-16">
          <Card>
            <h1 className="mb-3 text-heading">Taxonomy access required</h1>
            <p className="mb-5 text-sm text-ink-3">
              Your admin account doesn’t have permission to manage service lines, categories and services.
            </p>
            <Button href="/admin">Back to admin</Button>
          </Card>
        </PageContainer>
      );
    throw error;
  }

  return (
    <>
      <PageHero
        eyebrow="Admin / Service taxonomy"
        title="Service taxonomy"
        lede="The service lines, categories and services members pick on their profile, articles and applications."
      />
      <PageContainer className="py-8">
        <AdminTaxonomy initialLines={data[0]} initialCategories={data[1]} />
      </PageContainer>
    </>
  );
}
