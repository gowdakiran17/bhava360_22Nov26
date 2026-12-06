'use client';

import { Fragment, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AskScreen } from './ask';
import { approvedReply, sampleThread, type AskView } from './sample';
import type { AskTurn } from './thread';

export function SampleAsk({ locale, initialView = 'empty', initialWhy = false }: {
  locale: Locale;
  initialView?: AskView;
  initialWhy?: boolean;
}) {
  const copy = catalogue(locale);
  const sample = sampleThread(locale);
  const [view, setView] = useState(initialView);
  const turn: AskTurn = {
    message: copy.askCarMessage,
    time: copy.askChatTime,
    answer: {
      title: copy.askAnswerTitle, intro: copy.askAnswerIntro, sunrise: copy.askSunrise, sunset: copy.askSunset,
      windows: sample.windows, avoidLabel: copy.askAvoid, avoidTime: copy.askAvoidTime,
      alternativeTitle: copy.askAlternativeTitle, alternative: copy.askAlternative, price: copy.askPrice,
      reasons: sample.reasons, basis: copy.askBasis,
    },
  };
  return <AskScreen
    locale={locale}
    empty={{
      greeting: copy.askGreeting, date: copy.askTodayDate, lead: copy.askTodayLead, topics: sample.topics.map(label => ({ label })),
      questions: sample.questions.map((label, index) => ({ label, send: index === 0 ? label : undefined })),
    }}
    date={copy.today + ' · ' + copy.askChatTime}
    turns={view === 'empty' ? [] : [turn]}
    pending={view === 'stream' ? {
      message: copy.askDeliveryMessage, time: copy.askStreamTime, thinking: copy.askThinkingThrough,
      title: copy.askStreamTitle,
      partial: copy.askStreamSentence.split(/(\{hour\}|\{traditionalLink\})/).map((part, index) => (
        <Fragment key={index}>
          {part === '{hour}' ? <strong>{copy.askMorningTime}</strong>
            : part === '{traditionalLink}' ? <span className="ask-highlight">{copy.askStreamTraditionalLink}</span>
            : part}
        </Fragment>
      )),
    } : undefined}
    followUps={sample.followUps.map((label, index) => ({ label, question: index === 2 ? label : undefined }))}
    onSend={question => {
      const next = approvedReply(view, question, copy);
      if (!next) return false;
      setView(next);
      return true;
    }}
    profile={copy.askChart}
    footer={sample.footer[view]}
    newChat={() => setView('empty')}
    stop={() => setView('chat')}
    initialWhy={initialWhy}
    gallery
  />;
}
