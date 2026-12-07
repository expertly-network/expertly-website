import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ConsultationRequestDto } from '@shared/consultation-request';
vi.mock('@/components/consultations/ConsultationRow', () => ({
  ConsultationRow: ({ request }: { request: ConsultationRequestDto }) => <li data-row={request.id} />,
}));
import { ConsultationInbox } from '../../../components/consultations/ConsultationInbox';

const req = (id: string, status: ConsultationRequestDto['status'], createdAt: string) =>
  ({ id, status, createdAt, requesterName: id, message: 'm' }) as ConsultationRequestDto;

describe('ConsultationInbox', () => {
  it('keeps the four zero counters and the browse action visible before the first request', () => {
    const html = renderToStaticMarkup(<ConsultationInbox side="mine" initialRequests={[]} viewerId="viewer" />);
    expect(html).toContain('aria-label="Consultation statistics"');
    for (const label of ['All', 'Pending', 'Completed', 'Declined']) expect(html).toContain(label);
    expect(html.match(/tabular-nums text-ink">0</g)).toHaveLength(4);
    expect(html).toContain('href="/members"');
    expect(html).not.toContain('Export transcript');
  });

  it('shows derived figures and lists pending requests first', () => {
    const html = renderToStaticMarkup(
      <ConsultationInbox
        side="received"
        initialRequests={[
          req('done', 'completed', '2026-11-20'),
          req('waiting', 'pending', '2026-11-01'),
          req('no', 'declined', '2026-11-10'),
          req('done2', 'completed', '2026-11-05'),
        ]}
        viewerId="viewer"
      />
    );
    expect(html).toContain('75% replied');
    expect(html).toContain('Needs reply');
    expect(html).toContain('25% of all');
    const order = [...html.matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['waiting', 'done', 'no', 'done2']);
  });
});
