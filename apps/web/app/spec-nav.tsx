import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav } from '@bhava360/ui';

export function SpecNav({ locale, active }: { locale: Locale; active: 'home' | 'ask' }) {
  const c = catalogue(locale);
  const lang = '?lang=' + locale;
  return <BottomNav floating={active === 'home'} active={active} label={c.navigation}
    labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
    hrefs={{ home: '/' + lang, chart: '/chart' + lang, planning: '/planning' + lang, ask: '/ask' + lang, more: '/more' + lang }} />;
}
