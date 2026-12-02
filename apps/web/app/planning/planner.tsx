'use client';
import { useState, useRef, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  Hero,
  HomeSky,
  Card,
  Chip,
  EmptyState,
  ProfileSwitcher,
  GlyphIcon,
  Sheet,
  ToneTag,
} from '@bhava360/ui';
import { profiles } from '../chart/sample';
import { Locked } from '../chart/detail';
import { activities, datePart } from './sample';
import { Month } from './month';
import { Ask, BestDates, Care, GoodTimes, Reminders } from './sections';
import { Day } from './day';
import './planner.css';
type Overlay = { kind: 'day' | 'profiles' } | { kind: 'soon'; label: string };
export function Planner({
  locale,
  initialProfile = 'Asha',
}: {
  locale: Locale;
  initialProfile?: string;
}) {
  const c = catalogue(locale);
  const [profile, setProfile] = useState(initialProfile),
    [activity, setActivity] =
      useState<(typeof activities)[number]>('plannerVehicle'),
    [overlay, setOverlay] = useState<Overlay | null>(null);
  const calendar = useRef<HTMLDivElement>(null),
    returnY = useRef<number | null>(null);
  const ready = profile === 'Asha',
    purchase = activity === 'plannerVehicle';
  function soon(label: string) {
    setOverlay({ kind: 'soon', label });
  }
  function day(n: number) {
    if (n !== 14) {
      soon(
        datePart(locale, n, { weekday: 'long', day: 'numeric', month: 'long' }),
      );
      return;
    }
    returnY.current = window.scrollY;
    calendar.current?.scrollIntoView({ block: 'start' });
    setOverlay({ kind: 'day' });
  }
  function close() {
    setOverlay(null);
    if (returnY.current !== null) {
      const y = returnY.current;
      returnY.current = null;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
  }
  const empty = <EmptyState title={c.comingSoon} />;
  function section(title: string, body: ReactNode, action?: ReactNode) {
    return (
      <section>
        <header className="plan-heading">
          <h2>{title}</h2>
          {action}
        </header>
        {ready ? body : <Card>{empty}</Card>}
      </section>
    );
  }
  return (
    <div className="home-feed planner">
      <Hero
        greeting={
          <>
            {c.plannerHero} <em>{c.plannerHeroEm}</em>
          </>
        }
        detail={ready ? c.sampleHeroDate : c.comingSoon}
        art={<HomeSky />}
        bar={
          <AppBar
            profile={profile}
            initial={profile[0]}
            onProfile={() => setOverlay({ kind: 'profiles' })}
            onAdd={() => soon(c.addProfile)}
            onBell={() => soon(c.settingsNotifications)}
            addLabel={c.addProfile}
            bellLabel={c.settingsNotifications}
          />
        }
      />
      <div className="plan-content">
        <section>
          <header className="plan-heading">
            <h2>{c.sampleMonthSubtitle}</h2>
          </header>
          <div ref={calendar}>
            <Month
              c={c}
              locale={locale}
              ready={ready}
              purchase={purchase}
              selected={overlay?.kind === 'day'}
              onDay={day}
              onSoon={soon}
            />
          </div>
        </section>
        {section(
          c.plannerPlan,
          <div className="plan-activities">
            {activities.map((a) => (
              <Chip
                key={a}
                selected={activity === a}
                onClick={() => setActivity(a)}
              >
                {c[a]}
              </Chip>
            ))}
          </div>,
        )}
        {section(
          purchase ? c.plannerBestVehicle : c.plannerBestDates,
          purchase ? (
            <BestDates c={c} locale={locale} soon={soon} day={day} />
          ) : (
            <Card>{empty}</Card>
          ),
        )}
        {section(c.homeDaysToTakeCare, <Care c={c} />)}
        {section(
          c.plannerTimes,
          <GoodTimes c={c} />,
          <button className="plan-link" onClick={() => soon(c.homeFullDay)}>
            {c.homeFullDay} <GlyphIcon name="chev" size={13} />
          </button>,
        )}
        {section(c.plannerReminders, <Reminders c={c} soon={soon} />)}
        {ready ? <Ask c={c} soon={soon} /> : section(c.plannerAsk, empty)}
        <Locked c={c} detail={c.plannerTech} />
        <footer>
          {c.footer}
          {ready && <p>{c.plannerFooter}</p>}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        profiles={profiles}
        selected={profile}
        onSelect={(id) => {
          setProfile(id);
          setActivity('plannerVehicle');
        }}
        open={overlay?.kind === 'profiles'}
        onClose={close}
      />
      <div className={overlay?.kind === 'day' ? 'plan-day' : ''}>
        <Sheet
          open={!!overlay && overlay.kind !== 'profiles'}
          onClose={close}
          title={
            overlay?.kind === 'day' ? (
              <>
                {c.plannerDay} <ToneTag tone="Supportive" locale={locale} />
              </>
            ) : overlay?.kind === 'soon' ? (
              overlay.label
            ) : (
              ''
            )
          }
          closeLabel={c.closeSheet}
        >
          {overlay?.kind === 'day' ? <Day c={c} soon={soon} /> : empty}
        </Sheet>
      </div>
    </div>
  );
}
