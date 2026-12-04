import { cells, strengthTiles, type ChartData, type Copy } from './model';

const placements = [
  ['Sun', 9],
  ['Moon', 10],
  ['Mars', 6],
  ['Mercury', 8],
  ['Jupiter', 11],
  ['Venus', 9],
  ['Saturn', 12],
  ['Rahu', 3],
  ['Ketu', 9],
] as const;

export const profiles = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map(
  (name) => ({ id: name, name }),
);

export function sampleChart(c: Copy): ChartData {
  const houses = cells.map(({ sign }, index) => ({
    sign,
    n: ((index + 10) % 12) + 1,
    label: c[`chart${sign}`],
  }));
  return {
    identity: [
      { value: c.chartTaurus, text: c.chartRisingText },
      { value: c.chartMoonValue, text: c.chartMoonText },
      { value: c.chartCapricorn, text: c.chartSunText },
    ],
    aiLine: c.chartIdentityNote,
    houses: Object.fromEntries(
      houses.map(({ sign, n, label }) => [sign, { n, label }]),
    ),
    gridHelp: c.chartGridHelp,
    planets: placements.map(([key, house]) => ({
      key,
      name: c[`chart${key}`],
      sign: houses.find((h) => h.n === house)!.label,
      house,
      text: c[`chart${key}Line`],
      motion: key === 'Rahu' || key === 'Ketu' ? c.chartReverse : null,
    })),
    strengths: strengthTiles.map((key) => ({
      key,
      grade: key === 'Learn' ? 'chartGrowing' : 'chartStrong',
      text: c[`chart${key}Text`],
      caption: c[`chart${key}Seen`],
    })),
    periods: {
      ribbon: (['Rahu', 'Jupiter', 'Saturn', 'Mercury'] as const).map((p) => ({
        name: c[`chart${p}`],
        current: p === 'Jupiter',
      })),
      years: [c.chartStart, 2014, 2030, 2049, 2066],
      chapter: [c.chartPeriodNow, c.chartPeriodCurrent, c.chartPeriodText],
      next: [
        [c.chartNext, c.chartNextDate],
        [c.chartThen, c.chartThenDate],
      ].map(([description, date]) => {
        const [label, value] = description.split(': ');
        return [label, value, date];
      }),
    },
    details: 'sample',
  };
}
