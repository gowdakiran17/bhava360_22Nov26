'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Button, EmptyState, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import type { CompatibilityDTO } from '../../../../api/src/consumer/compatibility';
import { deviceProfiles, deviceSession, savedConsumer } from '../../../lib/consumer-device';
import { useOffline } from '../../../lib/use-offline';
import { ConsumerError, consumer } from '../../signin/consumer';
import { SignInCard } from '../../signin/sign-in-card';
import { shareHomeDay } from '../../home/day-actions';
import { BirthForm } from '../me/birth-form';
import { FlowShell } from './flow';
import { MatchBand, MatchPicker, MatchResults } from './match-view';
import { matchDisplay } from './match-display';

type Profile = { id: string; display_name: string; time_precision?: 'known' | 'approximate' | 'unknown' };
type PairIds = readonly [string, string];
type Screen = 'picker' | 'result' | 'gana' | 'nadi';
type View = { profiles: Profile[]; active: string | null };
type Reading = { endpoint: string; active: string; data: CompatibilityDTO };

function pairFor(view: View, selection?: PairIds, partner?: string): PairIds | undefined {
  const { profiles, active } = view;
  if (!active) return;
  const exists = (id: string) => profiles.some(profile => profile.id === id);
  if (selection && selection[0] !== selection[1] && selection.every(exists)) return selection;
  const other = partner && partner !== active && exists(partner) ? partner : profiles.find(profile => profile.id !== active)?.id;
  if (other) return [active, other];
}

