export type HomeRange = { startUtc: string; endUtc: string };
type Direction = 'support' | 'neutral' | 'caution' | null;
type PersonalSegment = HomeRange & {
  tara?: number | null;
  taraDirection: Direction;
  chandraDirection: Direction;
  chandrashtama: boolean;
};
type Tithi = HomeRange & { number: number };
type Hora = HomeRange & { lord: string };
type Choghadiya = HomeRange & { label: string };
type Criteria = {
  daylight: HomeRange;
  rahu: HomeRange;
  vishti: readonly HomeRange[];
  durmuhurta: readonly HomeRange[];
  yamaganda: HomeRange;
  gulika: HomeRange;
  tithis: readonly Tithi[];
  segments: readonly PersonalSegment[];
  hora: readonly Hora[];
  choghadiya: readonly Choghadiya[];
  hasBirthTime: boolean;
  newStart: boolean;
  /** Fit is evaluated before either popular timing system. */
  affinity: (window: HomeRange) => number;
  preferredLords: ReadonlySet<string>;
};
type Tone = 'Supportive' | 'Steady' | 'Take care';
type RankedWindow = HomeRange & { tone: Tone; hora: Hora | null };
export const overlaps = (a: HomeRange, b: HomeRange) =>
  Date.parse(a.startUtc) < Date.parse(b.endUtc) && Date.parse(b.startUtc) < Date.parse(a.endUtc);

const contains = (container: HomeRange, range: HomeRange) =>
  Date.parse(container.startUtc) <= Date.parse(range.startUtc) && Date.parse(range.endUtc) <= Date.parse(container.endUtc);
const toneRank: Record<Tone, number> = { Supportive: 2, Steady: 1, 'Take care': 0 };
const riktaOrAmavasya = (tithi: Tithi) => tithi.number === 30 || tithi.number % 5 === 4;

function rate(window: HomeRange, rules: Criteria): Tone | null {
  const { daylight, rahu, vishti, durmuhurta, yamaganda, gulika, newStart } = rules;
  if (!contains(daylight, window) || [rahu, ...vishti, ...durmuhurta].some(range => overlaps(range, window))) return null;
  const tithis = rules.tithis.filter(tithi => overlaps(tithi, window));
  if (newStart && (!tithis.length || tithis.some(riktaOrAmavasya))) return null;
  const segments = rules.segments.filter(segment => overlaps(segment, window));
  if (segments.some(segment => segment.taraDirection === 'caution' || segment.chandraDirection === 'caution' ||
    segment.chandrashtama || (newStart && segment.tara === 1))) return 'Take care';
  if (overlaps(yamaganda, window) || overlaps(gulika, window)) return 'Steady';
  return rules.hasBirthTime && segments.length &&
    segments.every(segment => segment.taraDirection === 'support' && segment.chandraDirection === 'support')
    ? 'Supportive' : 'Steady';
}

/** The same half-open intervals drive the area recommendation and the Full day sheet. */
export function homeWindows(rules: Criteria): RankedWindow[] {
  const boundaries = new Map<number, string>();
  for (const range of [rules.daylight, rules.rahu, ...rules.vishti, ...rules.durmuhurta,
    rules.yamaganda, rules.gulika, ...rules.tithis, ...rules.segments]) {
    for (const point of [range.startUtc, range.endUtc]) boundaries.set(Date.parse(point), point);
  }
  const points = [...boundaries].sort(([a], [b]) => a - b).map(([, point]) => point);
  const graded = points.slice(0, -1).flatMap((startUtc, index) => {
    const window = { startUtc, endUtc: points[index + 1] };
    const tone = rate(window, rules);
    if (!tone) return [];
    const hora = tone === 'Take care' ? null : rules.hora.find(candidate =>
      rules.preferredLords.has(candidate.lord) && contains(window, candidate)) ?? null;
    const popular = rules.choghadiya.filter(range => overlaps(range, window));
    const choghadiya = Math.max(0, ...popular.map(item => ({
      amrit: 3, shubh: 2, labh: 2, char: 1,
    })[item.label.toLowerCase()] ?? 0));
    return [{ window: { ...window, tone, hora }, affinity: rules.affinity(window), choghadiya }];
  });
  return graded.sort((a, b) => toneRank[b.window.tone] - toneRank[a.window.tone] ||
    b.affinity - a.affinity || Number(!!b.window.hora) - Number(!!a.window.hora) ||
    b.choghadiya - a.choghadiya || Date.parse(a.window.startUtc) - Date.parse(b.window.startUtc))
    .map(item => item.window);
}
