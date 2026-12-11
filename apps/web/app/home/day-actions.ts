import type { ReminderLead } from './home-sheets';
import { downloadCalendar } from '../ask/calendar';

type Range = { startUtc: string; endUtc: string };

export function homeShareText(line: string, firstName?: string) {
  return firstName ? firstName.trim().split(/\s+/)[0] + ' · ' + line : line;
}

export async function shareHomeDay(text: string) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  await navigator.clipboard.writeText(text);
}

export async function remindHomeDay(window: Range, title: string, body: string, now = Date.now(),
  lead: ReminderLead | 15 = 15, timeZone?: string,
) {
  const start = Date.parse(window.startUtc);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date(start));
  const hour = Number(parts.find(part => part.type === 'hour')?.value);
  const minute = Number(parts.find(part => part.type === 'minute')?.value);
  const offset = lead === 'morning' ? Math.max(0, (hour - 8) * 60 + minute) : lead;
  const delay = start - now - offset * 60_000;
  if (typeof Notification !== 'undefined') {
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission === 'granted' && delay >= 0 && delay <= 2_147_483_647) {
      const timer = setTimeout(() => new Notification(title, { body }), delay);
      return () => clearTimeout(timer);
    }
  }
  downloadCalendar(window, title, crypto.randomUUID(), offset);
}
