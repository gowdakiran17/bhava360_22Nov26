import { AIBadge, GlyphIcon } from '@bhava360/ui';
import type { Copy } from './sample';

export function Locked({ c, detail }: { c: Copy; detail: string }) {
  return (
    <div className="chart-lock" aria-disabled="true">
      <span>
        <GlyphIcon name="lockx" />
      </span>
      <div>
        <b>{c.chartTech}</b>
        <p>{detail}</p>
      </div>
      <small>{c.chartAdmin}</small>
    </div>
  );
}
function Tiles({ items }: { items: string[][] }) {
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
export function Venus({ c }: { c: Copy }) {
  return (
    <div className="chart-detail">
      <div className="ruler-lead">
        <b className="chart-symbol">{c.chartAbbrVenus}</b>
        <div>
          <h3>{c.chartRulerTitle}</h3>
          <p>{c.chartRulerText}</p>
        </div>
      </div>
      <Tiles
        items={[
          [c.chartSign, c.chartCapricorn],
          [c.chartHouse, c.chartLearning],
          [c.chartWith, c.chartSunKetu],
        ]}
      />
      <section>
        <h3>
          {c.chartMeaning} <AIBadge label={c.aiBadge} />
        </h3>
        <p>{c.chartVenusReading}</p>
      </section>
      <section>
        <h3>{c.chartBring}</h3>
        <Checks items={[c.chartBring1, c.chartBring2, c.chartBring3]} />
      </section>
      <section>
        <h3>{c.chartActive}</h3>
        <p>{c.chartActiveText}</p>
      </section>
      <Locked c={c} detail={c.chartVenusTech} />
    </div>
  );
}
export function CareerHouse({ c, ask }: { c: Copy; ask: () => void }) {
  const blocks = [
    {
      title: c.chartHouseStrengths,
      style: 'gain',
      entries: [
        [c.chartHelpWork, c.chartStrong, c.chartHelpWorkText],
        [c.chartSystems, c.steady, c.chartSystemsText],
        [c.chartAbroad, c.chartGrowing, c.chartAbroadText],
      ],
    },
    {
      title: c.chartWatch,
      style: 'watch',
      entries: [
        [c.chartMood, c.takeCare, c.chartMoodText],
        [c.chartRecognition, c.takeCare, c.chartRecognitionText],
        [c.chartRest, c.chartGentle, c.chartRestText],
      ],
    },
  ];
  return (
    <div className="chart-detail">
      <p className="house-intro">{c.chartHouseIntro}</p>
      <Tiles
        items={[
          [c.chartSign, c.chartAquarius, c.chartIdeas],
          [c.chartInHouse, c.chartMoon, c.chartShata],
          [c.chartRuler, c.chartSaturn, c.chartRulerHouse],
        ]}
      />
      <section>
        <h3>
          {c.chartReading} <AIBadge label={c.aiBadge} />
        </h3>
        <p>{c.chartHouseReading}</p>
      </section>
      {blocks.map(({ title, entries, style }) => (
        <section key={title} className={'house-block ' + style}>
          <small>{title}</small>
          {entries.map(([label, grade, text]) => (
            <div key={label}>
              <header>
                <b>{label}</b>
                <strong>{grade}</strong>
              </header>
              <p>{text}</p>
            </div>
          ))}
        </section>
      ))}
      <section>
        <h3>{c.chartWhen}</h3>
        <ol className="house-events">
          {(['T1', 'T2', 'T3', 'T4', 'T5', 'T6'] as const).map((id, i) => (
            <li key={id}>
              {i === 1 && <b className="now-divider">{c.chartTimeNow}</b>}
              <small>
                {c[`chart${id}Date`]}{' '}
                <span>
                  {[0, 3, 5].includes(i) ? c.chartPeriod : c.chartTransit}
                </span>
              </small>
              <b>{c[`chart${id}`]}</b>
              <p>{c[`chart${id}Text`]}</p>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3>{c.chartRightNow}</h3>
        {[
          [c.today, c.chartTodayText],
          [c.chartThisWeek, c.chartWeekText],
          [c.chartThisMonth, c.chartMonthText],
        ].map(([k, v]) => (
          <div key={k} className="right-now">
            <small>{k}</small>
            {v}
          </div>
        ))}
      </section>
      <section>
        <h3>{c.chartHelp}</h3>
        <Checks items={[c.chartHelp1, c.chartHelp2, c.chartHelp3]} />
      </section>
      <button className="career-ask" onClick={ask}>
        <b>{c.chartAskCareer}</b> <AIBadge label={c.aiBadge} />
        <span>“{c.chartQuestion}”</span>
        <GlyphIcon name="arrow" size={18} />
      </button>
      <Locked c={c} detail={c.chartHouseTech} />
    </div>
  );
}
