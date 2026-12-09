'use client';

import { deviceKey, saveConsumer, savedConsumer } from '../../../lib/consumer-device';
import { useDailyView } from '../../../lib/use-daily-view';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, Button, EmptyState, GlyphIcon, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import type { CompatibilityDTO } from '../../../../api/src/consumer/compatibility';
import { SignInCard } from '../../signin/sign-in-card';
import { CompatibilityView } from './compatibility-view';
import { liveCompatibilityContent } from './live-content';
import { BirthForm } from '../me/birth-form';

type Profile = { id: string; name: string };
type PairIds = readonly [string, string];
type SheetName = 'active' | 'pair';
type State = 'loading' | 'empty' | 'error' | 'ready';
type View = {
  state: State;
  profiles: Profile[];
  active: string | null;
  data: CompatibilityDTO | null;
  auth?: 'signed-in' | 'signed-out';
};
const initial: View = { state: 'loading', profiles: [], active: null, data: null };

export function Compatibility({ locale, pair }: { locale: Locale; pair?: PairIds }) {
  const c = catalogue(locale);
  const [selection, setSelection] = useState<PairIds | null>(pair ?? null);
  const [view, setView] = useDailyView(initial, 'compatibility:' + (selection?.join('/') ?? ''), locale);
  const [revision, refresh] = useState(0);
  useLayoutEffect(() => {
    setSelection(pair ?? savedConsumer<PairIds>('compatibility-pair', locale, true) ?? null);
  }, [locale, pair]);
  const [preview, setPreview] = useState<{ feed?: CompatibilityDTO['feed'] }>();
  const [sheet, setSheet] = useState<SheetName>();
  const current = useRef(0);
  const pending = useRef(false);
  const mismatched = useRef(false);

  useEffect(() => {
    const savedPair = savedConsumer<PairIds>('compatibility-pair', locale, true);
    if (pending.current || (!selection && savedPair)) return;
    const request = ++current.current;
    const abort = new AbortController();
    async function get<T>(path: string): Promise<T> {
      const response = await consumerFetch(path, {
        cache: 'no-store', signal: abort.signal,
      });
      if (!response.ok) throw response.status;
      return response.json();
    }
    async function load() {
      setView((v) => ({ ...v, data: null, state: 'loading' }));
      try {
        const session = await get<{ active_profile_id: string | null }>('session');
        const rows = await get<{ id: string; display_name: string }[]>('profiles');
        if (request !== current.current) return;
        const profiles = rows.map((r) => ({ id: r.id, name: r.display_name }));
        const active = profiles.find(({ id }) => id === session.active_profile_id)?.id ?? null;
        const other = profiles.find(({ id }) => id !== active)?.id;
        const base = { profiles, active, auth: 'signed-in' as const, data: null };
        setView({ ...base, state: active && other ? 'loading' : 'empty' });
        if (!active || !other) return;

        const [a, b] = selection?.every((id) => profiles.some((p) => p.id === id))
          ? selection : [active, other];
        const params = new URLSearchParams({ a, b, lang: locale });
        const data = await get<CompatibilityDTO>('compatibility?' + params);
        if (request !== current.current) return;
        if (data.profileId !== active || data.partners[0].id !== a || data.partners[1].id !== b) {
          if (mismatched.current) throw new Error('Profile changed');
          mismatched.current = true;
          refresh((v) => v + 1);
          return;
        }
        mismatched.current = false;
        setView({ ...base, data, state: 'ready' });
      } catch (error) {
        if (request === current.current) {
          setView((v) => error === 401
            ? { ...initial, state: 'empty', auth: 'signed-out' }
            : { ...v, data: null, state: error === 409 ? 'empty' : 'error' },
          );
        }
      }
    }
    void load();
    return () => {
      ++current.current;
      abort.abort();
    };
  }, [locale, revision, selection]);

  async function switchProfile(id: string) {
    if (pending.current || id === view.active) return;
    ++current.current;
    pending.current = true;
    setView((v) => ({ ...v, active: null, data: null, state: 'loading' }));
    try {
      const response = await consumerFetch('profiles/' + encodeURIComponent(id) + '/switch', {
        method: 'POST', cache: 'no-store',
      });
      if (!response.ok) throw response.status;
      mismatched.current = false;
      setSelection(null);
      refresh((v) => v + 1);
    } catch (error) {
      setView((v) => error === 401
        ? { ...initial, state: 'empty', auth: 'signed-out' }
        : { ...v, state: 'error' },
      );
    } finally {
      pending.current = false;
    }
  }

  function choosePair(ids: PairIds) {
    mismatched.current = false;
    ++current.current;
    const key = deviceKey('compatibility-pair', locale);
    if (key) saveConsumer(key, ids);
    setSelection(ids);
    setView((v) => ({ ...v, data: null, state: 'loading' }));
  }

  function add() {
    window.location.assign((view.auth === 'signed-in' ? '/more/me/family' : '/signin') + '?lang=' + locale);
  }

  const profile = view.profiles.find((p) => p.id === view.active);
  const first = view.data?.partners[0].id;
  const second = view.data?.partners[1].id;
  const needsBirthDetails = view.data?.partners.some(person => !person.birthInstantUtc) ?? false;
  const [birthDetails, setBirthDetails] = useState<{
    first: string; second: string; instants: Record<string, string>;
  }>();

  useEffect(() => {
    if (!needsBirthDetails || !first || !second) return;
    const controller = new AbortController();
    void consumerFetch('profiles?details=1', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const profiles: { id: string; birth_instant: string }[] = await response.json();
        const instants = Object.fromEntries(profiles
          .filter(person => person.id === first || person.id === second)
          .map(person => [person.id, person.birth_instant]));
        // Only the live view reads birth details. The compatibility cache stays scrubbed.
        if (!controller.signal.aborted) setBirthDetails({ first, second, instants });
      }).catch(() => {});
    return () => controller.abort();
  }, [first, needsBirthDetails, second]);

  const instants = birthDetails?.first === first && birthDetails?.second === second ? birthDetails?.instants : undefined;
  const content = view.data ? liveCompatibilityContent(view.data, locale, instants) : undefined;
  function retry() {
    mismatched.current = false;
    refresh(value => value + 1);
  }
  const unavailable = view.auth === 'signed-out' ? <SignInCard locale={locale} />
    : view.state === 'loading' ? <Skeleton locale={locale} label={c.moreCompatibility} retry={retry} />
    : view.state === 'error' ? <>
        <EmptyState title={c.homeLiveError} />
        <Button className="compat-button" onClick={retry}>{c.homeLiveRetry}</Button>
      </> : <>
        <EmptyState title={c.compatPairEmpty} />
        {view.active && <Button className="compat-button" onClick={() => setPreview({})}>{c.compatCompareWithoutSaving}</Button>}
      </>;

  return (
    <CompatibilityView
      locale={locale}
      content={content}
      profileId={view.active}
      profile={profile && { name: profile.name, initial: Array.from(profile.name)[0] }}
      onProfile={() => setSheet('active')}
      onChange={() => setSheet('pair')}
      onSwap={() => { if (first && second) choosePair([second, first]); }}
      onAdd={add}
      unavailable={unavailable}
    >
      <Sheet open={Boolean(preview)} title={c.compatCompareWithoutSaving} closeLabel={c.closeSheet}
        onClose={() => setPreview(undefined)}>
        {preview && <>
          <p>{c.birthPreviewCopy}</p>
          {preview.feed === undefined ? <BirthForm locale={locale} preview={{
            endpoint: 'compatibility', onResult: result => setPreview(current =>
              current && { feed: (result as Pick<CompatibilityDTO, 'feed'>).feed }),
          }} /> : preview.feed?.overview ? <>
            <strong>{preview.feed.band}</strong>
            <p>{preview.feed.overview}</p>
          </> : <EmptyState title={c.compatReadingsEmpty} />}
        </>}
      </Sheet>
      <ProfileSwitcher
        open={sheet === 'active'}
        onClose={() => setSheet(undefined)}
        profiles={view.profiles}
        selected={view.active ?? ''}
        onSelect={switchProfile}
        locale={locale}
        onAdd={add}
        addLabel={c.peopleAdd}
      />
      <Sheet open={sheet === 'pair'} onClose={() => setSheet(undefined)}
        title={c.compatChangeProfiles} closeLabel={c.closeSheet}>
        {first && second && ([true, false] as const).map((left) => {
          const title = left ? c.compatFirstProfile : c.compatSecondProfile;
          const selected = left ? first : second;
          const other = left ? second : first;
          return (
            <section key={title} aria-label={title}>
              <h3>{title}</h3>
              <div className="profile-options">
                {view.profiles.filter(({ id }) => id !== other).map(({ id, name }) => (
                  <button type="button" key={id} aria-pressed={id === selected} onClick={() => {
                    setSheet(undefined);
                    if (id !== selected) choosePair(left ? [id, second] : [first, id]);
                  }}>
                    <Avatar name={name} size="sm" />
                    {name}
                    {id === selected && <GlyphIcon name="check2" />}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        {view.active && <Button className="compat-button" onClick={() => {
          setSheet(undefined);
          setPreview({});
        }}>{c.compatCompareWithoutSaving}</Button>}
      </Sheet>
    </CompatibilityView>
  );
}
