'use client';

import { deviceKey, saveConsumer, savedConsumer } from '../../lib/consumer-device';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import type { AskDTO } from '../../../api/src/consumer/ask';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { SignInCard } from '../signin/sign-in-card';
import { AskScreen } from './ask';
import type { AskTurn } from './thread';

type Profile = { id: string; display_name: string; iana_zone: string };
type State = {
  status: 'loading' | 'empty' | 'error' | 'ready' | 'signed-out';
  profiles: Profile[];
  active: Profile | null;
  today: PanchangDTO | null;
};
type Turn = { question: string; data: AskDTO };
type History = { turns: Turn[]; thread?: string; remaining?: number };
type Purpose = 'adult' | 'terms' | 'birthDetails' | 'ai' | 'updates' | 'analytics';
type Consent = { purpose: Purpose; version: string; granted: boolean; recorded_at: string };
const initial: State = { status: 'loading', profiles: [], active: null, today: null };

async function consumer<T>(path: string, signal: AbortSignal, options?: RequestInit): Promise<T> {
  const response = await consumerFetch(path, { ...options, cache: 'no-store', signal });
  if (!response.ok) throw response.status;
  return response.json();
}
function post(body: object): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
async function latestConsents(signal: AbortSignal) {
  const rows = await consumer<Consent[]>('consents', signal);
  const latest = new Map<Purpose, Consent>();
  for (const row of rows) {
    const last = latest.get(row.purpose);
    if (!last || row.recorded_at > last.recorded_at ||
      row.recorded_at === last.recorded_at && !row.granted) latest.set(row.purpose, row);
  }
  return latest;
}
const interpolate = (template: string, key: string, value: string) => template.replace('{' + key + '}', () => value);

function formatTime(locale: Locale, timeZone: string, value: string) {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(value));
}
function formatDate(locale: Locale, date: string) {
  // The API already resolved the profile's civil date.
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}

function display({ question, data }: Turn, locale: Locale): AskTurn {
  const c = catalogue(locale);
  const { feed, timeZone } = data;
  const soon = c.comingSoon;
  const time = (utc: string) => formatTime(locale, timeZone, utc);
  const range = ({ startUtc, endUtc }: { startUtc: string; endUtc: string }) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone })
      .formatRange(new Date(startUtc), new Date(endUtc));
  return {
    message: question,
    time: time(data.instantUtc),
    answer: {
      title: data.timingDate ? interpolate(c.askTimingFor, 'date', formatDate(locale, data.timingDate)) : feed?.title ?? c.askForYou,
      intro: feed?.text ?? soon,
      ai: feed?.aiLine && feed.aiLine === feed.text ? c.aiBadge : undefined,
      sunrise: feed?.sunriseUtc ? interpolate(c.askRiseTime, 'time', time(feed.sunriseUtc)) : soon,
      sunset: feed?.sunsetUtc ? interpolate(c.askSetTime, 'time', time(feed.sunsetUtc)) : soon,
      windows: (['sunrise', 'sun', 'sunset'] as const).map((icon, i) => {
        const window = feed?.windows[i];
        return { icon, time: window ? range(window) : soon, label: window?.label ?? '' };
      }),
      avoidLabel: feed?.quiet ? c.askQuietTime : soon,
      avoidTime: feed?.quiet ? range(feed.quiet) : '',
      alternativeTitle: c.askFollowOtherDates,
      alternative: soon,
      price: feed?.purchaseNote ? c.askPrice : soon,
      reasons: [soon],
      basis: feed?.grounded ? c.askBasis : soon,
      windowTitle: feed?.purchaseNote ? c.askGoodTimes : c.askTiming,
    },
  };
}

