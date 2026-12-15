'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Card, GlyphIcon, Sheet } from '@bhava360/ui';
import { Ask } from './ask';
import './today.css';

type Tone = 'Supportive' | 'Steady' | 'Take care';
export type WindowRow = {
  id: string;
  time: string;
  title: string;
  detail?: string;
  tone?: Tone;
  current?: boolean;
  past?: boolean;
  best?: boolean;
  range?: [number, number];
};
export type TodayModel = {
  chips?: string[];
  week?: { date: string; day: string; number: string; tone?: Tone; keyDate?: boolean; today?: boolean }[];
  day?: { tone?: Tone; verdict?: string; ai?: string; moon?: string; star?: string; areas?: { label: string; tone: Tone }[]; why?: string };
  times?: { rows: WindowRow[]; full: WindowRow[]; bands?: WindowRow[]; rise: string; set: string; now?: number; note?: string; past?: string; detail?: string };
  sky?: { star?: string; favour?: string; easy?: string; tiles: { label: string; title: string; detail?: string }[] };
  periods?: { label: string; title: string; date?: string; progress?: number; detail?: string }[];
  unknownPeriod?: boolean;
  shifts?: { icon: string; title: string; detail?: string; dates: string[] }[];
  upcoming?: { date: string; title: string; detail?: string; personal?: boolean }[];
  prompts?: string[];
};

export function HeroChips({ chips }: { chips?: string[] }) {
  return chips?.length ? <span className="today-hero-chips">{chips.map(chip => <span key={chip}>{chip}</span>)}</span> : null;
}

