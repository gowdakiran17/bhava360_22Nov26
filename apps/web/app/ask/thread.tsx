import { Fragment, useState, type ReactNode } from 'react';
import { Chip, Skeleton } from '@bhava360/ui';
import { GlyphIcon } from '@bhava360/ui';
import { AnswerActionIcon, AskOrb } from './art';
import type { AskCopy } from './sample';

type WindowIcon = 'sunrise' | 'sun' | 'sunset';
export type AskTurn = { id?: string; message: string; time: string; answer: {
  title: string;
  intro: string;
  ai?: string;
  aiText?: string;
  boundary?: boolean;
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
  segments?: { left: number; width: number; quiet?: boolean }[];
  timingEmpty?: string;
  dates?: { label: string; question: string }[];
  loadDates?: () => void;
  datesPending?: boolean;
  datesFailed?: boolean;
  actions?: {
    calendarLabel?: string; calendar?: () => void; regenerate: () => void;
    vote?: (category: 'ask-useful' | 'ask-not-useful') => Promise<void>;
    save: () => boolean;
  };
} };
export type PendingTurn = {
  message: string;
  time: string;
  thinking: string;
  title: string;
  partial?: ReactNode;
};

function UserMessage({ message, time }: { message: string; time: string }) {
  return (
    <div className="ask-user-message">
      <p>{message}</p>
      <time>{time}</time>
    </div>
  );
}

