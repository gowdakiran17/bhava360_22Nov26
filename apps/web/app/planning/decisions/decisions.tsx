'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { Hub, House, HouseResult, NumberCheck, Orb, type DecisionContext } from './screens';

const root = '/planning/decisions';
const titles = {
  hub: 'Title',
  house: 'HouseTitle',
  result: 'HouseTitle',
  vehicle: 'VehicleTitle',
  mobile: 'MobileTitle',
} as const;

export function Decisions({ locale, screen }: { locale: Locale; screen: keyof typeof titles }) {
  const c = catalogue(locale);
  const params = useSearchParams();
  const [sheet, setSheet] = useState('');
  const localize = (path: string) => path + (params.has('lang') ? '?lang=' + locale : '');
  const context: DecisionContext = {
    t: (key) => c[`decisions${key}`],
    soon: setSheet,
    route: (path = '') => localize(root + path),
    datesHref: localize('/planning/dates'),
    comingSoon: c.comingSoon,
  };

  return (
    <main className="phone-shell decisions-shell" lang={locale}>
      <header className="decisions-header">
        <a href={screen === 'hub' ? localize('/planning') : context.route()} aria-label={c.dsBack}>
          <GlyphIcon name="back" size={24} />
        </a>
        <h1>{context.t(titles[screen])}</h1>
        <Orb />
      </header>
      <div className="decisions-content">
        {screen === 'hub' && <Hub {...context} />}
        {screen === 'house' && <House {...context} />}
        {screen === 'result' && <HouseResult {...context} />}
        {(screen === 'mobile' || screen === 'vehicle') && <NumberCheck {...context} mobile={screen === 'mobile'} />}
        <footer>{c.footer} {c.decisionsFixture}</footer>
      </div>
      <BottomNav
        active="planning"
        floating
        label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
        hrefs={{
          home: localize('/'),
          chart: localize('/chart'),
          planning: localize('/planning'),
          ask: localize('/ask'),
          more: localize('/more'),
        }}
      />
      <Sheet open={Boolean(sheet)} title={sheet} closeLabel={c.closeSheet} onClose={() => setSheet('')}>
        <p>{c.comingSoon}</p>
      </Sheet>
    </main>
  );
}
