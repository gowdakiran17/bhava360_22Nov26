import { LiveBabyNames } from './live';
import { namesLocale, type NamesQuery } from './request';
import './names.css';

export default async function BabyNamesPage({
  searchParams,
}: {
  searchParams: NamesQuery;
}) {
  const query = await searchParams;
  const locale = await namesLocale(query.lang);
  const initial =
    query.view === 'results' || query.view === 'shortlist'
      ? query.view
      : 'input';
  return <LiveBabyNames locale={locale} view={initial} />;
}
