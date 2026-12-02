import type { catalogue } from '@bhava360/i18n';

export const sample = {
  profile: {
    name: 'Asha',
    birthDate: '1999-01-20',
    birthTime: '14:00',
    birthplace: 'Bengaluru',
  },
  good: { date: '2026-12-03', asOf: '09:40' },
  maybe: { date: '2026-12-09' },
} as const;

export type ClothesCopy = ReturnType<typeof catalogue>;
export type CompactView = 'good' | 'maybe';

export function clothesDay(day: string | string[] | undefined): CompactView | undefined {
  if (day === undefined || day === sample.good.date) return 'good';
  if (day === sample.maybe.date) return 'maybe';
}

export function planDays(c: ClothesCopy) {
  return [
    { weekday: c.clothesFri, date: '2026-12-04', day: 4, reading: c.clothesFriReading },
    { weekday: c.clothesSat, date: '2026-12-05', day: 5, reading: c.clothesSatReading },
    { weekday: c.clothesSun, date: '2026-12-06', day: 6, reading: c.clothesSunReading },
  ];
}

export function compactDay(c: ClothesCopy, view: CompactView) {
  const notes = view === 'good'
    ? {
        date: c.clothesThuDate,
        month: c.clothesKartika,
        title: c.clothesGoodTitle,
        summary: c.clothesGoodSummary,
        parts: [
          [c.samplePanchangTithi, c.clothesGoodTithiDetail],
          [c.clothesUttara, c.clothesGoodStarDetail],
          [c.clothesPriti, c.clothesGoodYogaDetail],
          [c.clothesVanija, c.clothesGoodKaranaDetail],
        ],
        sky: [c.clothesGoodSunrise, c.clothesGoodSunset, c.clothesGoodMoonrise, c.clothesGoodMoonset],
        windows: [c.clothesGoodAbhijitTime, c.clothesGoodRahuTime, c.clothesGoodYamaTime, c.clothesGoodGulikaTime],
      }
    : {
        date: c.clothesWedDate,
        month: c.clothesMargashirsha,
        title: c.clothesMaybeTitle,
        summary: c.clothesMaybeSummary,
        parts: [
          [c.clothesShukla, c.clothesMaybeTithiDetail],
          [c.clothesJyeshtha, c.clothesMaybeStarDetail],
          [c.clothesDhriti, c.clothesMaybeYogaDetail],
          [c.clothesKimstughna, c.clothesMaybeKaranaDetail],
        ],
        sky: [c.clothesMaybeSunrise, c.clothesMaybeSunset, c.clothesMaybeMoonrise, c.clothesMaybeMoonset],
        windows: [c.clothesMaybeAbhijitTime, c.clothesMaybeRahuTime, c.clothesMaybeYamaTime, c.clothesMaybeGulikaTime],
      };
  return {
    ...notes,
    parts: [c.homeTithi, c.homeNakshatra, c.homeYoga, c.clothesKarana].map((label, index) => ({
      label,
      value: notes.parts[index][0],
      detail: notes.parts[index][1],
    })),
    sky: [c.panSunrise, c.panSunset, c.panMoonrise, c.panMoonset].map((label, index) => ({
      label,
      value: notes.sky[index],
    })),
    windows: [
      { label: c.clothesAbhijit, tone: 'good' },
      { label: c.panRahu, tone: 'care' },
      { label: c.panYama, tone: 'calm' },
      { label: c.panGulika, tone: 'calm' },
    ].map(({ label, tone }, index) => ({ label, tone, value: notes.windows[index] })),
  };
}
