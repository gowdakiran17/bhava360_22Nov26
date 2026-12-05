export function dateAfter(iso: string, days: number) {
  const date = new Date(iso + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function defaultRange(timeZone: string, pinned?: string) {
  const from = pinned ?? new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return { from, to: dateAfter(from, 29) };
}

export function threeMonthsAfter(iso: string) {
  const date = new Date(iso + 'T00:00:00Z');
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 3);
  date.setUTCDate(day);
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return dateAfter(date.toISOString().slice(0, 10), -1);
}
