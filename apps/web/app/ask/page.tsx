import { requestLocale } from '../../lib/request-locale';
import { Ask } from './live';
import './ask.css';

export default async function AskPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[]; question?: string | string[] }>;
}) {
  const [locale, { date, question }] = await Promise.all([requestLocale(), searchParams]);
  return <Ask locale={locale} initialQuestion={typeof question === 'string' ? question.slice(0, 300) : undefined} date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
