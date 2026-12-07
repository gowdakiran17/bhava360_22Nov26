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

export async function remindHomeDay(window: Range, title: string, body: string, now = Date.now()) {
  if (typeof Notification !== 'undefined') {
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    const delay = Date.parse(window.startUtc) - now - 15 * 60 * 1000;
    if (permission === 'granted' && delay >= 0 && delay <= 2_147_483_647) {
      setTimeout(() => new Notification(title, { body }), delay);
      return;
    }
  }
  downloadCalendar(window, title, crypto.randomUUID(), true);
}
