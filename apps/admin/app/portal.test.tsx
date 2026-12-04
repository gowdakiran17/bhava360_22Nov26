import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Portal } from './portal';
import * as gallery from './fixtures';
import { staffLogin, staffVerify } from '../lib/staff-client';

describe('admin sample portal', () => {
  it('previews sign-in using a read-only masked phone on the admin origin', () => {
    const html = renderToStaticMarkup(<Portal gallery={gallery} screen="" />);
    expect(html).toContain('+91  98xxx xx000');
    expect(html).toContain('readOnly');
    expect(html).toContain('href="/design-gallery/signin/otp"');
    expect(html).not.toContain('type="password"');
  });

  it('renders the existing sign-in screen when there is no staff session', () => {
    const html = renderToStaticMarkup(<Portal screen="dashboard" />);
    expect(html).toContain('Sign in');
    expect(html).not.toContain('All sample fixtures this week');
  });

  it('renders the signed-in desktop chrome and synthetic dashboard', () => {
    const html = renderToStaticMarkup(<Portal gallery={gallery} screen="dashboard" />);
    expect(html).toContain('aria-label="Admin portal"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('jyotish-engine 0.4.2');
    expect(html).not.toContain('Design review');
  });

  it('shows the complete frozen inspector explanation', () => {
    const html = renderToStaticMarkup(<Portal gallery={gallery} screen="inspector" />);
    expect(html.match(/<li class="list-row">/g)).toHaveLength(8);
    expect(html).toContain('Naidhana');
    expect(html).toContain('Sat 5 Dec is the best day.');
  });
});

it('uses the staff email and authenticator payloads and saves CSRF for read-only POSTs', async () => {
  const password = crypto.randomUUID();
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
  const token = crypto.randomUUID();
  const fetchStaff = vi.fn()
    .mockResolvedValueOnce(Response.json({ next: 'totp' }))
    .mockResolvedValueOnce(Response.json({ csrf: token }));
  const setItem = vi.fn();
  vi.stubGlobal('fetch', fetchStaff);
  vi.stubGlobal('sessionStorage', { setItem });
  try {
    expect((await staffLogin('owner@example.test', password)).status).toBe('ready');
    expect((await staffVerify(code)).status).toBe('ready');
    expect(fetchStaff.mock.calls.map(([route, request]) => [
      route, request.method, request.credentials, Object.keys(JSON.parse(request.body)),
    ])).toEqual([
      ['/staff/login', 'POST', 'same-origin', ['email', 'password']],
      ['/staff/verify', 'POST', 'same-origin', ['code']],
    ]);
    expect(setItem.mock.calls[0]?.[0]).toBe('bhava-staff-csrf');
    expect(setItem.mock.calls[0]?.[1] === token).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});
