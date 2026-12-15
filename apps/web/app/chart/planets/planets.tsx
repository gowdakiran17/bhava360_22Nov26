'use client';

import { useState } from 'react';
import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import { Card, GlyphIcon, Sheet } from '@bhava360/ui';
import type { ChartDetailsDTO } from '../../../../api/src/consumer/chart-details';
import { liveChartDetails, type ChartDetailsDisplay } from '../details/display';
import { GradePill } from '../grade';
import { chartHref } from '../live-display';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { ordinal } from '../model';
import { ToolShell } from '../tools/screens';
import './planets.css';

const grades = { Supportive: 'chartStrong', Steady: 'steady', 'Take care': 'takeCare' } as const;

export function Planets({ locale, preserveLocale = false, date }: {
  locale: Locale; preserveLocale?: boolean; date?: string;
}) {
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const live = useChartFeed<ChartDetailsDTO, ChartDetailsDisplay | null>(
    'chart?' + new URLSearchParams({ view: 'details', lang: locale, ...(date && { date }) }),
    locale, liveChartDetails,
  );
  const [selected, select] = useState<{ key: string; profile: string | null }>();
  const planet = selected?.profile === live.active ? live.data?.planets.find(p => p.key === selected?.key) : undefined;
  const title = c.moreLanePlanets;
  return <ToolShell locale={locale} preserveLocale={preserveLocale} date={date} title={title} back="/chart"
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}>
    {!live.data ? <ChartFeedStatus locale={locale} title={title} {...live} />
      : <Card><ul className="chart-tool-list">
        {live.data.planets.map(p => <li key={p.key}>
          <button type="button" className="planets-open" aria-haspopup="dialog" onClick={() => select({ key: p.key, profile: live.active })}>
            <span>
              <strong>{[p.name, p.signLabel, p.house && ordinal(c, p.house)].filter(Boolean).join(' · ')}</strong>
              <small>{[p.houseLine ?? p.signLine ?? c.homeV15Unavailable, p.star, p.retrograde && c.chartLiveRetrograde].filter(Boolean).join(' · ')}</small>
            </span>
            {p.tone && <GradePill c={c} grade={grades[p.tone]} label={p.tone === 'Take care' ? t.modest : undefined} />}
            <GlyphIcon name="chev" size={16} />
          </button>
        </li>)}
      </ul></Card>}
    {live.data && !live.data.houses.length && <a className="chart-link"
      href={chartHref('/more/me/family', locale, preserveLocale)}>{c.chartAddBirthTime}</a>}
    <Sheet open={Boolean(planet)} title={planet?.name ?? title} onClose={() => select(undefined)} closeLabel={c.closeSheet}>
      {planet && <>
        <div className="chart-chips">
          {planet.dignity && <span className="chip">{t[planet.dignity]}</span>}
          {planet.house && <span className="chip">{planet.houseLabel}</span>}
          <span className="chip">{planet.signLabel}</span>
        </div>
        <p>{planet.houseLine ?? planet.signLine ?? c.homeV15Unavailable}</p>
        <dl className="planet-detail-facts">
          {!!live.data?.houses.length && <div><dt>{t.rules}</dt><dd>{new Intl.ListFormat(locale)
            .format(live.data.houses.filter(h => h.ruler === planet.name).map(h => h.name)) || '—'}</dd></div>}
          <div><dt>{t.star}</dt><dd>{planet.star}</dd></div>
          <div><dt>{c.mePeriod}</dt><dd>{planet.periodLabel ?? c.homeV15Unavailable}</dd></div>
        </dl>
        {planet.periodLabel && <a className="chart-link" href={chartHref('/chart/dasha/period', locale, preserveLocale, date)}>
          {t.seePeriod.replace('{planet}', planet.name)}
        </a>}
      </>}
    </Sheet>
  </ToolShell>;
}
