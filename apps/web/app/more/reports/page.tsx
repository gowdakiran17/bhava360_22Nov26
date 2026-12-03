import { requestLocale } from '../../../lib/request-locale';
import { Reports } from './reports';

export default async function ReportsPage() {
  return <Reports locale={await requestLocale()} />;
}
