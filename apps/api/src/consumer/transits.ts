import type { PhrasingPort } from '@bhava360/ai';
import { projectGochara, projectVedicTransitAreas } from '@bhava360/engine-vedic';
import { kbJson } from '@bhava360/core/kb-json';
import { catalogue, type Locale } from '@bhava360/i18n';
import { glossaryTerm, label, reading, fromVedicTransitAreas, homeContent, homeCopySelection, validPhrasing } from '@bhava360/interpretation';
import { chartContext } from './chart-context';
import type { HomeProfile } from './home';
import { getVedicEngine, getVedicTransitAreaEngine } from './runtime';

export type TransitView = 'sky' | 'sade-sati' | 'saturn-ahead';
const signs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio',
  'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const phases = ['rising', 'middle', 'closing'] as const;
type Dates = { startUtc: string; endUtc: string };

export async function buildTransits(
  profile: HomeProfile,
  view: TransitView,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  homeSummary = false,
) {
  const context = chartContext(profile, locale, environment, pin, now, 'transits-' + view, phrasingPort);
  const { meta, planet } = context;
  if (!enabled) return { ...meta, feed: null };
  const natalEngine = await getVedicEngine();
  const { birthInstantUtc, timePrecision, latitude, longitude, timeZone } = profile;
  const birth = { birthInstantUtc, timePrecision, timeZone };
  const input = { ...birth, latitude, longitude };
  const { instantUtc } = meta;
  const at = Date.parse(instantUtc);
  const days = (count: number) => new Date(at + count * 86400000).toISOString();
  const contains = (p: Dates) => Date.parse(p.startUtc) <= at && at < Date.parse(p.endUtc);
  const range = (p: Dates) => ({ startUtc: p.startUtc, endUtc: p.endUtc });
  const sign = (number: number) =>
    label('vedic/signs/catalog.yaml#' + signs[number - 1], locale)
    ?? glossaryTerm(signs[number - 1], locale) ?? null;
  const horizon = view === 'sky' ? 1100 : 13150;
  const facts = natalEngine.computeGochara({
    ...input, atUtc: instantUtc, startUtc: view === 'sky' ? instantUtc : days(-3653),
    endUtc: days(horizon), movers: view === 'sky' ? homeSummary ? ['jupiter', 'saturn'] : undefined : ['saturn'],
  });
  const { rows, saturn } = facts.admin;
  const publicLine = (text?: string | null) => {
    const line = homeCopySelection(locale, 'consumer')(text);
    return line && validPhrasing(line, line, locale, []) ? line : null;
  };
  const approved = new Set(approvedRules);
  const forRow = (row: (typeof rows)[number]) => {
    if (environment === 'test' && row.moonHouse !== null)
      approved.add('vedic.transits.' + row.body + '-moon-house-' + row.moonHouse);
    return publicLine(projectGochara({ admin: { ...facts.admin, rows: [row] } }, approved, locale)[0]?.text);
  };
  const moonSign = rows.find(row => row.moonHouse !== null && row.windows.length);
  const moonWindow = moonSign?.windows.find(contains);
  const natalMoonSign = moonWindow?.moonHouse ? sign((moonWindow.sign - moonWindow.moonHouse + 12) % 12 + 1) : null;
  const currentPhase = saturn?.segments.find(contains)?.phase ?? null;
  const activeEpisode = saturn?.episodes.find(contains);
  const nextEpisode = saturn?.episodes.find(p => Date.parse(p.startUtc) > at);
  const cycle = activeEpisode ?? nextEpisode;
  const episodeSegments = cycle && saturn
    ? saturn.segments.filter(p => Date.parse(p.startUtc) < Date.parse(cycle.endUtc) &&
        Date.parse(p.endUtc) > Date.parse(cycle.startUtc))
    : [];
  const closing = episodeSegments.filter(p => p.phase === 'closing');
  const returned = closing.find((p, index) =>
    index > 0 && p.reentry && p.startUtc !== closing[index - 1].endUtc);
  const upcomingReturn = returned && Date.parse(returned.startUtc) > at
    ? returned.startUtc : null;
  async function areaLines() {
    if (homeSummary) return [];
    const engine = await getVedicTransitAreaEngine();
    const areaFacts = engine.computeFacts({
      ...input, windowStartUtc: instantUtc, windowEndUtc: days(1),
    });
    if (environment === 'test')
      for (const signal of fromVedicTransitAreas(areaFacts).signals)
        if (signal.readingId) approved.add(signal.readingId);
    const balance = homeContent(areaFacts, [], approved, locale, 'consumer').areas;
    return projectVedicTransitAreas(areaFacts, locale, approved)
      .flatMap(({ area, user_text }) => {
        const name = label('life-areas/catalog.yaml#' + area, locale);
        const text = user_text.map(publicLine).find(Boolean);
        return name && text ? [{ area, name, text, tone: balance.find(row => row.area === area)?.tone ?? null }] : [];
      });
  }
  if (view === 'sky') {
    const windows = rows.map(row => {
      const current = row.windows.find(contains);
      const next = current && row.windows.find(w => w.startUtc === current.endUtc);
      return { row, current, next };
    });
    const c = catalogue(locale);
    const planetCopy = { sun: c.chartPlanetThemeSun, moon: c.chartPlanetThemeMoon, mars: c.chartPlanetThemeMars,
      mercury: c.chartPlanetThemeMercury, jupiter: c.chartPlanetThemeJupiter, venus: c.chartPlanetThemeVenus,
      saturn: c.chartPlanetThemeSaturn, rahu: c.chartPlanetThemeRahu, ketu: c.chartPlanetThemeKetu };
    const direction = (body: string, house: number | null | undefined): 'support' | 'neutral' | 'caution' | null => {
      if (house == null || body === 'ketu') return null;
      const id = 'vedic.transits.' + body + '-moon-house-' + house;
      if (environment !== 'test' && !approved.has(id)) return null;
      const value = kbJson('admin/vedic').rules[id]?.rule.evidence?.direction;
      return value === 'support' || value === 'neutral' || value === 'caution' ? value : null;
    };
    const jupiter = windows.find(({ row }) => row.body === 'jupiter');
    const jupiterFromMoon = jupiter && jupiter.row.moonHouse !== null ? {
      direction: direction('jupiter', jupiter.row.moonHouse),
      until: jupiter.current?.endUtc ?? null,
      next: jupiter.next ? { direction: direction('jupiter', jupiter.next.moonHouse), startUtc: jupiter.next.startUtc,
        endUtc: jupiter.next.endUtc } : null,
      reading: forRow(jupiter.row),
    } : null;
    const movers = windows.map(({ row, current, next }) => ({
      body: row.body, name: planet(row.body), sign: current ? sign(current.sign) : null,
      fromMoon: row.moonHouse,
      tone: row.body === 'saturn' && currentPhase ? 'caution' as const : direction(row.body, row.moonHouse),
      next: next ? { sign: sign(next.sign), startUtc: next.startUtc } : null,
      text: forRow(row) ?? [
        planetCopy[row.body],
        current && planet(row.body) && sign(current.sign) && c.chartPlacementReflection
          .replace('{planet}', planet(row.body)!).replace('{sign}', sign(current.sign)!),
      ].filter(Boolean).join(' '),
    }));
    const areas = await areaLines();
    const rahu = windows.find(({ row }) => row.body === 'rahu');
    const moveText = rahu?.next ? forRow({ ...rahu.row, moonHouse: rahu.next.moonHouse }) : null;
    const move = await context.reading('move', moveText ? [moveText] : []);
    const moon = movers.find(p => p.body === 'moon')?.text ?? null;
    return { ...meta, feed: {
      view, movers, jupiterFromMoon, areas, move, moon, natalMoonSign, phase: currentPhase, phaseAvailable: saturn !== null,
      cycleEnd: activeEpisode?.endUtc ?? null,
    } };
  }
  if (view === 'sade-sati') {
    const phaseRows = phases.map(phase => {
      const matching = episodeSegments.filter(p => p.phase === phase);
      const first = matching[0], last = matching.at(-1);
      const midpoint = first && (Date.parse(first.startUtc) + Date.parse(first.endUtc)) / 2;
      const w = midpoint === undefined ? undefined : rows[0]?.windows.find(w =>
        Date.parse(w.startUtc) <= midpoint && midpoint < Date.parse(w.endUtc));
      return {
        phase, sign: w ? sign(w.sign) : null,
        dates: first && last ? { startUtc: first.startUtc, endUtc: last.endUtc } : null,
      };
    });
    const id = currentPhase ? 'vedic.transits.sade-sati-' + currentPhase : null;
    if (id && environment === 'test') approved.add(id);
    const text = id && approved.has(id) ? reading('vedic', id, locale) : undefined;
    const phaseReading = await context.reading('phase', text ? [text] : []);
    return { ...meta, feed: {
      view, phase: currentPhase, phaseAvailable: saturn !== null, phases: phaseRows,
      cycle: cycle ? range(cycle) : null, natalMoonSign, upcomingReturn, phaseReading, areas: await areaLines(),
    } };
  }
  const following = activeEpisode && rows.find(row => row.body === 'saturn')?.windows.find(window =>
    Date.parse(window.startUtc) >= Date.parse(activeEpisode.endUtc) && window.moonHouse === 3);
  const fourth = saturn?.segments.filter(p => p.dhaiya === 'ardhashtama' && Date.parse(p.startUtc) > at) ?? [];
  const nextPhase = fourth[0];
  const phaseEnd = nextPhase && fourth.filter(p =>
    Date.parse(p.startUtc) < Date.parse(nextPhase.startUtc) + 3653 * 86400000).at(-1)?.endUtc;
  const timeline = timePrecision === 'known' ? natalEngine.computeVimshottari(birth).timeline : null;
  const nextMain = timeline?.find(p => p.lord === 'saturn' && Date.parse(p.startUtc) > at);
  return { ...meta, feed: {
    view,
    cycleEnd: activeEpisode?.endUtc ?? null,
    upcomingReturn,
    following: following ? { sign: sign(following.sign), fromMoon: following.moonHouse, startUtc: following.startUtc } : null,
    nextPhase: nextPhase && phaseEnd ? { startUtc: nextPhase.startUtc, endUtc: phaseEnd } : null,
    nextMainStart: nextMain?.startUtc ?? null,
    nextCycleStart: nextEpisode?.startUtc ?? null,
    areas: await areaLines(),
    phaseAvailable: saturn !== null,
  } };
}

export type TransitsDTO = Awaited<ReturnType<typeof buildTransits>>;
