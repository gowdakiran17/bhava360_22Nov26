'use client';

import { sampleClock } from '../../../lib/time-range';
import { steadyWindowLabel } from '../date-quality';
import { Fragment, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { decisionsPremiumCatalogue, catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { addSaved, listSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import { DateDetails, LiveDateDetails, Orb } from './details';
import type { Copy, DateRow } from './sample';
import type { DatesDTO } from '../../../../api/src/consumer/dates';
import { civilDate, PlanningFeedState, PlanningProfileSwitch, type LiveProfile } from '../live-profile';
import { eventFor, events, type Activity } from './events';
import { dateAfter, defaultRange, localizedDateInput } from './range-values';
import { dateTone, daytimeWindow, groupDates, rankDates, preferredDateWindow, windowDuration, windowTime, type ResultDay } from './live-results';

export type DateSample = typeof import('./sample');
type Search = { daytime?: boolean; activity?: Activity; from?: string; to?: string; partner?: string; date?: string };
import './dates.css';

const root = '/planning/dates';
type View = 'pick' | 'range' | 'results' | 'child';
type Icon = ComponentProps<typeof GlyphIcon>['name'];

function Control({ href, action, children, className, pressed }: {
  href?: string;
  action?: () => void;
  children: ReactNode;
  className?: string;
  pressed?: boolean;
}) {
  return href
    ? <a className={className} href={href}>{children}</a>
    : <button type="button" className={className} onClick={action} aria-pressed={pressed}>{children}</button>;
}

function Row({ title, copy, icon, tone, href, action, badge }: {
  title: string;
  copy: string;
  icon: Icon;
  tone?: string;
  href?: string;
  action?: () => void;
  badge?: string;
}) {
  return (
    <Control className={'dates-row' + (badge ? ' dates-upcoming' : '')} href={href} action={action}>
      <span className="dates-icon" data-tone={tone}><GlyphIcon name={icon} size={18} /></span>
      <span><strong>{title}</strong><small>{copy}</small></span>
      {badge ? <span className="dates-badge dates-outline">{badge}</span> : <GlyphIcon name="chev" size={18} />}
    </Control>
  );
}

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <section className="dates-section" id={id}><h2>{title}</h2>{children}</section>;
}

function DateRows({ c, locale, rows, monthISO, openDetails }: { c: Copy; locale: Locale; rows: DateRow[]; monthISO: string; openDetails?: () => void }) {
  return (
    <ul className="dates-panel dates-day-list">
      {rows.map(({ day, weekday, name, time, windows, details }) => {
        const content = <>
          <time className="dates-day" dateTime={monthISO + '-' + String(day).padStart(2, '0')}><b>{day}</b><small>{c[weekday]}</small></time>
          <span><strong>{c[name]}</strong><small>{sampleClock(locale, time)} · {windows === 1 ? c.datesOneWindow : c.datesWindows.replace('{count}', String(windows))}</small></span>
          <span className="dates-badge">{c.datesHarmonious}</span>
        </>;
        return <li key={day}>
          {details
            ? <button type="button" className="dates-day-row dates-highlight" onClick={openDetails}>{content}</button>
            : <div className="dates-day-row">{content}</div>}
        </li>;
      })}
    </ul>
  );
}

function LiveRows({ days, locale, data, title, selected, open, top }: {
  top?: Map<string, ResultDay['windows'][number]>;
  days: Iterable<ResultDay>; locale: Locale; data: DatesDTO; title: string; selected?: string; open: (day: ResultDay) => void;
}) {
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale);
  return <ul className="dates-panel dates-day-list">
    {Array.from(days, day => {
      const best = top?.get(day.date);
      const first = best ?? preferredDateWindow(day, c.supportive);
      const quality = dateTone(data, day.date, c) ?? first.localized_tone;
      const windowLabel = first.localized_tone === c.steady ? steadyWindowLabel(c, windowDuration(first)) : null;
      return <li key={day.date}>
        <button type="button" className={'dates-day-row' + (best || day.date === selected ? ' dates-highlight' : '')} onClick={() => open(day)}>
          <time className="dates-day" dateTime={day.date}>
            <b>{number.format(Number(day.date.slice(-2)))}</b>
            <small>{civilDate(locale, day.date, { weekday: 'short' })}</small>
          </time>
          <span><strong>{title}</strong><small>{windowTime(first, locale, data.timeZone)} · {
            day.windows.length === 1 ? c.datesOneWindow : c.datesWindows.replace('{count}', number.format(day.windows.length))
          }</small>{windowLabel && <small>{windowLabel}</small>}{best && <small>{
            best.localized_tone === c.supportive ? c.datesTopSupportive : c.datesTopFlexible
          }</small>}</span>
          <span className="dates-badge" data-day-tone={quality === c.takeCare ? 'care' : quality === c.steady ? 'steady' : 'supportive'}>{quality}</span>
        </button>
      </li>;
    })}
  </ul>;
}

function UnavailableDates({ label }: { label: string }) {
  return <ul className="dates-panel dates-day-list">
    <li><div className="dates-day-row"><span /><span><strong>{label}</strong></span></div></li>
  </ul>;
}

export function Dates({ locale, view, preserveLocale = false, together = false, live, sample, gallery = false, search = {} }: {
  locale: Locale;
  view: View;
  preserveLocale?: boolean;
  together?: boolean;
  live?: LiveProfile<DatesDTO>;
  sample?: DateSample;
  gallery?: boolean;
  search?: Search;
}) {
  const c = catalogue(locale);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [rangeError, setRangeError] = useState(false);
  const [pending, setPending] = useState('');
  const [withRavi, setWithRavi] = useState(false);
  const [onlyTogether, setOnlyTogether] = useState(together);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [activeDay, setActiveDay] = useState<ResultDay | null>(null);
  const [partnerId, setPartner] = useState(search.partner ?? '');
  const [custom, setCustom] = useState(search.from && search.to ? { from: search.from, to: search.to } : null);
  const [preset, setPreset] = useState<'week' | 'month' | 'custom'>(custom ? 'custom' : 'month');
  const [pickRange, setPickRange] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState<{ profileId: string; searches: SavedItems['date-search'][] }>();
  const profileId = live?.active;
  useEffect(() => {
    setMessage('');
    setActiveDay(null);
    if (!profileId || view !== 'pick') return;
    const refresh = () => setSaved({ profileId, searches: listSaved('date-search', profileId) });
    refresh();
    window.addEventListener(savedChangeEvent, refresh);
    return () => window.removeEventListener(savedChangeEvent, refresh);
  }, [profileId, view]);
  const searches = saved?.profileId === profileId ? saved?.searches ?? [] : [];

  function href(path: string, params?: Record<string, string>) {
    const query = new URLSearchParams(params);
    if (preserveLocale) query.set('lang', locale);
    if (search.date && path.startsWith(root)) query.set('date', search.date);
    const target = gallery && path.startsWith(root) ? '/dev/gallery' + path : path;
    return query.size ? target + '?' + query : target;
  }
  const datesHref = (suffix = '') => href(root + suffix);
  const activity = search.activity ?? 'griha-pravesha';
  const [event, icon, tone] = eventFor(activity);
  const decisionCopy = decisionsPremiumCatalogue(locale);
  const dateActivityCopy = { ...c, datesJob: decisionCopy.datesJob };
  const eventTitle = event === 'Job' ? decisionCopy.datesJob : c[`dates${event}`];
  const title = view === 'pick' ? c.datesTitle : view === 'child' ? c.datesChild
    : view === 'range' ? c.datesWhen : search.partner ? c.planningPartnerDates : eventTitle;
  const [daytime, setDaytime] = useState(Boolean(search.daytime));
  const data = live?.data;
  const activeProfile = live?.profiles.find(profile => profile.id === live.active);
  const otherProfiles = live?.profiles.filter(profile => profile.id !== live.active) ?? [];
  const partner = otherProfiles.find(profile => profile.id === partnerId);
  const actualPartner = otherProfiles.find(profile => profile.id === data?.partnerId);
  const suggestedPartner = otherProfiles.find(profile => profile.relation === 'partner') ?? otherProfiles[0];
  const range = activeProfile ? defaultRange(activeProfile.timeZone, search.date) : null;
  const chosenRange = preset === 'custom' && custom ? custom : range && {
    from: range.from,
    to: preset === 'week' ? dateAfter(range.from, 6) : range.to,
  };
  const date = (iso: string) => civilDate(locale, iso, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const summaryDate = (from: string, to: string) => new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).formatRange(new Date(from + 'T12:00:00Z'), new Date(to + 'T12:00:00Z'));
  const windows = data?.feed?.windows ?? [];
  const groups = groupDates(daytime ? windows.filter(daytimeWindow) : windows);
  const skipped: string[] = [];
  if (data?.feed) {
    for (let day = data.from; day <= data.to && skipped.length <= 366; day = dateAfter(day, 1)) {
      if (!groups.get(day.slice(0, 7))?.has(day)) skipped.push(day);
    }
  }
  const ranked = data ? rankDates(
    [...groups.values()].flatMap(days => [...days.values()]),
    c.supportive, c.takeCare, date => dateTone(data, date, c),
  ).slice(0, 3) : [];
  const top = new Map(ranked.map(({ day, window }) => [day.date, window]));
  const resultCount = [...groups.values()].reduce((total, days) => total + days.size, 0);
  const resultQuery = data && { ...(daytime && { daytime: '1' }), activity: data.activity, from: data.from, to: data.to };
  const compareWith = actualPartner ?? suggestedPartner;
  const profileAction = () => live ? setProfilesOpen(true) : setPending(c.datesProfile);
  function saveSearch() {
    if (!data || !resultQuery) return;
    const query = { ...resultQuery, ...(actualPartner && { partner: actualPartner.id }) };
    setMessage(addSaved('date-search', data.profileId, {
      ...query, id: JSON.stringify(query), title: eventTitle,
    }) ? c.dsSaved : c.datesDeviceError);
  }
  const dateInput = localizedDateInput(locale, { day: c.datesInputDay, month: c.datesInputMonth, year: c.datesInputYear });
  const showContent = !live || live.status === 'ready' || (live.status === 'empty' && Boolean(live.active));
  function choice(label: string, selected = false, action?: () => void) {
    return <Control className="dates-pill" pressed={selected} action={action ?? (selected ? undefined : () => setPending(label))}>{label}</Control>;
  }

  return (
    <main className="phone-shell dates-shell" lang={locale}>
      <header className="dates-header">
        <a href={view === 'pick' ? href('/planning') : datesHref()} aria-label={c.datesBack}><GlyphIcon name="back" size={22} /></a>
        <h1>{title}</h1>
        {(sample || activeProfile) && <button type="button" aria-label={c.datesProfile} onClick={profileAction}><Orb sample={Boolean(sample)} initial={activeProfile?.name.trim().slice(0, 1)} /></button>}
      </header>
      <div className="dates-content">
        {live && <PlanningFeedState locale={locale} live={live} />}
        {showContent && view === 'pick' && <>
          <section className="dates-panel dates-hero">
            <h2>{c.datesQuestion}</h2><p>{c.datesIntro}</p>
          </section>
          <div className="dates-event-grid">
            {events.filter((event, index) => event[0] !== 'Naming' && (!sample || index < 8)).map(([event, icon, tone, activity, suffix]) => {
              const name = c[`dates${event}`];
              const target = sample ? suffix && datesHref(suffix) : activity === 'first-food'
                ? datesHref('/child') : href(root + '/range', activity === 'griha-pravesha' ? undefined : { activity });
              return <Control key={event} className="dates-event" href={target} action={() => setPending(name)}>
                <span data-tone={tone} className="dates-event-colour" aria-hidden="true" />
                <span className="dates-icon"><GlyphIcon name={icon} size={20} /></span>
                <strong>{name}</strong><small>{!sample && event === 'Child' ? c.datesChildNamingOnly : c[`dates${event}Copy`]}</small>
              </Control>;
            })}
            {!sample && <Control className="dates-event" href={href(root + '/range', { activity: 'joining-job' })}>
              <span data-tone="opening" className="dates-event-colour" aria-hidden="true" />
              <span className="dates-icon"><GlyphIcon name="work" size={20} /></span>
              <strong>{decisionCopy.datesJob}</strong><small>{decisionCopy.datesJobCopy}</small>
            </Control>}
          </div>
          <Section title={c.datesSaved}>
            <div className="dates-panel">{sample
              ? <Row title={c.datesSavedGriha} copy={c.datesEight} icon="bookmark" tone="home" href={datesHref('/results')} />
              : searches.length ? searches.map(item => <Row key={item.id}
                title={dateActivityCopy[`dates${eventFor(item.activity as Activity)[0]}`]} copy={summaryDate(item.from, item.to)}
                icon="bookmark" tone="home" href={href(root + '/results', {
                  activity: item.activity, from: item.from, to: item.to, ...(item.daytime && { daytime: item.daytime }), ...(item.partner && { partner: item.partner }),
                })} />) : <p className="dates-note">{c.datesNoSavedSearches}</p>}
            </div>
          </Section>
        </>}
        {showContent && view === 'range' && <>
          <div className="dates-panel"><Row title={eventTitle} copy={event === 'Job' ? decisionCopy.datesJobCopy : sample || event !== 'Naming' ? c[`dates${event}Copy`] : c.datesLiveNaming}
            icon={icon} tone={tone} href={datesHref()} /></div>
          <Section title={c.datesWhen}>
            <div className="dates-segment">{choice(c.planningNextWeek, !sample && preset === 'week', sample ? undefined : () => setPreset('week'))}
              {choice(c.datesThirty, !sample && preset === 'month', sample ? undefined : () => setPreset('month'))}
              {choice(c.datesPick, !!sample || preset === 'custom', sample ? undefined : () => { setRangeError(false); setPickRange(true); })}</div>
            <div className="dates-pair">
              <div><small>{c.datesFrom}</small><strong>{sample ? c.datesStart : chosenRange ? date(chosenRange.from) : ''}</strong></div>
              <div><small>{c.datesTo}</small><strong>{sample ? c.datesEnd : chosenRange ? date(chosenRange.to) : ''}</strong></div>
            </div>
            <p className="dates-note">{sample ? c.datesDhanurmasa : c.datesLiveRangeLimit}</p>
          </Section>
          <Section title={c.datesWhose}>
            <div className="dates-controls">
              {choice(sample ? c[sample.profiles.asha.label] : activeProfile?.name ?? '', true)}
              {sample ? choice(c[sample.profiles.ravi.label], withRavi, () => setWithRavi(!withRavi))
                : otherProfiles.map(profile => <Fragment key={profile.id}>{choice(
                  profile.name, partnerId === profile.id, () => setPartner(partnerId === profile.id ? '' : profile.id),
                )}</Fragment>)}
              {choice(c.datesAddFamily, false, sample ? undefined : profileAction)}
            </div>
            <p className="dates-note">{sample ? c.datesAddingRavi : activity === 'marriage' ? c.datesLiveAddPartner : c.datesLiveTogetherCopy}</p>
          </Section>
          {sample && <Section title={c.datesTimeOfDay}>
            <div className="dates-controls">{choice(c.datesAny, true)}{choice(c.datesMorning)}{choice(c.datesWeekends)}</div>
          </Section>}
          {!sample && <label className="dates-panel dates-daytime">
            <input type="checkbox" checked={daytime} onChange={event => setDaytime(event.target.checked)} />
            {c.planDayOnly}
          </label>}
          <Control className="dates-pill dates-primary dates-find"
            href={sample ? href(root + '/results', withRavi ? { together: '1' } : undefined)
              : chosenRange && (activity !== 'marriage' || partner)
                ? href(root + '/results', { ...chosenRange, activity, ...(daytime && { daytime: '1' }), ...(partner && { partner: partner.id }) }) : undefined}
            action={() => sample ? setPending(c.datesFind) : setMessage(c.datesLiveAddPartner)}>
            <GlyphIcon name="search" size={17} />{c.datesFind}
          </Control>
          {message && <p role="status">{message}</p>}
        </>}
        {showContent && view === 'results' && <>
          <section className="dates-panel dates-hero">
            <span className="dates-kicker">{eventTitle}</span>
            <h2>{sample ? onlyTogether ? c.datesWithRavi : c.datesEight
              : c.datesLiveCount.replace('{count}', new Intl.NumberFormat(locale).format(resultCount))}</h2>
            <p>{sample ? onlyTogether ? c.datesRaviDays : c.datesSummary
              : data && activeProfile
                ? [summaryDate(data.from, data.to), activeProfile.name, actualPartner?.name].filter(Boolean).join(' · ')
                : null}</p>
          </section>
          <div className="dates-toolbar">
            <div className="dates-segment">{choice(c.datesList, true)}{sample && choice(c.datesCalendar)}</div>
            {sample
              ? <Control className="dates-pill" action={() => setPending(c.datesFilters)}><GlyphIcon name="filter" size={17} />{c.datesFilters}</Control>
              : data && <Control className="dates-pill" action={saveSearch}><GlyphIcon name="bookmark" size={17} />{c.datesSaveSearch}</Control>}
          </div>
          {message && <p role="status">{message}</p>}
          {sample?.results.map(({ month, monthISO, rows }) => {
            const visible = onlyTogether ? rows.filter(row => row.withRavi) : rows;
            return visible.length > 0 && <Section key={month} title={c[month]}><DateRows c={c} locale={locale} rows={visible} monthISO={monthISO} openDetails={() => setDetailsOpen(true)} /></Section>;
          })}
          {data && ranked.length > 0 && <Section title={c.datesTopPicks}>
            <LiveRows days={ranked.map(result => result.day)} locale={locale} data={data} title={eventTitle} selected={activeDay?.date} open={setActiveDay} top={top} />
          </Section>}
          {data && [...groups].map(([month, days]) => {
            const remaining = [...days.values()].filter(day => !top.has(day.date));
            return remaining.length > 0 && <Section key={month}
              title={civilDate(locale, month + '-01', { month: 'long', year: 'numeric' })}>
              <LiveRows days={remaining} locale={locale} data={data} title={eventTitle} selected={activeDay?.date} open={setActiveDay} />
            </Section>;
          })}
          {!sample && skipped.length > 0 && <details className="dates-panel dates-skipped">
            <summary>{c.planSkipped} ({new Intl.NumberFormat(locale).format(skipped.length)})</summary>
            <ul>{skipped.map(day => <li key={day}>{date(day)}</li>)}</ul>
          </details>}
          {!sample && !resultCount && <Section title={c.datesTitle}>
            <UnavailableDates label={c.datesNoWindows} />
          </Section>}
          {(sample || (activeProfile && compareWith)) && <div className="dates-panel dates-together">
            {sample ? <Row title={onlyTogether ? c.datesEight : c.datesWithRavi} copy={onlyTogether ? c.datesSummary : c.datesRaviDays}
              icon="family" tone="wedding" action={() => setOnlyTogether(!onlyTogether)} />
              : activeProfile && compareWith && <>
                {resultQuery && <Row title={actualPartner ? c.datesLiveOnlyYou : c.datesLiveTogether}
                  copy={c.datesLiveTogetherCopy} icon="family" tone="wedding"
                  href={href(root + '/results', { ...resultQuery, ...(!actualPartner && { partner: compareWith.id }) })} />}
                <Row title={c.datesOpenCompatibility}
                  copy={[activeProfile.name, compareWith.name].join(' · ')}
                  icon="family" tone="wedding"
                  href={href('/more/compatibility', { a: activeProfile.id, b: compareWith.id, view: 'result', lang: locale })} />
              </>}
          </div>}
        </>}
        {showContent && view === 'child' && <>
          <div className="dates-panel"><Row title={c.datesFor} copy={sample ? c[sample.profiles.kabir.label] : activeProfile?.name ?? ''}
            icon="baby" tone="wedding" action={profileAction} /></div>
          <div className="dates-panel dates-milestones">
            <Row title={c.datesNaming} copy={sample ? c.datesNamingCopy : c.datesLiveNaming} icon="pen" tone="purchase"
              href={sample ? href('/more/baby-names') : href(root + '/range', { activity: 'naming' })} />
            {sample && <Row title={c.datesFood} copy={c.datesFoodCopy} icon="spark" tone="food" href="#first-food" />}
          </div>
          {sample && <>
          <Section title={c.datesFoodHeading} id="first-food">
            <DateRows c={c} locale={locale} rows={sample.firstFood} monthISO="2026-12" />
          </Section>
          <button type="button" className="dates-pill dates-see-all" onClick={() => setPending(c.datesSeeAll)}>
            {c.datesSeeAll}
          </button>
          <p className="dates-info"><GlyphIcon name="info" size={16} />{c.datesDoctor}</p>
          <div className="dates-milestones dates-stack">
            <Row title={c.datesHaircut} copy={c.datesHaircutCopy} icon="family" action={() => setPending(c.datesHaircut)} />
            <Row title={c.datesPiercing} copy={c.datesSameFlow} icon="ring" action={() => setPending(c.datesPiercing)} />
            <Row title={c.datesLearning} copy={c.datesSameFlow} icon="study" action={() => setPending(c.datesLearning)} />
          </div>
          </>}
        </>}
        <footer>{sample ? c.datesFooter : c.footer}</footer>
      </div>
      <BottomNav floating active="planning" label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
      <div className="dates-detail">
        <Sheet open={detailsOpen || Boolean(activeDay && data)} onClose={() => { setDetailsOpen(false); setActiveDay(null); }}
          title={c.datesDetails} closeLabel={c.closeSheet}>
          {sample ? <DateDetails c={c} locale={locale} onUnavailable={setPending} /> : activeDay && data &&
            <LiveDateDetails locale={locale} day={activeDay} data={data} title={eventTitle} />}
        </Sheet>
      </div>
      <Sheet open={Boolean(pending)} onClose={() => setPending('')} title={pending} closeLabel={c.closeSheet}>
        <p>{sample ? c.previewUnavailable : c.invalid}</p>
      </Sheet>
      {live && <PlanningProfileSwitch locale={locale} live={live} open={profilesOpen} close={() => setProfilesOpen(false)} />}
      {chosenRange && <Sheet open={pickRange} title={c.datesPick} closeLabel={c.closeSheet} onClose={() => setPickRange(false)}>
        <form onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const from = dateInput.parse(String(values.get('from')));
          const to = dateInput.parse(String(values.get('to')));
          if (!from || !to || to < from) {
            setRangeError(true);
            return;
          }
          setCustom({ from, to });
          setPreset('custom');
          setPickRange(false);
        }}>
          <p id="dates-input-format">{c.datesInputFormat.replace('{format}', dateInput.format)}</p>
          <div className="dates-pair dates-custom-range">
            <label><small>{c.datesFrom}</small><input inputMode="text" name="from" defaultValue={dateInput.display(chosenRange.from)} aria-describedby="dates-input-format" required /></label>
            <label><small>{c.datesTo}</small><input inputMode="text" name="to" defaultValue={dateInput.display(chosenRange.to)} aria-describedby="dates-input-format" required /></label>
          </div>
          {rangeError && <p role="alert">{c.invalid}</p>}
          <button className="dates-pill dates-primary" type="submit">{c.datesPick}</button>
        </form>
      </Sheet>}
    </main>
  );
}
