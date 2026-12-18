import { catalogue, type Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../api/src/consumer/chart';
import { fill } from '../home/chrome';
import { houseLabel, houseReflection, strengthTiles, type KundaliData, type ChartData, type Copy } from './model';
import { navamsaHelp } from './live-display';
import type { Grade } from './grade';

export function chartBirth(c: Copy, data: Pick<ChartDTO, 'birthDate' | 'birthTime'>) {
  return fill(data.birthTime ? c.chartLiveBornAt : c.chartLiveBorn, {
    date: data.birthDate,
    time: data.birthTime ?? '',
  });
}

export function presentChart(locale: Locale, data: ChartDTO): ChartData | null {
  const { chart } = data;
  if (!chart) return null;
  const c = catalogue(locale);
  const unavailable = c.chartReadingUnavailable;
  // A restored chart has no raw birth fields, but retains its calculated houses and periods.
  const missingBirthTime = data.birthTime === null ||
    (data.birthTime === undefined && !chart.lagna && !chart.periods.length);
  const houseUnavailable = missingBirthTime ? c.chartAddBirthTime : unavailable;
  const moon = chart.placements.find((p) => p.key === 'Moon')!;
  const sun = chart.placements.find((p) => p.key === 'Sun')!;
  const names = (items: { name: string | null }[], empty: string) =>
    items.length ? new Intl.ListFormat(locale).format(items.map((p) => p.name ?? unavailable)) : empty;
  const current = chart.periods.find((p) => p.current);
  const upcoming = current
    ? chart.periods.slice(chart.periods.indexOf(current) + 1)
    : [];
  const date = (instant: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
      ...opts,
      timeZone: data.timeZone,
    }).format(new Date(instant));
  const grades: Record<
    NonNullable<(typeof chart.strengths)[number]['tone']>,
    Grade
  > = {
    Supportive: 'chartStrong',
    Steady: 'steady',
    'Take care': 'steady',
  };
  const placement = (p: (typeof chart.placements)[number]) => p.text ?? [
    c[`chartPlanetTheme${p.key}`],
    p.name && p.sign.name && fill(c.chartPlacementReflection, { planet: p.name, sign: p.sign.name }),
  ].filter(Boolean).join(' ');
  const planets = Object.fromEntries(chart.placements.map(p => [p.key, {
    heading: p.key === 'Venus' && chart.venusRulesChart ? c.chartRulerTitle : p.name ?? unavailable,
    intro: [p.name, p.sign.name].filter(Boolean).join(' · '),
    sign: p.sign.name ?? unavailable,
    house: houseLabel(c, p.house),
    with: names(chart.placements.filter(other => other.key !== p.key && other.sign.number === p.sign.number), c.chartNoCompanions),
    text: placement(p),
    active: missingBirthTime ? c.chartAddBirthTime :
      [p.activeMain && c.chartActiveMain, p.activeSub && c.chartActiveSub].filter(Boolean).join(' ') || c.chartNoActivePlanet,
  }]));
  const houses = Object.fromEntries(chart.houses.map(h => {
    const occupants = chart.placements.filter(p => p.house === h.number);
    return [h.number, {
      sign: h.sign.name ?? unavailable,
      occupants: names(occupants, c.chartNoOccupants),
      star: occupants.length === 1 ? occupants[0].nakshatra ?? undefined : undefined,
      ruler: h.ruler?.name ?? unavailable,
      rulerPlacement: h.ruler ? houseLabel(c, h.ruler.house) + ' · ' + (h.ruler.sign.name ?? unavailable) : undefined,
      text: h.text ?? occupants.find(p => p.text)?.text ?? houseReflection(c, h.number),
      tone: h.tone ? grades[h.tone] : undefined,
    }];
  }));
  const identityLines = [
    [chart.lagna?.sign.name, chart.identity.rising],
    [[moon.sign.name, moon.nakshatra].filter(Boolean).join(' · '), chart.identity.moon],
    [sun.sign.name, chart.identity.sun],
  ];
  const motion = (p: { key: string; retrograde: boolean }) => !p.retrograde ? null :
    p.key === 'Rahu' || p.key === 'Ketu' ? c.chartReverse : c.chartLiveRetrograde;
  const division = (value: typeof chart.navamsa, isNavamsa = false): (KundaliData & { text: string | null }) | undefined => value ? {
    houses: Object.fromEntries(value.houses.map(({ sign, number }) => [
      sign.key, { n: number, label: sign.name ?? unavailable },
    ])),
    planets: value.placements.map(p => ({
      key: p.key, name: p.name ?? unavailable, sign: p.sign.name ?? unavailable,
      signKey: p.sign.key, house: p.house, motion: motion(p),
    })),
    gridHelp: !value.rising && !isNavamsa ? missingBirthTime ? c.divisionTime : c.divisionBoundary
      : !value.rising && !missingBirthTime ? c.chartNavamsaNearBoundary
      : navamsaHelp(locale, value.rising?.name, c.chartLiveGridHelp),
    text: value.text,
  } : undefined;
  return {
    navamsa: division(chart.navamsa, true),
    careerDivision: division(chart.careerDivision),
    homeDivision: division(chart.homeDivision),
    childrenDivision: division(chart.childrenDivision),
    missingBirthTime,
    identityNote: identityLines
      .flatMap(([value, line]) => line ? [[value, line].filter(Boolean).join(' · ')] : [])
      .join(' ') || unavailable,
    identity: [
      {
        value: chart.lagna?.sign.name ?? houseUnavailable,
        text: chart.identity.rising ?? houseUnavailable,
      },
      {
        value:
          [moon.sign.name, moon.nakshatra].filter(Boolean).join(' · ') || unavailable,
        text: chart.identity.moon ?? unavailable,
      },
      { value: sun.sign.name ?? unavailable, text: chart.identity.sun ?? unavailable },
    ],
    aiLine: chart.identity.aiLine,
    houses: Object.fromEntries(
      chart.houses.map(({ sign, number }) => [
        sign.key,
        { n: number, label: sign.name ?? unavailable },
      ]),
    ),
    gridHelp: chart.lagna?.sign.name
      ? fill(c.chartLiveGridHelp, { sign: chart.lagna.sign.name })
      : houseUnavailable,
    planets: chart.placements.map((p) => ({
      key: p.key,
      name: p.name ?? unavailable,
      sign: p.sign.name ?? unavailable,
      house: p.house,
      motion: motion(p),
      text: placement(p),
    })),
    strengths: strengthTiles.map((key, index) => {
      const strength = chart.strengths[index];
      return {
        key,
        grade: strength.tone ? grades[strength.tone] : null,
        label: strength.label ?? undefined,
        text: strength.text ?? (missingBirthTime ? houseUnavailable : houseReflection(c, strength.house)),
        caption: chart.lagna ? houseLabel(c, strength.house) : houseUnavailable,
      };
    }),
    periods: {
      ribbon: chart.periods.map((p) => ({
        name: p.lord ?? unavailable,
        current: p.current,
      })),
      years: chart.periods.length
        ? [
            date(chart.periods[0].start, { year: 'numeric' }),
            ...chart.periods.map((p) => date(p.end, { year: 'numeric' })),
          ]
        : [],
      chapter: [
        current?.lord
          ? fill(c.chartLiveNowPeriod, { lord: current.lord })
          : unavailable,
        current
          ? fill(c.chartLivePeriodUntil, {
              lord: current.lord ?? unavailable,
              date: date(current.end, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })
          : unavailable,
        current?.text ?? '',
      ],
      next: [c.chartLiveNext, c.chartLiveThen].slice(0, upcoming.length).map((label, index) => {
        const period = upcoming[index];
        return [
          label,
          period?.lord ?? unavailable,
          period
            ? date(period.start, { month: 'short', year: 'numeric' }) +
              ' – ' +
              date(period.end, { month: 'short', year: 'numeric' })
            : unavailable,
        ];
      }),
    },
    details: {
      planets,
      houses,
      venus: planets.Venus,
      career: houses[10] ?? { sign: houseUnavailable, occupants: houseUnavailable, ruler: houseUnavailable, text: houseUnavailable },
    },
  };
}
