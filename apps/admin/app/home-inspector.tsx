'use client';

import { useEffect, useState } from 'react';
import { catalogue, homeAreaTopics, type Locale } from '../../../packages/i18n/src';
import { staffRequest } from './operations-data';

type Fixture = { id: string; display_name: string; time_precision: string };
type Result = { headline?: string; trace: string[] };

export function HomeInspector({ csrf, locale }: { csrf: string; locale: Locale }) {
  const copy = catalogue(locale);
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [id, setId] = useState('');
  const [date, setDate] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' }).format(new Date()));
  const [time, setTime] = useState('08:40');
  const [area, setArea] = useState('work');
  const [result, setResult] = useState<Result>();
  const [retry, setRetry] = useState(0);
  const [fixtureError, setFixtureError] = useState(false);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [offline, setOffline] = useState(false);
  const fixture = fixtures.find(item => item.id === id);

  useEffect(() => {
    const online = () => setOffline(false);
    const disconnected = () => setOffline(true);
    setOffline(!navigator.onLine);
    window.addEventListener('online', online);
    window.addEventListener('offline', disconnected);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', disconnected);
    };
  }, []);

  useEffect(() => {
    if (offline) return;
    const control = new AbortController();
    setFixtureError(false);
    void staffRequest('fixtures', { signal: control.signal }).then(payload => {
      if (!Array.isArray(payload)) throw new Error('Invalid fixture feed');
      if (control.signal.aborted) return;
      const list = payload as Fixture[];
      setFixtures(list);
      setId(previous => list.some(item => item.id === previous) ? previous : list[0]?.id ?? '');
    }).catch(() => { if (!control.signal.aborted) setFixtureError(true); });
    return () => control.abort();
  }, [offline, retry]);

  useEffect(() => {
    if (offline || !id || !date || !time) {
      setPending(false);
      return;
    }
    const control = new AbortController();
    setResult(undefined);
    setError(false);
    setPending(true);
    void staffRequest('inspector', {
      signal: control.signal, csrf, body: { id, date, time, homeArea: area },
    }).then(payload => {
      if (!control.signal.aborted) setResult(payload as Result);
    }).catch(() => {
      if (!control.signal.aborted) setError(true);
    }).finally(() => {
      if (!control.signal.aborted) setPending(false);
    });
    return () => control.abort();
  }, [area, csrf, date, id, offline, retry, time]);

  const retryButton = <button type="button" className="button" onClick={() => setRetry(value => value + 1)} disabled={offline}>{copy['admin.opsRetry']}</button>;
  return <div className="stack" lang={locale}>
    <section className="card columns cols3">
      <label>{copy['admin.inspectorProfile']}<select name="id" value={id} disabled={offline} onChange={event => { setResult(undefined); setId(event.target.value); }}>
        {fixtures.length === 0 && <option value="">{copy['admin.comingSoon']}</option>}
        {fixtures.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}
      </select></label>
      <div><b>{copy['admin.inspectorMoment']}</b>
        <label>{copy['admin.inspectorDate']}<input type="date" name="date" value={date} disabled={offline} onChange={event => setDate(event.target.value)} /></label>
        <label>{copy['admin.inspectorTime']}<input type="time" name="time" value={time} disabled={offline} onChange={event => setTime(event.target.value)} /></label>
      </div>
      <label>{copy['admin.inspectorArea']}<select name="homeArea" value={area} disabled={offline} onChange={event => setArea(event.target.value)}>
        {Object.keys(homeAreaTopics).map(value => <option key={value} value={value}>
          {value === 'work' ? copy.homeAreaWork : value === 'money' ? copy.homeAreaMoney : value === 'relationships' ? copy.homeAreaRelationships : value}
        </option>)}
      </select></label>
    </section>
    {offline && <p role="status">{copy['admin.opsOffline']}</p>}
    {(fixtureError || error) && <div role="alert">{copy['admin.opsError']} {retryButton}</div>}
    {pending && <p role="status">{copy['admin.opsLoading']}</p>}
    {fixture?.time_precision === 'unknown' && <p role="status">{copy['admin.inspectorUnknown']}</p>}
    <div className="columns cols2">
      <section className="card"><h2>{copy['admin.inspectorInputs']}</h2><p>{fixture?.display_name ?? copy['admin.comingSoon']}</p>
        {result?.headline && <p>{result.headline}</p>}
      </section>
      <section className="card"><h2>{copy['admin.inspectorChain']}</h2>
        {result?.trace?.length ? <ul>{result.trace.map((line, index) => <li key={index}>{line}</li>)}</ul> : <p>{copy['admin.comingSoon']}</p>}
      </section>
    </div>
    <section className="card"><div className="table"><table>
      <thead><tr><th scope="col">{copy['admin.inspectorWindow']}</th><th scope="col">{copy['admin.inspectorFilters']}</th><th scope="col">{copy['admin.inspectorResult']}</th></tr></thead>
    </table></div><p>{copy['admin.comingSoon']}</p></section>
  </div>;
}
