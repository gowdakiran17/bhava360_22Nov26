import { catalogue, type Locale } from '@bhava360/i18n';
import type { HomeDTO } from '../../../api/src/consumer/home';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { localizedDateTime, timeRangeFormatter } from '../../lib/time-range';
import { fill } from './chrome';
import type { NowModel } from './now';

const planets = {
  sun: 'chartSun', moon: 'chartMoon', mars: 'chartMars', mercury: 'chartMercury',
  jupiter: 'chartJupiter', venus: 'chartVenus', saturn: 'chartSaturn',
} as const;
const choghadiyas = {
  amrit: 'homeV14ChogAmrit', shubh: 'homeV14ChogShubh', labh: 'homeV14ChogLabh',
  char: 'homeV14ChogChal', kaal: 'homeV14ChogKaal', rog: 'homeV14ChogRog', udveg: 'homeV14ChogUdveg',
} as const;

export function liveNow(home: HomeDTO | null, panchang: PanchangDTO | undefined, locale: Locale, instant?: string): NowModel {
  if (home && panchang && (panchang.profileId !== home.profileId ||
      panchang.localDate !== home.localDate)) panchang = undefined;
  const source = home ?? panchang;
  if (!source) return {};
  const now = Date.parse(instant ?? source.instantUtc);
  const c = catalogue(locale);
  const { timeZone } = source;
  const time = localizedDateTime(locale, { hour: 'numeric', timeZone });
  const date = localizedDateTime(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone });
  const range = timeRangeFormatter(locale, timeZone);
  const contains = (slot: { startUtc: string; endUtc: string }) =>
    Date.parse(slot.startUtc) <= now && now < Date.parse(slot.endUtc);
  const windows = panchang?.feed?.windows;
  const hora = [...(windows?.previousNight.hora ?? []), ...(windows?.hora ?? [])].find(contains);
  const choghadiya = [
    ...(windows?.previousNight.choghadiya ?? []), ...(windows?.choghadiya.day ?? []), ...(windows?.choghadiya.night ?? []),
  ].find(contains);
  const lord = hora && planets[hora.lord.toLowerCase() as keyof typeof planets];
  const choghadiyaName = choghadiya && choghadiyas[choghadiya.label.toLowerCase() as keyof typeof choghadiyas];
  const nextStart = home?.feed?.lifeArea?.nextStartDay;
  const upcoming = [home?.feed?.times?.best, ...(home?.feed?.times?.good ?? []), nextStart]
    .filter((window): window is { startUtc: string; endUtc: string } => window != null && Date.parse(window.startUtc) > now)
    .sort((first, second) => Date.parse(first.startUtc) - Date.parse(second.startUtc))[0];
  const rahu = windows?.rahu ?? home?.feed?.times?.traditional?.rahuKaal;
  return {
    meta: [date(now), time(now), source.city].join(' · '),
    hora: hora && lord ? fill(c.homeFigTill, { name: c[lord], time: time(new Date(hora.endUtc)) }) : undefined,
    choghadiya: choghadiya && choghadiyaName
      ? fill(c.homeFigTill, { name: c[choghadiyaName], time: time(new Date(choghadiya.endUtc)) }) : undefined,
    star: panchang?.feed?.nakshatra.name ?? home?.feed?.panchang?.nakshatra.name,
    rahu: rahu ? range(rahu) : undefined,
    next: upcoming ? range(upcoming, true) : undefined,
  };
}
