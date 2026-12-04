import {
  Card,
  Button,
  Icon,
  GlyphIcon,
  Toggle,
  AIBadge,
} from '@bhava360/ui';
import { SendIcon } from '../home/illustrations';
import type { Copy, Pick, PlannerData, Time } from './data';
type Actions = { c: Copy; soon: (s: string) => void };
export function Windows({ values }: { values: readonly string[] }) {
  return (
    <div className="plan-windows">
      {values.map((v) => (
        <span key={v}>
          <Icon name="clock" size={13} />
          {v}
        </span>
      ))}
    </div>
  );
}
export function BestDates({
  c,
  picks,
  datePart,
  soon,
  day,
}: {
  picks: readonly Pick[];
  datePart: PlannerData['datePart'];
  day: (n: number) => void;
} & Actions) {
  return (
    <div className="plan-stack">
      {picks.map((x) => (
        <Card key={x.day}>
          <header className="plan-pick">
            <div className="plan-stamp">
              <small>{datePart(x.day, { weekday: 'short' })}</small>
              <b>{x.day}</b>
              {datePart(x.day, { month: 'short' })}
            </div>
            <div>
              <b>{x.title}</b>
              <p>{x.text}</p>
            </div>
          </header>
          <Windows values={x.windows} />
          <div className="plan-actions">
            <Button onClick={() => soon(c.plannerAddCalendar)}>
              <GlyphIcon name="nav-plan" size={15} /> {c.plannerAddCalendar}
            </Button>
            <Button variant="secondary" onClick={() => day(x.day)}>
              {c.plannerSeeDay} <GlyphIcon name="chev" size={14} />
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
export function Care({ rows }: { rows: PlannerData['care'] }) {
  return (
    <div className="plan-stack">
      {rows.map(({ date, title, text }) => (
        <article key={date} className="plan-care">
          <header>
            <b>{date}</b>
            <strong>{title}</strong>
          </header>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}
export function TimeRow({ title, time, note, kind }: Time) {
  return (
    <div className="plan-time" data-kind={kind}>
      <div>
        <small>{title}</small>
        <b>{time}</b>
      </div>
      <p>{note}</p>
    </div>
  );
}
export function GoodTimes({ c, data }: { c: Copy; data: PlannerData }) {
  return (
    <Card>
      <p className="plan-light">
        <Icon name="Take care" size={14} />{' '}
        <span>
          <b>{data.lightTitle}</b> {data.lightNote}
        </span>
      </p>
      {data.times.map((row) => (
        <TimeRow key={row.title + row.time} {...row} />
      ))}
      <div className="plan-horizon">
        <span>
          {c.homeSunrise} <b>{data.rise}</b>
        </span>
        <span>
          {c.homeSunset} <b>{data.set}</b>
        </span>
      </div>
    </Card>
  );
}
export function Reminders({
  c,
  soon,
  reminder,
  sample,
}: Actions & { reminder: string; sample: boolean }) {
  return (
    <Card>
      {[
        [c.plannerAddMine, reminder],
        [c.plannerEvening, sample ? c.plannerEveningText : c.comingSoon],
        [c.plannerDigest, sample ? c.plannerDigestText : c.comingSoon],
      ].map(([title, text], i) => (
        <div key={title} className="plan-reminder">
          <span>
            {i === 0 ? (
              <GlyphIcon name="nav-plan" size={16} />
            ) : (
              <Icon name="bell" size={16} />
            )}
          </span>
          <div>
            <b>{title}</b>
            <p>{text}</p>
          </div>
          {i === 0 ? (
            <Button variant="secondary" onClick={() => soon(title)}>
              {c.plannerAdd}
            </Button>
          ) : (
            <Toggle
              label={title}
              checked={sample && i === 1}
              onChange={() => soon(title)}
            />
          )}
        </div>
      ))}
    </Card>
  );
}
export function Ask({ c, soon, sample }: Actions & { sample: boolean }) {
  return (
    <Card>
      <h3>
        {c.plannerAsk} {sample && <AIBadge label={c.aiBadge} />}
      </h3>
      <p>{sample ? c.plannerAskText : c.comingSoon}</p>
      <form
        className="plan-question"
        onSubmit={(e) => {
          e.preventDefault();
          soon(c.plannerAsk);
        }}
      >
        <input aria-label={c.plannerPlan} placeholder={c.plannerPlan} />
        <button aria-label={c.homeAskSend}>
          <SendIcon />
        </button>
      </form>
      {[
        sample ? c.plannerQ1 : c.plannerAskVehicle,
        c.plannerQ2,
        c.plannerQ3,
      ].map((q) => (
        <button className="plan-suggestion" onClick={() => soon(q)} key={q}>
          {q}
          <GlyphIcon name="chev" size={14} />
        </button>
      ))}
    </Card>
  );
}
