'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import './transits.css';

type Copy = ReturnType<typeof catalogue>;
type Glyph = ComponentProps<typeof GlyphIcon>['name'];
type View = 'sky' | 'sade-sati' | 'saturn-ahead';

const root = '/chart/transits';
// Asha's frozen Lahiri sample uses mean-node dates.
const slow = ['Saturn', 'Jupiter', 'Rahu', 'Ketu'] as const;
const fast = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'] as const;
const phases = ['RisingPhase', 'MiddlePhase', 'LastPhase'] as const;
const steps = ['Ends', 'Fourth', 'Period', 'Next'] as const;

function Orb() {
  return <span className="transits-orb" aria-hidden="true"><GlyphIcon name="spark" size={16} /></span>;
}

function Icon({ glyph, tone }: { glyph: Glyph; tone?: 'slow' | 'current' }) {
  return <span className="transits-icon" data-tone={tone}><GlyphIcon name={glyph} size={18} /></span>;
}

function Hero({ stamp, title, children }: { stamp: ReactNode; title: string; children?: ReactNode }) {
  return <section className="transits-card transits-hero">
    <span className="transits-kicker">{stamp}</span>
    <h2>{title}</h2>
    {children && <p>{children}</p>}
  </section>;
}

function Reading({ c, children }: { c: Copy; children: string }) {
  return <section className="transits-reading">
    <h3 className="transits-kicker"><Orb />{c.transitsAI}</h3>
    <p>{children}</p>
  </section>;
}

function Tradition({ c, title, children }: { c: Copy; title: string; children: ReactNode }) {
  return <section className="transits-sheet-card transits-tradition">
    <header><h3 className="transits-kicker">{title}</h3><span>{c.transitsOptional}</span></header>
    {children}
  </section>;
}

function Movers({ c, group, openMove }: { c: Copy; group: 'slow' | 'fast'; openMove: () => void }) {
  return <section className="transits-group" data-movers={group}>
    <h2>{group === 'slow' ? c.transitsSlow : c.transitsFast}</h2>
    <ul className="transits-card">
      {(group === 'slow' ? slow : fast).map(planet => {
        const glyph = planet === 'Sun' ? 'sun' : planet === 'Moon' ? 'moon' : 'orbit';
        const row = <>
          <Icon glyph={glyph} tone={group === 'slow' ? 'slow' : undefined} />
          <span><strong>{c[`transits${planet}`]}</strong><small>{c[`transits${planet}Copy`]}</small></span>
          {planet !== 'Ketu' && <b className="transits-date">{c[`transits${planet}Date`]}</b>}
        </>;
        return <li key={planet}>
          {planet === 'Rahu'
            ? <button className="transits-row" type="button" aria-haspopup="dialog" onClick={openMove}>{row}</button>
            : <div className="transits-row">{row}</div>}
        </li>;
      })}
    </ul>
  </section>;
}

function MoveSheet({ c, open, close }: { c: Copy; open: boolean; close: () => void }) {
  return <div className="transits-move">
    <Sheet open={open} onClose={close} title={c.transitsMove} closeLabel={c.transitsClose}>
      <section className="transits-move-hero">
        <span className="transits-kicker">{c.transitsMoveDate}</span>
        <h3>{c.transitsMoveHeading}</h3>
      </section>
      <dl className="transits-sheet-card transits-pair">
        <div><dt>{c.transitsRahuName}</dt><dd>{c.transitsRahuHouse}</dd></div>
        <div><dt>{c.transitsKetuName}</dt><dd>{c.transitsKetuHouse}</dd></div>
      </dl>
      <Reading c={c}>{c.transitsMoveAI}</Reading>
      <section className="transits-sheet-card">
        <h3 className="transits-kicker">{c.transitsFromMoon}</h3><p>{c.transitsMoonNote}</p>
      </section>
      <Tradition c={c} title={c.transitsRahuName}><p>{c.transitsDusk}</p></Tradition>
    </Sheet>
  </div>;
}

