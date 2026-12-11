import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterSignIn, onboardingLinks, welcomeRedirect } from '../apps/web/app/welcome/navigation';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('onboarding links', () => {
  it('keeps the active locale on Welcome, Home, sign-in and the add-person form', () => {
    expect(onboardingLinks('kn')).toEqual({
      home: '/?lang=kn',
      signIn: '/signin?lang=kn',
      welcome: '/welcome?lang=kn',
      add: '/more/me/family?lang=kn&add=1',
    });
  });

  it('sends newly signed-in people to birth details only if the profile list is empty', () => {
    expect(afterSignIn('en', [])).toBe('/welcome?step=birth&lang=en');
    expect(afterSignIn('hi', [{ id: 'fixture' }])).toBe('/?lang=hi');
  });
});

describe('Welcome access', () => {
  it.each([
    { profiles: [], expected: null },
    { profiles: [{ id: 'fixture' }], expected: '/?lang=kn' },
  ])('checks the session and profile list', async ({ profiles, expected }) => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ active_profile_id: null }))
      .mockResolvedValueOnce(Response.json(profiles));
    vi.stubGlobal('fetch', fetch);

    await expect(welcomeRedirect('kn')).resolves.toBe(expected);
    expect(fetch.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
      ['/consumer/session', 'GET'],
      ['/consumer/profiles', 'GET'],
    ]);
  });

  it.each(['session', 'profiles'])('sends a 401 from %s to sign-in', async (endpoint) => {
    const fetch = vi.fn();
    if (endpoint === 'profiles') fetch.mockResolvedValueOnce(Response.json({}));
    fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetch);

    await expect(welcomeRedirect('hi')).resolves.toBe('/signin?lang=hi');
    expect(fetch).toHaveBeenCalledTimes(endpoint === 'profiles' ? 2 : 1);
  });

  it('propagates service errors after the shared reads exhaust their retries', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const result = expect(welcomeRedirect('en')).rejects.toMatchObject({ status: 503 });
    await vi.runAllTimersAsync();
    await result;
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
