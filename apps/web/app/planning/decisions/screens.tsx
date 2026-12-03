import type { ReactNode } from 'react';
import type { catalogue } from '@bhava360/i18n';
import { GlyphIcon, type GlyphName } from '@bhava360/ui';

type CopyKey = keyof ReturnType<typeof catalogue>;
type Key = CopyKey extends infer K ? K extends `decisions${infer S}` ? S : never : never;
type Tone = 'Good' | 'Neutral' | 'Different';
export type DecisionContext = {
  t: (key: Key) => string;
  soon: (title: string) => void;
  route: (path?: string) => string;
  datesHref: string;
  comingSoon: string;
};

const tones = ['Good', 'Neutral', 'Different'] as const;
const groupNumbers = [[1, 2, 4, 7], [3, 5, 6], [8, 9]] as const;
const directions = [
  ['NW', 'Different'], ['N', 'Good'], ['NE', 'Neutral'],
  ['W', 'Good'], null, ['E', 'Different'],
  ['SW', 'Good'], ['S', 'Neutral'], ['SE', 'Good'],
] as const;
const sections = [
  ['Property', [
    ['House', 'HouseCopy', 'nav-home', 'family', '/house'],
    ['Plot', 'PlotCopy', 'pin', 'money', null],
  ]],
  ['Daily', [
    ['Vehicle', 'VehicleCopy', 'car', 'work', '/vehicle'],
    ['Mobile', 'MobileCopy', 'phone', 'love', '/mobile'],
  ]],
  ['Dates', [
    ['Griha', 'Opens', 'nav-home', 'health', null],
    ['Buying', 'Opens', 'coin', 'inner', null],
  ]],
  ['More', [
    ['Job', 'JobCopy', 'work', 'work', null],
    ['Business', 'BusinessCopy', 'shop', 'money', null],
    ['Marriage', 'MarriageCopy', 'rings', 'love', null],
  ]],
] as const;

function Icon({ name, tone }: { name: GlyphName; tone?: string }) {
  return <span className="decisions-icon" data-tint={tone}><GlyphIcon name={name} size={19} /></span>;
}

function Badge({ tone, children }: { tone: Tone | 'Soon' | 'Admin' | 'Optional'; children: ReactNode }) {
  return <span className="decisions-badge" data-tone={tone}>{children}</span>;
}

