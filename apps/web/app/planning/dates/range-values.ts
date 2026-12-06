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

type DatePart = 'day' | 'month' | 'year';

export function localizedDateInput(locale: string, labels: Record<DatePart, string>) {
  const formatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC',
  });
  const parts = formatter.formatToParts(new Date('2000-12-31T00:00:00Z'));
  const order = parts.flatMap(({ type }) => type === 'day' || type === 'month' || type === 'year' ? [type] : []);
  const format = parts.map(({ type, value }) => type === 'day' || type === 'month' || type === 'year' ? labels[type] : value).join('');
  const digits = Array.from({ length: 10 }, (_, n) => new Intl.NumberFormat(locale).format(n));

  return {
    format,
    display: (iso: string) => formatter.format(new Date(iso + 'T00:00:00Z')),
    parse(input: string) {
      const value = digits.reduce((text, digit, n) => text.replaceAll(digit, String(n)), input.trim());
      const fields = value.split(/\s*[/.-]\s*/);
      if (fields.length !== 3) return null;
      const parts = Object.fromEntries(order.map((part, i) => [part, fields[i]]));
      if (!/^\d{4}$/.test(parts.year) || !/^\d{1,2}$/.test(parts.month) || !/^\d{1,2}$/.test(parts.day))
        return null;
      const iso = [parts.year, parts.month.padStart(2, '0'), parts.day.padStart(2, '0')].join('-');
      const date = new Date(iso + 'T00:00:00Z');
      return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === iso ? iso : null;
    },
  };
}
