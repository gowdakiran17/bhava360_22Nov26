import { catalogue, type Locale } from '@bhava360/i18n';
import type { ReportsHubDTO, YearAheadDTO } from '../../../../api/src/consumer/reports';

type Strings = ReturnType<typeof catalogue>;
export type HubDisplay = {
  year?: string;
  availability?: 'ready' | 'later';
  name: string;
  date: string;
  intro: string;
  numberArt: string;
  numbers: string;
  western: string;
  edge: string;
  ready: boolean;
  numerologyEnabled?: boolean;
};

type Checklist = { lines: string[]; ai: boolean };
type Period = { label: string; planet: string; title: string; dates: string; copy: string };
export type YearDisplay = {
  year: string;
  addBirthTime?: boolean;
  forName: string;
  chart: string;
  byline: string;
  summary: Checklist;
  periods: Period[];
  note: string;
  shifts: { title: string; date: string; copy: string }[];
  windows: { months: string; title: string; date: string; copy: string }[];
  areas: { text: string; ai: boolean }[];
  tips: Checklist;
};

const areas = {
  career: { slug: 'career', title: 'reportsCareer', teaser: 'reportsCareerTeaser', copy: 'reportsCareerCopy', art: 'work', minutes: 6 },
  relationships: { slug: 'love-marriage', title: 'reportsRelationships', teaser: 'reportsRelationshipsTeaser', copy: 'reportsRelationshipsCopy', art: 'love', minutes: 6 },
  money: { slug: 'money', title: 'reportsMoney', teaser: 'reportsMoneyTeaser', copy: 'reportsMoneyCopy', art: 'money', minutes: 5 },
  health: { slug: 'health', title: 'reportsHealth', teaser: 'reportsHealthTeaser', copy: 'reportsHealthCopy', art: 'health', minutes: 4 },
} as const;
export const hubAreas = [areas.career, areas.relationships, areas.money, areas.health];
export const yearAreas = [areas.career, areas.money, areas.relationships, areas.health];
export const shiftArt = [
  { icon: 'orbit', tone: 'inner' },
  { icon: 'globe', tone: 'family' },
  { icon: 'globe', tone: 'health' },
] as const;
export const windowSlots = [1, 2, 3, 4, 5, 6] as const;
export type ReportProps = {
  c: Strings;
  sample: boolean;
  openNotice: (title: string) => void;
  localized: (path: string) => string;
};

function fill(copy: string, values: Record<string, string>) {
  return copy.replace(/\{(\w+)\}/g, (_, key: string) => values[key]);
}

export function formatters(locale: Locale, timeZone: string) {
  const date = new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'short', year: 'numeric' });
  return {
    date: (instant: string) => date.format(new Date(instant)),
    month: (instant: string) => new Intl.DateTimeFormat(locale, { timeZone, month: 'short' }).format(new Date(instant)),
    monthStamp: (month: string) => new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC', month: 'short', year: 'numeric',
    }).format(new Date(month + '-01T12:00:00Z')),
    number: (number: number) => new Intl.NumberFormat(locale, { useGrouping: false }).format(number),
  };
}

function signs(c: Strings, rising?: string | null, moon?: string | null) {
  return [
    rising && fill(c.reportsLiveRising, { sign: rising }),
    moon && fill(c.reportsLiveMoon, { sign: moon }),
  ].filter(Boolean);
}

export function hubDisplay(c: Strings, locale: Locale, name: string, data: ReportsHubDTO | null): HubDisplay {
  const { date, number } = formatters(locale, data?.timeZone ?? 'UTC');
  const first = data?.feed;
  const chart = signs(c, first?.rising, first?.moon).join(' · ');
  const lifePath = first?.lifePath != null ? number(first.lifePath) : null;
  const birthday = first?.birthday != null ? number(first.birthday) : null;
  const western = [
    first?.western.sun && fill(c.reportsLiveSun, { sign: first.western.sun }),
    ...signs(c, first?.western.rising, first?.western.moon).reverse(),
  ].filter(Boolean).join(' · ');
  return {
    year: number(2027),
    availability: data && !data.availabilityReason && first ? 'ready' : 'later',
    name: name || c.appName,
    date: data && name ? fill(c.reportsLiveDate, { date: date(data.instantUtc), name }) : '',
    intro: chart,
    numberArt: [lifePath, birthday].filter(Boolean).join('·') || '–',
    numbers: lifePath && birthday ? fill(c.reportsLiveNumbers, { lifePath, birthday }) : '',
    western: western,
    edge: first?.western.rising ? c.reportsLiveWestern : '',
    ready: Boolean(first),
    numerologyEnabled: first?.numerologyEnabled ?? false,
  };
}

export function yearDisplay(c: Strings, locale: Locale, name: string, data: YearAheadDTO | null): YearDisplay {
  const { date, month, monthStamp, number } = formatters(locale, data?.timeZone ?? 'UTC');
  const feed = data?.feed;
  const unavailable = c.reportLiveUnavailable;
  const chart = [...signs(c, feed?.rising, feed?.moon), data?.city].filter(Boolean).join(' · ');
  const periodDate = (stamp: string | { month: string } | null) =>
    typeof stamp === 'string' ? date(stamp) : stamp ? monthStamp(stamp.month) : null;
  const periods = [c.reportsNow, c.reportsLiveNext].map((label, index) => {
    const period = feed?.periods[index];
    const from = periodDate(period?.start ?? null);
    const until = periodDate(period?.end ?? null);
    return {
      label, planet: period?.lord ?? label, title: period?.title ?? '',
      dates: from && until ? from + ' – ' + until
        : from ? fill(c.reportsLiveFrom, { date: from })
        : until ? fill(c.reportsLiveUntil, { date: until }) : '',
      copy: period?.text ?? unavailable,
    };
  });
  const checklist = (value: Checklist | undefined) => value?.lines.length ? value : { lines: [unavailable], ai: false };
  const seenShiftCopy = new Set<string>();
  const seenWindowCopy = new Set<string>();
  function uniqueCopy(copy: string | null, seen: Set<string>) {
    if (!copy || seen.has(copy)) return '';
    seen.add(copy);
    return copy;
  }
  return {
    year: number(data?.year ?? 2027),
    addBirthTime: data?.birthTimeKnown === false,
    forName: name ? fill(c.reportsLiveFor, { name }) : c.reportsYear,
    chart,
    byline: data ? fill(c.reportsLiveByline, { date: date(data.instantUtc), minutes: number(8) }) : '',
    summary: checklist(feed?.summary),
    periods,
    note: feed?.periodNote ?? unavailable,
    shifts: (feed?.shifts ?? []).map(shift => {
      return {
        title: shift?.planet ? fill(c.reportsLiveShift, { planet: shift.planet }) : unavailable,
        date: fill(c.reportsLiveFrom, { date: date(shift.atUtc) }),
        copy: uniqueCopy(shift?.text ?? null, seenShiftCopy),
      };
    }),
    windows: (feed?.windows ?? []).map(window => {
      const end = new Date(Date.parse(window.endUtc) - 1).toISOString();
      const firstMonth = month(window.startUtc);
      const lastMonth = month(end);
      const months = firstMonth === lastMonth ? firstMonth : firstMonth + '–' + lastMonth;
      return {
        months, title: window.title ?? months,
        date: date(window.startUtc) + ' – ' + date(end),
        copy: uniqueCopy(window.text, seenWindowCopy),
      };
    }),
    areas: yearAreas.map((_, index) => ({
      text: feed?.areas[index]?.text ?? unavailable,
      ai: feed?.areas[index]?.ai ?? false,
    })),
    tips: checklist(feed?.tips),
  };
}
