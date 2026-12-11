import { cookies } from 'next/headers';
import { SunOrb } from '@bhava360/ui';
import './welcome/onboarding.css';
import { requestLocale } from '../lib/request-locale';
import { catalogue } from '@bhava360/i18n';
import { FamilyFlow } from './more/me/family/family-flow';
import { Shell } from './shell';
export default async function Page({ searchParams }: {
  searchParams: Promise<{ lang?: string; start?: string; member?: string }>;
}) {
  const [locale, preferences, query] = await Promise.all([requestLocale(), cookies(), searchParams]);
  const session = preferences.get('__Host-bhava-consumer')?.value;
  const c = catalogue(locale);
  if (!session && (query.start === '1' || (!query.lang && !preferences.has('bhava-lang')))) {
    return <main className="onboarding-flow" lang={locale}>
      <a className="onboarding-splash" href={'/welcome?lang=' + locale}>
        <span className="onboarding-orb"><SunOrb /></span>
        <h1>{c.appName}</h1>
        <p>{c['fig.onboarding.splash.1']}</p>
        <span className="onboarding-small">{c['fig.onboarding.splash.2']}</span>
      </a>
    </main>;
  }
  if (query.member === '1') return <FamilyFlow locale={locale} memberDay />;
  return (
    <Shell
      locale={locale}
      appName={process.env.APP_DISPLAY_NAME || catalogue(locale).appName}
    />
  );
}
