'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import { AreaTile, BottomNav, Card, GlyphIcon } from '@bhava360/ui';
import type { ToolData, ToolView } from '../../../../api/src/consumer/chart-tool-types';
import { ChartOffline } from '../offline';
import { GradePill } from '../grade';
import { chartHref } from '../live-display';
import { chartToolDisplay, chartToolLinks, toolTitle } from './model';
import '../chart.css';
import './tools.css';

export type ChartToolScreenProps = { locale: Locale; preserveLocale?: boolean; date?: string };

export function ToolShell({ title, children, profile, back = '/chart/tools', ...props }: ChartToolScreenProps & {
  title: string; children: ReactNode; profile?: ReactNode; back?: string;
}) {
  const { locale, preserveLocale = false, date } = props;
  const c = catalogue(locale);
  const href = (path: string) => chartHref(path, locale, preserveLocale, date);
  return <main className="phone-shell chart-feed chart-tool-shell" lang={locale}>
    <header className="chart-tool-header">
      <a href={href(back)} aria-label={c.dsBack} onClick={event => {
        if (!document.referrer || new URL(document.referrer).origin !== location.origin || window.history.length < 2) return;
        event.preventDefault();
        window.history.back();
      }}><GlyphIcon name="back" size={23} /></a>
      <h1>{title}</h1>
    </header>
    {profile}
    <div className="chart-content chart-tool-content"><ChartOffline locale={locale} />{children}</div>
    <BottomNav floating active="chart" label={c.navigation}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />
  </main>;
}

export function ToolHub({ period, profile, status, ...props }: ChartToolScreenProps & {
  period?: string; profile?: ReactNode; status?: ReactNode;
}) {
  const { locale, preserveLocale = false, date } = props;
  const t = chartToolsCatalogue(locale);
  const c = catalogue(locale);
  const [query, setQuery] = useState('');
  const matches = (label: string, caption: string) =>
    (label + ' ' + caption).toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale));
  const { tiles, links } = chartToolLinks(locale, period);
  const visibleTiles = tiles.filter(([, label, caption]) => matches(label, caption));
  const visibleLinks = links.filter(([, label, caption]) => matches(label, caption));
  const href = (path: string) => chartHref(path, locale, preserveLocale, date);
  return <ToolShell {...props} title={t.toolsTitle} back="/chart" profile={profile}>
    <input type="search" className="chart-tool-search" aria-label={t.search} placeholder={t.search}
      value={query} onChange={event => setQuery(event.target.value)} />
    {status}
    {!!visibleTiles.length && <div className="chart-tool-tiles">
      {visibleTiles.map(([path, label, caption, area]) => <a key={path} href={href(path)} aria-label={label}>
        <AreaTile areaKey={area} label={label}>{caption}</AreaTile>
      </a>)}
    </div>}
    {!!visibleLinks.length && <Card><ul className="chart-tool-list">
      {visibleLinks.map(([path, label, caption]) => <li key={path}>
        <a href={href(path)}>
          <span><strong>{label}</strong>{caption && <small>{caption}</small>}</span>
          <GlyphIcon name="chev" size={16} />
        </a>
      </li>)}
    </ul></Card>}
    {!visibleLinks.length && !visibleTiles.length && <p>{c.dsEmpty}</p>}
  </ToolShell>;
}

const grades = { supported: 'chartStrong', steady: 'steady', lighter: 'takeCare' } as const;

export function ToolScreen({ view, rows, missingBirthTime, profile, status, ...props }: ChartToolScreenProps & {
  view: ToolView; rows?: ToolData[ToolView]; missingBirthTime?: boolean; profile?: ReactNode; status?: ReactNode;
}) {
  const { locale, preserveLocale = false, date } = props;
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const display = chartToolDisplay(view, rows ?? [], locale);
  const content = display.rows.map(row => <li key={row.key}>
    <div><h2>{row.title}</h2>{row.line && <p>{row.line}</p>}</div>
    {row.label && row.tone && <GradePill c={c} label={row.label} grade={grades[row.tone]} />}
  </li>);
  return <ToolShell {...props} title={toolTitle(view, locale)} profile={profile}>
    {display.intro && <p>{display.intro}</p>}
    {status}
    {missingBirthTime && <a className="chart-link" href={chartHref('/more/me/family', locale, preserveLocale)}>{c.chartAddBirthTime}</a>}
    {rows && (content.length
      ? view === 'reading'
        ? <ul className="chart-tool-list chart-tool-reading">{content.map(item => <li key={item.key}><Card>{item.props.children}</Card></li>)}</ul>
        : <Card><ul className="chart-tool-list">{content}</ul></Card>
      : <Card><p>{c.chartReadingUnavailable}</p></Card>)}
    {display.practice && <Card><h2>{display.practice.title}</h2><p>{display.practice.line}</p></Card>}
    {display.foot && <small>{display.foot}</small>}
    {view === 'ashtakavarga' && <a className="chart-link" href={chartHref('/chart/transits', locale, preserveLocale, date)}>{c.homeV13Transits}</a>}
    {view === 'reading' && <a className="chart-link" href={chartHref('/chart/planets', locale, preserveLocale, date)}>{t.seePlanets}</a>}
  </ToolShell>;
}
