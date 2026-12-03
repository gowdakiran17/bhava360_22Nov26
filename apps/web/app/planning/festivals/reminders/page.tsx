import { Festivals } from '../festivals';
import { festivalPreferences, type FestivalQuery } from '../request';

export default async function RemindersPage({ searchParams }: { searchParams: FestivalQuery }) {
  return <Festivals screen="reminders" {...await festivalPreferences(searchParams)} />;
}
