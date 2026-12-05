'use client';

import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { catalogue, dashaCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import type { DashaDTO } from '../../../../api/src/consumer/dasha';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { chartDate, chartHref } from '../live-display';
import { liveDasha, type DashaDisplay, type Segment } from './display';
import type { DashaSample } from './sample';
import './dasha.css';

type Copy = ReturnType<typeof dashaCatalogue>;
type Icon = ComponentProps<typeof GlyphIcon>['name'];
type Event = { name: string; month: string };
const root = '/chart/dasha';
function lastDay(month: string) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.toISOString().slice(0, 10);
}

function Orb({ decorative = true }: { decorative?: boolean }) {
  return <span className="dasha-orb" aria-hidden="true"
    style={decorative ? undefined : { '--more-orb-core': 'transparent' } as React.CSSProperties} />;
}

function Reading({ c, copy }: { c: Copy; copy?: { text: string | null; aiLine: string | null } }) {
  return <section className="dasha-reading">
    <h2><Orb decorative={Boolean(copy?.aiLine)} />
      <span>{copy?.aiLine ? <>✦ {c.reading}</> : c.liveReading}</span>
    </h2>
    <p>{copy?.text ?? c.soon}</p>
  </section>;
}

function Headline({ label, children }: { label: string; children: ReactNode }) {
  return <section className="dasha-panel dasha-hero"><p className="dasha-label">{label}</p><h2>{children}</h2></section>;
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return <section className="dasha-section">
    <div className="dasha-section-heading"><h2>{title}</h2>{aside && <span>{aside}</span>}</div>
    {children}
  </section>;
}

function Row({ title, note, icon = 'orbit', status, pill, href, action, active, arrow }: {
  title: string; note?: string; icon?: Icon; status?: string; pill?: boolean;
  href?: string; action?: () => void; active?: boolean; arrow?: boolean;
}) {
  const content = <>
    <span className="dasha-icon" data-icon={icon}><GlyphIcon name={icon} size={18} /></span>
    <span><strong>{title}</strong>{note && <small>{note}</small>}</span>
    {status ? <span className={pill ? 'dasha-badge' : 'dasha-status'}>{status}</span>
      : (href || action || arrow) && <GlyphIcon name="chev" size={18} />}
  </>;
  if (href) return <a className="dasha-row" data-active={active} href={href}>{content}</a>;
  if (action) return <button type="button" className="dasha-row" data-active={active} onClick={action}>{content}</button>;
  return <div className="dasha-row" data-active={active}>{content}</div>;
}

function Track({ segments, markers = [] }: {
  segments: ReadonlyArray<Segment>;
  markers?: ReadonlyArray<{ at: number; current?: boolean }>;
}) {
  return <div className="dasha-track" aria-hidden="true">
    {segments.map(({ start, end, active }) =>
      <span className="dasha-segment" key={start} data-active={active} style={{ left: start * 100 + '%', width: (end - start) * 100 + '%' }} />)}
    {markers.map(({ at, current }) =>
      <span className="dasha-marker" key={at} data-current={current} style={{ left: at * 100 + '%' }} />)}
  </div>;
}

function Method({ c }: { c: Copy }) {
  return <div className="dasha-method">
    <Row icon="lockx" title={c.method} status={c.admin} pill />
  </div>;
}

