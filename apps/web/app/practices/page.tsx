import { requestLocale } from '../../lib/request-locale';
import { Practices } from './live';

export default async function PracticesPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const [locale, { date }] = await Promise.all([requestLocale(), searchParams]);
  return <Practices locale={locale} date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
