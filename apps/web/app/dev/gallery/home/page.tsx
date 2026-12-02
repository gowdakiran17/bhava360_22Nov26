import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { Home } from '../../../home/sample-home';
import { Shell } from '../../../shell';
import { catalogue } from '@bhava360/i18n';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default async function Page() {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      galleryHome={
        <Home
          locale={locale}
          planningHref={'/planning?lang=' + locale}
          askHref={'/ask?lang=' + locale}
        />
      }
    />
  );
}
