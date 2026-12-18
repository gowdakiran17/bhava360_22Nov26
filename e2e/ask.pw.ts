import { localizedDateTime } from '../apps/web/lib/time-range';
import { galleryOrigin } from './fixtures/gallery';
import { pickWork } from './fixtures/home-preferences';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { catalogue } from '../packages/i18n/src';
import { askDayQuestion } from '../apps/web/app/ask/prefill';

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
        await page.goto(galleryOrigin + `/dev/gallery/ask?lang=${locale}&view=${view}`);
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
        await page.screenshot({ scale: 'css', path: prefix + '-390x844.png' });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        expect(consumerRequests).toEqual([]);

        if (view === 'chat') {
          await page.goto(galleryOrigin + `/dev/gallery/ask?lang=${locale}&view=chat&why=1`);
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
  await page.goto(galleryOrigin + '/dev/gallery/ask?lang=en');
  const main = page.locator('main');
  const input = page.getByRole('textbox', { name: copy.askPlaceholder });
  await input.fill('Can I ask another question?');
  await input.press('Enter');
  await expect(page.locator('.ask-user-message')).toHaveCount(0);
  await page.getByRole('button', { name: copy.askCar, exact: true }).click();
  await expect(main).toHaveAttribute('data-view', 'chat');
  const reasons = page.locator('details');
  await expect(reasons).not.toHaveAttribute('open', '');
  await page.getByText(copy.askWhy, { exact: true }).click();
  await expect(reasons).toHaveAttribute('open', '');
  await expect(reasons.locator('li')).toHaveCount(5);
  await page.getByRole('button', { name: copy.askFollowDelivery, exact: true }).click();
  await expect(main).toHaveAttribute('data-view', 'stream');
  await expect(page.locator('.ask-user-message')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: copy.askStreamTitle })).toBeVisible();
  await page.getByRole('button', { name: copy.askStop }).first().click();
  await expect(main).toHaveAttribute('data-view', 'chat');
  await page.getByRole('button', { name: copy.askNewChat }).click();
  await expect(main).toHaveAttribute('data-view', 'empty');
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

const liveDir = 'artifacts/screens/LIVE-10';
test.beforeAll(async () => { await mkdir(liveDir, { recursive: true }); });

