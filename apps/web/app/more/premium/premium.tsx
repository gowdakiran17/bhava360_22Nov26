'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AreaMedallion, BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { premiumCatalogue, type PremiumKey } from '../../../../../packages/i18n/src/premium';
import { CalendarArt, HealthArt, HubArt, JourneyArt, WesternArt } from './art';
import { contents, months, sample, shifts, short, vedic } from './sample';
import './tokens.css';
import './premium.css';

type Text = (key: PremiumKey) => string;
type Icon = Parameters<typeof GlyphIcon>[0]['name'];
type Screen = 'hub' | 'preview' | 'success' | 'year-2027';

const root = '/more/premium';
const dot = ' · ';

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

function Ai() {
  return <Tag>✦ AI</Tag>;
}

function Button({ children, onClick, primary, label }: {
  children: ReactNode; onClick: () => void; primary?: boolean; label?: string;
}) {
  return <button type="button" className="premium-button" data-primary={primary} aria-label={label} onClick={onClick}>{children}</button>;
}

function Checks({ items }: { items: readonly string[] }) {
  return <ul className="premium-checks">{items.map(item => <li key={item}>
    <span className="premium-check"><GlyphIcon name="check2" size={10} /></span>{item}
  </li>)}</ul>;
}

function Technical({ t, full }: { t: Text; full?: boolean }) {
  return <aside className="premium-card premium-technical" aria-label={t('premiumTechnical')}>
    <IconBox icon="lockx" tone="plain" />
    <div><strong>{t('premiumTechnical')}</strong><p>{t(full ? 'premiumTechnicalFull' : 'premiumTechnicalBody')}</p></div>
    <Tag>{t('premiumAdmin')}</Tag>
  </aside>;
}

function Shelf({ t, success, onSoon }: { t: Text; success?: boolean; onSoon: (label: string) => void }) {
  const cards = [
    ...(success ? [['calday', 'accent', 'premiumYearTitle', 'premiumKeep', 'premiumPaid'] as const] : []),
    ['moon', 'steady', 'premiumSun', 'premiumOpened', 'premiumFree'],
    ['money', 'warm', 'premiumMoney', 'premiumReadDate', 'premiumFree'],
  ] as const;
  return <section className="premium-shelf">
    <h2>{t('premiumYourReports')}</h2>
    {!success && <p>{t('premiumShelf')}</p>}
    <div className="premium-shelf-grid">
      {cards.map(([icon, tone, title, status, tag]) => <article className="premium-card" key={title} data-shelf-tone={tone}>
        <IconBox icon={icon} tone={tone} />
        <Tag tone={tag === 'premiumFree' ? 'positive' : 'warm'}>{t(tag)}</Tag>
        <h3>{t(title)}</h3><p>{t(status)}</p>
        <Button onClick={() => onSoon(t(title))}>{t('premiumRead')}</Button>
      </article>)}
      {!success && <article className="premium-card premium-kept">
        <IconBox icon="bookmark" tone="plain" /><h3>{t('premiumKept')}</h3><p>{t('premiumKeptBody')}</p>
      </article>}
    </div>
  </section>;
}

