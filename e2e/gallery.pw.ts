import { galleryOrigin } from './fixtures/gallery';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';
import { mkdir } from 'node:fs/promises';
const dir = 'artifacts/screens/F1';
const gallery = galleryOrigin + '/dev/gallery';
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
    const publicText = await page.locator('main').evaluate((main) => {
      const copy = main.cloneNode(true) as HTMLElement;
      copy.querySelector('[data-testid="TokenReference"]')?.remove();
      return copy.textContent;
    });
    expect(publicText).not.toMatch(
      /\b(Good|Mixed|Favourable|score|Sample)\b|Go gently|%/i,
    );
    expect(
      await page.locator('main').evaluate((m) =>
        Array.from(m.querySelectorAll('*'))
          .filter(
            (e) => e.childElementCount === 0 && e.textContent?.includes('✦'),
          )
          .every((e) => e.closest('[data-testid="AIBadge"]')),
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
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Tab');
        expect(
          await page
            .getByRole('dialog')
            .evaluate((d) => d.contains(document.activeElement)),
        ).toBe(true);
      }
      const result = await new AxeBuilder({ page }).analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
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
      if (lang === 'kn') {
        const labels = page.getByTestId('WeekStrip').locator('small');
        expect(await labels.count()).toBe(7);
        for (const label of await labels.all()) {
          await expect(label).toHaveCSS('white-space', 'nowrap');
          await expect(label).toHaveCSS('text-overflow', 'ellipsis');
        }
      }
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

for (const lang of ['en', 'kn', 'hi'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(
      'design system ' + lang + ' ' + theme + ', keyboard and profile switcher',
      async ({ page }) => {
        const c = catalogue(lang),
          dir = 'artifacts/screens/DS';
        await mkdir(dir, { recursive: true });
        await page.goto(galleryOrigin + '/design-system?lang=' + lang + '&theme=' + theme);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const shot = (name: string) =>
          page.screenshot({
            animations: 'disabled',
            path: dir + '/' + name + '-' + lang + '-' + theme + '.png',
          });
        await shot('gallery');
        const small = await page
          .locator('main :is(button,input,select,a):visible')
          .evaluateAll((nodes) =>
            nodes
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width < 44 || r.height < 44;
              })
              .map((el) => el.outerHTML.slice(0, 90)),
          );
        expect(small).toEqual([]);
        const check = async () =>
          expect(
            (await new AxeBuilder({ page }).analyze()).violations.map((v) => ({
              id: v.id,
              target: v.nodes.map((n) => n.target),
            })),
          ).toEqual([]);
        await check();
        const tabs = page.getByRole('tablist').getByRole('tab');
        await tabs.first().focus();
        await page.keyboard.press('ArrowRight');
        await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
        const trigger = page
          .getByTestId('AppBar')
          .first()
          .getByRole('button')
          .first();
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: c.dsSwitch });
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button').first().focus();
        await page.keyboard.press('Shift+Tab');
        await expect(dialog.getByRole('button').last()).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(dialog.getByRole('button').first()).toBeFocused();
        await shot('profiles');
        await check();
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
      },
    );
  }
