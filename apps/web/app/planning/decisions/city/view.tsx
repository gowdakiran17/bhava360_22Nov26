import { catalogue, type Locale } from '@bhava360/i18n';
import { Card } from '@bhava360/ui';
import type { ReactNode } from 'react';

export type CityReading = {
  city: string;
  name: string;
  withholdBirthTime: boolean;
  sameSign?: string;
  steadyWork?: boolean;
  reading: readonly string[];
};

export function CityView({ locale, input, result, datesHref }: {
  locale: Locale;
  input: ReactNode;
  result?: CityReading;
  datesHref: string;
}) {
  const c = catalogue(locale);
  const title = result && c.planningCityFor.replace(/\{(city|name)\}/g,
    (_, field: 'city' | 'name') => result[field]);
  return <div className="city-check">
    {input}
    <Card>
      <h2>{title ?? c.planningCityCheck}</h2>
      {result?.withholdBirthTime
        ? <a href={'/more/me?lang=' + locale}>{c.homeV13AddTime}</a>
        : result && (result.sameSign || result.reading.length)
          ? <>
            {result.steadyWork && <p>{c.planningCitySteady}</p>}
            {result.sameSign && <p>{c.planningCitySameSign.replace('{sign}', result.sameSign)}</p>}
            {result.reading.map(line => <p key={line}>{line}</p>)}
          </>
          : <p>{c.readingMissing}</p>}
    </Card>
    <a className="city-moving-link" href={datesHref}>{c.planningCityMovingDate}</a>
  </div>;
}