function SadeSati({ c, ahead }: { c: Copy; ahead: string }) {
  return <>
    <Hero stamp={c.transitsCycle} title={c.transitsStretch}>{c.transitsCycleIntro}</Hero>
    <section className="transits-group">
      <div className="transits-card">
        <div className="transits-timeline" aria-hidden="true">
          <div className="transits-bar"><i /><i /><i /></div>
          <div className="transits-years"><span>2020</span><span>2023</span><span>2025</span><span>2028</span></div>
        </div>
        <ul>
          {phases.map(phase => {
            const current = phase === 'LastPhase';
            const row = <>
              <Icon glyph="orbit" tone={current ? 'current' : undefined} />
              <span><strong>{c[`transits${phase}`]}</strong><small>{c[`transits${phase}Copy`]}</small></span>
              {current && <span className="transits-pill">{c.transitsNow}</span>}
            </>;
            return <li key={phase}>
              {current ? <a className="transits-row" href={ahead} aria-description={c.transitsAhead}>{row}</a>
                : <div className="transits-row">{row}</div>}
            </li>;
          })}
        </ul>
      </div>
      <p className="transits-aside">{c.transitsReturn}</p>
    </section>
    <Reading c={c}>{c.transitsSadeAI}</Reading>
    <section className="transits-group">
      <h2>{c.transitsHelp}</h2>
      <ul className="transits-card">
        {[c.transitsRoutine, c.transitsSaving, c.transitsElders].map(help => (
          <li key={help} className="transits-help"><span aria-hidden="true"><GlyphIcon name="check2" size={14} /></span>{help}</li>
        ))}
      </ul>
    </section>
    <Tradition c={c} title={c.transitsSaturday}>
      <ul className="transits-customs"><li>{c.transitsLamp}</li><li>{c.transitsTemple}</li></ul>
      <p>{c.transitsNoPurchase}</p>
    </Tradition>
  </>;
}

function SaturnAhead({ c }: { c: Copy }) {
  return <>
    <Hero stamp={c.transitsAhead} title={c.transitsAheadHeading} />
    <section className="transits-group">
      <ol className="transits-card transits-steps">
        {steps.map((step, index) => <li key={step} className="transits-row">
          <span className="transits-number" aria-hidden="true">{index + 1}</span>
          <span><strong>{c[`transits${step}`]}</strong><small>{c[`transits${step}Copy`]}</small></span>
        </li>)}
      </ol>
      <p className="transits-aside">{c.transitsOther}</p>
    </section>
    <section className="transits-row transits-family">
      <Icon glyph="family" />
      <div><h2>{c.transitsFamily}</h2><small>{c.transitsFamilyCopy}</small></div>
      <span className="transits-pill">{c.transitsSoon}</span>
    </section>
  </>;
}

export function Transits({ locale, view, preserveLocale = false }: {
  locale: Locale;
  view: View;
  preserveLocale?: boolean;
}) {
  const c = catalogue(locale);
  const [moveOpen, setMoveOpen] = useState(false);
  const [remind, setRemind] = useState(true);
  const href = (path: string) => preserveLocale ? `${path}?lang=${locale}` : path;
  const back = view === 'sky' ? '/chart' : view === 'sade-sati' ? root : root + '/sade-sati';
  const title = view === 'sky' ? c.transitsTitle : view === 'sade-sati' ? c.transitsSade : c.transitsAhead;

  return <main className="phone-shell transits-shell" lang={locale}>
    <header className="transits-header">
      <a href={href(back)} aria-label={c.transitsBack}><GlyphIcon name="back" size={22} /></a>
      <h1>{title}</h1>
      <Orb />
    </header>
    <p className="transits-banner">{c.transitsBanner}</p>
    <div className="transits-content" data-view={view}>
      {view === 'sky' && <>
        <Hero stamp={<time dateTime="2026-12-03T09:40:00+05:30">{c.transitsSkyStamp}</time>} title={c.transitsSkyHeading}>{c.transitsSkyIntro}</Hero>
        <a className="transits-card transits-row transits-entry" href={href(root + '/sade-sati')}>
          <Icon glyph="clock" tone="current" />
          <span><strong>{c.transitsLastEntry}</strong><small>{c.transitsLastEntryCopy}</small></span>
          <GlyphIcon name="chev" size={15} />
        </a>
        <Movers c={c} group="slow" openMove={() => setMoveOpen(true)} />
        <Movers c={c} group="fast" openMove={() => setMoveOpen(true)} />
        <button className="transits-card transits-remind" type="button" role="switch"
          aria-checked={remind} onClick={() => setRemind(!remind)}>
          <strong>{c.transitsRemind}</strong><span aria-hidden="true" />
        </button>
      </>}
      {view === 'sade-sati' && <SadeSati c={c} ahead={href(root + '/saturn-ahead')} />}
      {view === 'saturn-ahead' && <SaturnAhead c={c} />}
      <footer>{c.transitsFooter}</footer>
    </div>
    <BottomNav floating active="chart" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    {view === 'sky' && <MoveSheet c={c} open={moveOpen} close={() => setMoveOpen(false)} />}
  </main>;
}
