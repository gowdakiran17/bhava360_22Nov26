import { requestLocale } from '../../../lib/request-locale';
import { Brands } from './brands';

export default async function BrandsPage() {
  return <Brands screen="hub" locale={await requestLocale()} />;
}