export function TodaySections({ locale, model, retry, sheetOpen = false }: {
  locale: Locale;
  model: TodayModel;
  retry?: () => void;
  sheetOpen?: boolean;
}) {
  const c = catalogue(locale);
  const [sheet, setSheet] = useState(sheetOpen);
  const missing = <p className="today-missing">{c.homeV15Unavailable}</p>;
  const link = (path: string) => path + (path.includes('?') ? '&' : '?') + 'lang=' + locale;
  const toneLabel = (tone: Tone) => tone === 'Supportive' ? c.supportive : tone === 'Steady' ? c.steady : c.panLiveTakeCare;
  const pill = (tone: Tone) => <span className="today-pill" data-tone={tone}>{toneLabel(tone)}</span>;
  function block(id: string, title: string, content?: ReactNode, action?: ReactNode, inside = false) {
    const heading = <header className="today-heading"><h2>{title}</h2>{action}</header>;
    return <section id={'home-' + id} className={'today-section today-' + id}>
      {!inside && heading}
      <Card>{inside && heading}{content ?? missing}
        {retry && <button className="today-action" onClick={retry}>{c.homeLiveRetry}</button>}
      </Card>
    </section>;
  }
  function action(title: string, path: string) {
    return <a className="today-action" href={link(path)}>{title} <span aria-hidden="true">›</span></a>;
  }
  function track(times: NonNullable<TodayModel['times']>) {
    return <div className="today-track">
      <div className="today-track-line" aria-hidden="true">
        {(times.bands ?? times.full).map(row => row.range && <span key={row.id} data-tone={row.tone} data-best={row.best}
          style={{ left: row.range[0] + '%', width: (row.range[1] - row.range[0]) + '%' }} />)}
        {times.now != null && <i style={{ left: times.now + '%' }} />}
      </div>
      <div className="today-track-labels"><span>☀ {times.rise}</span><span>{c.homeV13Noon}</span><span>{times.set} ☾</span></div>
    </div>;
  }
  function rows(items: WindowRow[], full = false) {
    return <ul className="today-windows">{items.map(row => <li key={row.id} data-current={row.current} data-past={row.past}>
      <strong>{!full && row.current && <small className="today-now">{c.homeV13Now}</small>}{row.time}</strong>
      <div>{full && row.current && <small className="today-now">{c.homeV13Now}</small>} <b>{row.title}</b>
        {row.detail && <span>{full ? ' · ' : <br />}{row.detail}</span>}</div>
      {!full && (row.best ? <span className="today-pill today-best">{c.homeV13Best}</span> : row.tone && pill(row.tone))}
    </li>)}</ul>;
  }
  const { day, week, times, sky, periods, shifts, upcoming, prompts } = model;
  return <div className="today-content">
    <section id="home-week" aria-label={c.homeTabWeek}>
      {week?.length ? <>
        <div className="today-week-strip">{week.map(item => <a key={item.date} href={link('/planning?view=week&date=' + item.date)}
          aria-current={item.today ? 'date' : undefined}>
          {item.keyDate && <i className="today-key-date" />}<small>{item.day}</small><b>{item.number}</b>
          {item.tone && <i className="today-dot" data-tone={item.tone} />}
          <span className="sr-only">{ [item.tone && toneLabel(item.tone), item.keyDate && c.homeV13KeyDate].filter(Boolean).join(', ') }</span>
        </a>)}</div>
        <div className="today-legend">{(['Supportive', 'Steady', 'Take care'] as const).map(tone =>
          <span key={tone}><i className="today-dot" data-tone={tone} />{toneLabel(tone)}</span>
        )}<span><i className="today-dot today-key-date" />{c.homeV13KeyDate}</span></div>
      </> : <Card>{missing}{retry && <button onClick={retry}>{c.homeLiveRetry}</button>}</Card>}
    </section>
    {block('period', c.homeV13Day, day && <>
      {day.verdict ? <h3>{day.verdict}</h3> : missing}
      {day.ai && <p className="today-ai"><AIBadge label={c.aiBadge} /> {day.ai}</p>}
      <dl className="today-person"><div><dt>{c.homeV13Moon}</dt><dd>{day.moon ?? c.homeV15Unavailable}</dd></div>
        <div><dt>{c.homeV13Star}</dt><dd>{day.star ?? c.homeV15Unavailable}</dd></div></dl>
      {day.areas?.length ? <div className="today-area-chips">{day.areas.map(area =>
        <span key={area.label} className="today-pill" data-tone={area.tone}><b>{area.label}</b> {toneLabel(area.tone)}</span>)}</div> : missing}
      {day.why && <details><summary>{c.homeV13Why}</summary><p>{day.why}</p></details>}
    </>, day?.tone && pill(day.tone), true)}
    {block('times', c.homeV13RightNow, times && <>
      {track(times)}{rows(times.rows)}
      {times.note && <p className="today-start"><b>{c.homeV13NewStart}</b> {times.note}</p>}
      <div className="today-times-footer"><span>{times.past}</span>
        <button className="today-action" onClick={() => setSheet(true)}>{c.homeFullDay} <span aria-hidden="true">›</span></button></div>
    </>)}
    {block('sky', c.homeV13Sky, sky && <>
      <div className="today-star"><span aria-hidden="true" className="today-moon-art" />
        <div><small>{c.homeV13MoonStar}</small><h3>{sky.star ?? c.homeV15Unavailable}</h3></div></div>
      <p><b>{c.homeV13Favour}</b> {sky.favour ?? c.homeV15Unavailable}</p><p><b>{c.homeV13Easy}</b> {sky.easy ?? c.homeV15Unavailable}</p>
      <div className="today-tiles">{sky.tiles.map(tile => <div key={tile.label}><small>{tile.label}</small>
        <strong>{tile.title}</strong><span>{tile.detail}</span></div>)}</div>
    </>, action(c.panTitle, '/planning/panchang'))}
    {block('life', c.homeV13Period, model.unknownPeriod ? <div className="today-add-time">
      <strong>{c.homeV13PeriodNeedsTime}</strong><p>{c.homeV13AddTimeDetail}</p>{action(c.homeV13AddTime, '/more/me/family?manage=1')}
    </div> : periods?.length ? periods.map(period => <div className="today-chapter" key={period.label}>
      <header><div><small>{period.label}</small> <b>{period.title}</b></div><span>{period.date}</span></header>
      {period.progress != null && <div className="today-progress" aria-hidden="true"><i style={{ width: period.progress + '%' }} /></div>}
      {period.detail && <p>{period.detail}</p>}
    </div>) : undefined, !model.unknownPeriod && action(c.homeV13Timeline, '/chart/dasha'))}
    {block('shifts', c.homeV13Shifts, shifts?.length ? shifts.map(shift => <div className="today-shift" key={shift.icon}>
      <span aria-hidden="true">{shift.icon}</span><div><strong>{shift.title}</strong>
        {shift.detail && <p>{shift.detail}</p>}<div className="today-date-pills">{shift.dates.map(date => <span key={date}>{date}</span>)}</div>
      </div></div>) : undefined, action(c.homeV13Transits, '/chart/transits'))}
    {block('ahead', c.homeV13ComingUp, upcoming?.length ? upcoming.map(item => <div className="today-upcoming" key={item.date + item.title}>
      <time dateTime={item.date}><small>{new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(item.date))}</small>
        <b>{new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: 'UTC' }).format(new Date(item.date))}</b></time>
      <div><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}</div>{item.personal && <small className="today-pill">{c.homeV13ForYou}</small>}
    </div>) : undefined, action(c.homeV13Planner, '/planning'))}
    {block('ask', c.homeV13Explore, <><Ask locale={locale} href={link('/ask')} prompts={prompts ?? []} compact />
      </>)}
    <div className="today-shortcuts">{([
      ['chart', c.homeV13Chart, '/chart'], ['sun', c.panTitle, '/planning/panchang'],
      ['calday', c.homeV13Planner, '/planning'], ['heart', c.homeV13Match, '/more/compatibility'],
    ] as const).map(([icon, label, href]) => <a key={href} href={link(href)}><GlyphIcon name={icon} size={20} />{label}</a>)}</div>
    <div className="today-sheet"><Sheet open={sheet && !!times} title={c.homeV13FullDay} closeLabel={c.homeV13Done} onClose={() => setSheet(false)}>
      {times && <><p>{times.detail}</p><Card>{track(times)}{rows(times.full, true)}</Card></>}
    </Sheet></div>
  </div>;
}
