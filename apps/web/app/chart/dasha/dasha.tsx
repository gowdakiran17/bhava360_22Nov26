'use client';

import { ComingSoonState } from '../../global-states';
import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { catalogue, chartToolsCatalogue, chartDivisionCatalogue, dashaCatalogue, type Locale } from '@bhava360/i18n';
import { useRouter } from 'next/navigation';
import { BottomNav, GlyphIcon, SegmentedControl, Sheet } from '@bhava360/ui';
import { addSaved, listSaved, removeSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import type { TransitsDTO } from '../../../../api/src/consumer/transits';
import type { DashaDTO } from '../../../../api/src/consumer/dasha';
import { ChartOffline, useChartOffline } from '../offline';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { useChartReminder } from '../reminder';
import { chartDate, chartHref } from '../live-display';
import { liveDasha, type DashaDisplay, type DashaSystem, type Segment } from './display';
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

function Reading({ c, copy, empty, heading: Heading = 'h2' }: { c: Copy; empty: string; heading?: 'h2' | 'h3'; copy?: { text: string | null; aiLine: string | null } }) {
  return <section className="dasha-reading">
    <Heading className="dasha-reading-heading"><Orb decorative={Boolean(copy?.aiLine)} />
      <span>{copy?.aiLine ? <>✦ {c.reading}</> : c.liveReading}</span>
    </Heading>
    <p>{copy?.text ?? empty}</p>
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

function SaturnChange({ profile, locale, date, href }: {
  profile: string; locale: Locale; date?: string; href: string;
}) {
  const live = useChartFeed<TransitsDTO>('transits?' + new URLSearchParams({
    view: 'saturn-ahead', lang: locale, ...(date && { date }),
  }), locale);
  const t = chartToolsCatalogue(locale);
  const feed = live.data?.profileId === profile && live.data.feed?.view === 'saturn-ahead' ? live.data.feed : null;
  if (!feed?.following || !live.data) return null;
  const when = chartDate(locale, live.data.timeZone, feed.following.startUtc, { month: 'short', year: 'numeric' });
  return <Row title={when + ' · ' + t.saturnMovesOn} note={t.phaseEases} status={t.easier} href={href} />;
}

export function Dasha({ locale, preserveLocale = false, view, date: pin, sample, system = 'vimshottari' }: {
  locale: Locale; preserveLocale?: boolean; view: 'timeline' | 'period' | 'events';
  date?: string; sample?: DashaSample; system?: DashaSystem;
}) {
  const c = dashaCatalogue(locale);
  const router = useRouter();
  const offline = useChartOffline();
  const alternate = system !== 'vimshottari';
  const nav = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const division = chartDivisionCatalogue(locale);
  const live = useChartFeed<DashaDTO, DashaDisplay | null>(
    sample ? null : 'dasha?' + new URLSearchParams({ lang: locale, ...(pin && { date: pin }), ...(alternate && { system }) }),
    locale,
    liveDasha,
  );
  const display = sample?.display ?? live.data;
  const emptySystem = alternate && display && !display.main.length;
  const [remind, toggleReminder] = useChartReminder(Boolean(sample), live.active);
  const [sheet, setSheet] = useState(false);
  const [detail, setDetail] = useState<{ title: string; note?: string }>();
  const [adding, setAdding] = useState<string | null>(null);
  const [events, setEvents] = useState<Event[]>(sample?.events ?? []);
  const [saved, setSaved] = useState<{ profileId: string; events: SavedItems['event'][] }>();
  const [saveFailed, setSaveFailed] = useState(false);
  const profileId = live.status === 'ready' ? live.active : null;
  useEffect(() => {
    if (!profileId) return;
    const refresh = () => setSaved({ profileId, events: listSaved('event', profileId) });
    refresh();
    window.addEventListener(savedChangeEvent, refresh);
    return () => window.removeEventListener(savedChangeEvent, refresh);
  }, [profileId]);
  const title = view === 'timeline' ? sample ? c.title : t.planetPeriods
    : view === 'period' ? display?.periodTitle ?? c.main : sample ? c.events : t.periodChanges;
  const href = (path: string, explicitSystem?: DashaSystem) => {
    const link = chartHref(path, locale, preserveLocale, pin, Boolean(sample));
    const selected = explicitSystem ?? (sample ? undefined : system);
    if (!selected || !path.startsWith(root)) return link;
    const [location, hash] = link.split('#');
    return location + (location.includes('?') ? '&' : '?') + 'system=' + selected + (hash ? '#' + hash : '');
  };
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    chartDate(locale, display?.timeZone ?? 'UTC', value, options);
  const monthYear = (value: string) => format(value, { month: 'short', year: 'numeric' });
  const subSegments = display?.sub.flatMap(p => p.segment ? [p.segment] : []) ?? [];
  const empty = display?.empty ?? nav.chartNoDates;
  const context = display?.headline ?? empty;
  const main = display?.main ?? [];
  const chartPeriods = main.filter(({ segment }) => !segment || (segment.start < 1 && segment.end > 0));
  const currentMain = main.find(period => period.current);
  const currentWording = currentMain?.wording;
  const [target, setTarget] = useState('');
  useEffect(() => {
    if (view !== 'period' || !display) return;
    const periods = display.sub;
    function focusTarget() {
      const id = window.location.hash.slice(1);
      const row = periods.some(period => period.id === id) && document.getElementById(id);
      setTarget(row ? id : '');
      if (row) {
        row.scrollIntoView({ block: 'center' });
        row.focus({ preventScroll: true });
      }
    }
    focusTarget();
    window.addEventListener('hashchange', focusTarget);
    return () => window.removeEventListener('hashchange', focusTarget);
  }, [display, view]);
  const sub = display?.sub ?? [];
  const marker = (position: number | undefined, active = true) =>
    active && position !== undefined ? [{ at: position, current: true }] : [];
  function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    if (!sample) {
      const date = String(data.get('date') ?? '');
      if (!profileId || !name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const ok = addSaved('event', profileId, { id: window.crypto.randomUUID(), title: name, date });
      setSaveFailed(!ok);
      if (ok) setAdding(null);
      return;
    }
    const month = String(data.get('month') ?? '');
    if (!name || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    setEvents(previous => [...previous, { name, month }].sort((a, b) => a.month.localeCompare(b.month)));
    setAdding(null);
  }

  const upcoming = display?.changes?.map(({ name, date }) => ({ id: date + name, title: name, date })) ?? [];
  const personal = saved && saved.profileId === profileId ? saved.events : [];
  const periodFor = (date: string) => main.find(p => p.dates && p.dates.start <= date && date < p.dates.end);
  function personalRow(event: SavedItems['event'], period?: string) {
    return <div className="dasha-row dasha-event" key={event.id}>
      <time dateTime={event.date}><b>{format(event.date, { year: 'numeric' })}</b>
        <small>{format(event.date, { day: 'numeric', month: 'short' })}</small></time>
      <span><strong>{event.title}</strong>{period && <small>{c.inPeriod.replace('{period}', period)}</small>}</span>
      <button type="button" className="dasha-add" aria-label={division.chartDeleteEvent + ' · ' + event.title}
        onClick={() => profileId && setSaveFailed(!removeSaved('event', profileId, event.id))}>
        {division.chartDeleteEvent}
      </button>
    </div>;
  }
  const addControl = (sample || profileId) && <button className="dasha-add" type="button" disabled={offline} onClick={() => {
    setSaveFailed(false);
    setAdding(profileId ?? 'demo');
  }}><GlyphIcon name="plus" size={17} />{sample ? c.add : division.chartAddOwnEvent}</button>;
  const lifeEvents = [...upcoming, ...personal].sort((a, b) => a.date.localeCompare(b.date));

  const [comingSoon, setComingSoon] = useState(false);
  return <main className="phone-shell dasha-shell" lang={locale}>
    <header className="dasha-header">
      <a href={href(view === 'timeline' ? '/chart' : root)} aria-label={c.back}><GlyphIcon name="back" size={23} /></a>
      <h1>{title}</h1>
      {view === 'timeline' ? <a href={href(root + '/events')} aria-label={sample ? c.events : t.periodChanges}><Orb decorative={Boolean(sample)} /></a>
        : <Orb decorative={Boolean(sample)} />}
    </header>
    <ChartProfile className="dasha-sample" locale={locale} {...live} caption={sample && c.sample} />
    <div className="dasha-content">
      {!sample && <ChartOffline locale={locale} />}
      {view === 'timeline' && !sample && <div className="dasha-systems">
        <SegmentedControl<DashaSystem | 'ashtottari'> label={c.dashaSystemLabel} value={comingSoon ? 'ashtottari' : system}
          options={[
            { key: 'vimshottari', label: c.dashaSystemVimshottari },
            { key: 'ashtottari', label: c.dashaSystemAshtottari },
            { key: 'yogini', label: c.dashaSystemYogini },
            { key: 'chara', label: c.dashaSystemChara },
            { key: 'ashtottari', label: c.dashaSystemAshtottari },
            { key: 'narayana', label: c.dashaSystemNarayana },
          ]}
          onChange={selected => router.push(href(root, selected), { scroll: false })} />
      </div>}
      {display && !sample && !alternate && <p className="dasha-intro">{nav.learnDashaMeaning}</p>}
      {(!display || emptySystem) && <ChartFeedStatus locale={locale} title={title} {...live} emptyLabel={system === 'ashtottari' && emptySystem && display?.empty === nav.chartNoDates
        ? c.dashaSystemAshtottariUnavailable : display?.empty} />}
      {display && !emptySystem && view === 'timeline' && <>
        {alternate ? (currentMain ? <section className="dasha-panel dasha-hero">
          <p className="dasha-label">{c.now} · {format(display.today, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          <h2>{currentMain.lord}</h2>
          <p className="dasha-system-dates">{currentMain.note}</p>
          {sub.filter(period => period.current).map(period => <div className="dasha-system-sub" key={period.id}>
            <h3>{c.liveSub.replace('{planet}', period.lord)}</h3>
            <p className="dasha-system-dates">{period.note}</p>
          </div>)}
          {display.overview.text && <p className="dasha-system-meaning">{display.overview.text}</p>}
        </section> : <ChartFeedStatus locale={locale} title={title} {...live} emptyLabel={empty} />) : <>
          {sample ? <>
            <Headline label={c.now + ' · ' + format(display.today, { day: 'numeric', month: 'short', year: 'numeric' })}>{context}</Headline>
            <Reading c={c} empty={nav.chartReadingUnavailable} copy={display.overview} />
          </> : <section className="dasha-panel dasha-hero">
            <p className="dasha-label">{t.nowRunning}</p>
            <h2>{[currentMain?.lord, sub.find(row => row.current)?.lord].filter(Boolean).join(' › ') || context}</h2>
            {currentMain?.note && <p>{currentMain.note}</p>}
            <Reading c={c} empty={nav.comingSoon} copy={display.overview} heading="h3" />
            {currentMain && <a className="chart-link" href={href(root + '/period')}>{t.openPeriod}</a>}
          </section>}
        </>}
        {display.junction && <p className="dasha-junction">{display.junction}</p>}
        {alternate && display.changes?.length ? <Section title={c.next}>
          <div className="dasha-panel">
            <Row icon="clock" title={display.nextTitle} note={display.nextNote}
              href={display.nextId ? href(root + '/period#' + display.nextId) : href(root + '/events')} />
          </div>
        </Section> : null}
        {!alternate && sample && <Section title={c.timeline} aside={c.age}>
          <p className="dasha-intro">{sample ? c.timelineIntro : c.liveTimelineIntro}</p>
          <div className="dasha-panel dasha-bars">
            {chartPeriods.map(({ id, lord, caption, current, segment }) =>
              <div className="dasha-bar" key={id}>
                <span><strong>{lord}</strong><small>{caption}</small></span>
                <Track segments={segment ? [segment] : []} markers={marker(display.mainMarker, current)} />
              </div>)}
            {!main.length && <p>{empty}</p>}
            <div className="dasha-axis">{display.axis.map(age => <span key={age}>{age}</span>)}</div>
          </div>
        </Section>}
        <Section title={sample || alternate ? c.mainPeriods : nav.chartPeriods}>
          {!main.length && <p>{empty}</p>}
          <div className="dasha-panel dasha-list">
            {main.map(({ id, title: label, lord, note, wording, current, past }) =>
              <div key={id}>
                <Row title={label} note={note} active={current} status={!sample && !alternate ? past ? c.past : current ? c.now : nav.chartLiveNext : undefined}
                  href={current ? href(root + '/period') : undefined}
                  action={current || alternate ? undefined : () => setDetail({ title: label, note: [note, wording].filter(Boolean).join(' · ') })} />
                {wording && (!alternate || !current) && <p className="dasha-period-wording">{wording}</p>}
                {personal.filter(event => periodFor(event.date)?.id === id)
                  .sort((a, b) => a.date.localeCompare(b.date)).map(event => personalRow(event, lord))}
              </div>)}
          </div>
          {!sample && personal.filter(event => !periodFor(event.date)).map(event => personalRow(event))}
          {!sample && addControl}
          {!sample && saveFailed && !adding && <p role="alert">{nav.chartEventSaveFailed}</p>}
        </Section>
        {!alternate && !sample && <a className="chart-link" href={href(root + '/events')}>{t.periodChanges} ›</a>}
        {!alternate && <Section title={c.next}>
          <div className="dasha-panel">
            <Row icon="clock" title={display.nextTitle} note={display.nextNote}
              href={display.nextId ? href(root + '/period#' + display.nextId)
                : display.changes?.length ? href(root + '/events') : undefined} />
            <button className="dasha-reminder" type="button" role="switch" aria-checked={remind} disabled={offline} onClick={toggleReminder}>
              {sample ? c.reminder : nav.chartReminderDevice}<span aria-hidden="true" />
            </button>
            {!sample && remind && <p>{display.changes?.length ? display.nextTitle : empty}</p>}
          </div>
        </Section>}
      </>}
      {display && !emptySystem && view === 'period' && <>
        {sample || alternate ? <Headline label={display.periodLabel}>{alternate ? currentMain?.lord ?? empty : display.periodHeadline}</Headline>
          : <p>{display.periodIntro ?? display.periodLabel}</p>}
        {(sample || alternate) && currentWording && <Reading c={c} empty="" copy={{ text: currentWording, aiLine: null }} />}
        {!alternate && sample && <Section title={display.placementsTitle}>
          <div className="dasha-panel dasha-list dasha-placements">
            {display.placements.map((text, index) => <Row key={index} title={text}
              icon={sample && index === 1 ? 'spark' : undefined}
              action={sample ? () => setDetail({ title: text }) : undefined} />)}
          </div>
        </Section>}
        {(!alternate || sub.length > 0) && <Section title={c.subPeriods}>
          {(sample || alternate) && <div className="dasha-panel dasha-bars">
            {sub.map(({ id, lord, caption, current, segment }) =>
              <div className="dasha-bar" key={id}>
                <span><strong>{lord}</strong><small>{caption}</small></span>
                <Track segments={segment ? [segment] : []} markers={marker(display.subMarker, current)} />
              </div>)}
          </div>}
          <div className="dasha-panel dasha-list">
            {sub.map(({ id, title: label, lord, note, current, past }) =>
              <div key={id} id={id} tabIndex={-1} data-target={target === id}>
                <Row title={sample || alternate || !currentMain ? label : currentMain.lord + ' › ' + lord}
                  note={note} status={past ? c.past : current ? c.now : !sample ? nav.chartLiveNext : undefined}
                  active={current} pill={current}
                  action={current && !alternate ? () => setSheet(true) : id === display.nextId ? () => setDetail({ title: label, note }) : undefined} />
              </div>)}
          </div>
        </Section>}
        {!sample && !alternate && <section className="dasha-panel">
          <h2>{display.finerLabel}</h2>
          <Reading c={c} empty={nav.comingSoon} copy={display.subReading} />
        </section>}
        {sheet && <div className="dasha-dialog dasha-mars">
          <Sheet open onClose={() => setSheet(false)} title={display.finerTitle} closeLabel={c.close}>
            <div className="dasha-sheet-body">
              <Headline label={display.finerLabel}>{display.finerHeadline}</Headline>
              <Reading c={c} empty={nav.chartReadingUnavailable} copy={display.subReading} />
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.finer}</h3>
                <ul className="dasha-panel dasha-finer">
                  {display.finer.length ? display.finer.map(({ title, dates, current }) =>
                    <li key={title} data-active={current}>
                      <span>{dates}</span><strong>{title}</strong>
                      {current && <span className="dasha-badge">{c.now}</span>}
                    </li>) : <li>{empty}</li>}
                </ul>
              </section>
              <section className="dasha-sheet-panel">
                <h3 className="dasha-label">{c.try}</h3>
                <ul className="dasha-tries">{display.tries.map((text, index) => <li key={index}>{text}</li>)}</ul>
              </section>
              {sample && <section className="dasha-sheet-panel">
                <div className="dasha-tradition"><h3 className="dasha-label">{display.traditionTitle}</h3><span>{c.optional}</span></div>
                <p>{display.tradition}</p>
              </section>}
                  </div>
          </Sheet>
        </div>}
      </>}
      {display && !emptySystem && view === 'events' && <>
        {!sample && <div className="dasha-panel dasha-list">
          {!alternate && live.active && <SaturnChange key={live.active} profile={live.active} locale={locale}
            date={pin} href={href('/chart/transits/saturn-ahead')} />}
          {display.changes?.length ? display.changes.map(change =>
            <Row key={change.name + change.date} title={change.name} note={monthYear(change.date)} />)
            : <p>{nav.comingSoon}</p>}
        </div>}
        <p className="dasha-events-intro">{sample ? c.eventsIntro : nav.chartUpcomingPeriodChanges}</p>
        <div className="dasha-panel dasha-list">
          {(sample ? events : []).map(({ name, month }, index) => {
            const day = month ? lastDay(month) : null;
            const period = day && sample?.subPeriods.find(([, start, end]) => start <= day && day < end);
            const note = sample ? period && c.inPeriod.replace('{period}', c.jupiter + '–' + c[period[0]]) : undefined;
            return <button className="dasha-row dasha-event" key={index} type="button"
              onClick={() => day ? setDetail({ title: name, note: [monthYear(day), note].filter(Boolean).join(' · ') }) : undefined}>
              <time dateTime={month || undefined}><b>{month ? month.slice(0, 4) : '—'}</b><small>{day ? format(day, { month: 'short' }) : '—'}</small></time>
              <span><strong>{name}</strong>{note && <small>{note}</small>}</span>
              <GlyphIcon name="chev" size={18} />
            </button>;
          })}
          {!sample && (lifeEvents.length ? lifeEvents.map(({ id, title: name, date }) => {
            const event = personal.find(item => item.id === id);
            if (event) return personalRow(event, periodFor(date)?.lord);
            const formatted = format(date, { day: 'numeric', month: 'short', year: 'numeric' });
            return <button className="dasha-row dasha-event" key={id} type="button"
              onClick={() => setDetail({ title: name, note: formatted })}>
              <time dateTime={date}><b>{format(date, { year: 'numeric' })}</b>
                <small>{format(date, { day: 'numeric', month: 'short' })}</small></time>
              <span><strong>{name}</strong></span>
              <GlyphIcon name="chev" size={18} />
            </button>;
          }) : <p>{division.chartNoOwnEvents}</p>)}
        </div>
        {addControl}
        {!sample && saveFailed && !adding && <p role="alert">{nav.chartEventSaveFailed}</p>}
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
        <Reading c={c} empty={nav.chartReadingUnavailable} copy={sample ? { text: sample.eventsReading, aiLine: sample.eventsReading } : display.overview} />
        <Section title={sample ? c.compare : c.liveCompare}>
          <div className="dasha-panel dasha-compare">
            {sample ? <Row icon="family" title={c.compare} note={c.compareCopy} />
              : display.compare?.length ? display.compare.map(({ label, title, text }) =>
                <Row key={label} title={label + ' · ' + title} note={text} />) : <p>{empty}</p>}
          </div>
        </Section>
      </>}
      {display && adding && adding === (sample ? 'demo' : profileId) && <div className="dasha-dialog">
          <Sheet open onClose={() => setAdding(null)} title={sample ? c.add : division.chartAddOwnEvent} closeLabel={c.close}>
            <form className="dasha-form" onSubmit={saveEvent}>
              <label>{sample ? c.eventName : division.chartEventTitle}<input name="name" required maxLength={80} /></label>
              {sample ? <label>{c.eventMonth}<input name="month" type="month" required
                min={sample.addEventMin} max={display.today.slice(0, 7)} /></label>
                : <label>{nav.chartEventDate}<input name="date" type="date" required /></label>}
              {saveFailed && <p role="alert">{nav.chartEventSaveFailed}</p>}
              <button className="dasha-add" type="submit">{c.save}</button>
            </form>
          </Sheet>
        </div>}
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
