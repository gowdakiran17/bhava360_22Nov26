import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Card, Chip } from '@bhava360/ui';

const directions = [
  'chartNorth', 'decisionsNE', 'decisionsE', 'decisionsSE',
  'chartSouth', 'decisionsSW', 'decisionsW', 'decisionsNW',
] as const;

export function HouseCheck({ locale, resultHref }: { locale: Locale; resultHref: string }) {
  const c = catalogue(locale);
  const [facing, setFacing] = useState<(typeof directions)[number]>();
  return <div className="decisions-cards">
    <Card title={c.planningHouseDoor}>
      <div className="decisions-actions">
        {directions.map(direction => <Chip key={direction} selected={direction === facing}
          onClick={() => setFacing(direction)}>{c[direction]}</Chip>)}
      </div>
    </Card>
    <label className="decisions-field">{c.decisionsHouseNumber}<input maxLength={24} autoComplete="off" /></label>
    <label className="decisions-field">{c.planningHouseMonth}<input type="month" /></label>
    <p>{c.comingSoon}</p>
    <a className="decisions-action decisions-primary" href={resultHref}>{c.planningHouseSubmit}</a>
  </div>;
}

export function HouseResult({ locale, datesHref }: { locale: Locale; datesHref: string }) {
  const c = catalogue(locale);
  return <div className="decisions-cards">
    <Card title={c.planningHouseResult}><p>{c.comingSoon}</p></Card>
    <Card title={c.planningHouseDates}>
      <a className="decisions-action" href={datesHref}>{c.decisionsFind}</a>
    </Card>
    <small>{c.planningHouseNote}</small>
  </div>;
}
