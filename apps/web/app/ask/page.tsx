import { requestLocale } from '../../lib/request-locale';
import { Ask } from './ask';
import './ask.css';

export default async function AskPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[]; why?: string | string[] }>;
}) {
  const [locale, { view, why }] = await Promise.all([requestLocale(), searchParams]);
  return (
    <Ask
      locale={locale}
      initialView={view === 'chat' || view === 'stream' ? view : 'empty'}
      initialWhy={why === '1'}
    />
  );
}
