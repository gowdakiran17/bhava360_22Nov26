import { expect, it, vi } from 'vitest';
import { createPhrasingPort } from '@bhava360/ai';
import { homePhrasing } from './home-phrasing';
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
