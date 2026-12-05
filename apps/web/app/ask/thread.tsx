import { Fragment } from 'react';
import { GlyphIcon } from '@bhava360/ui';
import { AnswerActionIcon, AskOrb } from './art';
import type { AskCopy } from './sample';

type WindowIcon = 'sunrise' | 'sun' | 'sunset';
export type AskTurn = { message: string; time: string; answer: {
  title: string;
  intro: string;
  ai?: string;
  sunrise: string;
  sunset: string;
  windows: readonly { icon: WindowIcon; time: string; label: string }[];
  avoidLabel: string;
  avoidTime: string;
  alternativeTitle: string;
  alternative: string;
  price: string;
  reasons: readonly string[];
  basis: string;
  windowTitle?: string;
} };
export type PendingTurn = {
  message: string;
  time: string;
  thinking: string;
  title: string;
  partial?: { lead: string; time: string; body: string; tail: string };
};

export function Sparkle() {
  return <span className="ask-sparkle" aria-hidden="true">✦</span>;
}

function UserMessage({ message, time }: { message: string; time: string }) {
  return (
    <div className="ask-user-message">
      <p>{message}</p>
      <time>{time}</time>
    </div>
  );
}

function Sender({ copy, time, thinking }: { copy: AskCopy; time?: string; thinking?: string }) {
  return (
    <div className="ask-sender">
      <AskOrb thinking={Boolean(thinking)} />
      <strong>{copy.askBrand}</strong>
      {thinking ? (
        <>
          <span>{thinking}</span>
          <span className="ask-dots" aria-hidden="true"><i /><i /><i /></span>
        </>
      ) : <time>{time}</time>}
    </div>
  );
}

function GoodTimes({ copy, answer }: { copy: AskCopy; answer: AskTurn['answer'] }) {
  return (
    <>
      <h3 className="ask-eyebrow"><GlyphIcon name="sun" size={14} />{answer.windowTitle ?? copy.askGoodTimes}</h3>
      <div className="ask-daybar" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="ask-daylight"><span>{answer.sunrise}</span><span>{answer.sunset}</span></div>
      <ul className="ask-windows">
        {answer.windows.map(({ icon, time, label }) => (
          <li key={icon}>
            <span className="ask-window-icon"><GlyphIcon name={icon} size={18} /></span>
            <strong>{time}</strong><span className="ask-window-label">{label}</span>
          </li>
        ))}
        <li className="ask-avoid">
          <span className="ask-window-icon"><GlyphIcon name="pause" size={18} /></span>
          <span>{answer.avoidLabel} <strong>{answer.avoidTime}</strong></span>
        </li>
      </ul>
    </>
  );
}

function AnswerActions({ copy, comingSoon }: { copy: AskCopy; comingSoon: () => void }) {
  return (
    <div className="ask-answer-actions">
      <button type="button" aria-label={copy.askCopy} onClick={comingSoon}><GlyphIcon name="copy" size={19} /></button>
      <button type="button" aria-label={copy.askUseful} onClick={comingSoon}><AnswerActionIcon name="useful" /></button>
      <button type="button" aria-label={copy.askNotUseful} onClick={comingSoon}><AnswerActionIcon name="not-useful" /></button>
      <button type="button" aria-label={copy.askRegenerate} onClick={comingSoon}><GlyphIcon name="regen" size={19} /></button>
      <button type="button" className="ask-calendar" onClick={comingSoon}>
        <AnswerActionIcon name="calendar" />{copy.askAddCalendar}
      </button>
    </div>
  );
}

export function AskThread({ copy, turns, pending, initialWhy, date, followUps, comingSoon, send }: {
  copy: AskCopy;
  turns: readonly AskTurn[];
  pending?: PendingTurn;
  initialWhy?: boolean;
  date: string;
  followUps: readonly { label: string; question?: string }[];
  comingSoon: () => void;
  send: (question: string) => void;
}) {
  return (
    <div className="ask-thread">
      <p className="ask-date">{date}</p>
      {turns.map(({ message, time, answer }, index) => (
        <Fragment key={index}>
          <UserMessage message={message} time={time} />
          <Sender copy={copy} time={time} />
          <article className="ask-answer">
            <h2>{answer.title}</h2>
            <p>{answer.intro}{answer.ai && <> <span className="ask-sparkle">{answer.ai}</span></>}</p>
            <GoodTimes copy={copy} answer={answer} />
            <h3 className="ask-eyebrow"><GlyphIcon name="spark" size={14} />{answer.alternativeTitle}</h3>
            <p>{answer.alternative}</p>
            <aside className="ask-price"><GlyphIcon name="info" size={15} /><p>{answer.price}</p></aside>
            <details className="ask-why" key={pending ? 'stream' : 'chat'} open={initialWhy && !pending || undefined}>
              <summary>
                <span><GlyphIcon name="spark" size={17} /></span>
                <strong>{copy.askWhy}</strong>
                <span><GlyphIcon name="chev" size={17} /></span>
              </summary>
              <ol>
                {answer.reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ol>
            </details>
            <AnswerActions copy={copy} comingSoon={comingSoon} />
          </article>
          <p className="ask-basis"><GlyphIcon name="spark" size={13} />{answer.basis}</p>
        </Fragment>
      ))}
      {pending ? (
        <>
          <UserMessage message={pending.message} time={pending.time} />
          <Sender copy={copy} thinking={pending.thinking} />
          <article className="ask-answer ask-partial" aria-busy={pending.partial ? undefined : true}>
            <h2>{pending.title}</h2>
            <p>{pending.partial && <>{pending.partial.lead} <strong>{pending.partial.time}</strong> {pending.partial.body} <span className="ask-highlight">{pending.partial.tail}</span></>}<span className="ask-cursor" aria-hidden="true" /></p>
            <div className="ask-static-lines" aria-hidden="true"><i /><i /></div>
          </article>
        </>
      ) : (
        <div className="ask-follow-ups">
          {followUps.map(({ label, question }) => (
            <button type="button" key={label} onClick={question ? () => send(question) : comingSoon}>
              <GlyphIcon name="arrow" size={16} />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
