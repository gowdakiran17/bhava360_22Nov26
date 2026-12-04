import { requestLocale } from '../../lib/request-locale';
import { LiveMore } from './live';

export default async function MorePage() {
  return <LiveMore locale={await requestLocale()} />;
}
