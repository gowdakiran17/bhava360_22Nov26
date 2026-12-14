// Southern 60-year solar cycle. Prabhava began with the 1987 Mesha ingress.
// This is a solar year, independent of the chosen lunar month profile.
export function solarCycle(date: string, longitude: number) {
  if (!(longitude >= 0 && longitude < 360)) throw new RangeError('Invalid solar longitude');
  const sign = Math.floor(longitude / 30);
  const month = Number(date.slice(5, 7));
  const year = Number(date.slice(0, 4)) - Number(month <= 4 && sign >= 8);
  return {
    year: ((year - 1987) % 60 + 60) % 60,
    season: Math.floor(sign / 2),
    northward: sign >= 9 || sign < 3,
  };
}
