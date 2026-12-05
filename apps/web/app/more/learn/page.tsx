import { requestLocale } from '../../../lib/request-locale';
import { Learn } from './learn';

export default async function LearnPage() {
  return <Learn locale={await requestLocale()} />;
}
