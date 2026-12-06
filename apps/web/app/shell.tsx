'use client';
import { useNotifications } from './notifications/sheet';
import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  BottomNav,
  Card,
  Chip,
  Button,
  SegmentedControl,
  Sheet,
  useTheme,
  type NavItem,
} from '@bhava360/ui';
import { Home } from './home/home';
import { useLocaleSwitch } from './locale-switch';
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
  const { changeLocale, pendingLocale, changing } = useLocaleSwitch(locale);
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
  const notices = useNotifications(locale, ['home', 'chart', 'planning'].includes(active ?? '') ? null : undefined);
  const { choice, choose } = useTheme();
  const bar = (
    <AppBar
      appName={appName}
      addLabel={c.addProfile}
      bellLabel={c.settingsNotifications}
      onAdd={() => setSheet(c.addProfile)}
      onBell={notices.onBell}
      bellDescription={notices.bellDescription}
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
                      selected={code === (pendingLocale ?? locale)}
                      onClick={() => changeLocale(code)}
                    >
                      {languages[code]}
                    </Chip>
                  ))}
                </div>
                {changing && <p role="status">{c.changingLanguage}</p>}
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
                      onClick={label === c.settingsNotifications ? notices.onBell : () => setSheet(label)}
                    >
                      {label}
                      <span aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <Card title={title}>
              <p>{c.offlineBody}</p>
              <Button onClick={() => path === '/offline' ? router.replace(hrefs.home) : window.location.reload()}>{c.homeLiveRetry}</Button>
            </Card>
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
      {notices.sheet}
      <Sheet
        open={!!sheet}
        onClose={() => setSheet('')}
        title={sheet}
        closeLabel={c.closeSheet}
      >
        <p>{c.unavailable}</p>
      </Sheet>
    </main>
  );
}
