'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { DateDetails, Orb } from './details';
import { events, firstFood, profiles, results, type Copy, type DateRow } from './sample';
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

function DateRows({ c, rows, monthISO, openDetails }: { c: Copy; rows: DateRow[]; monthISO: string; openDetails?: () => void }) {
  return (
    <ul className="dates-panel dates-day-list">
      {rows.map(({ day, weekday, name, time, windows, details }) => {
        const content = <>
          <time className="dates-day" dateTime={monthISO + '-' + String(day).padStart(2, '0')}><b>{day}</b><small>{c[weekday]}</small></time>
          <span><strong>{c[name]}</strong><small>{time} · {windows === 1 ? c.datesOneWindow : c.datesWindows.replace('{count}', String(windows))}</small></span>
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

export function Dates({ locale, view, preserveLocale = false, together = false }: {
  locale: Locale;
  view: View;
  preserveLocale?: boolean;
  together?: boolean;
}) {
  const c = catalogue(locale);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pending, setPending] = useState('');
  const [withRavi, setWithRavi] = useState(false);
  const [onlyTogether, setOnlyTogether] = useState(together);
  function href(path: string, params?: Record<string, string>) {
    const query = new URLSearchParams(params);
    if (preserveLocale) query.set('lang', locale);
    return query.size ? path + '?' + query : path;
  }
  const datesHref = (suffix = '') => href(root + suffix);
  const title = view === 'pick' ? c.datesTitle : view === 'child' ? c.datesChild : c.datesGriha;
  function choice(label: string, selected = false, action?: () => void) {
    return <Control className="dates-pill" pressed={selected} action={action ?? (selected ? undefined : () => setPending(label))}>{label}</Control>;
  }

  return (
    <main className="phone-shell dates-shell" lang={locale}>
      <header className="dates-header">
        <a href={view === 'pick' ? href('/planning') : datesHref()} aria-label={c.datesBack}><GlyphIcon name="back" size={22} /></a>
        <h1>{title}</h1>
        <button type="button" aria-label={c.datesProfile} onClick={() => setPending(c.datesProfile)}><Orb /></button>
      </header>
      <div className="dates-content">
        {view === 'pick' && <>
          <section className="dates-panel dates-hero">
            <h2>{c.datesQuestion}</h2><p>{c.datesIntro}</p>
          </section>
          <div className="dates-event-grid">
            {events.map(([event, icon, tone, suffix]) => {
              const name = c[`dates${event}`];
              return <Control key={event} className="dates-event" href={suffix ? datesHref(suffix) : undefined} action={() => setPending(name)}>
                <span data-tone={tone} className="dates-event-colour" aria-hidden="true" />
                <span className="dates-icon"><GlyphIcon name={icon} size={20} /></span>
                <strong>{name}</strong><small>{c[`dates${event}Copy`]}</small>
              </Control>;
            })}
          </div>
          <Section title={c.datesSaved}>
            <div className="dates-panel"><Row title={c.datesSavedGriha} copy={c.datesEight} icon="bookmark" tone="home" href={datesHref('/results')} /></div>
          </Section>
        </>}
        {view === 'range' && <>
          <div className="dates-panel"><Row title={c.datesGriha} copy={c.datesGrihaCopy} icon="home2" tone="home" href={datesHref()} /></div>
          <Section title={c.datesWhen}>
            <div className="dates-segment">{choice(c.datesThirty)}{choice(c.datesThreeMonths)}{choice(c.datesPick, true)}</div>
            <div className="dates-pair">
              <div><small>{c.datesFrom}</small><strong>{c.datesStart}</strong></div>
              <div><small>{c.datesTo}</small><strong>{c.datesEnd}</strong></div>
            </div>
            <p className="dates-note">{c.datesDhanurmasa}</p>
          </Section>
          <Section title={c.datesWhose}>
            <div className="dates-controls">
              {choice(c[profiles.asha.label], true)}
              {choice(c[profiles.ravi.label], withRavi, () => setWithRavi(!withRavi))}
              {choice(c.datesAddFamily)}
            </div>
            <p className="dates-note">{c.datesAddingRavi}</p>
          </Section>
          <Section title={c.datesTimeOfDay}>
            <div className="dates-controls">{choice(c.datesAny, true)}{choice(c.datesMorning)}{choice(c.datesWeekends)}</div>
          </Section>
          <a className="dates-pill dates-primary dates-find" href={href(root + '/results', withRavi ? { together: '1' } : undefined)}><GlyphIcon name="search" size={17} />{c.datesFind}</a>
        </>}
        {view === 'results' && <>
          <section className="dates-panel dates-hero">
            <span className="dates-kicker">{c.datesGriha}</span>
            <h2>{onlyTogether ? c.datesWithRavi : c.datesEight}</h2>
            <p>{onlyTogether ? c.datesRaviDays : c.datesSummary}</p>
          </section>
          <div className="dates-toolbar">
            <div className="dates-segment">{choice(c.datesList, true)}{choice(c.datesCalendar)}</div>
            <Control className="dates-pill" action={() => setPending(c.datesFilters)}><GlyphIcon name="filter" size={17} />{c.datesFilters}</Control>
          </div>
          {results.map(({ month, monthISO, rows }) => {
            const visible = onlyTogether ? rows.filter(row => row.withRavi) : rows;
            return visible.length > 0 && <Section key={month} title={c[month]}><DateRows c={c} rows={visible} monthISO={monthISO} openDetails={() => setDetailsOpen(true)} /></Section>;
          })}
          <div className="dates-panel dates-together">
            <Row title={onlyTogether ? c.datesEight : c.datesWithRavi} copy={onlyTogether ? c.datesSummary : c.datesRaviDays} icon="family" tone="wedding" action={() => setOnlyTogether(!onlyTogether)} />
          </div>
        </>}
        {view === 'child' && <>
          <div className="dates-panel"><Row title={c.datesFor} copy={c[profiles.kabir.label]} icon="baby" tone="wedding" action={() => setPending(c.datesProfile)} /></div>
          <div className="dates-panel dates-milestones">
            <Row title={c.datesNaming} copy={c.datesNamingCopy} icon="pen" tone="purchase" href={href('/more/baby-names')} />
            <Row title={c.datesFood} copy={c.datesFoodCopy} icon="spark" tone="food" href="#first-food" />
          </div>
          <Section title={c.datesFoodHeading} id="first-food">
            <DateRows c={c} rows={firstFood} monthISO="2026-12" />
          </Section>
          <button type="button" className="dates-pill dates-see-all" onClick={() => setPending(c.datesSeeAll)}>{c.datesSeeAll}</button>
          <p className="dates-info"><GlyphIcon name="info" size={16} />{c.datesDoctor}</p>
          <div className="dates-milestones dates-stack">
            <Row title={c.datesHaircut} copy={c.datesHaircutCopy} icon="family" badge={c.comingSoon} action={() => setPending(c.datesHaircut)} />
            <Row title={c.datesPiercing} copy={c.datesSameFlow} icon="ring" badge={c.comingSoon} action={() => setPending(c.datesPiercing)} />
            <Row title={c.datesLearning} copy={c.datesSameFlow} icon="study" badge={c.comingSoon} action={() => setPending(c.datesLearning)} />
          </div>
        </>}
        <footer>{c.datesFooter}</footer>
      </div>
      <BottomNav floating active="planning" label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
      <div className="dates-detail">
        <Sheet open={detailsOpen} onClose={() => setDetailsOpen(false)} title={c.datesDetails} closeLabel={c.closeSheet}>
          <DateDetails c={c} comingSoon={setPending} />
        </Sheet>
      </div>
      <Sheet open={Boolean(pending)} onClose={() => setPending('')} title={pending} closeLabel={c.closeSheet}>
        <p>{c.comingSoon}</p>
      </Sheet>
    </main>
  );
}
