'use client';
import { useNotifications } from '../notifications/sheet';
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
  Skeleton,
  ToneTag,
} from '@bhava360/ui';
import { Locked } from '../chart/detail';
import { activities, type Activity, type PlannerData } from './data';
import { SignInCard } from '../signin/sign-in-card';
import { Month } from './month';
import { Ask, BestDates, Care, GoodTimes, Reminders } from './sections';
import { Day } from './day';
import './planner.css';
type Overlay =
  | { kind: 'day'; number: number }
  | { kind: 'profiles' }
  | { kind: 'soon'; label: string };
export function PlannerView({
  locale,
  profile,
  active,
  profiles,
  data,
  state,
  auth,
  select,
  retry,
  add,
  sample = false,
  activity: liveActivity,
  changeActivity,
  datesState,
  retryDates,
}: {
  locale: Locale;
  profile?: string;
  active: string | null;
  profiles: readonly { id: string; name: string }[];
  data: PlannerData | null;
  state: 'loading' | 'empty' | 'error' | 'ready';
  auth?: 'signed-in' | 'signed-out';
  select: (id: string) => void;
  retry?: () => void;
  add?: () => void;
  sample?: boolean;
  activity?: Activity;
  changeActivity?: (activity: Activity) => void;
  datesState?: 'loading' | 'ready' | 'error';
  retryDates?: () => void;
}) {
  const c = catalogue(locale);
  const notices = useNotifications(locale, sample ? null : active);
  const [sampleActivity, setSampleActivity] = useState<Activity>('plannerVehicle'),
    [overlay, setOverlay] = useState<Overlay | null>(null);
  const calendar = useRef<HTMLDivElement>(null),
    returnY = useRef<number | null>(null);
  const activity = liveActivity ?? sampleActivity;
  const setActivity = changeActivity ?? setSampleActivity;
  const purchase = activity === 'plannerVehicle';
  const picks = data?.picks[activity] ?? [];
  const selectedDay = overlay?.kind === 'day' ? overlay.number : null;
  const selected =
    selectedDay !== null ? data?.day(selectedDay, activity) : null;
  function soon(label: string) {
    setOverlay({ kind: 'soon', label });
  }
  function day(n: number) {
    if (!data) return;
    if (!data.day(n, activity)) {
      soon(
        data.datePart(n, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
      );
      return;
    }
    returnY.current = window.scrollY;
    calendar.current?.scrollIntoView({ block: 'start' });
    setOverlay({ kind: 'day', number: n });
  }
  function close() {
    setOverlay(null);
    if (returnY.current !== null) {
      const y = returnY.current;
      returnY.current = null;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
  }
  const empty = <EmptyState title={c.planNoDates} />;
  const unavailable =
    state === 'loading' ? (
      <Skeleton label={c.plannerHero} />
    ) : (
      <EmptyState
        title={
          state === 'error'
            ? c.homeLiveError
            : sample
              ? c.panNoData
              : c.dsEmpty
        }
      />
    );
  function section(title: string, body: ReactNode, action?: ReactNode) {
    return (
      <section>
        <header className="plan-heading">
          <h2>{title}</h2>
          {action}
        </header>
        {data ? body : <Card>{unavailable}</Card>}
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
        detail={data?.detail ?? (sample ? c.panNoData : '')}
        art={<HomeSky />}
        bar={
          <AppBar
            {...(profile
              ? {
                  profile,
                  initial: Array.from(profile)[0],
                  onProfile: () => setOverlay({ kind: 'profiles' }),
                }
              : { appName: c.appName })}
            onAdd={add ?? (() => soon(c.addProfile))}
            onBell={notices.onBell}
            bellDescription={notices.bellDescription}
            addLabel={c.addProfile}
            bellLabel={c.settingsNotifications}
          />
        }
      />
      <div className="plan-content">
        {auth === 'signed-out' && <SignInCard locale={locale} />}
        {auth !== 'signed-out' && <><section>
          <header className="plan-heading">
            <h2>
              {data?.monthTitle ??
                (sample ? c.sampleMonthSubtitle : c.homeYourMonth)}
            </h2>
          </header>
          <div id="plan-dates" ref={calendar}>
            <Month
              c={c}
              locale={locale}
              data={data}
              picks={picks}
              unavailable={unavailable}
              selected={selectedDay}
              onDay={day}
              onSoon={soon}
            />
          </div>
          {state === 'error' && retry && (
            <button type="button" className="plan-link" onClick={retry}>
              {c.homeLiveRetry}
            </button>
          )}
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
          data && <>
            {picks.length > 0 && (
              <BestDates c={c} picks={picks} datePart={data.datePart} soon={soon} day={day} />
            )}
            {datesState === 'error' ? (
              <Card>
                <EmptyState title={c.homeLiveError}>
                  <button type="button" className="plan-link" onClick={retryDates}>{c.homeLiveRetry}</button>
                </EmptyState>
              </Card>
            ) : datesState === 'loading' && !picks.length ? (
              <Card><Skeleton label={c.plannerBestDates} /></Card>
            ) : !picks.length && <Card>{empty}</Card>}
          </>,
        )}
        {section(
          c.homeDaysToTakeCare,
          data?.care.length ? (
            <Care rows={data.care} />
          ) : (
            <Card>{empty}</Card>
          ),
        )}
        {section(
          c.plannerTimes,
          data && <GoodTimes c={c} data={data} />,
          <button className="plan-link" onClick={() => data && day(data.currentDay)}>
            {c.homeFullDay} <GlyphIcon name="chev" size={13} />
          </button>,
        )}
        {section(
          c.plannerReminders,
          data && (
            <Reminders
              c={c}
              soon={soon}
              reminder={data.reminder}
              sample={sample}
              profileId={active}
              locale={locale}
            />
          ),
        )}
        {data ? (
          <Ask c={c} soon={soon} sample={sample} locale={locale} />
        ) : (
          section(c.plannerAsk, empty)
        )}
        {state !== 'loading' && state !== 'error' && <Locked c={c} detail={sample ? c.plannerTech : ''} />}
        </>}
        <footer>
          {c.footer}
          {data && <p>{data.footer}</p>}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        profiles={profiles}
        selected={active ?? ''}
        onSelect={(id) => {
          select(id);
          setActivity('plannerVehicle');
        }}
        open={overlay?.kind === 'profiles'}
        onClose={close}
        onAdd={add}
        addLabel={c.addProfile}
      />
      {notices.sheet}
      <div className={overlay?.kind === 'day' ? 'plan-day' : ''}>
        <Sheet
          open={!!overlay && overlay.kind !== 'profiles'}
          onClose={close}
          title={
            selected ? (
              <>
                {selected.title}{' '}
                {selected.tone && (
                  <ToneTag tone={selected.tone} locale={locale} />
                )}
              </>
            ) : overlay?.kind === 'soon' ? (
              overlay.label
            ) : (
              ''
            )
          }
          closeLabel={c.closeSheet}
        >
          {selected ? (
            <Day c={c} data={selected} purchase={purchase} soon={soon} locale={locale} />
          ) : (
            empty
          )}
        </Sheet>
      </div>
    </div>
  );
}
