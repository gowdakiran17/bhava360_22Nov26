import { notFound } from 'next/navigation';
import { LifeAreas } from '../life-areas';
import { areaLocale, type AreaSearchParams } from '../locale';
import { areas, type Area } from '../sample';

export default async function Page({ params, searchParams }: {
  params: Promise<{ area: string }>;
  searchParams: AreaSearchParams;
}) {
  const { area } = await params;
  if (!Object.hasOwn(areas, area)) notFound();
  return <LifeAreas area={area as Area} {...await areaLocale(searchParams)} />;
}
