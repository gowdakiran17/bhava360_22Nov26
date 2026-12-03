import { LifeAreas } from './life-areas';
import { areaLocale, type AreaSearchParams } from './locale';

export default async function Page({ searchParams }: { searchParams: AreaSearchParams }) {
  return <LifeAreas {...await areaLocale(searchParams)} />;
}
