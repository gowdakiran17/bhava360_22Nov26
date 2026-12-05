'use client';
import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AppBar,
  Hero,
  HomeSky,
  Tabs,
  Card,
  Sheet,
  AIBadge,
  ProfileSwitcher,
  AskMedallion,
  Skeleton,
  EmptyState,
} from '@bhava360/ui';
import { periods, profiles, titles, type Period } from './sample';
import { DateRows, PeriodReading, TodayDetail } from './period';
import { GoodTimes, Life, Panchang } from './sections';
import { Ask } from './ask';
import './home.css';

type Props = { locale: Locale; planningHref: string; askHref: string };
type Section = 'period' | 'times' | 'life' | 'ahead' | 'ask' | 'panchang';
type State = 'ready' | 'loading' | 'empty';
export function Home({
  locale,
  planningHref,
  askHref,
  initialPeriod = 'Today',
  states = {},
}: Props & {
  initialPeriod?: Period;
  states?: Partial<Record<Section, State>>;
}) {
  const c = catalogue(locale);
  const [period, setPeriod] = useState<Period>(initialPeriod),
    [profile, setProfile] = useState('Asha'),
    [sheet, setSheet] = useState('');
  const ready = profile === 'Asha';
  function section(
    key: Section,
    title: string,
    content: ReactNode,
    action?: string,
    inside = false,
  ) {
    const state = states[key] ?? (ready ? 'ready' : 'empty'),
      heading = (
        <header className="home-heading">
          {key === 'ask' && (
            <span className="ask-icon">
              <AskMedallion />
            </span>
          )}
          <h2>{title}</h2>
          {key === 'ask' && state === 'ready' && <AIBadge label={c.aiBadge} />}
          {action && (
            <button className="section-link" onClick={() => setSheet(action)}>
              {action} <span aria-hidden="true">&gt;</span>
            </button>
          )}
        </header>
      );
    return (
      <section className={'home-section ' + key}>
        {!inside && heading}
        <Card>
          {inside && heading}
          {state === 'ready' ? (
            content
          ) : state === 'loading' ? (
            <Skeleton label={title} />
          ) : (
            <EmptyState title={c.dsEmpty} />
          )}
        </Card>
      </section>
    );
  }
  return (
    <div className="home-feed">
      <Hero
        greeting={
          <>
            {c.homeGreeting}, <em>{profile}</em>
          </>
        }
        detail={ready ? c.sampleHeroDate : ''}
        art={<HomeSky />}
        bar={
          <AppBar
            profile={profile}
            initial={profile[0]}
            onProfile={() => setSheet(c.dsSwitch)}
            onAdd={() => setSheet(c.addProfile)}
            onBell={() => setSheet(c.settingsNotifications)}
            addLabel={c.addProfile}
            bellLabel={c.settingsNotifications}
          />
        }
      />
      <div className="home-content">
        <Tabs
          label={c.homePeriodLabel}
          value={period}
          onChange={setPeriod}
          items={periods.map((key) => ({
            key,
            label: key === 'Today' ? c.today : c[`homeTab${key}`],
            panel:
              key === period ? (
                <>
                  <p className="period-sub">{c[`sample${period}Subtitle`]}</p>
                  {section(
                    'period',
                    c[titles[period]],
                    <PeriodReading
                      key={period}
                      locale={locale}
                      period={period}
                      open={setSheet}
                    />,
                    undefined,
                    true,
                  )}
                </>
              ) : null,
          }))}
        />
        {section(
          'times',
          c.homeGoodTimes,
          <GoodTimes locale={locale} />,
          c.homeFullDay,
        )}
        {section(
          'life',
          c.homeLife,
          <Life locale={locale} open={setSheet} />,
          undefined,
          true,
        )}
        {period === 'Today' &&
          section(
            'ahead',
            c.homeAhead,
            <>
              <DateRows locale={locale} />
              <a className="section-link center" href={planningHref}>
                {c.homeSeePlanner} <span aria-hidden="true">&gt;</span>
              </a>
            </>,
          )}
        {section(
          'ask',
          c.homeAsk,
          <Ask
            locale={locale}
            href={askHref}
            prompts={[c.sampleAskChip1, c.sampleAskChip2, c.sampleAskChip3]}
          />,
          undefined,
          true,
        )}
        {section(
          'panchang',
          c.homePanchang,
          <Panchang locale={locale} />,
          c.homeMore,
        )}
        <footer>
          {c.footer}
          {ready && (
            <>
              <br />
              {c.homeTimesPlace}
            </>
          )}
        </footer>
      </div>
      <ProfileSwitcher
        locale={locale}
        selected={profile}
        open={sheet === c.dsSwitch}
        onClose={() => setSheet('')}
        onSelect={setProfile}
        profiles={profiles}
      />
      <div className={sheet === c.homeDetailTitle ? 'today-detail' : ''}>
        <Sheet
          open={Boolean(sheet) && sheet !== c.dsSwitch}
          title={sheet}
          closeLabel={c.closeSheet}
          onClose={() => setSheet('')}
        >
          {sheet === c.homeDetailTitle ? (
            <>
              <div className="sheet-ai">
                <AIBadge label={c.aiBadge} />
              </div>
              <TodayDetail locale={locale} />
            </>
          ) : (
            <p>{c.previewUnavailable}</p>
          )}
        </Sheet>
      </div>
    </div>
  );
}
