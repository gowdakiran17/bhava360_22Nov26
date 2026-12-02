'use client';

import { useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Sheet } from '@bhava360/ui';
import { AskOrb, QuestionArt, TodayArt } from './art';
import { approvedReply, sampleThread, type AskCopy, type AskSample, type AskView } from './sample';
import { AskThread, Sparkle } from './thread';

function EmptyAsk({ copy, sample, showChat, comingSoon }: {
  copy: AskCopy;
  sample: AskSample;
  showChat: () => void;
  comingSoon: () => void;
}) {
  return (
    <section className="ask-empty">
      <div className="ask-hero">
        <AskOrb mandala />
        <h2>{copy.askGreeting}<em>{copy.askGreetingQuestion}</em></h2>
        <p>{copy.askIntro}</p>
      </div>
      <button type="button" className="ask-today" onClick={comingSoon}>
        <TodayArt />
        <span><span className="ask-eyebrow">{copy.askTodayDate}</span><strong>{copy.askTodayLead}</strong></span>
        <span className="ask-round-chevron"><GlyphIcon name="chev" size={17} /></span>
      </button>
      <div className="ask-suggestions">
        <div className="ask-topics" role="group" aria-label={copy.askTopics}>
          {sample.topics.map((topic, index) => (
            <button type="button" key={topic} aria-pressed={index === 0}
              onClick={index === 0 ? undefined : comingSoon}>
              {index === 0 && <GlyphIcon name="spark" size={15} />}{topic}
            </button>
          ))}
        </div>
        <div className="ask-questions">
          {sample.questions.map((question, index) => (
            <button type="button" key={question} onClick={index === 0 ? showChat : comingSoon}>
              <QuestionArt index={index} />{question}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Ask({ locale, initialView = 'empty', initialWhy = false }: {
  locale: Locale;
  initialView?: AskView;
  initialWhy?: boolean;
}) {
  const copy = catalogue(locale);
  const sample = sampleThread(locale);
  const [view, setView] = useState(initialView);
  const [question, setQuestion] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stream = view === 'stream';
  const comingSoon = () => setSheetOpen(true);
  const home = locale === 'en' ? '/' : '/?lang=' + locale;

  useLayoutEffect(() => {
    const thread = scroll.current;
    if (!thread) return;
    const position = () => { thread.scrollTop = stream ? thread.scrollHeight : 0; };
    position();
    // The localized font can change the thread height after the first layout.
    let active = true;
    if (stream) void document.fonts.ready.then(() => { if (active) position(); });
    return () => { active = false; };
  }, [view, stream]);

  function show(next: AskView) {
    setQuestion('');
    setView(next);
    scroll.current?.focus({ preventScroll: true });
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = approvedReply(view, question, copy);
    if (next) {
      input.current?.blur();
      show(next);
    } else {
      comingSoon();
    }
  }

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const navigation = (window as Window & { navigation?: { canGoBack: boolean } }).navigation;
    const hasPreviousPage = navigation?.canGoBack ?? (document.referrer !== '' && window.history.length > 1);
    if (hasPreviousPage) {
      event.preventDefault();
      window.history.back();
    }
  }

  return (
    <main className="phone-shell ask-page" data-view={view}>
      <header className="ask-header">
        <a className="ask-icon-button" href={home} aria-label={copy.askBack} onClick={goBack}>
          <GlyphIcon name="back" size={23} />
        </a>
        <AskOrb thinking={stream} />
        <div className="ask-brand">
          <h1>{copy.askBrand} <Sparkle /></h1>
          <p>{stream ? copy.askThinking : copy.askKnowsChart}</p>
        </div>
        <button type="button" className="ask-icon-button" aria-label={copy.askNewChat} onClick={comingSoon}>
          <GlyphIcon name="new" size={23} />
        </button>
        <button type="button" className="ask-icon-button ask-menu" aria-label={copy.askMenu} onClick={comingSoon}>
          <GlyphIcon name="more" size={23} />
        </button>
      </header>

      <div className="ask-scroll" ref={scroll} tabIndex={0} role="region" aria-label={copy.askThread}>
        {view === 'empty' ? (
          <EmptyAsk copy={copy} sample={sample} showChat={() => show('chat')} comingSoon={comingSoon} />
        ) : (
          <AskThread copy={copy} sample={sample} stream={stream} initialWhy={initialWhy}
            comingSoon={comingSoon} showStream={() => show('stream')} />
        )}
      </div>

      <div className="ask-dock">
        {stream && (
          <button type="button" className="ask-stop" onClick={comingSoon}>
            <span className="ask-stop-square" aria-hidden="true" />{copy.askStop}
          </button>
        )}
        <form className="ask-composer" onSubmit={send}>
          <input ref={input} type="text" aria-label={copy.askPlaceholder} placeholder={copy.askPlaceholder}
            value={question} onChange={(event) => setQuestion(event.target.value)} />
          <div className="ask-composer-actions">
            <button type="button" className="ask-context" onClick={comingSoon}>
              <GlyphIcon name="chart" size={16} /><span>{copy.askUsing} <strong>{copy.askChart}</strong></span>
            </button>
            <button type="button" className="ask-icon-button" aria-label={copy.askSpeak} onClick={comingSoon}>
              <GlyphIcon name="mic" size={22} />
            </button>
            {stream ? (
              <button type="button" className="ask-send" aria-label={copy.askStop} onClick={comingSoon}>
                <span className="ask-stop-square" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" className="ask-send" aria-label={copy.homeAskSend}>
                <GlyphIcon name="up" size={23} />
              </button>
            )}
          </div>
        </form>
        <footer className="ask-footer"><Sparkle /> {sample.footer[view]}</footer>
      </div>

      <Sheet open={sheetOpen} title={copy.comingSoon} closeLabel={copy.closeSheet} onClose={() => setSheetOpen(false)}>
        {null}
      </Sheet>
    </main>
  );
}
