'use client';

import { useState, type ComponentProps } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, Card, GlyphIcon } from '@bhava360/ui';
import type { DecisionResponse } from '../../../../api/src/consumer/decisions';
import { PlanningFeedState, PlanningProfileSwitch, usePlanningProfile } from '../live-profile';
import { Hub, NumberCheck, Orb } from './screens';
import { LiveCity } from './city/live';
import { HouseCheck, HouseResult } from './house/view';
import { DeliveryDays } from './vehicle/delivery';

const root = '/planning/decisions';
const titles = {
  hub: 'planningDecisions',
  city: 'planningCityCheck',
  house: 'planningHouseCheck',
  result: 'planningHouseResult',
  vehicle: 'planningVehicleCheck',
  mobile: 'decisionsMobileTitle',
} as const;
const endpoint = () => 'decisions';

export function Decisions({ locale, screen }: { locale: Locale; screen: keyof typeof titles }) {
  const c = catalogue(locale);
  const copy = decisionsPremiumCatalogue(locale);
  const params = useSearchParams();
  const live = usePlanningProfile<DecisionResponse>(locale, endpoint, screen === 'city' ? 'city-profile' : null);
  const [citySelection, setCitySelection] = useState<ComponentProps<typeof LiveCity>['selection']>();
  const [switchOpen, setSwitchOpen] = useState(false);
  const profile = live.profiles.find(person => person.id === live.active);
  function href(path: string, query = new URLSearchParams()) {
    if (params.has('lang')) query.set('lang', locale);
    return path + (query.size ? '?' + query : '');
  }
  const datesHref = (activity: string) => href('/planning/dates/range', new URLSearchParams({ activity }));
  const access = live.data?.feed.access;
  const back = screen === 'hub' || screen === 'city' ? '/planning' : screen === 'result' ? root + '/house' : root;

  return (
    <main className="phone-shell decisions-shell" lang={locale}>
      <header className="decisions-header">
        <a href={href(back)} aria-label={c.dsBack}>
          <GlyphIcon name="back" size={24} />
        </a>
        <h1>{c[titles[screen]]}</h1>
        <Orb />
      </header>
      <div className="decisions-content">
        {profile && <button type="button" className="decisions-panel decisions-row decisions-profile"
          onClick={() => setSwitchOpen(true)} aria-label={c.dsSwitch + ' ' + profile.name}>
          <GlyphIcon name="chart" size={19} /><strong>{profile.name}</strong><GlyphIcon name="down" size={16} />
        </button>}
        <PlanningFeedState locale={locale} live={live} />
        {screen === 'city' && live.active && <LiveCity key={live.active} locale={locale}
          profileId={live.active} datesHref={href('/planning/dates')}
          selection={citySelection} setSelection={setCitySelection} />}
        {screen === 'hub' && <Hub key={live.active} locale={locale} href={href} datesHref={datesHref} access={access} profileId={live.active} />}
        {screen === 'house' && <HouseCheck key={live.active} locale={locale} resultHref={href(root + '/house/result')} />}
        {screen === 'result' && <HouseResult locale={locale} datesHref={datesHref('griha-pravesha')} />}
        {screen === 'vehicle' && <div className="decisions-cards">
          <Card title={c.planningVehicleBrand}>
            <p>{c.planningVehicleBrandDetail}</p>
            <a className="decisions-action" href={href('/more/brands/cars')}>{c.planningVehicleBrandLink}</a>
          </Card>
          <Card title={c.planningVehicleDay}>
            <p>{c.planningVehicleDayDetail}</p>
            {profile ? <DeliveryDays key={profile.id} profileId={profile.id} locale={locale} /> : <p>{c.comingSoon}</p>}
            <a className="decisions-action" href={datesHref('vehicle-purchase')}>{c.datesTitle}</a>
          </Card>
        </div>}
        {(screen === 'mobile' || screen === 'vehicle') && (access === 'enabled' && live.active
          ? <NumberCheck key={live.active} locale={locale} kind={screen} profileId={live.active} />
          : access && <section className="decisions-panel"><p>{access === 'off' ? copy.dpNumberOff : copy.dpReview}</p>
              <a className="decisions-action" href={href('/planning/dates')}>{c.datesTitle}</a>
            </section>)}
        {screen === 'mobile' && <p className="decisions-intro">{c.planningMobileNote}</p>}
        <footer>{c.footer}</footer>
      </div>
      <PlanningProfileSwitch locale={locale} live={live} open={switchOpen} close={() => setSwitchOpen(false)} />
      <BottomNav active="planning" floating label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />
    </main>
  );
}
