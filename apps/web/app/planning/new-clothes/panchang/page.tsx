import { NewClothes } from '../new-clothes';
import { clothesLocale } from '../request';
import { clothesDay } from '../sample';

export default async function CompactPanchangPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; day?: string | string[] }>;
}) {
  const { lang, day } = await searchParams;
  const view = clothesDay(day);
  return (
    <NewClothes
      {...await clothesLocale(lang)}
      view={view ?? 'good'}
      unavailableDay={view === undefined}
    />
  );
}
