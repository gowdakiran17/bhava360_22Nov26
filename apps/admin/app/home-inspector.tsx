'use client';

import { useEffect, useState } from 'react';
import { homeAreaTopics } from '../../../packages/i18n/src';

type Fixture = { id: string; display_name: string };
type Result = { headline?: string; trace: string[] };

export function HomeInspector({ csrf }: { csrf: string }) {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const control = new AbortController();
    void fetch('/staff/fixtures', { cache: 'no-store', signal: control.signal }).then(async response => {
      if (!response.ok) throw new Error('Fixture lookup failed');
      setFixtures(await response.json());
    }).catch(() => { if (!control.signal.aborted) setError(true); });
    return () => control.abort();
  }, []);

  return <section className="card" aria-labelledby="home-v14-inspector">
    <h2 id="home-v14-inspector">Home v14 technical preview</h2>
    <form className="inspector-fields" onSubmit={event => {
      event.preventDefault();
      setError(false);
      setResult(undefined);
      setPending(true);
      const fields = new FormData(event.currentTarget);
      void fetch('/staff/inspector', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': csrf },
        body: JSON.stringify(Object.fromEntries(fields)),
      }).then(async response => {
        if (!response.ok) throw new Error('Inspection failed');
        setResult(await response.json());
      }).catch(() => setError(true)).finally(() => setPending(false));
    }}>
      <label>Fixture <select name="id" required>
        {fixtures.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}
      </select></label>
      <label>Date <input type="date" name="date" defaultValue="2026-12-07" required /></label>
      <label>Local time <input type="time" name="time" defaultValue="08:40" required /></label>
      <label>Area <select name="homeArea">{Object.keys(homeAreaTopics).map(area =>
        <option key={area}>{area}</option>)}</select></label>
      <button className="button primary" type="submit" disabled={pending || !fixtures.length}>Inspect Home</button>
    </form>
    {error && <p role="alert">The Home inspection couldn’t load.</p>}
    {result && <>
      {result.headline && <p>{result.headline}</p>}
      <div className="home-inspector-trace">
        <strong>Testers and admins only</strong>
        <ul>{result.trace.map(line => <li key={line}>{line}</li>)}</ul>
      </div>
    </>}
  </section>;
}
