import { NewClothes } from './new-clothes';
import { clothesLocale } from './request';

export default async function NewClothesPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const { lang } = await searchParams;
  return <NewClothes {...await clothesLocale(lang)} view="plan" />;
}
