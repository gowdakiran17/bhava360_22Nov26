import { Storefront } from '../storefront';
import { premiumPreferences, type PremiumQuery } from '../request';

export default async function PremiumPage({ searchParams }: { searchParams: Promise<Awaited<PremiumQuery> & { plan?: string }> }) {
  const { plan } = await searchParams;
  return <Storefront screen="success" monthly={plan === 'monthly'} {...await premiumPreferences(searchParams)} />;
}
