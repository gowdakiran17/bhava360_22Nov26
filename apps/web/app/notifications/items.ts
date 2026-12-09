import { catalogue, festivalNameKeys, notificationsCatalogue, type Locale } from '@bhava360/i18n';
import type { EclipsesDTO } from '../../../api/src/consumer/eclipses';
import type { DashaDTO } from '../../../api/src/consumer/dasha';
import type { FestivalsDTO } from '../../../api/src/consumer/festivals';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { timeRangeFormatter } from '../../lib/time-range';
import { civilDay } from '../../lib/consumer-device';

const dayMs = 86_400_000;
export function addDays(date: string, days: number) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * dayMs).toISOString().slice(0, 10);
}

type HomeFeed = NonNullable<HomeDTO['feed']>;
type Festival = NonNullable<FestivalsDTO['feed']>['festivals'][number];
export type NoticeFeeds = {
  home?: Pick<HomeDTO, 'profileId' | 'timeZone' | 'localDate'> & {
    feed: {
      times: Pick<HomeFeed['times'], 'best'> & Partial<Pick<HomeFeed['times'], 'traditional'>>;
      lifeArea?: Pick<NonNullable<HomeFeed['lifeArea']>, 'area' | 'headline'>;
    } | null;
  };
  dasha?: Pick<DashaDTO, 'profileId' | 'timeZone' | 'localDate'> & {
    feed: Pick<NonNullable<DashaDTO['feed']>, 'nextSub'> | null;
  };
  festivals: readonly FestivalsDTO[];
  eclipses?: EclipsesDTO;
};

export type Notice = { id: string; date: string; title: string; detail?: string; href: string; reminder?: boolean };
type Preferences = {
  me: readonly boolean[];
  dasha: boolean;
  planning: (name: string) => string;
};

const festivalGroups: Partial<Record<Festival['id'], string>> = {
  ekadashi: 'Ekadashi', utpanna: 'Ekadashi', mokshada: 'Ekadashi',
  pradosh: 'PradoshShort', sankashti: 'Sankashti', purnima: 'MoonPair', amavasya: 'MoonPair',
  ugadi: 'Major', deepavali: 'Major', sankranti: 'Major', christmas: 'Major',
  vivah: 'Major', subramanya: 'Major', dhanu: 'Major', hanuman: 'Major', datta: 'Major',
};

