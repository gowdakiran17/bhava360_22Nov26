'use client';

import { RemindersOff, StateMessage } from '../global-states';
import { useEffect, useState } from 'react';
import { catalogue, notificationsCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, Button, Card, GlyphIcon, Sheet, Skeleton } from '@bhava360/ui';
import { civilDay, consumerScope, consumerStorageKey } from '../../lib/consumer-device';
import { timeRangeFormatter } from '../../lib/time-range';
import { consumerFetch } from '../../lib/consumer-fetch';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { homeQuery, readHomeChoice } from '../home/choice';
import { chartReminderChange, migrateChartReminder, readChartReminder } from '../chart/reminder';
import { meReminderChange, readMeReminders } from '../more/me/data';
import { planningPreferenceChange, readPlanningPreference, usePlanningPreference } from '../planning/reminders';
import { addDays, historyKey, noticeItems, readHistory, recordNotices, type Notice, type NoticeFeeds, type NoticeHistory } from './items';
import './notifications.css';

const deviceEvents = ['storage', 'pageshow', chartReminderChange, meReminderChange, planningPreferenceChange];
const noFeeds: NoticeFeeds = { festivals: [] };
const noHistory: NoticeHistory = {};

async function get<T>(path: string, locale: Locale, signal: AbortSignal): Promise<T | undefined> {
  try {
    const response = await consumerFetch(path, { signal }, locale);
    if (response.ok) return await response.json();
  } catch {
    // Each source can be unavailable independently.
  }
}

