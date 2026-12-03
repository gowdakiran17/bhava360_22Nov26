import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const screens = [
  ['signin', '/'], ['signin-otp', '/signin/otp'], ['dashboard', '/dashboard'],
  ['users', '/users'], ['users-drawer', '/users', 'Asha'],
  ['inspector', '/inspector', '', 'full'], ['kb', '/kb'], ['kb-entry', '/kb/KB-214'],
  ['brands', '/brands', '', 'full'], ['brands-edit', '/brands', 'OnePlus'],
  ['ask', '/ask', '', 'full'], ['flags', '/flags', '', 'full'], ['audit', '/audit', '', 'full'],
] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const [screen, route, opener, full] of screens) {
    test(`Admin ${screen} EN ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (opener) {
        await page.getByRole('button', { name: opener }).click();
        await expect(page.getByRole('dialog', { name: opener })).toBeVisible();
      }
      const prefix = `artifacts/screens/S14/admin-v1-${screen}`;
      await page.screenshot({ path: `${prefix}-${theme}.png` });
      if (full) await page.screenshot({ path: `${prefix}-full-${theme}.png`, fullPage: true });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      if (opener) {
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    });
  }
}
