import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeFlag, Portal, readFlags } from './portal';

const session = { role: 'owner', csrf: 'fixture-csrf' };

describe('admin portal', () => {
  it('provides labeled staff email and password fields', () => {
    const html = renderToStaticMarkup(<Portal screen="" />);
    expect(html).toContain('for="staff-email"');
    expect(html).toContain('for="staff-password"');
    expect(html).toContain('type="password"');
  });

  it('only offers the bulk action to the owner', () => {
    expect(renderToStaticMarkup(<Portal screen="kb" session={session} />)).toContain('Approve rules from list');
    expect(renderToStaticMarkup(<Portal screen="kb" session={{ ...session, role: 'admin' }} />))
      .not.toContain('Approve rules from list');
  });

  it('renders the signed-in desktop chrome and synthetic dashboard', () => {
    const html = renderToStaticMarkup(<Portal screen="dashboard" session={session} />);
    expect(html).toContain('aria-label="Admin portal"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('>owner</span>');
    expect(html).toContain('Sign out');
    expect(html).toContain('jyotish-engine 0.4.2');
    expect(html).not.toContain('Design review');
  });

  it('offers the Home preview only to the permitted staff roles', () => {
    for (const role of ['owner', 'admin', 'tester']) {
      expect(renderToStaticMarkup(<Portal screen="inspector" session={{ ...session, role }} />))
        .toContain('Home v14 technical preview');
    }
    for (const role of ['support', 'astrologer-reviewer', 'native-language reviewer']) {
      expect(renderToStaticMarkup(<Portal screen="inspector" session={{ ...session, role }} />))
        .not.toContain('Home v14 technical preview');
    }
  });

  it('shows the complete frozen inspector explanation', () => {
    const html = renderToStaticMarkup(<Portal screen="inspector" session={session} />);
    expect(html.match(/<li class="list-row">/g)).toHaveLength(8);
    expect(html).toContain('Naidhana');
    expect(html).toContain('Sat 5 Dec is the best day.');
  });
});

describe('feature flags', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the live keys and values with the verified session cookie', async () => {
    const flags = [{ key: 'module.numerology', value: false }, { key: 'western.houses', value: 'Placidus' }];
    const request = vi.fn().mockResolvedValue(Response.json(flags, {
      headers: { 'X-Staff-Flags-Environment': 'development' },
    }));
    vi.stubGlobal('fetch', request);

    expect(renderToStaticMarkup(<Portal screen="flags" session={session} />)).toContain('Loading feature flags');
    const flagSession = await readFlags();
    expect(flagSession).toEqual({ flags, environment: 'development', csrf: null });
    await expect(changeFlag(flagSession, 'module.numerology', true, '')).rejects.toThrow('permission');
    expect(request).toHaveBeenCalledExactlyOnceWith('/staff/flags', expect.objectContaining({
      credentials: 'same-origin', cache: 'no-store',
    }));
  });

  it('requires production approval and sends it with the CSRF header and staff cookie', async () => {
    const flag = { key: 'module.western', value: true };
    const request = vi.fn().mockResolvedValue(Response.json(flag));
    vi.stubGlobal('fetch', request);
    const session = { flags: [], environment: 'production', csrf: 'fixture-csrf' };
    await expect(changeFlag(session, flag.key, true, '')).rejects.toThrow('approval');
    expect(request).not.toHaveBeenCalled();
    await expect(changeFlag(session, flag.key, true, 'fixture-approval')).resolves.toEqual(flag);
    expect(request).toHaveBeenCalledExactlyOnceWith('/staff/flags/change', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': 'fixture-csrf' },
      body: JSON.stringify({ environment: 'production', ...flag, approval: 'fixture-approval' }),
    });
  });
});
