import type { DashaDTO } from '../../../../api/src/consumer/dasha';
import { catalogue, chartToolsCatalogue, dashaCatalogue, type Locale } from '@bhava360/i18n';
import { optionalDate } from '../../../lib/optional-date';
import { chartCivilDate, chartDate, chartPosition } from '../live-display';

export type DashaSystem = 'vimshottari' | 'yogini' | 'chara' | 'ashtottari' | 'narayana';
export type Segment = { start: number; end: number; active?: boolean };
type Period = {
  id: string; lord: string; caption: string; title: string; note: string;
  wording?: string | null; dates?: { start: string; end: string };
  current: boolean; past?: boolean; segment?: Segment;
};
type Reading = { text: string | null; aiLine: string | null };
export type DashaDisplay = {
  today: string; timeZone: string;
  headline: string; overview: Reading;
  main: Period[]; sub: Period[];
  axis: string[]; mainMarker?: number; subMarker?: number;
  periodTitle: string; periodLabel: string; periodHeadline: string; periodIntro?: string;
  placementsTitle: string; placements: [string, string];
  nextTitle: string; nextNote: string; nextId?: string;
  finerTitle: string; finerLabel: string; finerHeadline: string;
  finer: { title: string; dates: string; current: boolean }[];
  subReading: Reading; tries: [string, string]; traditionTitle: string; tradition: string;
  changes?: { name: string; date: string }[];
  compare?: { label: string; title: string; text?: string }[];
  empty?: string;
  junction?: string;
  eventBar: { title: string; caption: string };
};
type Stamp = string | { month: string } | null;

