'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { AreaMedallion, BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { premiumCatalogue, type PremiumKey } from '../../../../../packages/i18n/src/premium';
import { PlanningFeedState, PlanningProfileSwitch, usePlanningProfile } from '../../planning/live-profile';
import { addSaved, listSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import { CalendarArt, HealthArt, HubArt, JourneyArt, WesternArt } from './art';
import { premiumDisplay, premiumEndpoint, usePremiumAreas, type PremiumFeed, type YearPreview } from './feed';
import { samplePrices } from './sample';
import './tokens.css';
import './premium.css';

type Text = (key: PremiumKey) => string;
type Icon = Parameters<typeof GlyphIcon>[0]['name'];
type Screen = 'hub' | 'preview' | 'success' | 'year-2027';

const root = '/more/premium';
const reportId = 'year-2027';
const areas = {
  career: ['premiumCareer', 'work', 'steady'],
  money: ['premiumMoney', 'money', 'warm'],
  'love-marriage': ['premiumRelationships', 'love', 'affection'],
  health: ['premiumHealth', 'health', 'positive'],
} as const;

const reportTitles = {
  career: 'premiumCareer',
  'love-marriage': 'premiumRelationships',
  money: 'premiumMoney',
  health: 'premiumHealth',
  numerology: 'premiumProfile',
  western: 'premiumSun',
} as const;

function IconBox({ icon, tone }: { icon: Icon; tone: string }) {
  let art: ReactNode;
  switch (icon) {
    case 'work': case 'love': case 'money': art = <AreaMedallion kind={icon} />; break;
    case 'calday': art = <CalendarArt />; break;
    case 'health': art = <HealthArt />; break;
    case 'moon': art = <WesternArt />; break;
    default: art = <GlyphIcon name={icon} size={24} />;
  }
  return <span className="premium-iconbox" data-tone={tone}>{art}</span>;
}

function Tag({ children, tone = 'warm' }: { children: ReactNode; tone?: string }) {
  return <span className="premium-tag" data-tone={tone}>{children}</span>;
}

function Checks({ items }: { items: readonly string[] }) {
  return <ul className="premium-checks">{items.map((item, index) => <li key={index}>
    <span className="premium-check"><GlyphIcon name="check2" size={10} /></span>{item}
  </li>)}</ul>;
}

function Price({ t, amount }: { t: Text; amount: string }) {
  return <div className="premium-pills"><strong>{amount}</strong><Tag tone="sample">{t('premiumSamplePrice')}</Tag></div>;
}

function Reading({ t, data, full }: { t: Text; data: YearPreview; full: boolean }) {
  const { summary, periods, shifts, windows, tips } = data;
  return <>
    {!!summary.lines.length && <section className="premium-card premium-short">
      <h2>{t('premiumShort')} {summary.ai && <Tag>✦ AI</Tag>}</h2><Checks items={summary.lines} />
    </section>}
    {!!periods.length && <section><h2>{t('premiumPeriods')}</h2><div className="premium-card premium-periods">
      {periods.map(({ title, dates, text }, index) => <article key={index}>
        {title && <h3>{title}</h3>}{dates && <strong>{dates}</strong>}<p>{text}</p>
      </article>)}
    </div></section>}
    {!!shifts.length && <section><h2>{t('premiumShifts')}</h2><div className="premium-card premium-shifts">
      {(full ? shifts : shifts.slice(0, 1)).map(({ date, text }, index) =>
        <article key={index}><IconBox icon="orbit" tone="warm" /><div><Tag>{date}</Tag><p>{text}</p></div></article>)}
    </div></section>}
    {full && <>
      {!!windows.length && <section><h2>{t('premiumMonths')}</h2><div className="premium-card premium-months">
        {windows.map(({ title, dates, text }, index) =>
          <article className="premium-month-row" key={index}>
            <div className="premium-month-label" data-tone="steady">{dates}</div><div>{title && <h3>{title}</h3>}<p>{text}</p></div>
          </article>)}
      </div></section>}
      {!!data.areas.length && <section><h2>{t('premiumAreas')}</h2><div className="premium-stack">
        {data.areas.map(({ area, text, ai }) => {
          const [title, icon, tone] = areas[area];
          return <article className="premium-card premium-area" key={area}>
            <header><IconBox icon={icon} tone={tone} /><h3>{t(title)}</h3>{ai && <Tag>✦ AI</Tag>}</header>
            <p>{text}</p>
          </article>;
        })}
      </div></section>}
      {!!tips.lines.length && <section><h2>{t('premiumActions')} {tips.ai && <Tag>✦ AI</Tag>}</h2>
        <div className="premium-card premium-actions"><Checks items={tips.lines} /></div>
      </section>}
    </>}
  </>;
}

function previewCacheId(screen: Screen) {
  return screen === 'preview' ? 'premium:year-ahead:2027' : null;
}

export function Premium({ screen, locale, explicitLocale = false }: { screen: Screen; locale: Locale; explicitLocale?: boolean }) {
  const t = premiumCatalogue(locale);
  const c = catalogue(locale);
  const copy = decisionsPremiumCatalogue(locale);
  const endpoint = useCallback(() => premiumEndpoint(screen, locale), [screen, locale]);
  const live = usePlanningProfile<PremiumFeed>(locale, endpoint, previewCacheId(screen));
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [unlock, setUnlock] = useState(false);
  const [bundle, setBundle] = useState(false);
  const [kept, setKept] = useState<SavedItems['report'][]>([]);
  const [saveError, setSaveError] = useState(false);
  const active = live.active;
  const profile = live.profiles.find(person => person.id === active);
  const data = premiumDisplay(live.data, locale);
  const areaPreviews = usePremiumAreas(screen === 'hub' && data?.kind === 'hub' ? active : null, locale);
  const href = (path: string) => path + (explicitLocale || locale !== 'en' ? '?lang=' + locale : '');
  const preview = screen === 'preview';
  const full = screen === 'year-2027';
  const availableSections = data?.kind === 'year' ? ([
    ['premiumShort', data.summary.lines.length],
    ['premiumPeriods', data.periods.length],
    ['premiumShifts', data.shifts.length],
    ['premiumMonths', data.windows.length],
    ['premiumAreas', data.areas.length],
    ['premiumActions', data.tips.lines.length],
  ] as const).filter(([, count]) => count > 0) : [];
  const canPreview = preview && availableSections.length > 0;


  useEffect(() => {
    const refresh = () => setKept(active ? listSaved('report', active) : []);
    refresh();
    setSaveError(false);
    setUnlock(false);
    window.addEventListener(savedChangeEvent, refresh);
    return () => window.removeEventListener(savedChangeEvent, refresh);
  }, [active]);

  const name = profile && copy.dpReportFor.replace('{name}', () => profile.name);
  const profileButton = profile && <button type="button" className="premium-button" onClick={() => setProfilesOpen(true)}
    aria-label={c.dsSwitch + ' ' + profile.name} aria-haspopup="dialog">{profile.name}<GlyphIcon name="down" size={16} /></button>;
  const empty = live.status === 'empty' && active && <p className="premium-card premium-empty">{copy.dpNoReports}</p>;
  const status = <><PlanningFeedState locale={locale} live={live} />{empty}</>;

  const shelf = active && <section className="premium-shelf">
    <h2>{copy.dpKeptReports}</h2>
    <div className="premium-shelf-grid">
      {kept.length ? kept.map(item => {
        const year = item.id === reportId;
        const key = Object.hasOwn(reportTitles, item.id) ? reportTitles[item.id as keyof typeof reportTitles] : undefined;
        const reportPath = year ? root + '/year-2027' : key ? '/more/reports/' + item.id : null;
        return <article className="premium-card" key={item.id}>
        <IconBox icon="bookmark" tone="plain" />
        <h3>{year ? t('premiumYearTitle') : key ? t(key) : item.title}</h3>
        {reportPath && <a className="premium-button" href={href(reportPath)}>{t('premiumRead')}</a>}
      </article>;
      }) : <article className="premium-card premium-kept">
        <IconBox icon="bookmark" tone="plain" /><p>{copy.dpNoKept}</p>
      </article>}
    </div>
  </section>;

  return <main className="phone-shell premium-shell" lang={locale} data-premium-screen={screen}>
    {screen === 'hub' ? <>
      <header className="premium-hub-header">
        <HubArt />
        <div className="premium-profile">{profileButton}
          {profile && <a className="premium-button" href={href('/more/me/family')} aria-label={c.peopleAdd}><GlyphIcon name="plus" size={17} /></a>}
        </div>
        <h1>{t('premiumYourReports').split(' ').slice(0, -1).join(' ')} <em>{t('premiumYourReports').split(' ').at(-1)}</em></h1>{name && <p>{name}{data?.city && ' · ' + data.city}</p>}
      </header>
      <div className="premium-content">
        <a className="premium-button" href={href('/more')}><GlyphIcon name="back" size={16} />{t('premiumMore')}</a>
        {status}
        {shelf}
        {data?.kind === 'hub' && <>
          <section className="premium-card premium-feature">
            <IconBox icon="calday" tone="warm" /><h2>{t('premiumYearTitle')}</h2>
            <div className="premium-pills"><Tag tone="accent">{t('premiumVedic')}</Tag></div>
            <div className="premium-pills">
              <a className="premium-button" data-primary="true" href={href(root + '/preview')}>{t('premiumPreviewFree')} <GlyphIcon name="chev" size={14} /></a>
              <Price t={t} amount={samplePrices.year} />
            </div>
          </section>
          {!!areaPreviews.length && <section><h2>{t('premiumVedicReports')}</h2>
            <div className="premium-vedic">{areaPreviews.map(({ area, text }) => {
              const [title, icon, tone] = areas[area];
              return <article className="premium-card" key={area}>
                <IconBox icon={icon} tone={tone} /><h3>{t(title)}</h3><p>{text}</p>
                <div className="premium-card-action">
                  {(area === 'career' || area === 'love-marriage') && <Price t={t} amount={samplePrices.other} />}
                  <a className="premium-button" href={href('/more/reports/' + area)}>{t('premiumRead')}</a>
                </div>
              </article>;
            })}</div>
          </section>}
          {(data.numerologyEnabled || Object.values(data.western).some(Boolean)) && <section>
            <h2>{t(data.numerologyEnabled ? 'premiumOther' : 'premiumWestern')}</h2>
            <div className="premium-stack">
            {data.numerologyEnabled && <a className="premium-card premium-other" href={href('/more/reports/numerology')}>
              <IconBox icon="num" tone="warm" /><div><strong>{t('premiumProfile')}</strong><Price t={t} amount={samplePrices.other} /></div>
              <GlyphIcon name="chev" size={16} />
            </a>}
            {Object.values(data.western).some(Boolean) && <a className="premium-card premium-other" href={href('/more/reports/western')}>
              <IconBox icon="moon" tone="steady" /><div><Tag tone="steady">{t('premiumWestern')}</Tag><h3>{t('premiumSun')}</h3>
                <p>{([
                  ['sun', c.reportsLiveSun], ['moon', c.reportsLiveMoon], ['rising', c.reportsLiveRising],
                ] as const).flatMap(([key, template]) => data.western[key] ? [template.replace('{sign}', data.western[key])] : []).join(' · ')}</p>
              </div><GlyphIcon name="chev" size={16} />
            </a>}
            </div>
          </section>}
          <a className="premium-button" href={href('/more/reports')}>{t('premiumReports')} <GlyphIcon name="chev" size={14} /></a>
        </>}
      </div>
    </> : <div className="premium-content premium-report">
      <div className="premium-topbar">
        <a className="premium-button" href={href(root)}><GlyphIcon name="back" size={16} />{t('premiumReports')}</a>
        {profileButton}
      </div>
      {screen === 'success' ? <>
        <section className="premium-card premium-success">
          <span className="premium-success-check"><span className="premium-check"><GlyphIcon name="check2" size={29} /></span></span>
          <h1>{copy.dpTestComplete}</h1><p>{copy.dpNoPayment}</p>
          <div className="premium-button-row">
            {profile && <a className="premium-button" data-primary="true" href={href(root + '/year-2027')}>{t('premiumReadNow')}</a>}
          </div>
        </section>{status}{shelf}
      </> : <>
        {status}
        {data?.kind === 'year' && <>
          <header className="premium-card premium-report-hero">
            <JourneyArt />
            <div className="premium-pills"><Tag tone="accent">{t('premiumVedic')}</Tag>{preview && <Tag tone="positive">{t('premiumFreePreview')}</Tag>}</div>
            <h1>{t('premiumYearTitle')}</h1><p className="premium-chart-line">{name}{data.city && ' · ' + data.city}</p>
          </header>
          <Reading t={t} data={data} full={full} />
          {!data.summary.lines.length && !data.periods.length && !data.shifts.length &&
            (!full || (!data.areas.length && !data.windows.length && !data.tips.lines.length)) &&
            <p className="premium-card premium-empty">{copy.dpNoReports}</p>}
          {canPreview && <section className="premium-card premium-contents">
            <h2>{t('premiumInside')}</h2>
            <ul>{availableSections.map(([key]) => <li key={key}><strong>{t(key)}</strong></li>)}</ul>
          </section>}
          {canPreview && <section className="premium-card premium-pdf-teaser">
            <h2>{t('premiumOffer')}</h2><p>{copy.dpNoPayment}</p>
            <Price t={t} amount={samplePrices.year} />
            <button type="button" className="premium-button" data-primary="true" onClick={() => setUnlock(true)}>{copy.dpTestContinue}</button>
          </section>}
          {full && active && availableSections.length > 0 && <section className="premium-card premium-share">
            <button type="button" className="premium-button" data-primary="true" disabled={kept.some(item => item.id === reportId)}
              onClick={() => setSaveError(!addSaved('report', active, { id: reportId, title: t('premiumYearTitle') }))}>
              {kept.some(item => item.id === reportId) ? copy.dpSaved : copy.dpKeepReport}
            </button>
            {saveError && <p role="status">{copy.dpSaveError}</p>}
          </section>}
        </>}
      </>}
    </div>}
    <footer className="premium-footer"><p>{t('premiumGuidance')}</p></footer>
    {canPreview && <div className="premium-dock">
      <div><strong>{t('premiumYearTitle')}</strong><Price t={t} amount={samplePrices.year} /></div>
      <button type="button" className="premium-button" data-primary="true" onClick={() => setUnlock(true)}>{copy.dpTestContinue}</button>
    </div>}
    <BottomNav floating active="more" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    <PlanningProfileSwitch locale={locale} live={live} open={profilesOpen} close={() => setProfilesOpen(false)} />
    {preview && <div className="premium-unlock">
      <Sheet open={unlock && canPreview} onClose={() => setUnlock(false)} closeLabel={c.closeSheet} title={t('premiumYearTitle')}>
        <div className="premium-unlock-content">
          <fieldset><legend>{t('premiumChoose')}</legend>
            {([false, true] as const).map(option => <label className="premium-choice" key={String(option)} data-selected={bundle === option}>
              <input type="radio" name="premium-plan" checked={bundle === option} onChange={() => setBundle(option)} />
              <strong>{option ? copy.dpBundlePrice : t('premiumThisReport')}</strong>
              <Price t={t} amount={option ? samplePrices.bundle : samplePrices.year} />
            </label>)}
          </fieldset>
          <p>{copy.dpNoPayment}</p>
          <a className="premium-button" data-primary="true" href={href(root + '/success')}>{copy.dpTestContinue}</a>
        </div>
      </Sheet>
    </div>}
  </main>;
}