export function useNotifications(locale: Locale, active: string | null | undefined, { inbox = false, showInboxLink = false } = {}) {
  const [session, setSession] = useState<{ profile: string | null; valid: boolean }>();
  const sessionProfile = session?.profile ?? null;
  const [opened, setOpened] = useState<{ profile: string | null; ids: ReadonlySet<string> }>();
  const open = Boolean(opened);
  const [deviceRevision, refreshDevice] = useState(0);
  const [clock, setClock] = useState<Date>();
  const [snapshot, setSnapshot] = useState<{ profile: string; locale: Locale; calendar: string; feeds: NoticeFeeds; loaded: boolean }>();
  const [storedHistory, setStoredHistory] = useState<{ profile: string; value: NoticeHistory }>();
  const profile = active === undefined ? sessionProfile : active;
  const [calendar] = usePlanningPreference(profile, 'calendar-profile', 'amanta');
  const [eclipseReminder] = usePlanningPreference(profile, 'reminder:Eclipses');
  const matching = snapshot && snapshot.profile === profile && snapshot.locale === locale && snapshot.calendar === calendar;
  const [eclipses, setEclipses] = useState<NoticeFeeds['eclipses']>();
  const feeds = matching ? snapshot.feeds : noFeeds;
  const zone = feeds.home?.timeZone ?? feeds.dasha?.timeZone ?? feeds.festivals[0]?.timeZone;
  const day = zone && clock ? civilDay(zone, clock) : undefined;

  useEffect(() => {
    if (active !== undefined || !inbox && !consumerScope()) return;
    let request: AbortController | undefined;
    function sync() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void get<{ active_profile_id: string | null }>('session', locale, controller.signal).then(result => {
        if (!controller.signal.aborted) setSession({ profile: result?.active_profile_id ?? null, valid: Boolean(result) });
      });
    }
    function storage(event: StorageEvent) {
      if (event.key === consumerStorageKey || event.key === null) sync();
    }
    sync();
    window.addEventListener('storage', storage);
    window.addEventListener('pageshow', sync);
    return () => {
      request?.abort();
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', sync);
    };
  }, [active, locale, inbox]);

  useEffect(() => {
    if (!profile) return;
    function tick() {
      setClock(new Date());
    }
    function sync() {
      tick();
      refreshDevice(value => value + 1);
    }
    migrateChartReminder(profile);
    sync();
    const timer = window.setInterval(tick, 60_000);
    deviceEvents.forEach(event => window.addEventListener(event, sync));
    return () => {
      window.clearInterval(timer);
      deviceEvents.forEach(event => window.removeEventListener(event, sync));
    };
  }, [profile]);

  // The first responses supply the profile's zone. A change of civil day refreshes the same feeds.
  const [lastDay, setLastDay] = useState<string>();
  const [dayRevision, refreshDay] = useState(0);
  useEffect(() => {
    if (!day) return;
    if (lastDay && lastDay !== day) refreshDay(value => value + 1);
    setLastDay(day);
  }, [day, lastDay]);

  useEffect(() => {
    if (!profile) return;
    const controller = new AbortController();
    const { signal } = controller;
    const update = (changes: Partial<NoticeFeeds>, loaded = false) => {
      if (signal.aborted) return;
      setSnapshot(previous => ({
        profile, locale, calendar, loaded,
        feeds: {
          ...(previous?.profile === profile && previous.locale === locale && previous.calendar === calendar ? previous.feeds : noFeeds),
          ...changes,
        },
      }));
    };
    const choice = inbox ? readHomeChoice(localStorage, profile) : null;
    const area = choice?.areas[0];
    const homePath = choice && area ? homeQuery(choice, area) : 'home?period=today';
    const home = get<NoticeFeeds['home']>(homePath, locale, signal).then(value => {
      const matching = value?.profileId === profile ? value : undefined;
      if (inbox && matching?.feed && (!area || matching.feed.lifeArea?.area !== area)) {
        update({ home: { ...matching, feed: { ...matching.feed, lifeArea: undefined } } });
      } else {
        update({ home: matching });
      }
    });
    const dasha = get<NoticeFeeds['dasha']>('dasha', locale, signal).then(value =>
      update({ dasha: value?.profileId === profile ? value : undefined }));
    const festivalPath = 'festivals?calendarProfile=' + encodeURIComponent(calendar);
    const festivals = (async () => {
      type FestivalFeed = NoticeFeeds['festivals'][number];
      const first = await get<FestivalFeed>(festivalPath, locale, signal);
      if (signal.aborted || first?.profileId !== profile || !first.localDate) return update({ festivals: [] });
      const offsets = inbox ? [-14, 14] : [1];
      const months = new Set(offsets.map(offset => addDays(first.localDate, offset).slice(0, 7)));
      months.delete(first.month);
      const adjacent = await Promise.all([...months].map(month =>
        get<FestivalFeed>(festivalPath + '&month=' + month, locale, signal)));
      update({ festivals: [first, ...adjacent.filter((feed): feed is FestivalFeed => feed?.profileId === profile)] });
    })();
    void Promise.all([home, dasha, festivals]).then(() => update({}, true));
    return () => controller.abort();
  }, [profile, locale, calendar, dayRevision, inbox]);

  useEffect(() => {
    if (!profile || eclipseReminder !== 'on') return;
    const controller = new AbortController();
    void get<NoticeFeeds['eclipses']>('eclipses?lang=' + locale, locale, controller.signal).then(value => {
      if (!controller.signal.aborted) setEclipses(value);
    });
    return () => controller.abort();
  }, [profile, eclipseReminder, locale, dayRevision]);

  useEffect(() => {
    if (!profile) return;
    const value = readHistory(localStorage, profile);
    setStoredHistory({ profile, value });
  }, [profile, deviceRevision]);

  const calendarReady = Boolean(matching && snapshot.loaded);
  const items = profile && clock ? noticeItems(profile, locale, { ...feeds, eclipses }, {
    me: readMeReminders(profile),
    dasha: readChartReminder(profile),
    planning: name => readPlanningPreference(profile, name, ''),
  }, clock, inbox) : [];
  const history = storedHistory?.profile === profile ? storedHistory?.value ?? noHistory : noHistory;
  const unseen = items.filter(({ id }) => !history[id]?.seenAt);
  const visible = items.filter(({ id }) =>
    !history[id]?.cleared && (!history[id]?.seenAt || (opened?.profile === profile && opened.ids.has(id))));

  function record(ids: typeof items, clear: boolean) {
    if (!profile || !ids.length) return;
    try {
      const next = recordNotices({ ...history, ...readHistory(localStorage, profile) }, ids, Date.now(), clear);
      localStorage.setItem(historyKey(profile), JSON.stringify(next));
      setStoredHistory({ profile, value: next });
    } catch {
      setStoredHistory({ profile, value: recordNotices(history, ids, Date.now(), clear) });
    }
  }

  useEffect(() => {
    if (!opened || !unseen.length) return;
    const ids = opened.profile === profile ? opened.ids : [];
    setOpened({ profile, ids: new Set([...ids, ...unseen.map(item => item.id)]) });
    record(unseen, false);
  });

  const close = () => setOpened(undefined);
  const c = catalogue(locale);
  const copy = notificationsCatalogue(locale);
  const home = feeds.home;
  const rahu = home?.feed?.times?.traditional?.rahuKaal;
  const today: Notice[] = [];
  if (inbox && day && home?.localDate === day && home.feed) {
    today.push({ id: 'day-ready', date: day, title: c.homeFigDayReady,
      detail: home.feed.lifeArea?.headline ?? c.homeFigInboxNeutral, href: '/?lang=' + locale });
  }
  if (inbox && day && home?.localDate === day && rahu && clock && Date.parse(rahu.startUtc) > clock.getTime()) {
    today.push({ id: 'rahu-soon', date: day, title: c.homeFigRahuSoon,
      detail: timeRangeFormatter(locale, home.timeZone)(rahu), href: '/?view=now&lang=' + locale });
  }
  return {
    today, day, session, items: items.filter(item => !history[item.id]?.cleared), calendarReady,
    bellLabel: c.settingsNotifications,
    bellDescription: unseen.length ? copy.unread : undefined,
    onBell: () => setOpened({ profile, ids: new Set() }),
    sheet: <Sheet open={open} onClose={close} title={c.devGalleryAlerts} closeLabel={c.closeSheet}>
      {open && typeof Notification !== 'undefined' && Notification.permission === 'denied' && <RemindersOff locale={locale} />}
      {visible.length ? <>
        <ul className="notice-list">
          {visible.map(item => <li key={item.id}>
            <a href={item.href} onClick={close}>
              <span>
                <strong>{item.title}</strong>
                {item.detail && <span>{item.detail}</span>}
                {item.reminder && <span>{copy.savedReminder}</span>}
              </span>
              <GlyphIcon name="chev" size={16} />
            </a>
          </li>)}
        </ul>
        <div><Button variant="secondary" onClick={() => record(items, true)}>{copy.clear}</Button></div>
      </> : profile && !calendarReady ? <Skeleton label={c.settingsNotifications} /> : <div className="notice-empty">
        <h3>{c.stateNoticeTitle}</h3>
        <p>{copy.empty}</p>
        <a href={'/more/me?lang=' + locale + '#me-reminders'} onClick={close}>{c.meReminders}</a>
      </div>}
      <a href={'/more/me?view=notifications&lang=' + locale} onClick={close}>{c.settingsNotifications} ›</a>
      {showInboxLink && <a href={'/notifications?lang=' + locale} onClick={close}>{c.homeFigOpenInbox}</a>}
    </Sheet>,
  };
}