function Hub({ t, href, onSoon }: { t: Text; href: (path: string) => string; onSoon: (label: string) => void }) {
  return <>
    <header className="premium-hub-header">
      <HubArt />
      <div className="premium-profile">
        <Button onClick={() => onSoon(t('premiumSwitch'))}><span aria-hidden="true">A</span>{sample.name}<GlyphIcon name="down" size={16} /></Button>
        <Button label={t('premiumAdd')} onClick={() => onSoon(t('premiumAdd'))}><GlyphIcon name="plus" size={17} /></Button>
        <Button label={t('premiumAlerts')} onClick={() => onSoon(t('premiumAlerts'))}><GlyphIcon name="bell" size={18} /></Button>
      </div>
      <h1>{t('premiumYourReports').split(' ').slice(0, -1).join(' ')} <em>{t('premiumYourReports').split(' ').at(-1)}</em></h1>
      <p>{t('premiumDate')}{dot}{t('premiumForAsha')}</p>
    </header>
    <div className="premium-content">
      <a className="premium-button" href={href('/more')}><GlyphIcon name="back" size={16} />{t('premiumMore')}</a>
      <p className="premium-intro">{t('premiumIntro')}</p>
      <div className="premium-filters">{(['premiumAll', 'premiumVedic', 'premiumNumerology', 'premiumWestern'] as const).map((key, i) =>
        <button type="button" className="premium-button" key={key} aria-pressed={i === 0} data-primary={i === 0} onClick={() => onSoon(t(key))}>{t(key)}</button>)}</div>
      <Shelf t={t} onSoon={onSoon} />
      <section className="premium-card premium-feature">
        <IconBox icon="calday" tone="warm" />
        <div className="premium-pills"><span className="premium-kicker">{t('premiumNew')}</span><Tag>{t('premiumPaid')}</Tag></div>
        <h2>{t('premiumFeatured')}</h2>
        <p>{t('premiumFeaturedBody')}</p>
        <div className="premium-pills"><Tag tone="accent">{t('premiumVedic')}</Tag><Ai /> <small>{t('premiumReadTime')}{dot}{t('premiumPdfLength')}</small></div>
        <div className="premium-pills"><a className="premium-button" data-primary="true" href={href(root + '/preview')}>{t('premiumPreviewFree')} <GlyphIcon name="chev" size={14} /></a>
          <strong>{sample.price}</strong><Tag tone="sample">{t('premiumSamplePrice')}</Tag></div>
      </section>
      <section><h2>{t('premiumVedicReports')}</h2>
        <div className="premium-vedic">{vedic.map(([icon, title, body, tone, duration]) =>
          <article className="premium-card" key={title}>
            <IconBox icon={icon} tone={tone} />
            <div className="premium-pills"><Tag tone="accent">{t('premiumVedic')}</Tag><Tag tone={duration ? 'positive' : 'warm'}>{t(duration ? 'premiumFree' : 'premiumPaid')}</Tag></div>
            <h3>{t(title)}</h3><p>{t(body)}</p>
            <div className="premium-card-action">
              <strong>{duration ? t(duration) : <>{sample.otherPrice}<small>{t('premiumSamplePrice')}</small></>}</strong>
              <button type="button" onClick={() => onSoon(t(title))}>{t(duration ? 'premiumRead' : 'premiumPreview')} <GlyphIcon name="chev" size={13} /></button>
            </div>
          </article>)}</div>
      </section>
      <section><h2>{t('premiumOther')}</h2>
        <div className="premium-stack">
          {([
            ['num', 'warm', 'premiumNumerology', 'premiumPaid', 'premiumProfile', 'premiumProfileBody'],
            ['moon', 'steady', 'premiumWestern', 'premiumFree', 'premiumSun', 'premiumSunBody'],
          ] as const).map(([icon, tone, group, tag, title, body], index) =>
            <button type="button" className="premium-card premium-other" key={title} onClick={() => onSoon(t(title))}>
              {index ? <IconBox icon={icon} tone={tone} /> : <span className="premium-iconbox premium-numbers" data-tone={tone}>4·2</span>}
              <span><span className="premium-pills"><Tag tone={tone}>{t(group)}</Tag><Tag tone={index ? 'positive' : 'warm'}>{t(tag)}</Tag></span>
                <strong>{t(title)}</strong><span className="premium-row-copy">{t(body)}</span>
                <small>{index ? t('premiumFiveMin') + dot + t('premiumRead') : sample.otherPrice + dot + t('premiumSamplePrice') + dot + t('premiumPreview')}</small>
              </span><GlyphIcon name="chev" size={15} />
            </button>)}
        </div>
      </section>
      <button type="button" className="premium-card premium-bundle" onClick={() => onSoon(t('premiumBundle'))}>
        <span><strong>{t('premiumBundle')}</strong><span className="premium-row-copy">{t('premiumBundleBody')}</span></span>
        <span><strong>{sample.bundlePrice}</strong><Tag tone="sample">{t('premiumSamplePrice')}</Tag></span>
      </button>
      <aside className="premium-card premium-how" aria-label={t('premiumHow')}><IconBox icon="check2" tone="positive" /><p><strong>{t('premiumHow')}</strong> {t('premiumHowBody')}</p></aside>
      <Technical t={t} />
    </div>
  </>;
}

