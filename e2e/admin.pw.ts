import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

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
      if (screen === 'flags') await mockFlags(page, 'admin');
      await page.goto(route);
      if (screen === 'flags') await expect(page.getByRole('switch', { name: 'module.western' })).toBeVisible();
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

async function mockFlags(page: Page, role: 'owner' | 'admin' | 'tester', environment = 'development') {
  const flags = [
    { key: 'module.numerology', value: true },
    { key: 'module.western', value: false },
    { key: 'western.houses', value: 'Placidus' },
  ];
  const writes: unknown[] = [];
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:3001') return route.abort();
    if (url.pathname === '/staff/flags' && request.method() === 'GET') {
      return route.fulfill({
        json: flags,
        headers: {
          'X-Staff-Flags-Environment': environment,
          ...(role === 'tester' ? {} : { 'X-Staff-CSRF': 'fixture-csrf' }),
        },
      });
    }
    if (url.pathname === '/staff/flags/change' && request.method() === 'POST') {
      const body = request.postDataJSON();
      writes.push(body);
      if (role === 'tester' || request.headers()['x-staff-csrf'] !== 'fixture-csrf')
        return route.fulfill({ status: 403 });
      return route.fulfill({ json: body });
    }
    if (url.pathname.startsWith('/staff/')) return route.abort();
    return route.continue();
  });
  return writes;
}

for (const role of ['owner', 'admin', 'tester'] as const) {
  test(`Feature flag access for ${role}`, async ({ page }) => {
    const writes = await mockFlags(page, role);
    await page.goto('/flags');
    await expect(page.getByRole('switch', { name: 'module.numerology' })).toBeChecked();
    await expect(page.getByText('Placidus')).toBeVisible();
    const western = page.getByRole('switch', { name: 'module.western' });
    await expect(western).not.toBeChecked();

    if (role === 'tester') {
      await expect(western).toBeDisabled();
      expect(writes).toEqual([]);
      return;
    }

    await western.click();
    const dialog = page.getByRole('dialog', { name: 'Confirm flag change' });
    await expect(dialog).toBeVisible();
    expect(writes).toEqual([]);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(western).not.toBeChecked();

    await western.click();
    await dialog.getByRole('button', { name: 'Confirm change' }).click();
    await expect(western).toBeChecked();
    expect(writes).toEqual([{ environment: 'development', key: 'module.western', value: true }]);
  });
}

test('Production confirmation requires an owner approval ID', async ({ page }) => {
  const writes = await mockFlags(page, 'admin', 'production');
  await page.goto('/flags');
  await page.getByRole('switch', { name: 'module.western' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm flag change' });
  const confirm = dialog.getByRole('button', { name: 'Confirm change' });
  await expect(confirm).toBeDisabled();
  expect(writes).toEqual([]);
  await dialog.getByLabel('Owner approval ID').fill('fixture-approval');
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{
    environment: 'production', key: 'module.western', value: true, approval: 'fixture-approval',
  }]);
});
