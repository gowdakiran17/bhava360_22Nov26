'use client';

import { TimingLocation } from '../../home/home-sheets';
import { usePlanningPreference } from '../reminders';
import '../../home/v14.css';
import { useNotifications } from '../../notifications/sheet';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  EmptyState,
  Skeleton,
  BottomNav,
  GlyphIcon,
  Hero,
  HomeSky,
  ProfileSwitcher,
  Sheet,
} from '@bhava360/ui';
import { panchangHref, PanchangPlusBlock } from './plus/block';
import { PlanningSegment } from './planning-segment';
import type { Display } from './display';
import { SignInCard, useSessionStatus } from '../../signin/sign-in-card';
import { SessionCheckNotice } from '../../signin/session-fallback';
import {
  Ask,
  DayCard,
  Festivals,
  Glance,
  MoonNote,
  Parts,
  Soon,
  Suits,
  WeekStrip,
  Windows,
} from './sections';
import { PickDate } from './pick-date';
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

export type Profile = { id: string; name: string };

export function PanchangView({
  locale, keepLocale = false, display, profiles, active, select,
  state, signedOut, retry, addProfile, sample = false,
}: {
  locale: Locale;
  keepLocale?: boolean;
  display: Display | null;
  profiles: Profile[];
  active: string | null;
  select: (id: string) => void;
  state?: 'loading' | 'empty' | 'error' | 'ready';
  signedOut?: boolean;
  retry?: () => void;
  addProfile?: () => void;
  sample?: boolean;
}) {
  const c = display?.copy ?? catalogue(locale);
  const notices = useNotifications(locale, sample ? null : active);
  const profile = profiles.find(row => row.id === active)?.name;
  const [timingOpen, setTimingOpen] = useState(false);
  const [timingCity, setTimingCity] = usePlanningPreference(sample ? null : active, 'timing-city');
  const [panel, setPanel] = useState<Panel | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const ready = display !== null;
  const sessionFailed = useSessionStatus() === 'failed';
  const unavailable = sessionFailed || signedOut || state === 'loading' || state === 'error' || (!sample && state === 'empty');
  const tithiOpen = panel?.kind === 'tithi';
  const switchProfile = () => setPanel({ kind: 'profiles' });
  const close = () => setPanel(null);
  const open = (title: string) => setPanel({ kind: 'soon', title });
  const href = (path: string) => panchangHref(path, locale, keepLocale);
  const navigate = (date: string) => window.location.assign(href('/planning/panchang?date=' + date));
  const part = panel?.kind === 'soon' ? display?.parts?.[panel.title] : undefined;
  const askHref = href('/ask?question=' + encodeURIComponent(c.panAskLive));
  const fallback = (content: (data: Display) => ReactNode) =>
    display ? content(display) : <Soon>{c.panNoData}</Soon>;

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
            {...(profile ? { profile, initial: Array.from(profile)[0], onProfile: switchProfile } : { appName: c.appName })}
            addLabel={c.addProfile}
            bellLabel={c.panInbox}
            onAdd={addProfile ?? (() => open(c.addProfile))}
            onBell={notices.onBell}
            bellDescription={notices.bellDescription}
          />
        }
        greeting={
          <>
            {c.panHero} <em>{c.panTitle}</em>
          </>
        }
        detail={ready ? c.panHeroDetail : unavailable ? '' : c.panNoData}
        art={<HomeSky />}
      />
      <div className="pan-content">
        {display?.city && <button type="button" className="today-action" onClick={() => setTimingOpen(true)}>📍 {display.city}</button>}
        <TimingLocation key={active} locale={locale} city={display?.city} open={timingOpen}
          close={() => setTimingOpen(false)} savedCity={timingCity} onSave={setTimingCity} />
        <PlanningSegment
          active="panchang"
          plannerHref={href('/planning')}
          panchangHref={href('/planning/panchang')}
          locale={locale}
        />
        {!unavailable && <WeekStrip c={c} ready={ready} display={display} open={open} navigate={sample ? undefined : navigate} />}
        {!sessionFailed && signedOut && <SignInCard locale={locale} />}
        {sessionFailed && <SessionCheckNotice locale={locale} title={c.homeLiveError} />}
        {!sessionFailed && state === 'loading' && <Skeleton label={c.panTitle} />}
        {!sessionFailed && !signedOut && (state === 'empty' || state === 'error') && (
          <EmptyState heading="h2" title={state === 'error' ? c.homeLiveError : active ? c.panNoSchedule : c.dsEmpty} />
        )}
        {!sessionFailed && state === 'error' && <button type="button" className="pan-ask" onClick={retry}>{c.homeLiveRetry}</button>}
        {!unavailable && <>
        <Section title={c.panDay} className="pan-day">
          {fallback(data => <DayCard c={c} display={data} />)}
        </Section>
        <section className="pan-suits">
          {display ? (
            <Suits c={c} display={display} />
          ) : (
            <>
              <h2>{c.panSuits}</h2>
              <p>{c.panNoData}</p>
            </>
          )}
        </section>
        <Section
          title={c.panParts}
          hint={ready ? c.panPartsHint : undefined}
          className="pan-parts"
        >
          {fallback(data =>
            <Parts
              c={c}
              display={data}
              open={open}
              openTithi={() => setPanel({ kind: 'tithi' })}
              tithiOpen={tithiOpen}
            />,
          )}
        </Section>
        <Section title={c.panGlance} className="pan-glance">
          {fallback(data => <Glance c={c} display={data} />)}
        </Section>
        <Section title={c.panGoodTimes} className="pan-windows">
          {fallback(data => <Windows c={c} display={data} />)}
        </Section>
        <Section title={c.panAvoidTimes} className="pan-windows">
          {fallback(data => <Windows c={c} display={data} quiet />)}
        </Section>
        <Section title={c.panMoonNote} className="pan-moon">
          {fallback(() =>
            <MoonNote c={c} open={open} switchProfile={switchProfile} />,
          )}
        </Section>
        <Section
          title={c.panFestivals}
          className="pan-festivals"
          action={
            <a href={href('/planning/festivals' + (!sample && display ? '?month=' + display.date.slice(0, 7) : ''))}>
              {c.panAllDec} <GlyphIcon name="chev" size={14} />
            </a>
          }
        >
          {fallback(data => <Festivals c={c} display={data} />)}
        </Section>
        <Ask c={c} href={askHref} ready={ready && sample} />
        </>}
        {state !== 'loading' && (ready || !sample) && <PanchangPlusBlock locale={locale} keepLocale={keepLocale} profileId={ready ? active ?? undefined : undefined} />}
        <footer>
          {c.footer}
          {ready && <p>{c.panConvention}</p>}
          <button className="pan-method-button" type="button" onClick={() => open(c.figHowCalculate)}>{c.figHowCalculate}</button>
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
        selected={active ?? ''}
        onSelect={select}
        onAdd={addProfile}
        addLabel={c.peopleAdd}
        onClose={close}
      />
      {notices.sheet}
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
          {tithiOpen && display ? (
            <TithiDetails c={c} display={display} />
          ) : panel?.kind === 'soon' && panel.title === c.figHowCalculate ? <>
            <ul>{[c.figHowSidereal, c.figHowSunrise, c.figHowEphemeris, c.figHowTones].map(line => <li key={line}>{line}</li>)}</ul>
            <p>{c.footer}</p>
            <button type="button" onClick={close}>{c.devGalleryClose}</button>
          </> : part ? <>
            <h3>{part.name}</h3>
            <p>{part.times ?? c.panNoTime}</p>
            <p>{part.meaning ?? c.panNoData}</p>
          </> : panel?.kind === 'soon' && panel.title === c.panPickDate && display ? (
            <PickDate key={display.date} c={c} date={display.date} today={display.today ?? display.date} week={display.week}
              submit={sample ? close : navigate} />
          ) : panel?.kind === 'soon' && !unavailable ? <p>{c.panNoData}</p> : null}
        </Sheet>
      </div>
    </main>
  );
}
