'use client';

import { useState, type ReactNode } from 'react';
import { brandsNamesCopy } from '@bhava360/i18n';
import type { Locale } from '@bhava360/i18n';
import { BottomNav, EmptyState, GlyphIcon, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import { SignInCard } from '../../signin/sign-in-card';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { isBrandCategory } from '../../../../api/src/consumer/brand-categories';
import { brandsPaint } from '../../../lib/brands-paint';
import { MonitorIcon } from '../me/illustrations';
import { groups, type Brand, type BrandsDisplay, type Model, type RowData, type Screen, type Tone } from './display';
import './brands.css';
import { CarDetail, CarList } from './car-brands';
import type { CarReading, CarRow } from '../../../../api/src/consumer/car-reading';

type Action = (label: string) => void;
type Text = (key: BrandsKey) => string;
type Icon = Parameters<typeof GlyphIcon>[0]['name'];

const root = '/more/brands';
const vehiclePlanner = '/planning/dates/results?activity=vehicle-purchase';
const detailLabels = { neutral: 'brandsNeutral', good: 'brandsGoodForYou', skip: 'brandsSkipForYou' } as const;
const toneLabels = { good: 'brandsGood', neutral: 'brandsNeutral', skip: 'brandsSkip' } as const;
const modelLabels = { good: 'brandsModelGood', neutral: 'brandsModelNeutral', skip: 'brandsModelSkip' } as const;
const categoryTiles = [
  ['brandsCars', 'car', 'cars', 'brandsCarsCount'],
  ['brandsMobiles', 'phone', 'mobiles', 'brandsMobilesCount'],
  ['brandsBikes', 'scooter', 'bikes', undefined],
  ['brandsLaptops', 'laptop', 'laptops', undefined],
  ['brandsTvs', 'monitor', 'tvs', undefined],
  ['brandsBanks', 'bank', 'banks', undefined],
  ['brandsClothing', 'shirt', 'clothing', undefined],
  ['brandsFuel', 'fuel', 'fuel', undefined],
] as const;

const categoryPaths = {
  scooter: 'M6 15h7l3-8h3 M17 7l2 5h-4 M5 15v-3h5 M7 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  laptop: 'M5 15V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v9 M5 15h14l2 4H3l2-4Z',
  bank: 'M2 8l10-5 10 5 M3 20h18 M5 17V9m5 8V9m4 8V9m5 8V9',
  shirt: 'M8 4 3 7l2 5 3-1v9h8v-9l3 1 2-5-5-3a4 4 0 0 1-8 0Z',
  fuel: 'M4 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15H4Zm0-9h9m0 2h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0v-6l-3-3',
};

function CategoryIcon({ icon }: { icon: (typeof categoryTiles)[number][1] }) {
  if (icon === 'car' || icon === 'phone') return <GlyphIcon name={icon} size={22} />;
  if (icon === 'monitor') return <MonitorIcon />;
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={categoryPaths[icon]} />
    </svg>
  );
}

function Mandala() {
  return (
    <svg className="brands-mandala" viewBox="-94 -94 188 188" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        <circle r="92" />
        <circle r="75" />
        {Array.from({ length: 12 }, (_, index) => (
          <ellipse key={index} cy="-57" rx="11" ry="32" transform={`rotate(${index * 30})`} />
        ))}
      </g>
      {Array.from({ length: 24 }, (_, index) => (
        <circle key={index} cx="85.5" r="2.2" fill="currentColor" transform={`rotate(${index * 15})`} />
      ))}
    </svg>
  );
}

function Orb() {
  return (
    <span className="brands-orb" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0Z" /></svg>
    </span>
  );
}

function ActionButton({ children, label, act, icon, primary = false, iconOnly = false }: {
  children?: ReactNode;
  label: string;
  act: Action;
  icon?: Icon;
  primary?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <button className="brands-action" data-primary={primary} type="button"
      aria-label={iconOnly ? label : undefined} onClick={() => act(label)}>
      {icon && <GlyphIcon name={icon} size={16} />}
      {!iconOnly && label}
      {children}
    </button>
  );
}

function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className="brands-tag" data-tone={tone}>{children}</span>;
}

function Sound({ children }: { children: ReactNode }) {
  return <span className="brands-sound">{children}</span>;
}

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <div className="brands-section-title"><h2>{children}</h2>{aside && <span>{aside}</span>}</div>;
}

function Safety({ title, children }: { title: string; children: ReactNode }) {
  return <div className="brands-safety"><GlyphIcon name="shield" size={17} /><p><strong>{title}</strong>{' '}{children}</p></div>;
}

