import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Faq } from '@/components/faq/Faq';
import { FAQ_CLIENTS, FAQ_MEMBERSHIP } from '@/lib/faq';

describe('Faq', () => {
  it('server-renders every question and answer of both groups, collapsed with hidden', () => {
    const html = renderToStaticMarkup(<Faq membership={FAQ_MEMBERSHIP} clients={FAQ_CLIENTS} />);
    const escape = (s: string) => renderToStaticMarkup(<>{s}</>);
    for (const e of [...FAQ_MEMBERSHIP, ...FAQ_CLIENTS]) {
      expect(html).toContain(escape(e.q));
      expect(html).toContain(escape(e.a));
    }
    // The client group starts hidden and every answer starts collapsed.
    expect(html).toMatch(/<div hidden="">\s*<div class="flex flex-col gap-3"><h3[^>]*>For clients &amp; users/);
    expect((html.match(/<p id="faq-panel-[^"]*" hidden=""/g) ?? []).length).toBe(
      FAQ_MEMBERSHIP.length + FAQ_CLIENTS.length
    );
  });
});
