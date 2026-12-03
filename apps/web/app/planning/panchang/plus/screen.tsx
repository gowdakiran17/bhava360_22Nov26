'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { PlanningSegment } from '../planning-segment';
import { panchangHref, PlusNotice, PlusRow } from './block';
import { choghadiya, december, directions, hora, rhythms, summary, views, week, type View } from './sample';

type Strings = ReturnType<typeof catalogue>;
type Open = (title: string) => void;

function Badge({ c, rhythm }: { c: Strings; rhythm: keyof Pick<Strings, 'plusHarmonious' | 'plusNeutral' | 'plusDifferent'> }) {
  return <span className="plus-badge" data-rhythm={rhythm}>{c[rhythm]}</span>;
}

function Schedule({ c, rows, current }: {
  c: Strings;
  rows: readonly (readonly [string, keyof typeof rhythms | (typeof hora.day)[number][1]])[];
  current?: number;
}) {
  return <ul className="plus-card plus-schedule">
    {rows.map(([time, name], index) => (
      <li key={time} aria-current={index === current ? 'time' : undefined}>
        <b>{time}</b>
        <span><strong>{c[`plus${name}`]}</strong><small>{c[`plusUse${name}`]}</small></span>
        {name in rhythms && <Badge c={c} rhythm={rhythms[name as keyof typeof rhythms]} />}
      </li>
    ))}
  </ul>;
}

function Choghadiya({ c }: { c: Strings }) {
  const [night, setNight] = useState(false);
  return <>
    <p className="plus-intro">{c.plusChoghadiyaIntro}</p>
    <div className="plus-switch" role="group" aria-label={c.plusChoghadiya}>
      <button type="button" aria-pressed={!night} onClick={() => setNight(false)}>{c.plusDay}</button>
      <button type="button" aria-pressed={night} onClick={() => setNight(true)}>{c.plusNight}</button>
    </div>
    {!night && <div className="plus-period">
      <Schedule c={c} rows={choghadiya.day} current={2} />
      <p>{c.plusRhythmHint}</p>
    </div>}
    <Group title={c.plusNight}>
      <Schedule c={c} rows={choghadiya.night} />
      {night && <p role="status">{c.comingSoon}</p>}
    </Group>
    <PlusNotice title={c.plusChoghadiyaLocked} description={c.plusChoghadiyaMethod}
      label={c.plusAdminOnly} icon="lockx" />
  </>;
}

function Hora({ c }: { c: Strings }) {
  return <>
    <p className="plus-intro">{c.plusHoraIntro}</p>
    <section className="plus-hours">
      <h2><span className="plus-orb" aria-hidden="true" /> {c.plusHours}</h2>
      <p>{c.plusHoursDetail}</p>
    </section>
    <Group title={c.plusDay}><Schedule c={c} rows={hora.day} current={3} /></Group>
    <Group title={c.plusNight}><Schedule c={c} rows={hora.night} /></Group>
  </>;
}

