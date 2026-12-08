'use client';

import { StateLink, StateMessage } from '../../../global-states';
import { localizedDateTime } from '../../../../lib/time-range';
import { useEffect, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, BottomNav, Sheet } from '@bhava360/ui';
import { ConsumerError, consumer } from '../../../signin/consumer';
import { optionalDate } from '../../../../lib/optional-date';
import { BirthConsent, BirthDateFields, BirthTimeFields, precisionLabels, SelectField } from '../birth-fields';
import { profileLimit } from '../profile';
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
      if (failure instanceof ConsumerError && failure.key === 'profileCap') {
        setCapReached(true);
        return;
      }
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
        <a href={href('/more/me')}><span aria-hidden="true">‹ </span>{c.meTitle}</a>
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
            {profiles.length === 1 && profiles[0]?.relation === 'self' ? c.stateFamily : c.peopleHeading}
            {!(profiles.length === 1 && profiles[0]?.relation === 'self') && <><br /><em>{c.peopleHeadingAccent}</em></>}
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
                        : c[precisionLabels[row.time_precision]]}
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
                        onClick={() => setSheet('peopleRemove')}
                      >
                        {c.peopleRemove}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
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
        title={sheet === 'meEditBirth' && editing ? c.stateEdit.replace('{name}', () => editing.display_name) : sheet ? c[sheet] : ''}
        closeLabel={c.closeSheet}
        onClose={() => setSheet(undefined)}
      >
        {sheet === 'meEditBirth' && editing ? <BirthForm key={editing.id} profile={editing} locale={locale} savedCity={editing.city}
          onSave={() => { refresh(value => value + 1); }} />
          : sheet === 'peopleInvite' ? <>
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
