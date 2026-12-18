import { catalogue, type Locale } from '@bhava360/i18n';
import type { HomeDTO } from '../../../api/src/consumer/home';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { compactTimeRange, limbEndFormatter, localizedDateTime, sampleClock, timeRangeFormatter } from '../../lib/time-range';
import { liveToday } from './today-live';
import type { DayViewModel } from './day-view';
import type { Area } from './choice';
import { fill } from './chrome';

export function liveDayView(data: HomeDTO | null, cached: PanchangDTO | undefined, locale: Locale,
  area: Area | undefined, instantUtc?: string): DayViewModel {
  const c = catalogue(locale);
  const lowData = !data?.feed || !area;
  const localTime = instantUtc ?? data?.instantUtc ?? cached?.instantUtc;
  const legacy = data && localTime ? liveToday(data, locale, localTime) : {};
  // Older cached readings can embed English ranges inside translated sentences.
  const localizeRanges = (text: string) => text.replace(
    /\b\d{1,2}:\d{2}(?:\s*[AP]M)?\s*[-–]\s*\d{1,2}:\d{2}\s*[AP]M\b/g,
    range => sampleClock(locale, range),
  );
  const source = data?.feed?.lifeArea;
  const life = source && locale !== 'en' ? {
    ...source,
    headline: source.headline && localizeRanges(source.headline),
    hold: source.hold && localizeRanges(source.hold),
    timingDetail: source.timingDetail && localizeRanges(source.timingDetail),
    actions: source.actions?.map(action => ({ ...action, detail: localizeRanges(action.detail) })),
    hora: source.hora && { ...source.hora, line: localizeRanges(source.hora.line) },
  } : source;
  const panchang = cached?.profileId === data?.profileId || !data ? cached?.feed : undefined;
  const city = data?.city ?? cached?.city;
  const zone = data?.timeZone ?? cached?.timeZone;
  const at = localizedDateTime(locale, { hour: 'numeric', timeZone: zone });
  const end = limbEndFormatter(locale, zone ?? 'UTC', panchang?.nextSunriseUtc ?? null);
  const until = (value: string) => fill(c.panUntilTime, { time: end(value) });
  const unknown = data?.timePrecision === 'unknown';
  const tithi = legacy.chips?.[0] ?? panchang?.tithi.name;
  const formatRange = zone ? timeRangeFormatter(locale, zone) : undefined;
  const rise = Date.parse(data?.feed?.panchang?.rise ?? '');
  const set = Date.parse(data?.feed?.panchang?.set ?? '');
  const position = (value: string) => (Date.parse(value) - rise) / (set - rise) * 100;
  const timingRows = !lowData && formatRange ? life?.windows.map((row, index) => ({
    id: String(index),
    time: formatRange(row),
    title: life?.timingLabel ?? (row.tone === 'Supportive' ? c.panLiveSupportive : c.panLiveSteady),
    detail: life?.timingDetail,
    tone: row.tone,
    range: rise < set ? [position(row.startUtc), position(row.endUtc)] as [number, number] : undefined,
    past: !!localTime && Date.parse(row.endUtc) <= Date.parse(localTime),
    current: !!localTime && Date.parse(row.startUtc) <= Date.parse(localTime) && Date.parse(localTime) < Date.parse(row.endUtc),
  })) : undefined;
  const relations: Record<string, string> = {
    self: c.peopleSelf, partner: c.peoplePartner, parent: c.peopleParent,
    sibling: c.peopleSibling, child: c.peopleChild, friend: c.peopleFriend,
  };
  const actions = area === 'family' && life?.family?.length ? life.family.map(person => ({
    title: person.id === data?.profileId ? c.homeV14FamilySelf : fill(c.homeV14FamilyRow, {
      name: person.name, relation: relations[person.relation] ?? c.peopleOther,
    }),
    tone: person.tone ?? undefined,
    detail: person.note,
    profileId: person.id === data?.profileId ? undefined : person.id,
  })) : life?.actions;
  const direction = ({
    east: c.homeV14DirEast, west: c.homeV14DirWest,
    north: c.homeV14DirNorth, south: c.homeV14DirSouth,
  } as Record<string, string>)[life?.direction?.toLowerCase() ?? ''];
  const wednesdayNorth = direction === c.homeV14DirNorth && life?.weekday === c.homeV14WeekdayWed;
  const tiles = [
    ...(legacy.sky?.tiles.filter(tile => tile.label !== c.homeV13SunMoon) ?? (panchang ? [
      { label: c.homeV14PanchangTithi, title: panchang.tithi.name, detail: until(panchang.tithi.endUtc) },
      { label: c.homeV14PanchangStar, title: panchang.nakshatra.name, detail: until(panchang.nakshatra.endUtc) },
      { label: c.homeV14PanchangYoga, title: (panchang.sunriseYoga ?? panchang.yoga).name, detail: [until((panchang.sunriseYoga ?? panchang.yoga).endUtc), panchang.nextYoga &&
        fill(c.panThenLimb, { name: panchang.nextYoga.name, time: end(panchang.nextYoga.endUtc) })].filter(Boolean).join(', ') },
      { label: c.homeV14PanchangKarana, title: panchang.karana.name, detail: until(panchang.karana.endUtc) },
    ] : [])),
    ...(legacy.sky?.star && !unknown ? [{ label: c.homeV14PanchangStar, title: legacy.sky.star }] : []),
    ...(life?.weekday ? [{ label: c.homeV14PanchangWeekday, title: life.weekday }] : []),
    ...(direction ? [{ label: c.homeV14PanchangDirection,
      title: wednesdayNorth ? c.homeWednesdayNorth : fill(c.homeV14PanchangAvoidDir, { direction }),
      detail: wednesdayNorth ? undefined : life?.weekday === c.homeV14WeekdayMon
        ? fill(c.homeV14DishaNote, { direction })
        : fill(c.homeV14PanchangTradRule, { weekday: life?.weekday ?? '' }) }] : []),
  ];
  const names = {
    amrit: ['Amrit', 'VeryGood'], shubh: ['Shubh', 'Good'], labh: ['Labh', 'Trade'],
    char: ['Chal', 'Moving'], kaal: ['Kaal', 'Care'], rog: ['Rog', 'Care'], udveg: ['Udveg', 'Care'],
  } as const;
  const choghadiya = life?.choghadiya ?? panchang?.windows?.choghadiya[localTime && panchang.sunsetUtc && Date.parse(localTime) >= Date.parse(panchang.sunsetUtc) ? 'night' : 'day'].flatMap(item => {
    const key = item.label.toLowerCase();
    if (!Object.hasOwn(names, key)) return [];
    const [name, label] = names[key as keyof typeof names];
    return [{ name, label, startUtc: item.startUtc, endUtc: item.endUtc }];
  });
  const calendarRows = legacy.times?.full.filter(row => /^(rahu|gulika|yama|abhijit|amrit\d+|dur\d+|vishti\d+)$/.test(row.id))
    .map(({ tone, current, range, ...row }) => row) ?? [];
  const blocked = data?.feed?.times?.durmuhurta;
  const rahuBlock = data?.feed?.times?.traditional?.rahuKaal;
  const linkedDurmuhurta = rahuBlock && blocked?.find(item =>
    Date.parse(item.startUtc) <= Date.parse(rahuBlock.endUtc) && Date.parse(rahuBlock.startUtc) <= Date.parse(item.endUtc));
  const pause = rahuBlock && linkedDurmuhurta && zone ? {
    id: 'new-start-pause',
    time: compactTimeRange(locale, zone, {
      startUtc: Date.parse(rahuBlock.startUtc) < Date.parse(linkedDurmuhurta.startUtc) ? rahuBlock.startUtc : linkedDurmuhurta.startUtc,
      endUtc: Date.parse(rahuBlock.endUtc) > Date.parse(linkedDurmuhurta.endUtc) ? rahuBlock.endUtc : linkedDurmuhurta.endUtc,
    }),
    title: fill(c.homePauseNewStarts, { first: c.panDurmuhurta, second: c.panRahu }),
    detail: c.homeV13Routine,
    tone: 'Take care' as const,
  } : undefined;
  const keepClear = area && ['work', 'business', 'family'].includes(area) && blocked?.length === 2 && formatRange
    ? fill(area === 'family' ? c.homeV14KeepClearCeremony : c.homeV14KeepClear, {
      first: formatRange(blocked[0]), second: formatRange(blocked[1]),
    }) : undefined;
  const sky = data?.feed?.panchang;
  const sunrise = sky?.rise ?? panchang?.sunriseUtc;
  const sunset = sky?.set ?? panchang?.sunsetUtc;
  const rahu = data?.feed?.times?.traditional?.rahuKaal ?? panchang?.windows?.rahu;
  const star = sky?.nakshatra.name ?? panchang?.nakshatra.name;
  const panchangRows = [
    { label: c.homeFigSunTimes, value: sunrise && sunset ? at(new Date(sunrise)) + ' · ' + at(new Date(sunset)) : c.homeV15Unavailable },
    { label: c.homeTithi, value: tithi ?? c.homeV15Unavailable },
    { label: c.homeV14PanchangStar, value: star ?? c.homeV15Unavailable },
    { label: c.panRahu, value: rahu && formatRange ? formatRange(rahu) : c.homeV15Unavailable },
  ];
  return {
    localDate: data?.localDate ?? cached?.localDate,
    panchangRows: sky || panchang ? panchangRows : undefined,
    moment: localTime && zone ? at(new Date(localTime)) : undefined,
    sadeSati: data?.feed?.saturn?.phase ? {
      title: life?.season?.saturnTitle ?? c.chartSaturn,
      detail: life?.season?.saturn ?? data.feed.saturn.phaseReading ?? undefined,
    } : undefined,
    ...legacy, area, lowData, unknown, moonUncertain: life?.moonUncertain, city, hold: life?.hold, actions, keepClear,
    practices: life?.practices, practiceWhy: life?.practiceWhy,
    askHint: life?.askHint, askFallback: !life?.prompts?.length,
    prompts: life?.prompts?.length ? life.prompts : legacy.prompts,
    hora: life?.hora ?? undefined, weekNote: life?.weekNote,
    day: {
      areas: legacy.day?.areas,
      verdict: lowData ? panchang?.tithiNote ?? life?.headline ?? tithi : life?.headline,
      tone: life?.tone, ai: area && life?.area === area ? life.aiLine ?? undefined : undefined,
      why: lowData ? undefined : life?.why ?? data?.feed?.why ?? undefined,
    },
    chips: tithi ? [tithi] : [],
    moonIcon: (() => {
      const phase = sky && localTime && Date.parse(sky.tithi.until) <= Date.parse(localTime) ? sky.nextTithi : sky?.tithi;
      const paksha = phase?.paksha ?? panchang?.paksha;
      const day = phase ? (phase.number - 1) % 15 + 1 : panchang?.tithi.day;
      if (!paksha || !day) return undefined;
      if (paksha === 'shukla') return day === 15 ? '🌕' : day === 8 ? '🌓' : day < 8 ? '🌒' : '🌔';
      return day === 15 ? '🌑' : day === 8 ? '🌗' : day < 8 ? '🌖' : '🌘';
    })(),
    sky: tiles.length ? { tiles } : undefined,
    periods: lowData || unknown ? undefined : legacy.periods?.map((item, index) =>
      !index && life?.season?.period ? { ...item, detail: life.season.period } : item),
    upcoming: lowData ? legacy.upcoming?.filter(item => !item.personal) : legacy.upcoming,
    week: unknown ? legacy.week?.map(item => ({ ...item, tone: item.tone === 'Supportive' ? 'Steady' : item.tone })) : legacy.week,
    shifts: lowData ? undefined : legacy.shifts?.map(item => {
      const title = item.icon === '♄' ? life?.season?.saturnTitle : life?.season?.jupiterTitle;
      const detail = item.icon === '♄' ? life?.season?.saturn : life?.season?.jupiter;
      return { ...item, title: title ?? item.title, detail: detail ?? item.detail };
    }),
    times: legacy.times && !lowData ? {
      ...legacy.times,
      rows: [...(timingRows?.filter(row => row.current || !row.past).slice(0, 4) ?? []),
        ...calendarRows.filter(row => ['rahu', 'yama', 'gulika'].includes(row.id))],
      full: [...(timingRows ?? []), ...(pause ? [pause] : []), ...calendarRows],
      bands: timingRows ?? [],
    } : undefined,
    choghadiya: choghadiya?.map(item => ({ name: item.name, label: item.label, time: at(new Date(item.startUtc)) })),
  };
}
