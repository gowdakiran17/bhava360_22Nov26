import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const dir = 'artifacts/screens/F1';
const gallery = '/dev/gallery';
const components = [
  'AppBar',
  'Hero',
  'SunOrb',
  'CrescentMoon',
  'Lotus',
  'Diya',
  'Card',
  'ToneTag',
  'WeekStrip',
  'AreaTile',
  'Chip',
  'Button',
  'InfoRow',
  'Note',
  'SegmentedControl',
  'BottomNav',
  'AIText',
  'Skeleton',
  'ComingSoon',
];
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));
for (const theme of ['light', 'dark']) {
  test(theme + ' gallery, accessibility and sheet', async ({ page }) => {
    await page.goto(gallery + '?theme=' + theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.evaluate(() => document.fonts.ready);
    for (const id of components)
      await expect(page.getByTestId(id).first()).toBeVisible();
    await expect(page.getByTestId('AreaTile')).toHaveCount(6);
    await expect(page.getByTestId('AIText')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText(
      /\b(Good|Mixed|Favourable|score|Sample)\b|Go gently|%/i,
    );
    expect(
      await page.locator('main').evaluate((m) =>
        Array.from(m.querySelectorAll('*'))
          .filter(
            (e) => e.childElementCount === 0 && e.textContent?.includes('✦'),
          )
          .every((e) => e.closest('[data-testid="AIText"]')),
      ),
    ).toBe(true);
    await page.screenshot({ path: dir + '/gallery-' + theme + '-390x844.png' });
    await page.screenshot({
      path: dir + '/gallery-' + theme + '-full.png',
      fullPage: true,
    });
    for (const modal of [false, true]) {
      if (modal) {
        await page
          .getByRole('button', { name: 'Open sheet', exact: true })
          .click();
        await expect(page.getByTestId('Sheet')).toBeVisible();
        await page.keyboard.press('Tab');
        expect(
          await page
            .getByTestId('Sheet')
            .evaluate((d) => d.contains(document.activeElement)),
        ).toBe(true);
      }
      const result = await new AxeBuilder({ page }).analyze();
      expect(
        result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      ).toEqual([]);
    }
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: 'Open sheet', exact: true }),
    ).toBeFocused();
    const radios = page
      .getByTestId('SegmentedControl')
      .first()
      .getByRole('radio');
    await radios.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(radios.nth(1)).toBeChecked();
  });
}
for (const lang of ['en', 'kn', 'hi']) {
  test(lang + ' phone layout and targets', async ({ page }) => {
    await page.goto(gallery + '?theme=light&lang=' + lang);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await page.evaluate(() => document.fonts.ready);
    if (lang !== 'en')
      await page.screenshot({
        path: dir + '/gallery-light-' + lang + '-390x844.png',
      });
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);
      const small = await page
        .locator('main button:visible, main input:visible')
        .evaluateAll((els) =>
          els
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width < 44 || r.height < 44;
            })
            .map((el) => el.outerHTML.slice(0, 140)),
        );
      expect(small).toEqual([]);
    }
  });
}
test('theme is resolved before first content and follows system or saved choice', async ({
  page,
}) => {
  await page.goto(gallery);
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.body) return;
      document.documentElement.dataset.initialTheme =
        document.documentElement.dataset.theme;
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  for (const os of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme: os });
    for (const pref of ['system', 'dark', 'light']) {
      await page.evaluate(
        (value) => localStorage.setItem('bhava-theme', value),
        pref,
      );
      await page.goto(gallery);
      await expect(page.locator('html')).toHaveAttribute(
        'data-initial-theme',
        pref,
      );
      expect(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).colorScheme,
        ),
      ).toBe(pref === 'system' ? os : pref);
    }
  }
  await expect(
    page.getByRole('radio', { name: 'Light', exact: true }),
  ).toBeChecked();
  await page.getByRole('radio', { name: 'System', exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    ),
  ).toBe('dark');
});
