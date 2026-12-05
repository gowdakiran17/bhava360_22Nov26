import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, type GlyphName } from '@bhava360/ui';
import type { DecisionKind, DecisionResponse, NumberResult } from '../../../../api/src/consumer/decisions';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { addSaved, listSaved, savedChangeEvent, type SavedItems } from '../../saved/store';

type Copy = ReturnType<typeof catalogue>;
const bandCopy = { supportive: 'supportive', steady: 'steady', 'take-care': 'takeCare' } as const;
const bandStyle = { supportive: 'Good', steady: 'Neutral', 'take-care': 'Different' } as const;
const bands = ['supportive', 'steady', 'take-care'] as const;

const dated = [
  ['decisionsGriha', 'nav-home', 'health', 'griha-pravesha'],
  ['datesGoldBuying', 'coin', 'inner', 'purchase'],
] as const;

function Icon({ name, tone }: { name: GlyphName; tone?: string }) {
  return <span className="decisions-icon" data-tint={tone}><GlyphIcon name={name} size={19} /></span>;
}

function Badge({ band, c }: { band: keyof typeof bandCopy; c: Copy }) {
  return <span className="decisions-badge" data-tone={bandStyle[band]}>{c[bandCopy[band]]}</span>;
}

function Hero({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <section className="decisions-panel decisions-hero">
    <p className="decisions-kicker">{label}</p>
    <h2>{title}</h2>
    {children}
  </section>;
}

export function Hub({ locale, href, datesHref, access, profileId }: {
  locale: Locale; href: (path: string) => string; datesHref: (activity: string) => string;
  access?: string; profileId: string | null;
}) {
  const c = catalogue(locale);
  const [recent, setRecent] = useState<SavedItems['decision'][]>([]);
  useEffect(() => {
    const refresh = () => setRecent(profileId ? listSaved('decision', profileId) : []);
    refresh();
    window.addEventListener(savedChangeEvent, refresh);
    return () => window.removeEventListener(savedChangeEvent, refresh);
  }, [profileId]);

  function tile(name: string, detail: string, icon: GlyphName, tint: string, path: string) {
    return <a className="decisions-tile" key={path} data-tint={tint} href={path}>
      <Icon name={icon} /><strong>{name}</strong><span>{detail}</span>
    </a>;
  }
  return <>
    <Hero label={c.decisionsBefore} title={c.decisionsIntro}>
      <p>{decisionsPremiumCatalogue(locale).dpIntro}</p>
      <div className="decisions-legend">{bands.map(band => <Badge key={band} band={band} c={c} />)}</div>
    </Hero>
    {access === 'enabled' && <section className="decisions-section">
      <h2>{c.decisionsDaily}</h2>
      <div className="decisions-tiles">
        {tile(c.decisionsVehicle, c.decisionsVehicleCopy, 'car', 'work', href('/planning/decisions/vehicle'))}
        {tile(c.decisionsMobile, c.decisionsMobileCopy, 'phone', 'love', href('/planning/decisions/mobile'))}
      </div>
    </section>}
    <section className="decisions-section">
      <h2>{c.decisionsDates}</h2>
      <div className="decisions-tiles">
        {tile(decisionsPremiumCatalogue(locale).dpVehicleDates, c.decisionsOpens, 'car', 'work', datesHref('vehicle-purchase'))}
        {dated.map(([key, icon, tint, activity]) => tile(c[key], c.decisionsOpens, icon, tint, datesHref(activity)))}
      </div>
    </section>
    <section className="decisions-section">
      <h2>{c.decisionsMore}</h2>
      <div className="decisions-tiles">
        {tile(c.decisionsJob, c.decisionsOpens, 'work', 'work', datesHref('joining-job'))}
        {tile(c.decisionsMarriage, c.decisionsMarriageCopy, 'rings', 'love', href('/more/compatibility'))}
      </div>
    </section>
    {access === 'enabled' && recent.length > 0 && <section className="decisions-section">
      <h2>{c.decisionsRecent}</h2>
      {recent.map(item => <article className="decisions-panel decisions-row" key={item.id}>
        <Icon name={item.check === 'mobile' ? 'phone' : 'car'} tone="family" />
        <span><strong>{c[item.check === 'mobile' ? 'decisionsMobile' : 'decisionsVehicle']}</strong><small>{item.title}</small></span>
        <Badge band={item.band} c={c} />
      </article>)}
    </section>}
  </>;
}

export function NumberCheck({ locale, kind, profileId }: { locale: Locale; kind: DecisionKind; profileId: string }) {
  const c = catalogue(locale);
  const copy = decisionsPremiumCatalogue(locale);
  const mobile = kind === 'mobile';
  const inputHelp = mobile ? copy.dpMobileInput : copy.dpVehicleInput;
  const [entries, setEntries] = useState(['']);
  const [results, setResults] = useState<NumberResult[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(next: string[]) {
    setEntries(next);
    setResults([]);
    setSaved([]);
    setError('');
  }
  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResults([]);
    setSaved([]);
    try {
      const response = await consumerFetch('decisions?lang=' + locale, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, entries, profileId }),
      });
      if (!response.ok) {
        setError(response.status === 400 ? inputHelp : c.homeLiveError);
        return;
      }
      const result: DecisionResponse = await response.json();
      if (result.profileId !== profileId || !result.results) {
        setError(copy.dpReview);
        return;
      }
      setResults(result.results);
    } catch {
      setError(c.homeLiveError);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form className="decisions-section" onSubmit={check}>
      <p>{inputHelp}</p>
      {entries.map((entry, index) => <div className="decisions-field decisions-number" key={index}>
        <label><small>{copy.dpEntry} {entries.length > 1 && index + 1}</small>
          <input required maxLength={24} autoComplete="off" inputMode={mobile ? 'tel' : 'text'}
            disabled={busy} value={entry} onChange={event => update(entries.map((value, i) => i === index ? event.target.value : value))} />
        </label>
        {entries.length > 1 && <button type="button" className="decisions-action" aria-label={copy.dpRemoveEntry}
          disabled={busy} onClick={() => update(entries.filter((_, i) => i !== index))}>
          <span aria-hidden="true">×</span>
        </button>}
      </div>)}
      <div className="decisions-actions">
        <button className="decisions-action decisions-primary" disabled={busy}>{copy.dpCheck}</button>
        {entries.length < 3 && <button type="button" className="decisions-action" disabled={busy}
          onClick={() => update([...entries, ''])}>{copy.dpAddEntry}</button>}
      </div>
    </form>
    {error && <p role="status">{error}</p>}
    {results.map((item, index) => {
      if ('message' in item) return <section key={index} className="decisions-panel decisions-section">
        {entries.length > 1 && <h2>{copy.dpEntry} {index + 1}</h2>}
        <p>{item.message}</p>
      </section>;
      const suffix = entries[index].replace(/[^0-9]/g, '').slice(-4);
      const { band } = item;
      function keep() {
        const ok = addSaved('decision', profileId, {
          id: crypto.randomUUID(), title: '•••• ' + suffix, check: kind, band,
        });
        if (ok) setSaved(previous => [...previous, index]);
        else setError(copy.dpSaveError);
      }
      return <section key={index} className="decisions-verdict decisions-section" data-tone={bandStyle[item.band]}>
        {entries.length > 1 && <p>{copy.dpEntry} {index + 1}</p>}
        <h2>{item.label}</h2>
        <ul>{item.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        <button type="button" className="decisions-action" disabled={saved.includes(index)} onClick={keep}>
          {saved.includes(index) ? copy.dpSaved : c.decisionsSave}
        </button>
      </section>;
    })}
  </>;
}

export function Orb() {
  return <span className="decisions-orb" aria-hidden="true" />;
}
