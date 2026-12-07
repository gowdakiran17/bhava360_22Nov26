'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '../../../packages/i18n/src';

type Preview = { to_approve: number; unknown: string[]; already_approved: string[]; preview: string };
type Mode = 'preview' | 'approve' | 'undo';

export function BulkApproval({ csrf, close, locale = 'en' }: { csrf: string; close: () => void; locale?: Locale }) {
  const copy = catalogue(locale);
  const [ids, setIds] = useState('');
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  function changeIds(value: string) {
    setIds(value);
    setPreview(undefined);
    setError('');
    setResult('');
  }

  async function apply(mode: Mode) {
    if (busy || !ids.trim() || !navigator.onLine) return;
    setBusy(true);
    setError('');
    setResult('');
    try {
      const reply = await fetch('/staff/kb/bulk-approve', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': csrf },
        body: JSON.stringify({ mode, ids, ...(mode === 'approve' ? { preview: preview?.preview } : {}) }),
      });
      if (reply.status === 401) {
        window.location.replace('/');
        return;
      }
      if (!reply.ok) throw new Error();
      if (mode === 'preview') setPreview(await reply.json() as Preview);
      else {
        const { approved, restored } = await reply.json() as { approved?: number; restored?: number };
        setPreview(undefined);
        const count = mode === 'approve' ? approved : restored;
        setResult(copy[mode === 'approve' ? 'admin.bulkApprovedResult' : 'admin.bulkRestoredResult']
          .replace('{count}', new Intl.NumberFormat(locale).format(count ?? 0)));
      }
    } catch {
      setPreview(undefined);
      setError(copy['admin.bulkFailed']);
    } finally {
      setBusy(false);
    }
  }

  return <section className="card bulk-approval" aria-labelledby="bulk-title">
    <h2 id="bulk-title">{copy['admin.bulkTitle']}</h2>
    <form onSubmit={event => { event.preventDefault(); void apply('preview'); }}>
      <label htmlFor="bulk-rule-ids">{copy['admin.bulkRuleIds']}</label>
      <p id="bulk-list-format" className="muted">{copy['admin.bulkListFormat']}</p>
      <textarea id="bulk-rule-ids" rows={4} value={ids} disabled={busy} aria-describedby="bulk-list-format"
        onChange={event => changeIds(event.target.value)} />
      <label htmlFor="bulk-file">{copy['admin.bulkUpload']}</label>
      <input id="bulk-file" type="file" accept=".txt,text/plain" disabled={busy} onChange={async event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.txt') || file.size > 200000) {
          setError(copy['admin.bulkFileFailed']);
          return;
        }
        setBusy(true);
        try {
          changeIds(await file.text());
        } catch {
          setError(copy['admin.bulkFileFailed']);
        } finally {
          setBusy(false);
        }
      }} />
      {preview && <div className="bulk-preview" aria-live="polite">
        <ul>{[...new Set(ids.split(/[,\s]+/).filter(Boolean))].filter(id =>
          !preview.unknown.includes(id) && !preview.already_approved.includes(id)).map(id => <li key={id}><code>{id}</code></li>)}</ul>
        <p><b>{copy['admin.bulkToApprove']}</b> {preview.to_approve}</p>
        <p><b>{copy['admin.bulkUnknown']}</b> {preview.unknown.join(', ') || copy['admin.bulkEmpty']}</p>
        <p><b>{copy['admin.bulkAlreadyApproved']}</b> {preview.already_approved.join(', ') || copy['admin.bulkEmpty']}</p>
      </div>}
      {error && <p role="alert">{error}</p>}
      {result && <p role="status">{result}</p>}
      <div className="actions">
        <button type="submit" className="button" disabled={busy || !ids.trim()}>{copy['admin.bulkPreview']}</button>
        {preview && <button type="button" className="button primary" disabled={busy || !preview.to_approve}
          onClick={() => void apply('approve')}>{copy['admin.bulkConfirm']}</button>}
        <button type="button" className="button" disabled={busy || !ids.trim()}
          onClick={() => void apply('undo')}>{copy['admin.bulkUndo']}</button>
        <button type="button" className="button" disabled={busy} onClick={close}>{copy['admin.bulkCancel']}</button>
      </div>
    </form>
    <p className="footnote">{copy['admin.bulkReceipt']}</p>
  </section>;
}
