'use client';
import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  BottomNav,
  Card,
  Chip,
  ComingSoon,
  Icon,
  SegmentedControl,
  Sheet,
  useTheme,
  type NavItem,
} from '@bhava360/ui';
import { Home } from './home/home';
const routes = {
  home: '/',
  chart: '/chart',
  planning: '/planning',
  ask: '/ask',
  more: '/more',
} as const;
const languages = {
  en: catalogue('en').english,
  kn: catalogue('kn').kannada,
  hi: catalogue('hi').hindi,
};

export function Shell({
  locale,
  appName,
  galleryHome,
  chart,
  planning,
}: {
  locale: Locale;
  appName: string;
  chart?: React.ReactNode;
  planning?: React.ReactNode;
  galleryHome?: React.ReactNode;
}) {
  const c = catalogue(locale),
    path = usePathname(),
    router = useRouter(),
    query = useSearchParams();
  const active = (Object.keys(routes) as NavItem[]).find(
    (tab) => routes[tab] === (galleryHome ? '/' : chart ? routes.chart : path),
  );
  const labels = {
    home: c.navHome,
    chart: c.navChart,
    planning: c.navPlanning,
    ask: c.navAsk,
    more: c.navMore,
  };
  const title = active ? labels[active] : c.offlineTitle;
  const [sheet, setSheet] = useState('');
  const { choice, choose } = useTheme();
  function changeLocale(value: Locale) {
    const localHTTP =
      location.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    document.cookie =
      'bhava-lang=' +
      value +
      '; Path=/; SameSite=Lax; Max-Age=31536000' +
      (localHTTP ? '' : '; Secure');
    void fetch('/consumer/session', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: value }),
    }).catch(() => {});
    if (query.has('lang')) {
      const next = new URLSearchParams(query);
      next.delete('lang');
      router.replace(path + (next.size ? '?' + next : ''));
    }
    router.refresh();
  }
  const bar = (
    <AppBar
      appName={appName}
      addLabel={c.addProfile}
      bellLabel={c.settingsNotifications}
      onAdd={() => setSheet(c.addProfile)}
      onBell={() => setSheet(c.settingsNotifications)}
    />
  );
  const hrefs = { ...routes } as Record<NavItem, string>;
  if (query.has('lang'))
    for (const key of Object.keys(hrefs) as NavItem[])
      hrefs[key] += '?lang=' + locale;
  return (
    <main className="phone-shell" lang={locale}>
      {active === 'home' ? (
        (galleryHome ?? (
          <Home
            locale={locale}
            planningHref={hrefs.planning}
            askHref={hrefs.ask}
          />
        ))
      ) : active === 'chart' ? (
        chart
      ) : active === 'planning' ? (
        planning
      ) : (
        <header className="tab-header">
          {bar}
          <h1>{title}</h1>
        </header>
      )}
      {active !== 'home' && active !== 'chart' && active !== 'planning' && (
        <div className="shell-content">
          {active === 'more' ? (
            <>
              <Card title={c.settingsLanguage}>
                <div className="cluster">
                  {(Object.keys(languages) as Locale[]).map((code) => (
                    <Chip
                      key={code}
                      lang={code}
                      selected={code === locale}
                      onClick={() => changeLocale(code)}
                    >
                      {languages[code]}
                    </Chip>
                  ))}
                </div>
              </Card>
              <Card title={c.settingsAppearance}>
                <SegmentedControl
                  label={c.settingsAppearance}
                  value={choice}
                  onChange={choose}
                  options={[
                    { key: 'system', label: c.themeSystem },
                    { key: 'light', label: c.themeLight },
                    { key: 'dark', label: c.themeDark },
                  ]}
                />
              </Card>
              <Card>
                <div className="settings-list">
                  {[
                    c.settingsProfiles,
                    c.settingsNotifications,
                    c.settingsPrivacy,
                    c.settingsHelp,
                  ].map((label) => (
                    <button
                      type="button"
                      key={label}
                      onClick={() => setSheet(label)}
                    >
                      {label}
                      <span aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <ComingSoon
              heading="h2"
              title={title}
              text={active ? c.comingSoon : c.offlineBody}
              areaKey={active === 'ask' ? 'love-marriage' : 'career'}
              icon={<Icon name={active || 'home'} />}
            />
          )}
        </div>
      )}
      <BottomNav
        floating
        active={active}
        hrefs={hrefs}
        labels={labels}
        label={c.navigation}
      />
      <Sheet
        open={!!sheet}
        onClose={() => setSheet('')}
        title={sheet}
        closeLabel={c.closeSheet}
      >
        <p>{c.comingSoon}</p>
      </Sheet>
    </main>
  );
}
