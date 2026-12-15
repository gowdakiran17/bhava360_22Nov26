import { requestLocale } from '../../lib/request-locale';
import { Offline } from './offline';

export default async function OfflinePage() {
  const locale = await requestLocale();
  return <main className="phone-shell state-fullpage" lang={locale}><Offline locale={locale} /></main>;
}
