'use client';
import { useState, useRef, useEffect, type ReactNode } from 'react';
import { useNotifications } from '../notifications/sheet';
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
import { activities, type Activity, type DayData, type PlannerData } from './data';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';
import { Month, Week } from './month';
import { Ask, BestDates, Care, GoodTimes, Reminders } from './sections';
import { Day } from './day';
import { PlanningLaunchers } from './launchers';
import './planner.css';
type Overlay =
  | { kind: 'day'; number: number; date?: string; title: string }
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
  loadCalendar,
  initialDate,
  initialWeek = false,
  showLaunchers = false,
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
  initialDate?: string;
  initialWeek?: boolean;
  showLaunchers?: boolean;
  loadCalendar?: (query: Record<string, string>, signal: AbortSignal) => Promise<PlannerData>;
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
  const requested = initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
    && new Date(initialDate).toJSON()?.slice(0, 10) === initialDate ? initialDate : undefined;
  const [showWeek, setShowWeek] = useState(initialWeek);
  const [weekFocus, setWeekFocus] = useState(requested);
  const [month, setMonth] = useState(() => requested?.slice(0, 7));
  const openedDate = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!requested || requested === openedDate.current || !active || !data) return;
    openedDate.current = requested;
    openDate(requested);
  }, [requested, locale, active, data]);

  function openDate(date: string) {
    const title = new Intl.DateTimeFormat(locale, {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
    }).format(new Date(date));
    setOverlay({ kind: 'day', number: Number(date.slice(-2)), date, title });
  }

  const [monthData, setMonthData] = useState<PlannerData>();
  const [monthError, setMonthError] = useState(false);
  const [monthRetry, retryMonth] = useState(0);
  const [dayDetail, setDayDetail] = useState<{ date: string; value: DayData | null }>();
  const dayCache = useRef(new Map<string, PlannerData>());
  const loader = useRef(loadCalendar);
  loader.current = loadCalendar;
  const visibleMonth = month ?? data?.month;
  const calendarData = visibleMonth === data?.month ? data : monthData?.month === visibleMonth ? monthData ?? null : null;
  const selectedDay = overlay?.kind === 'day' ? overlay.number : null;
  const selectedDate = overlay?.kind === 'day' ? overlay.date : undefined;
  const isToday = Boolean(selectedDate && data?.month &&
    selectedDate === data.month + '-' + String(data.currentDay).padStart(2, '0'));
  const detail = selectedDate && !isToday
    ? dayDetail?.date === selectedDate ? dayDetail.value : undefined
    : selectedDay === null ? null : (isToday ? data : calendarData)?.day(selectedDay, activity);
  const pick = picks.find(item => item.date === selectedDate);
  const selected = detail && selectedDate && pick ? {
    ...detail, calendar: pick.calendar, windows: pick.windows, fits: [activity], generalWindows: false,
  } : detail;

  useEffect(() => {
    if (!visibleMonth || visibleMonth === data?.month || !active || !loader.current) return;
    const controller = new AbortController();
    setMonthError(false);
    void loader.current({ month: visibleMonth }, controller.signal).then(
      value => { if (!controller.signal.aborted) setMonthData(value); },
      () => { if (!controller.signal.aborted) setMonthError(true); },
    );
    return () => controller.abort();
  }, [visibleMonth, data?.month, active, locale, monthRetry]);

  useEffect(() => {
    if (!selectedDate || isToday || !active || !loader.current) return;
    const controller = new AbortController();
    const key = locale + '/' + active + '/' + selectedDate;
    const number = Number(selectedDate.slice(-2));
    const read = (value: PlannerData) => setDayDetail({ date: selectedDate, value: value.day(number, 'plannerVehicle') });
    const cached = dayCache.current.get(key);
    if (cached) {
      read(cached);
      return;
    }
    void loader.current({ day: selectedDate }, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      dayCache.current.set(key, value);
      read(value);
    }, () => {
      if (!controller.signal.aborted) setDayDetail({ date: selectedDate, value: null });
    });
    return () => controller.abort();
  }, [selectedDate, isToday, active, locale]);

  function moveMonth(offset: number) {
    if (!visibleMonth) return;
    const date = new Date(visibleMonth + '-01T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + offset);
    setMonth(date.toISOString().slice(0, 7));
  }
  function soon(label: string) {
    setOverlay({ kind: 'soon', label });
  }
  function day(n: number, source = calendarData) {
    if (!source || !n) return;
    const date = source.month ? source.month + '-' + String(n).padStart(2, '0') : undefined;
    const title = date
      ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
          weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
        }).format(new Date(date + 'T12:00:00Z'))
      : source.datePart(n, { weekday: 'long', day: 'numeric', month: 'long' });
    if (!date && !source.day(n, activity)) {
      soon(title);
      return;
    }
    returnY.current = window.scrollY;
    calendar.current?.scrollIntoView({ block: 'start' });
    setOverlay({ kind: 'day', number: n, date, title });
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
  const sessionFailed = useSessionStatus() === 'failed';
  const upcomingRetry = sessionFailed || auth === 'signed-out' || state === 'loading'
    ? undefined
    : data && activity !== 'plannerHealth'
      ? datesState === 'loading' ? undefined : retryDates
      : retry;
  const unavailable = sessionFailed ? null :
    state === 'loading' ? (
      <Skeleton locale={locale} label={c.plannerHero} retry={retry} />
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
          showLaunchers ? c.navPlanning : <>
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
        {showLaunchers && <PlanningLaunchers
          locale={locale}
          upcoming={picks[0]}
          retry={upcomingRetry}
          datePart={data?.datePart}
          onDay={n => day(n, data)}
        />}
        {sessionFailed && <SessionCheckNotice locale={locale} title={c.homeLiveError} />}
        {!sessionFailed && auth === 'signed-out' && <SignInCard locale={locale} />}
        {auth !== 'signed-out' && <><section>
          <header className="plan-heading">
            <h2>
              {calendarData?.monthTitle ??
                (sample ? c.sampleMonthSubtitle : c.homeYourMonth)}
            </h2>
          </header>
          {data?.month && !sample && <div className="plan-activities" aria-label={c.homePeriodLabel}>
            <Chip selected={showWeek} onClick={() => setShowWeek(true)}>{c.homeTabWeek}</Chip>
            <Chip selected={!showWeek} onClick={() => setShowWeek(false)}>{c.homeTabMonth}</Chip>
          </div>}
          <div id="plan-dates" ref={calendar}>
            {showWeek && data?.month ? <Week c={c} locale={locale} data={calendarData}
              date={weekFocus ?? data.month + '-' + String(data.currentDay).padStart(2, '0')}
              today={data.month + '-' + String(data.currentDay).padStart(2, '0')}
              onDay={openDate}
              onMove={date => { setWeekFocus(date); setMonth(date.slice(0, 7)); }}
            /> : <Month
              c={c}
              locale={locale}
              data={calendarData}
              picks={picks}
              care={data?.care ?? []}
              unavailable={sessionFailed ? null : monthError
                ? <EmptyState title={c.homeLiveError}><button onClick={() => retryMonth(value => value + 1)}>{c.homeLiveRetry}</button></EmptyState>
                : data ? <Skeleton label={c.planningLiveLoading} /> : unavailable}
              selected={selectedDay}
              onDay={day}
              onMove={loadCalendar && visibleMonth ? moveMonth : undefined}
            />}
          </div>
          {!sessionFailed && (!showLaunchers || picks[0]) && state === 'error' && retry && (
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
          data && !sessionFailed && <>
            {picks.length > 0 && (
              <BestDates c={c} picks={picks} datePart={data.datePart} soon={soon} day={n => day(n, data)} />
            )}
            {datesState === 'error' && (!showLaunchers || picks.length > 0) ? (
              <Card>
                <EmptyState title={c.homeLiveError}>
                  <button type="button" className="plan-link" onClick={retryDates}>{c.homeLiveRetry}</button>
                </EmptyState>
              </Card>
            ) : datesState === 'loading' && !picks.length ? (
              <Card><Skeleton locale={locale} label={c.plannerBestDates} retry={retryDates} /></Card>
            ) : !picks.length && <Card>{activity === 'plannerHealth'
              ? <EmptyState title={c.plannerHealthEmpty}><a className="plan-link" href={'/planning/panchang?lang=' + locale}>{c.panTitle}</a></EmptyState>
              : empty}</Card>}
          </>,
        )}
        {activity !== 'plannerHealth' && section(
          c.homeDaysToTakeCare,
          data?.care.length ? (
            <Care rows={data.care} />
          ) : (
            <Card>{datesState === 'loading' ? <Skeleton label={c.planningLiveLoading} /> : empty}</Card>
          ),
        )}
        {section(
          c.plannerTimes,
          data && <GoodTimes c={c} data={data} />,
          <button className="plan-link" onClick={() => data && day(data.currentDay, data)}>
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
            ) : overlay?.kind === 'day' ? overlay.title : ''
          }
          closeLabel={c.closeSheet}
        >
          {selected ? (
            <Day c={c} data={selected} purchase={purchase} soon={soon} locale={locale} />
          ) : selectedDate ? (
            selected === undefined ? <Skeleton label={c.planningLiveLoading} /> : <EmptyState title={c.homeLiveError} />
          ) : empty}
        </Sheet>
      </div>
    </div>
  );
}
