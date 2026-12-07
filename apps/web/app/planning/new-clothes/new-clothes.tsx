'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, EmptyState, GlyphIcon, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import { SignInCard } from '../../signin/sign-in-card';
import { CompactPanchang } from './compact';
import { ClothesPlan } from './plan';
import type { CompactDisplay, PlanDisplay } from './display';
import './new-clothes.css';

type View = { view: 'plan'; content: PlanDisplay } | { view: 'good' | 'maybe'; content: CompactDisplay };
type Profile = { id: string; name: string };
type State = 'loading' | 'empty' | 'error' | 'ready';

export function NewClothes({ locale, keepLocale = false, view, content, place, sample, unavailableDay, live }: View & {
  locale: Locale;
  keepLocale?: boolean;
  place: string;
  sample?: boolean;
  unavailableDay?: boolean;
  live?: {
    state: State;
    signedOut?: boolean;
    profiles: Profile[];
    active: string | null;
    select: (id: string) => void;
    retry: () => void;
    calendar?: (reminder: boolean) => void;
    openDay?: (date: string) => void;
    moveDay?: (offset: number) => void;
  };
}) {
  const c = catalogue(locale);
  const [soon, setSoon] = useState(false);
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (sample && unavailableDay) setSoon(true);
  }, [sample, unavailableDay]);
  const openSoon = () => setSoon(true);
  const openProfiles = () => setSwitching(true);
  const plan = view === 'plan';
  const href = (path: string) => keepLocale ? path + '?lang=' + locale : path;
  const title = plan ? c.clothesTitle : sample ? c.panTitle : c.planningClothesWhyDays;
  return (
    <main className="phone-shell clothes-shell" lang={locale} data-clothes-view={view}>
      <header className="clothes-header">
        <a href={href(plan ? '/planning' : sample ? '/more' : '/planning/new-clothes')} aria-label={c.dsBack}>
          <GlyphIcon name="back" size={17} />
        </a>
        <h1>{title}</h1>
      </header>

      <div className="clothes-content">
        {plan && !sample && <p>{c.planningClothesIntro}</p>}
        {live?.signedOut && <SignInCard locale={locale} />}
        {live?.state === 'loading' && <Skeleton label={title} />}
        {live && !live.signedOut && (live.state === 'empty' || live.state === 'error') && (
          <EmptyState title={live.state === 'error' ? c.homeLiveError : live.active ? c.clothesNoWindow : c.clothesNoProfile} />
        )}
        {live?.state === 'error' && (
          <button type="button" className="clothes-secondary" onClick={live.retry}>{c.homeLiveRetry}</button>
        )}
        {live && unavailableDay && live.state === 'ready' && <p role="status">{c.clothesUnavailableDay}</p>}
        {(!live || live.state === 'ready') && (plan
          ? <ClothesPlan c={c} data={content} sample={sample} openSoon={openSoon} openDay={live?.openDay} calendar={live?.calendar} />
          : <CompactPanchang c={c} day={content} planHref={href('/planning/new-clothes')} openSoon={openSoon} moveDay={live?.moveDay} />)}
        {plan && !sample && <a className="clothes-secondary" href={href('/planning/new-clothes/panchang')}>
          {c.planningClothesPanchangLink}
        </a>}
        <footer className="clothes-footer">
          <p>{c.footer}</p>
          <p>{live?.profiles.length ? (
            <span role="button" tabIndex={0} aria-label={place + ' ' + c.dsSwitch} title={c.dsSwitch} aria-haspopup="dialog" onClick={openProfiles}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openProfiles();
                }
              }}>
              {place || c.dsSwitch}
            </span>
          ) : place}</p>
        </footer>
      </div>

      <BottomNav
        floating
        active={plan || !sample ? 'planning' : 'more'}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
      {sample && <Sheet open={soon} title={c.previewUnavailable} closeLabel={c.closeSheet} onClose={() => setSoon(false)}>
        {null}
      </Sheet>}
      {live && <ProfileSwitcher locale={locale} open={switching} profiles={live.profiles} selected={live.active ?? ''}
        onSelect={live.select} onClose={() => setSwitching(false)} />}
    </main>
  );
}
