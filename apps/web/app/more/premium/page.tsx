import { Premium } from './premium';
import { premiumPreferences, type PremiumQuery } from './request';

export default async function PremiumPage({ searchParams }: { searchParams: PremiumQuery }) {
  return <Premium screen="hub" {...await premiumPreferences(searchParams)} />;
}