export function Compatibility({ locale, pair, partner, initialScreen = 'picker' }: {
  locale: Locale; pair?: PairIds; partner?: string; initialScreen?: Screen;
}) {
  const c = catalogue(locale);
  const offline = useOffline();
  const [screen, showScreen] = useState<Screen>(initialScreen);
  const [view, setView] = useState<View>();
  const [selection, setSelection] = useState<PairIds | undefined>(pair);
  const [reading, setReading] = useState<Reading>();
  const [revision, refresh] = useState(0);
  const [error, setError] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [preview, setPreview] = useState<{ feed?: CompatibilityDTO['feed'] }>();
  const family = '/more/me/family?lang=' + locale;
  const chosen = view && pairFor(view, selection, revision === 0 ? partner : undefined);
  const active = view?.active;
  const endpoint = chosen && 'compatibility?' + new URLSearchParams(!selection && chosen[0] === active
    ? { partner: chosen[1], lang: locale }
    : { a: chosen[0], b: chosen[1], lang: locale });
  const showingResult = screen !== 'picker';

  useEffect(() => {
    const abort = new AbortController();
    const options = { signal: abort.signal };
    async function load() {
      setError(undefined);
      if (offline) {
        const session = deviceSession();
        const profiles = deviceProfiles() as Profile[] | undefined;
        if (session && profiles) setView({ active: session.active_profile_id, profiles });
        return;
      }
      try {
        // Bootstrap the active profile before reading data cached for that profile.
        const session = await consumer<{ active_profile_id: string | null }>(locale, 'session', options);
        const profiles = await consumer<Profile[]>(locale, 'profiles', options);
        if (!abort.signal.aborted) setView({ active: session.active_profile_id, profiles });
      } catch (failure) {
        if (!abort.signal.aborted) setError(failure instanceof ConsumerError ? failure.status : 503);
      }
    }
    void load();
    return () => abort.abort();
  }, [locale, revision, offline]);

  useEffect(() => {
    if (!endpoint || !active || !showingResult) return;
    const abort = new AbortController();
    const saved = offline ? savedConsumer<CompatibilityDTO>(endpoint, locale, true) : undefined;
    if (offline) {
      if (saved?.profileId === active) setReading({ endpoint, active, data: saved });
      return;
    }
    void consumer<CompatibilityDTO>(locale, endpoint, { signal: abort.signal })
      .then(data => {
        if (abort.signal.aborted) return;
        if (data.profileId !== active) {
          setError(409);
          return;
        }
        setReading({ endpoint, active, data });
      })
      .catch(failure => {
        if (!abort.signal.aborted) setError(failure instanceof ConsumerError ? failure.status : 503);
      });
    return () => abort.abort();
  }, [endpoint, active, locale, offline, revision, showingResult]);

  function navigate(next: Screen, replace = false) {
    showScreen(next);
    window.scrollTo(0, 0);
    const url = new URL(window.location.href);
    if (next === 'picker') url.searchParams.delete('view');
    else url.searchParams.set('view', next);
    if (chosen) {
      url.searchParams.delete('partner');
      url.searchParams.set('a', chosen[0]);
      url.searchParams.set('b', chosen[1]);
    }
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState({ compatibilityFrom: screen }, '', url);
  }

  useEffect(() => {
    function restore() {
      const query = new URLSearchParams(window.location.search);
      const next = query.get('view');
      showScreen(next === 'result' || next === 'nadi' || next === 'gana' ? next : 'picker');
      const a = query.get('a'), b = query.get('b');
      setSelection(a && b && a !== b ? [a, b] : undefined);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  async function switchProfile(id: string) {
    if (offline || busy || id === active) return;
    setBusy(true);
    setError(undefined);
    try {
      await consumer(locale, 'profiles/' + encodeURIComponent(id) + '/switch', { body: {} });
      setView(undefined);
      setReading(undefined);
      setSelection(undefined);
      const url = new URL(window.location.href);
      for (const param of ['a', 'b', 'partner']) url.searchParams.delete(param);
      window.history.replaceState(null, '', url);
      refresh(value => value + 1);
    } catch (failure) {
      setError(failure instanceof ConsumerError ? failure.status : 503);
    } finally {
      setBusy(false);
    }
  }

  const data = reading && reading.active === active && reading.endpoint === endpoint ? reading.data : undefined;
  const result = data && matchDisplay(data, locale);
  const profiles = view?.profiles ?? [];
  const unknown = data?.partners.some(person => person.timePrecision === 'unknown') ||
    profiles.some(person => chosen?.includes(person.id) && person.time_precision === 'unknown');
  const name = profiles.find(person => person.id === active)?.display_name;
  const title = screen === 'gana' ? c.compatTemperament : screen === 'nadi' ? c.matchNadiTitle
    : screen === 'result' && result ? result.title : c.moreCompatibility;
  const add = () => window.location.assign(family + '&add=1');
  const goBack = () => {
    const previous = screen === 'gana' || screen === 'nadi' ? 'result' : 'picker';
    if (screen !== 'picker') {
      if (window.history.state?.compatibilityFrom === previous) window.history.back();
      else navigate(previous, true);
    } else if (document.referrer && new URL(document.referrer).origin === window.location.origin) {
      window.history.back();
    } else {
      window.location.assign('/more?lang=' + locale);
    }
  };
  return <FlowShell locale={locale} title={title} back={goBack}
    action={name && <Button variant="ghost" onClick={() => setSwitcher(true)} disabled={offline || busy}>{name}</Button>}
    footer={!showingResult && active && <Button disabled={!chosen || offline || busy} onClick={() => navigate('result')}>{c.matchCheck}</Button>}>
    {offline && <p role="status">{c.offlineTitle}</p>}
    {error === 401 ? <SignInCard locale={locale} />
      : error === 409 || (view && !active) ? <Button onClick={add} disabled={offline}>{c.addProfile}</Button>
      : error && !result ? <><EmptyState title={c.homeLiveError} /><Button onClick={() => refresh(n => n + 1)}>{c.homeLiveRetry}</Button></>
      : !view || (showingResult && chosen && !result && !offline) ? (offline ? <EmptyState title={c.offlineBody} />
        : <Skeleton locale={locale} label={title} retry={() => refresh(n => n + 1)} />)
      : <>
        {error && <div role="alert"><p>{c.homeLiveError}</p>
          <Button variant="ghost" onClick={() => refresh(n => n + 1)}>{c.homeLiveRetry}</Button></div>}
        {unknown && <a href={family + '&manage=1'}>{c.homeV13AddTime}</a>}
        {!showingResult && <MatchPicker locale={locale} people={profiles.map(p => ({ id: p.id, name: p.display_name }))}
          first={chosen?.[0] ?? active ?? undefined} second={chosen?.[1]} disabled={offline || busy}
          onFirst={id => chosen && setSelection([id, chosen[1]])}
          onSecond={id => setSelection([chosen?.[0] ?? active!, id])} onAdd={add} />}
        {showingResult && (result ? screen === 'result' ? <MatchResults locale={locale} result={result}
          onBand={factor => navigate(factor)} onShare={() => setShareOpen(true)} /> : <MatchBand locale={locale} result={result}
          factor={screen === 'gana' ? 'gana' : 'nadi'} back={goBack} /> : <EmptyState title={offline ? c.offlineBody : c.compatPairEmpty} />)}
        {!chosen && active && <><EmptyState title={c.compatPairEmpty} />
          <Button variant="ghost" onClick={() => setPreview({})} disabled={offline}>{c.birthPreview}</Button></>}
      </>}
    <ProfileSwitcher open={switcher} onClose={() => setSwitcher(false)}
      profiles={profiles.map(p => ({ id: p.id, name: p.display_name }))} selected={active ?? ''}
      onSelect={id => { setSwitcher(false); void switchProfile(id); }} locale={locale} onAdd={add} addLabel={c.peopleAdd} />
    <Sheet open={shareOpen} title={c.homeV14Share} closeLabel={c.closeSheet} onClose={() => setShareOpen(false)}>
      {result && <><p>{result.title}</p><p>{result.lead}</p>
        <Button onClick={() => void shareHomeDay([result.title, result.lead, c.matchReflect].filter(Boolean).join('\n'))
          .catch(() => {}).finally(() => setShareOpen(false))}>{c.homeV14Share}</Button></>}
    </Sheet>
    <Sheet open={Boolean(preview)} title={c.birthPreview} closeLabel={c.closeSheet} onClose={() => setPreview(undefined)}>
      {preview?.feed === undefined ? preview && <><p>{c.birthPreviewCopy}</p><BirthForm locale={locale} preview={{
        endpoint: 'compatibility', onResult: value => setPreview({ feed: (value as Pick<CompatibilityDTO, 'feed'>).feed }),
      }} /></> : preview.feed?.overview ? <>
        {preview.feed.aiLine === preview.feed.overview && <AIBadge label={c.aiBadge} />}
        <p>{preview.feed.overview}</p>
      </> : <EmptyState title={c.compatReadingsEmpty} />}
    </Sheet>
  </FlowShell>;
}
