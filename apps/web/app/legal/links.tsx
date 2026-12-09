import { catalogue, type Locale } from '@bhava360/i18n';

export type LegalPageName = 'privacy' | 'terms' | 'refunds' | 'disclaimer';
export type LegalSource = 'signin' | 'consent' | 'welcome' | 'settings';

export function legalHref(page: LegalPageName, locale: Locale, from?: LegalSource) {
  return (page === 'refunds' || page === 'disclaimer' ? '/legal/' : '/') + page + '?lang=' + locale + (from ? '&from=' + from : '');
}

export function LegalLinks({ locale, from }: { locale: Locale; from: LegalSource }) {
  const c = catalogue(locale);

  return (
    <div className="legal-links">
      <a href={legalHref('privacy', locale, from)}>{c['legal.privacy']}</a>
      <a href={legalHref('terms', locale, from)}>{c['legal.terms']}</a>
    </div>
  );
}
