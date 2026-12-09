import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { AskLanding, askLanding } from './frame';
import { display } from './live';

describe('Ask display', () => {
  it('uses the active profile, API quota and suggestions', () => {
    const model = askLanding('en', 'Asha', 5, 2, ['When should I ask for a raise?']);
    expect(model.usage).toBe('Answers are written from Asha’s chart. 5 questions included each day · 2 left.');
    const html = renderToStaticMarkup(<AskLanding locale="en" {...model} onAsk={() => {}} />);
    expect(html.indexOf('Try asking')).toBeLessThan(html.indexOf(model.questions[0]));
    expect(html.indexOf(model.questions[0])).toBeLessThan(html.indexOf('Your past questions'));
    expect(askLanding('kn', 'Ravi', 5, 0, []).usage).toContain('Ravi');
    expect(askLanding('hi', 'Dev', 5, 0, []).questions).toEqual([]);
  });

  const data = {
    profileId: 'synthetic-asha', localDate: '2026-12-07', instantUtc: '2026-12-07T03:22:00Z',
    timeZone: 'Asia/Kolkata', timingDate: null, threadId: null, answerId: null, remaining: 4,
    feed: { title: 'Timing', text: 'A morning pause may help.', aiLine: null, windows: [],
      quiet: null, sunriseUtc: null, sunsetUtc: null, context: 'Rest', grounded: false, otherDates: null, purchaseNote: true },
  };

  it('marks only generated prose and omits purchase copy', () => {
    const ordinary = display({ question: 'Rest', data }, 'en').answer;
    expect(ordinary).toMatchObject({ intro: data.feed.text, price: '', ai: undefined });
    const ai = display({ question: 'Rest', data: { ...data, feed: { ...data.feed, aiLine: data.feed.text } } }, 'en').answer;
    expect(ai).toMatchObject({ intro: '', ai: catalogue('en').aiBadge, aiText: data.feed.text });
  });

  it('projects health boundaries without an AI marker', () => {
    const answer = display({ question: 'Health', data: { ...data, feed: { ...data.feed, boundary: 'health' } } }, 'en').answer;
    expect(answer).toMatchObject({ boundary: true, title: 'We can’t answer this',
      intro: catalogue('en').askFrameHealth, ai: undefined });
  });
});
