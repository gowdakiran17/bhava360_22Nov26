'use client';
import { TokenReference } from './token-reference';
import { Showcase } from './showcase';
import {
  ProfileSwitcher,
  ToastProvider,
  FitLabel,
  AINote,
  TraditionalNote,
  ThemeToggle,
} from '@bhava360/ui';
import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { areas } from '@bhava360/ui/areas';
import {
  ToneTag,
  tones,
  AppBar,
  Hero,
  SunOrb,
  CrescentMoon,
  Lotus,
  Diya,
  Card,
  Chip,
  Button,
  SegmentedControl,
  AIText,
  BottomNav,
  navItems,
  WeekStrip,
  AreaTile,
  InfoRow,
  Note,
  Sheet,
  Skeleton,
  ComingSoon,
  Icon,
  useTheme,
  type NavItem,
} from '@bhava360/ui';

const areaTones = {
  career: 'Supportive',
  'love-marriage': 'Take care',
  money: 'Steady',
  health: 'Take care',
  'family-home': 'Supportive',
  learning: 'Supportive',
} as const;

export function Gallery({
  locale,
  areaLabels,
}: {
  locale: Locale;
  areaLabels: string[];
}) {
  const c = catalogue(locale),
    { choice } = useTheme();
  const [selected, setSelected] = useState(2),
    [chip, setChip] = useState(true),
    [other, setOther] = useState(false);
  const [periods, setPeriods] = useState(['today', 'thisWeek', 'thisMonth']);
  const [sheet, setSheet] = useState(''),
    [nav, setNav] = useState<NavItem>('home');
  const [examples, setExamples] = useState<NavItem[]>([...navItems]);
  const labels = {
    home: c.navHome,
    chart: c.navChart,
    planning: c.navPlanning,
    ask: c.navAsk,
    more: c.navMore,
  };
  const meanings = [c.devGallerySupport, c.devGallerySteady, c.devGalleryCare];
  const periodOptions = (['today', 'thisWeek', 'thisMonth'] as const).map(
    (key) => ({ key, label: c[key] }),
  );
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(2027, 0, 4 + i));
    return {
      label: d.toLocaleDateString(locale, {
        weekday: 'short',
        timeZone: 'UTC',
      }),
      date: 4 + i,
      accessibleDate: d.toLocaleDateString(locale, {
        dateStyle: 'full',
        timeZone: 'UTC',
      }),
      tone: tones[i % 3],
    };
  });
  const [profile, setProfile] = useState('Asha');
  const [profilesOpen, setProfilesOpen] = useState(false);
  const art = (
    <>
      <SunOrb />
      <CrescentMoon />
      <Lotus />
    </>
  );
  const links = {
    home: 'gallery-top',
    chart: 'areas',
    planning: 'week',
    ask: 'controls',
    more: 'appearance',
  };
  return (
    <ToastProvider>
      <main lang={locale} className="gallery" id="gallery-top">
        <Hero
          greeting={c.devGalleryTitle}
          detail={c.devGallerySubtitle}
          art={art}
          bar={
            <AppBar
              profile={profile}
              initial={profile[0]}
              addLabel={c.devGalleryAdd}
              bellLabel={c.devGalleryAlerts}
              onProfile={() => setProfilesOpen(true)}
              onAdd={() => setSheet(c.devGalleryAdd)}
              onBell={() => setSheet(c.devGalleryAlerts)}
            />
          }
        />
        <div className="gallery-body">
          <Card title={c.dsFit}>
            <div className="stack">
              <div className="cluster">
                {(['harmonious', 'neutral', 'different'] as const).map(
                  (kind) => (
                    <FitLabel key={kind} kind={kind} locale={locale} />
                  ),
                )}
              </div>
              <AINote locale={locale}>{c.devGalleryText}</AINote>
              <TraditionalNote locale={locale}>
                {c.devGalleryText}
              </TraditionalNote>
            </div>
          </Card>
          <Card title={c.devGalleryTones}>
            <div className="stack">
              {tones.map((t, i) => (
                <ToneTag
                  key={t}
                  tone={t}
                  locale={locale}
                  size="banner"
                  meaning={meanings[i]}
                />
              ))}
            </div>
            <div className="cluster tone-set">
              {tones.map((t) => (
                <ToneTag key={t} tone={t} locale={locale} />
              ))}
            </div>
          </Card>
          <section id="week">
            <h2 className="section-title">{c.devGalleryWeek}</h2>
            <WeekStrip
              days={dates}
              locale={locale}
              selected={selected}
              onSelect={setSelected}
            />
          </section>
          <section id="areas">
            <h2 className="section-title">{c.devGalleryAreas}</h2>
            <div className="grid-areas">
              {areas.map((key, i) => (
                <AreaTile
                  key={key}
                  areaKey={key}
                  label={areaLabels[i]}
                  tone={<ToneTag tone={areaTones[key]} locale={locale} />}
                  note={key === 'health' ? c.notMedicalAdvice : undefined}
                >
                  {c.devGalleryText}
                </AreaTile>
              ))}
            </div>
          </section>
          <Card title={c.devGalleryTiming}>
            <div className="stack">
              <InfoRow kind="clock" label={c.bestTime} value="09:00–10:00" />
              <InfoRow kind="avoid" label={c.notIdeal} value="15:00–16:00" />
              <Note>{c.devGalleryNote}</Note>
              <span className="cluster">
                <Icon name="check" />
                {c.devGalleryCheck}
                <Icon name="leaf" />
                {c.devGalleryLeaf}
              </span>
            </div>
          </Card>
          <section id="controls">
            <Card title={c.devGalleryControls}>
              <div className="stack">
                <div className="cluster">
                  <Chip>{c.devGalleryOption}</Chip>
                  <Chip selected={chip} onClick={() => setChip(!chip)}>
                    {c.devGallerySelected}
                  </Chip>
                  <Chip selected={other} onClick={() => setOther(!other)}>
                    {c.devGalleryOption}
                  </Chip>
                  <Chip disabled>{c.devGalleryDisabled}</Chip>
                </div>
                {periods.map((v, i) => (
                  <SegmentedControl
                    key={i}
                    label={c.devGalleryChoice}
                    options={periodOptions}
                    value={v}
                    onChange={(key) =>
                      setPeriods(periods.map((old, j) => (i === j ? key : old)))
                    }
                  />
                ))}
                <div className="cluster">
                  <Button onClick={() => setSheet(c.devGallerySheet)}>
                    {c.devGalleryOpen}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setSheet(c.devGalleryTheme)}
                  >
                    {c.devGalleryTheme}
                  </Button>
                </div>
              </div>
            </Card>
          </section>
          <section id="appearance">
            <Card title={c.devGalleryTheme}>
              <ThemeToggle locale={locale} />
            </Card>
          </section>
          <Card title={c.devGalleryState}>
            <div className="stack">
              <AIText label={c.aiBadge}>{c.devGalleryText}</AIText>
              <AIText label={c.aiBadge} />
              <Skeleton label={c.devGalleryLoading} />
              <ComingSoon
                title={areaLabels[5]}
                areaKey="learning"
                text={c.comingSoon}
                icon={<Diya />}
              />
            </div>
          </Card>
          <Showcase
            locale={locale}
            openProfiles={() => setProfilesOpen(true)}
          />
          <Card title={c.devGalleryArt}>
            <div className="art-shelf">
              {art}
              <Diya />
            </div>
          </Card>
          <section data-testid="TokenReference">
            <Card title={c.dsReference}>
              <div className="swatches">
                {[
                  ['var(--page)', c.devGalleryWarm],
                  ['var(--card)', c.devGallerySurface],
                  ['var(--plum)', c.devGalleryAccent],
                  ['var(--gold)', c.devGalleryGold],
                ].map(([token, title]) => (
                  <small key={token}>
                    <i style={{ background: token }} />
                    {title}
                  </small>
                ))}
              </div>
              <TokenReference key={choice} title={c.dsReference} />
            </Card>
          </section>
          <section>
            <h2 className="section-title">{c.devGalleryNav}</h2>
            <div className="stack">
              <BottomNav
                active="home"
                labels={labels}
                label={c.navigation}
                hrefs={{
                  home: '/',
                  chart: '/chart',
                  planning: '/planning',
                  ask: '/ask',
                  more: '/more',
                }}
              />
              {examples.map((active, i) => (
                <BottomNav
                  key={i}
                  label={c.devGalleryNav + ' ' + (i + 1)}
                  labels={labels}
                  active={active}
                  onChange={(key) =>
                    setExamples(
                      examples.map((item, j) => (j === i ? key : item)),
                    )
                  }
                />
              ))}
            </div>
          </section>
        </div>
        <BottomNav
          floating
          labels={labels}
          label={c.devGalleryNav}
          active={nav}
          onChange={(key) => {
            setNav(key);
            document.getElementById(links[key])?.scrollIntoView();
          }}
        />
        <ProfileSwitcher
          open={profilesOpen}
          onClose={() => setProfilesOpen(false)}
          locale={locale}
          selected={profile}
          onSelect={setProfile}
          profiles={['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map((name) => ({
            id: name,
            name,
          }))}
        />
        <Sheet
          open={!!sheet}
          title={sheet}
          closeLabel={c.devGalleryClose}
          onClose={() => setSheet('')}
        >
          {sheet === c.devGalleryTheme ? (
            <ThemeToggle locale={locale} />
          ) : (
            <p>{c.devGalleryText}</p>
          )}
        </Sheet>
      </main>
    </ToastProvider>
  );
}
