import { AIBadge, Button, GlyphIcon, Icon } from '@bhava360/ui';
import { SendIcon } from '../home/illustrations';
import type { Copy, DayData } from './data';
import { TimeRow, Windows } from './sections';

export function Day({
  c,
  data,
  purchase,
  soon,
}: {
  c: Copy;
  data: DayData;
  purchase: boolean;
  soon: (s: string) => void;
}) {
  return (
    <div className="plan-day-content">
      <section>
        <h3>
          {c.plannerForYou} {data.ai && <AIBadge label={c.aiBadge} />}
        </h3>
        <p>{data.reading ?? c.comingSoon}</p>
      </section>
      <section>
        <h3>{c.plannerGoodFor}</h3>
        {data.fits.length ? (
          <div className="plan-fits">
            {data.fits.map((a) => (
              <span key={a}>
                <Icon name="check" size={13} /> {c[a]}
              </span>
            ))}
          </div>
        ) : (
          <p>{c.comingSoon}</p>
        )}
      </section>
      <section>
        <h3>
          {purchase ? c.plannerPurchaseWindows : c.plannerActivityWindows}
        </h3>
        {data.windows.length ? (
          <Windows values={data.windows} />
        ) : (
          <p>{c.comingSoon}</p>
        )}
      </section>
      <section>
        <h3>{c.plannerAvoidTitle}</h3>
        {data.avoid.length ? (
          data.avoid.map((row) => (
            <TimeRow key={row.title + row.time} {...row} />
          ))
        ) : (
          <p>{c.comingSoon}</p>
        )}
      </section>
      <section>
        <h3>{data.panchangTitle}</h3>
        {data.facts.length ? (
          <div className="plan-facts">
            {data.facts.map(([k, v, s]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{v}</b>
                <strong>{s}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p>{c.comingSoon}</p>
        )}
      </section>
      <div className="plan-actions">
        <Button onClick={() => soon(c.plannerAddCalendar)}>
          <GlyphIcon name="nav-plan" size={16} /> {c.plannerAddCalendar}
        </Button>
        <Button variant="secondary" onClick={() => soon(c.plannerRemind)}>
          <Icon name="bell" size={16} /> {c.plannerRemind}
        </Button>
      </div>
      <button
        className="plan-day-ask"
        onClick={() => soon(c.plannerAskDay)}
      >
        <b>{c.plannerAskDay}</b>{' '}
        {data.question && <AIBadge label={c.aiBadge} />}
        <span>
          {data.question ? '“' + data.question + '”' : c.comingSoon}
        </span>
        <SendIcon />
      </button>
    </div>
  );
}
