'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Chip, EmptyState, GlyphIcon } from '@bhava360/ui';
import { SpecNav } from '../spec-nav';

const slots = [
  ['water', 'practiceWater', 'practiceMorning'],
  ['chant', 'practiceChant', 'practiceQuiet'],
  ['meal', 'practiceMeal', 'homeEvening'],
  ['pause', 'practicePause', 'practiceSleep'],
  ['elder', 'practiceElder', 'datesAny'],
] as const;
export type PracticeRow = { id: string; title?: string; detail?: string; when?: string; mantra?: boolean; sample?: boolean };

export function practiceRows(locale: Locale, feed: readonly ({ title: string; detail?: string } | null | undefined)[] | 'sample'): PracticeRow[] {
  const c = catalogue(locale);
  return slots.map(([id, title, when], index) => {
    if (feed === 'sample') return { id, title: c[title], when: c[when], mantra: id === 'chant', sample: true };
    // Home orders the approved entries as deity, mantra, service, food, and habit.
    const entry = feed[[0, 1, 3, 4, 2][index]];
    const mantra = id === 'chant' && !!entry;
    return { id, title: entry?.title, detail: entry?.detail, mantra };
  });
}

export function PracticesView({ locale, rows, notice, unavailable, offline, weekday = 1 }: {
  locale: Locale;
  rows: readonly PracticeRow[];
  notice?: ReactNode;
  unavailable?: ReactNode;
  offline?: boolean;
  weekday?: number | null;
}) {
  const c = catalogue(locale);
  const today = weekday === null ? 0 : (weekday + 6) % 7;
  const [day, setDay] = useState(today);
  const [selected, setSelected] = useState<string>();
  const [done, setDone] = useState<string[]>([]);
  const practice = rows.find(row => row.id === selected);
  const days = [c.panMon, c.panTue, c.datesWed, c.datesThu, c.panFri, c.clothesSat, c.homeSun];
  const weekdayLabels = [c.homeV14WeekdayMon, c.homeV14WeekdayTue, c.homeV14WeekdayWed, c.homeV14WeekdayThu,
    c.homeV14WeekdayFri, c.homeV14WeekdaySat, c.homeV14WeekdaySun];
  const isMonday = today === 0;
  const dayName = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, 11, 7 + day)));
  return <main className="phone-shell practice-page">
    <header className="frame-header">
      {practice ? <button className="frame-back" type="button" onClick={() => setSelected(undefined)} aria-label={c.askBack}>
        <GlyphIcon name="back" size={22} />
      </button> : <a className="frame-back" href={'/?lang=' + locale} aria-label={c.askBack} onClick={event => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && document.referrer.startsWith(location.origin + '/')) {
          event.preventDefault();
          history.back();
        }
      }}><GlyphIcon name="back" size={22} /></a>}
      <h1>{practice?.mantra ? isMonday ? c.practiceMantra : c.practiceChant : practice?.title ?? c.practiceTitle}</h1>
    </header>
    <div className="practice-content">
      {notice}
      {unavailable ?? (practice ? <>
        <div className="practice-hero">
          <small>{isMonday ? c.practiceMondayOptional : weekdayLabels[today]}</small>
          <Chip>{c.practiceFree}</Chip>
          <h2>{practice.mantra && practice.sample ? c.practiceChantSlow : practice.title}</h2>
          <p>{practice.mantra && practice.sample ? c.practiceChantBody : practice.detail ?? c.practiceIntro}</p>
        </div>
        <Card><dl className="practice-facts">
          <div><dt>{c.festivalsWhen}</dt><dd>{practice.mantra && practice.sample ? c.practiceQuietToday : practice.when ?? c.datesAny}</dd></div>
          {practice.mantra && practice.sample && <div><dt>{c.practiceDuration}</dt><dd>{c.practiceThreeMinutes}</dd></div>}
          {practice.mantra && <div><dt>{c.practiceCount}</dt><dd>{practice.sample ? c.practiceChantCount : practice.title}</dd></div>}
        </dl></Card>
        {practice.mantra && practice.sample && <Card title={c.practiceScripts}>
          <p lang="kn">{c.practiceMantraKn}</p><p lang="hi">{c.practiceMantraHi}</p>
        </Card>}
        <Button disabled={offline || done.includes(practice.id)} onClick={() => setDone(previous => [...previous, practice.id])}>
          {done.includes(practice.id) ? c.practiceCompleted : c.practiceDone}
        </Button>
      </> : <>
        <div className="practice-week">
          {days.map((label, index) => <Chip key={index} selected={day === index} onClick={() => setDay(index)}>{label}</Chip>)}
        </div>
        {day === today ? <>
          <Card title={isMonday ? c.practiceMonday : weekdayLabels[today]}><Chip>{c.practiceOptional}</Chip><p>{c.practiceIntro}</p></Card>
          <div className="frame-rows">{rows.map(row => row.title ?
            <button key={row.id} type="button" onClick={() => setSelected(row.id)}>
              <span><strong>{row.title}</strong><small>{row.when ?? row.detail ?? c.practiceOptional}</small></span>
              <GlyphIcon name="chev" size={16} />
            </button> : null)}{!rows.some(row => row.title) && <p>{c.homeV15Unavailable}</p>}</div>
          <small>{c.practiceFooter}</small>
        </> : <EmptyState title={c.practiceUpcoming.replace('{day}', day === 1 ? c.practiceTuesday : dayName)}>
          <p>{c.practiceReview}</p>
          <Button onClick={() => setDay(today)}>{isMonday ? c.practiceSeeMonday : weekdayLabels[today]}</Button>
        </EmptyState>}
      </>)}
    </div>
    <SpecNav locale={locale} active="home" />
  </main>;
}
