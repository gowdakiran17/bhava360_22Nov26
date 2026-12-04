import { notFound } from 'next/navigation';
import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../../../../lib/request-locale';
import { SampleChart } from '../../../chart/sample-chart';
import { Shell } from '../../../shell';
import { galleryEnabled } from '../access';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page() {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      chart={<SampleChart locale={locale} />}
    />
  );
}