function Footer({ t }: { t: Text }) {
  return <footer className="brands-footer">{t('brandsFooter')}<br />{t('brandsLiveFooter')}</footer>;
}

function Person({ t, act, person, detail = false, compact = false }: {
  t: Text; act: Action; person: BrandsDisplay['person']; detail?: boolean; compact?: boolean;
}) {
  return (
    <>
      <div className="brands-person">
        <span aria-hidden="true" className="brands-avatar">{Array.from(person.name)[0]}</span>
        <div title={[person.localBirth, person.city].filter(Boolean).join(' · ') || undefined}>
          <strong>{person.profileLabel}</strong><span>{person.birthStar}</span>
        </div>
        <ActionButton act={act} icon="swap" label={t(detail ? 'brandsSwitchProfile' : 'brandsSwitch')} />
      </div>
      {!compact && <div className="brands-person-help">
        {person.birthStar && <p>{t('brandsBirthStarHelp')}</p>}
        <p>{t('brandsSwitchHelp')}</p>
      </div>}
    </>
  );
}

function AiBadge({ t }: { t: Text }) {
  return <span className="brands-ai">✦ {t('brandsAi')}</span>;
}

function ProfileHero({ t, act, hub, data }: { t: Text; act: Action; hub: boolean; data: BrandsDisplay }) {
  return (
    <section className="brands-panel brands-hero">
      <Mandala />
      <h2>{t(hub ? 'brandsHero' : 'brandsMobileHero')}{' '}<em>{t(hub ? 'brandsHeroAccent' : 'brandsMobileAccent')}</em></h2>
      <Person t={t} act={act} person={data.person} />
      {data.needsBirthTime && <p>{t('brandsAddBirthTime')}</p>}
      {hub && data.intro && (
        <div className="brands-intro"><Orb /><p>{data.aiLine && <><AiBadge t={t} />{' '}</>}{data.intro}</p></div>
      )}
    </section>
  );
}

type ContentProps = { t: Text; act: Action; data: BrandsDisplay; soon: string };
type LinkedProps = ContentProps & { href: (path: string) => string; base: string };

function Hub({ t, act, href, base, data, soon }: LinkedProps) {
  const sample = !!data.sampleDay;
  return (
    <>
      <ProfileHero t={t} act={act} data={data} hub />
      <section>
        <SectionTitle>{t('brandsCategories')}</SectionTitle>
        <div className="brands-grid">
          {categoryTiles.map(([key, icon, page, count], index) => {
            const content = <>
              <span className="brands-tile-top">
                <span className="brands-icon"><CategoryIcon icon={icon} /></span>
                {(!sample || count) && <GlyphIcon name="chev" />}
              </span>
              <strong>{t(key)}</strong>
              <span>{count && (sample ? t(count) : data.counts
                ? t('brandsCount').replace('{count}', String(data.counts[page])) : null)}</span>
            </>;
            return !sample || count
              ? <a key={key} className="brands-tile" data-tile={index} href={href(base + '/' + page)}>{content}</a>
              : <button key={key} className="brands-tile" data-tile={index} type="button" onClick={() => act(t(key))}>{content}</button>;
          })}
        </div>
      </section>
      <Safety title={t('brandsSafety')}>{t('brandsSafetyHub')}</Safety>
      <Footer t={t} />
    </>
  );
}

function Row({ name, sound, description, label, tone, model, highlight, href, act }: {
  name: string;
  sound: string;
  description?: string;
  label?: string;
  tone?: Tone;
  model?: boolean;
  highlight?: boolean;
  href?: string;
  act?: Action;
}) {
  const content = <>
    <Sound>“{sound}”</Sound>
    <span className="brands-row-copy">
      <span className="brands-row-title">
        <strong>{highlight ? <><mark>{name.slice(0, 2)}</mark>{name.slice(2)}</> : name}</strong>
        {!model && tone && <Tag tone={tone}>{label}</Tag>}
      </span>
      {description && <span>{description}</span>}
      {model && tone && <Tag tone={tone}>{label}</Tag>}
    </span>
    {!model && href && <GlyphIcon name="chev" />}
  </>;
  return href
    ? <a className="brands-row" href={href}>{content}</a>
    : act ? <button className="brands-row" type="button" data-model={model} onClick={() => act(name)}>{content}</button>
      : <div className="brands-row">{content}</div>;
}

