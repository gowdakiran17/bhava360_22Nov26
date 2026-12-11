import { requestLocale } from '../../lib/request-locale';
import { NotificationsInbox } from './sheet';

export default async function Page() {
  return <NotificationsInbox locale={await requestLocale()} />;
}
