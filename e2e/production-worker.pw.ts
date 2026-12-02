import { test, expect } from '@playwright/test';
test('production worker controls Home, keeps private data off disk and serves offline navigation', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.reload();
  await page.evaluate(() => fetch('/consumer/flags').then((r) => r.text()));
  const records = await page.evaluate(async () => {
    const results = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys())
        results.push({
          url: req.url,
          type: (await cache.match(req))?.headers.get('content-type'),
        });
    }
    return results;
  });
  expect(records.length).toBeGreaterThan(1);
  expect(
    records.filter(
      (r) => r.url.includes('/consumer/') || r.type?.includes('html'),
    ),
  ).toEqual([]);
  await context.setOffline(true);
  await page.goto('/planning');
  await expect(page.getByRole('heading', { name: 'Offline' })).toBeVisible();
  await expect(page.locator('main')).toContainText('You appear to be offline.');
});
