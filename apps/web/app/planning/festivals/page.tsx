import { Festivals } from './festivals';
import { festivalPreferences, type FestivalQuery } from './request';

export default async function FestivalsPage({ searchParams }: { searchParams: FestivalQuery }) {
  return <Festivals screen="month" {...await festivalPreferences(searchParams)} />;
}
