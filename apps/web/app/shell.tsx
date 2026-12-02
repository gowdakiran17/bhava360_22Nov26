'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  BottomNav,
  Card,
  Chip,
  ComingSoon,
  CrescentMoon,
  Diya,
  Hero,
  Icon,
  Lotus,
  SegmentedControl,
  Sheet,
  SunOrb,
  useTheme,
  type NavItem,
} from '@bhava360/ui';
const routes = {
  home: '/',
  chart: '/chart',
  planning: '/planning',
  ask: '/ask',
  more: '/more',
} as const;
const sections = [
  ['homeToday', 'learning', <SunOrb />],
  ['homeLife', 'family-home', <Lotus />],
  ['homeMonth', 'career', <Icon name="planning" />],
  ['homeWeek', 'health', <Icon name="clock" />],
  ['homeUpcoming', 'money', <CrescentMoon />],
  ['homeAsk', 'love-marriage', <Icon name="ask" />],
  ['homeExtras', 'learning', <Diya />],
] as const;
const languages = {
  en: catalogue('en').english,
  kn: catalogue('kn').kannada,
  hi: catalogue('hi').hindi,
};

export function Shell({
  locale,
  appName,
}: {
  locale: Locale;
  appName: string;
}) {
  const c = catalogue(locale),
    path = usePathname(),
    router = useRouter(),
    query = useSearchParams();
  const active = (Object.keys(routes) as NavItem[]).find(
    (tab) => routes[tab] === path,
  );
  const labels = {
    home: c.navHome,
    chart: c.navChart,
    planning: c.navPlanning,
    ask: c.navAsk,
    more: c.navMore,
  };
  const title = active ? labels[active] : c.offlineTitle;
  const [sheet, setSheet] = useState(''),
    [date, setDate] = useState('');
  const { choice, choose } = useTheme();
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    function update() {
      setDate(formatter.format(new Date()));
    }
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [locale]);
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
        <Hero
          greeting={c.homeGreeting}
          detail={date}
          bar={bar}
          art={
            <>
              <SunOrb />
              <CrescentMoon />
              <Lotus />
            </>
          }
        />
      ) : (
        <header className="tab-header">
          {bar}
          <h1>{title}</h1>
        </header>
      )}
      <div className="shell-content">
        {active === 'home' ? (
          <>
            {sections.map(([key, area, icon]) => (
              <ComingSoon
                key={key}
                title={c[key]}
                heading="h2"
                text={c.comingSoon}
                areaKey={area}
                icon={icon}
              />
            ))}
            <footer>{c.footer}</footer>
          </>
        ) : active === 'more' ? (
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
