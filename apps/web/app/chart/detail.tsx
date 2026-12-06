import { AIBadge, GlyphIcon } from '@bhava360/ui';
import type { ChartAreasDTO } from '../../../api/src/consumer/chart-areas';
import { chartDate, chartHref } from './live-display';
import { ChartFeedStatus, useChartFeed } from './live-feed';
import { houseAreas } from './area-reading';
import { catalogue, chartDetailsCatalogue, type Locale } from '@bhava360/i18n';
import { Fragment } from 'react';
import { GradePill } from './grade';
import { SendIcon } from '../home/illustrations';
import type { ChartData, Copy } from './model';
type LiveDetails = Exclude<ChartData['details'], 'sample'>;

function ChartDetailsLink({ c, locale }: { c: Copy; locale?: Locale }) {
  // The planet sheet receives the shared catalogue from Chart.
  const language = locale ?? (['en', 'kn', 'hi'] as const).find(key => catalogue(key) === c) ?? 'en';
  return <a className="chart-link" href={chartHref('/chart/details', language, true)}>
    {chartDetailsCatalogue(language).entry}<GlyphIcon name="chev" size={18} />
  </a>;
}

function Tiles({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="chart-facts">
      {items.map(([key, value, sub]) => (
        <div key={key}>
          <small>{key}</small>
          <b>{value}</b>
          {sub && <strong>{sub}</strong>}
        </div>
      ))}
    </div>
  );
}
function Checks({ items }: { items: string[] }) {
  return (
    <ul className="chart-checks">
      {items.map((line) => (
        <li key={line}>
          <span aria-hidden="true">
            <GlyphIcon name="check2" size={12} />
          </span>
          {line}
        </li>
      ))}
    </ul>
  );
}
export function Venus({ c, live, symbol }: { c: Copy; live?: LiveDetails['venus']; symbol?: string }) {
  return (
    <div className="chart-detail">
      <div className="ruler-lead">
        <b className="chart-symbol">{symbol ?? c.chartAbbrVenus}</b>
        <div>
          <h3>{live?.heading ?? c.chartRulerTitle}</h3>
          <p>{live?.intro ?? c.chartRulerText}</p>
        </div>
      </div>
      <Tiles
        items={[
          [c.chartSign, live?.sign ?? c.chartCapricorn],
          [c.chartHouse, live?.house ?? c.chartLearning],
          [c.chartWith, live?.with ?? c.chartSunKetu],
        ]}
      />
      <section>
        <h3>
          {c.chartMeaning} {!live && <AIBadge label={c.aiBadge} />}
        </h3>
        <p>{live?.text ?? c.chartVenusReading}</p>
      </section>
      {!live && <section>
        <h3>{c.chartBring}</h3>
        <Checks items={[c.chartBring1, c.chartBring2, c.chartBring3]} />
      </section>}
      <section>
        <h3>{c.chartActive}</h3>
        <p>{live ? live.active ?? c.chartNoActivePlanet : c.chartActiveText}</p>
      </section>
      {live && <ChartDetailsLink c={c} />}
    </div>
  );
}
export function CareerHouse({
  c,
  ask,
  live,
  number,
  locale,
}: {
  c: Copy;
  ask: () => void;
  live?: LiveDetails['career'];
  number?: number;
  locale?: Locale;
}) {
  const language = locale ?? 'en';
  const areaState = useChartFeed<ChartAreasDTO>(live && number ? 'transits?view=areas' : null, language);
  const areaFeed = areaState.data?.feed;
  const area = areaFeed?.areas.find(row => row.area === houseAreas[number ?? 0]);
  const grades = { Supportive: 'chartStrong', Steady: 'steady', 'Take care': 'chartGrowing' } as const;
  const blocks = [
    {
      title: c.chartHouseStrengths,
      style: 'gain',
      entries: [
        [c.chartHelpWork, 'chartStrong', c.chartHelpWorkText],
        [c.chartSystems, 'steady', c.chartSystemsText],
        [c.chartAbroad, 'chartGrowing', c.chartAbroadText],
      ],
    },
    {
      title: c.chartWatch,
      style: 'watch',
      entries: [
        [c.chartMood, 'takeCare', c.chartMoodText],
        [c.chartRecognition, 'takeCare', c.chartRecognitionText],
        [c.chartRest, 'chartGentle', c.chartRestText],
      ],
    },
  ] as const;
  return (
    <div className="chart-detail">
      {!live && <p className="house-intro">{c.chartHouseIntro}</p>}
      <Tiles
        items={[
          [
            c.chartSign,
            live?.sign ?? c.chartAquarius,
            live ? undefined : c.chartIdeas,
          ],
          [
            c.chartInHouse,
            live?.occupants ?? c.chartMoon,
            live ? live.star : c.chartShata,
          ],
          [
            c.chartRuler,
            live?.ruler ?? c.chartSaturn,
            live ? live.rulerPlacement : c.chartRulerHouse,
          ],
        ]}
      />
      <section>
        <h3>
          {c.chartReading} {!live && <AIBadge label={c.aiBadge} />}
        </h3>
        <p>{live?.text ?? c.chartHouseReading}</p>
      </section>
      {live && !areaFeed && <ChartFeedStatus locale={language} title={c.chartRightNow} {...areaState} />}
      {(!live || areaFeed) && <>
      {blocks.map(({ title, entries, style }) => (
        <section key={title} className={'house-block ' + style}>
          <small>{title}</small>
          {live ? (
            <div>
              <header>
                {style === 'gain' && live.tone && <GradePill c={c} grade={live.tone} />}
                {style === 'watch' && area?.month.tone === 'Take care' && <GradePill c={c} grade={grades[area.month.tone]} />}
              </header>
              {(style === 'gain' ? area?.month.support ?? [] : area?.month.watch ?? []).filter(line => line !== live.text).map(line => (
                <p key={line}>{line}</p>
              ))}
              {style === 'watch' && !area?.month.watch.length && <p>{c.chartNoAreaReading}</p>}
            </div>
          ) : (
            entries.map(([label, grade, text]) => (
              <div key={label}>
                <header>
                  <b>{label}</b>
                  <GradePill c={c} grade={grade} />
                </header>
                <p>{text}</p>
              </div>
            ))
          )}
        </section>
      ))}
      <section>
        <h3>{c.chartWhen}</h3>
        <ol className="house-events">
          {live && area && <>
            <li className="now-divider"><b>{c.chartTimeNow}</b></li>
            <li data-event="current-transit">
              <small>{c.today}</small>
              <p>{area.today.support[0] ?? area.today.watch[0] ?? c.chartNoAreaReading}</p>
            </li>
          </>}
          {live ? (
            areaFeed?.changes.length ? areaFeed.changes.map(({ startUtc, lord }) => (
              <li key={startUtc + lord} data-event="period">
                <small>{chartDate(language, areaState.data!.timeZone, startUtc, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                <b>{lord ?? c.chartPeriod}</b>
              </li>
            )) : <li>{c.chartNoDates}</li>
          ) : (
            (
              [
                ['T1', 'past-period'],
                ['T2', 'current-transit'],
                ['T3', 'transit'],
                ['T4', 'period'],
                ['T5', 'transit'],
                ['T6', 'period'],
              ] as const
            ).map(([id, event]) => (
              <Fragment key={id}>
                {event === 'current-transit' && (
                  <li className="now-divider">
                    <b>{c.chartTimeNow}</b>
                  </li>
                )}
                <li data-event={event}>
                  <small>
                    {c[`chart${id}Date`]}{' '}
                    <span>
                      {event.endsWith('period')
                        ? c.chartPeriod
                        : c.chartTransit}
                    </span>
                  </small>
                  <b>{c[`chart${id}`]}</b>
                  <p>{c[`chart${id}Text`]}</p>
                </li>
              </Fragment>
            ))
          )}
        </ol>
      </section>
      <section>
        <h3>{c.chartRightNow}</h3>
        {[
          [c.today, live ? area?.today.support[0] ?? area?.today.watch[0] ?? c.chartNoAreaReading : c.chartTodayText],
          [c.chartThisWeek, live ? area?.week.support[0] ?? area?.week.watch[0] ?? c.chartNoAreaReading : c.chartWeekText],
          [c.chartThisMonth, live ? area?.month.support[0] ?? area?.month.watch[0] ?? c.chartNoAreaReading : c.chartMonthText],
        ].map(([k, v]) => (
          <div key={k} className="right-now">
            <small>{k}</small>
            {v}
          </div>
        ))}
      </section>
      <section>
        <h3>{c.chartHelp}</h3>
        {live ? (
          <Checks items={area?.month.watch.length ? area.month.watch : [c.chartNoAreaReading]} />
        ) : (
          <Checks items={[c.chartHelp1, c.chartHelp2, c.chartHelp3]} />
        )}
      </section>
      </>}
      {(!live || number === 10) && <button className="career-ask" onClick={ask}>
        <b>{c.chartAskCareer}</b> {!live && <AIBadge label={c.aiBadge} />}
        <span>“{c.chartQuestion}”</span>
        <span className="career-send">
          <SendIcon />
        </span>
      </button>}
      {live && <ChartDetailsLink c={c} locale={language} />}
    </div>
  );
}
