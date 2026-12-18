import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Card, Chip } from '@bhava360/ui';
import type { HouseResponse } from '../../../../../api/src/consumer/house-check';
import { consumerFetch } from '../../../../lib/consumer-fetch';

const directions = {
  north: 'chartNorth', northeast: 'decisionsNE', east: 'decisionsE', southeast: 'decisionsSE',
  south: 'chartSouth', southwest: 'decisionsSW', west: 'decisionsW', northwest: 'decisionsNW',
} as const;

export function HouseCheck({ locale, profileId }: { locale: Locale; profileId: string }) {
  const c = catalogue(locale);
  const [facing, setFacing] = useState<keyof typeof directions>();
  const [result, setResult] = useState<HouseResponse>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [number, setNumber] = useState('');
  const [month, setMonth] = useState('');
  async function submit() {
    if (busy || !facing || !month || !/[1-9]/.test(number)) return;
    setBusy(true);
    setError(false);
    try {
      const response = await consumerFetch('decisions?lang=' + locale, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'house', profileId, facing, number, month }),
      }, locale);
      if (!response.ok) throw new Error();
      const data: HouseResponse = await response.json();
      if (data.profileId !== profileId) throw new Error();
      setResult(data);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (result && facing) {
    const query = new URLSearchParams({ lang: locale, activity: 'griha-pravesha', from: result.from, to: result.to });
    return <div className="decisions-cards" aria-live="polite">
      <Card title={c.planningHouseResult}>
        <h2>{c.planningHouseDoor} · {c[directions[facing]]}</h2>
        <p>{result.entrance}</p><p>{result.observation}</p>
        {result.numberReading && <><h2>{c.decisionsHouseNumber}</h2><p>{result.numberReading}</p></>}
      </Card>
      <Card title={c.planningHouseDates}>
        <p>{new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(result.from))}</p>
        <a className="decisions-action" href={'/planning/dates/results?' + query}>{c.decisionsFind}</a>
      </Card>
      <small>{c.planningHouseNote}</small>
      <button className="decisions-action" onClick={() => setResult(undefined)}>{c.houseAgain}</button>
    </div>;
  }
  return <form className="decisions-cards" onSubmit={event => { event.preventDefault(); void submit(); }}>
    <Card title={c.planningHouseDoor}>
      <div className="decisions-actions">
        {(Object.keys(directions) as (keyof typeof directions)[]).map(direction =>
          <Chip key={direction} disabled={busy} selected={direction === facing}
            onClick={() => setFacing(direction)}>{c[directions[direction]]}</Chip>)}
      </div>
    </Card>
    <label className="decisions-field">{c.decisionsHouseNumber}
      <input disabled={busy} value={number} onChange={event => setNumber(event.target.value)}
        maxLength={24} inputMode="numeric" pattern="[0-9]*[1-9][0-9]*" required autoComplete="off" />
      <small>{c.houseNumberHint}</small>
    </label>
    <label className="decisions-field">{c.planningHouseMonth}
      <input type="month" value={month} disabled={busy} required onChange={event => setMonth(event.target.value)} />
    </label>
    {error && <p role="alert">{c.homeLiveError}</p>}
    <button className="decisions-action decisions-primary" disabled={busy || !facing}>
      {busy ? c.loadingContent : c.planningHouseSubmit}
    </button>
  </form>;
}
