'use client';
import { useNotifications } from '../notifications/sheet';
import { useSearchParams } from 'next/navigation';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  Hero,
  GlyphIcon,
  HomeSky,
  Tabs,
  Card,
  Sheet,
  AIBadge,
  ProfileSwitcher,
  AskMedallion,
  Skeleton,
  EmptyState,
} from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { periods, titles, fill, type Period } from './chrome';
import { Ask } from './ask';
import {
  LiveReading,
  LiveTimes,
  LiveLife,
  DatedRows,
  LivePanchang,
  civil,
} from './live-sections';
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
type Props = { locale: Locale; planningHref: string; askHref: string };
export function Home(props: Props) {
  const query = useSearchParams();
  const [period, setPeriod] = useState<Period>(query.get('period') === 'week' ? 'Week' : 'Today'),
    [revision, refresh] = useState(0),
    [view, setView] = useDailyView<View>(initial, 'home?period=' + period.toLowerCase(), props.locale);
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
      });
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
        if (!base.active) return;
        const data: HomeDTO = await get('home?period=' + period.toLowerCase());
        if (id === current.current) {
          if (data.profileId !== base.active) {
            throw 503;
          }
          setView({ ...base, data, state: data.feed ? 'ready' : 'empty' });
        }
      } catch (e) {
        if (id === current.current)
          setView((v) =>
            e === 401
              ? { ...initial, state: 'empty', auth: 'signed-out' }
              : { ...v, data: null, state: e === 409 ? 'empty' : 'error' },
          );
      }
    }
    void load();
    return () => {
      ++current.current;
      abort.abort();
    };
  }, [period, revision, props.locale]);
  async function select(id: string) {
    if (pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setView((v) => ({ ...v, active: null, data: null, state: 'loading' }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        { method: 'POST', cache: 'no-store' },
      );
      if (!response.ok) throw response.status;
      refresh((v) => v + 1);
    } catch (e) {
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
      view={view}
      period={period}
      select={select}
      setPeriod={(p) => {
        if (p !== period) {
          setView((v) => ({ ...v, data: null, state: 'loading' }));
          setPeriod(p);
        }
      }}
      retry={() => refresh((v) => v + 1)}
    />
  );
}

export function HomeView({
  locale,
  planningHref,
  askHref,
  view,
  period,
  setPeriod,
  select,
  retry,
}: Props & {
  view: View;
  period: Period;
  setPeriod: (p: Period) => void;
  select: (id: string) => void;
  retry: () => void;
}) {
  const c = catalogue(locale),
    [sheet, setSheet] = useState('');
  const notices = useNotifications(locale, view.active);
  const { data, state } = view,
    live = data?.feed ? { ...data, feed: data.feed } : null;
  const [nowUtc, setNowUtc] = useState<string>();
  const needsClock = Boolean(live) && period === 'Today';
  const refreshedExpiry = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!needsClock) return;
    const tick = () => setNowUtc(new Date().toISOString());
    const visible = () => { if (!document.hidden) tick(); };
    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [needsClock]);
  const expiry = live?.feed.panchang.nextTithi?.until;
  useEffect(() => {
    if (!needsClock || !expiry || !nowUtc || Date.parse(nowUtc) < Date.parse(expiry) ||
      refreshedExpiry.current === expiry) return;
    refreshedExpiry.current = expiry;
    retry();
  }, [needsClock, expiry, nowUtc, retry]);
  const currentUtc = needsClock ? nowUtc : undefined;
  const addFirst =
    state === 'empty' && view.auth === 'signed-in' && !view.profiles.length;
  const addHref = onboardingLinks(locale).add;
  const name = view.profiles.find((p) => p.id === view.active)?.name;
  const date = (d: string) =>
    civil(locale, d, { day: 'numeric', month: 'short', year: 'numeric' });
  const weekDate = (day: string) =>
    locale === 'en'
      ? civil(locale, day, { weekday: 'short' }) +
        ' ' +
        civil(locale, day, { day: 'numeric', month: 'short' })
      : civil(locale, day, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
  const unavailable =
    state === 'loading' ? (
      <Skeleton label={c.homeToday} />
    ) : (
      <EmptyState title={state === 'error' ? c.homeLiveError : c.dsEmpty} />
    );
  function section(
    key: string,
    title: string,
    body: ReactNode,
    inside = false,
    action?: string,
  ) {
    if (addFirst && key !== 'ask') return null;
    const heading = (
      <header className="home-heading">
        {key === 'ask' && (
          <span className="ask-icon">
            <AskMedallion />
          </span>
        )}
        <h2>{title}</h2>
        {action && (
          <button className="section-link" onClick={() => {
            if (key === 'panchang' || key === 'times') setNowUtc(new Date().toISOString());
            setSheet(action);
          }}>
            {action} &gt;
          </button>
        )}
      </header>
    );
    return (
      <section id={'home-' + key} className={'home-section ' + key}>
        {!inside && heading}
        <Card>
          {inside && heading}
          {live || key === 'ask' ? body : unavailable}
          {state === 'error' && key !== 'ask' && (
            <button className="read-more" onClick={retry}>
              {c.homeLiveRetry}
            </button>
          )}
        </Card>
      </section>
    );
  }
  const add = () =>
    window.location.assign(
      view.auth === 'signed-in'
        ? addHref
        : '/signin?lang=' + locale,
    );
  const barProps = {
    onAdd: add,
    onBell: notices.onBell,
    bellDescription: notices.bellDescription,
    addLabel: c.peopleAdd,
    bellLabel: c.settingsNotifications,
  };
  return (
    <div className="home-feed">
      <Hero
        greeting={
          name ? (
            <>
              {c.homeGreeting}, <em>{name}</em>
            </>
          ) : (
            c.appName
          )
        }
        detail={
          data
            ? civil(locale, data.localDate, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }) +
              ' · ' +
              data.city
            : ''
        }
        art={<HomeSky />}
        bar={
          name ? (
            <AppBar
              {...barProps}
              profile={name}
              initial={Array.from(name)[0]}
              onProfile={() => setSheet(c.dsSwitch)}
            />
          ) : (
            <AppBar {...barProps} appName={c.appName} />
          )
        }
      />
      <div className="home-content">
        {view.auth === 'signed-out' && <SignInCard locale={locale} />}
        {addFirst ? (
          <div className="home-add-first">
            <Card>
              <span className="home-add-first-icon">
                <GlyphIcon name="plus" size={24} />
              </span>
              <h2>{c.homeAddFirstTitle}</h2>
              <p>{c.welcomeAddHint}</p>
              <a href={addHref}>{c.welcomeAdd}</a>
            </Card>
          </div>
        ) : (
          <Tabs
            label={c.homePeriodLabel}
            value={period}
            onChange={setPeriod}
            items={periods.map((k) => ({
              key: k,
              label: k === 'Today' ? c.today : c[`homeTab${k}`],
              panel:
                k === period ? (
                  <>
                    {data && (
                      <p className="period-sub">
                        {period === 'Today'
                          ? date(data.localDate)
                          : period === 'Month'
                            ? civil(locale, data.localDate, {
                                month: 'long',
                                year: 'numeric',
                              })
                            : weekDate(data.start) + ' – ' + weekDate(data.end)}
                      </p>
                    )}
                    {section(
                      'period',
                      c[titles[period]],
                      live && (
                        <LiveReading
                          key={live.profileId + period}
                          data={live}
                          locale={locale}
                          period={period}
                          open={setSheet}
                        />
                      ),
                      true,
                    )}
                  </>
                ) : null,
            }))}
          />
        )}
        {section(
          'times',
          c.homeGoodTimes,
          live && <LiveTimes data={live} locale={locale} nowUtc={currentUtc} />,
          false,
          c.homeFullDay,
        )}
        {section(
          'life',
          c.homeLife,
          live && <LiveLife data={live} locale={locale} open={setSheet} />,
          true,
        )}
        {period === 'Today' &&
          section(
            'ahead',
            c.homeAhead,
            live && (
              <>
                <DatedRows rows={live.feed.ahead} locale={locale} />
                <a className="section-link center" href={planningHref}>
                  {c.homeSeePlanner} &gt;
                </a>
              </>
            ),
          )}
        {section(
          'ask',
          c.homeAsk,
          <Ask
            href={askHref}
            locale={locale}
            prompts={[c.homeAskWork, c.homeAskMoney, c.homeAskFamily]}
          />,
          true,
        )}
        {section(
          'panchang',
          c.homePanchang,
          live && <LivePanchang data={live} locale={locale} nowUtc={currentUtc} />,
          false,
          c.homeMore,
        )}
        <footer>
          {c.footer}
          {data?.city && (
            <>
              <br />
              {fill(c.homeTimesPlaceFor, { place: data.city })}
            </>
          )}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        selected={view.active ?? ''}
        open={sheet === c.dsSwitch}
        onClose={() => setSheet('')}
        onSelect={select}
        profiles={view.profiles}
        onAdd={add}
        addLabel={c.peopleAdd}
      />
      {notices.sheet}
      <div className={sheet === c.homeDetailTitle ? 'today-detail' : ''}>
        <Sheet
          open={!!sheet && sheet !== c.dsSwitch}
          title={sheet === c.homeMore ? c.homeTodayPanchang : sheet}
          closeLabel={c.closeSheet}
          onClose={() => setSheet('')}
        >
          {live && sheet === c.homeFullDay ? <LiveTimes data={live} locale={locale} full nowUtc={currentUtc} />
            : live && sheet === c.homeMore ? <>
              <LivePanchang data={live} locale={locale} nowUtc={currentUtc} />
              <a className="section-link" href={'/panchang?lang=' + locale}>{c.panTitle}</a>
            </>
            : live && sheet === c.homeFullTimeline ? <a href={'/chart/dasha?lang=' + locale}>{c.navChart}</a>
            : live && [c.homeDetailTitle, c.homeReadMoreWeek, c.homeReadMoreMonth].includes(sheet) ? (
              <>
                {live.feed.headline && <h3>{live.feed.headline}</h3>}
                {live.feed.reading ? <p>{live.feed.aiLine && <AIBadge label={c.aiBadge} />} {live.feed.reading}</p>
                  : <p>{c.homeLaneReadingEmpty}</p>}
                {live.feed.detail?.map(text => <p key={text}>{text}</p>)}
                {live.feed.areas.filter(area => area.text).map(area => (
                  <p key={area.area}>{area.aiLine && <AIBadge label={c.aiBadge} />} {area.text}</p>
                ))}
                {live.feed.why && <p><b>{c.homeWhy}</b> {live.feed.why}</p>}
              </>
            ) : <p>{c.homeLaneReadingEmpty}</p>}
        </Sheet>
      </div>
    </div>
  );
}