export function Dasha({ locale, preserveLocale = false, view, date: pin, sample }: {
  locale: Locale; preserveLocale?: boolean; view: 'timeline' | 'period' | 'events';
  date?: string; sample?: DashaSample;
}) {
  const c = dashaCatalogue(locale);
  const nav = catalogue(locale);
  const live = useChartFeed<DashaDTO, DashaDisplay | null>(
    sample ? null : 'dasha' + (pin ? '?date=' + encodeURIComponent(pin) : ''),
    locale,
    liveDasha,
  );
  const display = sample?.display ?? live.data;
  const [remind, setRemind] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [detail, setDetail] = useState<{ title: string; note?: string }>();
  const [adding, setAdding] = useState(false);
  const [events, setEvents] = useState<Event[]>(sample?.events ?? []);
  const title = view === 'timeline' ? c.title : view === 'period' ? display?.periodTitle ?? c.main : c.events;
  const href = (path: string) => chartHref(path, locale, preserveLocale, pin, Boolean(sample));
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    chartDate(locale, display?.timeZone ?? 'UTC', value, options);
  const monthYear = (value: string) => format(value, { month: 'short', year: 'numeric' });
  const subSegments = display?.sub.flatMap(p => p.segment ? [p.segment] : []) ?? [];
  const context = display?.headline ?? c.soon;
  const emptyRow: DashaDisplay['sub'][number] = { id: 'empty', lord: c.soon, title: c.soon, note: c.soon, caption: c.soon, current: false };
  const main = display?.main.length ? display.main : [emptyRow];
  const sub = display?.sub.length ? display.sub : [emptyRow];
  const marker = (position: number | undefined, active = true) =>
    active && position !== undefined ? [{ at: position, current: true }] : [];
  function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sample) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const month = String(data.get('month') ?? '');
    if (!name || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    setEvents(previous => [...previous, { name, month }].sort((a, b) => a.month.localeCompare(b.month)));
    setAdding(false);
  }
  const showSoon = (title: string) => setDetail({ title, note: c.soon });

  return <main className="phone-shell dasha-shell" lang={locale}>
    <header className="dasha-header">
      <a href={href(view === 'timeline' ? '/chart' : root)} aria-label={c.back}><GlyphIcon name="back" size={23} /></a>
      <h1>{title}</h1>
      {view === 'timeline' ? <a href={href(root + '/events')} aria-label={c.events}><Orb decorative={Boolean(sample)} /></a>
        : <Orb decorative={Boolean(sample)} />}
    </header>
    <ChartProfile className="dasha-sample" locale={locale} {...live} caption={sample && c.sample} />
    <div className="dasha-content">
      {!display && <ChartFeedStatus locale={locale} title={title} {...live} />}
      {display && view === 'timeline' && <>
        <Headline label={c.now + ' · ' + format(display.today, { day: 'numeric', month: 'short', year: 'numeric' })}>{context}</Headline>
        <Reading c={c} copy={display.overview} />
        <Section title={c.timeline} aside={c.age}>
          <p className="dasha-intro">{sample ? c.timelineIntro : c.liveTimelineIntro}</p>
          <div className="dasha-panel dasha-bars">
            {main.map(({ id, lord, caption, current, segment }) =>
              <div className="dasha-bar" key={id}>
                <span><strong>{lord}</strong><small>{caption}</small></span>
                <Track segments={segment ? [segment] : []} markers={marker(display.mainMarker, current)} />
              </div>)}
            <div className="dasha-axis">{display.axis.map(age => <span key={age}>{age}</span>)}</div>
          </div>
        </Section>
        <Section title={c.mainPeriods}>
          <div className="dasha-panel dasha-list">
            {main.map(({ id, title: label, note, current }) =>
              <Row key={id} title={label} note={note} active={current}
                href={current ? href(root + '/period') : undefined}
                action={current ? undefined : () => setDetail({ title: label, note })} />)}
          </div>
        </Section>
        <Section title={c.next}>
          <div className="dasha-panel">
            <Row icon="clock" title={display.nextTitle} note={display.nextNote}
              href={display.nextId ? href(root + '/period#' + display.nextId) : undefined}
              action={display.nextId ? undefined : () => showSoon(c.next)} />
            <button className="dasha-reminder" type="button" role="switch" aria-checked={Boolean(sample) && remind}
              onClick={() => sample ? setRemind(!remind) : showSoon(c.reminder)}>
              {c.reminder}{!sample && ' · ' + c.soon}<span aria-hidden="true" />
            </button>
          </div>
        </Section>
      </>}
      {display && view === 'period' && <>
        <Headline label={display.periodLabel}>{display.periodHeadline}</Headline>
        <Section title={display.placementsTitle}>
          <div className="dasha-panel dasha-list dasha-placements">
            {display.placements.map((text, index) => <Row key={index} title={text}
              icon={sample && index === 1 ? 'spark' : undefined}
              action={() => sample ? setDetail({ title: text }) : showSoon(text)} />)}
          </div>
        </Section>
        <Section title={c.subPeriods}>
          <div className="dasha-panel dasha-bars">
            {sub.map(({ id, lord, caption, current, segment }) =>
              <div className="dasha-bar" key={id}>
                <span><strong>{lord}</strong><small>{caption}</small></span>
                <Track segments={segment ? [segment] : []} markers={marker(display.subMarker, current)} />
              </div>)}
          </div>
          <div className="dasha-panel dasha-list">
            {sub.map(({ id, title: label, note, current, past }) =>
              <div key={id} id={id}>
                <Row title={label} note={note} status={past ? c.past : current ? c.now : undefined}
                  active={current} pill={current}
                  action={current ? () => setSheet(true) : id === display.nextId ? () => setDetail({ title: label, note }) : undefined} />
              </div>)}
          </div>
        </Section>
        <Method c={c} />
        {sheet && <div className="dasha-dialog dasha-mars">
          <Sheet open onClose={() => setSheet(false)} title={display.finerTitle} closeLabel={c.close}>
            <div className="dasha-sheet-body">
              <Headline label={display.finerLabel}>{display.finerHeadline}</Headline>
              <Reading c={c} copy={display.subReading} />
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.finer}</h3>
                <ul className="dasha-panel dasha-finer">
                  {display.finer.length ? display.finer.map(({ title, dates, current }) =>
                    <li key={title} data-active={current}>
                      <span>{dates}</span><strong>{title}</strong>
                      {current && <span className="dasha-badge">{c.now}</span>}
                    </li>) : <li>{c.soon}</li>}
                </ul>
              </section>
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.try}</h3>
                <ul className="dasha-tries">{display.tries.map((text, index) => <li key={index}>{text}</li>)}</ul>
              </section>
              <section className="dasha-sheet-panel">
                <div className="dasha-tradition"><h3 className="dasha-label">{display.traditionTitle}</h3><span>{c.optional}</span></div>
                <p>{display.tradition}</p>
              </section>
              <Method c={c} />
            </div>
          </Sheet>
        </div>}
      </>}
      {display && view === 'events' && <>
        <p className="dasha-events-intro">{sample ? c.eventsIntro : c.liveEventsIntro}</p>
        <div className="dasha-panel dasha-list">
          {(sample ? events : Array.from({ length: 4 }, () => ({ name: c.soon, month: '' }))).map(({ name, month }, index) => {
            const day = month ? lastDay(month) : null;
            const period = day && sample?.subPeriods.find(([, start, end]) => start <= day && day < end);
            const note = sample ? period && c.inPeriod.replace('{period}', c.jupiter + '–' + c[period[0]]) : c.soon;
            return <button className="dasha-row dasha-event" key={index} type="button"
              onClick={() => day ? setDetail({ title: name, note: [monthYear(day), note].filter(Boolean).join(' · ') }) : showSoon(c.events)}>
              <time dateTime={month || undefined}><b>{month ? month.slice(0, 4) : '—'}</b><small>{day ? format(day, { month: 'short' }) : '—'}</small></time>
              <span><strong>{name}</strong>{note && <small>{note}</small>}</span>
              <GlyphIcon name="chev" size={18} />
            </button>;
          })}
        </div>
        <button className="dasha-add" type="button" onClick={() => sample ? setAdding(true) : showSoon(c.add)}>
          <GlyphIcon name="plus" size={17} />{c.add}{!sample && ' · ' + c.soon}
        </button>
        <Section title={display.periodTitle}>
          <div className="dasha-panel dasha-bars">
            <div className="dasha-bar">
              <span><strong>{display.eventBar.title}</strong><small>{display.eventBar.caption}</small></span>
              <Track segments={subSegments} markers={[
                ...sampleMarkers(sample, events), ...marker(display.subMarker),
              ]} />
            </div>
          </div>
        </Section>
        <Reading c={c} copy={sample && { text: sample.eventsReading, aiLine: sample.eventsReading }} />
        <div className="dasha-compare"><Row icon="family" title={sample ? c.compare : c.liveCompare}
          note={sample ? c.compareCopy : c.soon} status={c.soon} pill /></div>
        {sample && adding && <div className="dasha-dialog">
          <Sheet open onClose={() => setAdding(false)} title={c.add} closeLabel={c.close}>
            <form className="dasha-form" onSubmit={saveEvent}>
              <label>{c.eventName}<input name="name" required maxLength={80} /></label>
              <label>{c.eventMonth}<input name="month" type="month" required min={sample.addEventMin} max={display.today.slice(0, 7)} /></label>
              <button className="dasha-add" type="submit">{c.save}</button>
            </form>
          </Sheet>
        </div>}
      </>}
      <footer>{sample ? c.footer : c.liveFooter}</footer>
    </div>
    <BottomNav floating active="chart" label={nav.navigation}
      labels={{ home: nav.navHome, chart: nav.navChart, planning: nav.navPlanning, ask: nav.navAsk, more: nav.navMore }}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />
    {detail && <div className="dasha-dialog">
      <Sheet open onClose={() => setDetail(undefined)} title={detail.title} closeLabel={c.close}>
        {detail.note && <p className="dasha-sheet-body">{detail.note}</p>}
      </Sheet>
    </div>}
  </main>;
}

function sampleMarkers(sample: DashaSample | undefined, events: Event[]) {
  if (!sample) return [];
  const [start, end] = sample.bounds.map(Date.parse);
  const points = events.map(({ month }) => (Date.parse(lastDay(month)) - start) / (end - start));
  return [...new Set(points)].filter(at => at >= 0 && at <= 1).map(at => ({ at }));
}
