'use client';

import { catalogue, chartToolsCatalogue } from '@bhava360/i18n';
import type { ChartDTO } from '../../../../api/src/consumer/chart';
import type { ChartToolDTO, ToolView } from '../../../../api/src/consumer/chart-tool-types';
import { chartDate, chartHref } from '../live-display';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { toolTitle } from './model';
import { ToolHub, ToolScreen, type ChartToolScreenProps } from './screens';

function ToolStatus({ locale, live, title }: Pick<ChartToolScreenProps, 'locale'> & {
  live: ReturnType<typeof useChartFeed<ChartToolDTO | ChartDTO>>; title: string;
}) {
  const c = catalogue(locale);
  if (!live.active && !live.signedOut && live.status === 'empty') {
    return <a className="chart-link" href={chartHref('/more/me/family', locale, true)}>{c.addProfile}</a>;
  }
  return <ChartFeedStatus locale={locale} title={title} {...live} emptyLabel={c.chartReadingUnavailable} />;
}

export function LiveTool({ view, ...props }: ChartToolScreenProps & { view: ToolView }) {
  const { locale, date } = props;
  const live = useChartFeed<ChartToolDTO>('chart?' + new URLSearchParams({
    view, lang: locale, ...(date && { date }),
  }), locale);
  const feed = live.data?.feed;
  return <ToolScreen {...props} view={view} rows={feed?.rows} missingBirthTime={feed?.missingBirthTime}
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}
    status={!feed && <ToolStatus locale={locale} live={live} title={toolTitle(view, locale)} />} />;
}

export function LiveToolHub(props: ChartToolScreenProps) {
  const { locale, date } = props;
  const t = chartToolsCatalogue(locale);
  const c = catalogue(locale);
  const live = useChartFeed<ChartDTO>('chart?' + new URLSearchParams({ lang: locale, ...(date && { date }) }), locale);
  const current = live.data?.chart?.periods.find(row => row.current);
  const period = current?.lord && live.data ? t.periodUntil.replace('{planet}', current.lord)
    .replace('{date}', chartDate(locale, live.data.timeZone, current.end, { month: 'short', year: 'numeric' })) : undefined;
  return <ToolHub {...props} period={period}
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}
    status={live.status !== 'ready' ? <ToolStatus locale={locale} live={live} title={t.toolsTitle} />
      : !live.data?.chart?.lagna && <a className="chart-link" href={chartHref('/more/me/family', locale, true)}>{c.chartAddBirthTime}</a>} />;
}
