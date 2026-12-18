'use client';
import { MobileDetail, MobileList } from './mobile';


import { useState, type ReactNode } from 'react';
import { brandsNamesCopy, catalogue } from '@bhava360/i18n';
import type { Locale } from '@bhava360/i18n';
import { BottomNav, EmptyState, GlyphIcon, ProfileSwitcher, Sheet, Skeleton } from '@bhava360/ui';
import { SignInCard } from '../../signin/sign-in-card';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { isBrandCategory } from '../../../../api/src/consumer/brand-categories';
import { useToolsOffline } from '../tools-shell';
import { MonitorIcon } from '../me/illustrations';
import { groups, type BrandsDisplay, type RowData, type Screen, type Tone } from './display';
import './brands.css';
import type { VehicleComfort } from '../../../../api/src/consumer/car-d16';
import { CarDetail, CarList, CarLoadState } from './car-brands';
import type { CarReading, CarRow, CarSign } from '../../../../api/src/consumer/car-reading';

type Action = (label: string) => void;
type Text = (key: BrandsKey) => string;
type Icon = Parameters<typeof GlyphIcon>[0]['name'];

const root = '/more/brands';
const toneLabels = { good: 'brandsGood', neutral: 'brandsNeutral', skip: 'brandsSkip' } as const;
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

