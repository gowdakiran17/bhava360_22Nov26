import { requestLocale } from '../../lib/request-locale';
import { MoreHub } from './more';

export default async function MorePage() {
  return <MoreHub locale={await requestLocale()} />;
}
