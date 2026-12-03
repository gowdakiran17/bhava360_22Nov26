import { PanchangPlusRoute } from '../plus/route-screen';

export default function Page({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  return <PanchangPlusRoute view="choghadiya" searchParams={searchParams} />;
}
