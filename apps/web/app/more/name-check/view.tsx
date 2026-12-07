'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { SegmentedControl } from '@bhava360/ui';
import { ToolsShell, toolsHref } from '../tools-shell';

export type NameType = 'person' | 'business';
export type NameDisplay = { name: string; label?: string; soundLine?: string; numberLine?: string; needsBirthTime?: boolean };

export function NameCheck({ locale, entry, result, onCheck, busy, offline, error, action, preview }: {
  locale: Locale; entry?: string; result?: NameDisplay; onCheck: (entry: string, type: NameType) => void;
  busy?: boolean; offline?: boolean; error?: string; action?: ReactNode; preview?: string;
}) {
  const c = catalogue(locale);
  const [type, setType] = useState<NameType>('person');
  const [name, setName] = useState(entry ?? '');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim()) onCheck(name.trim(), type);
  }
  return <ToolsShell title={c.toolsNameCheck} locale={locale} back="/more" action={action}>
    {offline && <p role="status">{c.offlineTitle}</p>}
    <form className="tools-result" onSubmit={submit}>
      <SegmentedControl label={c.toolsNameCheck} value={type} onChange={setType}
        options={[{ key: 'person', label: c.toolsPerson }, { key: 'business', label: c.homeV14ChipBusiness }]} />
      <label className="tools-name-input">{c.dsName}
        <input value={name} maxLength={80} required onChange={event => setName(event.target.value)} />
      </label>
      {preview && <p>{c.toolsSpellingPreview.replace('{spelling}', preview)}</p>}
      <button className="button primary" disabled={busy || offline}>{c.toolsNameCheck}</button>
    </form>
    <section className="tools-result" aria-live="polite" aria-busy={busy}>
      <h2>{result?.name ?? c.dsName}</h2>
      {error && <p role="alert">{error}</p>}
      {result?.label && <strong>{result.label}</strong>}
      {result?.soundLine && <p>{result.soundLine}</p>}
      {result?.numberLine && <p>{result.numberLine}</p>}
      {result?.needsBirthTime && <a href={toolsHref('/more/me', locale)}>{c.homeV13AddTime}</a>}
      {!result && !error && <p>{c.comingSoon}</p>}
    </section>
    <p className="more-description">{c.toolsNameFooter}</p>
  </ToolsShell>;
}
