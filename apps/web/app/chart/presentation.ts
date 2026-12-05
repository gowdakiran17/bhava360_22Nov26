import { catalogue, type Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../api/src/consumer/chart';
import { fill } from '../home/chrome';
import { houseLabel, strengthTiles, type ChartData, type Copy } from './model';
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
  const soon = c.comingSoon;
  const moon = chart.placements.find((p) => p.key === 'Moon')!;
  const sun = chart.placements.find((p) => p.key === 'Sun')!;
  const venus = chart.placements.find((p) => p.key === 'Venus')!;
  const sign = chart.houses.find((h) => h.number === 10)?.sign.name;
  const { ruler } = chart.career;
  const names = (items: { key: string; name: string | null }[]) =>
    items.length
      ? new Intl.ListFormat(locale).format(items.map((p) => p.name ?? soon))
      : soon;
  const occupants = chart.placements.filter((p) => p.house === 10);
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
    'Take care': 'chartGrowing',
  };
  return {
    identity: [
      {
        value: chart.lagna?.sign.name ?? soon,
        text: chart.identity.rising ?? soon,
      },
      {
        value:
          [moon.sign.name, moon.nakshatra].filter(Boolean).join(' · ') || soon,
        text: chart.identity.moon ?? soon,
      },
      { value: sun.sign.name ?? soon, text: chart.identity.sun ?? soon },
    ],
    aiLine: chart.identity.aiLine,
    houses: Object.fromEntries(
      chart.houses.map(({ sign, number }) => [
        sign.key,
        { n: number, label: sign.name ?? soon },
      ]),
    ),
    gridHelp: chart.lagna?.sign.name
      ? fill(c.chartLiveGridHelp, { sign: chart.lagna.sign.name })
      : soon,
    planets: chart.placements.map((p) => ({
      key: p.key,
      name: p.name ?? soon,
      sign: p.sign.name ?? soon,
      house: p.house,
      motion: p.retrograde
        ? p.key === 'Rahu' || p.key === 'Ketu'
          ? c.chartReverse
          : c.chartLiveRetrograde
        : null,
      text: p.text ?? soon,
    })),
    strengths: strengthTiles.map((key, index) => {
      const strength = chart.strengths[index];
      return {
        key,
        grade: strength.tone ? grades[strength.tone] : null,
        label: strength.label ?? undefined,
        text: strength.text ?? soon,
        caption: chart.lagna ? houseLabel(c, strength.house) : soon,
      };
    }),
    periods: {
      ribbon: chart.periods.map((p) => ({
        name: p.lord ?? soon,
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
          : soon,
        current
          ? fill(c.chartLivePeriodUntil, {
              lord: current.lord ?? soon,
              date: date(current.end, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })
          : soon,
        soon,
      ],
      next: [c.chartLiveNext, c.chartLiveThen].map((label, index) => {
        const period = upcoming[index];
        return [
          label,
          period?.lord ?? soon,
          period
            ? date(period.start, { month: 'short', year: 'numeric' }) +
              ' – ' +
              date(period.end, { month: 'short', year: 'numeric' })
            : soon,
        ];
      }),
    },
    details: {
      venus: {
        heading: chart.venusRulesChart ? c.chartRulerTitle : c.chartVenus,
        intro: soon,
        sign: venus.sign.name ?? soon,
        house: houseLabel(c, venus.house),
        with: names(
          chart.placements.filter(
            (p) => p.key !== 'Venus' && p.sign.number === venus.sign.number,
          ),
        ),
        text: venus.text ?? soon,
      },
      career: {
        sign: sign ?? soon,
        occupants: names(occupants),
        star:
          occupants.length === 1
            ? (occupants[0].nakshatra ?? undefined)
            : undefined,
        ruler: ruler?.name ?? soon,
        rulerPlacement: ruler
          ? houseLabel(c, ruler.house) + ' · ' + (ruler.sign.name ?? soon)
          : undefined,
        text: chart.career.text ?? soon,
      },
    },
  };
}
