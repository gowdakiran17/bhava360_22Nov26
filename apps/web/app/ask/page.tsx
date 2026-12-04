import { requestLocale } from '../../lib/request-locale';
import { Ask } from './live';
import './ask.css';

export default async function AskPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const [locale, { date }] = await Promise.all([requestLocale(), searchParams]);
  return <Ask locale={locale} date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
