'use client';

import { StateMessage } from '../global-states';
import { localizedDateTime } from '../../lib/time-range';
import { deviceEpoch, deviceKey, saveConsumer, savedConsumer } from '../../lib/consumer-device';
import { useDailyView } from '../../lib/use-daily-view';
import { consumerFetch } from '../../lib/consumer-fetch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import type { AskDTO } from '../../../api/src/consumer/ask';
import type { AskDailyUsage } from '../../../api/src/consumer/ask-route';
import type { AskHistory, AskHistoryThread } from '../../../api/src/consumer/ask-extras';
import type { OtherDate, Range } from '../../../api/src/consumer/ask-timing';
import { addSaved } from '../saved/store';
import { downloadCalendar } from './calendar';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { SignInCard } from '../signin/sign-in-card';
import { askDayQuestion, askTopics } from './prefill';
import { AskScreen } from './ask';
import type { AskTurn } from './thread';

type Profile = { id: string; display_name: string; iana_zone: string };
type State = {
  status: 'loading' | 'empty' | 'error' | 'ready' | 'signed-out';
  profiles: Profile[];
  active: Profile | null;
  today: PanchangDTO | null;
};
type Response = AskDTO & { threadId: string | null; answerId: string | null; remaining: number | null; daily?: AskDailyUsage };
type Turn = { question: string; data: Response; dates?: OtherDate[] | 'loading' | 'error' };
type History = { turns: Turn[]; thread?: string };
type Purpose = 'adult' | 'terms' | 'birthDetails' | 'ai' | 'updates' | 'analytics';
type Consent = { purpose: Purpose; version: string; granted: boolean; recorded_at: string };
const initial: State = { status: 'loading', profiles: [], active: null, today: null };

async function consumer<T>(path: string, signal: AbortSignal, options?: RequestInit): Promise<T> {
  const response = await consumerFetch(path, { ...options, cache: 'no-store', signal });
  if (response.status === 429 && path.startsWith('ask?')) {
    const payload = await response.json().catch(() => null);
    if (payload?.daily) throw new AskRateLimit(payload.daily);
  }
  if (!response.ok) throw response.status;
  return response.json();
}
class AskRateLimit extends Error {
  constructor(readonly daily: AskDailyUsage) { super('Ask rate limit'); }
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
  return localizedDateTime(locale, { hour: 'numeric', minute: '2-digit', timeZone })(new Date(value));
}
function formatDate(locale: Locale, date: string) {
  // The API already resolved the profile's civil date.
  return localizedDateTime(locale, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  })(new Date(date + 'T12:00:00Z'));
}

export function display({ question, data, dates }: Turn, locale: Locale): AskTurn {
  const c = catalogue(locale);
  const { feed, timeZone } = data;
  const time = (utc: string) => formatTime(locale, timeZone, utc);
  const headlineDate = data.timingDate && data.timingDate !== data.localDate
    ? new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
      .format(new Date(data.timingDate + 'T12:00:00Z'))
    : null;
  const range = ({ startUtc, endUtc }: Range) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone })
      .formatRange(new Date(startUtc), new Date(endUtc));
  const start = Date.parse(feed?.sunriseUtc ?? '');
  const end = Date.parse(feed?.sunsetUtc ?? '');
  const segment = (w: Range, quiet = false) => {
    const left = (Math.max(start, Date.parse(w.startUtc)) - start) / (end - start) * 100;
    const right = (Math.min(end, Date.parse(w.endUtc)) - start) / (end - start) * 100;
    return right > left ? [{ left, width: right - left, quiet }] : [];
  };
  const windows = (feed?.windows ?? []).map(w => {
    const hour = Number(new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone })
      .format(new Date(w.startUtc)));
    const icon = hour < 11 ? 'sunrise' : hour < 15 ? 'sun' : 'sunset';
    return { icon, time: range(w), label: w.label } as const;
  });
  const rows = Array.isArray(dates) ? dates : feed?.otherDates;
  return {
    id: data.answerId ?? data.instantUtc,
    message: question,
    time: time(data.instantUtc),
    answer: {
      title: headlineDate
        ? (feed?.purchaseNote ? c.askVehicleTimingFor : c.askTimingFor).replace('{date}', headlineDate)
        : feed?.title ?? c.askForYou,
      intro: feed?.text ?? c.askNoWindow,
      ai: feed?.aiLine ? c.aiBadge : undefined,
      sunrise: feed?.sunriseUtc ? interpolate(c.askRiseTime, 'time', time(feed.sunriseUtc)) : '',
      sunset: feed?.sunsetUtc ? interpolate(c.askSetTime, 'time', time(feed.sunsetUtc)) : '',
      windows: windows.sort((a, b) => ['sunrise', 'sun', 'sunset'].indexOf(a.icon) - ['sunrise', 'sun', 'sunset'].indexOf(b.icon)),
      segments: [...(feed?.windows ?? []).flatMap(w => segment(w)), ...(feed?.quiet ? segment(feed.quiet, true) : [])],
      avoidLabel: c.askQuietTime,
      avoidTime: feed?.quiet ? range(feed.quiet) : '',
      alternativeTitle: data.timingDate ? c.askFollowOtherDates : '',
      alternative: rows?.length === 0 ? c.askNoDates : '',
      dates: rows?.map(row => ({
        label: formatDate(locale, row.date) + ' · ' + row.tone + ' · ' + range(row.window),
        question: (feed?.context ?? question).slice(0, 880) + '\n' + askDayQuestion(locale, row.date),
      })),
      datesPending: dates === 'loading',
      datesFailed: dates === 'error',
      price: feed?.purchaseNote ? c.askPrice : '',
      reasons: [],
      basis: feed?.grounded ? c.askPlainBasis : '',
      windowTitle: feed?.purchaseNote ? c.askGoodTimes : c.askTiming,
      timingEmpty: Boolean(data.timingDate) && windows.length === 0 && feed?.text !== c.askNoWindow ? c.askNoWindow : undefined,
    },
  };
}

