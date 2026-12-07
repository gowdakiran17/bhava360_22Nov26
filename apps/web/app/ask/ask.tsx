'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { takeAskPrefill } from './prefill';
import { AskOrb, QuestionArt, TodayArt } from './art';
import type { AskCopy, AskView } from './sample';
import { AskLanding } from './frame';
import { SpecNav } from '../spec-nav';
import { AskThread, type AskTurn, type PendingTurn } from './thread';

type EmptyContent = {
  greeting: string;
  date: string;
  lead: string;
  ai?: string;
  topics: readonly { label: string; prompt?: string }[];
  questions: readonly { label: string; send?: string }[];
};

type Recognition = {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

function EmptyAsk({ copy, content, send, prefill }: {
  copy: AskCopy;
  content: EmptyContent;
  send: (text: string) => void;
  prefill: (text: string) => void;
}) {
  return (
    <section className="ask-empty">
      <div className="ask-hero">
        <AskOrb mandala />
        <h2>{content.greeting}<em>{copy.askGreetingQuestion}</em></h2>
        <p>{copy.askIntro}</p>
      </div>
      <button type="button" className="ask-today" onClick={() => prefill(copy.askStarterTiming)}>
        <TodayArt />
        <span><span className="ask-eyebrow">{content.date}</span><strong>{content.lead}{content.ai && <> <span className="ask-sparkle">{content.ai}</span></>}</strong></span>
        <span className="ask-round-chevron"><GlyphIcon name="chev" size={17} /></span>
      </button>
      <div className="ask-suggestions">
        <div className="ask-topics" role="group" aria-label={copy.askTopics}>
          {content.topics.map(({ label, prompt }, index) => (
            <button type="button" key={label} aria-pressed={index === 0 ? true : undefined}
              onClick={prompt ? () => prefill(prompt) : undefined}>
              {label}
            </button>
          ))}
        </div>
        <div className="ask-questions">
          {content.questions.map(({ label, send: prompt }, index) => (
            <button type="button" key={label} onClick={() => send(prompt ?? label)}>
              <QuestionArt index={index} />{label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AskScreen({
  locale, empty, turns, pending, date, followUps, profile, footer, onSend,
  changeProfile, newChat, stop, menu, unavailable, initialWhy, gallery, children, landing, offline, notice,
}: {
  locale: Locale;
  empty?: EmptyContent;
  turns: readonly AskTurn[];
  pending?: PendingTurn;
  date: string;
  followUps: readonly { label: string; question?: string; action?: () => void }[];
  profile: string;
  footer: string;
  onSend: (question: string) => boolean;
  changeProfile?: () => void;
  newChat?: () => void;
  stop?: () => void;
  menu?: () => void;
  unavailable?: ReactNode;
  initialWhy?: boolean;
  gallery?: boolean;
  children?: ReactNode;
  landing?: { usage: string; questions: readonly string[] };
  offline?: boolean;
  notice?: ReactNode;
}) {
  const copy = catalogue(locale);
  const [question, setQuestion] = useState('');
  const [voiceAvailable, setVoiceAvailable] = useState<boolean>();
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const voice = useRef<Recognition>(null);
  useEffect(() => {
    const browser = window as VoiceWindow;
    setVoiceAvailable(Boolean(browser.SpeechRecognition ?? browser.webkitSpeechRecognition));
    return () => {
      if (!voice.current) return;
      voice.current.onresult = voice.current.onend = voice.current.onerror = null;
      voice.current.abort();
    };
  }, []);

  function speak() {
    const browser = window as VoiceWindow;
    const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Speech || voice.current) return;
    const recognition = new Speech();
    voice.current = recognition;
    recognition.lang = locale + '-IN';
    recognition.onresult = ({ results }) => {
      const transcript = Array.from(results, result => result[0].transcript).join(' ');
      setQuestion(transcript.slice(0, 1000));
      input.current?.focus();
    };
    recognition.onerror = () => setVoiceError(true);
    recognition.onend = () => {
      voice.current = null;
      setListening(false);
    };
    setVoiceError(false);
    try {
      recognition.start();
      setListening(true);
    } catch {
      voice.current = null;
      setVoiceError(true);
    }
  }

  function reset() {
    if (voice.current) {
      voice.current.onresult = null;
      voice.current.abort();
    }
    setQuestion('');
    setVoiceError(false);
    newChat?.();
  }
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (gallery || unavailable) return;
    const draft = takeAskPrefill();
    if (draft) setQuestion(draft);
  }, [gallery, unavailable]);
  const stream = Boolean(pending);
  const view: AskView = stream ? 'stream' : turns.length ? 'chat' : 'empty';
  const home = locale === 'en' ? '/' : '/?lang=' + locale;
  const follow = stream || turns.length > 1;

  useLayoutEffect(() => {
    const thread = scroll.current;
    if (!thread) return;
    const position = () => { thread.scrollTop = follow ? thread.scrollHeight : 0; };
    position();
    // The localized font can change the thread height after the first layout.
    let active = true;
    if (follow) void document.fonts.ready.then(() => { if (active) position(); });
    return () => { active = false; };
  }, [view, follow, turns.length]);

  function send(text: string) {
    if (onSend(text)) {
      input.current?.blur();
      setQuestion('');
      scroll.current?.focus({ preventScroll: true });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(question);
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

  const placeholder = !gallery && view === 'chat' ? copy.askFrameFollow : copy.askPlaceholder;
  return (
    <main className="phone-shell ask-page" data-view={view} data-live-frame={!gallery || undefined}>
      <header className="ask-header">
        <a className="ask-icon-button" href={home} aria-label={copy.askBack} onClick={goBack}>
          <GlyphIcon name="back" size={23} />
        </a>
        {gallery && <AskOrb thinking={stream} />}
        <div className="ask-brand">
          <h1>{gallery ? copy.askBrand : copy.navAsk}</h1>
          {gallery && <p>{stream ? copy.askThinking : copy.askKnowsChart}</p>}
        </div>
        <button type="button" className="ask-icon-button" aria-label={copy.askNewChat} onClick={reset}>
          <GlyphIcon name="new" size={23} />
        </button>
        <button type="button" className="ask-icon-button ask-menu" aria-label={copy.askMenu} onClick={menu} disabled={!menu}>
          <GlyphIcon name="more" size={23} />
        </button>
      </header>

      <div className="ask-scroll" ref={scroll} tabIndex={0} role="region" aria-label={copy.askThread}>
        {notice}
        {unavailable ?? (view === 'empty' ? (landing ?
          <AskLanding locale={locale} {...landing} onAsk={send} onHistory={menu} /> :
          empty && <EmptyAsk copy={copy} content={empty} send={send} prefill={text => {
            setQuestion(text);
            input.current?.focus();
          }} />
        ) : (
          <AskThread copy={copy} turns={turns} pending={pending} initialWhy={initialWhy} date={date}
            followUps={followUps} send={send} gallery={gallery} />
        ))}
      </div>

      {!unavailable && <div className="ask-dock">
        {stream && (
          <button type="button" className="ask-stop" onClick={stop}>
            <span className="ask-stop-square" aria-hidden="true" />{copy.askStop}
          </button>
        )}
        <form className="ask-composer" onSubmit={submit}>
          <input ref={input} type="text" aria-label={placeholder} placeholder={placeholder} disabled={offline}
            maxLength={gallery ? undefined : 1000} value={question} onChange={(event) => setQuestion(event.target.value)} />
          <div className="ask-composer-actions">
            <button type="button" className="ask-context" onClick={changeProfile} disabled={!changeProfile}>
              <GlyphIcon name="chart" size={16} /><span>{copy.askUsing} <strong>{profile}</strong></span>
            </button>
            {voiceAvailable && !gallery && <button type="button" className="ask-icon-button" aria-label={copy.askSpeak} onClick={speak} disabled={listening || stream}>
              <GlyphIcon name="mic" size={22} />
            </button>}
            {stream ? (
              <button type="button" className="ask-send" aria-label={copy.askStop} onClick={stop}>
                <span className="ask-stop-square" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" className="ask-send" disabled={offline} aria-label={copy.homeAskSend}>
                <GlyphIcon name="up" size={23} />
              </button>
            )}
          </div>
        </form>
        {!landing && !gallery && voiceAvailable === false && <p className="ask-voice-help">{copy.askVoiceUnavailable}</p>}
        {voiceError && <p className="ask-voice-help" role="alert">{copy.askLiveError}</p>}
        <footer className="ask-footer">{!gallery && view === 'chat' && <>{copy.askFrameReflection} </>}{footer}</footer>
      </div>}
      {!gallery && <SpecNav locale={locale} active="ask" />}
      {children}
    </main>
  );
}
