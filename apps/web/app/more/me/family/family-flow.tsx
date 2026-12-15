'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, EmptyState, ProfileSwitcher, Skeleton } from '@bhava360/ui';
import type { HomeDTO } from '../../../../../api/src/consumer/home';
import { deviceKey, deviceProfiles, deviceSession, saveConsumer, savedConsumer } from '../../../../lib/consumer-device';
import { useOffline } from '../../../../lib/use-offline';
import { consumer, ConsumerError } from '../../../signin/consumer';
import { SignInCard } from '../../../signin/sign-in-card';
import { FlowShell } from '../../compatibility/flow';
import { FamilyDayView, FamilyList } from './family-view';
import { familyDayDisplay, familyRows, type FamilyProfile } from './family-display';

type View = { active: string | null; profiles: FamilyProfile[]; day?: HomeDTO };
const dayPath = (locale: Locale) => 'home?period=today&lang=' + locale;
const studyPath = 'home?period=today&area=study&areas=study';

export function FamilyFlow({ locale, memberDay = false }: { locale: Locale; memberDay?: boolean }) {
  const c = catalogue(locale);
  const offline = useOffline();
  const [view, setView] = useState<View>();
  const [error, setError] = useState<number>();
  const [revision, refresh] = useState(0);
  const [pending, setPending] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const family = '/more/me/family?lang=' + locale;
  const manage = family + '&manage=1';
  const add = () => window.location.assign(family + '&add=1');

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      setError(undefined);
      if (offline) {
        const session = deviceSession();
        const profiles = savedConsumer<FamilyProfile[]>('family-list', locale, true)
          ?? deviceProfiles() as FamilyProfile[] | undefined;
        const day = memberDay ? savedConsumer<HomeDTO>('family-day', locale, true)
          ?? savedConsumer<HomeDTO>(dayPath(locale), locale, true) : undefined;
        if (session && profiles) setView({ active: session.active_profile_id, profiles,
          day: day?.profileId === session.active_profile_id ? day : undefined });
        return;
      }
      try {
        const options = { signal: abort.signal };
        const session = await consumer<{ active_profile_id: string | null }>(locale, 'session', options);
        // Bootstrap the device and read the localized place names for the family list.
        const basic = await consumer<FamilyProfile[]>(locale, 'profiles', options);
        const detailed = !memberDay ? await consumer<FamilyProfile[]>(locale, 'profiles?places=1', options) : basic;
        const profiles = detailed.map(profile => ({ ...profile, city: profile.birth_city?.[locale] }));
        const active = session.active_profile_id;
        if (abort.signal.aborted) return;
        const key = deviceKey('family-list', locale);
        if (!memberDay && key) saveConsumer(key, detailed);
        if (!memberDay || !active) {
          setView({ active, profiles });
          return;
        }
        const person = profiles.find(profile => profile.id === active);
        const day = await consumer<HomeDTO>(locale, dayPath(locale), options);
        if (abort.signal.aborted) return;
        if (day.profileId !== active) throw new ConsumerError(409);
        setView({ active, profiles, day });
        if (person?.relation === 'child' && person.time_precision !== 'unknown' && day.feed) {
          const study = await consumer<HomeDTO>(locale, studyPath, options).catch(() => undefined);
          if (!abort.signal.aborted && study?.profileId === active && study.feed) {
            const extended = { ...day, feed: { ...day.feed, lifeArea: study.feed.lifeArea } };
            setView({ active, profiles, day: extended });
            const dailyKey = deviceKey('family-day', locale);
            if (dailyKey) saveConsumer(dailyKey, extended);
          }
        }
      } catch (failure) {
        if (!abort.signal.aborted) setError(failure instanceof ConsumerError ? failure.status : 503);
      }
    }
    void load();
    return () => abort.abort();
  }, [locale, memberDay, offline, revision]);

  async function openMember(id: string) {
    if (offline || pending) return;
    const person = view?.profiles.find(profile => profile.id === id);
    if (!person) return;
    setPending(true);
    setError(undefined);
    try {
      if (id !== view?.active) await consumer(locale, 'profiles/' + encodeURIComponent(id) + '/switch', { body: {} });
      if (memberDay && person.relation !== 'self') {
        setView(undefined);
        refresh(value => value + 1);
      } else {
        window.location.assign('/?lang=' + locale + (person.relation === 'self' ? '' : '&member=1'));
      }
    } catch (failure) {
      setError(failure instanceof ConsumerError ? failure.status : 503);
    } finally {
      setPending(false);
    }
  }

  const active = view?.profiles.find(profile => profile.id === view.active);
  const self = view?.profiles.find(profile => profile.relation === 'self');
  const day = view?.day && active ? familyDayDisplay(view.day, active, locale) : undefined;
  function compare() {
    const pair = memberDay && active && self && active.id !== self.id ? '&a=' + active.id + '&b=' + self.id : '';
    window.location.assign('/more/compatibility?lang=' + locale + pair);
  }
  const title = day?.title ?? (active && memberDay ? c.familyDay.replace('{name}', () => active.display_name)
    : memberDay ? c.navHome : c.familyFriends);
  return <FlowShell locale={locale} title={title} tab={memberDay ? 'home' : 'more'}
    back={() => {
      if (document.referrer && new URL(document.referrer).origin === window.location.origin) window.history.back();
      else window.location.assign(memberDay ? family : '/more?lang=' + locale);
    }}
    action={!memberDay && active && <a href={manage}>{c.meEditBirth}</a>}>
    {offline && <p role="status">{c.offlineTitle}</p>}
    {error === 401 ? <SignInCard locale={locale} />
      : error && !view && error !== 409 ? <><EmptyState title={c.homeLiveError} /><Button onClick={() => refresh(n => n + 1)}>{c.homeLiveRetry}</Button></>
      : error === 409 ? <Button onClick={add} disabled={offline}>{c.addProfile}</Button>
      : !view ? (offline ? <EmptyState title={c.offlineBody} /> : <Skeleton locale={locale} label={title} />)
      : <>
        {error && <p role="alert">{c.homeLiveError}</p>}
        {!memberDay && <FamilyList locale={locale} rows={familyRows(view.profiles, view.active, locale)}
          onMember={openMember} onAdd={add} onCompare={compare} disabled={pending || offline} />}
        {memberDay && (day && active ? <>
          {view.day?.timePrecision === 'unknown' && <a href={manage}>{c.homeV13AddTime}</a>}
          <FamilyDayView locale={locale} day={day} disabled={pending || offline}
            switchLabel={c.familySwitchTo.replace('{name}', () => active.display_name)}
            compareLabel={self && self.id !== active.id ? c.familyCompareWith.replace('{name}', () => self.display_name) : c.matchCheck}
            onSwitch={() => setSwitcher(true)} onCompare={compare} />
        </> : <>
          <EmptyState title={offline ? c.offlineBody : c.homeLiveError} />
          {!offline && <Button onClick={() => refresh(n => n + 1)}>{c.homeLiveRetry}</Button>}
        </>)}
      </>}
    <ProfileSwitcher open={switcher} locale={locale} selected={active?.id ?? ''}
      profiles={view?.profiles.map(profile => ({ id: profile.id, name: profile.display_name })) ?? []}
      onClose={() => setSwitcher(false)} onSelect={id => { setSwitcher(false); void openMember(id); }}
      onAdd={add} addLabel={c.peopleAdd} />
  </FlowShell>;
}
