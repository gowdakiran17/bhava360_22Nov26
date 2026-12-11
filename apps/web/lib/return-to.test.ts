import { expect, it } from 'vitest';
import { returnToPath } from './return-to';

it('keeps the selected app page, query and fragment', () => {
  expect(returnToPath('/chart/planets?lang=kn&view=table#details'))
    .toBe('/chart/planets?lang=kn&view=table#details');
});

it.each(['https://example.test/chart', '//example.test/chart', '/\\example.test/chart',
  '/signin', '/chart/../consumer/session', '/\t/example.test/chart'])('rejects %s as a return destination', value => {
  expect(returnToPath(value)).toBeUndefined();
});
