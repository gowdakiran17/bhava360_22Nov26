'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Skeleton } from '@bhava360/ui';
import { changeLocale } from '../locale-switch';
import { SignInMoon } from '../signin/moon';
import { onboardingLinks, welcomeRedirect } from './navigation';

const languages = {
  en: catalogue('en').english,
  kn: catalogue('kn').kannada,
  hi: catalogue('hi').hindi,
};

export function Welcome({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const router = useRouter();
  const path = usePathname();
  const query = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    welcomeRedirect(locale, abort.signal)
      .then((destination) => {
        if (abort.signal.aborted) return;
        if (destination) router.replace(destination);
        else setStatus('ready');
      })
      .catch(() => {
        if (!abort.signal.aborted) setStatus('error');
      });
    return () => abort.abort();
  }, [locale, router, attempt]);

  const { add, home } = onboardingLinks(locale);
  const [titleStart, titleEnd] = c.welcomeTitle.split('{app}');
  const benefits = [
    { icon: 'sun', title: c.welcomeDayTitle, body: c.welcomeDayBody },
    { icon: 'family', title: c.welcomeFamilyTitle, body: c.welcomeFamilyBody },
    { icon: 'chat', title: c.welcomeLanguageTitle, body: c.welcomeLanguageBody },
  ] as const;

  return (
    <main className="welcome" lang={locale}>
      {status === 'loading' ? (
        <Skeleton label={c.welcomeGreeting} />
      ) : status === 'error' ? (
        <div className="welcome-error">
          <p role="alert">{c.unavailable}</p>
          <button
            className="welcome-later"
            type="button"
            onClick={() => {
              setStatus('loading');
              setAttempt((value) => value + 1);
            }}
          >
            {c.homeLiveRetry}
          </button>
        </div>
      ) : (
        <>
          <header className="welcome-top">
            <span className="welcome-wordmark">
              {c.appName.slice(0, -3)}
              <span>{c.appName.slice(-3)}</span>
            </span>
            <div
              className="welcome-languages"
              role="group"
              aria-label={c.settingsLanguage}
            >
              {(Object.keys(languages) as Locale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-pressed={code === locale}
                  onClick={() => changeLocale(code, path, query, router)}
                >
                  {languages[code]}
                </button>
              ))}
            </div>
          </header>

          <section className="welcome-hero">
            <SignInMoon className="welcome-moon" />
            <p className="welcome-greeting">{c.welcomeGreeting}</p>
            <h1>
              {titleStart}
              <em>{c.appName}</em>
              {titleEnd}
            </h1>
            <p className="welcome-body">{c.welcomeBody}</p>
          </section>

          <ul className="welcome-benefits">
            {benefits.map(({ icon, title, body }) => (
              <li key={icon} className={'welcome-benefit ' + icon}>
                <span className="welcome-tile">
                  <GlyphIcon name={icon} size={22} />
                </span>
                <div>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="welcome-actions">
            <a className="welcome-add" href={add}>
              {c.welcomeAdd} <span aria-hidden="true">→</span>
            </a>
            <p>{c.welcomeAddHint}</p>
            <a className="welcome-later" href={home}>
              {c.welcomeLater}
            </a>
          </div>
          <footer>{c.footer}</footer>
        </>
      )}
    </main>
  );
}
