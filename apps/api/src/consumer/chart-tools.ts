import type { VedicFacts, VedicInput } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import { homeSentences, reading, validPhrasing } from '@bhava360/interpretation';
import { chartContext } from './chart-context';
import type { Band, ChartToolDTO, Planet, ToolData, ToolView } from './chart-tool-types';
import { factsCache } from './facts-cache';
import type { HomeProfile } from './home';
import { getVedicEngine, getVedicNatalReadingEngine } from './runtime';

const views = new Set<string>(['reading', 'yogas', 'doshas', 'strength', 'ashtakavarga']);
export const isChartToolView = (view: string | null): view is ToolView => view !== null && views.has(view);
const featured = ['jupiter', 'moon', 'venus', 'saturn'] as const;
const strengthOrder = ['jupiter', 'venus', 'moon', 'saturn', 'sun', 'mars', 'mercury'] as const;
type Strength = ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computeStrength']>;
const strengthFacts = factsCache<Strength>(48);
const natalFacts = factsCache<VedicFacts>(128);

export function supportBands(sav: readonly number[], rising: number): ToolData['ashtakavarga'] {
  return Array.from({ length: 12 }, (_, index) => {
    const total = sav[(rising - 1 + index) % 12];
    const rank = 1 + sav.filter(value => value > total).length;
    const band: Band = sav.every(value => value === total) ? 'steady'
      : rank <= 4 ? 'supported' : rank <= 8 ? 'steady' : 'lighter';
    return { house: index + 1, band };
  }).sort((a, b) => ['supported', 'steady', 'lighter'].indexOf(a.band) -
    ['supported', 'steady', 'lighter'].indexOf(b.band));
}

export function projectStrength(strength: Strength): ToolData['strength'] {
  return strengthOrder.map(planet => {
    const tone = strength.public.planets[planet]?.tone;
    const label = strength.admin.dignity[planet];
    const dignity = label === 'own-sign' || label === 'moolatrikona' ? 'own'
      : label === 'mitra' || label === 'adhi-mitra' ? 'friend' : label === 'debilitation-sign' ? 'weak' : undefined;
    return { planet, band: tone === 'Supportive' ? 'supported' : tone === 'Steady' ? 'steady'
      : tone === 'Take care' ? 'lighter' : null, dignity };
  });
}

export function projectYogas(strength: Strength, facts: VedicFacts, approved: (id: string) => boolean): ToolData['yogas'] {
  const id = 'vedic.yogas.durudhara';
  const witness = strength.admin.yogas[id]?.witnesses?.some(
    row => ['normal', 'yoga-background', 'yoga-mild'].includes(row.display),
  );
  const rows: ToolData['yogas'] = [];
  if (witness && approved(id)) rows.push({ kind: 'durudhara' });
  if ([9, 12].includes(facts.grahas.jupiter.sign)) rows.push({ kind: 'jupiterOwn', house: facts.grahas.jupiter.house });
  return rows;
}

export function projectDoshas(strength: Strength, facts: VedicFacts): ToolData['doshas'] {
  const { sun, ketu } = facts.grahas;
  const known = facts.lagna !== null;
  return [
    { kind: 'mangal', present: known ? strength.admin.doshas['mars-partnership'].survives : null },
    { kind: 'kaal', present: known ? strength.admin.doshas['nodal-axis'].survives : null },
    { kind: 'sunKetu', present: known ? sun.sign === ketu.sign : null, house: known ? sun.house : null },
  ];
}

export async function projectReading(natal: VedicInput, facts: VedicFacts, locale: Locale,
  approved: (id: string) => boolean): Promise<ToolData['reading']> {
  const engine = await getVedicNatalReadingEngine();
  const matches = engine.computeFacts(natal, []);
  return featured.map((planet: Planet) => {
    const position = facts.grahas[planet];
    const match = matches.find(row => row.factor === 'placement' && row.evidence[0] === planet);
    const line = match && approved(match.ruleId) ? homeSentences(reading('vedic', match.ruleId, locale) ?? '', locale)
      .find(text => (locale !== 'en' || /\b(?:may|can)\b/i.test(text)) && validPhrasing(text, text, locale, [])) : null;
    return { planet, sign: position.sign, house: position.house, line: line ?? null };
  });
}

export async function buildChartTool(view: ToolView, profile: HomeProfile, locale: Locale,
  approvedRules: ReadonlySet<string>, enabled: boolean, environment: string, pin: string | null, now: Date): Promise<ChartToolDTO> {
  const { meta: { profileId, timeZone, instantUtc } } = chartContext(profile, locale, environment, pin, now, 'chart-tools');
  if (!enabled) return { profileId, feed: null };
  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const natal = { latitude, longitude, birthInstantUtc, timePrecision, timeZone };
  const key = [profileId, natal];
  const engine = await getVedicEngine();
  const facts = await natalFacts(key, () => engine.computeFacts(natal));
  const missingBirthTime = facts.lagna === null;
  const approved = (id: string) => environment === 'test' || approvedRules.has(id);
  if (view === 'reading') return { profileId, feed: { missingBirthTime, rows: await projectReading(natal, facts, locale, approved) } };
  const strength = await strengthFacts([...key, instantUtc], () =>
    engine.computeStrength({ ...natal, periodInstantUtc: instantUtc }));
  const rows = view === 'strength' ? projectStrength(strength)
    : view === 'doshas' ? projectDoshas(strength, facts)
      : view === 'yogas' ? projectYogas(strength, facts, approved)
        : facts.lagna && strength.admin.ashtakavarga ? supportBands(strength.admin.ashtakavarga.sav, facts.lagna.sign) : [];
  return { profileId, feed: { rows, missingBirthTime } };
}
