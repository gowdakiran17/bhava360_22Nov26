import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S05';
test.beforeAll(async () => { await mkdir(dir, { recursive: true }); });

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const view of ['empty', 'chat', 'stream'] as const) {
      test(`Ask ${view} ${locale} ${theme} is accessible and renders the approved fixture`, async ({ page }) => {
        const copy = catalogue(locale);
        const prefix = `${dir}/${locale}-${theme}-${view}`;
        const consumerRequests: string[] = [];
        page.on('request', (request) => {
          if (new URL(request.url()).pathname.startsWith('/consumer/')) consumerRequests.push(request.url());
        });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(`/ask?lang=${locale}&view=${view}`);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('data-view', view);
        await expect(page.getByRole('navigation')).toHaveCount(0);
        await expect(page.getByText({ empty: copy.askFree5, chat: copy.askFree4, stream: copy.askFree3 }[view])).toBeInViewport();
        await expect(page.getByRole('heading', {
          name: { empty: copy.askGreetingQuestion, chat: copy.askAnswerTitle, stream: copy.askStreamTitle }[view],
          exact: view !== 'empty',
        })).toBeInViewport();
        if (view === 'stream') {
          await expect(page.getByText(copy.askDeliveryMessage, { exact: true })).toBeInViewport();
          await expect(page.getByText(copy.askWhy, { exact: true })).toBeInViewport();
        }
        await page.screenshot({ path: prefix + '-390x844.png' });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        expect(consumerRequests).toEqual([]);

        if (view === 'chat') {
          await page.goto(`/ask?lang=${locale}&view=chat&why=1`);
          await page.evaluate(() => document.fonts.ready);
          await expect(page.locator('details')).toHaveAttribute('open', '');
          // Give the scrollable thread enough room to show the expanded answer in one image.
          const height = await page.locator('.ask-scroll').evaluate((el) =>
            Math.ceil(window.innerHeight + el.scrollHeight - el.clientHeight),
          );
          await page.setViewportSize({ width: 390, height });
          await expect(page.getByText(copy.askReason5, { exact: true })).toBeInViewport();
          await expect(page.getByRole('button', { name: copy.askFollowDelivery })).toBeInViewport();
          await page.screenshot({ path: prefix + '-full.png' });
        }
      });
    }
  }
}

test('only the two approved questions advance the local thread', async ({ page }) => {
  const copy = catalogue('en');
  await page.goto('/ask?lang=en');
  const main = page.locator('main');
  const dialog = page.getByRole('dialog', { name: copy.comingSoon });
  const input = page.getByRole('textbox', { name: copy.askPlaceholder });
  async function comingSoon(name: string, index = 0) {
    await page.getByRole('button', { name, exact: true }).nth(index).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  }

  for (const name of [copy.askNewChat, copy.askMenu, copy.askCareer, copy.askJob, copy.askSpeak]) {
    await comingSoon(name);
    await expect(main).toHaveAttribute('data-view', 'empty');
  }
  await input.fill('Can I ask another question?');
  await comingSoon(copy.homeAskSend);
  await expect(page.locator('.ask-user-message')).toHaveCount(0);
  await page.getByRole('button', { name: copy.askCar, exact: true }).click();
  await expect(main).toHaveAttribute('data-view', 'chat');
  const reasons = page.locator('details');
  await expect(reasons).not.toHaveAttribute('open', '');
  await page.getByText(copy.askWhy, { exact: true }).click();
  await expect(reasons).toHaveAttribute('open', '');
  await expect(reasons.locator('li')).toHaveCount(5);
  for (const name of [copy.askCopy, copy.askUseful, copy.askNotUseful, copy.askRegenerate, copy.askAddCalendar, copy.askFollowAvoid]) {
    await comingSoon(name);
    await expect(page.locator('.ask-user-message')).toHaveCount(1);
  }
  await page.getByRole('button', { name: copy.askFollowDelivery, exact: true }).click();
  await expect(main).toHaveAttribute('data-view', 'stream');
  await comingSoon(copy.askStop);
  await comingSoon(copy.askStop, 1);
  await expect(page.locator('.ask-user-message')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: copy.askStreamTitle })).toBeVisible();
});

test('Back uses page history and falls back to Home on a direct visit', async ({ page }) => {
  await page.goto('/chart?lang=en');
  await page.getByRole('navigation').getByRole('link', { name: catalogue('en').navAsk }).click();
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/chart\?lang=en$/);

  const direct = await page.context().newPage();
  await direct.goto('/ask?lang=en');
  await direct.getByRole('link', { name: 'Back' }).click();
  await expect(direct).toHaveURL(/\/\s*$/);
  await direct.close();
});
