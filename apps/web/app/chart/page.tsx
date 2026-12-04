import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../../lib/request-locale';
import { Shell } from '../shell';
import { LiveChart } from './live-chart';

export default async function ChartPage() {
  const locale = await requestLocale();
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      chart={<LiveChart locale={locale} />}
    />
  );
}
