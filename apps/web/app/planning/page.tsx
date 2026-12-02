import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../../lib/request-locale';
import { Shell } from '../shell';
import { Planner } from './planner';

export default async function PlannerPage() {
  const locale = await requestLocale();
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      planning={<Planner locale={locale} />}
    />
  );
}
