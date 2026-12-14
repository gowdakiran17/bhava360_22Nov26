import { horaryCopy, type HoraryTopic, type Locale } from '@bhava360/i18n';

const topics = Object.keys(horaryCopy.en.questions) as HoraryTopic[];

export function horaryOptions(approved: ReadonlySet<string>) {
  const categories = topics.filter(topic => approved.has('vedic.prashna.' + topic));
  const standard = ['current-question', 'leans-toward', 'leans-against', 'mixed', 'unclear', 'timing']
    .every(rule => approved.has('vedic.prashna.' + rule));
  const kp = approved.has('vedic.prashna.kp-horary') &&
    ['promised', 'denied', 'mixed', 'mixed-signals', 'cusp-unavailable']
      .every(rule => approved.has('kp.judgement.' + rule));
  return categories.length && (standard || kp) ? { categories, standard, kp } : null;
}

// Only the exact, localized prompts invoke a chart for the question instant.
// Free-form questions stay in the usual intent and referral pipeline.
export function parseHorary(question: string, locale: Locale) {
  const c = horaryCopy[locale];
  const [prefix, prompt, ...extra] = question.split(' · ');
  if (extra.length || !prompt) return null;
  const category = topics.find(topic => c.questions[topic] === prompt);
  if (!category) return null;
  if (prefix === c.title) return { category, number: undefined };
  if (!prefix.startsWith(c.kp + ' ')) return null;
  const raw = prefix.slice(c.kp.length + 1);
  if (!/^[1-9][0-9]{0,2}$/.test(raw) || Number(raw) > 249) return null;
  return { category, number: Number(raw) };
}
