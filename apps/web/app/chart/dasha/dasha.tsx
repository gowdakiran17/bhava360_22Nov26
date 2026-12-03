'use client';

import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { catalogue, dashaCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { today, mainPeriods, subPeriods, finerPeriods, eventFixtures, position, jupiterStart, jupiterEnd } from './sample';
import './dasha.css';

type Copy = ReturnType<typeof dashaCatalogue>;
type Icon = ComponentProps<typeof GlyphIcon>['name'];
type Event = { name: string; month: string };
const root = '/chart/dasha';
const locales = { en: 'en-US', kn: 'kn-IN', hi: 'hi-IN' };

function format(locale: Locale, date: string, options: Intl.DateTimeFormatOptions) {
  const formatter = new Intl.DateTimeFormat(locales[locale], { ...options, timeZone: 'UTC' });
  if (locale !== 'en') return formatter.format(new Date(date));
  const parts = formatter.formatToParts(new Date(date));
  return ['day', 'month', 'year'].flatMap(type => parts.filter(part => part.type === type).map(part => part.value)).join(' ');
}

function lastDay(month: string) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.toISOString().slice(0, 10);
}

function Orb() {
  return <span className="dasha-orb" aria-hidden="true" />;
}

function Reading({ label, children }: { label: string; children: ReactNode }) {
  return <section className="dasha-reading">
    <h2><Orb /><span>✦ {label}</span></h2>
    <p>{children}</p>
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
  segments: ReadonlyArray<{ start: number; end: number; active?: boolean }>;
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

export function Dasha({ locale, preserveLocale = false, view }: {
  locale: Locale; preserveLocale?: boolean; view: 'timeline' | 'period' | 'events';
}) {
  const c = dashaCatalogue(locale);
  const nav = catalogue(locale);
  const [remind, setRemind] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [detail, setDetail] = useState<{ title: string; note?: string }>();
  const [adding, setAdding] = useState(false);
  const [events, setEvents] = useState<Event[]>(() => eventFixtures.map(([key, month]) => ({ name: c[key], month })));
  const title = view === 'timeline' ? c.title : view === 'period' ? c.period : c.events;
  const href = (path: string) => preserveLocale ? path + '?lang=' + locale : path;
  const date = (value: string) => format(locale, value, { day: 'numeric', month: 'short', year: 'numeric' });
  const monthYear = (value: string) => format(locale, value, { month: 'short', year: 'numeric' });
  const shortDay = (value: string) => format(locale, value, { month: 'short', day: 'numeric' });
  const shortYear = (value: string) => format(locale, value, { year: '2-digit' });
  const subSegments = subPeriods.map(([planet, start, end]) => ({
    start: position(start), end: position(end), active: planet === 'mars',
  }));
  function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const month = String(data.get('month') ?? '');
    if (!name || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    setEvents(previous => [...previous, { name, month }].sort((a, b) => a.month.localeCompare(b.month)));
    setAdding(false);
  }

  return <main className="phone-shell dasha-shell" lang={locale}>
    <header className="dasha-header">
      <a href={href(view === 'timeline' ? '/chart' : root)} aria-label={c.back}><GlyphIcon name="back" size={23} /></a>
      <h1>{title}</h1>
      {view === 'timeline' ? <a href={href(root + '/events')} aria-label={c.events}><Orb /></a> : <Orb />}
    </header>
    <p className="dasha-sample">{c.sample}</p>
    <div className="dasha-content">
      {view === 'timeline' && <>
        <Headline label={c.now + ' · ' + date(today)}>{c.nowTitle}</Headline>
        <Reading label={c.reading}>{c.nowAI}</Reading>
        <Section title={c.timeline} aside={c.age}>
          <p className="dasha-intro">{c.timelineIntro}</p>
          <div className="dasha-panel dasha-bars">
            {mainPeriods.map(({ planet, ages: [start, end] }) =>
              <div className="dasha-bar" key={planet}>
                <span><strong>{c[planet]}</strong><small>{c.ageRange.replace('{range}', start + '–' + end)}</small></span>
                <Track segments={[{ start: start / 80, end: (planet === 'venus' ? 80 : end) / 80, active: planet === 'jupiter' }]}
                  markers={planet === 'jupiter' ? [{ at: 28.4 / 80, current: true }] : []} />
              </div>)}
            <div className="dasha-axis">{[0, 20, 40, 60, 80].map(age => <span key={age}>{age}</span>)}</div>
          </div>
        </Section>
        <Section title={c.mainPeriods}>
          <div className="dasha-panel dasha-list">
            {mainPeriods.map(({ planet, theme, years }) => {
              const label = c[planet] + ' · ' + years;
              const current = planet === 'jupiter';
              return <Row key={planet} title={label} note={c[theme]} active={current}
                href={current ? href(root + '/period') : undefined}
                action={current ? undefined : () => setDetail({ title: label, note: c[theme] })} />;
            })}
          </div>
        </Section>
        <Section title={c.next}>
          <div className="dasha-panel">
            <Row icon="clock" title={c.nextRahu.replace('{date}', date(subPeriods[8][1]))}
              note={c.nextSaturn.replace('{date}', date(jupiterEnd))} href={href(root + '/period#rahu')} />
            <button className="dasha-reminder" type="button" role="switch" aria-checked={remind} onClick={() => setRemind(!remind)}>
              {c.reminder}<span aria-hidden="true" />
            </button>
          </div>
        </Section>
      </>}
      {view === 'period' && <>
        <Headline label={c.main + ' · ' + date(jupiterStart) + ' – ' + date(jupiterEnd)}>{c.periodHeadline}</Headline>
        <Section title={c.jupiterBrings}>
          <div className="dasha-panel dasha-list dasha-placements">
            <Row title={c.jupiterRules} action={() => setDetail({ title: c.jupiterRules })} />
            <Row title={c.jupiterPlace} icon="spark" action={() => setDetail({ title: c.jupiterPlace })} />
          </div>
        </Section>
        <Section title={c.subPeriods}>
          <div className="dasha-panel dasha-bars">
            {subPeriods.map(([planet, start], index) =>
              <div className="dasha-bar" key={planet}>
                <span><strong>{c[planet]}</strong><small>{monthYear(start)}</small></span>
                <Track segments={[subSegments[index]]} markers={planet === 'mars' ? [{ at: position(today), current: true }] : []} />
              </div>)}
          </div>
          <div className="dasha-panel dasha-list">
            {subPeriods.map(([planet, start, end]) => {
              const label = c.jupiter + '–' + c[planet];
              const dates = date(start) + ' – ' + date(end);
              return <div key={planet} id={planet}>
                <Row title={label} note={dates} status={end <= today ? c.past : planet === 'mars' ? c.now : undefined}
                  active={planet === 'mars'} pill={planet === 'mars'}
                  action={planet === 'mars' ? () => setSheet(true) : planet === 'rahu' ? () => setDetail({ title: label, note: dates }) : undefined} />
              </div>;
            })}
          </div>
        </Section>
        <Method c={c} />
        {sheet && <div className="dasha-dialog dasha-mars">
          <Sheet open onClose={() => setSheet(false)} title={c.marsPeriod} closeLabel={c.close}>
            <div className="dasha-sheet-body">
              <Headline label={c.jupiter + '–' + c.mars + ' · ' + date(subPeriods[7][1]) + ' – ' + date(subPeriods[7][2])}>{c.marsHeadline}</Headline>
              <Reading label={c.reading}>{c.marsAI}</Reading>
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.finer}</h3>
                <ul className="dasha-panel dasha-finer">
                  {finerPeriods.map(([planet, start, end]) => {
                    const current = start <= today && today < end;
                    return <li key={planet} data-active={current}>
                      <span>{shortDay(start)} – {shortDay(end)} {shortYear(end)}</span>
                      <strong>{c.mars}–{c[planet]}</strong>
                      {current && <span className="dasha-badge">{c.now}</span>}
                    </li>;
                  })}
                </ul>
              </section>
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.try}</h3>
                <ul className="dasha-tries"><li>{c.exercise}</li><li>{c.tasks}</li></ul>
              </section>
              <section className="dasha-sheet-panel">
                <div className="dasha-tradition"><h3 className="dasha-label">{c.mars}</h3><span>{c.optional}</span></div>
                <p>{c.chalisa}</p>
              </section>
              <Method c={c} />
            </div>
          </Sheet>
        </div>}
      </>}
      {view === 'events' && <>
        <p className="dasha-events-intro">{c.eventsIntro}</p>
        <div className="dasha-panel dasha-list">
          {events.map(({ name, month }, index) => {
            const day = lastDay(month);
            const period = subPeriods.find(([, start, end]) => start <= day && day < end);
            const note = period ? c.inPeriod.replace('{period}', c.jupiter + '–' + c[period[0]]) : undefined;
            return <button className="dasha-row dasha-event" key={index} type="button"
              onClick={() => setDetail({ title: name, note: [monthYear(day), note].filter(Boolean).join(' · ') })}>
              <time dateTime={month}><b>{month.slice(0, 4)}</b><small>{format(locale, day, { month: 'short' })}</small></time>
              <span><strong>{name}</strong>{note && <small>{note}</small>}</span>
              <GlyphIcon name="chev" size={18} />
            </button>;
          })}
        </div>
        <button className="dasha-add" type="button" onClick={() => setAdding(true)}><GlyphIcon name="plus" size={17} />{c.add}</button>
        <Section title={c.period}>
          <div className="dasha-panel dasha-bars">
            <div className="dasha-bar">
              <span><strong>{c.jupiter}</strong><small>2014–2030</small></span>
              <Track segments={subSegments} markers={[
                ...[...new Set(events.map(({ month }) => position(lastDay(month))))].filter(at => at >= 0 && at <= 1).map(at => ({ at })),
                { at: position(today), current: true },
              ]} />
            </div>
          </div>
        </Section>
        <Reading label={c.reading}>{c.eventsAI}</Reading>
        <div className="dasha-compare"><Row icon="family" title={c.compare} note={c.compareCopy} status={c.soon} pill /></div>
        {adding && <div className="dasha-dialog">
          <Sheet open onClose={() => setAdding(false)} title={c.add} closeLabel={c.close}>
            <form className="dasha-form" onSubmit={saveEvent}>
              <label>{c.eventName}<input name="name" required maxLength={80} /></label>
              <label>{c.eventMonth}<input name="month" type="month" required min="1999-01" max={today.slice(0, 7)} /></label>
              <button className="dasha-add" type="submit">{c.save}</button>
            </form>
          </Sheet>
        </div>}
      </>}
      <footer>{c.footer}</footer>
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