async function liveFixture(page: Page, {
  signedOut = false, ai = false, mismatch = false, hasTerms = false, waitForAnswer, limit = false,
}: {
  signedOut?: boolean;
  ai?: boolean;
  mismatch?: boolean;
  hasTerms?: boolean;
  waitForAnswer?: Promise<void>;
  limit?: boolean;
} = {}) {
  const profiles = ['Asha', 'Ravi'].map(display_name => ({
    id: display_name.toLowerCase(), display_name, iana_zone: 'Asia/Kolkata',
  }));
  let active = profiles[0].id;
  const writes: { path: string; body: unknown }[] = [];
  let answers = 0;
  const daily = () => ({ used: answers, limit: 5, resetAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString() });
  const terms = hasTerms ? [
    { purpose: 'terms', granted: true, version: 'fixture-v0', recorded_at: '2026-12-02T03:00:00Z' },
    { purpose: 'terms', granted: true, version: 'fixture-v1', recorded_at: '2026-12-03T03:00:00Z' },
  ] : [];
  const instantUtc = '2026-12-03T04:11:00.000Z';
  await page.route('**/consumer/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (signedOut) return route.fulfill({ status: 401, json: {} });
    if (path === '/consumer/session') return route.fulfill({ json: {
      active_profile_id: active, locale: 'en', expires: '2026-12-04T00:00:00Z',
    } });
    if (path === '/consumer/profiles') return route.fulfill({ json: profiles });
    if (path.endsWith('/switch')) {
      active = path.split('/')[3];
      return route.fulfill({ json: { active_profile_id: active } });
    }
    if (path === '/consumer/home') {
      const c = catalogue(new URL(request.url()).searchParams.get('lang') ?? 'en');
      return route.fulfill({ json: { profileId: active, localDate: '2026-12-07',
        feed: { askSuggestions: [c.askCar, c.askFrameRaise, c.askFrameCalm] } } });
    }
    if (path === '/consumer/panchang') return route.fulfill({ json: {
      profileId: active, localDate: '2026-12-03', timeZone: 'Asia/Kolkata', instantUtc,
      feed: { suits: catalogue('en').askTodayLead, aiLine: null },
    } });
    if (path === '/consumer/consents') {
      if (request.method() === 'POST') {
        writes.push({ path, body: request.postDataJSON() });
        ai = true;
      }
      return route.fulfill({ json: ai ? [
        ...terms, { purpose: 'ai', granted: true, version: 'fixture-v1', recorded_at: instantUtc },
      ] : terms });
    }
    if (path === '/consumer/ask/other-dates') return route.fulfill({ json: { profileId: active, otherDates: [{
      date: '2026-12-04', tone: catalogue('en').askPlainSupportive,
      window: { startUtc: '2026-12-04T01:03:00Z', endUtc: '2026-12-04T02:00:00Z' },
    }] } });
    if (path === '/consumer/ask/history') {
      if (request.method() === 'DELETE') return route.fulfill({ json: { profileId: active } });
      const row = { id: 'history-fixture', locale: 'en', body: catalogue('en').askCar, createdAt: instantUtc };
      const query = new URL(request.url()).searchParams;
      return route.fulfill({ json: query.has('thread')
        ? { profileId: active, messages: [{ ...row, speaker: 'user' }] }
        : { profileId: active, daily: daily(),
          questions: [{ ...row, threadId: 'thread-fixture' }] } });
    }
    if (path === '/consumer/feedback') {
      writes.push({ path, body: request.postDataJSON() });
      return route.fulfill({ json: { recorded: true } });
    }
    if (path === '/consumer/ask') {
      writes.push({ path, body: request.postDataJSON() });
      if (limit) return route.fulfill({ status: 429, json: {
        error: 'askLimit', daily: { used: 5, limit: 5, resetAt: '2026-12-06T18:30:00Z' },
      } });
      await waitForAnswer;
      if (mismatch) active = profiles[1].id;
      const text = 'You can compare collection times that leave room for the handover checks.';
      return route.fulfill({ json: {
        profileId: active, localDate: '2026-12-03', timeZone: 'Asia/Kolkata', instantUtc,
        threadId: 'thread-fixture', answerId: ++answers === 1 ? 'answer-fixture' : 'answer-fixture-' + answers, remaining: 5 - answers, daily: daily(), timingDate: '2026-12-14',
        feed: {
          title: catalogue('en').askTiming, text, aiLine: ai ? text : null,
          grounded: true, purchaseNote: true,
          sunriseUtc: '2026-12-14T01:03:00Z', sunsetUtc: '2026-12-14T12:25:00Z',
          windows: [
            { startUtc: '2026-12-14T01:03:00Z', endUtc: '2026-12-14T02:00:00Z', label: catalogue('en').askMorning },
            { startUtc: '2026-12-14T06:44:00Z', endUtc: '2026-12-14T07:41:00Z', label: catalogue('en').askMidday },
            { startUtc: '2026-12-14T09:35:00Z', endUtc: '2026-12-14T10:32:00Z', label: catalogue('en').askAfternoon },
          ],
          quiet: { startUtc: '2026-12-14T02:28:00Z', endUtc: '2026-12-14T03:54:00Z' },
        },
      } });
    }
    await route.fulfill({ status: 404, json: {} });
  });
  return writes;
}

for (const theme of ['light', 'dark'] as const) {
  test('live Ask on a ' + theme + ' phone keeps the empty, consent and chat layouts', async ({ page }) => {
    const c = catalogue('en');
    const writes = await liveFixture(page);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('/ask?lang=en');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('main')).toHaveAttribute('data-view', 'empty');
    await expect(page.getByText(/^Answers are written from Asha/)).toBeVisible();
    await expect(page.getByText(c.askChartProfile.replace('{name}', 'Asha'), { exact: true })).toBeVisible();
    await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-empty-390x844.png' });
    await page.getByRole('button', { name: c.askCar, exact: true }).click();
    const consent = page.getByRole('dialog', { name: c.askFrameConsentTitle });
    await expect(consent).toBeVisible();
    expect(writes).toEqual([]);
    await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-consent-390x844.png' });
    await consent.getByRole('button', { name: c.askFrameNotNow }).click();
    await expect(page.locator('main')).toHaveAttribute('data-view', 'chat');
    await expect(page.locator('.ask-answer .ask-sparkle')).toHaveCount(0);
    await expect(page.locator('.ask-answer h2')).toBeInViewport();
    await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-chat-390x844.png' });
    await page.getByRole('button', { name: c.askShowOtherDates }).click();
    const dateChip = page.locator('.ask-other-dates button');
    await expect(dateChip).toHaveCSS('border-radius', '999px');
    await dateChip.scrollIntoViewIfNeeded();
    await page.screenshot({ path: liveDir + '/audit-' + theme + '-dates.png' });
    await expect(page.locator('.ask-basis')).toHaveText(c.askPlainBasis);
    await expect(page.locator('.ask-why')).toHaveCount(0);
    expect(writes).toEqual([{ path: '/consumer/ask', body: { question: c.askCar, requestId: expect.any(String) } }]);
    await page.getByRole('button', { name: /Asha’s chart/ }).click();
    await page.getByRole('button', { name: 'Ravi', exact: true }).click();
    await expect(page.getByText(/^Answers are written from Ravi/)).toBeVisible();
    await expect(page.locator('.ask-user-message')).toHaveCount(0);
  });
}

