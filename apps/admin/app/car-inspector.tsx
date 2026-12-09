'use client';

import { useState } from 'react';
import { brandsCatalogue } from '../../../packages/i18n/src/brands';

type Fixture = { id: string; display_name: string };

export function CarInspector({ csrf, brands }: {
  csrf: string; brands: readonly { slug: string; name: string }[];
}) {
  const { text } = brandsCatalogue('en');
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [comfortTrace, setComfortTrace] = useState<string[]>([]);
  const [trace, setTrace] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'ready'>('idle');
  return <details className="card" onToggle={async event => {
    if (!event.currentTarget.open || fixtures.length) return;
    setStatus('loading');
    try {
      const response = await fetch('/staff/fixtures', { cache: 'no-store' });
      if (!response.ok) throw new Error('Fixture lookup failed');
      setFixtures(await response.json());
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }}>
    <summary>{text('brandsAdminOnly')} · {text('brandsHowWorked')}</summary>
    <form className="inspector-fields" onSubmit={async event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      setTrace([]);
      setComfortTrace([]);
      setStatus('loading');
      try {
        const response = await fetch('/staff/inspector', {
          method: 'POST', cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': csrf },
          body: JSON.stringify(Object.fromEntries(fields)),
        });
        if (!response.ok) throw new Error('Inspection failed');
        const result: { trace: string[]; comfortTrace?: string[] } = await response.json();
        setTrace(result.trace);
        setComfortTrace(result.comfortTrace ?? []);
        setStatus('ready');
      } catch {
        setStatus('error');
      }
    }}>
      <label>Fixture <select name="id" required>
        {fixtures.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}
      </select></label>
      <label>Manufacturer <select name="carBrand" defaultValue="toyota">
        {brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name}</option>)}
      </select></label>
      <button className="button primary" type="submit" disabled={status === 'loading' || !fixtures.length}>Inspect activation</button>
    </form>
    {status === 'error' && <p role="alert">The car inspection couldn’t load.</p>}
    {comfortTrace.length > 0 && <details>
      <summary>{text('brandsV3ComfortAdmin')}</summary>
      <ul>{comfortTrace.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </details>}
    {trace.length > 0 && <ul aria-live="polite">{trace.map(line => <li key={line}>{line}</li>)}</ul>}
  </details>;
}
