'use client';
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
  Skeleton,
} from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { fill } from './chrome';
import { HeroChips, TodaySections } from './today';
import { liveToday } from './today-live';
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
  const [view, setView] = useDailyView<View>(initial, 'home?period=today', props.locale);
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
    async function load() {
      setView((v) => ({ ...v, state: 'loading', data: null }));
      try {
        const [session, rows]: [
          { active_profile_id: string | null },
          { id: string; display_name: string }[],
        ] = await Promise.all([get('session'), get('profiles')]);
        const base = {
          auth: 'signed-in' as const,
          profiles: rows.map((r) => ({ id: r.id, name: r.display_name })),
          active: session.active_profile_id,
        };
        if (id !== current.current) return;
        setView({
          ...base,
          data: null,
          state: base.active ? 'loading' : 'empty',
        });
        if (!base.active) {
          setChanging(false);
          return;
        }
        const data: HomeDTO = await get('home?period=today');
        if (id === current.current) {
          if (data.profileId !== base.active) {
            throw 503;
          }
          setChanging(false);
          setView({ ...base, data, state: data.feed ? 'ready' : 'empty' });
        }
      } catch (e) {
        if (id === current.current) {
          setChanging(false);
          setView((v) =>
            e === 401
              ? { ...initial, state: 'empty', auth: 'signed-out' }
              : { ...v, data: null, state: e === 409 ? 'empty' : 'error' },
          );
        }
      }
    }
    void load();
    return () => {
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
      retry={retry}
    />
  );
}

export function HomeView({
  locale,
  view,
  select,
  retry,
}: Props & {
  view: View;
  select: (id: string) => void;
  retry: () => void;
}) {
  const c = catalogue(locale);
  const [switching, setSwitching] = useState(false);
  const [nowUtc, setNowUtc] = useState<string>();
  const notices = useNotifications(locale, view.active);
  const { data, state } = view;
  const instant = nowUtc && (!data || Date.parse(nowUtc) >= Date.parse(data.instantUtc)) ? nowUtc : data?.instantUtc;
  const model = data && instant ? liveToday(data, locale, instant) : {};
  const refetched = useRef({ key: '', at: 0 });
  useEffect(() => {
    if (!data?.feed) return;
    const tick = () => setNowUtc(new Date().toISOString());
    const visible = () => { if (!document.hidden) tick(); };
    tick();
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [data?.feed]);
  useEffect(() => {
    if (!data?.feed?.panchang || !instant) return;
    const p = data.feed.panchang;
    const expiry = [p.tithi.until, p.nakshatra.until, p.yoga.until, p.karana?.until]
      .filter((utc): utc is string => Boolean(utc))
      .map(Date.parse).filter(value => value > Date.parse(data.instantUtc)).sort((a, b) => a - b)[0];
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: data.timeZone, dateStyle: 'short' }).format(new Date(instant));
    const originalDay = new Intl.DateTimeFormat('en-CA', { timeZone: data.timeZone, dateStyle: 'short' }).format(new Date(data.instantUtc));
    const key = data.profileId + '/' + expiry + '/' + day;
    const at = Date.parse(instant);
    if (day === originalDay && !(at >= expiry) || refetched.current.key === key && at - refetched.current.at < 300000) return;
    refetched.current = { key, at };
    retry();
  }, [data, instant, retry]);
  const addHref = onboardingLinks(locale).add;
  const addFirst = state === 'empty' && view.auth === 'signed-in' && !view.profiles.length;
  const name = view.profiles.find(profile => profile.id === view.active)?.name;
  const add = () => window.location.assign(view.auth === 'signed-in' ? addHref : '/signin?lang=' + locale);
  const bar = {
    onAdd: add, onBell: notices.onBell, bellDescription: notices.bellDescription,
    addLabel: c.peopleAdd, bellLabel: c.settingsNotifications,
  };
  const detail = data && instant ? <>
    {new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(data.localDate + 'T12:00:00Z'))}
    {' · '}{data.city}{' · '}
    {localizedDateTime(locale, { hour: 'numeric', timeZone: data.timeZone })(new Date(instant))}
    <HeroChips chips={model.chips} />
  </> : null;
  return <div className="home-feed today-home">
    <Hero greeting={name ? <>{c.homeGreeting}, <em>{name}</em></> : c.appName} detail={detail} art={<span className="today-sun" aria-hidden="true" />}
      bar={name ? <AppBar {...bar} profile={name} initial={Array.from(name)[0]} onProfile={() => setSwitching(true)} />
        : <AppBar {...bar} appName={c.appName} />} />
    {view.auth === 'signed-out' ? <SignInCard locale={locale} /> : addFirst ?
      <div className="home-add-first"><Card>
        <span className="home-add-first-icon"><GlyphIcon name="plus" size={24} /></span>
        <h2>{c.homeAddFirstTitle}</h2><p>{c.welcomeAddHint}</p><a href={addHref}>{c.welcomeAdd}</a>
      </Card></div> : state === 'loading' ? <div className="today-content"><Skeleton label={c.homeV13Day} /></div>
        : <TodaySections key={view.active ?? ''} locale={locale} model={model} retry={state === 'error' ? retry : undefined} />}
    <footer>{c.footer}{data?.city && <><br />{fill(c.homeTimesPlaceFor, { place: data.city })}</>}</footer>
    <ProfileSwitcher locale={locale} selected={view.active ?? ''} open={switching} onClose={() => setSwitching(false)}
      onSelect={select} profiles={view.profiles} onAdd={add} addLabel={c.peopleAdd} />
    {notices.sheet}
  </div>;
}
