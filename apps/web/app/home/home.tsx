'use client';
import { Skeleton } from '@bhava360/ui';

import { deviceKey, deviceSession, saveConsumer } from '../../lib/consumer-device';

import { LoadState, CouldNotLoad } from '../global-states';
import { useNotifications } from '../notifications/sheet';
import { useDailyView } from '../../lib/use-daily-view';
import { useRouter, useSearchParams } from 'next/navigation';
import { localizedDateTime, timeRangeFormatter } from '../../lib/time-range';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { catalogue, clockFormatter, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  Hero,
  GlyphIcon,
  Card,
  ProfileSwitcher,
} from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { fill } from './chrome';
import { DayView } from './day-view';
import { HomePicker } from './picker';
import { homeQuery, readHomeChoice, visitProfile, writeHomeChoice, type Area, type HomeChoice } from './choice';
import { liveDayView } from './day-live';
import { remindHomeDay, shareHomeDay } from './day-actions';
import { Sheet } from '@bhava360/ui';
import { ReminderSet, ShareToday, TimingLocation, type ReminderLead } from './home-sheets';
import { NowTimes } from './now';
import { liveNow } from './now-live';
import { addDays } from '../notifications/items';
import { civilDay, savedConsumer } from '../../lib/consumer-device';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { usePlanningPreference } from '../planning/reminders';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { SessionCheckNotice } from '../signin/session-fallback';
import { onboardingLinks } from '../welcome/navigation';
import { StoryHeader } from './story';
import './home.css';

