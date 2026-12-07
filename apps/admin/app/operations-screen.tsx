'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '../../../packages/i18n/src';
import { allowed, roles, type Action } from '../../api/src/staff/policy';
import { mapOperationRows, operationFeeds, record, records, staffRequest, string } from './operations-data';
import { OperationView } from './operations-view';
import type { OperationScreen } from './operations-routes';

type Session = { csrf: string; role: string };
type FormAction = 'copy' | 'remedies/edit' | 'notifications/edit' | 'notifications/broadcast' | 'requests/intake' | 'requests/complete' | 'staff/role' | 'testers';

export function OperationsScreen({ screen, session, locale }: { screen: OperationScreen; session: Session; locale: Locale }) {
  const copy = catalogue(locale);
  const can = (action: Action) => allowed(action, session.role);
  const endpoint = operationFeeds[screen];
  const authorized = can(endpoint);
  const [feed, setFeed] = useState<unknown>();
  const [jobs, setJobs] = useState<ReturnType<typeof records>>([]);
  const [revision, refresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'success' | 'error'>();
  const [reviewLocale, setReviewLocale] = useState<'kn' | 'hi'>('kn');
  const [selection, select] = useState('');
  const [form, setForm] = useState<FormAction>();
  const [codes, setCodes] = useState<string[]>([]);

  useEffect(() => {
    const online = () => { setOffline(false); refresh(value => value + 1); };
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
    if (!authorized || offline) return;
    const controller = new AbortController();
    setFailed(false);
    void staffRequest(endpoint, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setFeed(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    if (screen === 'staff' && allowed('jobs', session.role))
      void staffRequest('jobs', { signal: controller.signal }).then(value => {
        if (!controller.signal.aborted) setJobs(records(value));
      }).catch(() => {});
    return () => controller.abort();
  }, [authorized, endpoint, offline, revision, screen, session.role]);

  const rows = mapOperationRows(screen, feed, locale, reviewLocale);
  const selected = rows.find(row => row.id === selection)?.item;
  const id = string(selected?.id);
  const blocked = offline || busy;
  const requireSelection = blocked || !selected;
  const failedJob = jobs.find(job => job.status === 'failed');

  async function mutate(action: Action, body: object, onResult?: (value: unknown) => void) {
    if (blocked || !allowed(action, session.role)) return;
    setBusy(true);
    setResult(undefined);
    try {
      const value = await staffRequest(action, { csrf: session.csrf, body });
      onResult?.(value);
      setResult('success');
      setForm(undefined);
      refresh(value => value + 1);
    } catch {
      setResult('error');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const entry = selected?.entry;
    const option = selected?.key;
    switch (form) {
      case 'copy':
        if (selected?.i18n_key) void mutate(form, { ...fields, key: selected.i18n_key, locale: reviewLocale });
        else if (selected?.entry_id) void mutate(form, { ...fields, entry: selected.entry_id, locale: reviewLocale });
        break;
      case 'remedies/edit':
        if (entry) void mutate(form, { ...fields, entry, option });
        break;
      case 'notifications/edit':
        if (selected?.template_key) void mutate(form, { ...fields, key: selected.template_key });
        break;
      case 'notifications/broadcast':
      case 'requests/complete':
        if (id) void mutate(form, { ...fields, id });
        break;
      case 'staff/role':
        if (id) void mutate(form, { ...fields, id }, value => {
          showCredential(record(value).initial_password);
        });
        break;
      case 'testers':
      case 'requests/intake':
        void mutate(form, fields, value => showCredential(record(value).initial_password));
        break;
    }
  }

  function showCredential(value: unknown) {
    if (typeof value === 'string') setCodes([value]);
  }

  function button(action: Action, label: keyof typeof copy, disabled: boolean, handler: () => void) {
    return can(action) && <button className="button" type="button" disabled={disabled} onClick={handler}>{copy[label]}</button>;
  }

  const actions = authorized && <div className="actions">
    {screen === 'native' && <>
      {button('native/review', 'admin.opsApprove', requireSelection || selected?.state !== 'pending',
        () => void mutate('native/review', { id, state: 'approved' }))}
      {button('copy', 'admin.opsSuggest', requireSelection || !selected?.i18n_key || !Object.hasOwn(catalogue('en'), string(selected.i18n_key)), () => setForm('copy'))}
    </>}
    {screen === 'remedies' && <>
      {button('remedies/review', 'admin.opsReview', requireSelection, () => void mutate('remedies/review', { entry: selected?.entry, option: selected?.key }))}
      {button('remedies/edit', 'admin.opsEdit', requireSelection, () => setForm('remedies/edit'))}
    </>}
    {screen === 'notifications' && <>
      {button('notifications/edit', 'admin.opsEdit', requireSelection || !selected?.template_key, () => setForm('notifications/edit'))}
      {button('notifications/test', 'admin.opsSendTest', requireSelection || !id, () => void mutate('notifications/test', { id }))}
      {button('notifications/broadcast', 'admin.opsBroadcast', requireSelection || !id, () => setForm('notifications/broadcast'))}
    </>}
    {screen === 'payments' && <>
      {button('payments/test', 'admin.opsTestPayment', blocked, () => void mutate('payments/test', {}))}
      {button('payments/live', 'admin.opsLive', true, () => {})}
    </>}
    {screen === 'requests' && <>
      {button('requests/intake', 'admin.opsIntake', blocked, () => setForm('requests/intake'))}
      {button('requests/export', 'admin.opsExportList', requireSelection || selected?.kind !== 'export', () => void mutate('requests/export', { id }, value => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'data-request.json';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }))}
      {button('requests/complete', 'admin.opsComplete', requireSelection || selected?.kind !== 'delete' || selected.status !== 'pending', () => setForm('requests/complete'))}
    </>}
    {screen === 'staff' && <>
      {button('staff/role', 'admin.opsRole', requireSelection || (selected?.role === 'owner' && session.role !== 'owner'), () => setForm('staff/role'))}
      {button('testers', 'admin.opsProvision', blocked, () => { setCodes([]); setForm('testers'); })}
      {button('jobs/retry', 'admin.opsRetryJob', blocked || !failedJob, () => void mutate('jobs/retry', { id: failedJob?.id }))}
      {button('recovery/rotate', 'admin.opsRecovery', blocked, () => {
        if (window.confirm(copy['admin.opsConfirm'])) void mutate('recovery/rotate', {}, value => {
          const recovery = record(value).recovery_codes;
          setCodes(Array.isArray(recovery) ? recovery.filter((code): code is string => typeof code === 'string') : []);
        });
      })}
    </>}
  </div>;

  const notice = !authorized ? <p role="status">{copy['admin.opsForbidden']}</p> :
    failed ? <div role="alert"><p>{copy['admin.opsError']}</p><button className="button" disabled={offline} onClick={() => refresh(value => value + 1)}>{copy['admin.opsRetry']}</button></div> :
    feed === undefined && !offline ? <p className="skeleton" role="status">{copy['admin.opsLoading']}</p> : undefined;

  return <div lang={locale}>
    {offline && <p role="status">{copy['admin.opsOffline']}</p>}
    <OperationView screen={screen} locale={locale} notice={notice} actions={actions}
      tools={screen === 'native' && <div className="pills">{(['kn', 'hi'] as const).map(language =>
        <button type="button" className="pill" key={language} aria-pressed={reviewLocale === language}
          onClick={() => { setReviewLocale(language); select(''); setForm(undefined); }}>
          {copy[language === 'kn' ? 'admin.opsKannada' : 'admin.opsHindi']}
        </button>)}</div>}
      section={jobs.length > 0 ? <dl>{jobs.map(job => <div className="list-row" key={string(job.id)}><dt>{string(job.id)}</dt><dd>{string(job.status)}</dd></div>)}</dl> : undefined}
      rows={rows.map(row => ({ id: row.id, cells: row.cells.map((value, column) => {
        if (column === 0 && screen !== 'payments') return <button type="button" className="row-button" aria-pressed={selection === row.id}
          onClick={() => { select(row.id); setForm(undefined); }}>{value}</button>;
        if (column === row.cells.length - 1 && row.tone) return <span className={'pill ' + row.tone}>{value}</span>;
        return <span lang={screen === 'native' && column === 2 ? reviewLocale : undefined}>{value}</span>;
      }) }))} />
    {form && <form className="card section" onSubmit={submit}>
      {['copy', 'remedies/edit', 'notifications/edit'].some(action => action === form) &&
        <label>{copy['admin.opsDraft']}<textarea name="text" required /></label>}
      {['remedies/edit', 'notifications/edit', 'staff/role'].some(action => action === form) &&
        <label>{copy['admin.opsLanguages']}<select name="locale" defaultValue={selected?.assigned_locale === 'hi' ? 'hi' : 'kn'}>
          {form !== 'staff/role' && <option value="en">{copy['admin.opsEnglish']}</option>}
          <option value="kn">{copy['admin.opsKannada']}</option><option value="hi">{copy['admin.opsHindi']}</option>
        </select></label>}
      {(form === 'notifications/broadcast' || (form === 'requests/complete' && session.role !== 'owner')) &&
        <label>{copy['admin.opsApproval']}<input name="approval" required /></label>}
      {form === 'staff/role' && <label>{copy['admin.opsRole']}<select name="role" defaultValue={string(selected?.role)}>
        {roles.filter(role => (role !== 'owner' || session.role === 'owner') && (role !== 'tester' || selected?.role === 'tester'))
          .map(role => <option key={role}>{role}</option>)}
      </select></label>}
      {form === 'requests/intake' && <>
        <label>{copy['admin.opsUser']}<input name="user_id" required /></label>
        <label>{copy['admin.opsType']}<select name="kind"><option value="export">{copy['admin.opsExport']}</option><option value="delete">{copy['admin.opsDelete']}</option></select></label>
      </>}
      {form === 'testers' && <>
        <label>{copy['admin.staffEmail']}<input type="email" name="email" required /></label>
        <label>{copy['admin.opsUser']}<input name="fixture_user_id" required /></label>
      </>}
      <div className="actions">
        <button className="button primary" disabled={blocked}>{copy['admin.opsSubmit']}</button>
        <button type="button" className="button" onClick={() => setForm(undefined)}>{copy['admin.opsClose']}</button>
      </div>
    </form>}
    {result && <p role={result === 'error' ? 'alert' : 'status'}>{copy[result === 'error' ? 'admin.opsActionError' : 'admin.opsSaved']}</p>}
    {codes.length > 0 && <section className="card section"><ul className="credential-list">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
      <button type="button" className="button" onClick={() => setCodes([])}>{copy['admin.opsClose']}</button></section>}
  </div>;
}
