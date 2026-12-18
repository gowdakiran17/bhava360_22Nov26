'use client';

import { versionLabel } from './version';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { brandsCatalogue } from '../../../../packages/i18n/src/brands';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import {
  Avatar,
  BottomNav,
  Chip,
  GlyphIcon,
  Sheet,
  ThemeToggle,
} from '@bhava360/ui';
import {
  AboutArt,
  CompatibilityArt,
  TileArt,
  type TileArtName,
} from './illustrations';
import { LotusPot } from './baby-names/chrome';
import { AccountStatus } from './account-status';
import type { AccountStatus as StatusValue } from './account';
import './more.css';

const languages = { en: 'english', kn: 'kannada', hi: 'hindi' } as const;

type TileProps = {
  art: TileArtName;
  title: string;
  description: string;
  status: string;
  tone?: 'open' | 'phase';
} & ({ href: string; onClick?: never } | { href?: never; onClick: () => void });

function Status({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: TileProps['tone'] | 'admin';
}) {
  return (
    <span className="more-status" data-tone={tone}>
      {children}
    </span>
  );
}

function Tile({
  art,
  title,
  description,
  status,
  tone,
  href,
  onClick,
}: TileProps) {
  const content = (
    <>
      <span className="more-tile-top">
        <TileArt name={art} />
        <Status tone={tone}>{status}</Status>
      </span>
      <strong>{title}</strong>
      <span className="more-description">{description}</span>
    </>
  );
  return href ? (
    <a className="more-tile" data-art={art} href={href}>
      {content}
    </a>
  ) : (
    <button
      className="more-tile"
      data-art={art}
      type="button"
      onClick={onClick}
    >
      {content}
    </button>
  );
}

export function FeedbackForm({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [status, setStatus] = useState('');
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const what = String(data.get('what') ?? '').trim();
    if (!what) return;
    try {
      const key = 'bhava360:device-feedback';
      const entries = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown[];
      localStorage.setItem(key, JSON.stringify([...entries.slice(-19), {
        what,
        message: String(data.get('message') ?? '').trim(),
      }]));
      form.reset();
      setStatus(c.moreFeedbackSaved);
    } catch {
      setStatus(c.moreFeedbackError);
    }
  }
  return (
    <form className="more-feedback" onSubmit={save}>
      <label>{c.moreFeedbackWhat}<input name="what" required maxLength={160} /></label>
      <label>{c.moreFeedbackMessage}<textarea name="message" maxLength={1000} /></label>
      <button className="button primary" type="submit">{c.moreFeedbackSave}</button>
      {status && <p role="status">{status}</p>}
    </form>
  );
}

export function Preferences({ locale, pendingLocale, changeLocale }: {
  locale: Locale; pendingLocale?: Locale; changeLocale: (locale: Locale) => void;
}) {
  const c = catalogue(locale);
  return <>
    <section className="more-preferences" aria-labelledby="more-language">
      <h2 className="more-section-heading" id="more-language">
        {c.settingsLanguage}
      </h2>
      <div className="more-language">
        {(Object.keys(languages) as Locale[]).map((code) => (
          <Chip
            key={code}
            selected={code === (pendingLocale ?? locale)}
            onClick={() => changeLocale(code)}
          >
            {c[languages[code]]}
          </Chip>
        ))}
      </div>
      {pendingLocale && <p role="status">{c.changingLanguage}</p>}
    </section>

    <section className="more-preferences" aria-labelledby="more-appearance">
      <h2 className="more-section-heading" id="more-appearance">
        {c.settingsAppearance}
      </h2>
      <ThemeToggle locale={locale} />
    </section>
  </>;
}

export function ProfileLink({ locale, name, avatarName = name, href }: {
  locale: Locale; name?: string; avatarName?: string; href: string;
}) {
  const c = catalogue(locale);
  return (
    <a className="more-profile" href={href}>
      <Avatar name={avatarName ?? c.meTitle} />
      <span className="more-profile-copy">
        <strong className="display">{name ?? c.meTitle}</strong>
        <span className="more-description">{c.moreProfileDescription}</span>
      </span>
      <GlyphIcon name="chev" size={16} />
    </a>
  );
}

