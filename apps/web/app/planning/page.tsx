import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../../lib/request-locale';
import { Shell } from '../shell';
import { Planner } from './live';

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string }> }) {
  const locale = await requestLocale();
  const { date, view } = await searchParams;
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      planning={<Planner showLaunchers={!view && !date} locale={locale} initialDate={date} initialWeek={view === 'week'} />}
    />
  );
}
