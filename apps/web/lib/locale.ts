import type { Locale } from '@bhava360/i18n';

function supported(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'hi' || value === 'kn';
}

export function resolveLocale(
  query?: string | null,
  cookie?: string | null,
  accept = '',
): Locale {
  if (supported(query)) return query;
  if (supported(cookie)) return cookie;
  const choices = accept
    .split(',')
    .map((part) => {
      const [tag, quality] = part.trim().toLowerCase().split(';');
      return {
        locale: tag.split('-')[0],
        weight: quality ? Number(quality.trim().replace(/^q=/, '')) : 1,
      };
    })
    .filter((c) => c.weight > 0 && c.weight <= 1 && supported(c.locale));
  return (
    (choices.sort((a, b) => b.weight - a.weight)[0]?.locale as Locale) || 'en'
  );
}

/** Page preferences apply before a route's language hint. */
export function resolvePageLocale(query?: string | null, cookie?: string | null, accept = ''): Locale {
  return supported(cookie) ? cookie : resolveLocale(query, undefined, accept);
}