function searchState(query: string, data: BrandsDisplay) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return 'list';
  if (normalized === 'to') return 'typing';
  if (normalized === 'nexon') return 'model';
  if (normalized === 'lucid') return 'lucid';
  if (data.rows.some(({ row: [name, , names] }) =>
    name.toLowerCase() === normalized ||
    names?.split(', ').some(item => item.toLowerCase() === normalized)) ||
    Object.values(data.models ?? {}).some(list => list.some(([name]) => name.toLowerCase() === normalized))) {
    return 'soon';
  }
  return 'missing';
}

function normalizeCarSearch(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
}

function Cars({ t, act, href, base, data, soon }: LinkedProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Tone | 'all'>('all');
  const sample = !!data.sampleDay;
  const normalized = normalizeCarSearch(query);
  const state = sample ? searchState(query, data) : normalized ? 'search' : 'list';
  const { rows, models } = data;
  const brandByName = (name: string) => rows.find(entry => entry.row[0] === name);
  const inGroup = (group: Tone | null) => rows.filter(entry => entry.group === group);
  const brandRow = (brand: RowData | undefined, highlight = false, prefix = '') => {
    if (!brand) return null;
    const { row: [name, sound, names, page], group } = brand;
    return <Row key={name} name={name} sound={sound} description={names ? prefix + names : t('brandsModelsSoon')}
      label={group ? t(toneLabels[group]) : undefined} tone={group ?? undefined} highlight={highlight}
      href={page ? href(base + '/' + page) : undefined} act={act} />;
  };
  const modelRow = ([name, sound, style, tone]: Model, brand: string, path?: string) => (
    <Row key={brand + name} model name={name} sound={sound} description={brand + ' · ' + t(style)}
      label={tone ? t(modelLabels[tone]) : undefined} tone={tone} href={path} act={sample ? act : undefined} />
  );
  const shownGroups = filter === 'all' ? groups : [filter];
  return (
    <>
      {!sample && <div className="brands-list-profile">
        <Person t={t} act={act} person={data.person} compact />
        {data.needsBirthTime && <p>{t('brandsAddBirthTime')}</p>}
      </div>}
      <div className="brands-search-tools">
        <div className="brands-search" data-filled={!!query}>
          <GlyphIcon name="search" size={19} />
          <input value={query} onChange={event => { setQuery(event.target.value); if (sample) setFilter('all'); }}
            type="text" inputMode="search" autoComplete="off" maxLength={50}
            aria-label={t('brandsSearch')} placeholder={t('brandsSearch')} />
          {query
            ? <button type="button" aria-label={t('brandsClear')} onClick={event => {
              setQuery('');
              event.currentTarget.parentElement?.querySelector('input')?.focus();
            }}><GlyphIcon name="plus" size={20} /></button>
            : sample && <ActionButton label={t('brandsVoiceSearch')} act={act} icon="mic" iconOnly />}
        </div>
        <div className="brands-filters">
          {(['all', ...groups] as const).map(tone => (
            <button key={tone} type="button" data-tone={tone} aria-pressed={filter === tone} onClick={() => setFilter(tone)}>
              {tone === 'all' ? t('brandsAll') : t(toneLabels[tone])}{' '}
              <span>{tone === 'all' ? rows.length : inGroup(tone).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="brands-results" aria-live="polite">
        {state === 'list' && <>
          <Safety title={t('brandsSafety')}>{sample ? t('brandsSafetyCars') : t('brandsLiveSafetyCars').replace('{name}', () => data.person.name)}</Safety>
          {shownGroups.map(tone => {
            const brands = inGroup(tone);
            if (!sample && !brands.length && filter === 'all') return null;
            return (
              <section key={tone}>
                <h2 className="brands-kicker">{t(tone === 'skip' ? 'brandsSkipForYou' : toneLabels[tone])} · {brands.length}</h2>
                <div className="brands-panel brands-rows">
                  {brands.length ? brands.map(brand => brandRow(brand)) : <p className="brands-query-soon">{soon}</p>}
                </div>
              </section>
            );
          })}
          {filter === 'all' && inGroup(null).length > 0 && (
            <div className="brands-panel brands-rows">{inGroup(null).map(brand => brandRow(brand))}</div>
          )}
          <Footer t={t} />
        </>}
        {state === 'search' && (() => {
          const nameMatches = (name: string) => normalizeCarSearch(name).includes(normalized);
          const searchable = filter === 'all' ? rows : inGroup(filter);
          const matchingBrands = searchable.filter(({ row: [name] }) => nameMatches(name));
          const modelMatches = searchable.flatMap(({ row: [name, , , slug] }) =>
            (slug ? models?.[slug] ?? [] : []).filter(([model]) => nameMatches(model))
              .map(model => ({ name, model, path: href(base + '/' + slug) })));
          return matchingBrands.length || modelMatches.length ? <section>
            <h2 className="brands-kicker">{t('brandsResults')} · {matchingBrands.length + modelMatches.length}</h2>
            <div className="brands-panel brands-rows">
              {matchingBrands.map(brand => brandRow(brand))}
              {modelMatches.map(({ name, model, path }) => modelRow(model, name, path))}
            </div>
          </section> : <p className="brands-panel brands-query-soon">{soon}</p>;
        })()}
        {state === 'typing' && <>
          <section>
            <h2 className="brands-kicker">{t('brandsResults')} · 1</h2>
            <div className="brands-panel brands-rows">{brandRow(brandByName('Toyota'), true)}</div>
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsToyotaModels')}</h2>
            <div className="brands-panel brands-rows">{models?.toyota?.slice(0, 4).map(model => modelRow(model, 'Toyota')) ?? soon}</div>
            <p className="brands-tip">{t('brandsModelTip')}</p>
          </section>
        </>}
        {state === 'model' && <>
          <section>
            <h2 className="brands-kicker">{t('brandsModelFound')}</h2>
            <div className="brands-panel brands-found">
              <div className="brands-found-title"><h3><mark>Nexon</mark></h3><Tag tone={sample ? "skip" : "neutral"}>{sample ? t('brandsModelSkip') : soon}</Tag></div>
              <p>{sample ? t('brandsNexon') : soon}</p>
              {brandRow(brandByName('Tata Motors'), false, t('brandsBrand') + ' · ')}
            </div>
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsOtherTata')}</h2>
            <div className="brands-panel brands-rows">{models?.tata.map(model => modelRow(model, 'Tata Motors')) ?? soon}</div>
          </section>
        </>}
        {(state === 'missing' || state === 'lucid') && <>
          <section className="brands-panel brands-missing">
            <Orb />
            <h2>{t('brandsMissing')}</h2>
            <p>{sample && state === 'lucid' ? t('brandsMissingText').replace('{name}', 'Lucid') : soon}</p>
            <ActionButton act={act} label={t('brandsAsk')} icon={sample ? 'spark' : 'chat'} primary />
            <ActionButton act={act} label={t('brandsSuggest')} icon="plus" />
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsTry')}</h2>
            <div className="brands-panel brands-rows">{brandRow(brandByName('Toyota'))}{brandRow(brandByName('Kia'))}</div>
          </section>
        </>}
        {state === 'soon' && <p className="brands-panel brands-query-soon">{soon}</p>}
      </div>
    </>
  );
}

function Mobiles({ t, act, data, soon, href }: LinkedProps) {
  const sample = !!data.sampleDay;
  const row = ({ row: [name, sound], note }: RowData) =>
    <Row key={name} name={name} sound={sound} description={sample && note ? t(note) : undefined} act={sample ? act : undefined} />;
  const notes = { good: 'brandsMobileGood', neutral: 'brandsMobileNeutral', skip: 'brandsMobileSkip' } as const;
  return (
    <>
      <ProfileHero t={t} act={act} data={data} hub={false} />
      <Safety title={t('brandsSafetyMobile')}>{t('brandsSafetyExtra')}</Safety>
      {sample ? <div className="brands-mobile-actions">
        <button className="brands-panel brands-mobile-day" type="button" onClick={() => act(t('brandsPlanner'))}>
          <span className="brands-icon"><GlyphIcon name="calday" size={21} /></span>
          <span><strong>{t('brandsDay')}</strong><span>{sample ? t('brandsDayText') : soon} · {t('brandsPlanner')}</span></span>
          <GlyphIcon name="chev" />
        </button>
        <div className="brands-buttons">
          <ActionButton act={act} label={t('brandsAsk')} icon={sample ? 'spark' : 'chat'} primary />
          <ActionButton act={act} label={t('brandsSave')} icon="bookmark" />
        </div>
      </div> : <a className="brands-panel brands-mobile-day" href={href('/planning/dates/results?activity=purchase')}>
        <span className="brands-icon"><GlyphIcon name="calday" size={21} /></span>
        <strong>{t('brandsDay')}</strong><GlyphIcon name="chev" />
      </a>}
      {groups.map(tone => {
        const entries = data.rows.filter(entry => entry.group === tone);
        if (!sample && !entries.length) return null;
        return (
          <section key={tone} className="brands-mobile-group" data-tone={tone}>
            <SectionTitle aside={entries.length}><span className="brands-dot" />{t(tone === 'skip' ? 'brandsSkipForYou' : toneLabels[tone])}</SectionTitle>
            <p>{t(sample ? notes[tone] : tone === 'good' ? 'brandsLiveIntro' : notes[tone])}</p>
            <div className="brands-panel brands-rows">
              {entries.length ? entries.map(row) : <p className="brands-query-soon">{soon}</p>}
            </div>
          </section>
        );
      })}
      {data.rows.some(entry => entry.group === null) && (
        <div className="brands-panel brands-rows">{data.rows.filter(entry => entry.group === null).map(row)}</div>
      )}
      <Footer t={t} />
    </>
  );
}

function BestDay({ t, act, data, href, locale }: LinkedProps & { locale: Locale }) {
  const sample = data.sampleDay;
  const live = data.detail?.day;
  const times = new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: data.timeZone });
  const days = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: data.timeZone });
  const format = ({ start, end }: { start: string; end: string }) =>
    times.formatRange(new Date(start), new Date(end));
  const windows = sample?.windows ?? live?.windows.map(format) ?? [];
  const avoid = sample?.avoid ?? (live?.avoid && format(live.avoid));
  const alternatives = sample?.alternatives.map(([date, time]) => [t(date), time]) ??
    live?.alternatives.map(window => [days.format(new Date(window.start)), format(window)]) ?? [];
  const first = live?.windows[0] ?? live?.alternatives[0];
  const calendarTime = (instant: string) => new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const calendar = first && 'data:text/calendar;charset=utf-8,' + encodeURIComponent([
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bhava360//Brands//EN', 'BEGIN:VEVENT',
    'UID:vehicle-purchase-' + calendarTime(first.start) + '@bhava360',
    'DTSTAMP:' + calendarTime(first.start), 'DTSTART:' + calendarTime(first.start),
    'DTEND:' + calendarTime(first.end), 'SUMMARY:' + t('brandsDay'), 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n'));
  return (
    <section className="brands-panel brands-buy">
      <div className="brands-buy-head">
        <span className="brands-icon"><GlyphIcon name="calday" size={18} /></span>
        <div><h2>{t('brandsDay')}</h2><p>{t(sample ? 'brandsDayText' : windows.length ? 'brandsTodayWindows' : 'brandsNoWindows')}</p></div>
      </div>
      {windows.length > 0 && <div className="brands-windows">
        {windows.map(time => <span key={time} data-tone="good"><GlyphIcon name="clock" size={13} />{time}</span>)}
      </div>}
      {avoid && <div className="brands-windows"><span data-tone="skip"><GlyphIcon name="clock" size={13} />{t('brandsAvoid')} {avoid}</span></div>}
      {alternatives.length > 0 && <div className="brands-grid brands-alternatives">
        {alternatives.map(([date, times]) => (
          <div key={date}><span>{t('brandsAlsoGood')}</span><strong>{date}</strong><p>{times}</p></div>
        ))}
      </div>}
      <div className="brands-buttons">
        {sample ? <>
          <ActionButton act={act} label={t('brandsCalendar')} icon="calday" primary />
          <ActionButton act={act} label={t('brandsPlanner')}><GlyphIcon name="chev" size={15} /></ActionButton>
        </> : <>
          {calendar && <a className="brands-action" data-primary="true" download="vehicle-purchase.ics" href={calendar}>
            <GlyphIcon name="calday" size={16} />{t('brandsCalendar')}
          </a>}
          <a className="brands-action" href={href(vehiclePlanner)}>{t('brandsPlanner')}<GlyphIcon name="chev" size={15} /></a>
        </>}
      </div>
    </section>
  );
}

function Detail({ screen, t, act, data, soon, href, base, locale }: LinkedProps & { screen: string; locale: Locale }) {
  const toyota = screen === 'toyota';
  const sample = !!data.sampleDay;
  const entry = data.rows.find(({ row }) => row[3] === screen);
  if (!entry) return null;
  const { row: [name, sound], group: tone } = entry;
  const models = data.models?.[screen] ?? [];
  const compared = sample
    ? data.rows.filter(({ row }) => ['Tata Motors', 'Kia', 'Skoda'].includes(row[0]))
    : data.rows.filter(({ group, row }) => group === 'good' && row[0] !== name).slice(0, 3);
  const swatches = [
    ['pearl', 'brandsPearl', sample ? t('brandsRisingNote') : data.detail?.colours?.rising],
    ['metallic', 'brandsSilver', t('brandsSilverNote')],
    ['deep', 'brandsBlue', sample ? t('brandsMoonNote') : data.detail?.colours?.moon],
  ] as const;
  const ask = t('brandsAskAbout').replace('{name}', name);
  return (
    <>
      <section className="brands-panel brands-hero brands-detail-hero">
        <Mandala />
        <h2>{name}</h2>
        <div className="brands-detail-tags">
          {tone && <Tag tone={tone}>{t(detailLabels[tone])}</Tag>}
          <Sound>{t('brandsSound').replace('{sound}', sound)}</Sound>
        </div>
        {data.detail?.brandNakshatra && <div className="brands-detail-tags">
          <Sound>{t('brandsNakshatra')} {data.detail.brandNakshatra.name}</Sound>
          <Sound>{t('brandsPada')} {data.detail.brandNakshatra.pada}</Sound>
        </div>}
        <Person t={t} act={act} person={data.person} detail />
        {data.needsBirthTime && <p>{t('brandsAddBirthTime')}</p>}
      </section>
      {(sample || data.detail?.why) && <section className="brands-panel brands-why">
        <div><Orb /><h2>{t((tone ? tone !== 'skip' : toyota) ? 'brandsWhyToyota' : 'brandsWhyHyundai')}</h2>
          {data.detail?.ai && <AiBadge t={t} />}
        </div>
        <p>{sample ? t(toyota ? 'brandsToyotaIntro' : 'brandsHyundaiIntro') : data.detail?.why}</p>
        {sample && <p>{t(toyota ? 'brandsToyotaNote' : 'brandsHyundaiNote')}</p>}
      </section>}
      <Safety title={t('brandsPractical')}>{t('brandsPracticalExtra')}</Safety>
      {models.length > 0 && <section>
        <SectionTitle aside={models.length}>{t('brandsPopular')}</SectionTitle>
        <div className="brands-grid">
          {models.map(([model, sound, style, group]) => {
            const content = <>
              <span className="brands-icon"><GlyphIcon name="car" size={20} /></span>
              <strong>{model}</strong><span>{t(style)}</span>
              {!sample && <Sound>{t('brandsSound').replace('{sound}', sound)}</Sound>}
              {group && <Tag tone={group}>{t(modelLabels[group])}</Tag>}
            </>;
            return sample
              ? <button className="brands-panel brands-model" type="button" key={model} onClick={() => act(model)}>{content}</button>
              : <article className="brands-panel brands-model" key={model}>{content}</article>;
          })}
        </div>
        <p className="brands-tip">{t(sample ? 'brandsModelNote' : 'brandsModelTip')}</p>
      </section>}
      <BestDay t={t} act={act} data={data} soon={soon} href={href} base={base} locale={locale} />
      <section>
        <SectionTitle>{t('brandsColours')}</SectionTitle>
        <div className="brands-panel brands-colours">
          <p>{t(sample ? 'brandsColourNote' : 'brandsPickColour')}</p>
          <div>
            {swatches.map(([color, label, note]) => (
              <div key={color}><span className="brands-swatch" style={{ backgroundColor: brandsPaint[color] }} /><strong>{t(label)}</strong>{note && <span>{note}</span>}</div>
            ))}
          </div>
        </div>
      </section>
      {compared.length > 0 && <section>
        <SectionTitle>{t('brandsCompareTitle')}</SectionTitle>
        <div className="brands-compare">
          {compared.map(({ row: [brand, , names, slug] }) => (
            <article className="brands-panel" key={brand}>
              <h3>{sample && brand === 'Tata Motors' ? 'Tata' : brand}</h3>
              <Tag tone="good">{t('brandsGood')}</Tag>
              {names && <p>{names}</p>}
              {sample ? <ActionButton act={act} label={t('brandsCompare')} />
                : <a className="brands-action" href={href(base + '/' + slug)}>{t('brandsCompare')}</a>}
            </article>
          ))}
        </div>
      </section>}
      <div className="brands-buttons brands-detail-actions">
        {sample ? <ActionButton act={act} label={ask} icon="spark" primary />
          : <a className="brands-action" data-primary="true" href={href('/ask?question=' + encodeURIComponent(ask))}><GlyphIcon name="chat" size={16} />{ask}</a>}
        <ActionButton act={act} label={t('brandsSave')} icon="bookmark" iconOnly />
        <ActionButton act={act} label={t('brandsShare')} icon="share" iconOnly />
      </div>
      {!sample && <div className="brands-panel brands-technical">
        <span className="brands-icon" aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></svg></span>
        <strong>{t('brandsTechnical')}</strong><span className="brands-admin">{t('brandsAdmin')}</span>
      </div>}
      <Footer t={t} />
    </>
  );
}

function LiveList({ t, act, data, href, base, screen, empty, searchLabel, guide }: LinkedProps & {
  screen: Exclude<Screen, 'hub'>;
  empty: string;
  searchLabel: string;
  guide: string;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Tone | 'all'>('all');
  const activity = screen === 'bikes' ? 'vehicle-purchase' : 'purchase';
  const filtered = data.rows.filter(({ row: [name, , names], group }) =>
    (filter === 'all' || filter === group) &&
    (name + ' ' + (names ?? '')).toLowerCase().includes(query.trim().toLowerCase()));
  const brandRow = ({ row: [name, sound, names, page], group }: RowData) => (
    <Row key={name} name={name} sound={sound} description={names}
      tone={group ?? undefined} label={group ? t(toneLabels[group]) : undefined}
      href={page ? href(base + '/' + page) : undefined} />
  );
  return <>
    <section className="brands-panel"><Person t={t} act={act} person={data.person} />
      {data.needsBirthTime && <p>{t('brandsAddBirthTime')}</p>}
    </section>
    <Safety title={t('brandsPractical')}>{guide}</Safety>
    <a className="brands-panel brands-mobile-day" href={href('/planning/dates/results?activity=' + activity)}>
      <span className="brands-icon"><GlyphIcon name="calday" size={21} /></span>
      <span><strong>{t('brandsDay')}</strong></span>
      <GlyphIcon name="chev" />
    </a>
    <>
      <div className="brands-search-tools">
        <div className="brands-search">
          <GlyphIcon name="search" size={19} />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={searchLabel} />
        </div>
        <div className="brands-filters">{(['all', ...groups] as const).map(tone => (
          <button key={tone} type="button" data-tone={tone} aria-pressed={filter === tone} onClick={() => setFilter(tone)}>
            {tone === 'all' ? t('brandsAll') : t(toneLabels[tone])}
          </button>
        ))}</div>
      </div>
      <div className="brands-results" aria-live="polite">
        {!filtered.length && <p>{empty}</p>}
        {groups.map(tone => {
          const rows = filtered.filter(entry => entry.group === tone);
          return rows.length ? <section key={tone} className="brands-mobile-group" data-tone={tone}>
            <SectionTitle aside={rows.length}>{t(toneLabels[tone])}</SectionTitle>
            <div className="brands-panel brands-rows">{rows.map(brandRow)}</div>
          </section> : null;
        })}
        {filtered.some(entry => !entry.group) && <div className="brands-panel brands-rows">
          {filtered.filter(entry => !entry.group).map(brandRow)}
        </div>}
      </div>
    </>
    <Footer t={t} />
  </>;
}

export function Brands({ locale, screen, brandName, data, state = 'ready', signedOut, profiles = [], active, select, retry,
  explicitLocale = false, base = root, date, carV2 }: {
  locale: Locale;
  screen: Screen;
  brandName?: string;
  data: BrandsDisplay | null;
  state?: 'loading' | 'empty' | 'error' | 'ready';
  signedOut?: boolean;
  profiles?: readonly { id: string; name: string }[];
  active?: string | null;
  select?: (id: string) => void;
  retry?: () => void;
  explicitLocale?: boolean;
  base?: string;
  date?: string;
  carV2?: { person: string; rows?: readonly CarRow[]; reading?: CarReading; sample?: boolean; ruleChain?: readonly string[] };
}) {
  const { common: c, text: t } = brandsCatalogue(locale);
  const [sheet, setSheet] = useState('');
  const [switcher, openSwitcher] = useState(false);
  const [notice, setNotice] = useState('');
  const act: Action = label => {
    if (select && (label === t('brandsSwitch') || label === t('brandsSwitchProfile'))) openSwitcher(true);
    else if (data?.sampleDay) setSheet(label);
    else if (label === t('brandsSave')) {
      try {
        if (!active) return;
        localStorage.setItem('bhava-brand:' + active + ':' + screen, 'saved');
        setNotice(t('brandsSaved'));
      } catch {
        setNotice(c.screenErrorMessage);
      }
    } else if (label === t('brandsShare')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('date');
      if (navigator.share) void navigator.share({ url: url.toString() }).catch(() => {});
      else void navigator.clipboard?.writeText(url.toString()).then(() => setNotice(t('brandsShareCopied')), () => setNotice(c.screenErrorMessage));
    }
  };
  const href = (path: string) => {
    const [pathname, existing] = path.split('?');
    const query = new URLSearchParams(existing);
    if (locale !== 'en' || explicitLocale) query.set('lang', locale);
    if (date && (pathname === base || pathname.startsWith(base + '/'))) query.set('date', date);
    return query.size ? pathname + '?' + query : pathname;
  };
  const copy = brandsNamesCopy(locale);
  const brand = brandName ?? data?.rows.find(({ row }) => row[3] === screen)?.row[0];
  const back = screen === 'hub' ? '/more' : brand ? base + '/cars' : base;
  const titles: Record<string, string> = { hub: t('brandsHub'), cars: t('brandsCarsTitle'), mobiles: t('brandsMobiles'), toyota: 'Toyota', hyundai: 'Hyundai', bikes: t('brandsBikes'), laptops: t('brandsLaptops'), tvs: t('brandsTvs'), banks: t('brandsBanks'), clothing: t('brandsClothing'), fuel: t('brandsFuel') };
  return (
    <main className="phone-shell brands-shell" lang={locale} data-screen={screen} data-car-v2={carV2 ? true : undefined}>
      <header className="brands-header">
        <a href={href(back)} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
        <h1>{brand ?? titles[screen]}</h1>
        {carV2 ? (select
          ? <button className="car-avatar" type="button" aria-label={t('brandsSwitchProfile')} onClick={() => openSwitcher(true)}>{Array.from(carV2.person)[0]}</button>
          : <span className="car-avatar" aria-hidden="true">{Array.from(carV2.person)[0]}</span>)
          : <Orb />}
      </header>
      <div className="brands-content">
        {signedOut && <SignInCard locale={locale} />}
        {state === 'loading' && <Skeleton locale={locale} label={brand ?? titles[screen]} retry={retry} />}
        {!signedOut && (state === 'empty' || state === 'error') && (
          <div className="brands-panel">
            <EmptyState title={state === 'error' ? c.homeLiveError : active ? copy.brandsTryProfile : c.dsEmpty} />
            {state === 'error' && <ActionButton label={c.homeLiveRetry} act={() => retry?.()} />}
            {state === 'empty' && (
              <ActionButton label={active ? t('brandsSwitchProfile') : c.addProfile}
                act={() => active ? openSwitcher(true) : window.location.assign(href('/more/me/family'))} />
            )}
          </div>
        )}
        {state !== 'loading' && data && screen === 'hub' && <Hub t={t} act={act} href={href} base={base} data={data} soon={copy.brandsTrySearch} />}
        {state !== 'loading' && data && !carV2 && screen === 'cars' && <Cars t={t} act={act} href={href} base={base} data={data} soon={copy.brandsTrySearch} />}
        {state !== 'loading' && data && screen === 'mobiles' && <Mobiles t={t} act={act} href={href} base={base} data={data} soon={copy.brandsTrySearch} />}
        {state !== 'loading' && data && !carV2 && brand && <Detail screen={screen} t={t} act={act} data={data} href={href} base={base} locale={locale} soon={copy.brandsTrySearch} />}
        {state === 'ready' && data && !data.sampleDay && isBrandCategory(screen) && screen !== 'cars' && screen !== 'mobiles' &&
          <LiveList t={t} act={act} href={href} base={base} screen={screen} data={data} soon="" empty={copy.brandsTrySearch} searchLabel={copy.brandsSearchCategory}
            guide={screen === 'bikes' ? t('brandsPracticalExtra') : copy.brandsPurchaseGuide} />}
        {carV2?.rows && <CarList locale={locale} name={carV2.person} rows={carV2.rows} base={base} href={href} />}
        {carV2?.reading && <CarDetail locale={locale} person={carV2.person} reading={carV2.reading}
          href={href} sample={carV2.sample} ruleChain={carV2.ruleChain} />}
        {notice && <p role="status">{notice}</p>}
      </div>
      <BottomNav floating active="more"
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
        label={c.navigation} />
      {select && <ProfileSwitcher open={switcher} onClose={() => openSwitcher(false)} locale={locale}
        profiles={profiles} selected={active ?? ''} onSelect={select}
        onAdd={() => window.location.assign(href('/more/me/family'))} addLabel={c.addProfile} />}
      <Sheet open={!!sheet} title={sheet} onClose={() => setSheet('')} closeLabel={c.closeSheet}>
        {sheet && state !== 'loading' && <p>{copy.demoContinue}</p>}
      </Sheet>
    </main>
  );
}