function ActionButton({ children, label, act, icon, primary = false }: {
  children?: ReactNode;
  label: string;
  act: Action;
  icon?: Icon;
  primary?: boolean;
}) {
  return (
    <button className="brands-action" data-primary={primary} type="button"
      onClick={() => act(label)}>
      {icon && <GlyphIcon name={icon} size={16} />}
      {label}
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

function Person({ t, act, person }: {
  t: Text; act: Action; person: BrandsDisplay['person'];
}) {
  return (
    <>
      <div className="brands-person">
        <span aria-hidden="true" className="brands-avatar">{Array.from(person.name)[0]}</span>
        <div title={[person.localBirth, person.city].filter(Boolean).join(' · ') || undefined}>
          <strong>{person.profileLabel}</strong><span>{person.birthStar}</span>
        </div>
        <ActionButton act={act} icon="swap" label={t('brandsSwitchProfile')} />
      </div>
      <div className="brands-person-help">
        {person.birthStar && <p>{t('brandsBirthStarHelp')}</p>}
        <p>{t('brandsSwitchHelp')}</p>
      </div>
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
  const sample = !!data.sample;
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

function CategoryGrid({ t, href, base, locale }: Pick<LinkedProps, 't' | 'href' | 'base'> & { locale: Locale }) {
  const c = catalogue(locale);
  const labels = {
    brandsBikes: c.toolsCategoryBikes,
    brandsTvs: c.toolsCategoryTvs,
    brandsClothing: c.toolsCategoryClothing,
    brandsFuel: c.toolsCategoryFuel,
  } as Partial<Record<BrandsKey, string>>;
  return <>
    <p>{c.toolsBrandIntro}</p>
    <div className="brands-grid">
      {categoryTiles.map(([key, icon, page], index) => (
        <a key={key} className="brands-tile" data-tile={index} href={href(base + '/' + page)}>
          <span className="brands-tile-top">
            <span className="brands-icon"><CategoryIcon icon={icon} /></span><GlyphIcon name="chev" />
          </span>
          <strong>{labels[key] ?? t(key)}</strong>
        </a>
      ))}
    </div>
    <p className="brands-footer">{c.toolsManufacturers}</p>
  </>;
}

function Row({ name, sound, description, label, tone, href, act }: {
  name: string;
  sound: string;
  description?: string;
  label?: string;
  tone?: Tone;
  href?: string;
  act?: Action;
}) {
  const content = <>
    <Sound>“{sound}”</Sound>
    <span className="brands-row-copy">
      <span className="brands-row-title">
        <strong>{name}</strong>
        {tone && <Tag tone={tone}>{label}</Tag>}
      </span>
      {description && <span>{description}</span>}
    </span>
    {href && <GlyphIcon name="chev" />}
  </>;
  return href
    ? <a className="brands-row" href={href}>{content}</a>
    : act ? <button className="brands-row" type="button" onClick={() => act(name)}>{content}</button>
      : <div className="brands-row">{content}</div>;
}

function Mobiles({ t, act, data, soon, href }: LinkedProps) {
  const sample = !!data.sample;
  const row = ({ row: [name, sound], note }: RowData) =>
    <Row key={name} name={name} sound={sound} description={sample && note ? t(note) : undefined} act={sample ? act : undefined} />;
  const notes = { good: 'brandsMobileGood', neutral: 'brandsMobileNeutral', skip: 'brandsMobileSkip' } as const;
  return (
    <>
      <ProfileHero t={t} act={act} data={data} hub={false} />
      <Safety title={t('brandsSafetyMobile')}>{t('brandsSafetyExtra')}</Safety>
      {sample ? <div className="brands-mobile-actions">
        <a className="brands-panel brands-mobile-day" href={href('/planning/dates/results?activity=purchase')}>
          <span className="brands-icon"><GlyphIcon name="calday" size={21} /></span>
          <span><strong>{t('brandsDay')}</strong><span>{t('brandsPlanner')}</span></span>
          <GlyphIcon name="chev" />
        </a>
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

function LiveList({ t, act, data, href, base, screen, empty, searchLabel, guide }: LinkedProps & {
  screen: Exclude<Screen, 'hub'>;
  empty: string;
  searchLabel: string;
  guide: string;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Tone | 'all'>('all');
  const activity = screen === 'bikes' ? 'vehicle-purchase' : 'purchase';
  const filtered = data.rows.filter(({ row: [name], group }) =>
    (filter === 'all' || filter === group) &&
    name.toLowerCase().includes(query.trim().toLowerCase()));
  const brandRow = ({ row: [name, sound, page], group }: RowData) => (
    <Row key={name} name={name} sound={sound}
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

export function Brands({ locale, screen, brandName, mobileDetail, data, state = 'ready', signedOut, profiles = [], active, select, retry,
  explicitLocale = false, base = root, date, carV3, sampleLink, galleryContent }: {
  locale: Locale;
  screen: Screen;
  brandName?: string;
  mobileDetail?: boolean;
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
  sampleLink?: boolean;
  galleryContent?: ReactNode;
  carV3?: { comfort?: VehicleComfort | null; comfortTrace?: readonly string[]; person: string; rows?: readonly CarRow[]; reading?: CarReading; rising?: CarSign | null; sample?: boolean; ruleChain?: readonly string[] };
}) {
  const { common: c, text: t } = brandsCatalogue(locale);
  const offline = useToolsOffline();
  const [sheet, setSheet] = useState('');
  const [switcher, openSwitcher] = useState(false);
  const act: Action = label => {
    if (select && (label === t('brandsSwitch') || label === t('brandsSwitchProfile'))) openSwitcher(true);
    else if (data?.sample) setSheet(label);
  };
  const href = (path: string) => {
    const [pathname, existing] = path.split('?');
    const query = new URLSearchParams(existing);
    if (locale !== 'en' || explicitLocale) query.set('lang', locale);
    if (pathname === base || pathname.startsWith(base + '/')) {
      if (date) query.set('date', date);
      if (sampleLink) query.set('sample', '1');
    }
    return query.size ? pathname + '?' + query : pathname;
  };
  const copy = brandsNamesCopy(locale);
  const toolCopy = catalogue(locale);
  const brand = brandName;
  const isCar = screen === 'cars' || Boolean(brand && !mobileDetail);
  const back = screen === 'hub' ? '/more' : mobileDetail ? base + '/mobiles' : brand ? base + '/cars' : base;
  const titles: Record<string, string> = { hub: t('brandsHub'), cars: t('brandsV3Cars'), mobiles: t('brandsMobiles'), bikes: t('brandsBikes'), laptops: t('brandsLaptops'), tvs: t('brandsTvs'), banks: t('brandsBanks'), clothing: t('brandsClothing'), fuel: t('brandsFuel') };
  return (
    <main className="phone-shell brands-shell" lang={locale} data-screen={screen} data-car-v3={isCar || undefined}>
      <header className="brands-header">
        <a href={href(back)} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
        <h1>{brand ?? titles[screen]}</h1>
        {carV3 ? (select
          ? <button className="car-avatar" type="button" aria-label={t('brandsSwitchProfile')} onClick={() => openSwitcher(true)}>{Array.from(carV3.person)[0]}</button>
          : <span className="car-avatar" aria-hidden="true">{Array.from(carV3.person)[0]}</span>)
          : !isCar && <Orb />}
      </header>
      <div className="brands-content">
        {galleryContent}
        {signedOut && <SignInCard locale={locale} />}
        {state === 'loading' && (isCar ? <CarLoadState locale={locale} /> : <Skeleton locale={locale} label={brand ?? titles[screen]} retry={retry} />)}
        {isCar && state === 'error' && <CarLoadState locale={locale} retry={retry} />}
        {!signedOut && (state === 'empty' || state === 'error' && !isCar) && (
          <div className="brands-panel">
            <EmptyState title={state === 'error' ? c.homeLiveError : active ? copy.brandsTryProfile : c.dsEmpty} />
            {state === 'error' && <ActionButton label={c.homeLiveRetry} act={() => retry?.()} />}
            {state === 'empty' && (
              <ActionButton label={active ? t('brandsSwitchProfile') : c.addProfile}
                act={() => active ? openSwitcher(true) : window.location.assign(href('/more/me/family'))} />
            )}
          </div>
        )}
        {screen === 'hub' && (data?.sample ? <Hub t={t} act={act} href={href} base={base} data={data} soon={copy.brandsTrySearch} />
          : <CategoryGrid t={t} href={href} base={base} locale={locale} />)}
        {state !== 'loading' && data && screen === 'mobiles' && ((data.sample || !data.mobile)
          ? <Mobiles t={t} act={act} href={href} base={base} data={data} soon={copy.brandsTrySearch} />
          : <>
            <Person t={t} act={act} person={data.person} />
            <MobileList rows={data.mobile ?? []} locale={locale} href={slug => href(base + '/' + slug)} />
            {data.timeUnknown && <a href={href('/more/me')}>{toolCopy.homeV13AddTime}</a>}
          </>)}
        {mobileDetail && data?.mobileDetail && <MobileDetail row={data.mobileDetail} locale={locale} edit={data.timeUnknown ? href('/more/me') : undefined} />}
        {state === 'ready' && data && !data.sample && isBrandCategory(screen) && screen !== 'cars' && screen !== 'mobiles' &&
          <LiveList t={t} act={act} href={href} base={base} screen={screen} data={data} soon="" empty={copy.brandsTrySearch} searchLabel={copy.brandsSearchCategory}
            guide={screen === 'bikes' ? t('brandsPracticalExtra') : copy.brandsPurchaseGuide} />}
        {carV3?.rows && <CarList locale={locale} name={carV3.person} rows={carV3.rows} base={base} href={href} rising={carV3.rising} sample={carV3.sample} comfort={carV3.comfort} comfortTrace={carV3.sample ? carV3.comfortTrace : undefined} />}
        {carV3?.reading && <CarDetail locale={locale} person={carV3.person} reading={carV3.reading}
          href={href} sample={carV3.sample} ruleChain={carV3.ruleChain} aiLine={data?.aiLine}
          comfort={carV3.comfort} comfortTrace={carV3.sample ? carV3.comfortTrace : undefined} comfortHref={href(base + '/cars') + '#vehicle-comfort'} />}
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
