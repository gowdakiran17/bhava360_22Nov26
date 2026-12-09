'use client';

import { accountPremiumCopy, catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { useLocaleSwitch } from '../locale-switch';
import { legalHref, type LegalPageName } from './links';

const languages = {
  en: catalogue('en').english,
  kn: catalogue('kn').kannada,
  hi: catalogue('hi').hindi,
};

export function LegalPageContent({
  name, locale, from,
}: {
  name: Extract<LegalPageName, 'privacy' | 'terms'>;
  locale: Locale;
  from?: string;
}) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const date = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date('2026-12-07T12:00:00Z'));
  const sections = name === 'privacy'
    ? [t['privacy-policy.1'], t['privacy-policy.3'], t['privacy-policy.5'], t['privacy-policy.7']]
    : [t['terms.1'], t['terms.3'], decisionsPremiumCatalogue(locale).dpPremium];
  const { changeLocale, pendingLocale, changing } = useLocaleSwitch(locale);
  const back = from === 'consent' ? '/signin?step=consent&' : from === 'signin' ? '/signin' : from === 'settings' ? '/more/me' : '/welcome';
  const other = name === 'privacy' ? 'terms' : 'privacy';
  const source = from === 'signin' || from === 'consent' || from === 'settings' || from === 'welcome' ? from : undefined;

  return (
    <main className="legal-page" lang={locale}>
      <header className="legal-top">
        <a className="legal-back" href={back + (back.includes('?') ? 'lang=' : '?lang=') + locale} aria-label={c.dsBack}>
          <GlyphIcon name="chev" size={20} />
        </a>
        <div className="legal-languages" role="group" aria-label={c.settingsLanguage}>
          {(Object.keys(languages) as Locale[]).map(code => (
            <button key={code} type="button" lang={code}
              aria-pressed={code === (pendingLocale ?? locale)} onClick={() => changeLocale(code)}>
              {languages[code]}
            </button>
          ))}
        </div>
      </header>
      {changing && <p role="status">{c.changingLanguage}</p>}
      <article className="legal-card">
        <span className="legal-icon" aria-hidden="true">
          <GlyphIcon name={name === 'privacy' ? 'shield' : 'doc'} size={24} />
        </span>
        <h1>{t[name === 'privacy' ? 'privacy-policy.title' : 'terms.title']}</h1>
        <small>{t['legal.draft'].replace('{date}', date)}</small>
        {sections.map((section, index) => <section className="legal-section" key={index}>
          <h2>{section}</h2><p>{c.comingSoon}</p>
        </section>)}
        <a href={legalHref(other, locale, source)}>{c[`legal.${other}`]}</a>
      </article>
      <footer>{c.footer}</footer>
    </main>
  );
}
