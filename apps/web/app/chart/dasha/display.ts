import type { DashaDTO } from '../../../../api/src/consumer/dasha';
import { dashaCatalogue, type Locale } from '@bhava360/i18n';
import { chartDate, chartPosition } from '../live-display';

export type Segment = { start: number; end: number; active?: boolean };
type Period = {
  id: string; lord: string; caption: string; title: string; note: string;
  current: boolean; past?: boolean; segment?: Segment;
};
type Reading = { text: string | null; aiLine: string | null };
export type DashaDisplay = {
  today: string; timeZone: string;
  headline: string; overview: Reading;
  main: Period[]; sub: Period[];
  axis: string[]; mainMarker?: number; subMarker?: number;
  periodTitle: string; periodLabel: string; periodHeadline: string;
  placementsTitle: string; placements: [string, string];
  nextTitle: string; nextNote: string; nextId?: string;
  finerTitle: string; finerLabel: string; finerHeadline: string;
  finer: { title: string; dates: string; current: boolean }[];
  subReading: Reading; tries: [string, string]; traditionTitle: string; tradition: string;
  eventBar: { title: string; caption: string };
};
type Stamp = string | { month: string } | null;

export function liveDasha(data: DashaDTO, locale: Locale): DashaDisplay | null {
  if (!data.feed) return null;
  const c = dashaCatalogue(locale);
  const { instantUtc: today, timeZone, feed } = data;
  const f = (value: string, options: Intl.DateTimeFormatOptions) => chartDate(locale, timeZone, value, options);
  const stamp = (value: Stamp) => typeof value === 'string' ? value : value?.month;
  const date = (value: Stamp) => {
    const d = stamp(value);
    return d ? f(d, { day: d.length === 7 ? undefined : 'numeric', month: 'short', year: 'numeric' }) : c.soon;
  };
  const year = (d: string) => f(d, { year: 'numeric' });
  const range = (a: Stamp, b: Stamp) => a && b ? date(a) + ' – ' + date(b) : c.soon;
  const major = feed.main?.lord;
  const minor = feed.sub?.lord;
  const pair = (a: string | null | undefined, b: string | null | undefined) => a && b ? a + '–' + b : c.soon;
  const time = Date.parse(today);
  const axisStart = feed.birthDate;
  const birthYear = Number(axisStart.slice(0, 4));
  const years = Math.max(80, Math.ceil((Number(data.localDate.slice(0, 4)) - birthYear) / 20) * 20);
  const axisEnd = String(birthYear + years) + axisStart.slice(4);
  const axis = Array.from({ length: years / 20 + 1 }, (_, index) => new Intl.NumberFormat(locale).format(index * 20));
  const age = (value: string) => {
    const civil = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(value));
    return Math.max(0, Number(civil.slice(0, 4)) - birthYear - Number(civil.slice(4) < axisStart.slice(4)));
  };
  const contains = (a: string, b: string) => Date.parse(a) <= time && time < Date.parse(b);
  const main: Period[] = feed.mainPeriods.filter(p => p.endUtc > axisStart && p.startUtc < axisEnd)
    .map(({ lord, startUtc, endUtc, text }, index) => {
      const current = contains(startUtc, endUtc);
      return {
        id: 'main-' + index, lord: lord ?? c.soon, title: (lord ?? c.soon) + ' · ' + year(startUtc) + '–' + year(endUtc),
        note: text ?? c.soon,
        caption: c.ageRange.replace('{range}', new Intl.NumberFormat(locale).format(age(startUtc)) + '–' +
          new Intl.NumberFormat(locale).format(age(endUtc))),
        current, segment: { start: chartPosition(axisStart, axisEnd, startUtc), end: chartPosition(axisStart, axisEnd, endUtc), active: current },
      };
    });
  if (!main.length && major) main.push({
    id: 'main', lord: major, title: major, note: feed.overview.text ?? c.soon, caption: c.soon, current: true,
  });
  const a = stamp(feed.main?.start ?? null), b = stamp(feed.main?.end ?? null);
  const sub: Period[] = feed.subPeriods.map(({ lord, startUtc, endUtc }, index) => {
    const current = contains(startUtc, endUtc);
    return {
      id: 'sub-' + index, lord: lord ?? c.soon, title: pair(major, lord),
      note: range(startUtc, endUtc), caption: f(startUtc, { month: 'short', year: 'numeric' }),
      current, past: Date.parse(endUtc) <= time,
      segment: a && b ? { start: chartPosition(a, b, startUtc), end: chartPosition(a, b, endUtc), active: current } : undefined,
    };
  });
  if (!sub.length && minor) sub.push({
    id: 'current-sub', lord: minor, title: pair(major, minor), current: true,
    note: range(feed.sub?.start ?? null, feed.sub?.end ?? null), caption: c.soon,
  });
  const next = (p: typeof feed.nextMain, template: string) => p?.lord
    ? template.replace('{planet}', p.lord).replace('{date}', date(p.startUtc)) : c.soon;
  const activeSub = feed.subPeriods.findIndex(p => p.startUtc === feed.nextSub?.startUtc);
  return {
    today, timeZone, headline: [major && c.liveMain.replace('{planet}', major), minor && c.liveSub.replace('{planet}', minor)]
      .filter(Boolean).join(' · ') || c.soon,
    overview: feed.overview, subReading: feed.subReading,
    main, sub, axis, mainMarker: chartPosition(axisStart, axisEnd, today),
    subMarker: a && b && sub.length ? chartPosition(a, b, today) : undefined,
    periodTitle: major ? c.liveMain.replace('{planet}', major) : c.main,
    periodLabel: c.main + ' · ' + range(feed.main?.start ?? null, feed.main?.end ?? null),
    periodHeadline: feed.areas.length ? feed.areas.slice(0, 2).join(' · ') : c.soon,
    placementsTitle: major ? c.liveBrings.replace('{planet}', major) : c.liveFocus,
    placements: [feed.areas[0] ?? c.soon, feed.areas[1] ?? c.soon],
    nextTitle: next(feed.nextSub, c.liveNextSub),
    nextNote: next(feed.nextMain, c.liveNextMain),
    nextId: activeSub >= 0 ? 'sub-' + activeSub : undefined,
    finerTitle: minor ? c.liveSub.replace('{planet}', minor) : c.subPeriods,
    finerLabel: pair(major, minor) + ' · ' + range(feed.sub?.start ?? null, feed.sub?.end ?? null),
    finerHeadline: feed.areas[2] ?? c.soon,
    finer: feed.finerPeriods.map(p => {
      const short = { day: 'numeric', month: 'short' } as const;
      const dates = year(p.startUtc) === year(p.endUtc)
        ? f(p.startUtc, short) + ' – ' + f(p.endUtc, { ...short, year: '2-digit' })
        : range(p.startUtc, p.endUtc);
      return { title: pair(minor, p.lord), dates, current: contains(p.startUtc, p.endUtc) };
    }),
    tries: [c.soon, c.soon], traditionTitle: minor ?? c.liveFocus, tradition: c.soon,
    eventBar: { title: major ?? c.soon, caption: a && b ? year(a) + '–' + year(b) : c.soon },
  };
}