export function noticeItems(
  profile: string, locale: Locale, feeds: NoticeFeeds, preferences: Preferences, now: Date, inbox = false,
): Notice[] {
  const home = feeds.home?.profileId === profile ? feeds.home : undefined;
  const dasha = feeds.dasha?.profileId === profile ? feeds.dasha : undefined;
  const festivals = feeds.festivals.filter(feed => feed.profileId === profile);
  const zone = home?.timeZone ?? dasha?.timeZone ?? festivals[0]?.timeZone;
  if (!zone) return [];

  const c = catalogue(locale);
  const copy = notificationsCatalogue(locale);
  const today = civilDay(zone, now);
  const tomorrow = addDays(today, 1);
  const weekday = new Date(today + 'T00:00:00Z').getUTCDay();
  const monday = addDays(today, -((weekday + 6) % 7));
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric', minute: '2-digit', timeZone: zone,
    hourCycle: locale === 'en' ? undefined : 'h23',
  });
  const timeRange = timeRangeFormatter(locale, zone);
  const dayLabel = (value: string) => date.format(new Date(value + 'T00:00:00Z'));
  const href = (path: string, query: Record<string, string> = {}, anchor = '') =>
    path + '?' + new URLSearchParams({ lang: locale, ...query }) + (anchor ? '#' + anchor : '');
  const enabled = (id: string) => preferences.planning('reminder:' + id) === 'on';
  const items = new Map<string, Notice>();
  function add(item: Notice) {
    items.set(item.id, item);
  }

  if (home?.localDate === today && home.feed) {
    const best = home.feed.times?.best;
    if (best) {
      add({
        id: 'best:' + today, date: today, title: copy.best,
        detail: locale === 'en'
          ? time.formatRange(new Date(best.startUtc), new Date(best.endUtc))
          : timeRange(best),
        href: href('/', {}, 'home-times'), reminder: preferences.me[1],
      });
    }
    if (preferences.me[0]) {
      add({ id: 'today:' + today, date: today, title: c.meToday, href: href('/', {}, 'home-period'), reminder: true });
    }
    if (preferences.me[2]) {
      add({ id: 'weekly:' + monday, date: today, title: c.meWeekly, href: href('/planning', { view: 'week' }, 'plan-dates'), reminder: true });
    }
  }

  const firstFestivalDay = inbox ? addDays(today, -14) : today;
  const lastFestivalDay = inbox ? addDays(today, 14) : tomorrow;
  const timing = preferences.planning('reminder-timing') || 'SameDay';
  for (const feed of festivals) {
    for (const event of feed.feed?.festivals ?? []) {
      if (event.date < firstFestivalDay || event.date > lastFestivalDay) continue;
      const group = festivalGroups[event.id];
      const timed = timing === 'Both' || timing === (event.date === today ? 'SameDay' : 'DayBefore');
      const name = festivalNameKeys[event.id];
      if (!name) continue;
      add({
        id: 'festival:' + event.id + ':' + event.date, date: event.date, title: c[`festivals${name}`],
        detail: dayLabel(event.date), href: href('/planning/festivals', { month: event.date.slice(0, 7) }, 'festival-' + event.id + '-' + event.date),
        reminder: enabled(event.id + ':' + event.date) || (event.date === tomorrow && preferences.me[3]) ||
          Boolean(group && timed && enabled(group)),
      });
    }
  }

  if (inbox) {
    try {
      const reminder = JSON.parse(preferences.planning('home-reminder') || 'null');
      if (typeof reminder?.startUtc === 'string' && Number.isFinite(Date.parse(reminder.startUtc))) {
        const start = new Date(reminder.startUtc);
        add({ id: 'home-reminder:' + reminder.startUtc, date: civilDay(zone, start), title: c.homeV14ReminderTitle,
          detail: dayLabel(civilDay(zone, start)) + ' · ' + time.format(start), href: href('/'), reminder: true });
      }
    } catch {
      // A damaged local reminder should not prevent the inbox from opening.
    }
  }

  const eclipseFeed = feeds.eclipses?.profileId === profile ? feeds.eclipses.feed : null;
  if (eclipseFeed && enabled('Eclipses')) {
    const eclipseEvents = [...eclipseFeed.events, ...(eclipseFeed.nextVisible ? [eclipseFeed.nextVisible] : [])];
    for (const event of eclipseEvents) {
      const day = civilDay(zone, new Date(event.maximumUtc));
      const timed = timing === 'Both' || timing === (day === today ? 'SameDay' : 'DayBefore');
      if (!event.visible || !timed || (day !== today && day !== tomorrow)) continue;
      add({
        id: 'eclipse:' + event.maximumUtc, date: day,
        title: event.kind === 'solar' ? c.panEclipseSolar : c.panEclipseLunar,
        detail: dayLabel(day),
        href: href('/planning/festivals', { month: day.slice(0, 7) }, 'festival-eclipses'),
        reminder: true,
      });
    }
  }

  const nextSub = dasha?.feed?.nextSub;
  if (nextSub) {
    const next = new Date(nextSub.startUtc);
    if (+next > +now && +next - +now <= 30 * dayMs) {
      add({
        id: 'dasha:' + nextSub.startUtc, date: civilDay(zone, next), title: copy.dasha, detail: dayLabel(civilDay(zone, next)),
        href: href('/chart/dasha'), reminder: preferences.dasha,
      });
    }
  }

  if (enabled('planner:' + today)) {
    add({ id: 'plan:' + today, date: today, title: copy.plannedDay, detail: dayLabel(today), href: href('/planning', {}, 'plan-day-' + today), reminder: true });
  }
  if (enabled('planner-evening') && enabled('planner:' + tomorrow)) {
    add({ id: 'plan-eve:' + tomorrow, date: tomorrow, title: copy.plannedDay, detail: dayLabel(tomorrow), href: href('/planning', {}, 'plan-day-' + tomorrow), reminder: true });
  }
  if (weekday === 0 && enabled('planner-digest')) {
    add({ id: 'plan-digest:' + today, date: today, title: c.plannerDigest, href: href('/planning', {}, 'plan-dates'), reminder: true });
  }
  if (enabled('tithi:' + today)) {
    add({ id: 'tithi:' + today, date: today, title: copy.tithi, detail: dayLabel(today), href: href('/planning/panchang', { date: today }), reminder: true });
  }

  return [...items.values()];
}

export type NoticeHistory = Record<string, { seenAt: number; cleared?: true }>;

export function readHistory(storage: Pick<Storage, 'getItem'>, profile: string): NoticeHistory {
  try {
    const value: unknown = JSON.parse(storage.getItem(historyKey(profile)) ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return value as NoticeHistory;
  } catch {
    return {};
  }
}

export function historyKey(profile: string) {
  return 'bhava360:notifications:' + profile;
}

export function recordNotices(history: NoticeHistory, items: readonly Notice[], now: number, clear = false): NoticeHistory {
  const entries = Object.entries(history).filter(([, entry]) => entry?.seenAt >= now - 62 * dayMs);
  const next = Object.fromEntries(entries);
  for (const { id } of items) {
    if (clear) next[id] = { seenAt: now, cleared: true };
    else next[id] ??= { seenAt: now };
  }
  return next;
}
