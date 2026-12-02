'use client';
import { Fragment, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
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
} from '@bhava360/ui';
import { GradePill } from './grade';
import { Kundali } from './kundali';
import { Locked, Venus, CareerHouse } from './detail';
import {
  strengths,
  houses,
  planets,
  profiles,
  houseLabel,
  type Copy,
} from './sample';
import './chart.css';

function Identity({ c }: { c: Copy }) {
  const entries = [
    [c.chartAbbrLagna, c.chartRising, c.chartTaurus, c.chartRisingText],
    [c.chartAbbrMoon, c.chartMoonSign, c.chartMoonValue, c.chartMoonText],
    [c.chartAbbrSun, c.chartSunSign, c.chartCapricorn, c.chartSunText],
  ];
  return (
    <>
      {entries.map(([badge, label, value, text]) => (
        <article key={label} className="identity-card">
          <b className="chart-symbol">{badge}</b>
          <div>
            <small>{label}</small>
            <h3>{value}</h3>
            <p>{text}</p>
          </div>
        </article>
      ))}
      <p className="identity-note">
        <AIBadge label={c.aiBadge} /> {c.chartIdentityNote}
      </p>
    </>
  );
}
function Strengths({ c }: { c: Copy }) {
  return (
    <>
      {strengths.map((key) => (
        <article key={key} className={'strength-tile ' + key}>
          <header>
            <h3>{c[`chart${key}Title`]}</h3>
            <GradePill
              c={c}
              grade={key === 'Learn' ? 'chartGrowing' : 'chartStrong'}
            />
          </header>
          <p>{c[`chart${key}Text`]}</p>
          <strong>{c[`chart${key}Seen`]}</strong>
        </article>
      ))}
    </>
  );
}
function PlanetList({ c }: { c: Copy }) {
  return (
    <div className="planet-list">
      {planets.map(([p, n]) => (
        <article key={p}>
          <b className="chart-symbol">{c[`chartAbbr${p}`]}</b>
          <div>
            <b>{c[`chart${p}`]}</b>{' '}
            <strong>
              {c[`chart${houses.find((h) => h.n === n)!.sign}`]} ·{' '}
              {houseLabel(c, n)}
            </strong>
            {(p === 'Rahu' || p === 'Ketu') && (
              <div>
                <small>↺ {c.chartReverse}</small>
              </div>
            )}
            <p>{c[`chart${p}Line`]}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
function Periods({ c, open }: { c: Copy; open: (s: string) => void }) {
  return (
    <Card>
      <div className="period-ribbon">
        {(['Rahu', 'Jupiter', 'Saturn', 'Mercury'] as const).map((p) => (
          <b key={p} data-current={p === 'Jupiter'}>
            {p === 'Jupiter' && <small>{c.chartNow}</small>}
            {c[`chart${p}`]}
          </b>
        ))}
      </div>
      <div className="period-years">
        {[c.chartStart, 2014, 2030, 2049, 2066].map((y) => (
          <span key={y}>{y}</span>
        ))}
      </div>
      <div className="period-chapter">
        <small>{c.chartPeriodNow}</small>
        <h3>{c.chartPeriodCurrent}</h3>
        <p>{c.chartPeriodText}</p>
      </div>
      <div className="period-next">
        {[
          [c.chartNext, c.chartNextDate],
          [c.chartThen, c.chartThenDate],
        ].map(([description, date]) => {
          const [label, value] = description.split(': ');
          return (
            <Fragment key={description}>
              <span>
                {label}: <b>{value}</b>
              </span>
              <span>{date}</span>
            </Fragment>
          );
        })}
      </div>
      <button className="chart-link" onClick={() => open(c.chartTimeline)}>
        {c.chartTimeline} <GlyphIcon name="chev" size={14} />
      </button>
    </Card>
  );
}
export function Chart({
  locale,
  initialProfile = 'Asha',
}: {
  locale: Locale;
  initialProfile?: string;
}) {
  const c = catalogue(locale);
  const [profile, setProfile] = useState(initialProfile),
    [sheet, open] = useState('');
  const ready = profile === 'Asha';
  const sections = [
    [c.chartWho, <Identity c={c} />],
    [
      c.chartBirth,
      <Kundali
        key={profile}
        c={c}
        ready={ready}
        selected={sheet}
        open={open}
      />,
    ],
    [c.chartStrengths, <Strengths c={c} />],
    [c.chartPlanets, <PlanetList c={c} />],
    [c.chartPeriods, <Periods c={c} open={open} />],
  ] as const;
  return (
    <div className="home-feed chart-feed">
      <Hero
        bar={
          <AppBar
            profile={profile}
            initial={profile[0]}
            onProfile={() => open(c.dsSwitch)}
            addLabel={c.addProfile}
            bellLabel={c.settingsNotifications}
            onAdd={() => open(c.addProfile)}
            onBell={() => open(c.settingsNotifications)}
          />
        }
        greeting={
          <>
            {c.chartHero} <em>{c.chartHeroEm}</em>
          </>
        }
        detail={ready ? c.chartBorn : c.comingSoon}
        art={<HomeSky />}
      />
      <div className="chart-content">
        {sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            {ready || title === c.chartBirth ? (
              body
            ) : (
              <Card>
                <EmptyState title={c.comingSoon} />
              </Card>
            )}
          </section>
        ))}
        <Locked c={c} detail={c.chartTechHint} />
        <footer>
          {c.footer}
          {ready && <p>{c.chartConvention}</p>}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        selected={profile}
        profiles={profiles}
        open={sheet === c.dsSwitch}
        onSelect={setProfile}
        onClose={() => open('')}
      />
      <div
        className={
          sheet === c.chartHouseTitle
            ? 'house-detail'
            : sheet === c.chartVenusTitle
              ? 'venus-detail'
              : ''
        }
      >
        <Sheet
          open={!!sheet && sheet !== c.dsSwitch}
          title={sheet}
          closeLabel={c.closeSheet}
          onClose={() => open('')}
        >
          {sheet === c.chartVenusTitle ? (
            <Venus c={c} />
          ) : sheet === c.chartHouseTitle ? (
            <CareerHouse c={c} ask={() => open(c.chartAskCareer)} />
          ) : (
            <EmptyState title={c.comingSoon} />
          )}
        </Sheet>
      </div>
    </div>
  );
}