function Sender({ copy, time, thinking, loading }: { copy: AskCopy; time?: string; thinking?: string; loading?: boolean }) {
  return (
    <div className="ask-sender">
      <AskOrb thinking={Boolean(thinking || loading)} />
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
  if (!answer.sunrise || !answer.sunset) return null;
  return (
    <>
      <h3 className="ask-eyebrow"><GlyphIcon name="sun" size={14} />{answer.windowTitle ?? copy.askGoodTimes}</h3>
      <div className="ask-daybar" aria-hidden="true" data-live={answer.segments !== undefined}>
        {answer.segments ? answer.segments.map(({ left, width, quiet }, index) =>
          <i key={index} className={quiet ? 'ask-quiet-segment' : undefined} style={{ left: left + '%', width: width + '%' }} />
        ) : <><i /><i /><i /><i /></>}
      </div>
      <div className="ask-daylight"><span>{answer.sunrise}</span><span>{answer.sunset}</span></div>
      <ul className="ask-windows">
        {answer.windows.map(({ icon, time, label }) => (
          <li key={icon}>
            <span className="ask-window-icon"><GlyphIcon name={icon} size={18} /></span>
            <strong>{time}</strong><span className="ask-window-label">{label}</span>
          </li>
        ))}
        {answer.avoidTime && <li className="ask-avoid">
          <span className="ask-window-icon"><GlyphIcon name="pause" size={18} /></span>
          <span>{answer.avoidLabel} <strong>{answer.avoidTime}</strong></span>
        </li>}
      </ul>
      {answer.timingEmpty && <p>{answer.timingEmpty}</p>}
    </>
  );
}

function AnswerActions({ copy, answer, gallery }: { copy: AskCopy; answer: AskTurn['answer']; gallery?: boolean }) {
  const [status, setStatus] = useState('');
  const [voted, setVoted] = useState<string>();
  const [voting, setVoting] = useState(false);
  const actions = answer.actions;
  const preview = answer.segments === undefined && !actions;
  async function copyAnswer() {
    try {
      await navigator.clipboard.writeText([
        answer.title, answer.intro, answer.aiText, ...answer.windows.map(w => w.time + ' · ' + w.label),
        answer.avoidTime && answer.avoidLabel + ' ' + answer.avoidTime,
        ...(answer.dates ?? []).map(date => date.label), answer.basis,
      ].filter(Boolean).join('\n'));
      setStatus(copy.askCopied);
    } catch {
      setStatus(copy.askLiveError);
    }
  }
  async function vote(category: 'ask-useful' | 'ask-not-useful') {
    if (!actions?.vote || voted || voting) return;
    setVoting(true);
    try {
      await actions.vote(category);
      setVoted(category);
      setStatus(copy.askFeedbackThanks);
    } catch {
      setStatus(copy.askLiveError);
    } finally {
      setVoting(false);
    }
  }
  return (
    <>
      <div className="ask-answer-actions">
        <button type="button" aria-label={copy.askCopy} onClick={() => void copyAnswer()}><GlyphIcon name="copy" size={19} /></button>
        {(preview || actions?.vote) && <>
          <button type="button" aria-label={copy.askUseful} aria-pressed={voted === 'ask-useful'} disabled={voting || Boolean(voted)}
            onClick={() => void vote('ask-useful')}>{gallery ? <AnswerActionIcon name="useful" /> : copy.askFrameUseful}</button>
          <button type="button" aria-label={copy.askNotUseful} aria-pressed={voted === 'ask-not-useful'} disabled={voting || Boolean(voted)}
            onClick={() => void vote('ask-not-useful')}>{gallery ? <AnswerActionIcon name="not-useful" /> : copy.askFrameNotUseful}</button>
        </>}
        {(preview || actions) && <button type="button" aria-label={copy.askRegenerate} onClick={actions?.regenerate}><GlyphIcon name="regen" size={19} /></button>}
        {actions && <button type="button" aria-label={copy.askSaveAnswer}
          onClick={() => setStatus(actions.save() ? copy.askSaved : copy.askLiveError)}><GlyphIcon name="bookmark" size={19} /></button>}
        {(preview || actions?.calendar) && <button type="button" className="ask-calendar" onClick={actions?.calendar}>
          <AnswerActionIcon name="calendar" />{actions?.calendarLabel ?? copy.askAddCalendar}
        </button>}
      </div>
      {status && <p className="ask-action-status" role="status">{status}</p>}
    </>
  );
}

export function AskThread({ copy, turns, pending, initialWhy, date, followUps, send, gallery }: {
  copy: AskCopy;
  gallery?: boolean;
  turns: readonly AskTurn[];
  pending?: PendingTurn;
  initialWhy?: boolean;
  date: string;
  followUps: readonly { label: string; question?: string; action?: () => void }[];
  send: (question: string) => void;
}) {
  return (
    <div className="ask-thread">
      {gallery && <p className="ask-date">{date}</p>}
      {turns.map(({ id, message, time, answer }, index) => (
        <Fragment key={id ?? index}>
          <UserMessage message={message} time={time} />
          {gallery && <Sender copy={copy} time={time} />}
          <article className="ask-answer">
            <h2>{answer.title}</h2>
            {answer.intro && <p>{answer.intro}{gallery && answer.ai && <> <span className="ask-sparkle">{answer.ai}</span></>}</p>}
            {answer.aiText && <p><span className="ask-sparkle">{answer.ai}</span> {answer.aiText}</p>}
            {answer.boundary && <p>{copy.askFrameTimingHelp}</p>}
            <GoodTimes copy={copy} answer={answer} />
            {answer.alternativeTitle && <section aria-live="polite">
              <h3 className="ask-eyebrow">{answer.alternativeTitle}</h3>
              {answer.alternative && <p>{answer.alternative}</p>}
              {answer.datesPending && <Skeleton label={copy.askFollowOtherDates} />}
              {answer.datesFailed && <p role="alert">{copy.askLiveError}</p>}
              {answer.loadDates && <button type="button" className="ask-date-option" onClick={answer.loadDates}>
                {answer.datesFailed ? copy.homeLiveRetry : copy.askShowOtherDates}
              </button>}
              {Boolean(answer.dates?.length) && <ul className="ask-other-dates">
                {answer.dates?.map(row => <li key={row.label}><button type="button" className="ask-date-option"
                  onClick={() => send(row.question)}>{row.label}</button></li>)}
              </ul>}
            </section>}
            {gallery && answer.price && <aside className="ask-price"><GlyphIcon name="info" size={15} /><p>{answer.price}</p></aside>}
            {Boolean(answer.reasons.length) && <details className="ask-why" key={pending ? 'stream' : 'chat'} open={initialWhy && !pending || undefined}>
              <summary>
                <span><GlyphIcon name="info" size={17} /></span>
                <strong>{copy.askWhy}</strong>
                <span><GlyphIcon name="chev" size={17} /></span>
              </summary>
              <ol>
                {answer.reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ol>
            </details>}
            {!answer.boundary && <AnswerActions copy={copy} answer={answer} gallery={gallery} />}
          </article>
          {answer.basis && <p className="ask-basis">{answer.basis}</p>}
        </Fragment>
      ))}
      {pending ? (
        <>
          <UserMessage message={pending.message} time={pending.time} />
          <Sender copy={copy} thinking={pending.partial ? pending.thinking : undefined} loading />
          <article className="ask-answer ask-partial" aria-busy={pending.partial ? undefined : true}>
            {pending.partial && <h2>{pending.title}</h2>}
            {pending.partial ? <><p>{pending.partial}<span className="ask-cursor" aria-hidden="true" /></p>
            <div className="ask-static-lines" aria-hidden="true"><i /><i /></div></> : <Skeleton label={copy.askThinking} />}
          </article>
        </>
      ) : turns.at(-1)?.answer.boundary ? <>
        <div className="ask-follow-ups">
          {[copy.askFrameAppointment, copy.askFrameCalmTimes].map(label => <Chip key={label} onClick={() => send(label)}>{label}</Chip>)}
        </div>
        <p className="ask-basis">{copy.askFrameTeleManas}</p>
      </> : (
        <div className="ask-follow-ups">
          {followUps.map(({ label, question, action }) => (
            <button type="button" key={label} onClick={action ?? (question ? () => send(question) : undefined)}>
              <GlyphIcon name="arrow" size={16} />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