for (const hasTerms of [false, true]) {
  test('live Ask saves AI-only consent before asking ' + (hasTerms ? 'with terms' : 'without terms'), async ({ page }) => {
    const c = catalogue('en');
    let release!: () => void;
    const waitForAnswer = new Promise<void>(resolve => { release = resolve; });
    const writes = await liveFixture(page, { hasTerms, waitForAnswer });
    await page.goto('/ask?lang=en');
    await page.getByRole('button', { name: c.askCar, exact: true }).click();
    await page.getByRole('button', { name: c.askFrameAgree }).click();
    try {
      await expect(page.locator('main')).toHaveAttribute('data-view', 'stream');
      await expect(page.locator('.ask-partial')).toHaveAttribute('aria-busy', 'true');
      await expect(page.locator('.ask-answer .ask-sparkle')).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.locator('.ask-answer .ask-sparkle')).toHaveText(c.aiBadge);
    expect(writes).toEqual([
      { path: '/consumer/consents', body: { consent_version: hasTerms ? 'fixture-v1' : 'ask-ai-v1', ai: true } },
      { path: '/consumer/ask', body: { question: c.askCar, requestId: expect.any(String) } },
    ]);
  });
}

test('live Ask shows sign-in after a 401 and ignores a response for another profile', async ({ page, context }) => {
  const signedOut = await context.newPage();
  await liveFixture(signedOut, { signedOut: true });
  await signedOut.goto('/ask?lang=en');
  await expect(signedOut.getByRole('link', { name: catalogue('en').signIn })).toBeVisible();
  await signedOut.close();

  await liveFixture(page, { ai: true, mismatch: true });
  await page.goto('/ask?lang=en');
  await page.getByRole('button', { name: catalogue('en').askCar, exact: true }).click();
  await expect(page.getByText(/^Answers are written from Ravi/)).toBeVisible();
  await expect(page.locator('.ask-answer')).toHaveCount(0);
});

