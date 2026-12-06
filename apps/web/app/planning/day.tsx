import type { Locale } from '@bhava360/i18n';
import { usePlanningReminder } from './reminders';
import { askDayQuestion, askHref } from '../ask/prefill';
import { downloadCalendar } from '../ask/calendar';
import { AIBadge, Button, GlyphIcon, Icon } from '@bhava360/ui';
import { SendIcon } from '../home/illustrations';
import type { Copy, DayData } from './data';
import { TimeRow, Windows } from './sections';

export function Day({
  c,
  data,
  purchase,
  soon,
  locale = 'en',
}: {
  c: Copy;
  data: DayData;
  purchase: boolean;
  soon: (s: string) => void;
  locale?: Locale;
}) {
  const [reminder, toggle] = usePlanningReminder(data.profileId, 'planner:' + data.date);
  const question = data.date ? askDayQuestion(locale, data.date) : data.question ?? c.panAskLive;
  return (
    <div className="plan-day-content">
      <section>
        <h3>
          {c.plannerForYou} {data.ai && <AIBadge label={c.aiBadge} />}
        </h3>
        <p>{data.reading ?? c.panNoData}</p>
      </section>
      {!data.past && <>
        {(data.fits.length > 0 || !data.profileId) && (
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
              <p>{c.panNoData}</p>
            )}
          </section>
        )}
        <section>
          <h3>{data.generalWindows ? c.homeGoodTimes : purchase ? c.plannerPurchaseWindows : c.plannerActivityWindows}</h3>
          {data.windows.length ? <Windows values={data.windows} /> : <p>{c.panNoData}</p>}
        </section>
        <section>
          <h3>{c.plannerAvoidTitle}</h3>
          {data.avoid.length ? (
            data.avoid.map((row) => (
              <TimeRow key={row.title + row.time} {...row} />
            ))
          ) : (
            <p>{c.panNoData}</p>
          )}
        </section>
      </>}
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
          <p>{c.panNoData}</p>
        )}
      </section>
      {!data.past && <>
        <div className="plan-actions">
          <Button onClick={() => data.calendar ? downloadCalendar(data.calendar, data.title, data.date ?? data.title) : soon(c.plannerAddCalendar)}>
            <GlyphIcon name="nav-plan" size={16} /> {c.plannerAddCalendar}
          </Button>
          <Button variant="secondary" aria-pressed={reminder} onClick={data.profileId ? toggle : () => soon(c.plannerRemind)}>
            <Icon name="bell" size={16} /> {c.plannerRemind}
          </Button>
        </div>
        <button
          className="plan-day-ask"
          onClick={() => data.profileId
            ? window.location.assign(askHref(locale, question))
            : soon(c.plannerAskDay)}
        >
          <b>{c.plannerAskDay}</b>{' '}
          <span>
            {question}
          </span>
          <SendIcon />
        </button>
      </>}
    </div>
  );
}
