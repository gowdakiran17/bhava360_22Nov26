import { BabyNames } from '../baby-names';
import { namesLocale, type NamesQuery } from '../request';
import '../names.css';

export default async function BabyNamesProfile({
  searchParams,
}: {
  searchParams: NamesQuery;
}) {
  const locale = await namesLocale((await searchParams).lang);
  return <BabyNames locale={locale} initial="profile" />;
}
