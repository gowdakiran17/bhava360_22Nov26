'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, BottomNav, Sheet } from '@bhava360/ui';
import { ConsumerError, consumer } from '../../../signin/consumer';
import { optionalDate } from '../../../../lib/optional-date';
import { BirthForm } from '../birth-form';
import { SignInCard } from '../../../signin/sign-in-card';
import {
  birthDate,
  birthPayload,
  initialFields,
  precisions,
  relations,
  type Precision,
} from './fields';

type Place = {
  id: string;
  city: string;
  name_kn?: string;
  name_hi?: string;
  iana_zone: string;
};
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
const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, index) => String(start + index));
const days = range(1, 31),
  months = range(1, 12),
  hours = range(1, 12),
  minutes = range(0, 59);
const relationLabels = {
  partner: 'peoplePartner',
  parent: 'peopleParent',
  sibling: 'peopleSibling',
  child: 'peopleChild',
  friend: 'peopleFriend',
  other: 'peopleOther',
  self: 'peopleSelf',
} as const;
const precisionLabels = {
  known: 'peopleExact',
  approximate: 'peopleApproximate',
  unknown: 'peopleUnknown',
} as const;
const precisionHints = {
  known: 'peopleExactHint',
  approximate: 'peopleApproximateHint',
  unknown: 'peopleUnknownHint',
} as const;
const dateLocale = { en: 'en-GB', kn: 'kn-IN', hi: 'hi-IN' };
type SheetKey = 'meEditBirth' | 'peopleInvite' | 'peopleRemove';