function ReportHero({ t, full }: { t: Text; full: boolean }) {
  return <header className="premium-card premium-report-hero">
    <JourneyArt />
    <div className="premium-pills"><span className="premium-kicker">{t('premiumYear')}</span><Tag tone="accent">{t('premiumVedic')}</Tag><Tag tone={full ? 'warm' : 'positive'}>{t(full ? 'premiumKeep' : 'premiumFreePreview')}</Tag></div>
    <h1>{sample.year} <em>{t('premiumTitleForAsha')}</em></h1>
    <p className="premium-chart-line">{t('premiumChart')}{dot}{t('premiumCity')}</p>
    <div className="premium-attribution"><Ai /><p>{t('premiumWritten')}{dot}{t('premiumReadTime')}{full && dot + t('premiumEnglish')}</p></div>
  </header>;
}

function Periods({ t }: { t: Text }) {
  return <section><h2>{t('premiumPeriods')}</h2>
    <div className="premium-card premium-periods">
      <div className="premium-timeline" aria-hidden="true">
        <div className="premium-period-bar"><span>{t('premiumMars')}</span><span>{t('premiumRahu')}</span></div>
        <div className="premium-marker" /><div className="premium-marker" /><div className="premium-marker" />
        <div className="premium-initials">{t('premiumMonthInitials').split(' ').map((month, i) => <b key={i}>{month}</b>)}</div>
        <div className="premium-legend"><span>{t('premiumMars')}</span><span>{t('premiumRahu')}</span><span>{t('premiumShifts')}</span></div>
      </div>
      <article className="premium-period-current">
        <div className="premium-kicker">{t('premiumNow')}{dot}{t('premiumMars')}</div>
        <h3>{t('premiumGains')}</h3><strong>{t('premiumGainsDate')}</strong><p>{t('premiumGainsBody')}</p>
      </article>
      <article>
        <div className="premium-kicker">{t('premiumFromSep')}{dot}{t('premiumRahu')}</div>
        <h3>{t('premiumSkills')}</h3><strong>{t('premiumSkillsDate')}</strong><p>{t('premiumSkillsBody')}</p>
      </article>
      <p><Ai /> {t('premiumPeriodNote')}</p>
    </div>
  </section>;
}

function Shifts({ t, full }: { t: Text; full: boolean }) {
  return <section><h2>{t('premiumShifts')}</h2>
    <div className="premium-card premium-shifts" data-preview={!full}>
      {(full ? shifts : shifts.slice(0, 1)).map(([icon, title, date, copy, tone]) =>
        <article key={title}><IconBox icon={icon} tone={tone} /><div><h3>{t(title)}</h3><Tag>{t(date)}</Tag><p>{t(copy)}</p></div></article>)}
    </div>
    {!full && <p className="premium-continues">{t('premiumContinues')}</p>}
  </section>;
}

function MonthRows({ t }: { t: Text }) {
  return <div className="premium-card premium-months">
    {months.map(([month, title, date, body, tone]) =>
      <div key={month} className="premium-month-row"><div className="premium-month-label" data-tone={tone}>{t(month)}<small>{sample.year}</small></div>
        <div><h3>{t(title)}</h3><strong>{t(date)}</strong><p>{t(body)}</p></div></div>)}
  </div>;
}