function Group({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return <section className="plus-group">
    <div className="plus-heading"><h2>{title}</h2>{count !== undefined && <span>{count}</span>}</div>
    {children}
  </section>;
}

function Travel({ c, open }: { c: Strings; open: Open }) {
  return <>
    <section className="plus-card plus-travel">
      <span className="plus-kicker">{c.plusTravel}</span>
      <h2>{c.plusDisha}</h2>
      <p>{c.plusTravelIntro}</p>
      <ul className="plus-compass">
        {directions.map((direction) => (
          <li key={direction} data-direction={direction}>
            <strong>{c[`plusShort${direction}`]}</strong>
            <small>{c[`plusDirection${direction}`]}</small>
            <Badge c={c} rhythm={direction === 'S' ? 'plusDifferent' : 'plusHarmonious'} />
          </li>
        ))}
        <li className="plus-needle" aria-hidden="true"><GlyphIcon name="compass" size={27} /></li>
      </ul>
    </section>
    <div className="plus-card">
      <PlusRow title={c.plusMoonDirection} description={c.plusMoonDetail} icon="moon"
        tone="hora" onClick={() => open(c.plusMoonDirection)} />
    </div>
    <Group title={c.plusTravelWeek}>
      <ul className="plus-card plus-week">
        {week.map(([day, direction], index) => (
          <li key={day} aria-current={index === 0 ? 'date' : undefined}>
            <span>{c[`plusWeek${day}`]}</span>
            <strong><abbr title={c[`plusDirection${direction}`]}>{c[`plusShort${direction}`]}</abbr></strong>
          </li>
        ))}
      </ul>
    </Group>
    <div className="plus-custom">
      <div><span className="plus-kicker">{c.plusTravel}</span><span className="plus-tag">{c.plusOptional}</span></div>
      <p>{c.plusCurd}</p>
    </div>
    <Group title={c.plusGoodTravel}>
      <div className="plus-card">
        <PlusRow title={c.plusNoTravel} description={c.plusNextWindow} icon="clock"
          onClick={() => open(c.plusNoTravel)} />
      </div>
      <button type="button" className="plus-plan" onClick={() => open(c.plusPlanTrip)}>
        {c.plusPlanTrip} <small>{c.comingSoon}</small>
      </button>
      <p className="plus-road"><GlyphIcon name="info" size={19} />{c.plusRoad}</p>
    </Group>
  </>;
}

function Yogas({ c, open }: { c: Strings; open: Open }) {
  return <>
    <Group title={c.plusToday}>
      <div className="plus-card">
        <PlusRow title={c.plusNoYoga} description={c.plusNoYogaDetail} icon="spark"
          onClick={() => open(c.plusNoYoga)} />
      </div>
    </Group>
    <Group title={c.plusDecember} count={december.length}>
      <div className="plus-card">
        {december.map(([date, weekday, start, end, amrit]) => {
          const title = amrit ? c.plusAmritSiddhi : c.plusSarvarthaSiddhi;
          return <PlusRow key={date + title} title={title}
            description={end ? c.plusOvernight.replace('{start}', start).replace('{end}', end) : start}
            marker={<span className="plus-date"><b>{date}</b><small>{c[`plusWeek${weekday}`]}</small></span>}
            onClick={() => open(title)} />;
        })}
      </div>
    </Group>
    <Group title={c.plusMeanings}>
      <ul className="plus-meanings">
        <li>{c.plusSarvarthaMeaning}</li><li>{c.plusAmritMeaning}</li><li>{c.plusGuruMeaning}</li>
      </ul>
    </Group>
    <button className="plus-card plus-remind" type="button" onClick={() => open(c.plusRemind)}>
      <span>{c.plusRemind}</span><span className="plus-toggle" aria-hidden="true" />
    </button>
    <PlusNotice title={c.plusYogasLocked} description={c.plusYogasMethod} label={c.plusAdminOnly} icon="lockx" />
  </>;
}

export function PanchangPlus({ locale, keepLocale = false, view }: {
  locale: Locale;
  keepLocale?: boolean;
  view: View;
}) {
  const c = catalogue(locale);
  const [panel, setPanel] = useState<string | null>(null);
  const href = (path: string) => panchangHref(path, locale, keepLocale);
  return <main className="phone-shell plus plus-shell" lang={locale}>
    <header className="plus-header">
      <h1>{c.navPlanning}</h1>
      <button type="button" className="plus-orb" aria-label={c.dsSwitch} onClick={() => setPanel(c.dsSwitch)} />
    </header>
    <div className="plus-content">
      <PlanningSegment active="panchang" plannerHref={href('/planning')}
        panchangHref={href('/planning/panchang')} locale={locale} />
      <nav className="plus-tabs" aria-label={c.panTitle}>
        {views.map((id) => (
          <a key={id} href={href('/planning/panchang/' + id)}
            aria-current={id === view ? 'page' : undefined}>{c[summary[id][0]]}</a>
        ))}
      </nav>
      <div className="plus-clock"><h2>{c.plusDate}</h2><p>{c.plusNow}</p></div>
      {view === 'choghadiya' && <Choghadiya c={c} />}
      {view === 'hora' && <Hora c={c} />}
      {view === 'travel' && <Travel c={c} open={setPanel} />}
      {view === 'yogas' && <Yogas c={c} open={setPanel} />}
      <footer>{c.plusFooter}</footer>
    </div>
    <BottomNav floating active="planning" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    <Sheet open={panel !== null} onClose={() => setPanel(null)} title={panel ?? ''} closeLabel={c.closeSheet}>
      <p>{c.comingSoon}</p>
    </Sheet>
  </main>;
}