export function Ask({ locale, date }: { locale: Locale; date?: string }) {
  const c = catalogue(locale);
  const [view, setView] = useDailyView(initial, 'ask:' + (date ?? ''), locale);
  const [revision, refresh] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState<string>();
  const [thread, setThread] = useState<string>();
  const [remaining, setRemaining] = useState<number>();
  const [profileSheet, setProfileSheet] = useState(false);
  const [consent, setConsent] = useState<string>();
  const [consentError, setConsentError] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [error, setError] = useState('');
  const loadRequest = useRef<AbortController>(null);
  const action = useRef<AbortController>(null);
  const switching = useRef(false);
  const choice = useRef<'granted' | 'declined' | undefined>(undefined);
  const path = date ? '?date=' + encodeURIComponent(date) : '';

  const historyEndpoint = 'ask-history' + path;
  const profileId = view.active?.id;
  useLayoutEffect(() => {
    if (!profileId) {
      setTurns([]);
      setThread(undefined);
      setRemaining(undefined);
      return;
    }
    const saved = savedConsumer<History>(historyEndpoint, locale, true);
    setTurns(saved?.turns ?? []);
    setThread(saved?.thread);
    setRemaining(savedConsumer<History>(historyEndpoint, locale)?.remaining);
  }, [historyEndpoint, locale, profileId]);

  function saveHistory(history: History) {
    const key = deviceKey(historyEndpoint, locale);
    if (key && key.profile === profileId) saveConsumer(key, history);
  }

  function clearChat() {
    setTurns([]);
    setThread(undefined);
    setPending(undefined);
    setConsent(undefined);
    setConsentError(false);
    setSavingConsent(false);
    setError('');
  }

  useEffect(() => {
    const controller = new AbortController();
    loadRequest.current = controller;
    const { signal } = controller;
    async function load() {
      setView(v => ({ ...v, status: 'loading', today: null }));
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await consumer<{ active_profile_id: string | null }>('session', signal);
          const profiles = await consumer<Profile[]>('profiles', signal);
          if (signal.aborted) return;
          const active = profiles.find(p => p.id === session.active_profile_id) ?? null;
          if (!active) {
            setView({ status: 'empty', profiles, active, today: null });
            return;
          }
          setView({ status: 'loading', profiles, active, today: null });
          const today = await consumer<PanchangDTO>('panchang' + path, signal);
          if (signal.aborted) return;
          if (today.profileId !== active.id) continue;
          setView({ status: 'ready', profiles, active, today });
          return;
        }
        setView(v => ({ ...v, active: null, status: 'empty' }));
      } catch (e) {
        if (!signal.aborted) setView(v => e === 401
          ? { ...initial, status: 'signed-out' }
          : e === 409 ? { ...v, active: null, status: 'empty' } : { ...v, status: 'error' });
      }
    }
    void load();
    return () => controller.abort();
  }, [revision, locale, path]);

  useEffect(() => () => action.current?.abort(), []);

  async function select(id: string) {
    if (switching.current || id === view.active?.id) return;
    switching.current = true;
    loadRequest.current?.abort();
    action.current?.abort();
    const controller = new AbortController();
    action.current = controller;
    clearChat();
    setView(v => ({ ...v, active: null, today: null, status: 'loading' }));
    try {
      await consumer('profiles/' + encodeURIComponent(id) + '/switch', controller.signal, { method: 'POST' });
      if (!controller.signal.aborted) refresh(v => v + 1);
    } catch (e) {
      if (!controller.signal.aborted) setView(v => e === 401
        ? { ...initial, status: 'signed-out' }
        : { ...v, status: 'error' });
    } finally {
      switching.current = false;
      if (action.current === controller) action.current = null;
    }
  }

  async function answer(question: string, signal: AbortSignal) {
    setPending(question);
    try {
      const data = await consumer<AskDTO & { threadId: string | null; remaining: number | null }>(
        'ask' + path, signal, post({ question, threadId: thread }),
      );
      if (signal.aborted) return;
      if (data.profileId !== view.active?.id) {
        clearChat();
        refresh(v => v + 1);
        return;
      }
      if (data.threadId) setThread(data.threadId);
      if (data.remaining !== null) setRemaining(data.remaining);
      const updated = [...turns, { question, data }].slice(-20);
      setTurns(updated);
      saveHistory({ turns: updated, thread: data.threadId ?? thread, remaining: data.remaining ?? remaining });
    } catch (e) {
      if (signal.aborted) return;
      if (e === 401 || e === 409) {
        clearChat();
        if (e === 401) choice.current = undefined;
        setView(v => e === 401 ? { ...initial, status: 'signed-out' } : { ...v, active: null, today: null, status: 'empty' });
      } else if (e === 404) {
        clearChat();
        refresh(v => v + 1);
      } else {
        setError(e === 429 ? c.askLimit : c.askLiveError);
      }
    } finally {
      if (!signal.aborted) setPending(undefined);
    }
  }

  function submit(text: string) {
    const question = text.trim();
    if (!question || action.current || consent || view.status !== 'ready') return false;
    if (!view.today?.feed) {
      setError(c.comingSoon);
      return false;
    }
    const controller = new AbortController();
    action.current = controller;
    void (async () => {
      try {
        if (!choice.current) {
          const consents = await latestConsents(controller.signal);
          if (controller.signal.aborted) return;
          if (!consents.get('ai')?.granted) {
            setConsent(question);
            return;
          }
          choice.current = 'granted';
        }
        await answer(question, controller.signal);
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e === 401) setView({ ...initial, status: 'signed-out' });
        else setError(c.askLiveError);
      } finally {
        if (action.current === controller) action.current = null;
      }
    })();
    return true;
  }

  async function decide(granted: boolean) {
    if (!consent || action.current) return;
    const controller = new AbortController(), question = consent;
    action.current = controller;
    const { signal } = controller;
    setSavingConsent(true);
    setConsentError(false);
    try {
      if (granted) {
        const latest = await latestConsents(signal);
        if (!latest.get('ai')?.granted) await consumer('consents', signal, post({
          consent_version: latest.get('terms')?.version ?? 'ask-ai-v1',
          ai: true,
        }));
      }
      if (signal.aborted) return;
      choice.current = granted ? 'granted' : 'declined';
      setConsent(undefined);
      await answer(question, signal);
    } catch (e) {
      if (signal.aborted) return;
      if (e === 401) {
        clearChat();
        setView({ ...initial, status: 'signed-out' });
      } else setConsentError(true);
    } finally {
      if (!signal.aborted) setSavingConsent(false);
      if (action.current === controller) action.current = null;
    }
  }

  const shown = turns.map(turn => display(turn, locale));
  const today = view.today;
  const zone = view.active?.iana_zone ?? today?.timeZone ?? 'UTC';
  const pendingTime = pending ? formatTime(locale, zone, new Date().toISOString()) : undefined;
  const recent = turns.at(-1)?.data;
  const name = view.active?.display_name;
  const add = () => window.location.assign('/more/me/family?lang=' + locale);
  const unavailable = view.status === 'loading' ? <Skeleton label={c.askThread} />
    : view.status === 'signed-out' ? <SignInCard locale={locale} />
    : view.status === 'error' ? <EmptyState title={c.askLiveError}><Button onClick={() => refresh(v => v + 1)}>{c.homeLiveRetry}</Button></EmptyState>
    : view.status === 'empty' ? <EmptyState title={c.dsEmpty}><Button onClick={add}>{c.addProfile}</Button></EmptyState>
    : undefined;

  return <AskScreen
    key={view.active?.id ?? 'ask'}
    locale={locale}
    empty={{
      greeting: name ? interpolate(c.askGreetingProfile, 'name', name) : '',
      date: today ? interpolate(c.askTodayForDate, 'date', formatDate(locale, today.localDate).toLocaleUpperCase(locale)) : c.today,
      lead: today?.feed?.suits ?? c.comingSoon,
      ai: today?.feed?.aiLine && today.feed.aiLine === today.feed.suits ? c.aiBadge : undefined,
      topics: [c.askForYou, c.askCareer, c.askMoney, c.askLove, c.askHealth, c.askTiming],
      questions: [c.askCar, c.askJob, c.askSavings, c.askPartner].map(label => ({ label, send: label })),
    }}
    date={c.today + ' · ' + (shown[0]?.time ?? pendingTime ?? '')}
    turns={shown}
    pending={pending && pendingTime ? {
      message: pending, time: pendingTime, thinking: c.askThinking, title: c.askThinking,
    } : undefined}
    followUps={[
      { label: c.askFollowQuiet, question: recent?.feed?.quiet ? c.askFollowQuiet : undefined },
      { label: c.askFollowOtherDates },
      { label: c.askFollowDelivery, question: recent?.feed?.purchaseNote ? c.askFollowDelivery : undefined },
    ]}
    profile={name ? interpolate(c.askChartProfile, 'name', name) : c.comingSoon}
    footer={remaining === undefined ? c.askDailyQuota : remaining === 1 ? c.askDailyRemainingOne
      : interpolate(c.askDailyRemaining, 'count', new Intl.NumberFormat(locale).format(remaining))}
    onSend={submit}
    unavailable={unavailable}
    changeProfile={view.profiles.length || view.status === 'empty' ? () => setProfileSheet(true) : undefined}
    newChat={view.status === 'ready' ? () => { action.current?.abort(); action.current = null; clearChat(); saveHistory({ turns: [], remaining }); } : undefined}
  >
    <ProfileSwitcher locale={locale} open={profileSheet} selected={view.active?.id ?? ''}
      profiles={view.profiles.map(row => ({ id: row.id, name: row.display_name }))}
      onClose={() => setProfileSheet(false)} onSelect={select} onAdd={add} addLabel={c.peopleAdd} />
    <Sheet open={Boolean(consent)} title={c.askConsentTitle} closeLabel={c.closeSheet}
      onClose={() => { if (!savingConsent) setConsent(undefined); }}>
      <p>{c.askConsentBody}</p>
      {consentError && <p role="alert">{c.askConsentError}</p>}
      <Button disabled={savingConsent} onClick={() => void decide(true)}>{c.askConsentYes}</Button>
      <Button variant="ghost" disabled={savingConsent} onClick={() => void decide(false)}>{c.askConsentNo}</Button>
    </Sheet>
    <Sheet open={Boolean(error)} title={error} closeLabel={c.closeSheet} onClose={() => setError('')}>{null}</Sheet>
  </AskScreen>;
}
