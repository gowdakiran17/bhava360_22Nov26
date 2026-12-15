import { BabyNamesInput } from './sounds';
import { namingSoundLabels } from '../../../../api/src/consumer/naming-sounds';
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
  if (query.view === 'sounds') return <BabyNamesInput locale={locale} />;
  const initial =
    query.view === 'results' || query.view === 'shortlist'
      ? query.view
      : 'input';
  return <LiveBabyNames locale={locale} soundLabels={namingSoundLabels(locale)} view={initial} />;
}
