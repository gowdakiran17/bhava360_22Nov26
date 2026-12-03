'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  BottomNav,
  GlyphIcon,
  Hero,
  HomeSky,
  ProfileSwitcher,
  Sheet,
} from '@bhava360/ui';
import { PanchangPlusBlock } from './plus/block';
import { PlanningSegment } from './planning-segment';
import { asha, profiles } from './sample';
import {
  Ask,
  DayCard,
  Festivals,
  Glance,
  Locked,
  MoonNote,
  Parts,
  Soon,
  Suits,
  WeekStrip,
  Windows,
} from './sections';
import { TithiDetails } from './tithi-sheet';
import './panchang.css';

type Panel = { kind: 'tithi' | 'profiles' } | { kind: 'soon'; title: string };

function Section({
  title,
  action,
  hint,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="pan-section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {hint && <p className="pan-section-hint">{hint}</p>}
      {children}
    </section>
  );
}

export function Panchang({
  locale,
  keepLocale = false,
  initialProfile = asha.id,
}: {
  locale: Locale;
  keepLocale?: boolean;
  initialProfile?: string;
}) {
  const c = catalogue(locale);
  const [profile, setProfile] = useState(initialProfile);
  const [panel, setPanel] = useState<Panel | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const ready = profile === asha.id;
  const tithiOpen = panel?.kind === 'tithi';
  const switchProfile = () => setPanel({ kind: 'profiles' });
  const close = () => setPanel(null);
  const open = (title: string) => setPanel({ kind: 'soon', title });
  const href = (path: string) => (keepLocale ? path + '?lang=' + locale : path);
  const fallback = (content: ReactNode) =>
    ready ? content : <Soon>{c.comingSoon}</Soon>;

  useEffect(() => {
    const dialog = sheet.current?.querySelector('dialog');
    if (!dialog?.open) return;
    dialog.scrollTop = 0;
    dialog.querySelector('button')?.focus({ preventScroll: true });
  }, [panel]);

  return (
    <main className="phone-shell pan-shell" lang={locale}>
      <Hero
        bar={
          <AppBar
            profile={profile}
            initial={profile[0]}
            onProfile={switchProfile}
            addLabel={c.addProfile}
            bellLabel={c.panInbox}
            onAdd={() => open(c.addProfile)}
            onBell={() => open(c.settingsNotifications)}
          />
        }
        greeting={
          <>
            {c.panHero} <em>{c.panTitle}</em>
          </>
        }
        detail={ready ? c.panHeroDetail : c.comingSoon}
        art={<HomeSky />}
      />
      <div className="pan-content">
        <PlanningSegment
          active="panchang"
          plannerHref={href('/planning')}
          panchangHref={href('/planning/panchang')}
          locale={locale}
        />
        <WeekStrip c={c} ready={ready} open={open} />
        <Section title={c.panDay} className="pan-day">
          {fallback(<DayCard c={c} />)}
        </Section>
        <section className="pan-suits">
          {ready ? (
            <Suits c={c} />
          ) : (
            <>
              <h2>{c.panSuits}</h2>
              <p>{c.comingSoon}</p>
            </>
          )}
        </section>
        <Section
          title={c.panParts}
          hint={ready ? c.panPartsHint : undefined}
          className="pan-parts"
        >
          {fallback(
            <Parts
              c={c}
              open={open}
              openTithi={() => setPanel({ kind: 'tithi' })}
              tithiOpen={tithiOpen}
            />,
          )}
        </Section>
        <Section title={c.panGlance} className="pan-glance">
          {fallback(<Glance c={c} />)}
        </Section>
        <Section title={c.panGoodTimes} className="pan-windows">
          {fallback(<Windows c={c} />)}
        </Section>
        <Section title={c.panAvoidTimes} className="pan-windows">
          {fallback(<Windows c={c} quiet />)}
        </Section>
        <Section title={c.panMoonNote} className="pan-moon">
          {fallback(
            <MoonNote c={c} open={open} switchProfile={switchProfile} />,
          )}
        </Section>
        <Section
          title={c.panFestivals}
          className="pan-festivals"
          action={
            <button type="button" onClick={() => open(c.panAllDec)}>
              {c.panAllDec} <GlyphIcon name="chev" size={14} />
            </button>
          }
        >
          {fallback(<Festivals c={c} />)}
        </Section>
        <Ask c={c} open={open} ready={ready} />
        {ready && <PanchangPlusBlock locale={locale} keepLocale={keepLocale} />}
        <Locked c={c} detail />
        <footer>
          {c.footer}
          {ready && <p>{c.panConvention}</p>}
        </footer>
      </div>
      <BottomNav
        floating
        active="planning"
        label={c.navigation}
        hrefs={{
          home: href('/'),
          chart: href('/chart'),
          planning: href('/planning'),
          ask: href('/ask'),
          more: href('/more'),
        }}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      <ProfileSwitcher
        open={panel?.kind === 'profiles'}
        locale={locale}
        profiles={profiles}
        selected={profile}
        onSelect={setProfile}
        onClose={close}
      />
      <div ref={sheet} className="pan-sheet" data-tithi={tithiOpen}>
        <Sheet
          open={tithiOpen || panel?.kind === 'soon'}
          onClose={close}
          title={
            tithiOpen
              ? c.panTithiTitle
              : panel?.kind === 'soon'
                ? panel.title
                : ''
          }
          closeLabel={c.closeSheet}
        >
          {tithiOpen ? (
            <TithiDetails c={c} open={open} />
          ) : panel?.kind === 'soon' ? (
            <p>{c.comingSoon}</p>
          ) : null}
        </Sheet>
      </div>
    </main>
  );
}
