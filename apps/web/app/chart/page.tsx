import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../../lib/request-locale';
import { Shell } from '../shell';
import { LiveChart } from './live-chart';

export default async function ChartPage({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const [locale, query] = await Promise.all([requestLocale(), searchParams]);
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      chart={<LiveChart locale={locale} north={query.style === 'north'} />}
    />
  );
}
