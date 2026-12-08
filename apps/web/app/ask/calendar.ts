import type { SavedRange } from '../saved/store';

const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&');

function fold(line: string) {
  const encoder = new TextEncoder();
  let result = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

type CalendarTime = SavedRange | { date: string };

export function calendarFile(window: CalendarTime, title: string, uid: string, now: string, reminder: boolean | number = false) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bhava360//Ask//EN', 'BEGIN:VEVENT',
    'UID:' + escapeText(uid) + '@bhava360', 'DTSTAMP:' + stamp(now),
    ...('date' in window ? ['DTSTART;VALUE=DATE:' + window.date.replaceAll('-', '')]
      : ['DTSTART:' + stamp(window.startUtc), 'DTEND:' + stamp(window.endUtc)]),
    'SUMMARY:' + escapeText(title),
    ...(reminder !== false ? ['BEGIN:VALARM', 'TRIGGER:-PT' + (reminder === true ? 15 : reminder) + 'M', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(title), 'END:VALARM'] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

export function downloadCalendar(window: CalendarTime, title: string, id: string, reminder: boolean | number = false) {
  const blob = new Blob([calendarFile(window, title, id, new Date().toISOString(), reminder)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bhava360.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
