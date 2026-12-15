'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { brandsCatalogue } from '../../../packages/i18n/src/brands';
import { catalogue } from '../../../packages/i18n/src';
import { Icon } from '../../../packages/ui/src/icons';
import * as data from './fixtures';
import { CarInspector } from './car-inspector';
import { HomeInspector } from './home-inspector';
import { BulkApproval } from './bulk-approval';
import { SignIn } from './sign-in';
import { staffCopy } from './staff-copy';

type StaffSession = { role: string; csrf: string };

const copy = catalogue('en');
const NoticeContext = createContext(0);
export type Gallery = typeof import('./fixtures');
const soonText = copy['admin.comingSoon'];
const timestamp = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const formatTime = (value: string) => timestamp.format(new Date(value));
const label = (value: string) => value.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());

const groups = [
  ['Overview', ['dashboard', 'Dashboard', 'chart'], ['users', 'Users', 'users']],
  ['Predictions', ['inspector', 'Inspector', 'inspect'], ['ask', 'Ask review', 'ask']],
  ['Content', ['kb', 'KB review', 'book'], ['brands', 'Brands', 'home']],
  ['System', ['flags', 'Flags & settings', 'flag'], ['audit', 'Audit log', 'audit']],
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

function Brand() {
  return <div className="brand"><span className="logo" aria-hidden>✧</span><div><strong>Bhava<span>360</span></strong><div className="eyebrow">Admin portal</div></div></div>;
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

function Drawer({ title, subtitle, children, close }: { title: string; subtitle: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const notice = useContext(NoticeContext);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="drawer-title" onCancel={event => { event.preventDefault(); close(); }}><header className="drawer-head person"><div><h2 id="drawer-title">{title}</h2><small>{subtitle}</small></div><button className="button" onClick={close} aria-label="Close details">×</button></header><div className="drawer-body">{children}{notice > 0 && <div className="notice" role="status">{copy['admin.comingSoon']}</div>}</div></dialog>;
}

function Dashboard() {
  return <>
    <Heading title={copy['admin.dashboard']} aside={<div className="pills"><Pill tone="gold">{data?.engine ?? soonText}</Pill><Pill tone="gold">{data?.pack ?? soonText}</Pill></div>}>{data ? 'Ops numbers for this staging sample — not user scores or ratings.' : null}</Heading>
    <div className="stack">
      <div className="columns cols4">{metrics.map(([label, value, note]) => <section className="card" key={label}><b>{label}</b><strong className="metric">{value}</strong><small>{note}</small></section>)}</div>
      <div className="columns cols2">
        <section className="card"><PanelTitle title="Was this useful">{data ? '27 Nov – 3 Dec · yes / no' : soonText}</PanelTitle>
          <div className="chart">{data && [[27, 4, 1], [28, 5, 0.6], [29, 6, 1], [30, 5, 2], [1, 7, 1], [2, 6, 1], [3, 8, 2]].map(([day, yes, no]) =>
            <div className="chart-group" key={day} aria-label={day + ', yes ' + yes + ', no ' + Math.round(no)}><div className="chart-bars" aria-hidden><span style={{ height: yes * 10 }} /><span style={{ height: no * 10 }} /></div><small>{day}</small></div>
          )}</div><small>■ Yes　 ■ No</small>
        </section>
        <section className="card"><PanelTitle title="Top question topics">{data ? 'Today' : soonText}</PanelTitle>{data && [['Timing', 5], ['Career', 3], ['Money', 2], ['Health', 1], ['Relationships', 1]].map(([topic, count]) =>
          <div className="topic" key={topic}><span>{topic}</span><progress className="bar" aria-label={String(topic)} value={count} max={5} /><b>{count}</b></div>
        )}</section>
      </div>
      <div className="columns cols2">
        <section className="card"><PanelTitle title="Recent errors">No secrets in traces</PanelTitle>
          {data ? <><div className="list-row"><b><code>ask-answer</code></b><small>9:12 AM IST · Timed out building the Why for Asha’s car question. Retry succeeded.</small></div>
          <div className="list-row"><b><code>kb-render</code></b><small>8:03 AM IST · KB-201 has no reviewer yet and a draft KN string was skipped; English was shown.</small></div></> : <>
            <div className="list-row"><b>Failed jobs</b><small>{live?.failed_jobs ?? soonText}</small></div>
            <div className="list-row"><b>Open requests</b><small>{live?.open_requests ?? soonText}</small></div>
          </>}
        </section>
        <section className="card"><PanelTitle title="Engine & knowledge" /><Settings items={knowledge} /></section>
      </div>
    </div>
  </>;
}

function Users({ soon, data, live }: { soon: () => void; data?: Gallery; live: UserRow[] }) {
  const [selected, setSelected] = useState<Gallery['users'][number]>();
  const [account, setAccount] = useState<UserRow>();
  const [search, setSearch] = useState('');
  return <>
    <Heading title={copy['admin.users']} aside={<input aria-label="Search name or phone" placeholder="Search name or phone" value={search} onChange={event => setSearch(event.target.value)} />}>{data ? 'Five synthetic accounts. Phones stay masked. Open a row for profiles and actions.' : 'Phones stay masked.'}</Heading>
    <Table headers={['User', 'Phone', 'Plan', 'Profiles', 'Questions this week', 'Last active', 'Role']} rows={data ? data.users.filter(([name, , , phone]) => (name + ' ' + phone).toLowerCase().includes(search.trim().toLowerCase())).map(user => {
      const [name, city, language, phone, profiles, questions, active, role] = user;
      return [<button className="row-button" onClick={() => setSelected(user)}><Person name={name} detail={city + ' · ' + language} /></button>,
        <code>{phone}</code>, 'Free', profiles, questions + ' / 5', active, <Pill tone={role === 'Tester' ? 'blue' : ''}>{role === 'Tester' ? '● Tester' : role}</Pill>];
    }) : live.filter(row => [row.id, row.profile_id].some(value => value?.includes(search.trim().toLowerCase()))).map(row => [
      <button className="row-button" onClick={() => setAccount(row)}><Person name={row.id} detail={row.deactivated ? 'Deactivated' : ''} /></button>,
      <code>{row.identity === 'masked' ? '••••••••••' : soonText}</code>, soonText,
      row.profile_id ? <code>{row.profile_id}</code> : '—', soonText, soonText, <Pill>{soonText}</Pill>,
    ])} />
    <p className="footnote">{data ? 'Phones are masked. These five accounts are synthetic fixtures only. Weekly free-question limit of 5 is still a placeholder.' : 'Phones are masked.'}</p>
    {selected && <Drawer title={selected[0]} subtitle={selected[3]} close={() => setSelected(undefined)}>
      <div className="pills"><Pill tone="gold">Free</Pill><Pill tone="plum">{selected[5]} / 5 questions</Pill><Pill>{selected[7]}</Pill></div>
      {data && selected[0] === 'Asha' && <>
        <Settings items={[['Born', '20 Jan 1999, 2:00 PM', 'Bengaluru · Asia/Kolkata'], ['Joined', '12 Nov 2026', 'Language English']]} />
        <h2 className="section">Profiles</h2>{data.profiles.map(([name, detail]) => <div className="list-row" key={name}><Person name={name} detail={detail} /></div>)}
        <h2 className="section">Recent activity</h2>{data.activity.map(([when, what]) => <div className="list-row activity" key={what}><code>{when}</code>{what}</div>)}
      </>}
      <div className="stack section"><Button wide onClick={soon}>↶　Reset questions this week</Button><Button wide tone="soft" onClick={soon}>♧　Mark as tester</Button></div>
      <p className="muted">Reset sets the weekly count to 0 and writes a row to the audit log. Mark as tester grants inspector access and still keeps the phone masked.</p>
    </Drawer>}
    {account && <Drawer title={account.id} subtitle={account.identity === 'masked' ? '••••••••••' : soonText} close={() => setAccount(undefined)}>
      <h2 className="section">Profiles</h2>{live.filter(row => row.id === account.id && row.profile_id).map(row =>
        <div className="list-row" key={row.profile_id}><code>{row.profile_id}</code></div>)}
      <h2 className="section">Recent activity</h2><p className="muted">{soonText}</p>
      <div className="stack section"><Button wide onClick={soon}>↶　Reset questions this week</Button><Button wide tone="soft" onClick={soon}>♧　Mark as tester</Button></div>
    </Drawer>}
  </>;
}

type CarTechnical = { slug: string; name: string; nakshatra: string; pada: number };

function Brands({ soon, carTechnical, csrf }: { soon: () => void; carTechnical?: readonly CarTechnical[]; csrf?: string }) {
  const { text } = brandsCatalogue('en');
  const [selected, setSelected] = useState<string[]>();
  const [filter, setFilter] = useState('All');
  const onePlus = selected?.[1] === 'OnePlus';
  return <>
    <Heading title={copy['admin.brands']} aside={<Button onClick={soon}><Icon name="plus" /> Add brand</Button>}>Category, brand, starting syllable, star, pada and sign. Edit a row to change the mapping.</Heading>
    <Filters options={['All', ...(carTechnical ? ['Cars'] : []), 'Mobiles', 'Bikes', 'Laptops', 'TVs & appliances', 'Banks', 'Clothing & shoes', 'Fuel']} selected={filter} select={setFilter} />
    {carTechnical && (filter === 'All' || filter === 'Cars') && <details>
      <summary>{text('brandsCars')} · {text('brandsTechnical')}</summary>
      <Table headers={[text('brandsBrand'), text('brandsNakshatra'), text('brandsPada')]}
        rows={carTechnical.map(({ name, nakshatra, pada }) => [name, nakshatra, pada])} />
    </details>}
    {carTechnical && csrf && (filter === 'All' || filter === 'Cars') && <CarInspector csrf={csrf} brands={carTechnical} />}
    {filter !== 'Cars' && <Table headers={['Category', 'Brand', 'Starting syllable', 'Star', 'Pada', 'Sign']} rows={data.brands.filter(([category]) => category !== 'Cars' && (filter === 'All' || filter === category || (category === 'Clothing' && filter === 'Clothing & shoes'))).map(row => {
      const [category, name, syllable, star, pada, sign] = row;
      return [category, <><button className="row-button" onClick={() => setSelected(row)}>{name}</button>{name === 'OnePlus' && <> <Pill tone="plum">Ambiguous sound</Pill></>}{name === 'Tata' && <> <Pill tone="gold">Retroflex Ṭa</Pill></>}</>, <code>{syllable}</code>, star, pada, sign];
    })} />}
    {selected && <Drawer title={selected[1]} subtitle={selected[0]} close={() => setSelected(undefined)}>
      {onePlus && <p className="warning">⚠　The sounded name can be read as “Wan” (Rohini) or “One / O” (Rohini / Krittika). Pick the policy row before this goes live.</p>}
      {[
        ['Category', selected[0]], ['Brand name', selected[1]], ['Sounded as', selected[2]],
        ['Starting syllable', onePlus ? 'Wan / O' : selected[2]],
        ['Star · pada · sign', selected[3] + ' · pada ' + selected[4] + ' · ' + selected[5]],
      ].map(([label, value]) => <label className="drawer-field" key={label}>{label}<input readOnly value={value} /></label>)}
      {onePlus && <label className="drawer-field">Policy note<textarea rows={2} readOnly value="Letter-name path kept as a secondary. Default in v1 is Wan → Rohini p1. Confirm before KN/HI labels ship." /></label>}
      <div className="actions"><Button tone="primary" onClick={soon}>Save mapping</Button><Button onClick={() => setSelected(undefined)}>Cancel</Button></div>
      <p className="muted">Edits are written to the audit log. User-facing brand cards still use may / can and never show this drawer.</p>
    </Drawer>}
  </>;
}

function Ask({ soon, data, live }: { soon: () => void; data?: Gallery; live: AiRow[] }) {
  const all = 'All ' + (data?.ask.length ?? live.length);
  const filters = data ? [all, 'Thumbs-down 1', 'Safety note 3', 'Needs fix 1'] : [all, 'Thumbs-down', 'Safety note', 'Needs fix'];
  const [filter, setFilter] = useState(all);
  const [selection, select] = useState<number>();
  const items = data?.ask ?? live.map(row =>
    [formatTime(row.created_at), soonText, row.prompt_reference, row.provider + ' · ' + row.model, [], soonText, soonText] as const);
  const selected = items[selection ?? (data ? 2 : 0)];
  const rows = items.flatMap((row, index) => filter === all ||
    (filter === 'Thumbs-down 1' && row[4].some(flag => flag === 'thumbs-down')) ||
    (filter === 'Safety note 3' && row[4].some(flag => flag.endsWith(' note'))) ||
    (filter === 'Needs fix 1' && row[6] === 'Needs fix') ? [{ row, index }] : []);
  return <>
    <Heading title={copy['admin.ask']}>A log of questions and answers. Flag safety notes and thumbs-down. Mark good or needs fix.</Heading>
    <Filters options={filters} selected={filter} select={option => data || option === all ? setFilter(option) : soon()} tones={{ 'Thumbs-down 1': 'plum', 'Safety note 3': 'blue' }} />
    <div className="stack">
      <Table headers={['When', 'User', 'Question & answer', 'Flags', 'Useful', 'Review']} rows={rows.map(({ row, index }) => {
        const [time, user, question, answer, flags, useful, review] = row;
        return [time, <b>{user}</b>, <><button className="row-button" onClick={() => select(index)}>{question}</button><small>{data ? '✦ ' : ''}{answer}</small></>,
          <div className="flag-pills">{flags.map(flag => <Pill key={flag} tone={flag.endsWith(' note') ? 'blue' : flag === 'thumbs-down' ? 'plum' : ''}>{flag}</Pill>)}</div>,
          <Pill tone={useful === 'Yes' ? 'green' : useful === 'No' ? 'plum' : ''}>{useful}</Pill>, <Pill tone={review === 'Good' ? 'green' : review === 'Needs fix' ? 'plum' : ''}>{review}</Pill>];
      })} />
      <section className="card"><PanelTitle title={data && selected === data.ask[2] ? 'Selected · Meera’s money question' : 'Selected · ' + (selected?.[data ? 1 : 2] ?? soonText)}>{selected?.[6]}</PanelTitle>
        <p><b>Q.</b> {data ? selected?.[2] : soonText}</p><p className="muted"><b>A.</b> {data ? '✦ ' : ''}{data ? selected?.[3] : soonText}</p>
        {data && selected === data.ask[2] && <p className="footnote">Safety note shown: money. The thumbs-down may be about certainty — the question asked “will it go through”. Copy should stay with may / can and not promise an outcome.</p>}
        <div className="actions section"><Button tone="primary" onClick={soon}>✓　Mark good</Button><Button tone="soft" onClick={soon}>✎　Needs fix</Button></div>
      </section>
    </div>
  </>;
}

function Audit({ data, live }: { data?: Gallery; live: AuditRow[] }) {
  const audit = data?.audit ?? live.map(row => {
    const action = row.action.split(/[/.]/)[0];
    const group = ({ login: 'Auth', logout: 'Auth', mfa: 'Auth', kb: 'KB', ai: 'Ask', users: 'Users', inspector: 'Inspector' } as Record<string, string>)[action];
    return [formatTime(row.created_at), row.actor_id, label(row.role), row.action, row.reason, group];
  });
  const [filter, setFilter] = useState('All');
  return <>
    <Heading title={copy['admin.audit']}>Every sign-in, approval, flag change and question reset is recorded in IST.</Heading>
    <Filters options={['All', 'Auth', 'KB', 'Ask', 'Users', 'Inspector']} selected={filter} select={setFilter} />
    <div className="audit-table"><Table headers={['When (IST)', 'Actor', 'Action']} rows={audit.filter(row => filter === 'All' || row[5] === filter).map(([when, actor, role, action, note]) =>
      [<code>{when}</code>, <><b>{actor}</b><br /><Pill tone={role === 'Admin' ? 'plum' : role === 'Tester' ? 'blue' : ''}>{role}</Pill></>, <><b>{action}</b><small>{note}</small></>]
    )} /></div>
    <p className="footnote">The log keeps masked phones only. Engine version is recorded on inspector views. Nothing here stores a secret or a raw OTP.</p>
  </>;
}

function Knowledge({ session }: { session: StaffSession }) {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [filter, setFilter] = useState('All 6');
  return <>
    <Heading title={copy['admin.kb']} aside={session.role === 'owner' && !bulkOpen &&
      <Button onClick={() => setBulkOpen(true)}>{staffCopy['admin.bulkTitle']}</Button>}>Jyoti reviews English, Kannada and Hindi before an entry can go live.</Heading>
    {session.role === 'owner' && bulkOpen && <BulkApproval csrf={session.csrf} close={() => setBulkOpen(false)} />}
    <Filters options={['All 6', 'Draft 2', 'In review 1', 'Approved 3', 'Vedic', 'Numerology', 'Western']} selected={filter} select={setFilter} tones={{ 'Draft 2': 'plum', 'In review 1': 'blue', 'Approved 3': 'green' }} />
    <Table headers={['ID', 'Entry', 'System', 'Status', 'Reviewer', 'Updated']} rows={data.kb.filter(([, , system, status]) => filter === 'All 6' || filter === system || filter.startsWith(status + ' ')).map(([id, title, system, status, reviewer, updated]) =>
      [<code>{id}</code>, id === 'KB-214' ? <a href="/kb/KB-214">{title}</a> : <b>{title}</b>, system, <Pill tone={status === 'Approved' ? 'green' : status === 'In review' ? 'blue' : 'plum'}>{status}</Pill>, reviewer, updated]
    )} />
    <p className="footnote">New entries start as draft. User-facing copy uses may / can. AI lines are marked ✦. No gems, scores or fear wording.</p>
  </>;
}

function KnowledgeEntry({ soon, data, live }: { soon: () => void; data?: Gallery; live?: EntryData }) {
  const [language, setLanguage] = useState('en');
  const languages = data?.kbLanguages ?? [['English', 'en'], ['ಕನ್ನಡ', 'kn'], ['हिन्दी', 'hi']].map(([label, code]) =>
    [label, code, live?.user_text?.[code] ?? soonText]);
  const current = languages.find(([, code]) => code === language);
  const status = live?.approval ? label(live.approval) : soonText;
  return <>
    <Heading title={copy['admin.kbEntry']}>Approve or request changes. All three languages stay in lockstep.</Heading>
    <div className="pills"><a className="pill" href={(data ? '/design-gallery' : '') + '/kb'}>← KB review</a><Pill tone="gold">KB-214</Pill><Pill>{data ? 'Vedic' : label(live?.system ?? 'vedic')}</Pill><Pill tone="blue">{data ? 'In review' : status}</Pill><Pill>Reviewer · {data ? 'Jyoti' : soonText}</Pill></div>
    <div className="columns cols2">
      <section className="card kb-copy"><div className="eyebrow">{data ? 'KB-214 · Updated 3 Dec, 8:40 AM IST' : 'KB-214'}</div><h2>{data?.kbTitle ?? live?.title ?? live?.entry ?? soonText}</h2>
        <div className="tabs" role="group" aria-label="Entry language">{languages.map(([label, code]) => <button key={code} lang={code} aria-pressed={code === language} onClick={() => setLanguage(code)}>{label}</button>)}</div>
        <p className="lead" lang={live?.entry ? undefined : language}>{live?.entry ? live.text ?? soonText : current?.[2]}</p>
        {!live?.entry && languages.filter(([, code]) => code !== language).map(([, code, copy]) => <p className="muted" key={code}><b>{code.toUpperCase()} · </b><span lang={code}>{copy}</span></p>)}
      </section>
      <div className="stack">
        <section className="card"><PanelTitle title="Diff">{data ? 'Fear wording removed' : soonText}</PanelTitle><div className="diff"><div><b>PREVIOUS</b><p><del>{data ? 'The next two days may feel heavy. Avoid big purchases.' : soonText}</del></p></div><div><b>CURRENT</b><p><strong>{data?.quiet ?? live?.user_text?.en ?? soonText}</strong></p></div></div>
          <p className="muted">{data ? 'The previous line used fear wording and a hard “avoid”. The current line follows may / can and stays calm.' : soonText}</p>
        </section>
        <section className="card"><label>Request changes · note to the writer<textarea rows={2} readOnly value={data ? 'The tone is clear. Please confirm the KN line uses the same quieter wording…' : ''} /></label>
          <div className="actions"><Button tone="primary" onClick={soon}>✓　Approve</Button><Button onClick={soon}>Request changes</Button></div>
        </section>
      </div>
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

function Flags() {
  const [session, setSession] = useState<FlagSession>();
  const [pending, setPending] = useState<{ key: string; value: boolean }>();
  const [approval, setApproval] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const production = session?.environment === 'production';

  useEffect(() => {
    const controller = new AbortController();
    readFlags(controller.signal).then(setSession).catch(() => {
      if (!controller.signal.aborted) setError('Feature flags could not be loaded. A verified staff session is required.');
    });
    return () => controller.abort();
  }, []);

  async function confirm() {
    if (!session || !pending || saving) return;
    setSaving(true);
    setError('');
    try {
      const flag = await changeFlag(session, pending.key, pending.value, approval.trim());
      setSession({ ...session, flags: session.flags.map(row => row.key === flag.key ? flag : row) });
      setPending(undefined);
    } catch {
      setError('The change could not be confirmed. Refresh to check the current value before retrying.');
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
    <Heading title={copy['admin.flags']}>KN and HI roll out when you say so. Engine values are pinned. Secrets never appear here.</Heading>
    <h2 className="section">Language rollout</h2>
    <div className="columns cols3">{[
      ['English', 'EN', 'Live', '100% of users', 'Default. All app strings and KB entries ship in EN first.', 'green'],
      ['Kannada', 'KN', 'In review', '0% rollout', 'Strings are being reviewed. Toggle a staging allow-list when you are ready.', 'blue'],
      ['Hindi', 'HI', 'Draft', '0% rollout', 'Draft strings exist. Do not roll out until Jyoti approves the pack.', 'plum'],
    ].map(([name, code, status, share, description, tone]) => <section className="card rollout" key={code}>
      <h3>{name} <code>{code}</code> <Pill tone={tone}>{data ? status : soonText}</Pill></h3><strong>{data ? share : soonText}</strong><p className="muted">{data ? description : soonText}</p><progress className="bar" aria-label={name + ' rollout'} value={data && code === 'EN' ? 100 : 0} max={100} />
    </section>)}</div>
    <h2 className="section">Feature flags</h2>
    <section className="card flags" aria-busy={!session && !error}>
      {error && <p role="alert">{error}</p>}
      {!session && !error && <p role="status">Loading feature flags…</p>}
      {session?.flags.length === 0 && <p>No feature flags for {session.environment}.</p>}
      {session?.flags.map(({ key, value }) => <div key={key} className="list-row">
        {typeof value === 'boolean' && <button type="button" className="switch" role="switch" aria-label={key}
          aria-checked={value} disabled={!session.csrf || saving} onClick={() => {
            setApproval('');
            setPending({ key, value: !value });
          }} />}
        <b><code>{key}</code></b><small>{typeof value === 'boolean' ? (value ? 'On' : 'Off') : value}</small>
      </div>)}
    </section>
    {session && pending && <Drawer title="Confirm flag change" subtitle={session.environment} close={dismiss}>
      <form onSubmit={event => { event.preventDefault(); void confirm(); }}>
        <p>Turn <code>{pending.key}</code> {pending.value ? 'on' : 'off'} in {session.environment}?</p>
        {production && <>
          <label htmlFor="flag-approval">Owner approval ID</label>
          <input id="flag-approval" value={approval} required disabled={saving} onChange={event => setApproval(event.target.value)} />
        </>}
        <div className="actions">
          <button type="button" className="button" onClick={dismiss} disabled={saving}>Cancel</button>
          <button type="submit" className="button primary" disabled={saving || (production && !approval.trim())}>Confirm change</button>
        </div>
      </form>
    </Drawer>}
    <h2 className="section">Settings</h2>
    <section className="card"><Settings items={[
      ['Timezone', 'Asia/Kolkata', 'All admin timestamps are IST'], ['Ayanamsha', 'Lahiri', 'Locked with the engine'],
      ['Node', 'Mean node', 'Locked with the engine'], ['Engine pin', data?.engine ?? soonText, data ? data.ephemeris + ' · Lahiri · mean node' : ''],
      ['KB pack', data?.pack ?? soonText, 'Drafts do not ship until approved'], ['Secrets', 'Not in this portal', 'API keys stay on the host. Nothing is shown or editable here.'],
    ]} /></section>
  </>;
}

function Inspector({ soon, session }: { soon: () => void; session?: StaffSession }) {
  return <>
    <Heading title={copy['admin.inspector']}>Pick a synthetic user and a date. Technical detail lives only here — not in the app.</Heading>
    <div className="stack">
      <section className="card inspector-fields">{[
        ['Synthetic user', data ? 'Asha · Bengaluru · Taurus lagna' : 'Asha'],
        ['Date', data ? 'Thu 3 Dec 2026' : soonText],
        ['Place', data ? 'Bengaluru (77.59°E, 12.97°N)' : soonText],
      ].map(([label, value]) => <div key={label}><div className="field-label">{label}</div><div className="field">{value}</div></div>)}
        <Button onClick={run} tone="primary">⊕　Run inspector</Button>
      </section>
      <p className="muted">The Home cards show the user-facing preview (may / can, ✦ on AI lines). The rule chain and factors are admin-only technical detail.</p>
      <div className="columns cols3">{(data ? [
        ['Take care', 'Today', 'Thu 3 Dec · Asha · Bengaluru', 'A quieter stretch may suit rest.', data.quiet, '✦ Saturday 5 Dec can be the better day of this week for errands or a planned task.'],
        ['3–4 Dec', 'Week', 'Mon 30 Nov – Sun 6 Dec', 'Sat 5 Dec is the best day.', '3–4 Dec can be a take-care stretch. Saturday can suit errands, a family outing or a planned task.', 'Tone dots: 30 Nov–2 Dec steady · 3–4 take care · 5–6 favourable.'],
        ['Month', 'Month', 'December 2026', 'Partners and shared talks, then a quieter turn.', 'Until 15 Dec, close talks can be in focus. After the Sun moves on 16 Dec, shared money and quiet change may come forward.', 'Key days: new moon 9 Dec · 14 Dec vehicle window · full moon 24 Dec.'],
      ] : ['Today', 'Week', 'Month'].map(period => [period, period, '', soonText, '', ''])).map(([badge, period, date, title, note, detail]) => <section className="card preview" key={period}>
        <div className="pills"><Pill tone={period === 'Month' ? 'blue' : 'plum'}>{badge}</Pill><b>Home · {period}</b></div>
        <div className="eyebrow">{date}</div><h2>{title}</h2><p className="muted">{note}</p><p className="muted">{detail}</p>
      </section>)}</div>
      <div className="columns inspector-columns">
        <section className="card"><PanelTitle title="Rule chain">{data ? <>Engine {data.engine}</> : evidence ? 'Engine · ' + label(evidence.engine) : soonText}</PanelTitle>
          <ol className="rules">{data?.rules.map(([title, note, status], index) => <li className="list-row" key={title}>
            <span aria-hidden className="avatar">{index + 1}</span><div><b>{title}</b><small>{note}</small></div>
            <div><Pill tone={status === 'Blocked' ? 'plum' : status === 'Context' ? 'gold' : 'green'}>{status}</Pill></div>
          </li>)}</ol>
        </section>
        <div className="stack">
          <section className="card"><PanelTitle title={data ? 'Factors · 3 Dec' : 'Factors'}>{data ? 'Swiss Ephemeris, Lahiri' : soonText}</PanelTitle><Settings items={data?.factors ?? [['Lagna', evidence ? label(evidence.lagna_facts) : soonText, '']]} /></section>
          <section className="card"><PanelTitle title="Dasha & transits" /><Settings items={data ? [
            ['Mahadasha', 'Jupiter', 'Until 2030'], ['Antardasha', 'Mars', 'Until 4 Sep 2027'],
            ['Sun', 'Scorpio · 7th', 'Into Sagittarius (8th) on 16 Dec'], ['Mercury', 'Scorpio · 7th', 'Entered 2 Dec'],
          ] : [['Mahadasha', soonText, ''], ['Antardasha', soonText, ''], ['Sun', soonText, ''], ['Mercury', soonText, '']]} /></section>
          <section className="card"><PanelTitle title="KB entries">{data ? 'Which copy fired' : soonText}</PanelTitle>{data && [
            ['KB-214', 'In review', data.kbTitle + ' · EN copy used in the Today card'],
            ['KB-176', 'Approved', 'Not used today — no health question'],
            ['KB-198', 'Approved', 'Not used today — no money Ask'],
          ].map(([id, status, note]) => <div className="list-row person" key={id}><Pill tone={status === 'Approved' ? 'gold' : 'blue'}>{status}</Pill><div><b>{id === 'KB-214' ? <a href="/design-gallery/kb/KB-214">{id}</a> : id}</b><small>{note}</small></div></div>)}
            <p className="footnote">Version pin<br /><code>{data?.pin ?? soonText}</code></p>
          </section>
        </div>
      </div>
    </div>
    {session && ['owner', 'admin', 'tester'].includes(session.role) && <HomeInspector csrf={session.csrf} />}
  </>;
}

export function Portal({ screen, session, carTechnical }: { screen: string; session?: StaffSession; carTechnical?: readonly CarTechnical[] }) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [notice, setNotice] = useState(0);
  const [load, setLoad] = useState<{ screen: string; result: Awaited<ReturnType<typeof loadStaffScreen>> }>();
  const [runs, setRuns] = useState(0);
  const soon = () => setNotice(value => value + 1);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setNotice(value => value + 1);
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
  useEffect(() => {
    if (gallery || !hasSession || !isStaffScreen(screen)) return;
    const request = new AbortController();
    void loadStaffScreen(screen, request.signal).then(result => {
      if (!request.signal.aborted) setLoad({ screen, result });
    });
    return () => request.abort();
  }, [screen, gallery, hasSession, runs]);

  const result = load?.screen === screen ? load.result : undefined;
  if (screen === '' || screen === 'signin/otp' || (!gallery && (!hasSession || (result && 'status' in result && result.status === 'signin')))) {
    return <><SignIn otp={screen === 'signin/otp'} gallery={gallery} soon={soon} />
      {notice > 0 && <div className="notice" role="status">{soonText}</div>}</>;
  }
  const view = result && 'screen' in result ? result : undefined;
  const prefix = gallery ? '/design-gallery' : '';
  const run = gallery ? soon : () => setRuns(value => value + 1);

  if (!session) return <SignIn brand={<Brand />} />;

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
      setSignOutError(data.error === staffCopy['admin.staffCsrfFailed']
        ? staffCopy['admin.staffCsrfFailed'] : staffCopy['admin.staffSignOutFailed']);
    } catch {
      setSignOutError(staffCopy['admin.staffSignOutFailed']);
    } finally {
      setSigningOut(false);
    }
  }

  const pages: Record<string, ReactNode> = {
    dashboard: <Dashboard />, users: <Users soon={soon} />, inspector: <Inspector soon={soon} session={session} />,
    ask: <Ask soon={soon} />, kb: <Knowledge session={session} />, 'kb/KB-214': <KnowledgeEntry soon={soon} />,
    brands: <Brands soon={soon} carTechnical={carTechnical} csrf={session?.csrf} />, flags: <Flags />, audit: <Audit />,
  };
  return <NoticeContext.Provider value={notice}><div className="shell"><aside className="sidebar"><Brand /><nav aria-label="Admin portal">
    {groups.map(([label, ...links]) => <div className="nav-group" key={label}><p className="eyebrow">{label}</p>{links.map(([route, title, symbol]) =>
      <a key={route} href={prefix + '/' + route} aria-current={screen.split('/')[0] === route ? 'page' : undefined}><NavIcon name={symbol} />{title}{route === 'kb' && gallery && <Pill tone="plum">3</Pill>}</a>
    )}</div>)}
  </nav><div className="account"><button type="button" className="button" disabled={signingOut}
    onClick={() => void signOut(session.csrf)}>{staffCopy['admin.staffSignOut']}</button>
    {signOutError && <p role="alert">{signOutError}</p>}</div></aside>
    <div><header className="topbar">
      <button className="button search" onClick={soon}>⌕　Find users, KB, flags <kbd>⌘K</kbd></button>
      <Pill tone="gold">Staging</Pill><Pill tone="plum">{session.role}</Pill>
      <button className="button" aria-label="Notifications" onClick={soon}><Icon name="bell" size={15} /></button>
    </header><main className="content">{screen === 'brands' ? <Brands soon={soon} data={gallery} /> :
      <StaffPage screen={screen} view={view} gallery={gallery} soon={soon} run={run} />}</main></div>
    {notice > 0 && <div className="notice" role="status">{soonText}</div>}
  </div></NoticeContext.Provider>;
}

const titles: Record<StaffView['screen'], string> = {
  dashboard: copy['admin.dashboard'], users: copy['admin.users'], inspector: copy['admin.inspector'],
  ask: copy['admin.ask'], kb: copy['admin.kb'], 'kb/KB-214': copy['admin.kbEntry'],
  flags: copy['admin.flags'], audit: copy['admin.audit'],
};

function StaffPage({ screen, view, gallery, soon, run }: {
  screen: string; view?: StaffView; gallery?: Gallery; soon: () => void; run: () => void;
}) {
  if (!isStaffScreen(screen)) return null;
  if (!gallery && !view) return <Heading title={titles[screen]}>{soonText}</Heading>;
  switch (screen) {
    case 'dashboard': return <Dashboard data={gallery} live={view?.screen === screen ? view.data : undefined} />;
    case 'users': return <Users soon={soon} data={gallery} live={view?.screen === screen ? view.data : []} />;
    case 'inspector': return <Inspector run={run} data={gallery} live={view?.screen === screen ? view.data : undefined} />;
    case 'ask': return <Ask soon={soon} data={gallery} live={view?.screen === screen ? view.data : []} />;
    case 'kb': return <Knowledge data={gallery} live={view?.screen === screen ? view.data : []} />;
    case 'kb/KB-214': return <KnowledgeEntry soon={soon} data={gallery} live={view?.screen === screen ? view.data : undefined} />;
    case 'flags': return <Flags soon={soon} data={gallery} live={view?.screen === screen ? view.data : []} />;
    case 'audit': return <Audit data={gallery} live={view?.screen === screen ? view.data : []} />;
  }
}