const releasePlaceholder = /\b(?:coming soon|soon|more coming)\b|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu;
for (const locale of ['en', 'kn', 'hi'] as const) {
  test('live Ask has timing, actions and history without placeholders in ' + locale, async ({ page }) => {
    const copy = catalogue(locale);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined });
      Object.defineProperty(window, 'SpeechRecognition', { value: undefined });
    });
    const writes = await liveFixture(page, { ai: true });
    await page.goto('/ask?lang=' + locale);
    const main = page.locator('main');
    await expect(main).not.toContainText(releasePlaceholder);
    await page.getByRole('button', { name: copy.askCar, exact: true }).click();
    await expect(main).toHaveAttribute('data-view', 'chat');
    const card = page.locator('.ask-answer').first();
    await expect(card.locator('.ask-daybar i')).toHaveCount(4);
    await expect(card.locator('.ask-windows li')).toHaveCount(4);
    await card.getByRole('button', { name: copy.askShowOtherDates }).click();
    await expect(card.locator('.ask-other-dates li')).toHaveCount(1);
    await expect(main).not.toContainText(releasePlaceholder);
    const downloading = page.waitForEvent('download');
    await card.locator('.ask-calendar').click();
    expect((await downloading).suggestedFilename()).toBe('bhava360.ics');
    await card.getByRole('button', { name: copy.askSaveAnswer }).click();
    await expect(card.getByRole('status')).toHaveText(copy.askSaved);
    await card.getByRole('button', { name: copy.askUseful, exact: true }).click();
    await expect(card.getByRole('status')).toHaveText(copy.askFeedbackThanks);
    if (locale === 'en') {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await card.getByRole('button', { name: copy.askCopy, exact: true }).click();
      await expect(card.getByRole('status')).toHaveText(copy.askCopied);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('You can compare collection times');
      await card.getByRole('button', { name: copy.askRegenerate }).click();
      await expect(page.locator('.ask-answer:not(.ask-partial)')).toHaveCount(2);
      expect(writes.at(-1)).toEqual({ path: '/consumer/ask',
        body: { question: copy.askCar, requestId: expect.any(String), threadId: 'thread-fixture' } });
      await card.locator('.ask-other-dates button').click();
      await expect(page.locator('.ask-answer:not(.ask-partial)')).toHaveCount(3);
      expect(writes.at(-1)).toEqual({ path: '/consumer/ask',
        body: { question: copy.askCar + '\n' + askDayQuestion(locale, '2026-12-04'),
          threadId: 'thread-fixture', requestId: expect.any(String) } });
    }
    expect(writes).toContainEqual({ path: '/consumer/feedback',
      body: { threadId: 'thread-fixture', answerId: 'answer-fixture', category: 'ask-useful' } });
    await page.getByRole('button', { name: copy.askMenu }).click();
    const history = page.getByRole('dialog', { name: copy.askFrameHistory });
    await expect(history.getByText(copy.askFrameSaved)).toBeVisible();
    await expect(history).toContainText(localizedDateTime(locale, {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    })(new Date('2026-12-03T04:11:00Z')));
    await expect(history).not.toContainText('2026-12-03');
    if (locale !== 'en') await expect(history.getByText('English', { exact: true })).toBeVisible();
    if (locale === 'en') {
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-history-390x844.png' });
      }
    }
    await history.locator('.ask-history button').click();
    await expect(page.getByRole('dialog', { name: copy.askHistoryReadOnly })).not.toContainText(releasePlaceholder);
    await page.getByRole('dialog').getByRole('button', { name: copy.askHistory, exact: true }).click();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: copy.askFrameDelete }).click();
    await expect(page.getByText(copy.askHistoryEmpty)).toBeVisible();
  });
}

test('live Ask restores a cached conversation and other dates until New chat', async ({ page }) => {
  const c = catalogue('en');
  const writes = await liveFixture(page, { ai: true });
  await page.clock.setFixedTime(new Date('2026-12-03T06:30:00Z'));
  await page.context().addCookies([{
    name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1',
    path: '/', httpOnly: true, secure: true,
  }]);
  await page.goto('/ask?lang=en');
  await page.getByRole('button', { name: c.askCar, exact: true }).click();
  const answer = page.locator('.ask-answer');
  await answer.getByRole('button', { name: c.askShowOtherDates }).click();
  await expect(answer.locator('.ask-other-dates button')).toHaveCount(1);

  await page.reload();
  await expect(answer.locator('.ask-other-dates button')).toHaveCount(1);
  await page.context().setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: c.offlineTitle })).toBeVisible();
  await expect(answer).toBeVisible();
  await expect(page.getByRole('textbox')).toBeDisabled();
  await page.context().setOffline(false);
  expect(writes.filter(({ path }) => path === '/consumer/ask')).toHaveLength(1);
  await page.getByRole('button', { name: c.askNewChat }).click();
  await page.reload();
  await expect(page.locator('.ask-hero')).toBeVisible();
  await expect(page.locator('.ask-answer')).toHaveCount(0);
});

test('live Ask can dictate a draft and stop a pending reply', async ({ page }) => {
  const copy = catalogue('en');
  let release!: () => void;
  const waitForAnswer = new Promise<void>(resolve => { release = resolve; });
  await page.addInitScript((question: string) => {
    class Recognition {
      onresult?: (event: { results: { transcript: string }[][] }) => void;
      onend?: () => void;
      start() {
        queueMicrotask(() => {
          this.onresult?.({ results: [[{ transcript: question }]] });
          this.onend?.();
        });
      }
      abort() { this.onend?.(); }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Recognition });
  }, copy.askCareer);
  const writes = await liveFixture(page, { ai: true, waitForAnswer });
  try {
    await page.goto('/ask?lang=en');
    await page.getByRole('button', { name: copy.askSpeak }).click();
    const input = page.getByRole('textbox', { name: copy.askPlaceholder });
    await expect(input).toHaveValue(copy.askCareer);
    await input.press('Enter');
    await expect(page.locator('.ask-partial')).toHaveAttribute('aria-busy', 'true');
    await expect.poll(() => writes.length).toBe(1);
    await page.getByRole('button', { name: copy.askStop }).first().click();
    await expect(page.locator('main')).toHaveAttribute('data-view', 'empty');
  } finally {
    release();
  }
  await expect(page.locator('.ask-answer')).toHaveCount(0);
  const input = page.getByRole('textbox', { name: copy.askPlaceholder });
  await input.fill(copy.askCareer);
  await input.press('Enter');
  await expect(page.locator('.ask-answer:not(.ask-partial)')).toHaveCount(1);
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
});

