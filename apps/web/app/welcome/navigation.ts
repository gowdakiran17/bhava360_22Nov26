import type { Locale } from '@bhava360/i18n';
import { withReturnTo } from '../../lib/return-to';
import { ConsumerError, consumer } from '../signin/consumer';

export function onboardingLinks(locale: Locale) {
  const lang = '?lang=' + locale;
  return {
    home: '/' + lang,
    signIn: '/signin' + lang,
    welcome: '/welcome' + lang,
    add: '/more/me/family' + lang + '&add=1',
  };
}

export function afterSignIn(locale: Locale, profiles: readonly unknown[], returnTo?: string) {
  const { home, welcome } = onboardingLinks(locale);
  return profiles.length ? returnTo ?? home : withReturnTo(welcome.replace('?', '?step=birth&'), returnTo);
}

export async function welcomeRedirect(locale: Locale, signal?: AbortSignal) {
  const { home, signIn } = onboardingLinks(locale);
  try {
    await consumer(locale, 'session', { signal, refreshDevice: true });
    const profiles = await consumer<unknown[]>(locale, 'profiles', { signal, refreshDevice: true });
    return profiles.length ? home : null;
  } catch (error) {
    if (error instanceof ConsumerError && error.status === 401) return signIn;
    throw error;
  }
}
