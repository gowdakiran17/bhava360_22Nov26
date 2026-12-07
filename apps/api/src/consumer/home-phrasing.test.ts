import { expect, it, vi } from 'vitest';
import { createPhrasingPort } from '@bhava360/ai';
import { homePhrasing } from './home-phrasing';

it('keeps the original Home text when test phrasing is enabled without a provider key', async () => {
  const send = vi.fn<typeof fetch>();
  const port = createPhrasingPort(
    {
      APP_ENV: 'test',
      AI_PHRASER_ALLOW_IN_TEST: 'true',
      AI_PHRASER_PROVIDER: 'claude',
    },
    { fetch: send },
  );
  const rephrase = homePhrasing(port, 'Asha', '2027-01-08', 'day', 'en');
  await expect(
    rephrase('career', ['You may review plans.', 'A conversation may help.'], {
      areaLabels: ['Work'],
      tone: 'Steady',
    }),
  ).resolves.toEqual({
    text: 'You may review plans. A conversation may help.',
    aiLine: null,
  });
  expect(send).not.toHaveBeenCalled();
});

it('caches only validated public text, isolates model and request scope, and budgets four calls', async () => {
  const source = ['You may review plans.'],
    context = {
      firstName: 'Asha',
      areaLabels: ['Work'],
      tone: 'Steady' as const,
    };
  const send = vi.fn<typeof fetch>(async () =>
    Response.json({
      type: 'message',
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'You can revisit plans.' }],
    }),
  );
  const adapter = (model: string) =>
    createPhrasingPort(
      {
        AI_PHRASER_PROVIDER: 'claude',
        ANTHROPIC_API_KEY: 'test-key',
        AI_PHRASER_MODEL: model,
      },
      { fetch: send },
    )!;
  const port = adapter('fixture');
  const request = (
    id = 'Asha',
    date = '2027-01-08',
    period = 'day',
    locale: 'en' | 'hi' = 'en',
  ) => homePhrasing(port, id, date, period, locale);
  const current = request();
  const results = await Promise.all(
    ['career', 'money', 'love-marriage', 'reading', 'extra'].map((s) =>
      current(s, source, context),
    ),
  );
  expect(send).toHaveBeenCalledTimes(4);
  expect(results[4].aiLine).toBeNull();
  expect(results[0].aiLine).toBe('You can revisit plans.');
  await request()('career', source, context);
  expect(send).toHaveBeenCalledTimes(4);
  await request('Ravi')('career', source, context);
  await request('Asha', '2027-01-09')('career', source, context);
  await request('Asha', '2027-01-08', 'week')('career', source, context);
  await request()('career', ['You may review shared plans.'], context);
  await homePhrasing(
    adapter('second'),
    'Asha',
    '2027-01-08',
    'day',
    'en',
  )('career', source, context);
  for (let i = 0; i < 2; i++)
    expect(
      (
        await request(
          'Asha',
          '2027-01-08',
          'day',
          'hi',
        )('career', source, context)
      ).aiLine,
    ).toBeNull();
  expect(send).toHaveBeenCalledTimes(11);
});

it('keeps technical phrasing cached for other callers out of plain Home copy', async () => {
  const source = ['You may review your plans.'];
  const technical = 'You may review plans during a transit.';
  const port = {
    phrase: async () => ({ text: technical, attribution: '✦ AI' as const }),
  };
  const context = { areaLabels: [] };
  const general = homePhrasing(port, 'Asha', '2027-01-08', 'day', 'en');
  expect((await general('reading', source, context)).aiLine).toBe(technical);

  const plain = homePhrasing(port, 'Asha', '2027-01-08', 'day', 'en', 'plain-home');
  await expect(plain('reading', source, context)).resolves.toEqual({
    text: source[0],
    aiLine: null,
  });
});

it('keeps day phrasing for different Home areas in separate cache entries', async () => {
  const phrase = vi.fn(async (input: string) => ({
    text: JSON.parse(input).sentences[0],
    attribution: '✦ AI' as const,
  }));
  const port = { phrase };
  const rephrase = () => homePhrasing(port, 'Asha', '2027-01-08', 'day', 'en', 'plain-home');
  const lines = ['You may review your plans.'];
  await rephrase()('area-day:work', lines, { areaLabels: ['Work'] });
  await rephrase()('area-day:family', lines, { areaLabels: ['Family'] });
  await rephrase()('area-day:work', lines, { areaLabels: ['Work'] });
  expect(phrase).toHaveBeenCalledTimes(2);
  expect(phrase.mock.calls.map(([input]) => JSON.parse(input).areaLabels)).toEqual([['Work'], ['Family']]);
});