export function liveDasha(data: DashaDTO, locale: Locale): DashaDisplay | null {
  if (!data.feed) return null;
  const c = dashaCatalogue(locale);
  const labels = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const empty = data.feed.missingBirthTime ? labels.chartAddBirthTime : labels.chartNoDates;
  const noReading = labels.chartReadingUnavailable;
  const { instantUtc: today, timeZone, feed } = data;
  const f = (value: string, options: Intl.DateTimeFormatOptions) => chartDate(locale, timeZone, value, options);
  const stamp = (value: Stamp) => typeof value === 'string' ? value : value?.month;
  const date = (value: Stamp) => {
    const d = stamp(value);
    return d ? f(d, { day: d.length === 7 ? undefined : 'numeric', month: 'short', year: 'numeric' }) : empty;
  };
  const year = (d: string) => f(d, { year: 'numeric' });
  const range = (a: Stamp, b: Stamp) => a && b ? date(a) + ' – ' + date(b) : empty;
  const active = feed.mainPeriods.find(p =>
    Date.parse(p.startUtc) <= Date.parse(today) && Date.parse(today) < Date.parse(p.endUtc));
  const major = feed.main?.lord ?? active?.lord;
  const minor = feed.sub?.lord;
  const pair = (a: string | null | undefined, b: string | null | undefined) => a && b ? a + '–' + b : empty;
  const time = Date.parse(today);
  const axisStart = optionalDate(feed.birthDate) ? feed.birthDate : undefined;
  const birthYear = Number(axisStart?.slice(0, 4));
  const years = Math.max(80, Math.ceil((Number(data.localDate.slice(0, 4)) - birthYear) / 20) * 20);
  const axisEnd = axisStart && String(birthYear + years) + axisStart.slice(4);
  const axis = axisStart ? Array.from({ length: years / 20 + 1 }, (_, index) => new Intl.NumberFormat(locale).format(index * 20)) : [];
  const age = (value: string, start: string) => {
    const civil = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(value));
    return Math.max(0, Number(civil.slice(0, 4)) - birthYear - Number(civil.slice(4) < start.slice(4)));
  };
  const contains = (a: string, b: string) => Date.parse(a) <= time && time < Date.parse(b);
  const boundaryWindow = 180 * 86400000;
  const start = Date.parse(stamp(feed.main?.start ?? null) ?? '');
  const end = Date.parse(stamp(feed.main?.end ?? null) ?? '');
  const junction = start <= time && time < end
    ? end - time <= boundaryWindow ? c.dashaSystemJunction
      : time - start <= boundaryWindow ? c.dashaSystemJunctionRecent : undefined
    : undefined;
  const duration = new Intl.NumberFormat(locale, { style: 'unit', unit: 'year' });
  const main: Period[] = feed.mainPeriods
    .map(period => {
      const { lord, startUtc, endUtc, text } = period;
      const current = contains(startUtc, endUtc);
      return {
        id: startUtc, lord: lord ?? empty, title: (lord ?? empty) + ' · ' + year(startUtc) + '–' + year(endUtc),
        note: 'years' in period && typeof period.years === 'number'
          ? range(startUtc, endUtc) + ' · ' + duration.format(period.years)
          : range(startUtc, endUtc),
        wording: text,
        dates: { start: chartCivilDate(startUtc, timeZone), end: chartCivilDate(endUtc, timeZone) },
        caption: axisStart ? c.ageRange.replace('{range}', new Intl.NumberFormat(locale).format(age(startUtc, axisStart)) + '–' +
          new Intl.NumberFormat(locale).format(age(endUtc, axisStart))) : '',
        current, past: Date.parse(endUtc) <= time, segment: axisStart && axisEnd ? {
          start: chartPosition(axisStart, axisEnd, startUtc), end: chartPosition(axisStart, axisEnd, endUtc), active: current,
        } : undefined,
      };
    });
  if (!main.length && major) main.push({
    id: 'main', lord: major, title: major, current: true,
    note: range(feed.main?.start ?? null, feed.main?.end ?? null),
    wording: feed.overview.text, caption: empty,
  });
  const a = stamp(feed.main?.start ?? null), b = stamp(feed.main?.end ?? null);
  const subId = (startUtc: string) => 'sub-' + Date.parse(startUtc);
  const sub: Period[] = feed.subPeriods.map(({ lord, startUtc, endUtc }) => {
    const current = contains(startUtc, endUtc);
    return {
      id: subId(startUtc), lord: lord ?? empty, title: pair(major, lord),
      note: range(startUtc, endUtc), caption: f(startUtc, { month: 'short', year: 'numeric' }),
      current, past: Date.parse(endUtc) <= time,
      segment: a && b ? { start: chartPosition(a, b, startUtc), end: chartPosition(a, b, endUtc), active: current } : undefined,
    };
  });
  if (!sub.length && minor) sub.push({
    id: 'current-sub', lord: minor, title: pair(major, minor), current: true,
    note: range(feed.sub?.start ?? null, feed.sub?.end ?? null), caption: empty,
  });
  const next = (p: typeof feed.nextMain, template: string) => p?.lord
    ? template.replace('{planet}', p.lord).replace('{date}', date(p.startUtc)) : empty;
  const nextSub = feed.subPeriods.find(p => p.startUtc === feed.nextSub?.startUtc);
  const later = (p: { startUtc: string }) => Date.parse(p.startUtc) > time;
  const changes = [
    ...feed.mainPeriods.filter(later).slice(0, 2).map(p => [p, c.liveNextMain] as const),
    ...feed.subPeriods.filter(later).slice(0, 4).map(p => [p, c.liveNextSub] as const),
  ].sort(([a], [b]) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
  const compare = [active, feed.mainPeriods.find(p => p.startUtc === feed.nextMain?.startUtc)].flatMap((p, index) =>
    p?.lord ? [{
      label: index ? labels.chartNextChapter : labels.chartCurrentChapter,
      title: p.lord + ' · ' + range(p.startUtc, p.endUtc), text: p.text ?? undefined,
    }] : []);
  return {
    empty, compare, junction,
    changes: changes.map(([p, template]) => ({ name: next(p, template), date: p.startUtc })),
    today, timeZone, headline: [major && c.liveMain.replace('{planet}', major), minor && c.liveSub.replace('{planet}', minor)]
      .filter(Boolean).join(' · ') || empty,
    overview: feed.overview, subReading: feed.subReading,
    main, sub, axis, mainMarker: axisStart && axisEnd ? chartPosition(axisStart, axisEnd, today) : undefined,
    subMarker: a && b && sub.length ? chartPosition(a, b, today) : undefined,
    periodIntro: major && a && b ? t.subPeriodsInside.replace('{planet}', major)
      .replace('{start}', year(a)).replace('{end}', f(b, { month: 'short', year: 'numeric' })) : undefined,
    periodTitle: major ? c.liveMain.replace('{planet}', major) : c.main,
    periodLabel: c.main + ' · ' + range(feed.main?.start ?? null, feed.main?.end ?? null),
    periodHeadline: feed.areas.length ? feed.areas.slice(0, 2).join(' · ') : empty,
    placementsTitle: major ? c.liveBrings.replace('{planet}', major) : c.liveFocus,
    placements: [feed.areas[0] ?? empty, feed.areas[1] ?? empty],
    nextTitle: feed.nextSub ? next(feed.nextSub, c.liveNextSub) : next(feed.nextMain, c.liveNextMain),
    nextNote: feed.nextSub && feed.nextMain ? next(feed.nextMain, c.liveNextMain) : '',
    nextId: nextSub && subId(nextSub.startUtc),
    finerTitle: minor ? c.liveSub.replace('{planet}', minor) : c.subPeriods,
    finerLabel: pair(major, minor) + ' · ' + range(feed.sub?.start ?? null, feed.sub?.end ?? null),
    finerHeadline: feed.areas[2] ?? empty,
    finer: feed.finerPeriods.map(p => {
      const short = { day: 'numeric', month: 'short' } as const;
      const dates = year(p.startUtc) === year(p.endUtc)
        ? f(p.startUtc, short) + ' – ' + f(p.endUtc, { ...short, year: '2-digit' })
        : range(p.startUtc, p.endUtc);
      return { title: pair(minor, p.lord), dates, current: contains(p.startUtc, p.endUtc) };
    }),
    tries: [feed.subReading.text ?? noReading, feed.overview.text ?? noReading], traditionTitle: minor ?? c.liveFocus, tradition: noReading,
    eventBar: { title: major ?? empty, caption: a && b ? year(a) + '–' + year(b) : empty },
  };
}
