import { LiveStorefront } from '../storefront-live';
import { premiumPreferences, type PremiumQuery } from '../request';

export default async function PremiumPage({ searchParams }: { searchParams: PremiumQuery }) {
  return <LiveStorefront screen="preview" {...await premiumPreferences(searchParams)} />;
}
