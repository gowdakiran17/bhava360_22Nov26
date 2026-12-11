'use client';

import { useCallback } from 'react';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { AIText } from '@bhava360/ui';
import { PlanningFeedState, usePlanningProfile } from '../../planning/live-profile';
import { premiumDisplay, premiumEndpoint, type PremiumFeed } from './feed';
import { Storefront } from './storefront';

export function LiveStorefront({ screen, locale }: { screen: 'hub' | 'preview'; locale: Locale }) {
  const c = catalogue(locale);
  const path = useCallback(() => premiumEndpoint(screen, locale), [screen, locale]);
  const live = usePlanningProfile<PremiumFeed>(locale, path, screen === 'preview' ? 'premium:year-ahead:2027' : null);
  const display = premiumDisplay(live.data, locale);
  const summary = display?.kind === 'year' ? display.summary : undefined;
  const account = <>
    <PlanningFeedState locale={locale} live={live} />
    {live.active && <div className="premium-profile">
      {live.profiles.length > 1 ? <label>{c.settingsProfiles}{' '}
        <select value={live.active} onChange={event => void live.select(event.target.value)}>
          {live.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
        </select>
      </label> : <span>{live.profiles.find(profile => profile.id === live.active)?.name}</span>}
    </div>}
  </>;
  const example = screen === 'preview' && ['ready', 'empty', 'error'].includes(live.status)
    ? <p>{accountPremiumCopy[locale]['premium-preview.example']}</p>
    : undefined;
  const reading = summary?.lines.length
    ? summary.ai
      ? <AIText label={c.aiBadge}>{summary.lines.join(' ')}</AIText>
      : <p>{summary.lines.join(' ')}</p>
    : example;
  return <Storefront screen={screen} locale={locale} live account={account} reading={reading} />;
}
