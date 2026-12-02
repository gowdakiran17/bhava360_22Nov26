import type { Locale } from '@bhava360/i18n';
import { Card, Button, Icon, GlyphIcon, Toggle, AIBadge } from '@bhava360/ui';
import { SendIcon } from '../home/illustrations';
import {
  bestDates,
  careDates,
  todayTimes,
  datePart,
  type Copy,
} from './sample';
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
  locale,
  soon,
  day,
}: { locale: Locale; day: (n: number) => void } & Actions) {
  return (
    <div className="plan-stack">
      {bestDates.map((x) => (
        <Card key={x.day}>
          <header className="plan-pick">
            <div className="plan-stamp">
              <small>{datePart(locale, x.day, { weekday: 'short' })}</small>
              <b>{x.day}</b>
              {datePart(locale, x.day, { month: 'short' })}
            </div>
            <div>
              <b>{c[x.title]}</b>
              <p>{c[x.text]}</p>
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
export function Care({ c }: { c: Copy }) {
  return (
    <div className="plan-stack">
      {careDates.map(([date, title, body]) => (
        <article key={date} className="plan-care">
          <header>
            <b>{c[date]}</b>
            <strong>{c[title]}</strong>
          </header>
          <p>{c[body]}</p>
        </article>
      ))}
    </div>
  );
}
export function TimeRow({
  title,
  time,
  note,
  kind,
}: {
  title: string;
  time: string;
  note: string;
  kind: string;
}) {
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
export function GoodTimes({ c }: { c: Copy }) {
  return (
    <Card>
      <p className="plan-light">
        <Icon name="Take care" size={14} />{' '}
        <span>
          <b>{c.plannerLightDay}</b> {c.plannerLightNote}
        </span>
      </p>
      {todayTimes.map(([label, time, body, kind]) => (
        <TimeRow
          key={label}
          title={c[label]}
          time={time}
          note={c[body]}
          kind={kind}
        />
      ))}
      <div className="plan-horizon">
        <span>
          {c.homeSunrise} <b>6:27 AM</b>
        </span>
        <span>
          {c.homeSunset} <b>5:52 PM</b>
        </span>
      </div>
    </Card>
  );
}
export function Reminders({ c, soon }: Actions) {
  return (
    <Card>
      {[
        [c.plannerAddMine, c.plannerAddMineText],
        [c.plannerEvening, c.plannerEveningText],
        [c.plannerDigest, c.plannerDigestText],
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
              checked={i === 1}
              onChange={() => soon(title)}
            />
          )}
        </div>
      ))}
    </Card>
  );
}
export function Ask({ c, soon }: Actions) {
  return (
    <Card>
      <h3>
        {c.plannerAsk} <AIBadge label={c.aiBadge} />
      </h3>
      <p>{c.plannerAskText}</p>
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
      {[c.plannerQ1, c.plannerQ2, c.plannerQ3].map((q) => (
        <button className="plan-suggestion" onClick={() => soon(q)} key={q}>
          {q}
          <GlyphIcon name="chev" size={14} />
        </button>
      ))}
    </Card>
  );
}