export function MoreHub({ locale, name, avatarName = name, status, retry, changeLocale, pendingLocale }: {
  locale: Locale;
  name?: string;
  avatarName?: string;
  status: StatusValue;
  retry: () => void;
  changeLocale: (value: Locale) => void;
  pendingLocale?: Locale;
}) {
  const c = catalogue(locale);
  const query = useSearchParams();
  const [sheet, setSheet] = useState('');
  function localized(href: string) {
    return href + (query.has('lang') ? '?lang=' + locale : '');
  }
  const hrefs = {
    home: localized('/'),
    chart: localized('/chart'),
    planning: localized('/planning'),
    ask: localized('/ask'),
    more: localized('/more'),
  };
  const labels = {
    home: c.navHome,
    chart: c.navChart,
    planning: c.navPlanning,
    ask: c.navAsk,
    more: c.navMore,
  };
  const namesHref = localized('/more/baby-names');
  const brands = brandsCatalogue(locale);
  const systems = [
    {
      art: 'numerology',
      title: c.moreNumerology,
      description: c.moreNumerologyDescription,
    },
    {
      art: 'western',
      title: c.moreWestern,
      description: c.moreWesternDescription,
    },
  ] as const;

  return (
    <main className="phone-shell more-page" lang={locale}>
      <header className="more-header">
        <h1>{c.navMore}</h1>
        <a className="more-ask" href={hrefs.ask} aria-label={c.moreAskBhava}>
          <span aria-hidden="true" />
        </a>
      </header>
      <div className="more-content">
        <ProfileLink locale={locale} name={name} avatarName={avatarName} href={localized('/more/me')} />
        <AccountStatus status={status} locale={locale} retry={retry} />

        <section
          className="more-compatibility"
          aria-labelledby="more-compatibility"
        >
          <div className="more-eyebrow">
            <GlyphIcon name="spark" size={13} />
            {c.moreOpen}
          </div>
          <h2 id="more-compatibility">{c.moreCompatibility}</h2>
          <p className="more-description">{c.moreLaneCompatibility}</p>
          <CompatibilityArt />
          <a
            className="button more-reminder"
            href={localized('/more/compatibility')}
          >
            <GlyphIcon name="chev" size={17} />
            {c.compatOpen}
          </a>
        </section>

        <section className="more-feature" data-feature="names" aria-labelledby="more-names">
          <div className="more-eyebrow">{c.namesNew}</div>
          <h2 id="more-names">{c.moreNamesFeature}</h2>
          <p className="more-description">{c.moreNamesFeatureDescription}</p>
          <div className="more-feature-art"><LotusPot /></div>
          <a className="button primary more-feature-action" href={namesHref}>
            <GlyphIcon name="baby" size={17} />
            {c.namesFind}
          </a>
        </section>

        <section className="more-feature" data-feature="brands" aria-labelledby="more-brands">
          <div className="more-eyebrow">{c.namesNew}</div>
          <h2 id="more-brands">{brands.text('brandsHub')}</h2>
          <p className="more-description">{c.moreBrandsFeatureDescription}</p>
          <a className="button primary more-feature-action" href={localized('/more/brands')}>
            {c.moreBrandsExplore}
            <GlyphIcon name="chev" size={16} />
          </a>
        </section>

        <div className="more-support-card">
          <a className="more-support-row" href={localized('/planning/decisions')}><span className="more-support-copy"><strong>{c.decisionsTitle}</strong></span><GlyphIcon name="chev" size={16} /></a>
          <a className="more-support-row" href={localized('/more/premium')}><span className="more-support-copy"><strong>{decisionsPremiumCatalogue(locale).dpPremium}</strong></span><GlyphIcon name="chev" size={16} /></a>
        </div>
        <section aria-labelledby="more-explore">
          <h2 className="more-section-heading" id="more-explore">
            {c.moreExplore}
          </h2>
          <div className="more-grid">
            <Tile
              art="panchang"
              title={c.morePanchang}
              description={c.morePanchangDescription}
              status={c.moreOpen}
              tone="open"
              href={localized('/planning/panchang')}
            />
            <Tile
              art="names"
              title={c.namesTitle}
              description={c.moreNamesTileDescription}
              status={c.namesNew}
              tone="open"
              href={namesHref}
            />
            <Tile
              art="reports"
              title={c.moreReports}
              description={c.moreReportsDescription}
              status={c.moreOpen}
              tone="open"
              href={localized('/more/reports')}
            />
            <Tile
              art="learn"
              title={c.moreLearn}
              description={c.moreLearnDescription}
              status={c.moreOpen}
              tone="open"
              href={localized('/more/learn')}
            />
            <Tile
              art="festivals"
              title={c.moreFestivals}
              description={c.moreFestivalsDescription}
              status={c.moreOpen}
              tone="open"
              href={localized('/planning/festivals')}
            />
          </div>
        </section>

        <section aria-labelledby="more-systems">
          <div className="more-section-heading">
            <h2 id="more-systems">{c.moreOtherSystems}</h2>
            <span className="more-description">{c.morePhaseOne}</span>
          </div>
          <div className="more-grid">
            {systems.map((tile) => (
              <Tile
                key={tile.art}
                {...tile}
                status={c.morePhaseOne}
                tone="phase"
                href={localized('/more/reports/' + tile.art)}
              />
            ))}
          </div>
          <p className="more-systems-note more-description">
            {c.moreSystemsNote}
          </p>
        </section>

        <Preferences locale={locale} pendingLocale={pendingLocale} changeLocale={changeLocale} />
        <a className="more-support-row" href={localized('/practices')}>
          <span className="more-support-copy"><strong>{c.practiceTitle}</strong></span><GlyphIcon name="chev" size={16} />
        </a>
        <section aria-labelledby="more-support">
          <h2 className="more-section-heading" id="more-support">
            {c.moreSupport}
          </h2>
          <div className="more-support-card">
            <button type="button" className="more-support-row" onClick={() => setSheet(c.moreHelp)}>
              <span className="more-support-icon more-help-icon">
                <GlyphIcon name="help" size={19} />
              </span>
              <span className="more-support-copy">
                <strong>{c.moreHelp}</strong>
                <span className="more-description">
                  {c.moreHelpDescription}
                </span>
              </span>
              <GlyphIcon name="chev" size={16} />
            </button>
            <button
              className="more-support-row"
              type="button"
              onClick={() => setSheet(c.moreAbout)}
            >
              <span className="more-support-icon more-about-icon">
                <AboutArt />
              </span>
              <span className="more-support-copy">
                <strong>{c.moreAbout}</strong>
                <span className="more-description">
                  {versionLabel(locale)}
                </span>
              </span>
              <GlyphIcon name="chev" size={16} />
            </button>
          </div>
        </section>

        <footer className="more-footer">{c.footer}</footer>
      </div>
      <BottomNav
        floating
        active="more"
        hrefs={hrefs}
        labels={labels}
        label={c.navigation}
      />
      <Sheet
        open={!!sheet}
        title={sheet}
        onClose={() => setSheet('')}
        closeLabel={c.closeSheet}
      >
        {sheet === c.moreAbout && <>
          <p>{c.moreLaneAbout}</p>
          <p>{versionLabel(locale)}</p>
        </>}
        {sheet === c.moreHelp && <>
          <p>{c.moreLaneHelp}</p>
          <a href={localized('/more/me')}>{c.meTitle}</a>
          <FeedbackForm locale={locale} />
        </>}
      </Sheet>
    </main>
  );
}
