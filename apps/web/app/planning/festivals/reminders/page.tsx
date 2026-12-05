import { LiveFestivals } from '../live';
import { festivalPreferences, type FestivalQuery } from '../request';

export default async function RemindersPage({ searchParams }: { searchParams: FestivalQuery }) {
  return <LiveFestivals screen="reminders" {...await festivalPreferences(searchParams)} />;
}
