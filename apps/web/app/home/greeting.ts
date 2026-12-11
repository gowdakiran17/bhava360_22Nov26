import { catalogue, type Locale } from '@bhava360/i18n';

export function homeGreeting(locale: Locale, instant?: string, timeZone?: string) {
  const c = catalogue(locale);
  if (!instant || !timeZone || !Number.isFinite(Date.parse(instant))) return c.homeV15GreetingHello;
  const hour = Number(new Intl.DateTimeFormat('en', {
    timeZone, hour: 'numeric', hourCycle: 'h23',
  }).format(new Date(instant)));
  if (hour >= 5 && hour < 12) return c.homeV15Greeting;
  if (hour >= 12 && hour < 17) return c.homeV15GreetingAfternoon;
  if (hour >= 17 && hour < 21) return c.homeV15GreetingEvening;
  return c.homeV15GreetingHello;
}
