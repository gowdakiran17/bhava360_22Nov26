import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import { areas, readings, sharedPeriod, type Area } from './sample';
import './tokens.css';
import './areas.css';

const root = '/chart/areas';
const ids = Object.keys(areas) as Area[];
type Copy = ReturnType<typeof catalogue>;

function Orb() {
  return <span className="areas-orb" aria-hidden="true"><GlyphIcon name="spark" size={15} /></span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="areas-section"><h2>{title}</h2>{children}</section>;
}

function AdminSlot({ c }: { c: Copy }) {
  return (
    <div className="areas-admin">
      <span className="areas-icon"><GlyphIcon name="lockx" size={18} /></span>
      <strong>{c.areasRules}</strong>
      <span className="areas-badge">{c.areasAdmin}</span>
    </div>
  );
}

function AreaReading({ c, area, askHref }: { c: Copy; area: Area; askHref: string }) {
  const filled = area === 'work' || area === 'money' ? area : undefined;
  const name = areas[area];
  return <>
    <section className={`areas-card areas-hero ${filled ? '' : 'areas-unfilled'}`}>
      <p className="areas-kicker">{c[`areas${name}`]} · {c.areasMonth}</p>
      <h2>{filled ? c[`areas${areas[filled]}Headline`] : c.areasSoon}</h2>
    </section>
    {filled
      ? <><FilledReading c={c} area={filled} askHref={askHref} /><AdminSlot c={c} /></>
      : <UnfilledReading c={c} area={area} />}
  </>;
}

function FilledReading({ c, area, askHref }: { c: Copy; area: keyof typeof readings; askHref: string }) {
  const { shapes, transit, dates } = readings[area];
  const name = areas[area];
  return <>
    <section className="areas-ai">
      <h2 className="areas-kicker"><Orb /><span>✦ {c.areasAi}</span></h2>
      <p>{c[`areas${name}Ai`]}</p>
    </section>
    <Section title={c.areasShapes}>
      <ul className="areas-card areas-list areas-shapes">
        {shapes.map(([icon, title, body]) => <li className="areas-row" key={title}>
          <span className="areas-icon" data-area={area}><GlyphIcon name={icon} size={19} /></span>
          <div><strong>{c[title]}</strong><small>{c[body]}</small></div>
        </li>)}
      </ul>
    </Section>
    <Section title={c.areasTimeline}>
      <ul className="areas-card areas-list">
        {[sharedPeriod, transit].map(([icon, title, body]) => <li className="areas-row areas-row-arrow" key={title}>
          <span className="areas-icon"><GlyphIcon name={icon} size={19} /></span>
          <div><strong>{c[title]}</strong><small>{c[body]}</small></div>
          <GlyphIcon name="chev" size={17} />
        </li>)}
      </ul>
    </Section>
    <Section title={c.areasDates}>
      <ul className="areas-card areas-list">
        {dates.map(([day, weekday, title, body]) => <li className="areas-row areas-row-arrow areas-date" key={day}>
          <time dateTime={`2026-12-${String(day).padStart(2, '0')}`}><b>{day}</b><small>{c[weekday]}</small></time>
          <div><strong>{c[title]}</strong><small>{c[body]}</small></div>
          <GlyphIcon name="chev" size={17} />
        </li>)}
      </ul>
    </Section>
    <Section title={c.areasTry}>
      <ul className="areas-note areas-tries">
        <li>{c[`areas${name}TryOne`]}</li>
        <li>{c[`areas${name}TryTwo`]}</li>
      </ul>
      <div className="areas-note areas-custom">
        <div><strong className="areas-kicker">{c[`areas${name}`]}</strong><span className="areas-badge">{c.areasOptional}</span></div>
        <p>{c[`areas${name}Lamp`]}</p>
      </div>
      {area === 'money' && <p className="areas-disclaimer"><GlyphIcon name="info" size={17} />{c.areasMoneyNote}</p>}
    </Section>
    <Section title={c[`areasAsk${name}`]}>
      <ul className="areas-chips">
        {(['One', 'Two', 'Three'] as const).map(index => <li key={index}>
          <a href={askHref}><GlyphIcon name="chat" size={14} />{c[`areas${name}Ask${index}`]}</a>
        </li>)}
      </ul>
    </Section>
  </>;
}

function UnfilledReading({ c, area }: { c: Copy; area: Area }) {
  return <>
    <section className="areas-ai areas-unfilled">
      <h2 className="areas-kicker">{c.areasAi}</h2>
      <p>{c.areasSoon}</p>
    </section>
    <div className="areas-card areas-list areas-slots">
      {[c.areasShapes, c.areasTimeline, c.areasDates, c.areasTry, c.areasAsk].map(title => (
        <Section key={title} title={title}><p>{c.areasSoon}</p></Section>
      ))}
    </div>
    <AdminSlot c={c} />
    {area === 'family' && <div className="areas-note areas-family">
      <span className="areas-icon" data-area="family"><GlyphIcon name="family" size={20} /></span>
      <div><strong>{c.areasFamily}</strong><small>{c.areasFamilyNote}</small></div>
      <span className="areas-badge">{c.areasSoon}</span>
    </div>}
  </>;
}

export function LifeAreas({ locale, preserveLocale = false, area }: {
  locale: Locale;
  preserveLocale?: boolean;
  area?: Area;
}) {
  const c = catalogue(locale);
  const href = (path: string) => preserveLocale ? `${path}?lang=${locale}` : path;
  return (
    <main className="phone-shell areas-shell" lang={locale}>
      <header className="areas-header">
        <a href={href(area ? root : '/chart')} aria-label={c.areasBack}><GlyphIcon name="back" size={22} /></a>
        <h1>{area ? c[`areas${areas[area]}`] : c.areasTitle}</h1>
        <Orb />
      </header>
      <p className="areas-sample">{c.areasSample}</p>
      <div className="areas-content">
        {area ? <AreaReading c={c} area={area} askHref={href('/ask')} /> : <>
          <section className="areas-card areas-hero">
            <p className="areas-kicker">{c.areasMonth}</p>
            <h2>{c.areasHubHeadline}</h2>
            <p className="areas-intro">{c.areasIntro}</p>
          </section>
          <ul className="areas-grid">
            {ids.map(id => <li key={id}><a href={href(`${root}/${id}`)} data-area={id}>
              <span className="areas-icon"><GlyphIcon name={id} size={22} /></span>
              <strong>{c[`areas${areas[id]}`]}</strong>
              <small>{c[`areas${areas[id]}Theme`]}</small>
            </a></li>)}
          </ul>
        </>}
        <footer>{c.areasFooter}</footer>
      </div>
      <BottomNav floating active="chart" label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
    </main>
  );
}
