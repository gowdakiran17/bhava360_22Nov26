'use client';

import { useEffect, useState } from 'react';
import { catalogue, notificationsCatalogue, type Locale } from '@bhava360/i18n';
import { Button, GlyphIcon, Sheet, Skeleton } from '@bhava360/ui';
import { civilDay, consumerScope, consumerStorageKey } from '../../lib/consumer-device';
import { consumerFetch } from '../../lib/consumer-fetch';
import { chartReminderChange, migrateChartReminder, readChartReminder } from '../chart/reminder';
import { meReminderChange, readMeReminders } from '../more/me/data';
import { planningPreferenceChange, readPlanningPreference, usePlanningPreference } from '../planning/reminders';
import { addDays, historyKey, noticeItems, readHistory, recordNotices, type NoticeFeeds, type NoticeHistory } from './items';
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

export function useNotifications(locale: Locale, active: string | null | undefined) {
  const [sessionProfile, setSessionProfile] = useState<string | null>(null);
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
    if (active !== undefined || !consumerScope()) return;
    let request: AbortController | undefined;
    function sync() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void get<{ active_profile_id: string | null }>('session', locale, controller.signal).then(session => {
        if (!controller.signal.aborted) setSessionProfile(session?.active_profile_id ?? null);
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
  }, [active, locale]);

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
    const home = get<NoticeFeeds['home']>('home?period=today', locale, signal).then(value =>
      update({ home: value?.profileId === profile ? value : undefined }));
    const dasha = get<NoticeFeeds['dasha']>('dasha', locale, signal).then(value =>
      update({ dasha: value?.profileId === profile ? value : undefined }));
    const festivalPath = 'festivals?calendarProfile=' + encodeURIComponent(calendar);
    const festivals = (async () => {
      type FestivalFeed = NoticeFeeds['festivals'][number];
      const first = await get<FestivalFeed>(festivalPath, locale, signal);
      if (signal.aborted || first?.profileId !== profile || !first.localDate) return update({ festivals: [] });
      const tomorrow = addDays(first.localDate, 1).slice(0, 7);
      const next = tomorrow === first.month ? undefined
        : await get<FestivalFeed>(festivalPath + '&month=' + tomorrow, locale, signal);
      update({ festivals: next?.profileId === profile ? [first, next] : [first] });
    })();
    void Promise.all([home, dasha, festivals]).then(() => update({}, true));
    return () => controller.abort();
  }, [profile, locale, calendar, dayRevision]);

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
  }, clock) : [];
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
  return {
    bellLabel: c.settingsNotifications,
    bellDescription: unseen.length ? copy.unread : undefined,
    onBell: () => setOpened({ profile, ids: new Set() }),
    sheet: <Sheet open={open} onClose={close} title={c.settingsNotifications} closeLabel={c.closeSheet}>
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
        <p>{copy.empty}</p>
        <a href={'/more/me?lang=' + locale + '#me-reminders'} onClick={close}>{c.meReminders}</a>
      </div>}
      <a href={'/more/me?view=notifications&lang=' + locale} onClick={close}>{c.settingsNotifications} ›</a>
    </Sheet>,
  };
}