function Hero({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <section className="decisions-panel decisions-hero">
    <p className="decisions-kicker">{label}</p>
    <h2>{title}</h2>
    {children}
  </section>;
}

export function Hub({ t, soon, route, datesHref, comingSoon }: DecisionContext) {
  return <>
    <Hero label={t('Before')} title={t('Intro')}>
      <p>{t('IntroBody')}</p>
      <div className="decisions-legend">{tones.map((tone) => <Badge key={tone} tone={tone}>{t(tone)}</Badge>)}</div>
    </Hero>
    {sections.map(([title, tiles]) => <section className="decisions-section" key={title}>
      <h2>{t(title)}</h2>
      <div className="decisions-tiles">
        {tiles.map(([name, detail, icon, tint, link]) => {
          const href = detail === 'Opens' ? datesHref : link && route(link);
          const content = <>
            <Icon name={icon} />
            {!href && <Badge tone="Soon">{comingSoon}</Badge>}
            <strong>{t(name)}</strong>
            <span>{t(detail)}</span>
          </>;
          return href
            ? <a className="decisions-tile" key={name} data-tint={tint} href={href}>{content}</a>
            : <button className="decisions-tile" key={name} data-tint={tint} type="button" onClick={() => soon(t(name))}>{content}</button>;
        })}
      </div>
    </section>)}
    <section className="decisions-section">
      <h2>{t('Recent')}</h2>
      <a className="decisions-panel decisions-row" href={route('/house/result')}>
        <Icon name="nav-home" tone="family" />
        <span><strong>{t('RecentTitle')}</strong><small>{t('RecentDate')}</small></span>
        <Badge tone="Good">{t('Good')}</Badge>
      </a>
    </section>
  </>;
}

function DirectionGrid({ t, soon, compare = false }: DecisionContext & { compare?: boolean }) {
  return <div className={`decisions-directions${compare ? ' decisions-panel' : ''}`}>
    {directions.map((item) => {
      if (!item) return <span className="decisions-compass" key="compass"><GlyphIcon name="compass" size={24} /></span>;
      const [name, tone] = item;
      const content = <><strong>{name}</strong><small>{t(name)}</small>{compare && <Badge tone={tone}>{t(tone)}</Badge>}</>;
      return compare
        ? <div key={name} className="decisions-direction" data-north={name === 'N'}>{content}</div>
        : <button key={name} className="decisions-direction" type="button" aria-pressed={name === 'N'}
            onClick={name === 'N' ? undefined : () => soon(t(name))}>{content}</button>;
    })}
  </div>;
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return <div className="decisions-step">
    <span className="decisions-final" aria-hidden="true">{number}</span>
    <div><h2>{title}</h2>{children}</div>
  </div>;
}

export function House(context: DecisionContext) {
  const { t, soon, route } = context;
  return <>
    <button type="button" className="decisions-panel decisions-row decisions-profile" onClick={() => soon(t('For'))}>
      <Icon name="chart" tone="inner" />
      <span><strong>{t('For')}</strong><small>{t('Profile')}</small></span>
      <GlyphIcon name="chev" size={18} />
    </button>
    <section className="decisions-panel decisions-steps">
      <Step number={1} title={t('Facing')}>
        <p>{t('FacingCopy')}</p>
        <DirectionGrid {...context} />
        <button type="button" className="decisions-action" onClick={() => soon(t('Compass'))}>
          <GlyphIcon name="compass" size={17} />{t('Compass')}
        </button>
      </Step>
      <Step number={2} title={t('HouseNumber')}>
        <button type="button" className="decisions-field" aria-label={`${t('HouseNumber')}: 402`} onClick={() => soon(t('HouseNumber'))}>402</button>
      </Step>
      <Step number={3} title={t('Plan')}>
        <button type="button" className="decisions-field" aria-label={`${t('Plan')}: ${t('January')}`} onClick={() => soon(t('Plan'))}>
          {t('January')}<GlyphIcon name="calday" size={19} />
        </button>
      </Step>
    </section>
    <p className="decisions-privacy"><GlyphIcon name="shield" size={14} />{t('Privacy')}</p>
    <a className="decisions-action decisions-primary" href={route('/house/result')}>{t('See')}</a>
  </>;
}

function Lock({ t, house = false }: { t: DecisionContext['t']; house?: boolean }) {
  return <div className="decisions-row decisions-lock">
    <Icon name="lockx" />
    <span><strong>{t(house ? 'Works' : 'Reduced')}</strong><small>{t(house ? 'WorksCopy' : 'ReducedCopy')}</small></span>
    <Badge tone="Admin">{t('Admin')}</Badge>
  </div>;
}

function Actions({ t, soon, house = false }: { t: DecisionContext['t']; soon: DecisionContext['soon']; house?: boolean }) {
  const another = t(house ? 'Compare' : 'Another');
  return <div className="decisions-actions">
    <button type="button" className="decisions-action decisions-primary" onClick={() => soon(t('Save'))}>{t('Save')}</button>
    <button type="button" className="decisions-action" onClick={() => soon(another)}>{another}</button>
  </div>;
}

const houseDetails = [
  ['North', 'NorthCopy', 'compass', 'work', 'Good'],
  ['Number', 'NumberCopy', 'tag', 'money', 'Neutral'],
  ['Move', 'MoveCopy', 'calday', 'health', 'Good'],
] as const;

export function HouseResult(context: DecisionContext) {
  const { t, soon, datesHref } = context;
  return <>
    <Hero label={t('Flat')} title={t('Mostly')}><p>{t('MostlyCopy')}</p></Hero>
    <section className="decisions-panel decisions-section">
      {houseDetails.map(([title, text, icon, tint, tone]) => <div className="decisions-row decisions-detail" key={title}>
        <Icon name={icon} tone={tint} />
        <span><strong>{t(title)}</strong><small>{t(text)}</small></span>
        <Badge tone={tone}>{t(tone)}</Badge>
      </div>)}
      <div className="decisions-find"><a className="decisions-action" href={datesHref}>{t('Find')}</a></div>
    </section>
    <section className="decisions-ai decisions-section">
      <h2 className="decisions-kicker"><Orb />{t('AI')}</h2>
      <p>{t('AICopy')}</p>
    </section>
    <section className="decisions-section">
      <div className="decisions-compare-title"><h2>{t('Directions')}</h2><span>{t('Comparing')}</span></div>
      <DirectionGrid {...context} compare />
    </section>
    <section className="decisions-welcome decisions-section">
      <header><h2 className="decisions-kicker">{t('Welcome')}</h2><Badge tone="Optional">{t('Suggestion')}</Badge></header>
      <ul><li>{t('Lamp')}</li><li>{t('Clear')}</li><li>{t('Puja')}</li></ul>
      <p>{t('Purchase')}</p>
    </section>
    <Lock t={t} house />
    <Actions t={t} soon={soon} house />
  </>;
}

const numberSamples = {
  mobile: { display: '98450 31226', digits: [9, 8, 4, 5, 0, 3, 1, 2, 2, 6], total: 40, reduced: 4 },
  vehicle: { display: 'KA 05 MN 4521', digits: [4, 5, 2, 1], total: 12, reduced: 3 },
};

export function NumberCheck({ t, soon, mobile }: DecisionContext & { mobile: boolean }) {
  const sample = mobile ? numberSamples.mobile : numberSamples.vehicle;
  const title = t(mobile ? 'Mobile' : 'Registration');
  const tone = mobile ? 'Good' : 'Neutral';
  return <>
    <button type="button" className="decisions-field decisions-number" onClick={() => soon(title)}>
      <span><small>{title}</small><strong>{sample.display}</strong></span>
      <GlyphIcon name={mobile ? 'phone' : 'car'} size={19} />
    </button>
    {!mobile && <>
      <div className="decisions-toggle">
        <button type="button" aria-pressed="true">{t('Last')}</button>
        <button type="button" aria-pressed="false" onClick={() => soon(t('Full'))}>{t('Full')}</button>
      </div>
      <p className="decisions-toggle-note">{t('LastCopy')}</p>
    </>}
    <section className="decisions-section">
      <h2>{t('Sum')}</h2>
      <div className="decisions-panel decisions-equation">
        {sample.digits.map((digit, i) => <span key={i} className="decisions-term">
          <b>{digit}</b><span>{i === sample.digits.length - 1 ? '=' : '+'}</span>
        </span>)}
        <span className="decisions-term"><b>{sample.total}</b><span>→</span></span>
        <span className="decisions-final">{sample.reduced}</span>
      </div>
    </section>
    <section className="decisions-verdict decisions-section" data-tone={tone}>
      <p>{t('Life')}</p><h2>{t(tone)}</h2>
      <div>{t(mobile ? 'MobileResult' : 'VehicleResult')}</div>
    </section>
    {mobile && <p className="decisions-keep"><GlyphIcon name="info" size={17} />{t('Keep')}</p>}
    <section className="decisions-section">
      <h2>{t('Groups')}</h2>
      <dl className="decisions-panel decisions-groups">
        {tones.map((label, index) => <div key={label}>
          <dt><Badge tone={label}>{t(label)}</Badge></dt>
          <dd>{groupNumbers[index].map((digit) => <b key={digit} className={digit === sample.reduced ? 'decisions-highlight' : undefined}>{digit}</b>)}</dd>
        </div>)}
      </dl>
    </section>
    <Lock t={t} />
    <Actions t={t} soon={soon} />
  </>;
}

export function Orb() {
  return <span className="decisions-orb" aria-hidden="true" />;
}
