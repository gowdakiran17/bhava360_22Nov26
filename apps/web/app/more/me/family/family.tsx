'use client';
import { profileLimit } from '../profile';


import { rememberLocale } from '../../locale';

import { SavedToast, StateLink, StateMessage } from '../../../global-states';
import { localizedDateTime } from '../../../../lib/time-range';

import { consumerFetch } from '../../../../lib/consumer-fetch';
import { useEffect, useState, type FormEvent } from 'react';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, BottomNav, Sheet } from '@bhava360/ui';
import { ConsumerError, consumer } from '../../../signin/consumer';
import { optionalDate } from '../../../../lib/optional-date';
import { BirthConsent, BirthDateFields, BirthTimeFields, precisionLabels } from '../birth-fields';
import { BirthForm } from '../birth-form';
import { PlaceSearchSheet, type PlaceSelection } from '../place-picker';
import { TimeChoiceSheet, type TimeChoice } from '../time-choice-sheet';
import { onboardingCopy } from '../../../welcome/onboarding-views';
import { SignInCard } from '../../../signin/sign-in-card';
import {
  birthPayload,
  initialFields,
  relations,
} from './fields';

import { relationLabels, type FamilyProfile as Profile } from './family-display';

type Session = { active_profile_id: string | null };
type SheetKey = 'meEditBirth' | 'peopleInvite' | 'peopleRemove';

