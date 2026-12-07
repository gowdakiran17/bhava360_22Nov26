import { premiumPreferences, type PremiumQuery } from '../request';
import { ManagePlan } from './plan';

export default async function ManagePlanPage({ searchParams }: { searchParams: Promise<Awaited<PremiumQuery> & { plan?: string }> }) {
  const { locale } = await premiumPreferences(searchParams);
  const { plan } = await searchParams;
  return <ManagePlan locale={locale} monthly={plan === 'monthly'} />;
}