function PdfPages({ t }: { t: Text }) {
  return <div className="premium-paper-set" data-theme="light">
    <article className="premium-paper premium-paper-cover">
      <header><strong>Bhava360</strong></header>
      <span className="premium-kicker">{t('premiumYear')}{dot}{t('premiumVedic')}</span>
      <h3>{sample.year}<br /><em>{t('premiumTitleForAsha')}</em></h3>
      <strong>{t('premiumChart')}{dot}{t('premiumCity')}</strong>
      <JourneyArt />
      <div className="premium-paper-columns">
        <div><b className="premium-kicker">{t('premiumCoverPrepared')}</b><h4>{sample.name}</h4>
          <p>{t('premiumCoverBirth')}</p><p><Ai /> {t('premiumCoverNote')} {t('premiumGuidance')}</p></div>
        <div><b className="premium-kicker">{t('premiumContents')}</b>{contents.slice(0, 4).map(([key], i) =>
          <p key={key}>{t(key)}{dot}{[2, 3, 5, 7][i]}</p>)}</div>
      </div>
      <footer>{t('premiumPdfFooter')}<span>{t('premiumEnglish')}{dot}{t('premiumPdfPage').replace('{page}', '1')}</span></footer>
    </article>
    <article className="premium-paper">
      <header><strong>{t('premiumYearTitle')}{dot}{sample.name}</strong><span>{t('premiumChart')}{dot}{t('premiumCity')}</span></header>
      <span className="premium-kicker">4{dot}{t('premiumOneByOne')}</span><h3>{t('premiumMonths')}</h3>
      <p>{t('premiumMonthNote')}</p><MonthRows t={t} /><p><Ai /> {t('premiumPdfNote')}</p>
      <footer>{t('premiumPdfFooter')}<span>{t('premiumPdfPage').replace('{page}', '7')}</span></footer>
    </article>
  </div>;
}

function PreviewEnd({ t, onUnlock, onPdf, onSoon }: { t: Text; onUnlock: () => void; onPdf: () => void; onSoon: (label: string) => void }) {
  return <>
    <section className="premium-card premium-contents">
      <h2>{t('premiumInside')}</h2><p>{t('premiumInsideBody')}</p>
      <ol>{contents.map(([key, pages], i) => <li key={key}><span aria-hidden="true" data-free={i < 2}>{i + 1}</span>
        <strong>{t(key)}{i < 2 && <small>{t('premiumInPreview')}</small>}</strong><b>{pages}</b></li>)}</ol>
    </section>
    <section className="premium-card premium-pdf-teaser">
      <button type="button" className="premium-pdf-button" onClick={onPdf}>
        <span className="premium-mini-paper" aria-hidden="true"><JourneyArt /><b>{sample.year} <em>{t('premiumTitleForAsha')}</em></b><i /><i /><i /></span>
        <span><span className="premium-kicker">{t('premiumSamplePdf')}</span><strong>{t('premiumYearTitle')}</strong><span className="premium-row-copy">{t('premiumPdfBody')}</span></span>
      </button>
      <aside><Checks items={[t('premiumBenefits')]} /></aside>
      <Button primary onClick={onUnlock}>{t('premiumUnlock')} {sample.price}</Button>
      <div className="premium-pills"><Tag tone="sample">{t('premiumSamplePrice')}</Tag><small>{t('premiumLanguages')}</small></div>
      <button type="button" className="premium-plain-button" onClick={() => onSoon(t('premiumBundle'))}>{t('premiumBundle')}{dot}{sample.bundlePrice} <Tag tone="sample">{t('premiumSamplePrice')}</Tag></button>
    </section>
    <Technical t={t} />
  </>;
}

function FullEnd({ t, onSoon }: { t: Text; onSoon: (label: string) => void }) {
  return <>
    <section><h2>{t('premiumMonths')}</h2><MonthRows t={t} /></section>
    <section><h2>{t('premiumAreas')}</h2><div className="premium-stack">
      {([
        ['work', 'steady', 'premiumCareer', 'premiumAreaCareer'],
        ['money', 'warm', 'premiumMoney', 'premiumAreaMoney'],
        ['love', 'affection', 'premiumRelationships', 'premiumAreaRelationships'],
        ['health', 'positive', 'premiumHealth', 'premiumAreaHealth'],
      ] as const).map(([icon, tone, title, body]) => <article className="premium-card premium-area" key={title}>
        <header><IconBox icon={icon} tone={tone} /><h3>{t(title)}</h3><Ai /></header><p>{t(body)}</p>
      </article>)}
    </div></section>
    <section><h2>{t('premiumActions')}</h2><div className="premium-card premium-actions">
      <Checks items={(['premiumActionOne', 'premiumActionTwo', 'premiumActionThree', 'premiumActionFour'] as const).map(t)} />
    </div></section>
    <section className="premium-card premium-share">
      <div className="premium-button-row">
        <Button primary onClick={() => onSoon(t('premiumDownload'))}><GlyphIcon name="download" size={16} />{t('premiumDownload')}</Button>
        <Button onClick={() => onSoon(t('premiumShare'))}><GlyphIcon name="share" size={16} />{t('premiumShare')}</Button>
      </div>
      <p>{t('premiumShareBody')}</p>
    </section>
    <button type="button" className="premium-card premium-ask" onClick={() => onSoon(t('premiumAsk'))}>
      <IconBox icon="spark" tone="warm" /><span><strong>{t('premiumAsk')}</strong> <Ai /><span className="premium-row-copy">{t('premiumAskExample')}</span></span>
      <IconBox icon="arrow" tone="accent" />
    </button>
    <Technical t={t} full />
  </>;
}

