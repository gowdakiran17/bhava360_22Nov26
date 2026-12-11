'use client';

import { useState, type FormEvent } from 'react';
import { catalogue, formatCivilClock, type Locale } from '@bhava360/i18n';
import { Button, Card, Sheet } from '@bhava360/ui';
import { SelectField } from '../more/me/birth-fields';
import { PlaceSearchSheet } from '../more/me/place-picker';
import type { PlaceSelection } from '../more/me/place-picker';
import { TimeChoiceSheet, type TimeChoice } from '../more/me/time-choice-sheet';
import { ConsumerError, consumer } from '../signin/consumer';
import { useOffline } from './use-offline';
import { OnboardingHeader, onboardingCopy } from './onboarding-views';

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

export function BirthDetails({ locale, back, next }: { locale: Locale; back: string; next: string }) {
  const c = catalogue(locale), t = onboardingCopy(locale);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [hour = '', minute = '00'] = time.split(':');
  const [unknown, setUnknown] = useState(false);
  const [place, setPlace] = useState<{ label: string; selection: PlaceSelection }>();
  const [sheet, setSheet] = useState<'place' | 'help' | 'choice'>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const offline = useOffline();
  const [created, setCreated] = useState<string>();
  const ready = Boolean(name.trim() && date && (unknown || time) && place);

  async function save(choice?: TimeChoice) {
    if (!ready || !place || pending || offline) return;
    setPending(true);
    setError('');
    try {
      const profile = created ? { id: created } : await consumer<{ id: string }>(locale, 'profiles', {
        body: {
          display_name: name.trim(), relation: 'self', local_date: date,
          local_time: unknown ? '12:00' : time, time_precision: unknown ? 'unknown' : 'known',
          ...place.selection, ...(choice && { disambiguation: choice }),
        },
      });
      setCreated(profile.id);
      setSheet(undefined);
      await consumer(locale, 'profiles/' + encodeURIComponent(profile.id) + '/switch', { body: {} });
      location.assign(next);
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.key === 'chooseTime') setSheet('choice');
      else {
        setSheet(undefined);
        setError((failure instanceof ConsumerError && failure.message) || c.unavailable);
      }
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  return <>
    <OnboardingHeader title={t('birth-details.title')} back={back} backLabel={c.dsBack} />
    {!unknown && <p>{t('birth-details.1')}</p>}
    <form className="onboarding-flow" onSubmit={submit}>
      <fieldset className="onboarding-fields" disabled={pending || Boolean(created)}>
        <label className="onboarding-field">{c.dsName}
          <input autoComplete="name" value={name} maxLength={120} onChange={event => setName(event.target.value)} required />
        </label>
        <label className="onboarding-field">{c.peopleBirthDate}
          <input type="date" value={date} onChange={event => setDate(event.target.value)} required />
        </label>
        {locale === 'en' || unknown ? <label className="onboarding-field">{c.peopleBirthTime}
          {unknown ? <input value={t('birth-details-time-not-known.1')} disabled /> :
            <input type="time" value={time} onChange={event => setTime(event.target.value)} required />}
        </label> : <fieldset className="people-birth-fieldset">
          <legend>{c.peopleBirthTime}</legend>
          <div className="people-three">
            <SelectField label={c.peopleHour} value={hour} values={hours}
              display={value => formatCivilClock(locale, Number(value), '')}
              onChange={value => setTime(value ? value + ':' + minute : '')} />
            <SelectField label={c.peopleMinute} value={hour ? minute : ''} values={minutes} disabled={!hour}
              onChange={value => setTime(hour + ':' + (value || '00'))} />
          </div>
        </fieldset>}
        {unknown && <small>{t('birth-details-time-not-known.2')}</small>}
        <div className="onboarding-field">
          <label htmlFor="birth-place-button">{c.peopleBirthPlace}</label>
          <Button id="birth-place-button" variant="ghost" onClick={() => setSheet('place')}>
            {place?.label ?? t('place-search.1')}
          </Button>
        </div>
        <label className="onboarding-option"><input type="checkbox" role="switch" checked={unknown}
          onChange={event => setUnknown(event.target.checked)} />
          <span>{t('birth-details.3')}{!unknown && <small>{t('birth-details.4')}</small>}</span>
        </label>
        {unknown ? <>
          <Card title={t('birth-details-time-not-known.5')}><p>{t('birth-details-time-not-known.6')}</p></Card>
          <button className="onboarding-text-button" type="button" onClick={() => setSheet('help')}>
            {t('birth-details-time-not-known.7')}
          </button>
        </> : <small>{t('birth-details.5')}</small>}
      </fieldset>
      {offline && <p role="status">{c.offlineBody}</p>}
      {error && <p role="alert">{error}</p>}
      <footer className="onboarding-actions">
        <Button type="submit" loading={pending} disabled={!ready || offline}>{t('birth-details.6')}</Button>
        {!unknown && <p className="onboarding-small">{t('birth-details.7')}</p>}
      </footer>
    </form>
    {sheet === 'place' && <PlaceSearchSheet locale={locale} onClose={() => setSheet(undefined)}
      onSelect={(label, selection) => { setPlace({ label, selection }); setSheet(undefined); }} />}
    {sheet === 'help' && <Sheet open title={t('birth-time-help.title')} closeLabel={c.closeSheet} onClose={() => setSheet(undefined)}>
      <ul>{(['birth-time-help.1', 'birth-time-help.2', 'birth-time-help.3'] as const)
        .map(key => <li key={key}>{t(key)}</li>)}</ul>
      <p>{t('birth-time-help.4')}</p>
      <Button onClick={() => setSheet(undefined)}>{t('birth-time-help.5')}</Button>
    </Sheet>}
    {sheet === 'choice' && <TimeChoiceSheet locale={locale} time={time} pending={pending} disabled={offline}
      onClose={() => setSheet(undefined)} onConfirm={save} />}
  </>;
}
