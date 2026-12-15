import { namingSoundLabels } from '../../../../../api/src/consumer/naming-sounds';
import { LiveBabyNames } from '../live';
import { namesLocale, type NamesQuery } from '../request';
import '../names.css';

export default async function BabyNamesProfile({
  searchParams,
}: {
  searchParams: NamesQuery;
}) {
  const locale = await namesLocale((await searchParams).lang);
  return <LiveBabyNames locale={locale} soundLabels={namingSoundLabels(locale)} view="profile" sounds={(await searchParams).view === 'sounds'} />;
}
