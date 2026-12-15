import { LearnGlossary } from './learn';
import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';
import { LearnTopics } from './topics';
import { learnTopics } from './topic-data';

export default async function LearnPage({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const [{ lang }, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const locale = resolvePageLocale(
    typeof lang === 'string' ? lang : lang?.[0],
    preferences.get('bhava-lang')?.value,
    requestHeaders.get('accept-language') ?? '',
  );
  return <LearnTopics locale={locale} topics={learnTopics(locale)}><LearnGlossary locale={locale} /></LearnTopics>;
}
