'use client';
import { LoadState, CouldNotLoad } from '../global-states';
import { useNotifications } from '../notifications/sheet';
import { useDailyView } from '../../lib/use-daily-view';
import { localizedDateTime } from '../../lib/time-range';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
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
import { areaOptions, homeQuery, readHomeChoice, visitProfile, writeHomeChoice, type Area, type HomeChoice } from './choice';
import { liveDayView } from './day-live';
import { homeShareText, remindHomeDay, shareHomeDay } from './day-actions';
import { Sheet } from '@bhava360/ui';
import { deviceKey, deviceSession, saveConsumer, savedConsumer } from '../../lib/consumer-device';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { SignInCard } from '../signin/sign-in-card';
import { onboardingLinks } from '../welcome/navigation';
import './home.css';

type State = 'loading' | 'empty' | 'error' | 'ready';
type Profile = { id: string; name: string };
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
  offline?: boolean;
  auth?: 'signed-in' | 'signed-out';
}
const initial: View = {
  state: 'loading',
  data: null,
  profiles: [],
  active: null,
};
type Props = { locale: Locale };
export function Home(props: Props) {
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
    const signal = abort.signal;
    async function get(path: string) {
      const res = await consumerFetch(path, {
        cache: 'no-store',
        signal,
        refreshDevice: path.startsWith('home?') && revision > 0,
      }, props.locale);
      if (!res.ok) throw res.status;
      return res.json();
    }
    function loadPanchang(profileId: string) {
      void get('panchang').then((cached: PanchangDTO) => {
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
          { id: string; display_name: string }[],
        ] = await Promise.all([get('session'), get('profiles')]);
        const active = session.active_profile_id;
        profileId = active;
        const choice = active ? memoryChoice.current.get(active) ?? readHomeChoice(localStorage, active) : null;
        const picked = activeArea.current?.profile === active ? activeArea.current?.area : undefined;
        const area = picked && choice?.areas.includes(picked) ? picked : choice?.areas[0];
        const cached = savedConsumer<PanchangDTO>('panchang', props.locale);
        const base = {
          auth: 'signed-in' as const,
          profiles: rows.map((r) => ({ id: r.id, name: r.display_name })),
          active, choice, area, cached: cached?.profileId === active ? cached : undefined,
          recent: active ? visitProfile(localStorage, active) : [],
        };
        if (id !== current.current) return;
        setView(v => v.state === 'ready' && v.active === active && v.area === area
          ? { ...v, ...base }
          : { ...base, data: null, state: active ? 'loading' : 'empty' });
        if (!base.active || choice === null) {
          setChanging(false);
          return;
        }
        const data: HomeDTO = await get(homeQuery(choice ?? { areas: [], topics: [] }, area));
        if (id === current.current) {
          if (data.profileId !== base.active) {
            throw 503;
          }
          setChanging(false);
          const next: View = { ...base, data, state: data.feed ? 'ready' : 'empty', savedAt: new Date().toISOString() };
          const key = deviceKey('view:home-day', props.locale);
          if (data.feed && key?.profile === data.profileId) saveConsumer(key, next);
          setView(next);
          if ((!area || !data.feed) && !base.cached) loadPanchang(base.active);
        }
      } catch (e) {
        if (id === current.current) {
          setChanging(false);
          if (restoreSaved()) return;
          setView((v) =>
            e === 401
              ? { ...initial, state: 'empty', auth: 'signed-out' }
              : { ...v, data: e === 409 ? null : v.data, state: e === 409 ? 'empty' : 'error' },
          );
          if (profileId && e !== 401 && e !== 409) loadPanchang(profileId);
        }
      }
    }
    void load();
    const reconnect = () => refresh(value => value + 1);
    window.addEventListener('offline', reconnect);
    window.addEventListener('online', reconnect);
    return () => {
      window.removeEventListener('offline', reconnect);
      window.removeEventListener('online', reconnect);
      ++current.current;
      abort.abort();
    };
  }, [revision, props.locale]);
  async function select(id: string) {
    if (pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setChanging(true);
    setView((v) => ({ ...v, active: null, data: null, state: 'loading' }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        { method: 'POST', cache: 'no-store' },
      );
      if (!response.ok) throw response.status;
      refresh((v) => v + 1);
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
      view={changing ? { ...view, state: 'loading', active: null, data: null } : view}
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
    />
  );
}

export function HomeView({
  locale,
  view,
  select,
  choose,
  selectArea,
  retry,
}: Props & {
  view: View;
  select: (id: string) => void;
  choose?: (choice: HomeChoice) => void;
  selectArea?: (area: Area) => void;
  retry: () => void;
}) {
  const c = catalogue(locale);
  const [switching, setSwitching] = useState(false);
  const [editing, setEditing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareName, setShareName] = useState(false);
  const [status, setStatus] = useState<string>();
  const [nowUtc, setNowUtc] = useState<string>();
  const notices = useNotifications(locale, view.active);
  const { data, state } = view;
  const instant = nowUtc && (!data || Date.parse(nowUtc) >= Date.parse(data.instantUtc)) ? nowUtc : data?.instantUtc;
  const model = liveDayView(data, view.cached, locale, view.area, instant);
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
    const expiry = [p.tithi.until, p.nakshatra.until, p.yoga.until, p.karana?.until, data.feed.lifeArea?.headlineUntil]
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
  const moment = displayInstant && localizedDateTime(locale, { hour: 'numeric', timeZone: displayZone })(new Date(displayInstant));
  const picking = !!name && !!choose && (editing || view.choice === null);
  const recent = (view.recent ?? []).filter(id => id !== view.active)
    .flatMap(id => view.profiles.filter(profile => profile.id === id)).slice(0, 2);
  const next = data?.feed?.lifeArea?.nextStartDay;
  const shareLine = data?.feed?.lifeArea?.headline;
  const remind = next && shareLine ? {
    label: fill(c.homeV14RemindOn, {
      day: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: displayZone }).format(new Date(next.startUtc)),
      time: localizedDateTime(locale, { hour: 'numeric', timeZone: displayZone })(new Date(Date.parse(next.startUtc) - 15 * 60000)),
    }),
    onClick: () => {
      void remindHomeDay(next, c.homeV14ReminderTitle, shareLine)
        .then(() => setStatus(fill(c.homeV14RemindSet, { time: localizedDateTime(locale, {
          hour: 'numeric', timeZone: displayZone,
        })(new Date(Date.parse(next.startUtc) - 15 * 60000)) })))
        .catch(() => setStatus(c.homeV14RemindError));
    },
  } : undefined;
  if (picking) return <div className="home-feed v14-home" data-picker>
    <HomePicker locale={locale} initial={view.choice ?? { areas: [], topics: [] }} onSave={choice => {
      setEditing(false);
      choose(choice);
    }} />
  </div>;
  return <div className="home-feed today-home v14-home">
    {name ? <header className="v14-header">
      <h1 className="sr-only">{c.navHome}</h1>
      <div className="v14-bar" data-testid="AppBar">
        <button type="button" className="v14-profile" onClick={() => setSwitching(true)}>
          <b>{Array.from(name)[0]}</b> {name} <GlyphIcon name="down" size={14} />
        </button>
        {recent.map(profile => <button type="button" className="v14-avatar" key={profile.id}
          aria-label={fill(c.homeV14SwitchTo, { name: profile.name })} disabled={view.offline} onClick={() => select(profile.id)}>{Array.from(profile.name)[0]}</button>)}
        <button type="button" className="v14-add" aria-label={c.peopleAdd} disabled={view.offline} onClick={add}><GlyphIcon name="plus" size={16} /></button>
        <button type="button" className="v14-bell" aria-label={c.settingsNotifications} onClick={notices.onBell}
          aria-description={notices.bellDescription} data-unread={notices.bellDescription ? true : undefined}><GlyphIcon name="bell" size={18} /></button>
      </div>
      {displayDate && <p>{new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
        weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
      }).format(new Date(displayDate + 'T12:00:00Z'))}
        {' · '}{model.city}{moment && ' · ' + moment}{model.chips?.[0] && ' · 🌘 ' + model.chips[0]}</p>}
      {data?.feed?.lifeArea?.festival && <span className="v14-chip v14-festival">{data.feed.lifeArea.festival}</span>}
      <div className="v14-area-chips" role="group" aria-label={c.homeV14ChipsAria}>
        {view.choice?.areas.map(area => <button type="button" className="v14-chip" key={area}
          aria-pressed={view.area === area} disabled={view.offline} onClick={() => selectArea?.(area)}>{c[`homeV14Chip${areaOptions[area].label}`]}</button>)}
        <button type="button" className="v14-chip v14-change" disabled={view.offline} onClick={() => setEditing(true)}>{c.homeV14Change}</button>
      </div>
    </header> : <Hero greeting={c.appName} detail={null} art={<span className="today-sun" aria-hidden="true" />}
      bar={<AppBar {...bar} appName={c.appName} />} />}
    {view.offline && <aside className="state-warning" role="status">
      <strong>{c.stateSavedDay}</strong>
      {view.savedAt && <p>{fill(c.stateSavedAt, { time: localizedDateTime(locale, {
        hour: 'numeric', minute: '2-digit', timeZone: data?.timeZone,
      })(new Date(view.savedAt)) })}</p>}
    </aside>}
    {view.auth === 'signed-out' ? <SignInCard locale={locale} /> : addFirst ?
      <div className="home-add-first"><Card>
        <span className="home-add-first-icon"><GlyphIcon name="plus" size={24} /></span>
        <h2>{c.homeAddFirstTitle}</h2><p>{c.welcomeAddHint}</p><a href={addHref}>{c.welcomeAdd}</a>
      </Card></div> : state === 'loading' ? <LoadState locale={locale} kind="home" />
        : state === 'error' && !data && !view.cached ? <CouldNotLoad locale={locale} retry={retry} />
        : <DayView key={view.active ?? ''} locale={locale} model={model} retry={state === 'error' || model.lowData ? retry : undefined}
          onChoose={!view.offline && choose ? (() => setEditing(true)) : undefined} remind={view.offline ? undefined : remind}
          share={!view.offline && shareLine ? () => { setShareName(false); setShareOpen(true); } : undefined} />}
    {status && <p role="status">{status}</p>}
    <Sheet open={shareOpen} title={c.homeV14Share} closeLabel={c.homeV13Done} onClose={() => setShareOpen(false)}>
      <p>{c.homeV14ShareHint}</p>
      <label><input type="checkbox" checked={shareName} onChange={event => setShareName(event.currentTarget.checked)} /> {c.homeV14ShareName}</label>
      <button type="button" className="today-action" onClick={() => {
        if (!shareLine) return;
        void shareHomeDay(homeShareText(shareLine, shareName ? name : undefined))
          .then(() => setShareOpen(false)).catch(() => setStatus(c.homeV14ShareError));
      }}>{c.homeV14Share}</button>
    </Sheet>
    <footer>{c.footer}{data?.city && <><br />{fill(c.homeTimesPlaceFor, { place: data.city })}</>}</footer>
    <ProfileSwitcher locale={locale} selected={view.active ?? ''} open={switching} onClose={() => setSwitching(false)}
      onSelect={view.offline ? () => setSwitching(false) : select} profiles={view.profiles} onAdd={view.offline ? undefined : add} addLabel={c.peopleAdd} />
    {notices.sheet}
  </div>;
}
