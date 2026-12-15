import { Storefront } from '../storefront';
import { premiumPreferences, type PremiumQuery } from '../request';

export default async function PremiumPage({ searchParams }: { searchParams: PremiumQuery }) {
  return <Storefront screen="success" {...await premiumPreferences(searchParams)} />;
}