export function Ask({ locale, date }: { locale: Locale; date?: string }) {
  const c = catalogue(locale);
  const [view, setView] = useDailyView(initial, 'ask:' + (date ?? ''), locale);
  const [revision, refresh] = useState(0);
  const [conversation, setConversation] = useState<History>({ turns: [] });
  const conversationRef = useRef(conversation);
  const { turns, thread } = conversation;
  const [daily, setDaily] = useState<AskDailyUsage>();
  const [limited, setLimited] = useState<AskDailyUsage>();
  const [remaining, setRemaining] = useState<number>();
  const [usageRevision, refreshUsage] = useState(0);
  const usageVersion = useRef(0);
  const [pending, setPending] = useState<string>();
  const [profileSheet, setProfileSheet] = useState(false);
  const [consent, setConsent] = useState<string>();
  const [consentError, setConsentError] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [error, setError] = useState('');
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const [retryQuestion, setRetryQuestion] = useState<string>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<AskHistory['questions']>();
  const [historyThread, setHistoryThread] = useState<AskHistoryThread['messages']>();
  const [historyError, setHistoryError] = useState(false);
  const [historyPending, setHistoryPending] = useState(false);
  const historyRequest = useRef<AbortController>(null);
  const dateRequests = useRef(new Map<Response, AbortController>());
  const loadRequest = useRef<AbortController>(null);
  const action = useRef<AbortController>(null);
  const switching = useRef(false);
  const choice = useRef<'granted' | 'declined' | undefined>(undefined);
  const path = date ? '?date=' + encodeURIComponent(date) : '';
  const askPath = path ? path + '&lang=' + locale : '?lang=' + locale;

  function stop() {
    if (switching.current) return;
    action.current?.abort();
    action.current = null;
    setPending(undefined);
    setSavingConsent(false);
  }

  function closeHistory() {
    historyRequest.current?.abort();
    setHistoryOpen(false);
    setHistoryThread(undefined);
    setHistory(undefined);
  }

  async function loadHistory(threadId?: string, remove = false) {
    if (!view.active) return;
    historyRequest.current?.abort();
    const controller = new AbortController();
    historyRequest.current = controller;
    setHistoryOpen(true);
    setHistoryError(false);
    setHistoryPending(true);
    const epoch = deviceEpoch();
    try {
      const result = await consumer<AskHistory | AskHistoryThread>(
        'ask/history' + (remove ? '?profile=' + encodeURIComponent(view.active.id)
          : threadId ? '?thread=' + encodeURIComponent(threadId) : ''),
        controller.signal, remove ? { method: 'DELETE' } : undefined,
      );
      if (controller.signal.aborted || epoch !== deviceEpoch() || result.profileId !== view.active.id) return;
      if (remove) {
        stop();
        clearChat();
        saveHistory(conversationRef.current, epoch);
        setHistory([]);
        refreshUsage(v => v + 1);
      } else if ('messages' in result) {
        setHistoryThread(result.messages);
      } else {
        setHistory(result.questions);
      }
    } catch {
      if (!controller.signal.aborted) setHistoryError(true);
    } finally {
      if (!controller.signal.aborted) setHistoryPending(false);
    }
  }

  async function loadDates(turn: Turn) {
    const { data } = turn;
    if (dateRequests.current.has(data) || !data.timingDate || Array.isArray(turn.dates)) return;
    const controller = new AbortController();
    dateRequests.current.set(data, controller);
    const epoch = deviceEpoch();
    function update(dates: Turn['dates']) {
      const current = conversationRef.current;
      if (epoch !== deviceEpoch() || !current.turns.some(t => t.data === data)) return;
      const next = { ...current, turns: current.turns.map(t => t.data === data ? { ...t, dates } : t) };
      replaceHistory(next);
      if (Array.isArray(dates)) saveHistory(next, epoch);
    }
    update('loading');
    try {
      const otherDates: OtherDate[] = [];
      let baseDate: string | undefined;
      let offset: number | null = 1;
      while (offset !== null && !controller.signal.aborted) {
        const result: { profileId: string; baseDate?: string; otherDates: OtherDate[]; nextOffset?: number | null } =
          await consumer('ask/other-dates' + askPath, controller.signal, post({
            question: data.feed?.context ?? turn.question, baseDate, offset,
          }));
        if (result.profileId !== data.profileId) throw new Error();
        otherDates.push(...result.otherDates);
        baseDate = result.baseDate;
        offset = result.nextOffset ?? null;
      }
      if (!controller.signal.aborted) update(otherDates
        .sort((a, b) => Number(Boolean(b.matchesArea)) - Number(Boolean(a.matchesArea)) || a.date.localeCompare(b.date))
        .slice(0, 3));
    } catch {
      if (!controller.signal.aborted) update('error');
    } finally {
      dateRequests.current.delete(data);
    }
  }


  function replaceHistory(history: History) {
    conversationRef.current = history;
    setConversation(history);
  }

  const historyEndpoint = 'ask-history' + path;
  const profileId = view.active?.id;
  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    const version = usageVersion.current;
    void consumer<AskHistory>('ask/history?usage=1', controller.signal).then(usage => {
      if (controller.signal.aborted || version !== usageVersion.current || usage.profileId !== profileId || !usage.daily) return;
      setDaily(usage.daily);
      setRemaining(Math.max(0, usage.daily.limit - usage.daily.used));
    }).catch(() => {});
    return () => controller.abort();
  }, [profileId, usageRevision]);

  const resetAt = daily?.resetAt;
  useEffect(() => {
    if (!resetAt) return;
    const timer = window.setTimeout(() => {
      setLimited(undefined);
      setRemaining(undefined);
      refreshUsage(v => v + 1);
    }, Math.max(0, Date.parse(resetAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [resetAt]);

  useLayoutEffect(() => {
    const saved = profileId ? savedConsumer<History>(historyEndpoint, locale, true) : undefined;
    replaceHistory({
      turns: saved?.turns ?? [],
      thread: saved?.thread,
    });
    return () => {
      // The switch handler already aborts the old Ask action before starting the switch.
      if (!switching.current) action.current?.abort();
      historyRequest.current?.abort();
      for (const controller of dateRequests.current.values()) controller.abort();
    };
  }, [historyEndpoint, locale, profileId]);

  function saveHistory(history: History, epoch: string) {
    const key = deviceKey(historyEndpoint, locale);
    if (!key || key.profile !== profileId || epoch !== deviceEpoch()) return;
    saveConsumer(key, {
      ...history,
      turns: history.turns.map(({ dates, ...turn }) => ({
        ...turn, dates: Array.isArray(dates) ? dates : undefined,
      })),
    });
  }

  function clearChat() {
    for (const controller of dateRequests.current.values()) controller.abort();
    dateRequests.current.clear();
    replaceHistory({ turns: [] });
    setPending(undefined);
    setConsent(undefined);
    setConsentError(false);
    setSavingConsent(false);
    setError('');
    setRetryQuestion(undefined);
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
          const today = await consumer<PanchangDTO>('panchang' + askPath, signal);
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

  async function select(id: string) {
    if (switching.current || id === view.active?.id) return;
    closeHistory();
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
    const epoch = deviceEpoch();
    try {
      const data = await consumer<Response>(
        'ask' + askPath, signal, post({ question, threadId: thread }),
      );
      if (signal.aborted || epoch !== deviceEpoch()) return;
      if (data.profileId !== view.active?.id) {
        clearChat();
        refresh(v => v + 1);
        return;
      }
      const current = conversationRef.current;
      const updated = {
        turns: [...current.turns, { question, data }].slice(-20),
        thread: data.threadId ?? current.thread,
      };
      if (data.daily) setDaily(data.daily);
      if (data.remaining !== null) {
        usageVersion.current++;
        setRemaining(data.remaining);
      }
      replaceHistory(updated);
      saveHistory(updated, epoch);
    } catch (e) {
      if (signal.aborted) return;
      if (e === 401 || e === 409) {
        clearChat();
        if (e === 401) choice.current = undefined;
        setView(v => e === 401 ? { ...initial, status: 'signed-out' } : { ...v, active: null, today: null, status: 'empty' });
      } else if (e === 404) {
        clearChat();
        refresh(v => v + 1);
      } else if (e instanceof AskRateLimit) {
        usageVersion.current++;
        const { daily } = e;
        const remaining = Math.max(0, daily.limit - daily.used);
        setDaily(daily);
        setRemaining(remaining);
        if (remaining === 0) setLimited(daily);
        else setError(c.askBurstLimit);
      } else {
        setAiUnavailable(e === 503);
        setError(e === 429 ? c.askBurstLimit : c.askLiveError);
        setRetryQuestion(e === 429 ? undefined : question);
      }
    } finally {
      if (!signal.aborted) setPending(undefined);
    }
  }

  function retryFailedQuestion(question: string) {
    if (submit(question)) {
      setError('');
      setAiUnavailable(false);
      setRetryQuestion(undefined);
    }
  }

  function submit(text: string) {
    const question = text.trim();
    if (!question || action.current || consent || view.status !== 'ready') return false;
    const controller = new AbortController();
    action.current = controller;
    setPending(question);
    void (async () => {
      try {
        if (!choice.current) {
          const consents = await latestConsents(controller.signal);
          if (controller.signal.aborted) return;
          if (!consents.get('ai')?.granted) {
            setPending(undefined);
            setConsent(question);
            return;
          }
          choice.current = 'granted';
        }
        await answer(question, controller.signal);
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e === 401) setView({ ...initial, status: 'signed-out' });
        else {
          setError(c.askLiveError);
          setRetryQuestion(question);
        }
      } finally {
        if (action.current === controller) {
          action.current = null;
          setPending(undefined);
        }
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
      setPending(question);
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

  const shown = turns.map(turn => {
    const shown = display(turn, locale);
    const { data, question } = turn;
    const windows = data.feed?.windows ?? [];
    const first = windows.find(w => w.tone !== 'Steady');
    const id = data.answerId ?? data.instantUtc;
    if (shown.answer.alternativeTitle && !shown.answer.dates && turn.dates !== 'loading')
      shown.answer.loadDates = () => void loadDates(turn);
    shown.answer.actions = {
      regenerate: () => { submit(question); },
      save: () => addSaved('answer', data.profileId, {
        id, question, title: shown.answer.title, date: data.timingDate ?? data.localDate, windows,
        answer: data.feed?.text ? { text: data.feed.text, ai: Boolean(data.feed.aiLine) } : undefined,
      }),
      calendar: first ? () => downloadCalendar(first, interpolate(c.askCalendarTitle, 'area', first.general ? c.askTiming : data.feed?.title ?? shown.answer.title), id) : undefined,
      vote: data.answerId ? async category => {
        await consumer('feedback', new AbortController().signal, post({ threadId: data.threadId, answerId: data.answerId, category }));
      } : undefined,
    };
    return shown;
  });
  const today = view.today;
  const zone = view.active?.iana_zone ?? today?.timeZone ?? 'UTC';
  const pendingTime = pending ? formatTime(locale, zone, new Date().toISOString()) : undefined;
  const recent = turns.at(-1)?.data;
  const name = view.active?.display_name;
  const add = () => window.location.assign('/more/me/family?lang=' + locale);
  const unavailable = view.status === 'loading' ? <Skeleton locale={locale} label={c.askThread} retry={() => refresh(v => v + 1)} />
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
      lead: today?.feed?.suits ?? c.askTiming,
      ai: today?.feed?.aiLine && today.feed.aiLine === today.feed.suits ? c.aiBadge : undefined,
      topics: askTopics(locale),
      questions: [c.askCar, c.askJob, c.askSavings, c.askPartner].map(label => ({ label, send: label })),
    }}
    date={c.today + ' · ' + (shown[0]?.time ?? pendingTime ?? '')}
    turns={shown}
    pending={pending && pendingTime ? {
      message: pending, time: pendingTime, thinking: c.askThinking, title: c.askThinking,
    } : undefined}
    followUps={[
      ...(recent?.feed?.quiet ? [{ label: c.askFollowQuiet, question: c.askFollowQuiet }] : []),
      ...(recent?.timingDate ? [{ label: c.askFollowOtherDates, action: () => {
        const last = turns.at(-1);
        if (last) void loadDates(last);
        document.querySelector('.ask-answer:last-of-type section')?.scrollIntoView({ block: 'nearest' });
      } }] : []),
      ...(recent?.feed?.purchaseNote ? [{ label: c.askFollowDelivery, question: c.askFollowDelivery }] : []),
    ]}
    profile={name ? interpolate(c.askChartProfile, 'name', name) : c.askNoProfile}
    footer={remaining === undefined ? c.askDailyQuota : remaining === 1 ? c.askDailyRemainingOne
      : interpolate(c.askDailyRemaining, 'count', new Intl.NumberFormat(locale).format(remaining))}
    onSend={submit}
    unavailable={unavailable}
    changeProfile={view.profiles.length || view.status === 'empty' ? () => setProfileSheet(true) : undefined}
    newChat={() => {
      stop();
      clearChat();
      closeHistory();
      saveHistory(conversationRef.current, deviceEpoch());
    }}
    stop={stop}
    menu={view.active ? () => void loadHistory() : undefined}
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
    <Sheet open={historyOpen} title={historyThread ? c.askHistoryReadOnly : c.stateQuestions} closeLabel={c.closeSheet} onClose={closeHistory}>
      {historyPending ? <Skeleton label={c.askHistory} /> : historyError ? <>
        <p role="alert">{c.askLiveError}</p>
        <Button onClick={() => { setHistoryThread(undefined); void loadHistory(); }}>{c.homeLiveRetry}</Button>
      </> : historyThread ? <>
        <Button variant="ghost" onClick={() => setHistoryThread(undefined)}>{c.askHistory}</Button>
        <ol className="ask-history">{historyThread.map(message => <li key={message.id}>
          <p className={message.speaker === 'user' ? 'ask-user-message' : 'ask-answer'}>{message.body}</p>
        </li>)}</ol>
      </> : <>
        {history?.length ? <>
          <ul className="ask-history">{history.map(row => <li key={row.id}>
            <button type="button" className="ask-date-option" onClick={() => void loadHistory(row.threadId)}>
              {row.body} · {formatDate(locale, new Intl.DateTimeFormat('sv-SE', {
                year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone,
              }).format(new Date(row.createdAt)))}
            </button>
          </li>)}</ul>
          <Button variant="ghost" onClick={() => {
            if (window.confirm(c.askHistoryConfirm)) void loadHistory(undefined, true);
          }}>{c.askHistoryDelete}</Button>
        </> : <StateMessage icon="chat" title={c.stateQuestionsTitle} body={daily
          ? interpolate(c.stateQuestionsBody, 'count', new Intl.NumberFormat(locale).format(daily.limit))
          : c.stateQuestionsIntro}>
          <Button onClick={closeHistory}>{c.homeAskQuestion}</Button>
        </StateMessage>}
      </>}
    </Sheet>
    <Sheet open={Boolean(limited)} title={limited
      ? interpolate(c.askDailyLimitTitle, 'count', new Intl.NumberFormat(locale).format(limited.limit)) : ''}
      closeLabel={c.closeSheet} onClose={() => setLimited(undefined)}>
      {limited && <p>{interpolate(c.askDailyLimitReset, 'time', new Intl.DateTimeFormat(locale, {
        month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      }).format(new Date(limited.resetAt)))}</p>}
    </Sheet>
    <Sheet open={Boolean(error)} title={aiUnavailable ? c.navAsk : error} closeLabel={c.closeSheet} onClose={() => { setError(''); setAiUnavailable(false); }}>
      {aiUnavailable ? <StateMessage icon="pause" tone="warn" title={c.stateAskTitle} body={c.stateAskBody}>
        {retryQuestion && <Button onClick={() => retryFailedQuestion(retryQuestion)}>{c.homeLiveRetry}</Button>}
      </StateMessage> : retryQuestion && <Button onClick={() => retryFailedQuestion(retryQuestion)}>{c.homeLiveRetry}</Button>}
    </Sheet>
  </AskScreen>;
}