test('the seeded profile renders real area timing through the API in all three languages', async ({ page, context }) => {
  test.setTimeout(120000);
  const origin = 'http://127.0.0.1:3215';
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test', AI_API_KEY: '', ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    const lines = createInterface({ input: child.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(child, 'exit').then(() => { throw new Error('Ask fixture exited before setup'); }),
    ]);
    const request = context.request;
    const write = async (path: string, data: object, method = 'POST') => {
      const res = await request.fetch(origin + '/consumer/' + path, {
        method, data: method === 'DELETE' ? undefined : data, headers: { origin },
      });
      expect(res.ok(), path + ' returned ' + res.status()).toBe(true);
      return res.json();
    };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const { test_code: code } = await write('otp/request', login);
    await write('otp/verify', { ...login, code });
    // This account and all its profiles belong to the disposable loopback fixture.
    const [seeded] = await (await request.get(origin + '/consumer/profiles')).json();
    await write('profiles/' + seeded.id, {}, 'DELETE');
    const [place] = await (await request.get(origin + '/consumer/places?q=Bengaluru')).json();
    const asha = await write('profiles', {
      display_name: 'Asha', local_date: '1999-01-20', local_time: '14:00',
      place_id: place.id, time_precision: 'known', relation: 'other', adult_permission: true,
    });
    await write('profiles/' + asha.id + '/switch', {});
    const [chennai] = await (await request.get(origin + '/consumer/places?q=Chennai')).json();
    const dev = await write('profiles', {
      display_name: 'Dev', local_date: '1995-01-05',
      place_id: chennai.id, time_precision: 'unknown', relation: 'other', adult_permission: true,
    });
    const c = catalogue('en');

    await page.goto('/practices?lang=en&date=2026-12-07');
    await expect(page.getByRole('heading', { name: c.practiceTitle })).toBeVisible();
    await expect(page.getByRole('heading', { name: c.practiceMonday })).toBeVisible();
    await expect(page.locator('.practice-content .frame-rows > *')).toHaveCount(5);
    const chant = page.locator('.practice-content .frame-rows button').filter({ hasText: c.practiceMantra });
    await expect(chant).toBeVisible();
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-practices-390x844.png' });
      await chant.click();
      await expect(page.getByRole('heading', { name: c.practiceMantra, level: 1, exact: true })).toBeVisible();
      await expect(page.getByText(c.festivalsWhen, { exact: true })).toBeVisible();
      await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-practice-detail-390x844.png' });
      await page.getByRole('button', { name: c.askBack }).click();
      await page.getByRole('button', { name: c.panTue }).click();
      await expect(page.getByText(c.practiceUpcoming.replace('{day}', c.practiceTuesday))).toBeVisible();
      await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-practices-tuesday-390x844.png' });
      await page.getByRole('button', { name: c.practiceSeeMonday }).click();
    }
    await context.setOffline(true);
    await expect(page.getByRole('status')).toContainText(c.offlineTitle);
    await expect(chant).toBeVisible();
    await context.setOffline(false);
    await write('profiles/' + dev.id + '/switch', {});
    // A full navigation after the out-of-band fixture switch loads the new device state.
    await page.evaluate(() => localStorage.clear());
    const unknown = await context.newPage();
    await unknown.goto('/practices?lang=en&date=2026-12-07');
    await expect(unknown.getByRole('link', { name: c.homeV13AddTime })).toBeVisible();
    await unknown.goto('/ask?lang=en&date=2026-12-07');
    await expect(unknown.getByRole('link', { name: c.homeV13AddTime })).toBeVisible();
    await expect(unknown.getByText(/^Answers are written from Dev/)).toBeVisible();
    await unknown.close();
    await write('profiles/' + asha.id + '/switch', {});
    await page.evaluate(() => localStorage.clear());
    for (const locale of ['kn', 'hi'] as const) {
      const copy = catalogue(locale);
      await page.goto('/practices?date=2026-12-07&lang=' + locale);
      await expect(page.getByRole('heading', { name: copy.practiceMonday })).toBeVisible();
    }

    for (const locale of ['en', 'kn', 'hi'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('/practices?date=2026-12-10&lang=' + locale);
        await expect(page.getByRole('heading', { name: catalogue(locale).homeV14WeekdayThu })).toBeVisible();
        const cards = page.locator('.practice-content .frame-rows > button');
        await expect(cards).toHaveCount(5);
        await expect(cards.nth(1)).toContainText('11');
        await expect(cards.nth(2)).toContainText({
          en: /skip it if you are unwell/, kn: /ಅಸ್ವಸ್ಥರಾಗಿದ್ದರೆ/, hi: /अस्वस्थ/,
        }[locale]);
      }
    }
    const input = page.getByRole('textbox', { name: c.askPlaceholder });
    const asks: string[] = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/consumer/ask' && request.method() === 'POST')
        asks.push(request.postDataJSON().question);
    });
    await page.route(url => url.pathname === '/consumer/planner', route => {
      const url = new URL(route.request().url());
      url.searchParams.set('date', '2026-12-06');
      return route.continue({ url: url.href });
    });
    await page.goto('/?lang=en');
    await pickWork(page);
    const suggestion = page.locator('#home-ask .ask-prompt').first();
    await expect(suggestion).toBeVisible({ timeout: 30000 });
    const prefill = (await suggestion.innerText()).replace(/\s*[›>]\s*$/, '').trim();
    await suggestion.click();
    await expect(input).toHaveValue(prefill);
    await expect(page).not.toHaveURL(/question=/);
    await page.reload();
    await expect(input).toHaveValue('');
    await page.goBack();
    await page.goForward();
    await expect(input).toHaveValue('');
    await page.goto('/planning?lang=en');
    await page.getByRole('button', { name: c.plannerAskVehicle }).click();
    await expect(input).toHaveValue(c.plannerAskVehicle);
    const futureDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(Date.now() + 2 * 86400000));
    await page.goto('/planning?lang=en&date=' + futureDay);
    await expect(page.locator('.plan-day-ask')).toBeVisible();
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.locator('.plan-day-ask').scrollIntoViewIfNeeded();
      await page.screenshot({ path: liveDir + '/audit-' + theme + '-planning-day.png' });
    }
    await page.locator('.plan-day-ask').click();
    await expect(input).toHaveValue(askDayQuestion('en', futureDay));
    expect(asks).toEqual([]);

    for (const locale of ['en', 'kn', 'hi'] as const) {
      const copy = catalogue(locale);
      await page.goto('/ask?date=2026-12-14&lang=' + locale);
      await expect(page.locator('.ask-hero')).not.toContainText(releasePlaceholder);
      await expect(page.getByRole('heading', { name: copy.askFrameHeadline })).toBeVisible();
      const field = page.getByRole('textbox', { name: copy.askPlaceholder });
      await field.fill(copy.askStarterCareer);
      await field.press('Enter');
      const consent = page.getByRole('dialog', { name: copy.askFrameConsentTitle });
      await expect(consent).not.toContainText(releasePlaceholder);
      await consent.getByRole('button', { name: copy.askFrameNotNow }).click();
      await expect(page.locator('.ask-daylight span')).toHaveCount(2);
      await expect(page.locator('.ask-windows li').first()).toBeVisible();
      if (locale === 'en') {
        const card = page.locator('.ask-answer');
        await card.getByRole('button', { name: copy.askShowOtherDates }).click();
        await expect(card.locator('.ask-other-dates, section p')).not.toHaveCount(0);
      }
      await expect(page.locator('main')).not.toContainText(releasePlaceholder);
      await page.getByRole('button', { name: copy.askMenu }).click();
      await expect(page.getByRole('dialog', { name: copy.askFrameHistory }).locator('.ask-history li').first()).toBeVisible();
      await expect(page.getByRole('dialog')).not.toContainText(releasePlaceholder);
    }
    // The local API allows three sends per two seconds. Let the language checks age
    // out of that window before comparing the two answer bodies in this session.
    await new Promise(resolve => setTimeout(resolve, 2_100));
    await page.goto('/ask?lang=en');
    for (const [question, text] of [
      ['Is this a good month to look for a new job?', c.askCareerMonth],
      ['How can I save more money this year?', c.askMoneyYear],
    ]) {
      await page.getByRole('textbox').fill(question);
      await page.getByRole('textbox').press('Enter');
      const consent = page.getByRole('dialog', { name: c.askFrameConsentTitle });
      if (question.startsWith('Is')) await consent.getByRole('button', { name: c.askFrameNotNow }).click();
      await expect(page.locator('.ask-answer').last()).toContainText(text);
      await expect(page.locator('.ask-answer').last().locator('.ask-windows li')).toHaveCount(0);
    }
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.screenshot({ path: liveDir + '/audit-' + theme + '-answer.png' });
    }
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});