export function NotificationsInbox({ locale }: { locale: Locale }) {
  const sessionStatus = useSessionStatus();
  const { today, day, items, session, calendarReady } = useNotifications(locale, undefined, { inbox: true });
  const c = catalogue(locale);
  const [filter, setFilter] = useState<'all' | 'reminders' | 'festivals'>('all');
  const tabs = [['all', c.namesAll], ['reminders', c.meReminders], ['festivals', c.festivalsTab]] as const;
  const visible = items.filter(item => filter === 'all' ||
    (filter === 'reminders' ? item.reminder : item.id.startsWith('festival:')));
  const nav = { home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore };
  const hrefs = {
    home: '/?lang=' + locale, chart: '/chart?lang=' + locale, planning: '/planning?lang=' + locale,
    ask: '/ask?lang=' + locale, more: '/more?lang=' + locale,
  };
  const list = (rows: Notice[]) => rows.length ? <ul className="notice-list">{rows.map(item =>
    <li key={item.id}><a href={item.href}><span><strong>{item.title}</strong>{item.detail && <span>{item.detail}</span>}</span>
      <GlyphIcon name="chev" size={16} /></a></li>)}</ul> : <p>{notificationsCatalogue(locale).empty}</p>;
  return <main className="phone-shell" lang={locale}>
    <div className="shell-content notice-inbox">
      <header>
        <a href={hrefs.home} aria-label={c.dsBack} onClick={event => {
          if (document.referrer && new URL(document.referrer).origin === window.location.origin) {
            event.preventDefault();
            window.history.back();
          }
        }}>‹</a>
        <h1>{c.devGalleryAlerts}</h1>
      </header>
      {sessionStatus === 'failed' ? null : !session ? <Skeleton label={c.devGalleryAlerts} /> : !session.valid ? <SignInCard locale={locale} /> : <>
        <div className="cluster">{tabs.map(([key, label]) =>
          <Button key={key} variant={filter === key ? 'primary' : 'secondary'} aria-pressed={filter === key}
            onClick={() => setFilter(key)}>{label}</Button>)}</div>
        {session.profile && !calendarReady && !items.length && !today.length && <Skeleton label={c.devGalleryAlerts} />}
        <Card title={c.today}>{list([...(filter === 'all' ? today : []), ...visible.filter(item => item.date === day)])}</Card>
        <Card title={c.homeFigInboxUpcoming}>{list(day ? visible.filter(item => item.date > day) : [])}</Card>
        <Card title={c.homeFigEarlier}>{list(day ? visible.filter(item => item.date < day) : [])}</Card>
        <a href={'/more/me?lang=' + locale + '#me-reminders'}>{c.settingsNotifications} ›</a>
      </>}
    </div>
    <BottomNav label={c.navigation} floating labels={nav} hrefs={hrefs} />
  </main>;
}
