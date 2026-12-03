import { renderDasha, type DashaSearchParams } from './render';

export default async function Page({ searchParams }: { searchParams: DashaSearchParams }) {
  return renderDasha('timeline', searchParams);
}
