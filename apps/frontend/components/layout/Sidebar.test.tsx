// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const route = vi.hoisted(() => ({ pathname: '/events' }));
vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signOut: vi.fn() } }) }));
vi.mock('@/lib/images', () => ({ mustHotlink: () => true }));
vi.mock('@/components/auth/SignInLink', () => ({ SignInButton: () => null, SignInLink: () => null }));
import { SidebarFooter, SidebarNav } from '@/components/layout/Sidebar';
import type { Profile } from '@/lib/auth/types';

const person = (role: Profile['role']): Profile => ({
  id: 'u1',
  role,
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@example.com',
});

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  route.pathname = '/events';
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const labels = () => [...host.querySelectorAll('nav a')].map((a) => a.textContent?.trim());

describe('SidebarNav', () => {
  it.each([null, person('client'), person('member'), person('admin')])(
    'shows the six sections, then Membership Benefits, for %o',
    async (user) => {
      await act(async () => root.render(<SidebarNav user={user} />));
      const shown = labels().filter((l) => l !== 'Dashboard' && l !== 'Admin');
      expect(shown).toEqual([
        'Members',
        'Consultations',
        'Technology',
        'Library',
        'Events',
        'Tools',
        'Membership Benefits',
      ]);
    }
  );

  it('marks the current section, and only that one', async () => {
    route.pathname = '/members/jane-doe';
    await act(async () => root.render(<SidebarNav user={null} />));
    const current = [...host.querySelectorAll('a[aria-current="page"]')].map((a) => a.textContent?.trim());
    expect(current).toEqual(['Members']);
  });
});

describe('SidebarFooter account row', () => {
  it('links a member to their own profile and shows their photo', async () => {
    await act(async () => root.render(<SidebarFooter user={person('member')} photoUrl="https://cdn.test/jane.jpg" />));
    const link = host.querySelector('a[href="/members/me"]');
    expect(link?.textContent).toContain('Jane Doe');
    expect(link?.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/jane.jpg');
  });

  it('links an admin to the admin console, with initials when there is no photo', async () => {
    await act(async () => root.render(<SidebarFooter user={person('admin')} />));
    const link = host.querySelector('a[href="/admin"]');
    expect(link?.textContent).toContain('JD');
    expect(link?.querySelector('img')).toBeNull();
  });

  it('shows a client who is signed in without linking anywhere', async () => {
    await act(async () => root.render(<SidebarFooter user={person('client')} />));
    expect(host.textContent).toContain('Jane Doe');
    expect(host.querySelector('a[href="/members/me"], a[href="/admin"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Sign out"]')).not.toBeNull();
  });
});
