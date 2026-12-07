'use client';

import { consumerFetch } from '../../../../lib/consumer-fetch';
import { useEffect, useState, type FormEvent } from 'react';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, BottomNav, Sheet } from '@bhava360/ui';
import { ConsumerError, consumer } from '../../../signin/consumer';
import { BirthConsent, BirthDateFields, BirthTimeFields, precisionLabels, SelectField } from '../birth-fields';
import { BirthForm } from '../birth-form';
import { PlacePicker, type PlaceSelection } from '../place-picker';
import { SignInCard } from '../../../signin/sign-in-card';
import {
  birthPayload,
  initialFields,
  relations,
  type Precision,
} from './fields';

type Profile = {
  id: string;
  display_name: string;
  relation: string;
  time_precision: Precision;
  local_date?: string;
  local_time?: string;
  city?: string;
};
type Session = { active_profile_id: string | null };
const relationLabels = {
  partner: 'peoplePartner',
  parent: 'peopleParent',
  sibling: 'peopleSibling',
  child: 'peopleChild',
  friend: 'peopleFriend',
  other: 'peopleOther',
  self: 'peopleSelf',
} as const;
type SheetKey = 'meEditBirth' | 'peopleInvite' | 'peopleRemove';

export function Family({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const t = accountPremiumCopy[locale];
  const [auth, setAuth] = useState<'loading' | 'in' | 'out' | 'error'>(
    'loading',
  );
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [fields, setFields] = useState(initialFields);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<PlaceSelection>();
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState<Profile>();
  const [sheet, setSheet] = useState<SheetKey>();
  const [editing, setEditing] = useState<Profile>();
  const [choiceRequired, setChoiceRequired] = useState(false);
  const [choice, setChoice] = useState('');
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
        const rows = await consumer<Profile[]>(locale, 'profiles?details=1', {
          signal: abort.signal,
        });
        if (abort.signal.aborted) return;
        setActive(session.active_profile_id);
        setProfiles(rows);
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
      setChoice('');
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!payload || pending || (choiceRequired && !choice)) return;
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
      setChoice('');
      setSaved(profile);
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.key === 'chooseTime')
        setChoiceRequired(true);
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
      <header className="people-bar">
        <a href={href('/more/me')}>‹ {c.meTitle}</a>
        <span className="people-brand">
          Bhava<em>360</em>
        </span>
        <nav aria-label={c.peopleLanguage}>
          {(['en', 'kn', 'hi'] as const).map((language, index) => (
            <a
              key={language}
              href={'?lang=' + language}
              lang={language}
              aria-current={language === locale ? 'page' : undefined}
            >
              {['EN', 'ಕನ್ನಡ', 'हिंदी'][index]}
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
            <ul className="people-profiles people-card">
              {profiles.map((row) => {
                const relation =
                  relationLabels[row.relation as keyof typeof relationLabels];
                return (
                  <li key={row.id}>
                    <Avatar name={row.display_name} size="md" />
                    <div>
                      <strong>{row.display_name} · {relation ? c[relation] : c.peopleOther}</strong>
                      <p>{row.time_precision === 'unknown' ? t['manage-profiles.6']
                        : row.relation === 'self' ? t['manage-profiles.1'] : t['manage-profiles.3']}</p>
                    </div>
                    <span className="people-pill">
                      {row.id === active
                        ? c.peopleActive
                        : row.relation === 'self' ? t['manage-profiles.2'] : c[precisionLabels[row.time_precision]]}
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
            <a href="#family-profile-form">{t['manage-profiles.7']}</a>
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
              onSubmit={save}
              aria-labelledby="people-add-title"
            >
              <header>
                <h2 id="people-add-title">{c.meAddProfile}</h2>
                <p>{c.peopleFormHelp}</p>
              </header>
              <fieldset disabled={pending}>
                <label className="people-name">
                  <span>{c.dsName}</span>
                  <input
                    value={fields.name}
                    maxLength={120}
                    autoComplete="off"
                    required
                    placeholder={c.peopleTheirName}
                    onChange={(event) => update('name', event.target.value)}
                  />
                </label>
                <fieldset>
                  <legend>{c.peopleRelationship}</legend>
                  <div className="people-chips">
                    {relations.map((relation) => (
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
                <PlacePicker locale={locale} value={query} selection={place}
                  onChange={(value, selection) => {
                    setQuery(value);
                    setPlace(selection);
                    setChoiceRequired(false);
                    setChoice('');
                  }} />
                {choiceRequired && (
                  <SelectField
                    label={c.peopleTimeChoice}
                    value={choice}
                    values={['earlier', 'later']}
                    display={(item) =>
                      item === 'earlier' ? c.peopleEarlier : c.peopleLater
                    }
                    onChange={setChoice}
                  />
                )}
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
                disabled={!payload || pending || (choiceRequired && !choice)}
              >
                {c.addProfile}
              </button>
              <button
                type="button"
                className="people-invite"
                onClick={() => setSheet('peopleInvite')}
              >
                {c.peopleInvite}
              </button>
            </form>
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
        title={sheet ? c[sheet] : ''}
        closeLabel={c.closeSheet}
        onClose={() => setSheet(undefined)}
      >
        {sheet === 'meEditBirth' && editing ? <BirthForm key={editing.id} profile={editing} locale={locale} savedCity={editing.city}
          onSave={() => { setSheet(undefined); refresh(value => value + 1); }} />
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
            }}>{t['edit-profile.9']}</button>
            {actionError && <p role="alert">{actionError}</p>}
          </> : sheet === 'peopleInvite' ? <>
            <p>{c.meLaneFamilyInvite}</p>
            <a href="#family-profile-form" onClick={() => setSheet(undefined)}>{c.addProfile}</a>
          </> : <p>{c.meLaneFamilyRemove}</p>}
      </Sheet>
    </main>
  );
}
