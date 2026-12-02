import { catalogue, type Locale } from '@bhava360/i18n';

export type AskCopy = ReturnType<typeof catalogue>;
export type AskView = 'empty' | 'chat' | 'stream';

export function sampleThread(locale: Locale) {
  const copy = catalogue(locale);
  return {
    profile: { name: 'Asha', birthDate: '1999-01-20', birthTime: '14:00', birthplace: 'Bengaluru' },
    date: '2026-12-03',
    topics: [copy.askForYou, copy.askCareer, copy.askMoney, copy.askLove, copy.askHealth, copy.askTiming],
    questions: [copy.askCar, copy.askJob, copy.askSavings, copy.askPartner],
    windows: [
      { icon: 'sunrise', time: copy.askMorningTime, label: copy.askMorning },
      { icon: 'sun', time: copy.askMiddayTime, label: copy.askMidday },
      { icon: 'sunset', time: copy.askAfternoonTime, label: copy.askAfternoon },
    ] as const,
    reasons: [copy.askReason1, copy.askReason2, copy.askReason3, copy.askReason4, copy.askReason5],
    followUps: [copy.askFollowAvoid, copy.askFollowDates, copy.askFollowDelivery],
    footer: { empty: copy.askFree5, chat: copy.askFree4, stream: copy.askFree3 },
  };
}

export type AskSample = ReturnType<typeof sampleThread>;

export function approvedReply(view: AskView, question: string, copy: AskCopy): AskView | undefined {
  const text = question.trim();
  if (view === 'empty' && (text === copy.askCar || text === copy.askCarMessage)) return 'chat';
  if (view === 'chat' && (text === copy.askFollowDelivery || text === copy.askDeliveryMessage)) return 'stream';
}