function SelectField({
  label,
  value,
  values,
  onChange,
  display = (item) => item,
  disabled = false,
}: {
  label: string;
  value: string;
  values: string[];
  onChange: (value: string) => void;
  display?: (item: string) => string;
  disabled?: boolean;
}) {
  return (
    <label className="people-select">
      <span>{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">—</option>
        {values.map((item) => (
          <option key={item} value={item}>
            {display(item)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Family({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [auth, setAuth] = useState<'loading' | 'in' | 'out' | 'error'>(
    'loading',
  );
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [fields, setFields] = useState(initialFields);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<Place>();
  const [matches, setMatches] = useState<Place[] | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState<Profile>();
  const [sheet, setSheet] = useState<SheetKey>();
  const [editing, setEditing] = useState<Profile>();
  const [choiceRequired, setChoiceRequired] = useState(false);
  const [choice, setChoice] = useState('');
  const [revision, refresh] = useState(0);
  const years = range(1900, new Date().getUTCFullYear()).reverse();
  const href = (path: string) => path + '?lang=' + locale;
  const monthName = (month: string) =>
    new Intl.DateTimeFormat(dateLocale[locale], {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2000, Number(month) - 1, 1)));
  const placeName = (row: Place) =>
    (locale === 'kn'
      ? row.name_kn
      : locale === 'hi'
        ? row.name_hi
        : row.city) || row.city;
  const payload = birthPayload(fields, place?.id);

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

  useEffect(() => {
    if (auth !== 'in' || place || !query.trim()) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const rows = await consumer<Place[]>(
          locale,
          'places?q=' + encodeURIComponent(query.trim()),
          { signal: abort.signal },
        );
        if (!abort.signal.aborted) setMatches(rows);
      } catch {
        if (!abort.signal.aborted) setSearchError(true);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [auth, locale, place, query]);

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
      setMatches(null);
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
  const unknown = fields.precision === 'unknown';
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
            {c.peopleHeading}
            <br />
            <em>{c.peopleHeadingAccent}</em>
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
                const birthDay = row.local_date && optionalDate(row.local_date + 'T00:00:00Z');
                const birthClock = row.local_time && optionalDate('2000-01-01T' + row.local_time + 'Z');
                const date =
                  birthDay &&
                  new Intl.DateTimeFormat(dateLocale[locale], {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  }).format(birthDay);
                const time =
                  birthClock &&
                  row.time_precision !== 'unknown' &&
                  new Intl.DateTimeFormat(dateLocale[locale], {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'UTC',
                  }).format(birthClock);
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
                <fieldset>
                  <legend>{c.peopleBirthDate}</legend>
                  <div className="people-three">
                    <SelectField
                      label={c.peopleDay}
                      value={fields.day}
                      values={days}
                      onChange={(value) => update('day', value)}
                    />
                    <SelectField
                      label={c.peopleMonth}
                      value={fields.month}
                      values={months}
                      display={monthName}
                      onChange={(value) => update('month', value)}
                    />
                    <SelectField
                      label={c.peopleYear}
                      value={fields.year}
                      values={years}
                      onChange={(value) => update('year', value)}
                    />
                  </div>
                  {fields.year &&
                    fields.month &&
                    fields.day &&
                    !birthDate(fields) && (
                      <p role="alert">{c.peopleInvalidDate}</p>
                    )}
                </fieldset>
                <fieldset>
                  <legend>
                    {c.peopleBirthTime} <small>{c.peopleIfKnown}</small>
                  </legend>
                  <div className="people-three">
                    <SelectField
                      disabled={unknown}
                      label={c.peopleHour}
                      value={unknown ? '' : fields.hour}
                      values={hours}
                      onChange={(value) => update('hour', value)}
                    />
                    <SelectField
                      disabled={unknown}
                      label={c.peopleMinute}
                      value={unknown ? '' : fields.minute}
                      values={minutes}
                      display={(item) => item.padStart(2, '0')}
                      onChange={(value) => update('minute', value)}
                    />
                    <SelectField
                      disabled={unknown}
                      label={c.peopleMeridiem}
                      value={unknown ? '' : fields.meridiem}
                      values={['AM', 'PM']}
                      onChange={(value) => update('meridiem', value)}
                    />
                  </div>
                </fieldset>
                <fieldset>
                  <legend>{c.peopleAccuracy}</legend>
                  <div className="people-accuracy">
                    {precisions.map((precision) => (
                      <label key={precision}>
                        <input
                          type="radio"
                          name="precision"
                          value={precision}
                          checked={fields.precision === precision}
                          onChange={() => update('precision', precision)}
                        />
                        <span>
                          <strong>{c[precisionLabels[precision]]}</strong>
                          <small>{c[precisionHints[precision]]}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label className="people-place">
                    <span>{c.peopleBirthPlace}</span>
                    <input
                      type="search"
                      maxLength={120}
                      autoComplete="off"
                      value={query}
                      placeholder={c.peopleCity}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPlace(undefined);
                        setMatches(null);
                        setSearchError(false);
                        setChoiceRequired(false);
                        setChoice('');
                      }}
                    />
                  </label>
                  {place && <p>{placeName(place)} ✓</p>}
                  {searchError && <p role="alert">{c.unavailable}</p>}
                  {matches &&
                    (matches.length ? (
                      <ul className="people-matches">
                        {matches.map((match) => (
                          <li key={match.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setPlace(match);
                                setQuery(placeName(match));
                                setMatches(null);
                              }}
                            >
                              <strong>{placeName(match)}</strong>
                              <small>
                                {match.iana_zone === 'Asia/Kolkata'
                                  ? c.peopleIndiaIst
                                  : match.iana_zone}
                              </small>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p role="status">{c.peopleNoPlace}</p>
                    ))}
                </div>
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
                <label className="people-consent">
                  <input
                    type="checkbox"
                    checked={fields.consent}
                    onChange={(event) =>
                      update('consent', event.target.checked)
                    }
                  />
                  <span>{c.peopleConsent}</span>
                </label>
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
        {sheet === 'meEditBirth' && editing ? <BirthForm key={editing.id} profile={editing} locale={locale}
          onSave={() => { setSheet(undefined); refresh(value => value + 1); }} />
          : sheet === 'peopleInvite' ? <>
            <p>{c.meLaneFamilyInvite}</p>
            <a href="#family-profile-form" onClick={() => setSheet(undefined)}>{c.addProfile}</a>
          </> : <p>{c.meLaneFamilyRemove}</p>}
      </Sheet>
    </main>
  );
}
