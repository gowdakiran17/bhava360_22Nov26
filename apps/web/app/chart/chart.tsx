'use client';
import { useNotifications } from '../notifications/sheet';
import { Fragment, useState } from 'react';
import { chartToolsCatalogue, catalogue, type Locale } from '@bhava360/i18n';
import {
  Hero,
  HomeSky,
  AppBar,
  Card,
  AIBadge,
  Sheet,
  ProfileSwitcher,
  EmptyState,
  GlyphIcon,
  Skeleton,
} from '@bhava360/ui';
import { SessionCheckNotice } from '../signin/session-fallback';
import { SignInCard, useSessionStatus } from '../signin/sign-in-card';
import { ChartOffline, useChartOffline } from './offline';
import { GradePill } from './grade';
import { Kundali } from './kundali';
import { Venus, CareerHouse } from './detail';
import { houseLabel, houseTitle, type ChartData, type Copy } from './model';
import './chart.css';
import './tools/tools.css';

function Identity({ c, data }: { c: Copy; data: ChartData }) {
  const entries = [
    [c.chartAbbrLagna, c.chartRising],
    [c.chartAbbrMoon, c.chartMoonSign],
    [c.chartAbbrSun, c.chartSunSign],
  ];
  return (
    <>
      {entries.map(([badge, label], index) => (
        <article key={label} className="identity-card">
          <b className="chart-symbol">{badge}</b>
          <div>
            <small>{label}</small>
            <h3>{data.identity[index].value}</h3>
            <p>{data.identity[index].text}</p>
          </div>
        </article>
      ))}
      <p className="identity-note">
        {data.aiLine ? (
          <>
            <AIBadge label={c.aiBadge} /> {data.aiLine}
          </>
        ) : (
          data.identityNote ?? data.identity.map(({ text }) => text).filter(Boolean).join(' ')
        )}
      </p>
    </>
  );
}
function Strengths({ c, data }: { c: Copy; data: ChartData }) {
  return (
    <>
      {data.strengths.map(({ key, grade, label, text, caption }) => (
        <article key={key} className={'strength-tile ' + key}>
          <header>
            <h3>{c[`chart${key}Title`]}</h3>
            <GradePill c={c} grade={grade} label={label} />
          </header>
          <p>{text}</p>
          <strong>{caption}</strong>
        </article>
      ))}
    </>
  );
}
function PlanetList({ c, data }: { c: Copy; data: ChartData }) {
  const descriptions = new Set<string>();
  return (
    <div className="planet-list">
      {data.planets.map(({ key, name, sign, house, motion, text }) => {
        const showText = text && (data.details === 'sample' || !descriptions.has(text));
        if (text) descriptions.add(text);
        return (
          <article key={key}>
            <b className="chart-symbol">{c[`chartAbbr${key}`]}</b>
            <div>
              <b>{name}</b>{' '}
              <strong>
                {sign} · {houseLabel(c, house)}
              </strong>
              {motion && (
                <div>
                  <small>↺ {motion}</small>
                </div>
              )}
              {showText && <p>{text}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
function Periods({
  c,
  data,
  href,
}: {
  c: Copy;
  data: ChartData;
  href: string;
}) {
  const { ribbon, years, chapter, next } = data.periods;
  if (!ribbon.length) return <Card><p>{data.missingBirthTime ? c.chartAddBirthTime : c.chartNoDates}</p></Card>;
  return (
    <Card>
      {data.details !== 'sample' && <p>{c.learnDashaMeaning}</p>}
      <div className="period-ribbon">
        {ribbon.map(({ name, current }, index) => (
          <b key={index} data-current={current}>
            {current && <small>{c.chartNow}</small>}
            {name}
          </b>
        ))}
      </div>
      <div className="period-years">
        {years.map((year, index) => (
          <span key={index}>{year}</span>
        ))}
      </div>
      <div className="period-chapter">
        <small>{chapter[0]}</small>
        <h3>{chapter[1]}</h3>
        <p>{chapter[2]}</p>
      </div>
      <div className="period-next">
        {next.map(([label, value, date]) => (
          <Fragment key={label}>
            <span>
              {label}: <b>{value}</b>
            </span>
            <span>{date}</span>
          </Fragment>
        ))}
      </div>
      <a className="chart-link" href={href}>
        {c.chartTimeline} <GlyphIcon name="chev" size={14} />
      </a>
    </Card>
  );
}

export type ChartView = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  profiles: { id: string; name: string }[];
  active: string | null;
  auth?: 'signed-in' | 'signed-out';
};

export function Chart({
  locale,
  view,
  data,
  birth,
  convention,
  select,
  retry,
  add,
  overview,
}: {
  locale: Locale;
  view: ChartView;
  data: ChartData | null;
  birth?: string;
  convention?: string;
  select: (id: string) => void;
  retry?: () => void;
  add?: () => void;
  overview?: { north: boolean; moonSign?: string | null; moonStar?: string | null; period?: string };
}) {
  const c = catalogue(locale);
  const sessionFailed = useSessionStatus() === 'failed';
  const offline = useChartOffline();
  const notices = useNotifications(locale, view.auth === 'signed-in' ? view.active : null);
  const [sheet, open] = useState('');
  const [north, setNorth] = useState(overview?.north ?? false);
  const t = chartToolsCatalogue(locale);
  const profile = view.profiles.find(({ id }) => id === view.active)?.name;
  const placeholder =
    view.state === 'loading' ? (
      <div className="state-loading-chart"><Skeleton locale={locale} label={c.chartBirth} initialMessage={c.statePlacing} retry={retry} /></div>
    ) : (
      <EmptyState
        title={
          view.state === 'error'
            ? c.chartLiveError
            : view.auth && !view.active
              ? c.dsEmpty
              : c.chartReadingDisabled
        }
      />
    );
  const bar = {
    addLabel: c.addProfile,
    bellLabel: c.settingsNotifications,
    onAdd: () => { if (!offline) (add ?? (() => open(c.addProfile)))(); },
    onBell: notices.onBell,
    bellDescription: notices.bellDescription,
  };

  const sections = [
    [c.chartWho, data && <Identity c={c} data={data} />],
    [
      c.chartBirth,
      <Kundali
        c={c}
        locale={locale}
        data={data}
        selected={sheet}
        open={open}
        placeholder={!data ? placeholder : undefined}
      />,
    ],
    [c.chartStrengths, data && <Strengths c={c} data={data} />],
    [c.chartPlanets, data && <PlanetList c={c} data={data} />],
    [c.chartPeriods, data && <Periods c={c} data={data} href={'/chart/dasha?lang=' + locale} />],
  ] as const;
  const details = data?.details;
  const planet = data?.planets.find(p => sheet === (p.key === 'Venus' ? c.chartVenusTitle : p.name));
  const house = Object.values(data?.houses ?? {}).find(({ n }) => sheet === houseTitle(c, n));
  const livePlanet = details && details !== 'sample' && planet
    ? details.planets?.[planet.key] ?? (planet.key === 'Venus' ? details.venus : undefined) : undefined;
  const liveHouse = details && details !== 'sample' && house
    ? details.houses?.[house.n] ?? (house.n === 10 ? details.career : undefined) : undefined;
  const sheetTitle =
    (house || sheet === c.chartHouseTitle)
      ? 'house-detail'
      : (planet || sheet === c.chartVenusTitle)
        ? 'venus-detail'
        : '';
  return (
    <div className="home-feed chart-feed">
      {overview ? <header className="chart-tool-header chart-overview-header"><h1>{c.navChart}</h1>{profile
        ? <AppBar {...bar} profile={profile} initial={Array.from(profile)[0]} onProfile={() => { if (!offline) open(c.dsSwitch); }} />
        : <AppBar {...bar} appName={c.appName} />}{birth && <p className="chart-birth-caption">{birth}</p>}</header> : <Hero
        bar={
          profile ? (
            <AppBar
              {...bar}
              profile={profile}
              initial={Array.from(profile)[0]}
              onProfile={() => open(c.dsSwitch)}
            />
          ) : (
            <AppBar {...bar} appName={c.appName} />
          )
        }
        greeting={
          <>
            {c.chartHero} <em>{c.chartHeroEm}</em>
          </>
        }
        detail={
          birth ?? (view.auth ? '' : view.state === 'empty' ? c.chartReadingDisabled : '')
        }
        art={<HomeSky />}
      />}
      <div className="chart-content">
        {overview && <ChartOffline locale={locale} />}
        {sessionFailed && <SessionCheckNotice locale={locale} title={c.homeLiveError} />}
        {!sessionFailed && view.auth === 'signed-out' && <SignInCard locale={locale} />}
        {sessionFailed ? null : view.auth !== 'signed-out' && overview ? <>
          <Kundali c={c} locale={locale} data={data} selected={sheet} open={open} compact
            initialNorth={overview.north} onLayout={layout => setNorth(layout === 'North')}
            placeholder={!data ? placeholder : undefined} />
          {data && <>
            {!north && <Card>
              <h2>{t.keySigns}</h2>
              <dl className="chart-key-signs">
                {!data.missingBirthTime && <div><dt>{c.reportLiveRising}</dt><dd>{t.lagnaValue.replace('{sign}', data.identity[0].value)}</dd></div>}
                <div><dt>{t.moonSign}</dt><dd>{overview.moonSign ?? c.homeV15Unavailable}</dd></div>
                <div><dt>{c.homeV14PanchangStar}</dt><dd>{overview.moonStar ?? c.homeV15Unavailable}</dd></div>
                <div><dt>{c.chartSunSign}</dt><dd>{data.identity[2].value}</dd></div>
              </dl>
            </Card>}
            <Card><ul className="chart-tool-list">
              {[
                ['/chart/planets', c.moreLanePlanets, t.planetCaption],
                ...(!north ? [['/chart/divisional', t.divisions, t.divisionCaption]] : []),
                ['/chart/dasha', t.planetPeriods, overview.period ?? c.homeV15Unavailable],
                ...(!north ? [
                  ['/chart/transits', c.homeV13Transits, t.transitsNow],
                  ['/chart/areas', c.devGalleryAreas, t.areasCaption],
                  ['/chart/tools', t.allTools, t.toolsCaption],
                ] : []),
              ].map(([path, title, caption]) => <li key={path}><a href={path + '?lang=' + locale}>
                <span><strong>{title}</strong>{!north && <small>{caption}</small>}</span><GlyphIcon name="chev" size={16} />
              </a></li>)}
            </ul></Card>
          </>}
          {data?.missingBirthTime && <a className="chart-link" href={'/more/me/family?lang=' + locale}>{c.chartAddBirthTime}</a>}
          {!sessionFailed && view.state === 'error' && retry && <button className="button" onClick={retry}>{c.homeLiveRetry}</button>}
          {view.auth === 'signed-in' && !view.active && view.state === 'empty' && <button className="button" onClick={add}>{c.addProfile}</button>}
        </> : <>        {view.auth !== 'signed-out' && sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            {body ?? (
              <Card>
                {placeholder}
                {!sessionFailed && view.state === 'error' && title === c.chartWho && retry && (
                  <button className="chart-link" onClick={retry}>
                    {c.homeLiveRetry}
                  </button>
                )}
              </Card>
            )}
          </section>
        ))}
        {data && data.details !== 'sample' && <Card>
          <a className="chart-link" href={'/chart/tools?lang=' + locale}>{chartToolsCatalogue(locale).allTools}</a>
          <a className="chart-link" href={'/chart/areas?lang=' + locale}>{c.areasTitle}</a>
          <a className="chart-link" href={'/chart/transits?lang=' + locale}>{c.transitsTitle}</a>
          <a className="chart-link" href={'/chart/planets?lang=' + locale}>{c.chartPlanetTableLink}</a>
        </Card>}
        </>}
        <footer>
          {c.footer}
          {convention && <p>{convention}</p>}
          {convention && data?.details !== 'sample' && <p>{c.learnAyanamsaMeaning}</p>}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        selected={view.active ?? ''}
        profiles={view.profiles}
        open={sheet === c.dsSwitch}
        onSelect={id => { open(''); select(id); }}
        onClose={() => open('')}
      />
      {notices.sheet}
      <div className={sheetTitle}>
        <Sheet
          open={!!sheet && sheet !== c.dsSwitch}
          title={sheetTitle === 'house-detail' ? <>
            <span aria-hidden="true" className="house-number">{new Intl.NumberFormat(locale).format(house?.n ?? 10)}</span>
            {sheet}
          </> : sheet}
          closeLabel={c.closeSheet}
          onClose={() => open('')}
        >
          {livePlanet || (details === 'sample' && sheet === c.chartVenusTitle) ? (
            <Venus c={c} live={livePlanet} symbol={planet && c[`chartAbbr${planet.key}`]} />
          ) : liveHouse || (details === 'sample' && sheet === c.chartHouseTitle) ? (
            <CareerHouse c={c}
              ask={() => liveHouse ? window.location.assign('/ask?lang=' + locale) : open(c.chartAskCareer)}
              live={liveHouse} number={house?.n} locale={locale} />
          ) : (
            <EmptyState title={c.chartReadingDisabled} />
          )}
        </Sheet>
      </div>
    </div>
  );
}
