'use client';

import { useState } from 'react';
import { catalogue, chartToolsCatalogue } from '@bhava360/i18n';
import { Card, Chip } from '@bhava360/ui';
import type { ChartDTO } from '../../../../api/src/consumer/chart';
import { Kundali } from '../kundali';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { presentChart } from '../presentation';
import { ToolShell, type ChartToolScreenProps } from '../tools/screens';

export function DivisionalCharts(props: ChartToolScreenProps) {
  const { locale, date } = props;
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const [division, selectDivision] = useState<'D1' | 'D9' | 'D10' | 'D7' | 'D4'>('D9');
  const live = useChartFeed<ChartDTO>('chart?' + new URLSearchParams({ lang: locale, ...(date && { date }) }), locale);
  const chart = live.data?.chart && live.data ? presentChart(locale, live.data) : null;
  const selected = chart && { D1: chart, D9: chart.navamsa, D10: chart.careerDivision,
    D4: chart.homeDivision, D7: chart.childrenDivision }[division];
  const choices = { D1: c.chartD1, D9: t.marriage, D10: t.career, D7: t.children, D4: t.home };
  return <ToolShell {...props} title={t.divisions}
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}>
    <div className="chart-chips" role="group" aria-label={t.divisions}>
      {(Object.keys(choices) as (keyof typeof choices)[]).map(key =>
        <Chip key={key} selected={key === division} onClick={() => selectDivision(key)}>{choices[key]}</Chip>)}
    </div>
    {!chart ? <ChartFeedStatus locale={locale} title={t.divisions} {...live} />
      : selected
        ? <Kundali c={c} locale={locale} data={chart} selected="" open={() => {}} fixedDivision={division} />
        : <Card><p>{c.chartReadingUnavailable}</p></Card>}
    <Card>
      <h2>{t.whatDivision.replace('{division}', division)}</h2>
      {division === 'D9' && <strong>{t.partnership}</strong>}
      <p>{division === 'D1' ? chart?.identityNote : chart?.missingBirthTime ? c.homeV13AddTime
        : selected && 'text' in selected && selected.text || c.chartReadingUnavailable}</p>
    </Card>
  </ToolShell>;
}