for (const locale of ['en', 'kn', 'hi'] as const) {
  test('Ask suggestions fit at 360 and 412 px in ' + locale, async ({ page }) => {
    const c = catalogue(locale);
    const writes = await liveFixture(page, { ai: true });
    await page.goto('/ask?lang=' + locale);
    const rows = page.locator('.ask-frame-sections .frame-rows');
    for (const width of [360, 412]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(rows.getByRole('button')).toHaveCount(3);
      expect(await rows.evaluate(el => el.scrollWidth)).toBe(await rows.evaluate(el => el.clientWidth));
    }
    await rows.getByRole('button', { name: c.askFrameRaise }).click();
    await expect(page.locator('.ask-answer:not(.ask-partial)')).toBeVisible();
    expect(writes).toEqual([{ path: '/consumer/ask', body: { question: c.askFrameRaise, requestId: expect.any(String) } }]);
  });
}

test.describe('daily Ask quota', () => {
  test.use({ timezoneId: 'UTC', locale: 'en-US' });

  for (const theme of ['light', 'dark'] as const) {
    test('daily 429 updates the counter and shows a named reset sheet in ' + theme, async ({ page }) => {
      const c = catalogue('en');
      // IST midnight is 6:30 p.m. in this browser's UTC time zone.
      await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 390, height: 844 });
      await liveFixture(page, { ai: true, limit: true });
      await page.goto('/ask?lang=en');
      await page.getByRole('textbox').fill(c.askStarterCareer);
      await expect(page.getByRole('textbox')).toHaveValue(c.askStarterCareer);
      await page.screenshot({ path: liveDir + '/audit-' + theme + '-draft.png' });
      await page.getByRole('button', { name: c.homeAskSend }).click();
      const sheet = page.getByRole('dialog', { name: c.askDailyLimitTitle.replace('{count}', '5') });
      await expect(sheet).toContainText(/6 December.*6:30.*PM UTC/);
      await page.screenshot({ scale: 'css', path: liveDir + '/audit-' + theme + '-limit.png' });
      await sheet.getByRole('button', { name: c.closeSheet }).click();
      await expect(page.locator('.ask-footer')).toHaveText(c.askDailyRemaining.replace('{count}', '0'));
    });
  }
});

