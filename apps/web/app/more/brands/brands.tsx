'use client';

import { useState, type ReactNode } from 'react';
import type { Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { brandsPaint } from '../../../lib/brands-paint';
import { MonitorIcon } from '../me/illustrations';
import { bestDay, cars, groups, mobiles, models, profile, type Tone } from './sample';
import './brands.css';

type Screen = 'hub' | 'cars' | 'mobiles' | 'toyota' | 'hyundai';
type Action = (label: string) => void;
type Text = (key: BrandsKey) => string;
type Icon = Parameters<typeof GlyphIcon>[0]['name'];
type Brand = readonly [name: string, sound: string, models?: string, page?: 'toyota' | 'hyundai'];
type Model = (typeof models)[keyof typeof models][number];

const root = '/more/brands';
const toneLabels = { good: 'brandsGood', neutral: 'brandsNeutral', skip: 'brandsSkip' } as const;
const modelLabels = { good: 'brandsModelGood', neutral: 'brandsModelNeutral', skip: 'brandsModelSkip' } as const;
const categoryTiles = [
  ['brandsCars', 'car', 'cars', 'brandsCarsCount'],
  ['brandsMobiles', 'phone', 'mobiles', 'brandsMobilesCount'],
  ['brandsBikes', 'scooter'],
  ['brandsLaptops', 'laptop'],
  ['brandsTvs', 'monitor'],
  ['brandsBanks', 'bank'],
  ['brandsClothing', 'shirt'],
  ['brandsFuel', 'fuel'],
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

function Technical({ t, description }: { t: Text; description: BrandsKey }) {
  return (
    <aside className="brands-panel brands-technical">
      <span className="brands-icon"><GlyphIcon name="lockx" size={16} /></span>
      <div><strong>{t('brandsTechnical')}</strong><span>{t(description)}</span></div>
      <span className="brands-admin">{t('brandsAdmin')}</span>
    </aside>
  );
}

function Footer({ t }: { t: Text }) {
  return <footer className="brands-footer">{t('brandsFooter')}<br />{t('brandsFooterSample')}</footer>;
}

function Person({ t, act, detail = false }: { t: Text; act: Action; detail?: boolean }) {
  return (
    <div className="brands-person">
      <span aria-hidden="true" className="brands-avatar">{profile.name[0]}</span>
      <div><strong>{t('brandsProfile')}</strong><span>{t('brandsBirthStar')}</span></div>
      <ActionButton act={act} icon="swap" label={t(detail ? 'brandsSwitchProfile' : 'brandsSwitch')} />
    </div>
  );
}

function AiBadge({ t }: { t: Text }) {
  return <span className="brands-ai">✦ {t('brandsAi')}</span>;
}

function ProfileHero({ t, act, hub }: { t: Text; act: Action; hub: boolean }) {
  return (
    <section className="brands-panel brands-hero">
      <Mandala />
      <h2>{t(hub ? 'brandsHero' : 'brandsMobileHero')}{' '}<em>{t(hub ? 'brandsHeroAccent' : 'brandsMobileAccent')}</em></h2>
      <Person t={t} act={act} />
      {hub && (
        <div className="brands-intro"><Orb /><p><AiBadge t={t} /> {t('brandsIntro')}</p></div>
      )}
    </section>
  );
}

function Hub({ t, act, href, soon }: { t: Text; act: Action; href: (path: string) => string; soon: string }) {
  return (
    <>
      <ProfileHero t={t} act={act} hub />
      <section>
        <SectionTitle aside={t('brandsMoreComing')}>{t('brandsCategories')}</SectionTitle>
        <div className="brands-grid">
          {categoryTiles.map(([key, icon, page, count], index) => {
            const content = <>
              <span className="brands-tile-top">
                <span className="brands-icon"><CategoryIcon icon={icon} /></span>
                {page && <GlyphIcon name="chev" />}
              </span>
              <strong>{t(key)}</strong>
              <span>{count ? t(count) : soon}</span>
            </>;
            return page
              ? <a key={key} className="brands-tile" data-tile={index} href={href(root + '/' + page)}>{content}</a>
              : <button key={key} className="brands-tile" data-tile={index} type="button" onClick={() => act(t(key))}>{content}</button>;
          })}
        </div>
      </section>
      <Safety title={t('brandsSafety')}>{t('brandsSafetyHub')}</Safety>
      <Technical t={t} description="brandsTechnicalHub" />
      <Footer t={t} />
    </>
  );
}

function Row({ name, sound, description, label, tone, model, highlight, href, act }: {
  name: string;
  sound: string;
  description: string;
  label?: string;
  tone?: Tone;
  model?: boolean;
  highlight?: boolean;
  href?: string;
  act: Action;
}) {
  const content = <>
    <Sound>“{sound}”</Sound>
    <span className="brands-row-copy">
      <span className="brands-row-title">
        <strong>{highlight ? <><mark>{name.slice(0, 2)}</mark>{name.slice(2)}</> : name}</strong>
        {!model && tone && <Tag tone={tone}>{label}</Tag>}
      </span>
      <span>{description}</span>
      {model && tone && <Tag tone={tone}>{label}</Tag>}
    </span>
    {!model && <GlyphIcon name="chev" />}
  </>;
  return href
    ? <a className="brands-row" href={href}>{content}</a>
    : <button className="brands-row" type="button" data-model={model} onClick={() => act(name)}>{content}</button>;
}

function searchState(query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return 'list';
  if (normalized === 'to') return 'typing';
  if (normalized === 'nexon') return 'model';
  if (normalized === 'lucid') return 'lucid';
  if (groups.some(tone => cars[tone].some(([name, , names]) =>
    name.toLowerCase() === normalized ||
    names?.split(', ').some(item => item.toLowerCase() === normalized))) ||
    Object.values(models).some(list => list.some(([name]) => name.toLowerCase() === normalized))) {
    return 'soon';
  }
  return 'missing';
}

function Cars({ t, act, href, soon }: { t: Text; act: Action; href: (path: string) => string; soon: string }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Tone | 'all'>('all');
  const state = searchState(query);
  const brandRow = ([name, sound, names, page]: Brand, tone: Tone, highlight = false, prefix = '') => (
    <Row key={name} name={name} sound={sound} description={prefix + (names ?? t('brandsModelsSoon'))}
      label={t(toneLabels[tone])} tone={tone} highlight={highlight}
      href={page ? href(root + '/' + page) : undefined} act={act} />
  );
  const modelRow = ([name, sound, style, tone]: Model, brand: string) => (
    <Row key={name} model name={name} sound={sound} description={brand + ' · ' + t(style)}
      label={t(modelLabels[tone])} tone={tone} act={act} />
  );
  const shownGroups = filter === 'all' ? groups : [filter];
  return (
    <>
      <div className="brands-search-tools">
        <div className="brands-search" data-filled={!!query}>
          <GlyphIcon name="search" size={19} />
          <input value={query} onChange={event => { setQuery(event.target.value); setFilter('all'); }}
            type="text" inputMode="search" autoComplete="off" maxLength={50}
            aria-label={t('brandsSearch')} placeholder={t('brandsSearch')} />
          {query
            ? <button type="button" aria-label={t('brandsClear')} onClick={event => {
              setQuery('');
              event.currentTarget.parentElement?.querySelector('input')?.focus();
            }}><GlyphIcon name="plus" size={20} /></button>
            : <ActionButton label={t('brandsVoiceSearch')} act={act} icon="mic" iconOnly />}
        </div>
        <div className="brands-filters">
          {(['all', ...groups] as const).map(tone => (
            <button key={tone} type="button" data-tone={tone} aria-pressed={filter === tone} onClick={() => setFilter(tone)}>
              {tone === 'all' ? t('brandsAll') : t(toneLabels[tone])}{' '}
              <span>{tone === 'all' ? 19 : cars[tone].length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="brands-results" aria-live="polite">
        {state === 'list' && <>
          <Safety title={t('brandsSafety')}>{t('brandsSafetyCars')}</Safety>
          {shownGroups.map(tone => (
            <section key={tone}>
              <h2 className="brands-kicker">{t(tone === 'skip' ? 'brandsSkipForYou' : toneLabels[tone])} · {cars[tone].length}</h2>
              <div className="brands-panel brands-rows">{cars[tone].map(brand => brandRow(brand, tone))}</div>
            </section>
          ))}
          <Technical t={t} description="brandsTechnicalList" />
          <Footer t={t} />
        </>}
        {state === 'typing' && <>
          <section>
            <h2 className="brands-kicker">{t('brandsResults')} · 1</h2>
            <div className="brands-panel brands-rows">{brandRow(cars.good[2], 'good', true)}</div>
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsToyotaModels')}</h2>
            <div className="brands-panel brands-rows">{models.toyota.slice(0, 4).map(model => modelRow(model, 'Toyota'))}</div>
            <p className="brands-tip">{t('brandsModelTip')}</p>
          </section>
        </>}
        {state === 'model' && <>
          <section>
            <h2 className="brands-kicker">{t('brandsModelFound')}</h2>
            <div className="brands-panel brands-found">
              <div className="brands-found-title"><h3><mark>Nexon</mark></h3><Tag tone="skip">{t('brandsModelSkip')}</Tag></div>
              <p>{t('brandsNexon')}</p>
              {brandRow(cars.good[0], 'good', false, t('brandsBrand') + ' · ')}
            </div>
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsOtherTata')}</h2>
            <div className="brands-panel brands-rows">{models.tata.map(model => modelRow(model, 'Tata Motors'))}</div>
          </section>
        </>}
        {(state === 'missing' || state === 'lucid') && <>
          <section className="brands-panel brands-missing">
            <Orb />
            <h2>{t('brandsMissing')}</h2>
            <p>{state === 'lucid' ? t('brandsMissingText').replace('{name}', 'Lucid') : soon}</p>
            <ActionButton act={act} label={t('brandsAsk')} icon="spark" primary />
            <ActionButton act={act} label={t('brandsSuggest')} icon="plus" />
          </section>
          <section>
            <h2 className="brands-kicker">{t('brandsTry')}</h2>
            <div className="brands-panel brands-rows">{brandRow(cars.good[2], 'good')}{brandRow(cars.good[1], 'good')}</div>
          </section>
        </>}
        {state === 'soon' && <p className="brands-panel brands-query-soon">{soon}</p>}
      </div>
    </>
  );
}

function Mobiles({ t, act }: { t: Text; act: Action }) {
  const notes = { good: 'brandsMobileGood', neutral: 'brandsMobileNeutral', skip: 'brandsMobileSkip' } as const;
  return (
    <>
      <ProfileHero t={t} act={act} hub={false} />
      <Safety title={t('brandsSafetyMobile')}>{t('brandsSafetyExtra')}</Safety>
      <div className="brands-mobile-actions">
        <button className="brands-panel brands-mobile-day" type="button" onClick={() => act(t('brandsPlanner'))}>
          <span className="brands-icon"><GlyphIcon name="calday" size={21} /></span>
          <span><strong>{t('brandsDay')}</strong><span>{t('brandsDayText')} · {t('brandsPlanner')}</span></span>
          <GlyphIcon name="chev" />
        </button>
        <div className="brands-buttons">
          <ActionButton act={act} label={t('brandsAsk')} icon="spark" primary />
          <ActionButton act={act} label={t('brandsSave')} icon="bookmark" />
        </div>
      </div>
      {groups.map(tone => (
        <section key={tone} className="brands-mobile-group" data-tone={tone}>
          <SectionTitle aside={mobiles[tone].length}><span className="brands-dot" />{t(tone === 'skip' ? 'brandsSkipForYou' : toneLabels[tone])}</SectionTitle>
          <p>{t(notes[tone])}</p>
          <div className="brands-panel brands-rows">
            {mobiles[tone].map(([name, sound, note]) => <Row key={name} name={name} sound={sound} description={t(note)} act={act} />)}
          </div>
        </section>
      ))}
      <Technical t={t} description="brandsTechnicalList" />
      <Footer t={t} />
    </>
  );
}

function BestDay({ t, act }: { t: Text; act: Action }) {
  return (
    <section className="brands-panel brands-buy">
      <div className="brands-buy-head">
        <span className="brands-icon"><GlyphIcon name="calday" size={18} /></span>
        <div><h2>{t('brandsDay')}</h2><p>{t('brandsDayText')}</p></div>
      </div>
      <div className="brands-windows">
        {bestDay.windows.map(time => <span key={time} data-tone="good"><GlyphIcon name="clock" size={13} />{time}</span>)}
      </div>
      <div className="brands-windows"><span data-tone="skip"><GlyphIcon name="clock" size={13} />{t('brandsAvoid')} {bestDay.avoid}</span></div>
      <div className="brands-grid brands-alternatives">
        {bestDay.alternatives.map(([date, times]) => (
          <div key={date}><span>{t('brandsAlsoGood')}</span><strong>{t(date)}</strong><p>{times}</p></div>
        ))}
      </div>
      <div className="brands-buttons">
        <ActionButton act={act} label={t('brandsCalendar')} icon="calday" primary />
        <ActionButton act={act} label={t('brandsPlanner')}><GlyphIcon name="chev" size={15} /></ActionButton>
      </div>
    </section>
  );
}

function Detail({ screen, t, act }: { screen: 'toyota' | 'hyundai'; t: Text; act: Action }) {
  const toyota = screen === 'toyota';
  const [name, sound] = toyota ? cars.good[2] : cars.skip[1];
  const swatches = [
    ['pearl', 'brandsPearl', 'brandsRisingNote'],
    ['metallic', 'brandsSilver', 'brandsSilverNote'],
    ['deep', 'brandsBlue', 'brandsMoonNote'],
  ] as const;
  const ask = t('brandsAskAbout').replace('{name}', name);
  return (
    <>
      <section className="brands-panel brands-hero brands-detail-hero">
        <Mandala />
        <h2>{name}</h2>
        <div className="brands-detail-tags">
          <Tag tone={toyota ? 'good' : 'skip'}>{t(toyota ? 'brandsGoodForYou' : 'brandsSkipForYou')}</Tag>
          <Sound>{t('brandsSound').replace('{sound}', sound)}</Sound>
        </div>
        <Person t={t} act={act} detail />
      </section>
      <section className="brands-panel brands-why">
        <div><Orb /><h2>{t(toyota ? 'brandsWhyToyota' : 'brandsWhyHyundai')}</h2><AiBadge t={t} /></div>
        <p>{t(toyota ? 'brandsToyotaIntro' : 'brandsHyundaiIntro')}</p>
        <p>{t(toyota ? 'brandsToyotaNote' : 'brandsHyundaiNote')}</p>
      </section>
      <Safety title={t('brandsPractical')}>{t('brandsPracticalExtra')}</Safety>
      <section>
        <SectionTitle aside={models[screen].length}>{t('brandsPopular')}</SectionTitle>
        <div className="brands-grid">
          {models[screen].map(([model, , style, tone]) => (
            <button className="brands-panel brands-model" type="button" key={model} onClick={() => act(model)}>
              <span className="brands-icon"><GlyphIcon name="car" size={20} /></span>
              <strong>{model}</strong><span>{t(style)}</span><Tag tone={tone}>{t(modelLabels[tone])}</Tag>
            </button>
          ))}
        </div>
        <p className="brands-tip">{t('brandsModelNote')}</p>
      </section>
      <BestDay t={t} act={act} />
      <section>
        <SectionTitle>{t('brandsColours')}</SectionTitle>
        <div className="brands-panel brands-colours">
          <p>{t('brandsColourNote')}</p>
          <div>
            {swatches.map(([color, label, note]) => (
              <div key={color}><span className="brands-swatch" style={{ backgroundColor: brandsPaint[color] }} /><strong>{t(label)}</strong><span>{t(note)}</span></div>
            ))}
          </div>
        </div>
      </section>
      <section>
        <SectionTitle>{t('brandsCompareTitle')}</SectionTitle>
        <div className="brands-compare">
          {[cars.good[0], cars.good[1], cars.good[3]].map(([brand, , names], index) => (
            <article className="brands-panel" key={brand}>
              <h3>{index === 0 ? 'Tata' : brand}</h3><Tag tone="good">{t('brandsGood')}</Tag>
              <p>{names}</p><ActionButton act={act} label={t('brandsCompare')} />
            </article>
          ))}
        </div>
      </section>
      <div className="brands-buttons brands-detail-actions">
        <ActionButton act={act} label={ask} icon="spark" primary />
        <ActionButton act={act} label={t('brandsSave')} icon="bookmark" iconOnly />
        <ActionButton act={act} label={t('brandsShare')} icon="share" iconOnly />
      </div>
      <Technical t={t} description="brandsTechnicalDetail" />
      <Footer t={t} />
    </>
  );
}

export function Brands({ locale, screen, explicitLocale = false }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
}) {
  const { common: c, text: t } = brandsCatalogue(locale);
  const [sheet, setSheet] = useState('');
  const href = (path: string) => path + (locale !== 'en' || explicitLocale ? '?lang=' + locale : '');
  const titles = { hub: t('brandsHub'), cars: t('brandsCarTitle'), mobiles: t('brandsMobiles'), toyota: 'Toyota', hyundai: 'Hyundai' };
  return (
    <main className="phone-shell brands-shell" lang={locale} data-screen={screen}>
      <header className="brands-header">
        <a href={href('/more')} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
        <h1>{titles[screen]}</h1>
        <Orb />
      </header>
      <div className="brands-content">
        {screen === 'hub' && <Hub t={t} act={setSheet} href={href} soon={c.comingSoon} />}
        {screen === 'cars' && <Cars t={t} act={setSheet} href={href} soon={c.comingSoon} />}
        {screen === 'mobiles' && <Mobiles t={t} act={setSheet} />}
        {(screen === 'toyota' || screen === 'hyundai') && <Detail screen={screen} t={t} act={setSheet} />}
      </div>
      <BottomNav floating active="more"
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
        label={c.navigation} />
      <Sheet open={!!sheet} title={sheet} onClose={() => setSheet('')} closeLabel={c.closeSheet}>
        <p>{c.comingSoon}</p>
      </Sheet>
    </main>
  );
}
