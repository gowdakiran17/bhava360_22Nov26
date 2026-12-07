import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const adminOrigin = 'http://127.0.0.1:3001';
const upstreamHost = '127.0.0.1:3217';
const staffCookie = '__Host-bhava-staff';
const challenge = '__Host-bhava-staff-login';
const device = '__Host-bhava-staff-device';
const password = randomBytes(24).toString('hex');
const code = String(randomBytes(4).readUInt32BE() % 1000000).padStart(6, '0');
const csrf = randomBytes(32).toString('hex');
let upstream: Server;
let inspectorProfiles: { id: string; display_name: string; time_precision: string }[] = [];

test.beforeAll(async () => {
  upstream = createServer(async (request, response) => {
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (request.headers.host !== upstreamHost || request.headers.origin !== adminOrigin)
      return reply(403, { error: 'Origin refused' });
    const cookies = new Map((request.headers.cookie ?? '').split('; ').map(pair => {
      const [name, value] = pair.split('=');
      return [name, value] as const;
    }));
    const role = cookies.get(staffCookie);
    const path = request.url;
    if (path === '/staff/dashboard') {
      if (!role || !['owner', 'admin', 'tester'].includes(role)) return reply(401, { error: 'Login required' });
      response.setHeader('X-Staff-Role', role);
      response.setHeader('X-Staff-CSRF', csrf);
      return reply(200, {});
    }

    const operationFixtures: Record<string, unknown> = {
      '/staff/native/queue': [{ id: 'synthetic-draft', locale: 'kn', i18n_key: 'admin.opsOn', state: 'pending', proposal: 'ಆನ್' }],
      '/staff/remedies': [{ entry: 'test-practice', key: 'main', remedy: { user_text: { en: 'Water a plant' } } }],
      '/staff/notifications': [{ id: 'test-template', template_key: 'morning', translations: { en: 'Today may suit a short walk.', kn: 'ಕರಡು' } }],
      '/staff/payments': [{ id: 'test-payment', status: 'paid' }],
      '/staff/requests/list': [{ id: 'test-request', kind: 'export', status: 'pending', due_at: '2026-12-07T00:00:00Z' }],
      '/staff/staff/role': [{ id: 'test-staff', role: 'owner', enrolled: true }],
      '/staff/jobs': [],
      '/staff/fixtures': inspectorProfiles,
      '/staff/audit': [],
      '/staff/users': [{ id: 'test-user-asha', display_name: 'Asha', profile_id: 'test-profile-asha', identity: 'masked' }],
      '/staff/kb?view=review': [{ id: 'vedic.panchang.ekadashi', state: 'in_review', languages: { en: true, kn: false, hi: false } }],
      '/staff/kb?entry=vedic.panchang.ekadashi': {
        approval: 'in_review', user_text: { en: 'A day of fasting for some traditions.', kn: 'ಕರಡು', hi: 'मसौदा' },
      },
    };
    if (path && request.method === 'GET' && Object.hasOwn(operationFixtures, path))
      return role ? reply(200, operationFixtures[path]) : reply(401, { error: 'Login required' });

    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    if (path === '/staff/inspector') {
      if (!role || request.headers['x-staff-csrf'] !== csrf) return reply(403, {});
      const selected = inspectorProfiles.find(item => item.id === body.id);
      if (!selected) return reply(404, {});
      return reply(200, { trace: [selected.display_name + (selected.time_precision === 'unknown' ? ' · time unavailable' : ' · Taurus')] });
    }
    const attrs = '; Path=/; Secure; HttpOnly; SameSite=Strict';
    if (path === '/staff/login') {
      if (body.email !== 'owner@example.test' || body.password !== password)
        return reply(401, { error: 'Sign-in failed' });
      response.setHeader('Set-Cookie', [challenge + '=fixture' + attrs, device + '=fixture' + attrs]);
      return reply(200, { next: 'totp' });
    }
    if (path === '/staff/verify') {
      if (cookies.get(challenge) !== 'fixture' || cookies.get(device) !== 'fixture')
        return reply(401, { error: 'Login required' });
      if (body.code !== code) return reply(401, { error: 'Verification failed' });
      response.setHeader('Set-Cookie', [staffCookie + '=owner' + attrs, challenge + '=' + attrs + '; Max-Age=0']);
      return reply(200, { csrf });
    }
    if (path === '/staff/logout' && request.headers['x-staff-csrf'] === csrf) {
      response.setHeader('Set-Cookie', staffCookie + '=' + attrs + '; Max-Age=0');
      return reply(200, { signed_out: true });
    }
    if (path === '/staff/kb/bulk-approve' && body.mode === 'preview') {
      if (role !== 'owner' || request.headers['x-staff-csrf'] !== csrf)
        return reply(403, { error: 'Permission denied' });
      return reply(200, { to_approve: 1, unknown: ['fixture.unknown-rule'], already_approved: ['vedic.yogas.harsha'], preview: 'fixture-preview' });
    }
    return reply(404, {});
  });
  await new Promise<void>((resolve, reject) => {
    upstream.once('error', reject);
    upstream.listen(3217, '127.0.0.1', resolve);
  });
});

