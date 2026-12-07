import { premiumPreferences, type PremiumQuery } from '../request';
import { ManagePlan } from './plan';

export default async function ManagePlanPage({ searchParams }: { searchParams: PremiumQuery }) {
  const { locale } = await premiumPreferences(searchParams);
  return <ManagePlan locale={locale} />;
}
