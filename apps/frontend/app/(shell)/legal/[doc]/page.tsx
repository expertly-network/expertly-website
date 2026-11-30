import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalDocument } from '@/components/legal/LegalDocument';
import { PageContainer } from '@/components/layout/PageContainer';
import { LEGAL_DOCS, findLegalDoc, legalPath } from '@/lib/legal';

// Only the known docs exist — anything else is a real 404 at routing time.
export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ doc: doc.slug }));
}

export async function generateMetadata(props: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const doc = findLegalDoc((await props.params).doc);
  return doc
    ? { title: `${doc.label} — GrowXQ`, description: doc.description, alternates: { canonical: legalPath(doc.slug) } }
    : {};
}

export default async function LegalPage(props: { params: Promise<{ doc: string }> }) {
  const doc = findLegalDoc((await props.params).doc);
  if (!doc) notFound();

  return (
    <PageContainer className="py-10 sm:py-16">
      <LegalDocument doc={doc} />
    </PageContainer>
  );
}
