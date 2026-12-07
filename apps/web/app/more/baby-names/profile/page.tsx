import { LiveBabyNames } from '../live';
import { namesLocale, type NamesQuery } from '../request';
import '../names.css';

export default async function BabyNamesProfile({
  searchParams,
}: {
  searchParams: NamesQuery;
}) {
  const { lang, view } = await searchParams;
  const locale = await namesLocale(lang);
  return <LiveBabyNames locale={locale} view="profile" sounds={view !== 'saved'} />;
}
