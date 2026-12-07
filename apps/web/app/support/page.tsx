import { premiumPreferences, type PremiumQuery } from '../more/premium/request';
import { Support } from './support';

export default async function SupportPage({ searchParams }: { searchParams: PremiumQuery }) {
  const { locale } = await premiumPreferences(searchParams);
  return <Support locale={locale} />;
}