test('native-language Ask renders sensitive topics without an AI badge', async ({ page }) => {
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const c = catalogue(locale);
    await liveFixture(page, { ai: true });
    await page.route('**/consumer/ask?*', route => route.fulfill({ json: {
      profileId: 'asha', instantUtc: '2026-12-07T03:22:00Z', timeZone: 'Asia/Kolkata',
      threadId: null, answerId: null, remaining: 4,
      feed: { boundary: 'health', text: c.askFrameHealth },
    } }));
    await page.goto('/ask?lang=' + locale);
    await page.getByRole('textbox').fill('Will my health problem go away?');
    await page.getByRole('textbox').press('Enter');
    const title = page.getByRole('heading', { name: c.askFrameBoundary });
    await expect(title).toBeVisible();
    await expect(page.getByRole('button', { name: c.askFrameAppointment })).toBeVisible();
    await expect(page.getByRole('button', { name: c.askFrameCalmTimes })).toBeVisible();
    await expect(page.getByText(c.askFrameTeleManas)).toBeVisible();
    await expect(page.locator('.ask-sparkle')).toHaveCount(0);
    if (locale === 'en') {
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await page.screenshot({ scale: 'css', path: liveDir + '/' + theme + '-boundary-390x844.png' });
      }
    }
    await page.unrouteAll();
  }
});
