import { LiveFestivals } from './live';
import { festivalPreferences, type FestivalQuery } from './request';

export default async function FestivalsPage({ searchParams }: { searchParams: FestivalQuery }) {
  return <LiveFestivals screen="month" {...await festivalPreferences(searchParams)} />;
}
