import { AIBadge, Button, GlyphIcon, Icon } from '@bhava360/ui';
import { SendIcon } from '../home/illustrations';
import { activities, bestDates, dayAvoid, type Copy } from './sample';
import { TimeRow, Windows } from './sections';
export function Day({ c, soon }: { c: Copy; soon: (s: string) => void }) {
  return (
    <div className="plan-day-content">
      <section>
        <h3>
          {c.plannerForYou} <AIBadge label={c.aiBadge} />
        </h3>
        <p>{c.plannerReading}</p>
      </section>
      <section>
        <h3>{c.plannerGoodFor}</h3>
        <div className="plan-fits">
          {activities.slice(0, 5).map((a) => (
            <span key={a}>
              <Icon name="check" size={13} /> {c[a]}
            </span>
          ))}
        </div>
      </section>
      <section>
        <h3>{c.plannerPurchaseWindows}</h3>
        <Windows values={bestDates[0].windows} />
      </section>
      <section>
        <h3>{c.plannerAvoidTitle}</h3>
        {dayAvoid.map(([k, t]) => (
          <TimeRow
            key={k}
            title={c[k]}
            time={t}
            note={c.plannerNotIdeal}
            kind="care"
          />
        ))}
      </section>
      <section>
        <h3>{c.plannerPanchang}</h3>
        <div className="plan-facts">
          {[
            [c.homeTithi, c.plannerTithi, c.plannerTithiEnds],
            [c.homeNakshatra, c.plannerStar, c.plannerStarEnds],
            [c.homeYoga, c.plannerYoga, c.plannerYogaEnds],
            [c.chartSun, c.plannerRises, c.plannerSets],
          ].map(([k, v, s]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{v}</b>
              <strong>{s}</strong>
            </div>
          ))}
        </div>
      </section>
      <div className="plan-actions">
        <Button onClick={() => soon(c.plannerAddCalendar)}>
          <GlyphIcon name="nav-plan" size={16} /> {c.plannerAddCalendar}
        </Button>
        <Button variant="secondary" onClick={() => soon(c.plannerRemind)}>
          <Icon name="bell" size={16} /> {c.plannerRemind}
        </Button>
      </div>
      <button className="plan-day-ask" onClick={() => soon(c.plannerAskDay)}>
        <b>{c.plannerAskDay}</b> <AIBadge label={c.aiBadge} />
        <span>“{c.plannerQ1}”</span>
        <SendIcon />
      </button>
    </div>
  );
}
