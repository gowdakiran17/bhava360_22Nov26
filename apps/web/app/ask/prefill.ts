import { catalogue, type Locale } from '@bhava360/i18n';

export function askTopics(locale: Locale) {
  const c = catalogue(locale);
  return [
    { label: c.askForYou },
    { label: c.askCareer, prompt: c.askStarterCareer },
    { label: c.askMoney, prompt: c.askStarterMoney },
    { label: c.askLove, prompt: c.askStarterLove },
    { label: c.askHealth, prompt: c.askStarterHealth },
    { label: c.askTiming, prompt: c.askStarterTiming },
  ];
}

export function askHref(locale: Locale, question: string) {
  return '/ask?' + new URLSearchParams({ lang: locale, question });
}

export function takeAskPrefill() {
  const url = new URL(window.location.href);
  const question = url.searchParams.get('question') ?? url.searchParams.get('q');
  if (question === null) return undefined;
  url.searchParams.delete('question');
  url.searchParams.delete('q');
  window.history.replaceState(window.history.state, '', url);
  return question.trim().slice(0, 1000);
}

export function askDateLabel(locale: Locale, date: string) {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}

export function askDayQuestion(locale: Locale, date: string) {
  return catalogue(locale).askNamedDayQuestion.replace('{date}', askDateLabel(locale, date));
}
