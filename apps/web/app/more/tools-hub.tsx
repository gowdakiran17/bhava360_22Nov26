'use client';

import { useState } from 'react';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Sheet } from '@bhava360/ui';
import { FeedbackForm, Preferences, ProfileLink } from './more';
import { AccountStatus } from './account-status';
import type { AccountStatus as StatusValue } from './account';
import { ToolsShell, toolsHref } from './tools-shell';

export function toolsMenu(locale: Locale, count?: number) {
  const c = catalogue(locale);
  return {
    tiles: [
      [c.moreCompatibility, c.toolsMatchParts, '/more/compatibility'],
      [c.toolsBrands, c.toolsBrandsSubtitle, '/more/brands'],
      [c.compatNumerology, c.toolsNumbers, '/more/reports/numerology'],
      [c.compatWestern, c.toolsSunView, '/more/reports/western'],
      [c.namesTitle, c.toolsStarSounds, '/more/baby-names?view=sounds'],
      [c.toolsPractices, c.toolsOptional, '/#home-practices'],
    ],
    rows: [
      [c.meReports, c.toolsLonger, '/more/reports'],
      [c.toolsFamily, count === undefined ? '' : c.toolsProfiles.replace('{count}', new Intl.NumberFormat(locale).format(count)), '/more/me/family'],
      [c.toolsNameCheck, c.toolsNameSubtitle, '/more/name-check'],
      [c.toolsLearn, c.toolsPlainWords, '/more/learn'],
      [decisionsPremiumCatalogue(locale).dpPremium, c.toolsSamplePlans, '/more/premium'],
      [c.toolsSettings, c.toolsSettingsSubtitle, '/more/me'],
    ],
  };
}

export function ToolsHub({ name, locale, count, status, retry, pendingLocale, changeLocale }: {
  pendingLocale?: Locale; changeLocale?: (locale: Locale) => void;
  name?: string; locale: Locale; count?: number; status: StatusValue; retry: () => void;
}) {
  const c = catalogue(locale);
  const menu = toolsMenu(locale, count);
  const [help, setHelp] = useState(false);
  return <ToolsShell title={c.navMore} locale={locale}>
    {name && status === 'ready' && <ProfileLink locale={locale} name={name} href={toolsHref('/more/me', locale)} />}
    <AccountStatus status={status} locale={locale} retry={retry} />
    <div className="more-grid">
      {menu.tiles.map(([title, subtitle, path]) => <a className="tools-tile" key={path} href={toolsHref(path, locale)}>
        <strong>{title}</strong><span className="more-description">{subtitle}</span>
      </a>)}
    </div>
    <div className="more-support-card tools-list">
      {menu.rows.map(([title, subtitle, path]) => <a className="more-support-row" key={path} href={toolsHref(path, locale)}>
        <span className="more-support-copy"><strong>{title}</strong><span className="more-description">{subtitle}</span></span>
        <GlyphIcon name="chev" size={16} />
      </a>)}
      <a className="more-support-row" href={toolsHref('/planning/decisions', locale)}>
        <strong className="more-support-copy">{c.decisionsTitle}</strong><GlyphIcon name="chev" size={16} />
      </a>
      <button className="more-support-row" type="button" onClick={() => setHelp(true)}>
        <strong className="more-support-copy">{c.toolsHelp}</strong><GlyphIcon name="chev" size={16} />
      </button>
    </div>
    {changeLocale && <Preferences locale={locale} pendingLocale={pendingLocale} changeLocale={changeLocale} />}
    <Sheet title={c.toolsHelp} open={help} onClose={() => setHelp(false)} closeLabel={c.closeSheet}>
      <p>{c.moreLaneHelp}</p><a href={toolsHref('/more/me', locale)}>{c.meTitle}</a>
      <FeedbackForm locale={locale} />
    </Sheet>
  </ToolsShell>;
}
