'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { brandsCatalogue } from '../../../packages/i18n/src/brands';
import { catalogue, type Locale } from '../../../packages/i18n/src';
import { Icon } from '../../../packages/ui/src/icons';
import * as data from './fixtures';
import { CarInspector } from './car-inspector';
import { HomeInspector } from './home-inspector';
import { BulkApproval } from './bulk-approval';
import { SignIn } from './sign-in';
import { staffCopy } from './staff-copy';
import { operationLayouts } from './operations-view';
import { operationScreens } from './operations-routes';
import { OperationsScreen } from './operations-screen';
import { auditAreas, dashboardCounts, mapAuditRows, operationFeeds, record, records, staffDate, staffRequest, string } from './operations-data';
import { allowed, type Action } from '../../api/src/staff/policy';

type StaffSession = { role: string; csrf: string };

const copy = catalogue('en');
const NoticeContext = createContext(0);

const groups = [
  ['admin.portalOverview', ['dashboard', 'admin.dashboard', 'chart'], ['users', 'admin.users', 'users']],
  ['admin.portalPredictions', ['inspector', 'admin.inspector', 'inspect'], ['ask', 'admin.ask', 'ask']],
  ['admin.portalContent', ['kb', 'admin.kb', 'book'], ['brands', 'admin.brands', 'home']],
  ['admin.portalSystem', ['flags', 'admin.flags', 'flag'], ['audit', 'admin.audit', 'audit']],
] as const;

const lineIcons = {
  users: 'M10 17v-2a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v2m16 0v-2a3 3 0 0 0-3-3M6 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5m8 0a2.5 2.5 0 0 1 0 5',
  inspect: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2m4.3 10.3 5 5M8 5v6M5 8h6',
  book: 'M4 3h12v14H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2m-2 12a2 2 0 0 1 2-2h11',
  flag: 'M4 17V3h10l-2 3 2 3H4',
  audit: 'M3 3h14v14H3zM6 7h8m-8 3h8m-8 3h5',
} as const;

function NavIcon({ name }: { name: typeof groups[number][1 | 2][2] }) {
  if (name === 'chart' || name === 'ask' || name === 'home') return <Icon name={name} size={16} />;
  return <svg aria-hidden width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={lineIcons[name]} /></svg>;
}