function Success({ t, onSoon }: { t: Text; onSoon: (label: string) => void }) {
  return <>
    <section className="premium-card premium-success">
      <span className="premium-success-check"><span className="premium-check"><GlyphIcon name="check2" size={29} /></span></span>
      <h1>{t('premiumSuccess')}</h1><p>{t('premiumSaved')}</p>
      <div className="premium-button-row">
        <Button primary onClick={() => onSoon(t('premiumReadNow'))}><GlyphIcon name="bookmark" size={17} />{t('premiumReadNow')}</Button>
        <Button onClick={() => onSoon(t('premiumDownload'))}><GlyphIcon name="download" size={17} />{t('premiumDownload')}</Button>
      </div>
      <button type="button" className="premium-plain-button" onClick={() => onSoon(t('premiumReportLanguage'))}>{t('premiumChange')}</button>
    </section>
    <section className="premium-card premium-receipt">
      <h2>{t('premiumReceipt')} <Tag tone="sample">{t('premiumSamplePrice')}</Tag></h2>
      <dl>{([
        ['premiumReport', t('premiumYearTitle')], ['premiumLanguage', t('premiumEnglish')],
        ['premiumPaidOnce', sample.price + dot + t('premiumSamplePrice')], ['premiumDateLabel', t('premiumDate')],
      ] as const).map(([key, value]) => <div key={key}><dt>{t(key)}</dt><dd>{value}</dd></div>)}</dl>
      <p>{t('premiumEmailCopy')}</p>
    </section>
    <Shelf t={t} success onSoon={onSoon} />
  </>;
}

function UnlockContent({ t, soon }: { t: Text; soon: string }) {
  const [bundle, setBundle] = useState(false);
  const [message, setMessage] = useState('');
  const price = bundle ? sample.bundlePrice : sample.price;
  return <div className="premium-unlock-content">
    <section><h3>{t('premiumGet')}</h3><Checks items={([
      'premiumGetFull', 'premiumGetPdf', 'premiumGetLanguages', 'premiumGetUpdates', 'premiumPayOnce',
    ] as const).map(t)} /></section>
    <fieldset><legend>{t('premiumChoose')}</legend>
      {([false, true] as const).map(option => <label className="premium-choice" key={String(option)} data-selected={bundle === option}>
        <input type="radio" name="premium-plan" checked={bundle === option} onChange={() => { setBundle(option); setMessage(''); }} />
        <span><strong>{t(option ? 'premiumBundle' : 'premiumThisReport')}</strong>
          <span className="premium-row-copy">{t(option ? 'premiumChooseBody' : 'premiumYearTitle')}</span></span>
        <b>{option ? sample.bundlePrice : sample.price}</b>
      </label>)}
      <div className="premium-price-mark"><Tag tone="sample">{t('premiumSamplePrice')}</Tag></div>
    </fieldset>
    <section><h3>{t('premiumReportLanguage')} <small>{t('premiumLanguageLater')}</small></h3>
      <div className="premium-language">
        {(['premiumEnglish', 'premiumKannada', 'premiumHindi'] as const).map((key, index) =>
          <button key={key} type="button" aria-pressed={index === 0} onClick={() => setMessage(t(key) + dot + soon)}>{t(key)}</button>)}
      </div>
    </section>
    <Button primary onClick={() => setMessage(soon)}>{t('premiumPay')} {price}</Button>
    <div role="status" className="premium-payment-status">{message}</div>
    <p className="premium-payment-copy"><GlyphIcon name="shield" size={16} /> {t('premiumPaymentCopy')}</p>
    <aside className="premium-refund"><strong><GlyphIcon name="refund" size={19} /> {t('premiumRefund')}</strong><Tag tone="sample">{t('premiumPlaceholder')}</Tag></aside>
    <p className="premium-design-copy">{t('premiumDesign')}</p>
  </div>;
}

