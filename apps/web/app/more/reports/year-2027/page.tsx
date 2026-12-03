import { requestLocale } from '../../../../lib/request-locale';
import { Reports } from '../reports';

export default async function YearAheadPage() {
  return <Reports locale={await requestLocale()} year />;
}