function Pill({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={'pill ' + tone}>{children}</span>;
}

function Brand({ locale = 'en' }: { locale?: Locale }) {
  return <div className="brand"><span className="logo" aria-hidden>✧</span><div><strong>Bhava<span>360</span></strong><div className="eyebrow">{catalogue(locale)['admin.portalTitle']}</div></div></div>;
}

function Heading({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return <header className="heading">{aside && <div className="heading-aside">{aside}</div>}<h1>{title}</h1><p>{children}</p></header>;
}

function Button({ children, onClick, tone = '', wide = false }: { children: ReactNode; onClick: () => void; tone?: string; wide?: boolean }) {
  return <button type="button" onClick={onClick} className={['button', tone, wide && 'wide'].filter(Boolean).join(' ')}>{children}</button>;
}

function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return <div className="table"><table><thead><tr>{headers.map(header => <th key={header} scope="col">{header}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, col) => <td key={col}>{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}

function Filters({ options, selected, select, tones = {} }: { options: string[]; selected: string; select: (value: string) => void; tones?: Record<string, string> }) {
  return <div className="pills" role="group" aria-label="Filters">{options.map(option =>
    <button type="button" key={option} aria-pressed={option === selected} className={'pill ' + (tones[option] ?? (option === selected ? 'plum' : ''))} onClick={() => select(option)}>{option}</button>
  )}</div>;
}

function Person({ name, detail, children }: { name: string; detail: string; children?: ReactNode }) {
  return <div className="person"><span className="avatar" aria-hidden>{name[0]}</span><div><strong>{name}</strong><small>{detail}</small></div>{children}</div>;
}

function PanelTitle({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="panel-title"><h2>{title}</h2>{children && <small>{children}</small>}</div>;
}

function Settings({ items }: { items: string[][] }) {
  return <dl className="settings">{items.map(([label, value, note]) => <div key={label}><dt className="eyebrow">{label}</dt><dd><b>{value}</b><small>{note}</small></dd></div>)}</dl>;
}

function Drawer({ title, subtitle, children, close, locale = 'en' }: { title: string; subtitle: string; children: ReactNode; close: () => void; locale?: Locale }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const notice = useContext(NoticeContext);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="drawer-title" onCancel={event => { event.preventDefault(); close(); }}><header className="drawer-head person"><div><h2 id="drawer-title">{title}</h2><small>{subtitle}</small></div><button className="button" onClick={close} aria-label={catalogue(locale)['admin.opsCloseDetails']}>×</button></header><div className="drawer-body">{children}{notice > 0 && <div className="notice" role="status">{copy['admin.comingSoon']}</div>}</div></dialog>;
}

function useStaffRead(action: Action, query = '', enabled = true) {
  const [data, setData] = useState<unknown>();
  const [status, setStatus] = useState<'loading' | 'error' | 'offline' | 'ready'>('loading');
  const [revision, refresh] = useState(0);
  const retry = () => refresh(value => value + 1);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const offline = () => setStatus('offline');
    window.addEventListener('online', retry);
    window.addEventListener('offline', offline);
    if (navigator.onLine) {
      setStatus('loading');
      void staffRequest(action, { signal: controller.signal, query }).then(value => {
        if (controller.signal.aborted) return;
        setData(value);
        setStatus(navigator.onLine ? 'ready' : 'offline');
      }).catch(() => { if (!controller.signal.aborted) setStatus(navigator.onLine ? 'error' : 'offline'); });
    } else offline();
    return () => {
      controller.abort();
      window.removeEventListener('online', retry);
      window.removeEventListener('offline', offline);
    };
  }, [action, query, enabled, revision]);
  return { data, status, retry };
}

function StaffReadStatus({ feed, locale }: { feed: ReturnType<typeof useStaffRead>; locale: Locale }) {
  const labels = catalogue(locale);
  if (feed.status === 'error') return <div role="alert">{labels['admin.opsError']} <button className="button" onClick={feed.retry}>{labels['admin.opsRetry']}</button></div>;
  if (feed.status === 'offline') return <p role="status">{labels['admin.opsOffline']}</p>;
  if (feed.status === 'loading') return <p role="status">{labels['admin.opsLoading']}</p>;
  return null;
}

function Dashboard({ locale }: { locale: Locale }) {
  const feed = useStaffRead('dashboard');
  const values = dashboardCounts(feed.data);
  const labels = catalogue(locale);
  const format = new Intl.NumberFormat(locale);
  const soon = labels['admin.comingSoon'];
  return <>
    <Heading title={labels['admin.dashboard']}>{new Intl.DateTimeFormat(locale, {
      dateStyle: 'full', timeZone: 'Asia/Kolkata',
    }).format(new Date())}</Heading>
    <div className="stack">
      <StaffReadStatus feed={feed} locale={locale} />
      <div className="columns cols4">{([
        ['admin.dashboardActive', values.active, 'admin.dashboardAccounts'],
        ['admin.dashboardAsk', values.questions, 'admin.dashboardToday'],
        ['admin.dashboardKb', values.waiting, 'admin.dashboardReview'],
        ['admin.dashboardErrors', values.errors, 'admin.dashboardWindow'],
      ] as const).map(([label, value, note]) => <section className="card" key={label}><b>{labels[label]}</b>
        {value === undefined ? <p>{soon}</p> : <strong className="metric">{format.format(value)}</strong>}
        <small>{labels[note]}</small>
      </section>)}</div>
      <div className="columns cols2">
        <section className="card"><PanelTitle title={labels['admin.dashboardAttention']} />
          <div className="list-row"><a href="/kb/KB-214">{labels['admin.kbEntry']}</a><small>{values.pending ? labels['admin.dashboardPending'] : soon}</small></div>
          <div className="list-row"><a href="/ask">{labels['admin.dashboardFlagged']}</a><small>{soon}</small></div>
        </section>
        <section className="card"><PanelTitle title={labels['admin.dashboardServices']} />
          {(['admin.dashboardPrediction', 'admin.dashboardWeb', 'admin.dashboardAi', 'admin.dashboardCache'] as const).map(key =>
            <div key={key} className="list-row"><b>{labels[key]}</b><small>{soon}</small></div>)}
        </section>
      </div>
    </div>
  </>;
}

function Users({ session, locale }: { session: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  const authorized = allowed('users', session.role);
  const feed = useStaffRead('users', '', authorized);
  const [selected, setSelected] = useState<Record<string, unknown>>();
  const [filter, setFilter] = useState('all');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const absent = labels['admin.opsUnavailable'];
  const filters = { all: labels['admin.auditAll'], premium: labels['admin.usersPremium'], tester: labels['admin.usersTester'], owner: labels['admin.usersOwner'] };
  const options = Object.entries(filters);
  const rows = records(feed.data).filter(item => filter === 'all' || item.plan === filter || item.role === filter);
  return <>
    <Heading title={labels['admin.users']}>{labels['admin.usersFields']}</Heading>
    <Filters options={Object.values(filters)} selected={filters[filter as keyof typeof filters]}
      select={label => setFilter(options.find(([, value]) => value === label)?.[0] ?? 'all')} />
    <Table headers={(['admin.opsUser', 'admin.usersPhone', 'admin.usersPlan', 'admin.usersProfiles', 'admin.usersLanguage', 'admin.usersLastSeen'] as const).map(key => labels[key])}
      rows={rows.map(user => [<button type="button" className="row-button" onClick={() => { setResult(''); setSelected(user); }}>
        {string(user.display_name, string(user.id, absent))}</button>, labels['admin.usersMasked'],
      string(user.plan, absent), string(user.profile_id, absent), string(user.locale, absent), staffDate(user.last_seen, locale)])} />
    {authorized ? <StaffReadStatus feed={feed} locale={locale} /> : <p>{labels['admin.opsForbidden']}</p>}
    {authorized && feed.status === 'ready' && rows.length === 0 && <p>{labels['admin.comingSoon']}</p>}
    {selected && <Drawer locale={locale} title={string(selected.display_name, string(selected.id, absent))} subtitle={labels['admin.usersMasked']} close={() => setSelected(undefined)}>
      <h2>{labels['admin.usersProfiles']}</h2><p>{string(selected.profile_id, labels['admin.comingSoon'])}</p>
      {allowed('unmask', session.role) && <form onSubmit={event => {
        event.preventDefault();
        if (busy || !navigator.onLine) return;
        const reason = new FormData(event.currentTarget).get('reason');
        setBusy(true);
        setResult('');
        void staffRequest('unmask', { csrf: session.csrf, body: { id: selected.id, field: 'phone', reason } })
          .then(value => setResult(string(record(value).status, labels['admin.opsSaved'])))
          .catch(() => setResult(labels['admin.opsActionError']))
          .finally(() => setBusy(false));
      }}>
        <label>{labels['admin.usersReason']}<textarea name="reason" minLength={8} required /></label>
        <button className="button primary" disabled={busy || feed.status === 'offline'}>{labels['admin.usersUnmask']}</button>
      </form>}
      {result && <p role="status">{result}</p>}
    </Drawer>}
  </>;
}

type CarTechnical = { slug: string; name: string; nakshatra: string; pada: number };

function Brands({ soon, carTechnical, csrf, locale }: { soon: () => void; carTechnical?: readonly CarTechnical[]; csrf?: string; locale: Locale }) {
  const { text } = brandsCatalogue(locale);
  const labels = catalogue(locale);
  const [selected, setSelected] = useState<string[]>();
  const [filter, setFilter] = useState('All');
  const onePlus = selected?.[1] === 'OnePlus';
  return <>
    <Heading title={labels['admin.brands']} aside={<Button onClick={soon}><Icon name="plus" /> {labels['admin.brandsAdd']}</Button>}>{labels['admin.brandsSummary']}</Heading>
    <Filters options={['All', ...(carTechnical ? ['Cars'] : []), 'Mobiles', 'Bikes', 'Laptops', 'TVs & appliances', 'Banks', 'Clothing & shoes', 'Fuel']} selected={filter} select={setFilter} />
    {carTechnical && (filter === 'All' || filter === 'Cars') && <details>
      <summary>{text('brandsCars')} · {text('brandsTechnical')}</summary>
      <Table headers={[text('brandsBrand'), text('brandsNakshatra'), text('brandsPada')]}
        rows={carTechnical.map(({ name, nakshatra, pada }) => [name, nakshatra, pada])} />
    </details>}
    {carTechnical && csrf && (filter === 'All' || filter === 'Cars') && <CarInspector csrf={csrf} brands={carTechnical} locale={locale} />}
    {filter !== 'Cars' && <Table headers={[labels['admin.brandsCategory'], text('brandsBrand'), labels['admin.brandsSyllable'], text('brandsNakshatra'), text('brandsPada'), labels['admin.brandsSign']]} rows={data.brands.filter(([category]) => category !== 'Cars' && (filter === 'All' || filter === category || (category === 'Clothing' && filter === 'Clothing & shoes'))).map(row => {
      const [category, name, syllable, star, pada, sign] = row;
      return [category, <><button className="row-button" onClick={() => setSelected(row)}>{name}</button>{name === 'OnePlus' && <> <Pill tone="plum">{labels['admin.brandsAmbiguous']}</Pill></>}{name === 'Tata' && <> <Pill tone="gold">{labels['admin.brandsRetroflex']}</Pill></>}</>, <code>{syllable}</code>, star, pada, sign];
    })} />}
    {selected && <Drawer locale={locale} title={selected[1]} subtitle={selected[0]} close={() => setSelected(undefined)}>
      {onePlus && <p className="warning">⚠　The sounded name can be read as “Wan” (Rohini) or “One / O” (Rohini / Krittika). Pick the policy row before this goes live.</p>}
      {[
        [labels['admin.brandsCategory'], selected[0]], [labels['admin.brandsBrandName'], selected[1]], [labels['admin.brandsSound'], selected[2]],
        [labels['admin.brandsSyllable'], onePlus ? 'Wan / O' : selected[2]],
        ['Star · pada · sign', selected[3] + ' · pada ' + selected[4] + ' · ' + selected[5]],
      ].map(([label, value]) => <label className="drawer-field" key={label}>{label}<input readOnly value={value} /></label>)}
      {onePlus && <label className="drawer-field">{labels['admin.brandsPolicy']}<textarea rows={2} readOnly value={labels['admin.brandsOnePlusNote']} /></label>}
      <div className="actions"><Button tone="primary" onClick={soon}>{labels['admin.brandsSave']}</Button><Button onClick={() => setSelected(undefined)}>{labels['admin.opsCancel']}</Button></div>
    </Drawer>}
  </>;
}

function Ask({ session, locale }: { session: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  const authorized = allowed('ai', session.role);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [selected, setSelected] = useState<Record<string, unknown>>();
  const [filter, setFilter] = useState(labels['admin.auditAll']);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const absent = labels['admin.opsUnavailable'];
  const visible = rows.filter(item => filter === labels['admin.auditAll'] ||
    (filter === labels['admin.askFlagged'] ? item.flagged === true : item.useful === false));
  return <>
    <Heading title={labels['admin.ask']}>{labels['admin.askReviewQueue']}</Heading>
    <Filters options={[labels['admin.askFlagged'], labels['admin.askThumbsDown'], labels['admin.auditAll']]} selected={filter} select={setFilter} />
    <Table headers={(['admin.opsWhen', 'admin.opsUser', 'admin.askQuestionAnswer', 'admin.askFlags', 'admin.askUseful', 'admin.opsReview'] as const).map(key => labels[key])}
      rows={visible.map(item => [staffDate(item.created_at, locale, true), absent,
        <button type="button" className="row-button" onClick={() => setSelected(item)}>{string(item.prompt_reference, absent)}</button>,
        string(item.guardrail_hits, absent), absent, absent])} />
    {!authorized && <p role="status">{labels['admin.opsForbidden']}</p>}
    {authorized && !visible.length && loaded && <p role="status">{labels['admin.comingSoon']}</p>}
    {authorized && <form className="section" onSubmit={event => {
      event.preventDefault();
      if (busy || !navigator.onLine) return;
      setError(false);
      setBusy(true);
      setSelected(undefined);
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      void staffRequest('ai', { csrf: session.csrf, body: fields }).then(data => { setRows(records(data)); setLoaded(true); })
        .catch(() => setError(true)).finally(() => setBusy(false));
    }}>
      {session.role === 'support' && <label>{labels['admin.usersReason']}<input name="reason" required /></label>}
      <button className="button" disabled={busy}>{labels[busy ? 'admin.opsLoading' : 'admin.askLoad']}</button>
      {error && <p role="alert">{labels['admin.opsError']}</p>}
    </form>}
    {selected && <section className="card section"><h2>{labels['admin.askQuestionAnswer']}</h2>
      <p>{string(selected.prompt, labels['admin.comingSoon'])}</p>
      {selected.ai_marked === true && <p>✦ {string(selected.output, labels['admin.comingSoon'])}</p>}
    </section>}
  </>;
}

function Audit({ locale }: { locale: Locale }) {
  const labels = catalogue(locale);
  const feed = useStaffRead('audit');
  const [filter, setFilter] = useState<typeof auditAreas[number]>('auditAll');
  const rows = mapAuditRows(feed.data, locale).filter(row => filter === 'auditAll' || row.area === filter);
  const filters = auditAreas.map(key => labels[`admin.${key}`]);
  return <>
    <Heading title={labels['admin.audit']}>{labels['admin.auditSummary']}</Heading>
    <Filters options={filters} selected={labels[`admin.${filter}`]} select={label => setFilter(auditAreas[filters.indexOf(label)] ?? 'auditAll')} />
    <div className="audit-table"><Table headers={(['admin.opsWhen', 'admin.auditWho', 'admin.auditArea', 'admin.auditWhat'] as const).map(key => labels[key])}
      rows={rows.map(row => row.cells)} /></div>
    <StaffReadStatus feed={feed} locale={locale} />
    {!rows.length && feed.status === 'ready' && <p>{labels['admin.comingSoon']}</p>}
  </>;
}

const ekadashiRule = 'vedic.panchang.ekadashi';

function Knowledge({ session, locale }: { session: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  const [bulkOpen, setBulkOpen] = useState(false);
  const authorized = allowed('kb', session.role);
  const feed = useStaffRead('kb', 'view=review', authorized);
  const [filter, setFilter] = useState('waiting');
  const filters = { waiting: labels['admin.opsWaiting'], approved: labels['admin.opsApproved'], rejected: labels['admin.opsRejected'] };
  const options = Object.entries(filters);
  const rows = records(feed.data).filter(item => filter === 'waiting'
    ? ['draft', 'in_review', 'validated'].includes(string(item.state))
    : item.state === filter).map(item => {
    const sample = item.id === ekadashiRule;
    const languages = record(item.languages);
    return [
      sample ? <a href="/kb/KB-214">KB-214</a> : string(item.id),
      sample ? labels['admin.kbEkadashi'] : string(item.topic, labels['admin.opsUnavailable']),
      ...(['en', 'kn', 'hi'] as const).map(code => typeof languages[code] === 'boolean'
        ? <Pill tone={languages[code] ? 'green' : 'plum'}>{labels[languages[code] ? 'admin.kbReady' : 'admin.opsReview']}</Pill>
        : labels['admin.opsUnavailable']),
      string(item.tier, labels['admin.opsUnavailable']),
    ];
  });
  return <>
    <Heading title={labels['admin.kb']} aside={session.role === 'owner' && !bulkOpen &&
      <Button onClick={() => setBulkOpen(true)}>{labels['admin.bulkTitle']}</Button>}>{labels['admin.kbQueue']}</Heading>
    {session.role === 'owner' && bulkOpen && <BulkApproval csrf={session.csrf} locale={locale} close={() => setBulkOpen(false)} />}
    <Filters options={Object.values(filters)} selected={filters[filter as keyof typeof filters]}
      select={label => setFilter(options.find(([, value]) => value === label)?.[0] ?? 'waiting')} />
    <Table headers={[labels['admin.opsEntry'], labels['admin.kbTopic'], 'EN', 'KN', 'HI', labels['admin.kbTier']]} rows={rows} />
    {authorized ? <StaffReadStatus feed={feed} locale={locale} /> : <p>{labels['admin.opsForbidden']}</p>}
    {authorized && feed.status === 'ready' && !rows.length && <p>{labels['admin.comingSoon']}</p>}
    {authorized && <p><a href="/kb/KB-214">{labels['admin.kbOpen']}</a></p>}
  </>;
}

function KnowledgeEntry({ session, locale }: { session: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  const authorized = allowed('kb', session.role);
  const feed = useStaffRead('kb', 'entry=' + ekadashiRule, authorized);
  const entry = record(feed.data);
  const canEdit = allowed('kb/edit', session.role);
  const canTransition = allowed('kb/transition', session.role);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestChanges, setRequestChanges] = useState(false);
  const text = record(entry.user_text);
  const transition = entry.approval === 'draft' ? 'in_review' :
    entry.approval === 'in_review' ? 'validated' : entry.approval === 'validated' && session.role === 'owner' ? 'approved' : undefined;
  const mutation = async (action: Action, fields: object) => {
    if (!allowed(action, session.role) || busy || !navigator.onLine) return;
    setBusy(true);
    setResult('');
    try {
      await staffRequest(action, { csrf: session.csrf, body: { ...fields, entry: ekadashiRule } });
      if (action === 'kb/transition' && 'state' in fields && fields.state === 'approved') window.location.assign('/kb');
      else { setResult(labels['admin.opsSaved']); setRequestChanges(false); feed.retry(); }
    } catch {
      setResult(labels['admin.opsActionError']);
    } finally {
      setBusy(false);
    }
  };
  return <>
    <Heading title={labels['admin.kbEntry']}>{labels['admin.kbEkadashi']}</Heading>
    <div className="stack">
      <p><a className="pill" href="/kb">{labels['admin.kb']}</a></p>
      <div className="columns cols3">
        {([['en', 'admin.opsEnglish'], ['kn', 'admin.opsKannada'], ['hi', 'admin.opsHindi']] as const).map(([language, key]) =>
          <section className="card" key={language}><h2>{labels[key]}</h2>
            <p lang={language}>{string(text[language], labels['admin.comingSoon'])}</p>
          </section>)}
      </div>
      <section className="card"><PanelTitle title={labels['admin.kbRule']} />
        <Settings items={[
          [labels['admin.kbDefault'], labels['admin.comingSoon'], ''],
          [labels['admin.kbParana'], labels['admin.comingSoon'], ''],
          [labels['admin.kbShown'], string(entry.approval, labels['admin.comingSoon']), ''],
          [labels['admin.kbReviewer'], labels['admin.comingSoon'], ''],
        ]} />
      </section>
      {authorized ? <StaffReadStatus feed={feed} locale={locale} /> : <p>{labels['admin.opsForbidden']}</p>}
      {canEdit && entry.approval === 'draft' && <form className="card" key={JSON.stringify(entry.conditions)} onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        try {
          void mutation('kb/edit', {
            conditions: JSON.parse(String(fields.get('conditions'))),
            sources: JSON.parse(String(fields.get('sources'))),
          });
        } catch { setResult(labels['admin.opsActionError']); }
      }}>
        <label>{labels['admin.kbConditions']}<textarea required name="conditions" defaultValue={JSON.stringify(entry.conditions ?? {}, null, 2)} /></label>
        <label>{labels['admin.kbSources']}<textarea required name="sources" defaultValue={JSON.stringify(entry.sources ?? [], null, 2)} /></label>
        <button className="button" disabled={busy || feed.status === 'offline'}>{labels['admin.opsSubmit']}</button>
      </form>}
      {canTransition && <div className="actions">
        {transition && <button className="button primary" disabled={busy || feed.status === 'offline'} onClick={() => void mutation('kb/transition', { state: transition })}>
          {labels[transition === 'approved' ? 'admin.kbApprove' : transition === 'validated' ? 'admin.kbValidate' : 'admin.kbInReview']}
        </button>}
        {(entry.approval === 'in_review' || entry.approval === 'validated') &&
          <button className="button" disabled={busy || feed.status === 'offline'} onClick={() => setRequestChanges(true)}>{labels['admin.kbRequestChanges']}</button>}
      </div>}
      {requestChanges && <form className="card" onSubmit={event => {
        event.preventDefault();
        const notes = new FormData(event.currentTarget).get('notes');
        void mutation('kb/transition', { notes, state: 'draft' });
      }}>
        <label>{labels['admin.usersReason']}<textarea required name="notes" /></label>
        <button className="button" disabled={busy || feed.status === 'offline'}>{labels['admin.opsSubmit']}</button>
      </form>}
      {result && <p role="status">{result}</p>}
    </div>
  </>;
}

type Flag = { key: string; value: boolean | string };
type FlagSession = {
  flags: Flag[];
  environment: string;
  csrf: string | null;
};

export async function readFlags(signal?: AbortSignal): Promise<FlagSession> {
  const reply = await fetch('/staff/flags', { credentials: 'same-origin', cache: 'no-store', signal });
  if (reply.status === 401 && typeof window !== 'undefined') window.location.replace('/');
  if (!reply.ok) throw new Error('Feature flags unavailable');
  const environment = reply.headers.get('X-Staff-Flags-Environment');
  if (!environment || !['development', 'staging', 'production'].includes(environment))
    throw new Error('Feature flag environment unavailable');
  return { environment, csrf: reply.headers.get('X-Staff-CSRF'), flags: await reply.json() };
}

export async function changeFlag({ environment, csrf }: FlagSession, key: string, value: boolean, approval: string): Promise<Flag> {
  if (!csrf || (environment === 'production' && !approval))
    throw new Error('Staff permission or approval required');
  const reply = await fetch('/staff/flags/change', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': csrf },
    body: JSON.stringify({ environment, key, value, ...(environment === 'production' ? { approval } : {}) }),
  });
  if (reply.status === 401 && typeof window !== 'undefined') window.location.replace('/');
  if (!reply.ok) throw new Error('Feature flag change failed');
  return await reply.json();
}

function Flags({ staff, locale }: { staff: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  const mayReadSettings = allowed('settings', staff.role);
  const settings = useStaffRead('settings', '', mayReadSettings);
  const [session, setSession] = useState<FlagSession>();
  const [pending, setPending] = useState<{ key: string; value: boolean }>();
  const [approval, setApproval] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const production = session?.environment === 'production';

  useEffect(() => {
    const controller = new AbortController();
    readFlags(controller.signal).then(setSession).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, []);

  async function confirm() {
    if (!session || !pending || saving) return;
    setSaving(true);
    setError(false);
    try {
      if (session.csrf) {
        const flag = await changeFlag(session, pending.key, pending.value, approval.trim());
        setSession({ ...session, flags: session.flags.map(row => row.key === flag.key ? flag : row) });
      } else if (allowed('flags/request', staff.role) && !production) {
        await staffRequest('flags/request', { csrf: staff.csrf, body: { environment: session.environment, ...pending } });
      }
      setPending(undefined);
    } catch {
      setError(true);
      setPending(undefined);
      setSession(undefined);
    } finally {
      setSaving(false);
    }
  }

  function dismiss() {
    if (!saving) setPending(undefined);
  }

  return <>
    <Heading title={labels['admin.flags']}>{session?.environment ?? labels['admin.comingSoon']}</Heading>
    <section className="card flags" aria-busy={!session && !error}>
      {error && <p role="alert">{labels['admin.opsError']}</p>}
      {!session && !error && <p role="status">{labels['admin.flagsLoading']}</p>}
      {session?.flags.length === 0 && <p>{labels['admin.flagsEmpty'].replace('{environment}', session.environment)}</p>}
      {session?.flags.map(({ key, value }) => <div key={key} className="list-row">
        {typeof value === 'boolean' && <button type="button" className="switch" role="switch" aria-label={key}
          aria-checked={value} disabled={(!session.csrf && (!allowed('flags/request', staff.role) || production)) || saving} onClick={() => {
            setApproval('');
            setPending({ key, value: !value });
          }} />}
        <b><code>{key}</code></b><small>{typeof value === 'boolean' ? (value ? 'On' : 'Off') : value}</small>
      </div>)}
    </section>
    {session && pending && <Drawer locale={locale} title={labels['admin.flagsConfirmTitle']} subtitle={session.environment} close={dismiss}>
      <form onSubmit={event => { event.preventDefault(); void confirm(); }}>
        <p>{labels['admin.flagsConfirmBody'].replace('{key}', pending.key).replace('{value}', labels[pending.value ? 'admin.opsOn' : 'admin.opsOff']).replace('{environment}', session.environment)}</p>
        {production && <>
          <label htmlFor="flag-approval">{labels['admin.opsApproval']}</label>
          <input id="flag-approval" value={approval} required disabled={saving} onChange={event => setApproval(event.target.value)} />
        </>}
        <div className="actions">
          <button type="button" className="button" onClick={dismiss} disabled={saving}>{labels['admin.opsCancel']}</button>
          <button type="submit" className="button primary" disabled={saving || (production && !approval.trim())}>{session.csrf ? labels['admin.flagsConfirm'] : labels['admin.flagsRequest']}</button>
        </div>
      </form>
    </Drawer>}
    <section className="card section">
      {(['admin.flagsNumerology', 'admin.flagsWestern', 'admin.flagsCars', 'admin.flagsAsk', 'admin.flagsCache', 'admin.flagsNumbers', 'admin.flagsPayments'] as const).map((key, index) => {
        const source = ['module.numerology', 'module.western', 'module.car_brands_v2', 'module.ask', 'module.daily_cache'][index];
        const value = session?.flags.find(flag => flag.key === source)?.value;
        return <div className="list-row" key={key}><b>{labels[key]}</b>
          <small>{typeof value === 'boolean' ? labels[value ? 'admin.opsOn' : 'admin.opsOff'] :
            key === 'admin.flagsPayments' ? labels['admin.flagsApproval'] : labels['admin.comingSoon']}</small></div>;
      })}
    </section>
    <h2 className="section">{labels['admin.flagsSettings']}</h2>
    <section className="card">
      {mayReadSettings && <StaffReadStatus feed={settings} locale={locale} />}
      <Settings items={records(settings.data).map(row => [
        string(row.name), labels[row.present === true ? 'admin.flagsConfigured' : 'admin.flagsMissing'], '',
      ])} />
      {!records(settings.data).length && <p>{labels['admin.comingSoon']}</p>}
    </section>
  </>;
}

function Inspector({ session, locale }: { session: StaffSession; locale: Locale }) {
  const labels = catalogue(locale);
  return <>
    <Heading title={labels['admin.inspector']}>{labels['admin.inspectorProfile']}</Heading>
    {['owner', 'admin', 'tester'].includes(session.role)
      ? <HomeInspector csrf={session.csrf} locale={locale} />
      : <p role="status">{labels['admin.opsForbidden']}</p>}
  </>;
}

export function Portal({ screen, session, carTechnical, locale = 'en' }: { screen: string; session?: StaffSession; carTechnical?: readonly CarTechnical[]; locale?: Locale }) {
  const labels = catalogue(locale);
  const localeSuffix = locale === 'en' ? '' : '?lang=' + locale;
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [notice, setNotice] = useState(0);
  const soon = () => setNotice(value => value + 1);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        soon();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(0), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  if (!session) return <SignIn brand={<Brand locale={locale} />} locale={locale} />;

  async function signOut(csrf: string) {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      const reply = await fetch('/staff/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': csrf },
        body: '{}',
      });
      if (reply.ok || reply.status === 401) {
        window.location.replace('/');
        return;
      }
      const data = await reply.json().catch(() => ({}));
      setSignOutError(labels[data.error === staffCopy['admin.staffCsrfFailed'] ? 'admin.staffCsrfFailed' : 'admin.staffSignOutFailed']);
    } catch {
      setSignOutError(labels['admin.staffSignOutFailed']);
    } finally {
      setSigningOut(false);
    }
  }

  const operation = operationScreens.find(route => route === screen);
  const pages: Record<string, ReactNode> = {
    dashboard: <Dashboard locale={locale} />, users: <Users session={session} locale={locale} />, inspector: <Inspector session={session} locale={locale} />,
    ask: <Ask session={session} locale={locale} />, kb: <Knowledge session={session} locale={locale} />, 'kb/KB-214': <KnowledgeEntry session={session} locale={locale} />,
    brands: <Brands soon={soon} carTechnical={carTechnical} csrf={session.csrf} locale={locale} />, flags: <Flags staff={session} locale={locale} />, audit: <Audit locale={locale} />,
  };
  return <NoticeContext.Provider value={notice}><div className="shell" lang={locale}><aside className="sidebar"><Brand locale={locale} /><nav aria-label={labels['admin.portalTitle']}>
    {groups.map(([label, ...links]) => <div className="nav-group" key={label}><p className="eyebrow">{labels[label]}</p>{links.map(([route, title, symbol]) =>
      <a key={route} href={'/' + route + localeSuffix} aria-current={screen.split('/')[0] === route ? 'page' : undefined}><NavIcon name={symbol} />{labels[title]}</a>
    )}</div>)}
  <div className="nav-group">{operationScreens.filter(route => allowed(operationFeeds[route], session.role)).map(route =>
      <a href={'/' + route + localeSuffix} key={route} aria-current={operation === route ? 'page' : undefined}><NavIcon name="audit" />
        {labels[operationLayouts[route].title]}
      </a>)}</div>
  </nav><div className="account"><button type="button" className="button" disabled={signingOut}
    onClick={() => void signOut(session.csrf)}>{labels['admin.staffSignOut']}</button>
    {signOutError && <p role="alert">{signOutError}</p>}</div></aside>
    <div><header className="topbar">
      <button className="button search" onClick={soon}>⌕　{labels['admin.portalSearch']} <kbd>⌘K</kbd></button>
      <Pill tone="gold">{labels['admin.portalStage']}</Pill><Pill tone="plum">{session.role}</Pill>
      {allowed('notifications', session.role) && <a className="button" href={'/notifications' + localeSuffix}
        aria-label={labels['admin.notificationsTitle']}><Icon name="bell" size={15} /></a>}
      <div className="actions">{(['en', 'kn', 'hi'] as const).map(lang => <a className="pill" key={lang}
        href={'/' + screen + (lang === 'en' ? '' : '?lang=' + lang)} lang={lang} aria-current={lang === locale ? 'true' : undefined}>
        {catalogue(lang)[lang === 'en' ? 'english' : lang === 'kn' ? 'kannada' : 'hindi']}
      </a>)}</div>
    </header><main className="content">{operation ? <OperationsScreen key={operation} screen={operation} locale={locale} session={session} /> : pages[screen]}</main></div>
    {notice > 0 && <div className="notice" role="status">{labels['admin.comingSoon']}</div>}
  </div></NoticeContext.Provider>;
}
