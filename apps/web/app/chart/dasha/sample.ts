// Frozen synthetic Asha fixture: 20 Jan 1999, 2:00 PM IST, Bengaluru, Taurus rising.
// The artwork uses Vimshottari with Moon at 8.87° Aquarius (Shatabhisha) and a 365.25-day year.
// These are display boundaries from the artwork, without an engine or a live clock.
export const today = '2026-12-03';
export const mainPeriods = [
  { planet: 'rahu', theme: 'rahuTheme', years: '1996–2014', ages: [0, 15] },
  { planet: 'jupiter', theme: 'jupiterTheme', years: '2014–2030', ages: [15, 31] },
  { planet: 'saturn', theme: 'saturnTheme', years: '2030–2049', ages: [31, 50] },
  { planet: 'mercury', theme: 'mercuryTheme', years: '2049–2066', ages: [50, 67] },
  { planet: 'ketu', theme: 'ketuTheme', years: '2066–2073', ages: [67, 74] },
  { planet: 'venus', theme: 'venusTheme', years: '2073–2093', ages: [74, 79] },
] as const;

export const jupiterStart = '2014-01-28';
export const jupiterEnd = '2030-01-28';
export const subPeriods = [
  ['jupiter', jupiterStart, '2016-03-17'],
  ['saturn', '2016-03-17', '2018-09-28'],
  ['mercury', '2018-09-28', '2021-01-03'],
  ['ketu', '2021-01-03', '2021-12-10'],
  ['venus', '2021-12-10', '2024-08-10'],
  ['sun', '2024-08-10', '2025-05-29'],
  ['moon', '2025-05-29', '2026-09-28'],
  ['mars', '2026-09-28', '2027-09-04'],
  ['rahu', '2027-09-04', jupiterEnd],
] as const;

export const finerPeriods = [
  ['mars', '2026-09-28', '2026-10-18'],
  ['rahu', '2026-10-18', '2026-12-09'],
  ['jupiter', '2026-12-09', '2027-01-23'],
  ['saturn', '2027-01-23', '2027-03-18'],
  ['mercury', '2027-03-18', '2027-05-05'],
  ['ketu', '2027-05-05', '2027-05-25'],
  ['venus', '2027-05-25', '2027-07-21'],
  ['sun', '2027-07-21', '2027-08-07'],
  ['moon', '2027-08-07', '2027-09-04'],
] as const;

export const eventFixtures = [
  ['college', '2020-05'],
  ['job', '2020-09'],
  ['married', '2023-02'],
  ['born', '2026-05'],
] as const;

export function position(date: string) {
  const start = Date.parse(jupiterStart);
  return (Date.parse(date) - start) / (Date.parse(jupiterEnd) - start);
}
