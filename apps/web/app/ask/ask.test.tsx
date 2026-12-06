import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { SampleAsk as Ask } from './sample-view';
import { approvedReply, sampleThread } from './sample';

const copy = catalogue('en');
const sample = sampleThread('en');

describe('the Ask sample', () => {
  it('defaults to the approved empty state and omits the tab bar', () => {
    const html = renderToStaticMarkup(<Ask locale="en" />);
    for (const text of [
      copy.askBrand, copy.askKnowsChart, copy.askNewChat, copy.askMenu,
      copy.askGreeting, copy.askGreetingQuestion, copy.askIntro, copy.askTodayDate, copy.askTodayLead,
      ...sample.topics, ...sample.questions, copy.askPlaceholder, copy.askUsing, copy.askChart, copy.askFree5,
    ]) expect(html).toContain(text.replaceAll("'", '&#x27;'));
    expect(html).toContain('data-view="empty"');
    expect(html).not.toMatch(/<nav[ >]|SAMPLE ·|ask-answer/);
  });

  it('renders the chat, the fixture windows and follow-ups with the reasons collapsed', () => {
    const html = renderToStaticMarkup(<Ask locale="en" initialView="chat" />);
    for (const text of [
      copy.askChatTime, copy.askCarMessage, copy.askAnswerTitle, copy.askSunrise, copy.askSunset,
      ...sample.windows.map(({ time }) => time), copy.askAvoid, copy.askAvoidTime,
      copy.askWhy, copy.askAlternative, copy.askPrice, copy.askAddCalendar, copy.askBasis,
      ...sample.followUps, copy.askFree4,
    ]) expect(html).toContain(text);
    expect(html).toContain('<details class="ask-why">');
  });

  it('can render the five approved reasons expanded', () => {
    const html = renderToStaticMarkup(<Ask locale="en" initialView="chat" initialWhy />);
    expect(html).toContain('<details class="ask-why" open="">');
    for (const reason of sample.reasons) expect(html).toContain(reason.replaceAll("'", '&#x27;'));
  });

  it('renders the static partial answer and the previous response in the stream', () => {
    const html = renderToStaticMarkup(<Ask locale="en" initialView="stream" initialWhy />);
    for (const text of [
      copy.askThinking, copy.askThinkingThrough, copy.askDeliveryMessage, copy.askStreamTime,
      copy.askStreamTitle, copy.askStreamTraditionalLink, copy.askStop, copy.askBasis, copy.askFree3,
    ]) expect(html).toContain(text);
    const sentence = copy.askStreamSentence
      .replace('{hour}', '<strong>' + copy.askMorningTime + '</strong>')
      .replace('{traditionalLink}', '<span class="ask-highlight">' + copy.askStreamTraditionalLink + '</span>');
    expect(html).toContain('<p>' + sentence);
    expect(html).toContain('<details class="ask-why">');
  });

  it('only advances the two approved turns', () => {
    expect(approvedReply('empty', copy.askCarMessage, copy)).toBe('chat');
    expect(approvedReply('chat', copy.askDeliveryMessage, copy)).toBe('stream');
    expect(approvedReply('empty', copy.askJob, copy)).toBeUndefined();
    expect(approvedReply('chat', copy.askFollowDates, copy)).toBeUndefined();
    expect(approvedReply('stream', copy.askDeliveryMessage, copy)).toBeUndefined();
    expect(sample.profile).toEqual({
      name: 'Asha', birthDate: '1999-01-20', birthTime: '14:00', birthplace: 'Bengaluru',
    });
    expect(sample.date).toBe('2026-12-03');
  });

  it('keeps the gallery fixture local', () => {
    const folder = new URL('./', import.meta.url);
    for (const file of ['sample.ts', 'sample-view.tsx', 'ask.tsx', 'thread.tsx']) {
      const source = readFileSync(new URL(file, folder), 'utf8');
      expect(source).not.toMatch(/\bfetch\s*\(|\buse server\b|\/consumer\/|@bhava360\/(?:ai|db|engine)|(?:anthropic|generative-ai|openai)/i);
    }
  });
});

describe.each(['en', 'kn', 'hi'] as const)('Ask rendered copy in %s', locale => {
  it.each(['empty', 'chat', 'stream'] as const)('renders %s without release placeholders', view => {
    const html = renderToStaticMarkup(<Ask locale={locale} initialView={view} initialWhy />);
    const text = html.replace(/<[^>]*>/g, ' ');
    expect(text).not.toMatch(/\b(?:coming soon|soon|more coming)\b|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu);
  });
});