type State = 'loading' | 'empty' | 'error' | 'ready';
type Profile = { id: string; name: string; detail?: string; relation?: string };
type ProfileRow = {
  id: string;
  display_name: string;
  relation?: string;
  local_date?: string;
  time_precision?: string;
  birth_city?: Partial<Record<Locale, string>>;
};
function displayProfile(row: ProfileRow, locale: Locale): Profile {
  const c = catalogue(locale);
  const relations: Record<string, string> = {
    self: c.peopleSelf, partner: c.peoplePartner, parent: c.peopleParent,
    sibling: c.peopleSibling, child: c.peopleChild, friend: c.peopleFriend,
  };
  const date = row.local_date && localizedDateTime(locale, { dateStyle: 'medium', timeZone: 'UTC' })(new Date(row.local_date + 'T12:00:00Z'));
  return {
    id: row.id, name: row.display_name,
    relation: row.relation ? relations[row.relation] ?? c.peopleOther : undefined,
    detail: [date, row.birth_city?.[locale], row.time_precision === 'unknown' ? c.homeFigNoTime : undefined]
      .filter(Boolean).join(' · '),
  };
}
interface View {
  state: State;
  data: HomeDTO | null;
  profiles: Profile[];
  active: string | null;
  choice?: HomeChoice | null;
  area?: Area;
  cached?: PanchangDTO;
  recent?: string[];
  savedAt?: string;
  auth?: 'signed-in' | 'signed-out';
  offline?: boolean;
}
const homeLoadTimeout = 20_000;
const initial: View = {
  state: 'loading',
  data: null,
  profiles: [],
  active: null,
};
type Props = { locale: Locale };
export function Home(props: Props) {
  const router = useRouter();
  const nowOpen = useSearchParams().get('view') === 'now';
  const openedNowFromHome = useRef(false);
  const [revision, refresh] = useState(0);
  const [changing, setChanging] = useState(false);
  const retry = useCallback(() => refresh(value => value + 1), []);
  const [view, setView] = useDailyView<View>(initial, null, props.locale);
  const activeArea = useRef<{ profile: string; area?: Area } | undefined>(undefined);
  const memoryChoice = useRef(new Map<string, HomeChoice>());
  const current = useRef(0),
    pending = useRef(false);
  useEffect(() => {
    if (pending.current) return;
    const id = ++current.current,
      abort = new AbortController();
    const deadline = new AbortController();
    const signal = AbortSignal.any([abort.signal, deadline.signal]);
    const timer = window.setTimeout(() => deadline.abort(), homeLoadTimeout);
    let offline = false;
    async function get(path: string, requestSignal = signal) {
      const res = await consumerFetch(path, {
        cache: 'no-store',
        signal: requestSignal,
        refreshDevice: path.startsWith('home?') && revision > 0,
      }, props.locale);
      if (!res.ok) throw res.status;
      if (res.headers.has('x-bhava-offline')) offline = true;
      return res.json();
    }
    function loadPanchang(profileId: string, day?: string) {
      const panchangSignal = AbortSignal.any([abort.signal, AbortSignal.timeout(homeLoadTimeout)]);
      void get(day ? 'panchang?date=' + encodeURIComponent(day) : 'panchang', panchangSignal).then((cached: PanchangDTO) => {
        if (id === current.current && cached.profileId === profileId) setView(view => ({ ...view, cached }));
      }).catch(() => {});
    }
    function restoreSaved() {
      if (navigator.onLine || !deviceSession()?.active_profile_id) return false;
      const cached = savedConsumer<View>('view:home-day', props.locale, true);
      if (!cached?.data?.feed || cached.active !== deviceSession()?.active_profile_id) return false;
      setView({ ...cached, offline: true });
      return true;
    }
    async function load() {
      if (restoreSaved()) return;
      setView(v => v.state === 'ready' ? v : { ...v, state: 'loading', data: null });
      let profileId: string | null = null;
      try {
        const [session, rows]: [
          { active_profile_id: string | null },
          ProfileRow[],
        ] = await Promise.all([get('session'), get('profiles')]);
        const active = session.active_profile_id;
        profileId = active;
        const choice = active ? memoryChoice.current.get(active) ?? readHomeChoice(localStorage, active) : null;
        const picked = activeArea.current?.profile === active ? activeArea.current?.area : undefined;
        const area = picked && choice?.areas.includes(picked) ? picked : choice?.areas[0];
        const cached = savedConsumer<PanchangDTO>('panchang', props.locale);
        const base = {
          auth: 'signed-in' as const,
          profiles: rows.map(row => displayProfile(row, props.locale)),
          active, choice, area, cached: cached?.profileId === active ? cached : undefined,
          recent: active ? visitProfile(localStorage, active) : [],
        };
        if (id !== current.current) return;
        setView(v => v.state === 'ready' && v.active === active && v.area === area
          ? { ...v, ...base }
          : { ...base, data: null, state: active && (choice !== null || nowOpen) ? 'loading' : 'empty' });
        if (active) void get('profiles?places=1').then((details: ProfileRow[]) => {
          if (id === current.current && Array.isArray(details) && details.some(profile => profile.id === active)) {
            base.profiles = details.map(row => displayProfile(row, props.locale));
            setView(view => view.active === active ? { ...view, profiles: base.profiles } : view);
          }
        }).catch(() => {});
        if (!base.active || choice === null && !nowOpen) {
          setChanging(false);
          return;
        }
        const data: HomeDTO = await get(homeQuery(choice ?? { areas: [], topics: [] }, area));
        if (id === current.current) {
          if (data.profileId !== base.active) {
            throw 503;
          }
          setChanging(false);
          const next: View = { ...base, data, offline, state: data.feed ? 'ready' : 'empty' };
          const key = deviceKey('view:home-day', props.locale);
          if (!offline && data.feed && key?.profile === data.profileId) {
            next.savedAt = new Date().toISOString();
            saveConsumer(key, next);
          }
          setView(next);
          if (!base.cached || base.cached.localDate !== data.localDate || nowOpen) {
            loadPanchang(base.active, data.localDate);
          }
        }
      } catch (e) {
        if (id === current.current) {
          setChanging(false);
          if (e !== 401 && e !== 409 && restoreSaved()) return;
          setView((v) =>
            e === 401
              ? { ...initial, state: 'empty', auth: 'signed-out' }
              : { ...v, data: e === 409 ? null : v.data, state: e === 409 ? 'empty' : 'error' },
          );
          if (profileId && e !== 401 && e !== 409) loadPanchang(profileId);
        }
      }
    }
    void load().finally(() => window.clearTimeout(timer));
    const reconnect = () => refresh(value => value + 1);
    window.addEventListener('offline', reconnect);
    window.addEventListener('online', reconnect);
    return () => {
      window.removeEventListener('offline', reconnect);
      window.removeEventListener('online', reconnect);
      ++current.current;
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [revision, props.locale, nowOpen]);
  async function select(id: string, memberDay = false) {
    if (view.offline || pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setChanging(true);
    setView((v) => ({ ...v, active: null, data: null, cached: undefined, state: 'loading' }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        { method: 'POST', cache: 'no-store' },
      );
      if (!response.ok) throw response.status;
      if (memberDay) window.location.assign('/?member=1&lang=' + props.locale);
      else refresh((v) => v + 1);
    } catch (e) {
      setChanging(false);
      setView((v) =>
        e === 401
          ? { ...initial, state: 'empty', auth: 'signed-out' }
          : { ...v, state: 'error' },
      );
    } finally {
      pending.current = false;
    }
  }
  return (
    <HomeView
      {...props}
      view={changing ? { ...view, state: 'loading', active: null, data: null, cached: undefined } : view}
      select={select}
      choose={choice => {
        if (!view.active) return;
        memoryChoice.current.set(view.active, choice);
        writeHomeChoice(localStorage, view.active, choice);
        activeArea.current = { profile: view.active, area: choice.areas[0] };
        setView(v => ({ ...v, choice, area: choice.areas[0], state: 'loading', data: null }));
        retry();
      }}
      selectArea={area => {
        if (!view.active || view.area === area) return;
        activeArea.current = { profile: view.active, area };
        retry();
      }}
      retry={retry}
      nowOpen={nowOpen}
      onNow={() => {
        openedNowFromHome.current = true;
        router.push('/?view=now&lang=' + props.locale);
      }}
      onBack={() => {
        if (openedNowFromHome.current) router.back();
        else router.replace('/?lang=' + props.locale);
        openedNowFromHome.current = false;
      }}
    />
  );
}

export function HomeView({
  locale,
  view,
  select,
  choose,
  selectArea,
  retry, nowOpen, onNow, onBack,
}: Props & {
  view: View;
  select: (id: string, memberDay?: boolean) => void;
  choose?: (choice: HomeChoice) => void;
  selectArea?: (area: Area) => void;
  retry: () => void;
  nowOpen?: boolean;
  onNow?: () => void;
  onBack?: () => void;
}) {
  const c = catalogue(locale);
  const [switching, setSwitching] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pickingAgain, setPickingAgain] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [lead, setLead] = useState<ReminderLead>(20);
  const [, saveHomeReminder] = usePlanningPreference(view.active, 'home-reminder');
  const [selectedCity, setSelectedCity] = usePlanningPreference(view.active, 'timing-city');
  const reminders = useRef(new Map<string, () => void>());
  const [status, setStatus] = useState<string>();
  const [nowUtc, setNowUtc] = useState<string>();
  const notices = useNotifications(locale, view.active, { showInboxLink: true });
  const { data, state } = view;
  const sessionFailed = useSessionStatus() === 'failed';
  const instant = nowUtc && (!data || Date.parse(nowUtc) >= Date.parse(data.instantUtc)) ? nowUtc : data?.instantUtc;
  const model = liveDayView(data, view.cached, locale, view.area, instant);
  const nowTimes = liveNow(data, view.cached, locale, instant);
  const refetched = useRef({ key: '', at: 0 });
  useEffect(() => {
    if (!data?.feed || view.offline) return;
    const tick = () => setNowUtc(new Date().toISOString());
    const visible = () => { if (!document.hidden) tick(); };
    tick();
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [data?.feed, view.offline]);
  useEffect(() => {
    if (!data?.feed?.panchang || !instant || view.offline) return;
    const p = data.feed.panchang;
    const expiry = [p.tithi.until, p.nakshatra.until, p.yoga.until, p.karana?.until, p.set, data.feed.lifeArea?.headlineUntil]
      .filter((utc): utc is string => Boolean(utc))
      .map(Date.parse).filter(value => value > Date.parse(data.instantUtc)).sort((a, b) => a - b)[0];
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: data.timeZone, dateStyle: 'short' }).format(new Date(instant));
    const originalDay = new Intl.DateTimeFormat('en-CA', { timeZone: data.timeZone, dateStyle: 'short' }).format(new Date(data.instantUtc));
    const key = data.profileId + '/' + expiry + '/' + day;
    const at = Date.parse(instant);
    if (day === originalDay && !(at >= expiry) || refetched.current.key === key && at - refetched.current.at < 300000) return;
    refetched.current = { key, at };
    retry();
  }, [data, instant, retry, view.offline]);
  const addHref = onboardingLinks(locale).add;
  const addFirst = state === 'empty' && view.auth === 'signed-in' && !view.profiles.length;
  const name = view.profiles.find(profile => profile.id === view.active)?.name;
  const add = () => window.location.assign(view.auth === 'signed-in' ? addHref : '/signin?lang=' + locale);
  const bar = {
    onAdd: add, onBell: notices.onBell, bellDescription: notices.bellDescription,
    addLabel: c.peopleAdd, bellLabel: c.settingsNotifications,
  };
  const displayDate = data?.localDate ?? view.cached?.localDate;
  const displayInstant = instant ?? view.cached?.instantUtc;
  const displayZone = data?.timeZone ?? view.cached?.timeZone;
  const clock = clockFormatter(locale, { timeZone: displayZone });
  const moment = displayInstant && clock.format(new Date(displayInstant));
  const picking = !!name && !!choose && (view.choice === null || pickingAgain);
  const recent = (view.recent ?? []).filter(id => id !== view.active)
    .flatMap(id => view.profiles.filter(profile => profile.id === id)).slice(0, 2);
  const currentDay = displayInstant && displayZone && civilDay(displayZone, new Date(displayInstant));
  const feed = data?.feed;
  const next = [feed?.times?.best, ...(feed?.times?.good ?? []), feed?.lifeArea?.nextStartDay]
    .find(window => {
      if (!window || !currentDay || !displayZone || !displayInstant) return false;
      const start = new Date(window.startUtc);
      const day = civilDay(displayZone, start);
      return +start - 20 * 60000 > Date.parse(displayInstant) &&
        (day === currentDay || day === addDays(currentDay, 1));
    });
  const shareLine = feed?.lifeArea?.headline && model.day?.verdict;
  const reminderWeekday = locale !== 'en' ? 'long' : 'short';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: reminderWeekday, timeZone: displayZone });
  const shortDate = localizedDateTime(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: displayZone });
  const reminderDate = locale !== 'en' ? localizedDateTime(locale, {
    weekday: reminderWeekday, day: 'numeric', month: 'short', timeZone: displayZone,
  }) : shortDate;
  const nextWindow = next && displayZone ? timeRangeFormatter(locale, displayZone)(next, true) : undefined;
  const reminderKey = view.active && next ? view.active + ':' + next.startUtc : undefined;
  const defaultReminder = next && new Date(Date.parse(next.startUtc) - 20 * 60000);
  const remind = defaultReminder && shareLine ? {
    label: fill(c.homeV14RemindOn, { day: weekday.format(defaultReminder), time: clock.format(defaultReminder) }),
    onClick: () => setReminderOpen(true),
  } : undefined;
  const accountNotice = sessionFailed ? <SessionCheckNotice locale={locale} title={c.homeLiveError} />
    : view.auth === 'signed-out' ? <SignInCard locale={locale} /> : undefined;
  if (nowOpen && onBack) return <NowTimes locale={locale} model={nowTimes}
    loading={state === 'loading' && !accountNotice}
    retry={state !== 'ready' && !accountNotice ? retry : undefined} back={onBack}
    notice={accountNotice} />;
  if (picking && !sessionFailed) return <div className="home-feed v14-home" data-picker>
    <HomePicker locale={locale} initial={view.choice ?? { areas: [], topics: [] }} onSave={choice => {
      setPickingAgain(false);
      choose(choice);
    }} />
  </div>;
  return <div className={`home-feed today-home v14-home${name ? ' home-story home-story-surface home-story-live' : ''}`}>
    {name ? <StoryHeader locale={locale} name={name} recent={recent} area={view.area} areas={view.choice?.areas ?? []}
      unread={notices.bellDescription} moon={model.chips?.[0]} instant={displayInstant} timeZone={displayZone}
      date={displayDate && <>
        {locale === 'hi' ? localizedDateTime(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })(
          new Date(displayDate + 'T12:00:00Z')) : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
          weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
        }).format(new Date(displayDate + 'T12:00:00Z'))}
        {model.city && <> · <button type="button" className="story-city" onClick={() => setLocationOpen(true)} disabled={view.offline}>{model.city}</button></>}
        {moment && ' · ' + moment}
      </>}
      onProfile={() => setSwitching(true)} onSwitch={select} onAdd={add} onBell={notices.onBell}
      onArea={area => selectArea?.(area)} onChange={() => setEditing(true)} /> : <Hero greeting={c.appName} detail={null} art={<span className="today-sun" aria-hidden="true" />}
      bar={<AppBar {...bar} appName={c.appName} />} />}
    {view.offline && <p className="v14-dashed" role="status">{c.offlineTitle}</p>}
    {accountNotice ?? (addFirst ?
      <div className="home-add-first"><Card>
        <span className="home-add-first-icon"><GlyphIcon name="plus" size={24} /></span>
        <h2>{c.homeAddFirstTitle}</h2><p>{c.welcomeAddHint}</p><a href={addHref}>{c.welcomeAdd}</a>
      </Card></div> : state === 'loading' ? <div className="today-content"><Skeleton locale={locale} label={c.homeV13Day} retry={retry} /></div>
        : <DayView story={!!name} key={view.active ?? ''} locale={locale} model={{ ...model, nowTimes }} retry={state === 'error' || state === 'empty' && !!view.area ? retry : undefined}
          onChoose={choose && (() => setPickingAgain(true))} remind={view.offline ? undefined : remind}
          onNow={onNow} onSwitch={view.offline ? undefined : select}
          onMember={view.offline ? undefined : id => select(id, true)} onLocation={view.offline ? undefined : () => setLocationOpen(true)}
          share={shareLine ? () => setShareOpen(true) : undefined} />)}
    {status && <p role="status">{status}</p>}
    <Sheet open={editing} title={c.homeFigChangeTitle} closeLabel={c.closeSheet} onClose={() => setEditing(false)}>
      {editing && choose && <HomePicker editing locale={locale} initial={view.choice ?? { areas: [], topics: [] }}
        onSave={choice => { setEditing(false); choose(choice); }} />}
    </Sheet>
    <TimingLocation key={'timing:' + view.active} locale={locale} city={model.city} open={locationOpen}
      close={() => setLocationOpen(false)}
      savedCity={selectedCity} onSave={setSelectedCity} />
    <ShareToday locale={locale} open={shareOpen && !!shareLine} close={() => setShareOpen(false)}
      heading={data ? c.appName + ' · ' + shortDate(new Date(data.instantUtc)) : undefined}
      line={shareLine} next={nextWindow} onShare={action => {
        const link = new URL('/?lang=' + locale, window.location.origin).href;
        const message = [c.appName, shareLine, nextWindow].filter(Boolean).join(' · ');
        if (action === 'whatsapp') window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
        else void (action === 'copy' ? navigator.clipboard.writeText(link) : shareHomeDay(message))
          .then(() => setShareOpen(false)).catch(() => setStatus(c.homeV14ShareError));
      }} />
    <ReminderSet locale={locale} open={reminderOpen && !!next} close={() => setReminderOpen(false)}
      title={model.actions?.[0]?.title ?? c.homeV14ReminderTitle}
      when={defaultReminder ? reminderDate(defaultReminder) + ' · ' + clock.format(defaultReminder) : undefined}
      window={nextWindow} lead={lead} setLead={setLead} save={() => {
        if (!next || !shareLine || !reminderKey) return;
        reminders.current.get(reminderKey)?.();
        void remindHomeDay(next, c.homeV14ReminderTitle, shareLine, Date.now(), lead, displayZone)
          .then(cancel => {
            if (cancel) reminders.current.set(reminderKey, cancel);
            saveHomeReminder(JSON.stringify({ startUtc: next.startUtc }));
            setReminderOpen(false);
          })
          .catch(() => setStatus(c.homeV14RemindError));
      }} remove={() => {
        if (reminderKey) { reminders.current.get(reminderKey)?.(); reminders.current.delete(reminderKey); }
        saveHomeReminder('');
        setReminderOpen(false);
      }} />
    <footer>{c.footer}{data?.city && <><br />{fill(c.homeTimesPlaceFor, { place: data.city })}</>}</footer>
    <ProfileSwitcher locale={locale} selected={view.active ?? ''} open={switching} onClose={() => setSwitching(false)}
      onSelect={select} profiles={view.profiles} onAdd={view.offline ? undefined : add} addLabel={c.peopleAdd}
      showDetails manageHref={'/more/me/family?lang=' + locale} />
    {notices.sheet}
  </div>;
}
