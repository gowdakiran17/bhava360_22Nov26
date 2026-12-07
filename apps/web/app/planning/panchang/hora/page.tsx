import { PanchangPlusRoute } from '../plus/route-screen';

export default function Page({ searchParams }: { searchParams: Promise<{ lang?: string | string[]; explorer?: string | string[] }> }) {
  return <PanchangPlusRoute view="hora" searchParams={searchParams} />;
}