export function Premium({ screen, locale, explicitLocale = false }: { screen: Screen; locale: Locale; explicitLocale?: boolean }) {
  const t = premiumCatalogue(locale);
  const c = catalogue(locale);
  const [sheet, setSheet] = useState('');
  const [unlock, setUnlock] = useState(false);
  const [pdf, setPdf] = useState(false);
  const href = (path: string) => path + (explicitLocale || locale !== 'en' ? '?lang=' + locale : '');
  const full = screen === 'year-2027';
  const preview = screen === 'preview';
  const openUnlock = () => {
    document.querySelector('.premium-continues')?.scrollIntoView({ block: 'start' });
    setUnlock(true);
  };
  return <main className="phone-shell premium-shell" lang={locale} data-premium-screen={screen}>
    {screen === 'hub' ? <Hub t={t} href={href} onSoon={setSheet} /> :
      <div className="premium-content premium-report">
        <div className="premium-topbar">
          <a className="premium-button" href={href(root)}><GlyphIcon name="back" size={16} />{t('premiumReports')}</a>
          {screen === 'success' && <a className="premium-button premium-square" href={href(root)} aria-label={c.closeSheet}>×</a>}
          {full && <div className="premium-pills">
            <Button label={t('premiumShare')} onClick={() => setSheet(t('premiumShare'))}><GlyphIcon name="share" size={17} /></Button>
            <Button primary onClick={() => setSheet(t('premiumDownload'))}><GlyphIcon name="download" size={17} />{t('premiumDownload')}</Button>
          </div>}
        </div>
        {screen === 'success' ? <Success t={t} onSoon={setSheet} /> : <>
          <ReportHero t={t} full={full} />
          <section className="premium-card premium-short"><h2>{t('premiumShort')} <Ai /></h2><Checks items={short.map(t)} /></section>
          <Periods t={t} />
          <Shifts t={t} full={full} />
          {full ? <FullEnd t={t} onSoon={setSheet} /> : <PreviewEnd t={t} onUnlock={openUnlock} onPdf={() => setPdf(true)} onSoon={setSheet} />}
        </>}
      </div>}
    <footer className="premium-footer"><p>{t('premiumGuidance')}</p><p>{t('premiumPerson')}</p></footer>
    {preview && <div className="premium-dock">
      <div><strong>{t('premiumYearTitle')}{dot}{sample.price}</strong><small>{t('premiumOneTime')}{dot}{t('premiumSamplePrice')}</small></div>
      <Button primary onClick={openUnlock}>{t('premiumUnlock')}</Button>
    </div>}
    <BottomNav floating active="more" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    {preview && <div className="premium-unlock">
      <Sheet open={unlock} onClose={() => setUnlock(false)} closeLabel={c.closeSheet} title={<>
        <span className="premium-kicker">{t('premiumOffer')}</span>{t('premiumYearTitle')}
        <small>{t('premiumForAsha')}{dot}{t('premiumChart')}</small>
      </>}>{unlock && <UnlockContent t={t} soon={c.comingSoon} />}</Sheet>
    </div>}
    {preview && <div className="premium-pdf-sheet">
      <Sheet open={pdf} onClose={() => setPdf(false)} closeLabel={c.closeSheet} title={t('premiumSamplePdf')}>
        {pdf && <PdfPages t={t} />}
      </Sheet>
    </div>}
    <div className="premium-placeholder">
      <Sheet open={Boolean(sheet)} onClose={() => setSheet('')} closeLabel={c.closeSheet} title={sheet}>
        <p>{c.comingSoon}</p>
      </Sheet>
    </div>
  </main>;
}
