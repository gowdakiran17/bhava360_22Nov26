import { requestLocale } from '../lib/request-locale';
import { catalogue } from '@bhava360/i18n';
import { Shell } from './shell';
export default async function Page() {
  const locale = await requestLocale();
  return (
    <Shell
      locale={locale}
      appName={process.env.APP_DISPLAY_NAME || catalogue(locale).appName}
    />
  );
}
