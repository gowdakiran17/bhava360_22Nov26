import { GlyphIcon } from '@bhava360/ui';
import { AnswerActionIcon, AskOrb } from './art';
import type { AskCopy, AskSample } from './sample';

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

function Sender({ copy, thinking = false }: { copy: AskCopy; thinking?: boolean }) {
  return (
    <div className="ask-sender">
      <AskOrb thinking={thinking} />
      <strong>{copy.askBrand}</strong>
      {thinking ? (
        <>
          <span>{copy.askThinkingThrough}</span>
          <span className="ask-dots" aria-hidden="true"><i /><i /><i /></span>
        </>
      ) : <time>{copy.askChatTime}</time>}
    </div>
  );
}

function GoodTimes({ copy, sample }: { copy: AskCopy; sample: AskSample }) {
  return (
    <>
      <h3 className="ask-eyebrow"><GlyphIcon name="sun" size={14} />{copy.askGoodTimes}</h3>
      <div className="ask-daybar" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="ask-daylight"><span>{copy.askSunrise}</span><span>{copy.askSunset}</span></div>
      <ul className="ask-windows">
        {sample.windows.map(({ icon, time, label }) => (
          <li key={icon}>
            <span className="ask-window-icon"><GlyphIcon name={icon} size={18} /></span>
            <strong>{time}</strong><span className="ask-window-label">{label}</span>
          </li>
        ))}
        <li className="ask-avoid">
          <span className="ask-window-icon"><GlyphIcon name="pause" size={18} /></span>
          <span>{copy.askAvoid} <strong>{copy.askAvoidTime}</strong></span>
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

export function AskThread({ copy, sample, stream, initialWhy, comingSoon, showStream }: {
  copy: AskCopy;
  sample: AskSample;
  stream: boolean;
  initialWhy: boolean;
  comingSoon: () => void;
  showStream: () => void;
}) {
  return (
    <div className="ask-thread">
      <p className="ask-date">{copy.today} · {copy.askChatTime}</p>
      <UserMessage message={copy.askCarMessage} time={copy.askChatTime} />
      <Sender copy={copy} />
      <article className="ask-answer">
        <h2>{copy.askAnswerTitle}</h2>
        <p>{copy.askAnswerIntro}</p>
        <GoodTimes copy={copy} sample={sample} />
        <h3 className="ask-eyebrow"><GlyphIcon name="spark" size={14} />{copy.askAlternativeTitle}</h3>
        <p>{copy.askAlternative}</p>
        <aside className="ask-price"><GlyphIcon name="info" size={15} /><p>{copy.askPrice}</p></aside>
        <details className="ask-why" key={stream ? 'stream' : 'chat'} open={initialWhy && !stream}>
          <summary>
            <span><GlyphIcon name="spark" size={17} /></span>
            <strong>{copy.askWhy}</strong>
            <span><GlyphIcon name="chev" size={17} /></span>
          </summary>
          <ol>
            {sample.reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ol>
        </details>
        <AnswerActions copy={copy} comingSoon={comingSoon} />
      </article>
      <p className="ask-basis"><GlyphIcon name="spark" size={13} />{copy.askBasis}</p>
      {stream ? (
        <>
          <UserMessage message={copy.askDeliveryMessage} time={copy.askStreamTime} />
          <Sender copy={copy} thinking />
          <article className="ask-answer ask-partial">
            <h2>{copy.askStreamTitle}</h2>
            <p>{copy.askStreamLead} <strong>{copy.askMorningTime}</strong> {copy.askStreamBody} <span className="ask-highlight">{copy.askStreamTail}</span><span className="ask-cursor" aria-hidden="true" /></p>
            <div className="ask-static-lines" aria-hidden="true"><i /><i /></div>
          </article>
        </>
      ) : (
        <div className="ask-follow-ups">
          {sample.followUps.map((question, index) => (
            <button type="button" key={question} onClick={index === 2 ? showStream : comingSoon}>
              <GlyphIcon name="arrow" size={16} />{question}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
