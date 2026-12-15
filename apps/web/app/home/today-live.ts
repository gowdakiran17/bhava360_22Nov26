import { catalogue, festivalNameKeys, type Locale } from '@bhava360/i18n';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { compactTimeRange, limbEndFormatter, localizedDateTime, timeRangeFormatter } from '../../lib/time-range';
import { fill } from './chrome';
import type { TodayModel, WindowRow } from './today';

type Range = { startUtc: string; endUtc: string };
export function liveToday(data: HomeDTO, locale: Locale, nowUtc: string): TodayModel {
  const { feed, timeZone, localDate } = data;
  if (!feed) return {};
  const c = catalogue(locale);
  const now = Date.parse(nowUtc);
  const formatter = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone, ...options });
  const civil = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: locale === 'hi' ? 'long' : 'short', day: 'numeric', month: 'short' });
  const time = localizedDateTime(locale, { timeZone, hour: 'numeric' });
  const formatRange = timeRangeFormatter(locale, timeZone);
  const weekday = formatter({ weekday: 'short' });
  const yearDate = formatter({ day: 'numeric', month: 'short', year: 'numeric' });
  const localDay = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const dateOf = (value: string) => localDay.format(new Date(value));
  const at = (date: string) => time(new Date(date)) + (dateOf(date) === localDate ? '' : ' ' + weekday.format(new Date(date)));
  const on = (date: string) => civil.format(new Date(dateOf(date) + 'T12:00:00Z')) + ' · ' + time(new Date(date));
  const active = ({ startUtc, endUtc }: Range) => Date.parse(startUtc) <= now && now < Date.parse(endUtc);
  const festival = (id: keyof typeof festivalNameKeys) => c[`festivals${festivalNameKeys[id]}`];
  const p = feed.panchang;
  const limbEnd = limbEndFormatter(locale, timeZone, p?.nextSunriseUtc ?? null);
  const until = (end: string) => fill(c.panUntilTime, { time: limbEnd(end) });
  const firstYoga = p && (p.sunriseYoga ?? p.yoga);
  const tithi = p && (p.nextTithi && Date.parse(p.tithi.until) <= now ? p.nextTithi : p.tithi);
  const rise = p?.rise ? Date.parse(p.rise) : NaN;
  const set = p?.set ? Date.parse(p.set) : NaN;
  const position = (value: number) => Math.max(0, Math.min(100, 100 * (value - rise) / (set - rise)));
  const tone = (direction: 'support' | 'neutral' | 'caution') => direction === 'support' ? 'Supportive' : direction === 'neutral' ? 'Steady' : 'Take care';
  const toneLabel = (direction: Parameters<typeof tone>[0]) => direction === 'support' ? c.supportive
    : direction === 'neutral' ? c.steady : c.panLiveTakeCare;
  const segments = feed.today?.segments ?? [];
  const segment = segments.find(active);
  const taraUntil = segment?.taraDirection && (segments.slice(segments.indexOf(segment) + 1)
    .find(item => item.taraDirection !== segment.taraDirection)?.startUtc ?? p?.nakshatra.until);
  const chandraFrom = segment?.chandraDirection && ([...segments.slice(0, segments.indexOf(segment))]
    .reverse().find(item => item.chandraDirection !== segment.chandraDirection)?.endUtc ?? segments[0]?.startUtc);
  const start = feed.nextStartDay;
  const gently = feed.nextGoGently;
  const nextVisible = feed.nextVisible;
  const yogaName = (kind: 'amrita' | 'sarvartha') => kind === 'amrita' ? c.homeV13Amrita : c.homeV13Sarvartha;
  const shortDate = (value: string) => localizedDateTime(locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' })(new Date(value));
  const personalDates = [
    ...(start ? [{ date: start.date, title: start.personal ? fill(c.homeReviewStart, { date: shortDate(start.startUtc), window: compactTimeRange(locale, timeZone, start) }) : c.homeV13GeneralStart, detail: start.personal ? undefined : on(start.startUtc), personal: start.personal }] : []),
    ...(gently ? [{ date: dateOf(gently.startUtc), title: c.homeV13GentleTitle, detail: on(gently.startUtc) + ' – ' + on(gently.endUtc), personal: true }] : []),
    ...(nextVisible ? [{ date: dateOf(nextVisible.maximumUtc), title: nextVisible.penumbral ? fill(c.homePenumbral, { date: shortDate(nextVisible.maximumUtc), time: time(new Date(nextVisible.maximumUtc)) })
      : nextVisible.kind === 'solar' ? c.homeV13Solar : c.homeV13Lunar, detail: nextVisible.penumbral ? undefined : on(nextVisible.maximumUtc) }] : []),
  ];
  const upcoming = [
    ...(feed.upcomingFestivals ?? []).map(item => ({
      date: item.date,
      title: item.id === 'datta' ? fill(c.homeEveningObservance, {
        name: festival(item.id), date: localizedDateTime(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })(new Date(item.date + 'T12:00:00Z')),
      }) : festival(item.id),
      detail: item.id === 'sankashti' ? fill(c.homeSankashtiMoonrise, {
        date: shortDate(item.startUtc), time: time(new Date(item.startUtc)),
      }) : (item.id === 'datta' || item.id === 'purnima-fast') && item.endUtc ? fill(c.homeFullMoonEnds, {
        date: shortDate(item.endUtc), time: time(new Date(item.endUtc)),
      }) : item.parana ? c.festivalsParana + ' · ' + on(item.parana.startUtc) + ' – ' + time(new Date(item.parana.endUtc)) : undefined,
    })),
    ...personalDates,
  ].sort((a, b) => a.date.localeCompare(b.date));
  const keyDates = new Set([
    ...(feed.todayFestivals ?? []).map(item => item.date), ...(feed.upcomingFestivals ?? []).map(item => item.date),
    ...personalDates.map(item => item.date), ...(feed.month?.events ?? []).map(item => item.date),
  ]);
  const bands: WindowRow[] = [];
  const rows: { row: WindowRow; start: number }[] = [];
  function window(id: string, title: string, range: Range | null | undefined, options: Partial<WindowRow> = {}) {
    if (!range) return;
    const start = Date.parse(range.startUtc);
    const end = Date.parse(range.endUtc);
    const sameDay = dateOf(range.startUtc) === localDate && dateOf(range.endUtc) === localDate;
    const display = start === end ? at(range.startUtc) : sameDay
      ? formatRange(range) : fill(c.timeRange, { start: at(range.startUtc), end: at(range.endUtc) });
    const row: WindowRow = {
      id, title, time: display,
      current: active(range), past: end <= now, ...options,
    };
    if (rise < set && (options.tone || options.best) && start < set && end > rise) {
      row.range = [position(start), position(end)];
      bands.push(row);
    }
    rows.push({ row, start });
    return row;
  }
  const traditional = feed.times?.traditional;
  const caution = { tone: 'Take care', detail: c.homeV13Routine } as const;
  const cautionRows = [
    window('rahu', c.panRahu, traditional?.rahuKaal, caution),
    window('yama', c.panYama, traditional?.yamaganda, caution),
    window('gulika', c.panGulika, traditional?.gulika, caution),
  ].filter((row): row is WindowRow => !!row);
  feed.times?.amrit?.forEach((range, i) => window('amrit' + i, c.panAmrit, range));
  window('abhijit', c.panAbhijit, traditional?.abhijit);
  feed.times?.durmuhurta?.forEach((range, i) => window('dur' + i, c.panDurmuhurta, range, { ...caution, detail: p?.abhijitExcluded ? c.panWednesdayAbhijit : caution.detail }));
  feed.times?.vishti?.forEach((range, i) => window('vishti' + i, c.panVishti, range));
  feed.todayYogas?.forEach((range, i) => window('yoga' + i, yogaName(range.kind), range));
  feed.times?.starChanges?.forEach(({ at, name }, i) =>
    window('star' + i, fill(c.homeV13MoonEnters, { star: name }), { startUtc: at, endUtc: at }));
  const focusRows = (feed.times?.good ?? []).map((range, i) => window('focus' + i, c.homeV13Focused, range,
    { tone: 'Supportive', detail: c.homeV13FocusCopy })).filter((row): row is WindowRow => !!row);
  const best = window('best', c.homeV13BestSlot, feed.times?.best, { best: true, detail: feed.times?.best?.text });
  const full = rows.sort((a, b) => a.start - b.start).map(({ row }) => row);
  const primary = full.find(row => row.current && (cautionRows.includes(row) || focusRows.includes(row) || row === best))
    ?? full.find(row => row.current);
  for (const row of full) row.current = row === primary;
  const summary = [primary, ...cautionRows.filter(row => !row.past && row !== primary), best === primary || best?.past ? undefined : best]
    .filter((row): row is WindowRow => !!row);
  const shifts: NonNullable<TodayModel['shifts']> = [];
  if (feed.saturn?.available) {
    const saturn = feed.saturn;
    const phases = { rising: c.homeV13Rising, middle: c.homeV13Middle, closing: c.homeV13Closing };
    const currentPhase = saturn.phases.find(phase => phase.phase === saturn.phase);
    const dates = [
      (saturn.nextMove ?? currentPhase?.dates?.endUtc) && fill(c.homeV13Moves, { time: yearDate.format(new Date((saturn.nextMove ?? currentPhase?.dates?.endUtc)!)) }),
      saturn.upcomingReturn && fill(c.homeV13Returns, { time: yearDate.format(new Date(saturn.upcomingReturn)) }),
      saturn.cycle?.endUtc && fill(c.homeV13Ends, { time: yearDate.format(new Date(saturn.cycle.endUtc)) }),
    ].filter((date): date is string => !!date);
    shifts.push({ icon: '♄', title: c.chartSaturn + ' · ' + (saturn.phase ? phases[saturn.phase] : c.homeV13Between),
      detail: saturn.phaseReading ?? undefined, dates });
  }
  if (feed.jupiter) {
    const { direction, until, next, reading } = feed.jupiter;
    shifts.push({
      icon: '♃', title: [c.chartJupiter, direction && toneLabel(direction)].filter(Boolean).join(' · '),
      detail: reading ?? undefined,
      dates: [
        until && fill(c.homeV13Until, { time: yearDate.format(new Date(until)) }),
        next && [next.direction && toneLabel(next.direction), fill(c.homeV13Until, { time: yearDate.format(new Date(next.endUtc)) })].filter(Boolean).join(' · '),
      ].filter((date): date is string => !!date),
    });
  }
  const periods: NonNullable<TodayModel['periods']> = [];
  const dasha = feed.dasha;
  type Chapter = NonNullable<typeof dasha>['main'];
  function chapter(label: string, period: Chapter, detail: string | null) {
    if (!period?.lord) return;
    const start = typeof period.start === 'string' ? period.start : undefined;
    const end = typeof period.end === 'string' ? period.end : undefined;
    const month = typeof period.end === 'object' ? period.end?.month : undefined;
    const format = (value: string) => value.length === 10
      ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
      : yearDate.format(new Date(value));
    const remaining = end && Math.max(0, Math.ceil((Date.parse(end) - now) / 86400000));
    const relative = new Intl.RelativeTimeFormat(locale);
    const left = typeof remaining === 'number' ? remaining >= 365 ? relative.format(Math.round(remaining / 365), 'year')
      : remaining >= 30 ? relative.format(Math.round(remaining / 30), 'month') : relative.format(remaining, 'day') : null;
    periods.push({ label, title: period.lord, date: end ? [format(end), left].filter(Boolean).join(' · ') : month,
      progress: start && end && Date.parse(start) < Date.parse(end)
        ? Math.min(100, Math.max(0, 100 * (now - Date.parse(start)) / (Date.parse(end) - Date.parse(start)))) : undefined,
      detail: detail ?? undefined });
  }
  if (feed.dasha) {
    chapter(c.homeV13Main, feed.dasha.main, feed.dasha.overview);
    chapter(c.homeV13Sub, feed.dasha.sub, feed.dasha.subReading);
    const change = feed.dasha.thisWeek;
    if (change?.from && change.lord && Date.parse(change.startUtc) > now && Date.parse(change.endUtc) > Date.parse(change.startUtc)) {
      periods.push({
        label: c.homeV13ThisWeek,
        title: [change.from, change.lord].join(' → '),
        date: on(change.startUtc),
        detail: fill(c.homeV14PeriodChangeDetail, { end: on(change.endUtc) }),
      });
    }
  }
  const areaLabels: Record<string, string> = { career: c.homeAreaWork, money: c.homeAreaMoney, 'love-marriage': c.homeV13Love };
  return {
    chips: [...(tithi ? [tithi.name] : []), ...(feed.todayFestivals ?? []).map(item => festival(item.id))],
    week: feed.weekDays?.map(item => ({
      date: item.date, day: new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(item.date)),
      number: new Intl.NumberFormat(locale).format(Number(item.date.slice(-2))),
      tone: item.tone ?? undefined, today: item.date === localDate, keyDate: keyDates.has(item.date),
    })),
    day: feed.headline || feed.verdict || segment ? {
      tone: feed.weekDays?.find(item => item.date === localDate)?.tone ?? (segment?.chandraDirection ? tone(segment.chandraDirection) : undefined),
      verdict: feed.verdict || feed.headline || undefined, ai: feed.aiLine ?? undefined, why: feed.why ?? undefined,
      moon: segment?.chandraDirection ? [toneLabel(segment.chandraDirection), chandraFrom && fill(c.homeV13From, { time: at(chandraFrom) })].filter(Boolean).join(' · ') : undefined,
      star: segment?.taraDirection ? [toneLabel(segment.taraDirection), taraUntil && fill(c.homeV13Until, { time: at(taraUntil) })].filter(Boolean).join(' · ')
        : data.timePrecision === 'unknown' ? c.homeV13NeedsTime : undefined,
      areas: feed.areas?.flatMap(area => area.tone && areaLabels[area.area] ? [{ label: areaLabels[area.area], tone: area.tone }] : []),
    } : undefined,
    times: feed.times && p?.rise && p.set ? {
      rise: at(p.rise), set: at(p.set), now: now >= rise && now < set ? position(now) : undefined,
      bands, rows: summary, full,
      detail: [civil.format(new Date(localDate + 'T12:00:00Z')), data.city, at(p.rise) + ' – ' + at(p.set)].join(' · '),
      note: start ? (start.personal ? c.homeV13StartTitle : c.homeV13GeneralStart) + ' · ' + on(start.startUtc) : undefined,
      past: cautionRows.filter(row => row.past).map(row => row.title + ' ' + row.time).join(' · '),
    } : undefined,
    sky: p && tithi ? {
      star: p.nakshatra.next && p.nakshatra.until ? fill(c.homeV13StarChange,
        { now: p.nakshatra.name, next: p.nakshatra.next, time: limbEnd(p.nakshatra.until) }) : p.nakshatra.name,
      favour: p.nakshatra.mayFavour ?? undefined, easy: p.nakshatra.goEasy ?? undefined,
      tiles: [
        { label: c.homeV13Tithi, title: tithi.name, detail: until(tithi.until) },
        { label: c.homeV13Yoga, title: firstYoga?.name ?? c.homeV15Unavailable, detail: [firstYoga?.until && until(firstYoga.until), p.nextYoga &&
          fill(c.panThenLimb, { name: p.nextYoga.name, time: limbEnd(p.nextYoga.until) })].filter(Boolean).join(', ') },
        { label: c.homeV13Karana, title: p.karana?.name ?? c.homeV15Unavailable, detail: p.karana ? until(p.karana.until) : undefined },
        { label: c.homeV13SunMoon, title: p.rise && p?.set ? '☀ ' + at(p.rise) + ' – ' + at(p.set) : c.homeV15Unavailable },
      ],
    } : undefined,
    periods, unknownPeriod: data.timePrecision === 'unknown', shifts, upcoming, prompts: feed.askSuggestions,
  };
}
