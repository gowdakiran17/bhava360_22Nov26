import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, GlyphIcon } from '@bhava360/ui';
import { AskOrb } from './art';

export function askLanding(locale: Locale, name: string, limit: number, left?: number, suggestions?: string[]) {
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale);
  return {
    usage: left === undefined ? c.askDailyQuota : c.askFrameUsage
      .replace('{limit}', number.format(limit)).replace('{left}', number.format(left)).replace('{name}', () => name),
    questions: suggestions ?? [c.askFrameJob, c.askFrameRaise, c.askFrameCalm],
  };
}

export function AskLanding({ locale, usage, questions, onAsk, onHistory }: {
  locale: Locale;
  usage: string;
  questions: readonly string[];
  onAsk: (question: string) => void;
  onHistory?: () => void;
}) {
  const c = catalogue(locale);
  return <section className="ask-empty">
    <div className="ask-hero">
      <AskOrb mandala />
      <h2>{c.askFrameHeadline}</h2>
      <p>{usage}</p>
    </div>
    <div className="ask-frame-sections">
      {questions.length > 0 && <>
      <h3>{c.askFrameTry}</h3>
      <div className="frame-rows">
        {questions.map(question => <button key={question} type="button" onClick={() => onAsk(question)}>
          <span>{question}</span><GlyphIcon name="chev" size={16} />
        </button>)}
      </div>
      </>}
      <Button variant="ghost" onClick={onHistory}>{c.askFrameHistoryLink}</Button>
      <small>{c.askFrameDisclaimer}</small>
    </div>
  </section>;
}
