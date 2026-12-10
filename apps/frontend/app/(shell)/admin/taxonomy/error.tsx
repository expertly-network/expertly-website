'use client';
import { PageError } from '@/components/shared/PageError';

export default function AdminTaxonomyError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError {...props} />;
}