test.afterAll(async () => {
  upstream?.closeAllConnections();
  if (upstream) await new Promise<void>(resolve => upstream.close(() => resolve()));
});

async function staffSession(page: Page, role: 'owner' | 'admin' | 'tester' | 'stale') {
  // Playwright derives Secure from the URL when adding a host-only cookie.
  await page.context().addCookies([{ name: staffCookie, value: role, url: adminOrigin.replace('http:', 'https:'),
    httpOnly: true, sameSite: 'Strict' }]);
}

async function submitCredentials(page: Page, value = password) {
  await page.getByLabel('Email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Password', { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

const screens = [
  ['signin', '/'], ['signin-totp', '/'], ['dashboard', '/dashboard'],
  ['users', '/users'], ['users-drawer', '/users', 'Asha'],
  ['inspector', '/inspector', '', 'full'], ['kb', '/kb'], ['kb-entry', '/kb/KB-214'],
  ['brands', '/brands', '', 'full'], ['brands-edit', '/brands', 'OnePlus'],
  ['ask', '/ask', '', 'full'], ['flags', '/flags', '', 'full'], ['audit', '/audit', '', 'full'],
  ['kb-bulk-preview', '/kb'],
] as const;

for (const theme of ['light'] as const) {
  for (const [screen, route, opener, full] of screens) {
    test(`Admin ${screen} EN ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      if (route !== '/') await staffSession(page, 'owner');
      if (screen === 'flags') await mockFlags(page, 'owner');
      await page.goto(route);
      if (screen === 'signin-totp') {
        await submitCredentials(page);
        await expect(page.getByLabel('Authenticator code')).toBeVisible();
      }
      if (screen === 'flags') await expect(page.getByRole('switch', { name: 'module.western' })).toBeVisible();
      if (screen === 'kb-bulk-preview') {
        await page.getByRole('button', { name: 'Approve rules from list' }).click();
        await page.getByLabel('Upload a .txt file of rule IDs').setInputFiles({
          name: 'fixture-rules.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('vedic.yogas.harsha\nnumerology.pythagorean.soul-urge\nfixture.unknown-rule'),
        });
        await page.getByRole('button', { name: 'Preview', exact: true }).click();
        await expect(page.getByText('Rules to approve 1')).toBeVisible();
        await expect(page.getByText('Unknown IDs fixture.unknown-rule')).toBeVisible();
        await expect(page.getByText('Already approved vedic.yogas.harsha')).toBeVisible();
      }
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (opener) {
        await page.getByRole('button', { name: opener }).click();
        await expect(page.getByRole('dialog', { name: opener })).toBeVisible();
      }
      const prefix = `artifacts/screens/S14/admin-v1-${screen}`;
      await page.screenshot({ path: `${prefix}-${theme}.png` });
      if (full) await page.screenshot({ path: `${prefix}-full-${theme}.png`, fullPage: true });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `${prefix}-390x844-light.png`, scale: 'css' });
      if (opener) {
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    });
  }
}

test('car placement technical details require an owner or admin', async ({ page }) => {
  const technical = page.getByText('Cars · Technical details', { exact: true });
  await staffSession(page, 'tester');
  await page.goto('/brands');
  await expect(technical).toHaveCount(0);
  await expect(page.getByText('Uttara Phalguni', { exact: true })).toHaveCount(0);
  await staffSession(page, 'admin');
  await page.goto('/brands');
  await technical.click();
  const toyota = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Toyota', exact: true }) });
  await expect(toyota).toContainText('Uttara Phalguni');
  await expect(toyota.getByRole('cell', { name: '2', exact: true })).toBeVisible();
});

test('guards operational routes on the server and rejects a stale cookie', async ({ page }) => {
  for (const route of ['/dashboard', '/users', '/inspector', '/ask', '/kb', '/kb/KB-214', '/flags', '/brands', '/audit']) {
    await page.goto(route);
    await expect(page).toHaveURL(adminOrigin + '/');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  }
  await staffSession(page, 'stale');
  await page.goto('/dashboard');
  await expect(page).toHaveURL(adminOrigin + '/');
});

test('signs in through the staff proxy on a separate upstream host, handles generic failures and signs out', async ({ page }) => {
  await page.goto('/');
  const wrongPassword = randomBytes(24).toString('hex');
  await submitCredentials(page, wrongPassword);
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Sign-in failed');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('');
  const foreign = await page.request.post('/staff/login', { headers: { Origin: 'https://web.example.test' }, data: {} });
  expect(foreign.status()).toBe(403);
  await submitCredentials(page);
  const field = page.getByLabel('Authenticator code');
  await field.fill(code.replace(/^./, digit => String((Number(digit) + 1) % 10)));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Verification failed');
  await expect(field).toHaveValue('');
  await field.fill(code);
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page).toHaveURL(adminOrigin + '/dashboard');
  await expect(page.getByText('owner', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(adminOrigin + '/');
  await page.goto('/dashboard');
  await expect(page).toHaveURL(adminOrigin + '/');
});

test('a non-owner has no bulk action', async ({ page }) => {
  await staffSession(page, 'admin');
  await page.goto('/kb');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve rules from list' })).toHaveCount(0);
});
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
    if (url.pathname === '/staff/flags/request' && request.method() === 'POST') {
      if (role !== 'tester' || request.headers()['x-staff-csrf'] !== csrf) return route.fulfill({ status: 403 });
      return route.fulfill({ json: { status: 'recorded' } });
    }
    if (url.pathname.startsWith('/staff/')) return route.abort();
    return route.continue();
  });
  return writes;
}

for (const role of ['owner', 'admin', 'tester'] as const) {
  test(`Feature flag access for ${role}`, async ({ page }) => {
    await staffSession(page, role);
    const writes = await mockFlags(page, role);
    await page.goto('/flags');
    await expect(page.getByRole('switch', { name: 'module.numerology' })).toBeChecked();
    await expect(page.getByText('Placidus')).toBeVisible();
    const western = page.getByRole('switch', { name: 'module.western' });
    await expect(western).not.toBeChecked();

    if (role === 'tester') {
      await western.click();
      const dialog = page.getByRole('dialog', { name: 'Confirm flag change' });
      const request = page.waitForResponse(response => new URL(response.url()).pathname === '/staff/flags/request');
      await dialog.getByRole('button', { name: 'Request change' }).click();
      expect((await request).ok()).toBe(true);
      await expect(dialog).toHaveCount(0);
      await expect(western).not.toBeChecked();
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
    const numerology = page.getByRole('switch', { name: 'module.numerology' });
    await numerology.click();
    await dialog.getByRole('button', { name: 'Confirm change' }).click();
    await expect(numerology).not.toBeChecked();
    expect(writes).toEqual([
      { environment: 'development', key: 'module.western', value: true },
      { environment: 'development', key: 'module.numerology', value: false },
    ]);
  });
}

test('Production confirmation requires an owner approval ID', async ({ page }) => {
  await staffSession(page, 'admin');
  const writes = await mockFlags(page, 'admin', 'production');
  await page.goto('/flags');
  await page.getByRole('switch', { name: 'module.western' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm flag change' });
  const confirm = dialog.getByRole('button', { name: 'Confirm change' });
  await expect(confirm).toBeDisabled();
  expect(writes).toEqual([]);
  await dialog.getByLabel('Owner approval').fill('fixture-approval');
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{
    environment: 'production', key: 'module.western', value: true, approval: 'fixture-approval',
  }]);
});

const operations = [
  ['/native', 'Kannada and Hindi review', ['Key', 'English', 'Draft', 'Screen', 'Status'], 'ಆನ್'],
  ['/remedies', 'Practices review', ['Entry', 'Practice', 'Checks', 'Status'], 'Water a plant'],
  ['/notifications', 'Notifications', ['Type', 'Template (EN)', 'Languages', 'Status'], 'HI missing'],
  ['/payments', 'Payments (test mode)', ['When', 'User', 'Item', 'Amount', 'Status'], 'test-payment'],
  ['/requests', 'Data requests', ['Opened', 'User', 'Type', 'Due', 'Status'], 'Preparing'],
  ['/staff', 'Staff & roles', ['Staff', 'Role', '2FA', 'Last active'], 'test-staff'],
] as const;

for (const [route, name, columns, value] of operations) {
  test(`Admin ${name} light at 390 × 844`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await staffSession(page, 'owner');
    await page.goto(route);
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader')).toHaveText([...columns]);
    await expect(page.getByRole('cell', { name: value })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(route.slice(1) + '-390x844-light.png'), scale: 'css' });
  });
}

test('Admin native review renders Kannada and Hindi without fallback and keeps the loaded queue offline', async ({ page, context }) => {
  await staffSession(page, 'owner');
  await page.goto('/native?lang=kn');
  await expect(page.getByRole('heading', { name: 'ಕನ್ನಡ ಮತ್ತು ಹಿಂದಿ ಪರಿಶೀಲನೆ' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'ಆನ್' })).toBeVisible();
  await page.goto('/native?lang=hi');
  await expect(page.getByRole('heading', { name: 'कन्नड़ और हिंदी समीक्षा' })).toBeVisible();
  await page.getByRole('button', { name: 'admin.opsOn' }).click();
  await expect(page.getByRole('button', { name: 'चयनित को मंज़ूरी दें' })).toBeEnabled();
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'ऑफ़लाइन' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'ಆನ್' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'चयनित को मंज़ूरी दें' })).toBeDisabled();
});

test('Admin live payment control is disabled for the owner and hidden for an admin', async ({ page }) => {
  await staffSession(page, 'owner');
  await page.goto('/payments');
  await expect(page.getByRole('button', { name: 'Live payments', exact: true })).toBeDisabled();
  await staffSession(page, 'admin');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Live payments', exact: true })).toHaveCount(0);
});

test('Admin Inspector refreshes for profiles created by the synthetic consumer session', async ({ page, context }) => {
  test.setTimeout(120000);
  const origin = 'http://127.0.0.1:3215';
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    await test.step('Start the local consumer API', async () => {
      const signal = AbortSignal.timeout(25_000);
      await Promise.race([
        once(child.stdout, 'data', { signal }),
        once(child, 'exit', { signal }).then(() => { throw new Error('Consumer test server stopped before sign-in'); }),
      ]);
    });
    const post = async (path: string, data: object) => {
      return test.step('POST /consumer/' + path, async () => {
        const response = await context.request.post(origin + '/consumer/' + path, {
          headers: { origin, connection: 'close' }, data, timeout: 12_000,
        });
        expect(response.ok(), path + ' returned ' + response.status()).toBe(true);
        return response.json();
      });
    };
    const credentials = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const otp = await post('otp/request', credentials);
    expect(otp.test_code).toMatch(/^\d{6}$/);
    await post('otp/verify', { ...credentials, code: otp.test_code });
    const placeResponse = await context.request.get(origin + '/consumer/places?q=Bengaluru', { timeout: 12_000 });
    expect(placeResponse.ok()).toBe(true);
    const [place] = await placeResponse.json();
    const asha = await post('profiles', {
      display_name: 'Asha', relation: 'other', adult_permission: true, local_date: '1999-01-20',
      local_time: '14:00', time_precision: 'known', place_id: place.id,
    });
    const unknown = await post('profiles', {
      display_name: 'Meera', relation: 'other', adult_permission: true, local_date: '2001-12-21',
      time_precision: 'unknown', place_id: place.id,
    });
    expect(asha.id).toBeTruthy();
    expect(unknown.id).toBeTruthy();
    inspectorProfiles = [asha, unknown];
    await page.goto('/');
    await submitCredentials(page);
    await expect(page.getByLabel('Authenticator code')).toBeVisible();
    await page.getByLabel('Authenticator code').fill(code);
    await page.getByRole('button', { name: 'Verify and continue' }).click();
    await expect(page).toHaveURL(adminOrigin + '/dashboard');
    await page.goto('/inspector');
    await expect(page.getByText('Asha · Taurus')).toBeVisible();
    await post('profiles/' + unknown.id + '/switch', {});
    await page.getByRole('combobox', { name: /^Profile/ }).selectOption(unknown.id, { timeout: 10_000 });
    await expect(page.getByText('Meera · time unavailable')).toBeVisible();
    await expect(page.getByText('Asha · Taurus')).toHaveCount(0);
    await expect(page.getByText('Add birth time')).toBeVisible();
  } finally {
    inspectorProfiles = [];
    child.stdin.end();
    if (child.exitCode === null && child.signalCode === null) {
      try {
        await once(child, 'exit', { signal: AbortSignal.timeout(12_000) });
      } catch {
        child.kill();
      }
    }
  }
});
