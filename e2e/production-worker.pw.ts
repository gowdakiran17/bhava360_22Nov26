import { test, expect } from '@playwright/test';
test('first visit installs offline styles and serves styled navigation without caching private data', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const styles: string[] = await page.evaluate(async () => {
    const dictionary = await (await caches.match('/offline'))!.json();
    return dictionary.styles.map(
      (path: string) => new URL(path, location.origin).href,
    );
  });
  expect(styles.length).toBeGreaterThan(0);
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
  for (const style of styles)
    expect(records).toContainEqual({
      url: style,
      type: expect.stringContaining('text/css'),
    });
  expect(records.length).toBeGreaterThan(1);
  expect(
    records.filter(
      (r) => r.url.includes('/consumer/') || r.type?.includes('html'),
    ),
  ).toEqual([]);
  await context.setOffline(true);
  await page.goto('/planning');
  await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
  await expect(page.locator('main')).toHaveCSS('max-width', '390px');
  await expect(page.locator('main')).toContainText('Connect to see today’s panchang.');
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

test('first visit respects the device language before and after worker activation',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,locale:'kn-IN'});
  try {
    const page=await context.newPage();
    await page.goto('/planning');
    await expect(page.locator('html')).toHaveAttribute('lang','kn');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang','kn');
  } finally { await context.close(); }
});

test('production closes every gallery route even with APP_ENV=test', async ({ request }) => {
  for (const route of [
    '/design-system', '/dev/gallery', '/dev/gallery/ask', '/dev/gallery/baby-names',
    '/dev/gallery/baby-names/profile', '/dev/gallery/brands', '/dev/gallery/chart',
    '/dev/gallery/compatibility', '/dev/gallery/home', '/dev/gallery/new-clothes',
    '/dev/gallery/planner', '/dev/gallery/planning/dates', '/dev/gallery/reports',
    '/dev/gallery/reports/year-2027',
    '/chart/transits?sample=1', '/more/brands/cars?sample=1', '/more/brands/maruti?sample=1',
  ]) expect((await request.get(route)).status(), route).toBe(404);
});

test('production rejects the Dasha sample flag and requires a session for live data', async ({ page }) => {
  await page.route('**/consumer/session', route => route.fulfill({ status: 401 }));
  expect((await page.goto('/chart/dasha?sample=1'))?.status()).toBe(404);
  await page.goto('/chart/dasha');
  await expect(page.locator('.login-card-link')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Made-up person');
});
