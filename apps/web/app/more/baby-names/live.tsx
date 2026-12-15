'use client';
import { BabySounds } from './sounds';
import { useDailyView } from '../../../lib/use-daily-view';


import { consumerFetch } from '../../../lib/consumer-fetch';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { EmptyState, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import type { BabyNamesDTO } from '../../../../api/src/consumer/baby-names';
import { SignInCard } from '../../signin/sign-in-card';
import type { View } from './baby-names';
import { SoundLabels } from './sound-labels';
import { LiveNamesView } from './live-view';
import './names.css';
import { Action } from './chrome';
import { BirthForm } from '../me/birth-form';

export type LiveNames = BabyNamesDTO;
export type GenderChoice = '' | 'boy' | 'girl' | 'any';

function profileGender(value: string | null | undefined): GenderChoice {
  const stored = value?.trim().toLowerCase();
  if (stored === 'boy' || stored === 'male') return 'boy';
  if (stored === 'girl' || stored === 'female') return 'girl';
  return '';
}
export type LiveEntry = NonNullable<
  NonNullable<BabyNamesDTO['feed']>['names']
>[number];

type Profile = { id: string; display_name: string; relation: string; gender?: string | null };
type Load = {
  state: 'loading' | 'ready' | 'empty' | 'error' | 'signed-out';
  profiles: { id: string; name: string; gender: GenderChoice }[];
  active: string | null;
  data: LiveNames | null;
};

const initial: Load = {
  state: 'loading',
  profiles: [],
  active: null,
  data: null,
};

export function LiveBabyNames({
  locale,
  view,
  sounds = false,
  soundLabels = {},
}: {
  soundLabels?: Record<string, string>;
  locale: Locale;
  view: View;
  sounds?: boolean;
}) {
  const c = catalogue(locale);
  const [load, setLoad] = useDailyView(initial, 'baby-names', locale);
  const [revision, refresh] = useState(0);
  const [preview, setPreview] = useState<{ feed?: BabyNamesDTO['feed'] }>();
  const [switcher, setSwitcher] = useState(false);
  const [genderByChild, setGenderByChild] = useState<Record<string, GenderChoice>>({});
  const childId = load.data?.profileId;
  const current = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    if (pending.current) return;
    const id = ++current.current;
    const abort = new AbortController();
    async function get(path: string) {
      const response = await consumerFetch(path, {
        cache: 'no-store',
        refreshDevice: true,
        signal: abort.signal,
      });
      if (!response.ok) throw response.status;
      return response.json();
    }
    async function read() {
      setLoad((previous) => ({ ...previous, state: 'loading', data: null }));
      try {
        const session = await get('session');
        const rows: Profile[] = await get('profiles');
        const active = session.active_profile_id;
        const profiles = rows
          .filter((row) => row.relation === 'child')
          .map((row) => ({ id: row.id, name: row.display_name, gender: profileGender(row.gender) }));
        if (id !== current.current) return;
        const hasChild = profiles.some((profile) => profile.id === active);
        const base = { profiles, active, data: null };
        setLoad({ ...base, state: hasChild ? 'loading' : 'empty' });
        if (!hasChild) return;
        const data: LiveNames = await get(
          'baby-names?' + new URLSearchParams({ profile: active, lang: locale }),
        );
        if (id !== current.current) return;
        if (data.profileId !== active) {
          refresh((previous) => previous + 1);
          return;
        }
        setLoad({ ...base, state: 'ready', data });
      } catch (error) {
        if (id !== current.current) return;
        setLoad((previous) =>
          error === 401
            ? { ...initial, state: 'signed-out' }
            : {
                ...previous,
                state: error === 409 ? 'empty' : 'error',
                data: null,
              },
        );
      }
    }
    void read();
    return () => {
      ++current.current;
      abort.abort();
    };
  }, [locale, revision, setLoad]);

  async function select(id: string) {
    if (pending.current || id === load.active) return;
    ++current.current;
    pending.current = true;
    setLoad((previous) => ({
      ...previous,
      active: null,
      state: 'loading',
      data: null,
    }));
    try {
      const response = await consumerFetch(
        'profiles/' + encodeURIComponent(id) + '/switch',
        {
          method: 'POST',
          cache: 'no-store',
        },
      );
      if (!response.ok) throw response.status;
      refresh((previous) => previous + 1);
    } catch (error) {
      setLoad((previous) =>
        error === 401
          ? { ...initial, state: 'signed-out' }
          : { ...previous, state: 'error' },
      );
    } finally {
      pending.current = false;
    }
  }

  const openProfiles = () => setSwitcher(true);
  const add = () => window.location.assign('/more/me/family?lang=' + locale);
  const unavailable =
    load.state === 'signed-out' ? (
      <SignInCard locale={locale} />
    ) : load.state === 'loading' ? (
      <Skeleton label={c.namesTitle} />
    ) : load.state === 'error' ? (
      <section className="names-panel">
        <EmptyState title={c.homeLiveError} />
        <Action onClick={() => refresh((previous) => previous + 1)}>
          {c.homeLiveRetry}
        </Action>
      </section>
    ) : (
      <section className="names-panel">
        <p>{c.namesChildExplanation}</p>
        <Action onClick={load.profiles.length ? openProfiles : add}>
          {load.profiles.length ? c.namesLiveChooseChild : c.namesLiveAddChild}
        </Action>
        <Action secondary onClick={() => setPreview({})}>{c.birthPreview}</Action>
      </section>
    );

  return (
    <>
      <SoundLabels.Provider value={soundLabels}>
        {sounds ? <BabySounds locale={locale} saved={load.data ?? undefined} fallback={unavailable} /> : <LiveNamesView
          key={load.data?.profileId ?? ''}
          locale={locale}
          initial={view}
          data={load.data}
          gender={childId ? genderByChild[childId] ?? load.profiles.find(item => item.id === childId)?.gender ?? '' : ''}
          onGenderChange={gender => {
            if (childId) setGenderByChild(previous => ({ ...previous, [childId]: gender }));
          }}
          unavailable={load.data ? null : unavailable}
          refreshProfile={() => refresh(previous => previous + 1)}
          openProfiles={openProfiles}
          openPreview={() => setPreview({})}
        />}
      </SoundLabels.Provider>
      <Sheet open={Boolean(preview)} title={c.birthPreview} closeLabel={c.closeSheet}
        onClose={() => setPreview(undefined)}>
        {preview && <>
          <p>{c.birthPreviewCopy}</p>
          {preview.feed === undefined ? <BirthForm locale={locale} preview={{
            endpoint: 'baby-names', onResult: result => setPreview(current =>
              current && { feed: (result as Pick<BabyNamesDTO, 'feed'>).feed }),
          }} /> : preview.feed?.names?.length ? <>
            <ul>{preview.feed.names.filter(name => name.opening).slice(0, 12).map(name =>
              <li key={name.spelling}><strong>{name.spelling}</strong> · {name.meanings[locale] ?? name.meanings.en}</li>)}</ul>
          </> : <EmptyState title={c.dsEmpty} />}
        </>}
      </Sheet>
      <ProfileSwitcher
        locale={locale}
        open={switcher}
        onClose={() => setSwitcher(false)}
        profiles={load.profiles}
        selected={load.active ?? ''}
        onSelect={select}
        onAdd={add}
        addLabel={c.namesLiveAddChild}
      />
    </>
  );
}
