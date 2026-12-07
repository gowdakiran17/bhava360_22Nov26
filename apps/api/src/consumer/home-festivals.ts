import { catalogue, festivalNameKeys, type Locale } from '@bhava360/i18n';
import type { getVedicEngine } from './runtime';
import type { HomeProfile } from './home';

type Engine = Awaited<ReturnType<typeof getVedicEngine>>;
type Panchang = ReturnType<Engine['computePanchang']>;
type FestivalId = keyof typeof festivalNameKeys;
const ekadashi = new Set<FestivalId>(['ekadashi', 'mokshada', 'utpanna']);
const approvals: Partial<Record<FestivalId, string>> = {
  ekadashi: 'vedic.panchang.ekadashi',
  mokshada: 'vedic.panchang.ekadashi',
  utpanna: 'vedic.panchang.ekadashi',
  amavasya: 'vedic.panchang.amavasya',
  purnima: 'vedic.panchang.purnima',
  pradosh: 'vedic.panchang.pradosh',
};

export function reviewedHomeFestival(
  day: Panchang, engine: Engine, profile: HomeProfile, festivals: { id: FestivalId }[],
  approved: ReadonlySet<string>, locale: Locale,
) {
  const c = catalogue(locale);
  // Masik Shivaratri uses the Karnataka amanta night of the Krishna Chaturdashi.
  if (approved.has('vedic.panchang.masik-shivaratri') && day.vara === 1) {
    const sunset = day.windows?.choghadiya.night[0]?.startUtc;
    const sunrise = day.windows?.choghadiya.night.at(-1)?.endUtc;
    if (sunset && sunrise) {
      const start = Date.parse(sunset);
      const part = (Date.parse(sunrise) - start) / 15;
      const atNishita = engine.computePanchangTithi({
        latitude: profile.latitude, longitude: profile.longitude, timeZone: profile.timeZone,
        calendarProfile: 'amanta', instantUtc: new Date(start + 7 * part).toISOString(),
      });
      const matches = atNishita.number === 29 ||
        (atNishita.number === 28 && Date.parse(atNishita.endUtc) < start + 8 * part);
      if (matches) return c.homeV14Vrat.replace('{name}', c.homeV14VratMasikShivaratri).replace('{when}', c.homeV14Tonight);
    }
  }
  const festival = festivals.find(({ id }) => {
    const rule = approvals[id];
    if (!rule || !approved.has(rule)) return false;
    if (!ekadashi.has(id) || !day.sunriseUtc) return true;
    const sunrise = Date.parse(day.sunriseUtc);
    // Smartha preference uses Ekadashi at sunrise for the observance.
    const phase = engine.computePanchangTithi({
      latitude: profile.latitude, longitude: profile.longitude, timeZone: profile.timeZone,
      calendarProfile: 'amanta', instantUtc: new Date(sunrise).toISOString(),
    });
    return phase.number === 11 || phase.number === 26;
  });
  return festival ? c[`festivals${festivalNameKeys[festival.id]}`] : undefined;
}