export function Family({ locale, add = false }: { locale: Locale; add?: boolean }) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const accountCopy = accountPremiumCopy[locale];
  const [auth, setAuth] = useState<'loading' | 'in' | 'out' | 'error'>(
    'loading',
  );
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [fields, setFields] = useState(initialFields);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<PlaceSelection>();
  const [error, setError] = useState('');
  const [capReached, setCapReached] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState<Profile>();
  const [sheet, setSheet] = useState<SheetKey>();
  const [editing, setEditing] = useState<Profile>();
  const [birthSavedAt, setBirthSavedAt] = useState(0);
  useEffect(() => {
    if (!birthSavedAt) return;
    const timeout = window.setTimeout(() => setBirthSavedAt(0), 4500);
    return () => window.clearTimeout(timeout);
  }, [birthSavedAt]);
  const [choiceRequired, setChoiceRequired] = useState(false);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [revision, refresh] = useState(0);
  const href = (path: string) => path + '?lang=' + locale;
  const payload = birthPayload(fields, place);

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const session = await consumer<Session>(locale, 'session', {
          signal: abort.signal,
        });
        const rows = await consumer<Profile[]>(locale, 'profiles?places=1', {
          signal: abort.signal,
        });
        if (abort.signal.aborted) return;
        setActive(session.active_profile_id);
        setProfiles(rows.map(row => ({ ...row, city: row.birth_city?.[locale] })));
        setAuth('in');
      } catch (failure) {
        if (!abort.signal.aborted)
          setAuth(
            failure instanceof ConsumerError && failure.status === 401
              ? 'out'
              : 'error',
          );
      }
    }
    void load();
    return () => abort.abort();
  }, [locale, revision]);

  useEffect(() => {
    if (add && auth === 'in') document.getElementById('family-profile-form')?.scrollIntoView();
  }, [add, auth]);

  function update<K extends keyof typeof initialFields>(
    key: K,
    value: (typeof initialFields)[K],
  ) {
    setFields((previous) => ({
      ...previous,
      [key]: value,
      ...(!previous.precision &&
        (key === 'hour' || key === 'minute' || key === 'meridiem') &&
        value && { precision: 'known' as const }),
    }));
    if (
      [
        'day',
        'month',
        'year',
        'hour',
        'minute',
        'meridiem',
        'precision',
      ].includes(key)
    ) {
      setChoiceRequired(false);
    }
  }

  async function save(choice?: TimeChoice) {
    if (!payload || pending || !navigator.onLine) return;
    setPending(true);
    setError('');
    setSaved(undefined);
    try {
      const profile = await consumer<Profile>(locale, 'profiles', {
        body: { ...payload, ...(choice && { disambiguation: choice }) },
      });
      setProfiles((previous) => [...previous, profile]);
      setFields(initialFields);
      setQuery('');
      setPlace(undefined);
      setChoiceRequired(false);
      setSaved(profile);
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.key === 'profileCap') {
        setCapReached(true);
        return;
      }
      if (failure instanceof ConsumerError && failure.key === 'chooseTime') {
        setChoiceRequired(true);
        return;
      }
      setChoiceRequired(false);
      setError(
        (failure instanceof ConsumerError && failure.message) || c.unavailable,
      );
    } finally {
      setPending(false);
    }
  }

  async function profileAction(path: string, destination: string) {
    if (pending) return;
    setPending(true);
    setActionError('');
    try {
      await consumer(locale, path, { body: {} });
      window.location.assign(href(destination));
    } catch (failure) {
      setActionError(
        (failure instanceof ConsumerError && failure.message) || c.unavailable,
      );
      setPending(false);
    }
  }

  const switchProfile = (id: string) =>
    profileAction('profiles/' + encodeURIComponent(id) + '/switch', '/');
  return (
    <main className="phone-shell people" lang={locale}>
      <SavedToast locale={locale} visible={Boolean(birthSavedAt)} />
      <header className="people-bar">
        <a href={href('/more/me')}><span aria-hidden="true">‹ </span>{c.meTitle}</a>
        <span className="people-brand">
          Bhava<em>360</em>
        </span>
        <nav aria-label={c.peopleLanguage}>
          {(['en', 'kn', 'hi'] as const).map((language, index) => (
            <a
              key={language}
              href={'?lang=' + language + (add ? '&add=1' : '&manage=1')}
              onClick={() => rememberLocale(language, { clearOverride: false })}
              aria-current={language === locale ? 'page' : undefined}
            >
              {[c.english, c.kannada, c.hindi][index]}
            </a>
          ))}
        </nav>
      </header>
      <div className="people-content">
        <header className="people-hero">
          <p>{c.peopleTitle}</p>
          <h1>
            {c.settingsProfiles}
          </h1>
          {auth === 'in' && (
            <span>{c.peopleCount.replace('{n}', String(profiles.length))}</span>
          )}
        </header>
        {auth === 'loading' && <p role="status">{c.peopleLoading}</p>}
        {auth === 'out' && <SignInCard locale={locale} />}
        {auth === 'error' && (
          <div className="people-card">
            <p role="alert">{c.unavailable}</p>
            <button type="button" onClick={() => refresh((value) => value + 1)}>
              {c.homeLiveRetry}
            </button>
          </div>
        )}
        {auth === 'in' && (
          <>
            {profiles.length === 1 && profiles[0]?.relation === 'self' &&
              <StateMessage icon="family" title={c.stateFamilyTitle} body={c.stateFamilyBody}>
                <StateLink href="#family-profile-form">{c.stateAdd}</StateLink>
              </StateMessage>}
            <ul id="manage-profiles" className="people-profiles people-card">
              {profiles.map((row) => {
                const relation =
                  relationLabels[row.relation as keyof typeof relationLabels];
                const birthDay = row.local_date && optionalDate(row.local_date + 'T00:00:00Z');
                const birthClock = row.local_time && optionalDate('2000-01-01T' + row.local_time + 'Z');
                const date =
                  birthDay &&
                  localizedDateTime(locale, {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  })(birthDay);
                const time =
                  birthClock &&
                  row.time_precision !== 'unknown' &&
                  localizedDateTime(locale, {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'UTC',
                  })(birthClock);
                return (
                  <li key={row.id}>
                    <Avatar name={row.display_name} size="md" />
                    <div>
                      <strong>{row.display_name}</strong>
                      <p>
                        {[
                          relation ? c[relation] : row.relation,
                          date,
                          time,
                          row.city,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <span className="people-pill">
                      {row.id === active
                        ? c.peopleActive
                        : row.relation === 'self' ? accountCopy['manage-profiles.2'] : c[precisionLabels[row.time_precision]]}
                    </span>
                    <div className="people-row-actions">
                      {row.id !== active && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => switchProfile(row.id)}
                        >
                          {c.peopleSwitch}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => { setEditing(row); setSheet('meEditBirth'); }}
                      >
                        {c.meEditBirth}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditing(row); setSheet('peopleRemove'); }}
                      >
                        {c.peopleRemove}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <a href="#family-profile-form">{accountCopy['manage-profiles.7']}</a>
            <small>{c.profileCap}</small>
            {actionError && <p role="alert">{actionError}</p>}
            {saved && (
              <div className="people-card people-saved">
                <p role="status">
                  {c.peopleSaved.replace('{name}', saved.display_name)}
                </p>
                <button
                  className="people-submit"
                  data-valid="true"
                  type="button"
                  disabled={pending}
                  onClick={() => switchProfile(saved.id)}
                >
                  {c.peopleSeeHome.replace('{name}', saved.display_name)} →
                </button>
              </div>
            )}
            <form
              id="family-profile-form"
              className="people-card people-form"
              onSubmit={(event: FormEvent) => { event.preventDefault(); void save(); }}
              aria-labelledby="people-add-title"
            >
              <header>
                <h2 id="people-add-title">{c.meAddProfile}</h2>
                <p>{t('add-profile.1')}</p>
              </header>
              <fieldset disabled={pending}>
                <label className="people-name">
                  <span>{c.dsName}</span>
                  <input
                    value={fields.name}
                    maxLength={120}
                    autoComplete="off"
                    required
                    placeholder={c.compatRavi}
                    onChange={(event) => update('name', event.target.value)}
                  />
                </label>
                <fieldset>
                  <legend>{t('add-profile.2')}</legend>
                  <div className="people-chips">
                    {(['partner', 'child', 'parent', 'sibling', 'friend', 'other'] satisfies typeof relations[number][]).map((relation) => (
                      <label key={relation}>
                        <input
                          type="radio"
                          name="relation"
                          value={relation}
                          checked={fields.relation === relation}
                          onChange={() => update('relation', relation)}
                        />
                        <span>{c[relationLabels[relation]]}</span>
                      </label>
                    ))}
                  </div>
                  <p>{c.peopleChildHelp}</p>
                </fieldset>
                <BirthDateFields locale={locale} fields={fields} update={update} />
                <BirthTimeFields locale={locale} fields={fields} update={update} />
                <div className="onboarding-field">
                  <label htmlFor="family-place-button">{c.peopleBirthPlace}</label>
                  <button id="family-place-button" type="button" className="button ghost"
                    onClick={() => setSearchingPlace(true)}>{query || t('place-search.1')}</button>
                </div>
                <BirthConsent label={c.peopleConsent} checked={fields.consent}
                  onChange={(checked) => update('consent', checked)} />
              </fieldset>
              {error && (
                <p role="alert" className="people-error">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="people-submit"
                data-valid={!!payload}
                disabled={!payload || pending || choiceRequired}
              >
                {t('add-profile.4')}
              </button>
              <button
                type="button"
                className="people-invite"
                onClick={() => setSheet('peopleInvite')}
              >
                {c.peopleInvite}
              </button>
            </form>
            {searchingPlace && <PlaceSearchSheet locale={locale} onClose={() => setSearchingPlace(false)}
              onSelect={(value, selection) => {
                setQuery(value);
                setPlace(selection);
                setChoiceRequired(false);
                setSearchingPlace(false);
              }} />}
            {choiceRequired && payload && <TimeChoiceSheet locale={locale} time={payload.local_time} pending={pending}
              onClose={() => setChoiceRequired(false)} onConfirm={save} />}
            <button
              className="people-invite"
              type="button"
              disabled={pending}
              onClick={() => profileAction('logout', '/signin')}
            >
              {c.meSignOut}
            </button>
          </>
        )}
        <footer>{c.footer}</footer>
      </div>
      <BottomNav
        floating
        active="more"
        hrefs={{
          home: href('/'),
          chart: href('/chart'),
          planning: href('/planning'),
          ask: href('/ask'),
          more: href('/more'),
        }}
        label={c.navigation}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      <Sheet
        open={!!sheet}
        title={sheet === 'meEditBirth' && editing ? c.stateEdit.replace('{name}', () => editing.display_name) : sheet ? c[sheet] : ''}
        closeLabel={c.closeSheet}
        onClose={() => setSheet(undefined)}
      >
        {sheet === 'meEditBirth' && editing ? <BirthForm key={editing.id} profile={editing} locale={locale} savedCity={editing.city}
          onSave={() => { setBirthSavedAt(Date.now()); setSheet(undefined); refresh(value => value + 1); }} />
          : sheet === 'peopleRemove' && editing ? <>
            <p>{c.meLaneFamilyRemove}</p>
            <button type="button" disabled={pending} onClick={async () => {
              if (!navigator.onLine || pending) return;
              setPending(true);
              setActionError('');
              try {
                const result = await consumerFetch('profiles/' + encodeURIComponent(editing.id), { method: 'DELETE' }, locale);
                if (!result.ok) throw new Error('Profile removal failed');
                setSheet(undefined);
                refresh(value => value + 1);
              } catch { setActionError(c.meLaneRetry); }
              finally { setPending(false); }
            }}>{accountCopy['edit-profile.9']}</button>
            {actionError && <p role="alert">{actionError}</p>}
          </> : sheet === 'peopleInvite' ? <>
            <p>{c.meLaneFamilyInvite}</p>
            <a href="#family-profile-form" onClick={() => setSheet(undefined)}>{c.addProfile}</a>
          </> : <p>{c.meLaneFamilyRemove}</p>}
      </Sheet>
      <Sheet open={capReached} title={c.settingsProfiles} closeLabel={c.closeSheet} onClose={() => setCapReached(false)}>
        <StateMessage icon="family" title={c.stateLimitTitle.replace('{count}', new Intl.NumberFormat(locale).format(profileLimit))}
          body={c.stateLimitBody.replace('{count}', new Intl.NumberFormat(locale).format(profileLimit))}>
          <button type="button" className="global-state-link" onClick={() => {
            setCapReached(false);
            document.getElementById('manage-profiles')?.scrollIntoView();
          }}>{c.stateManage}</button>
        </StateMessage>
      </Sheet>
    </main>
  );
}
