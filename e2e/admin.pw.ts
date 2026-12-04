import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { localStaffPortal } from './admin-staff-fixtures';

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
      await page.goto('/design-gallery' + route);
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

test('Admin connects approved screens to the local staff API', async ({ page, browser }) => {
  const staff = await localStaffPortal();
  const open = (page: Page, path: string) => page.goto(staff.origin + path);
  async function signIn(page: Page, email: string) {
    await open(page, '/');
    const secret = await page.evaluate(async ({ email, password }) => {
      const response = await fetch('/staff/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error('First factor returned ' + response.status);
      const result = await response.json();
      if (result.next !== 'totp') throw new Error('TOTP challenge missing');
      return result.enrollment_secret as string;
    }, { email, password: staff.password });
    const status = await page.evaluate(async code => {
      const response = await fetch('/staff/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (response.ok) sessionStorage.setItem('bhava-staff-csrf', (await response.json()).csrf);
      return response.status;
    }, staff.code(secret));
    expect(status).toBe(200);
  }

  try {
    const denied = await page.request.get(staff.origin + '/staff/dashboard', { headers: { origin: 'https://web.example.test' } });
    expect(denied.status()).toBe(403);

    await open(page, '/dashboard');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await signIn(page, 'owner@example.test');
    const session = (await page.context().cookies()).find(cookie => cookie.name === '__Host-bhava-staff');
    expect([session?.httpOnly, session?.secure, session?.sameSite]).toEqual([true, true, 'Strict']);

    await open(page, '/dashboard');
    // The first dashboard request indexes the repository KB in the staff API process.
    await expect(page.getByText('Open requests', { exact: true }).locator('..')).toHaveText('Open requests1', { timeout: 20_000 });
    await open(page, '/users');
    await expect(page.getByText('••••••••••').first()).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(6);
    expect(await page.locator('main').innerText()).not.toMatch(/900000000[1-5]|\+91/);

    await open(page, '/inspector');
    await expect(page.getByText('Engine · Not built')).toBeVisible();
    await expect(page.getByText('Naidhana')).toHaveCount(0);
    await open(page, '/ask');
    await expect(page.getByText('fixture-provider · fixture-model')).toBeVisible();
    await expect(page.getByText('✦')).toHaveCount(0);
    await open(page, '/kb');
    await page.getByRole('link', { name: 'vedic.transits.chandrashtama-day' }).click();
    await expect(page).toHaveURL(/\/kb\/KB-214$/);
    await expect(page.getByRole('heading', { name: 'Chandrashtama day' })).toBeVisible();
    await expect(page.locator('.lead')).toContainText('Today you can take things gently');
    await open(page, '/flags');
    await expect(page.getByRole('switch', { name: 'modern_outer' })).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('switch', { name: 'locale.en' })).toHaveAttribute('aria-checked', 'true');
    await open(page, '/audit');
    await expect(page.getByText('login.verified', { exact: true }).or(page.getByText('mfa.enrolled', { exact: true }))).toBeVisible();

    const count = staff.actions.length;
    await open(page, '/brands');
    await expect(page.getByRole('heading', { name: 'Brands' })).toBeVisible();
    await expect(page.locator('.footnote')).toHaveText('Coming soon');
    await expect(page.locator('tbody tr')).toHaveCount(0);
    expect(staff.actions).toHaveLength(count);

    const restricted = await browser.newPage();
    try {
      await signIn(restricted, 'kn-reviewer@example.test');
      const refusal = restricted.waitForResponse(response => new URL(response.url()).pathname === '/staff/users');
      await open(restricted, '/users');
      expect((await refusal).status()).toBe(403);
      await expect(restricted.locator('.heading')).toContainText('Coming soon');
      await expect(restricted.locator('tbody tr')).toHaveCount(0);
      await open(restricted, '/kb/KB-214');
      await expect(restricted.locator('.lead')).toContainText('ಇಂದು');
      await expect(restricted.getByText('Today you can take things gently', { exact: false })).toHaveCount(0);
      await staff.expireSessions();
      await open(restricted, '/audit');
      await expect(restricted.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    } finally {
      await restricted.close();
    }

    expect(new Set(staff.actions)).toEqual(new Set([
      '/staff/login', '/staff/verify', '/staff/dashboard', '/staff/users', '/staff/inspector',
      '/staff/ai', '/staff/kb', '/staff/flags', '/staff/audit',
    ]));
  } finally {
    await staff.dispose();
  }
});
