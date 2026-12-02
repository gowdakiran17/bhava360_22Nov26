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

test('published install and Apple icons decode at their declared sizes offline', async ({
  page,
}) => {
  await page.goto('/');
  const manifestURL = await page
    .locator('link[rel="manifest"]')
    .getAttribute('href');
  const manifest = await (await page.request.get(manifestURL!)).json();
  const icons = [
    { src: '/icons/app_icon_192.png', sizes: '192x192', purpose: 'any' },
    { src: '/icons/app_icon_512.png', sizes: '512x512', purpose: 'any' },
    {
      src: '/icons/app_icon_maskable_512.png',
      sizes: '512x512',
      purpose: 'maskable',
    },
  ];
  expect(manifest.icons).toEqual(
    icons.map((icon) => ({ ...icon, type: 'image/png' })),
  );
  const apple = '/icons/app_icon_180.png';
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    apple,
  );
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.context().setOffline(true);
  for (const icon of [...icons, { src: apple, sizes: '180x180' }]) {
    const dimensions = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image.naturalWidth + 'x' + image.naturalHeight;
    }, icon.src);
    expect(dimensions).toBe(icon.sizes);
  }
});
