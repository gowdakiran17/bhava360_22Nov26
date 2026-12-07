import type { Page } from '@playwright/test';
import { catalogue, type Locale } from '../../packages/i18n/src';

export async function pickWork(page: Page, locale: Locale = 'en') {
  const copy = catalogue(locale);
  await page.getByRole('button', { name: new RegExp(copy.homeV14AreaWork.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&')) }).click();
  await page.getByRole('button', { name: copy.homeV14PickCta.replace('{count}', '1') }).click();
}

export async function seedWorkChoices(page: Page, ...profileIds: string[]) {
  await page.addInitScript(ids => {
    for (const id of ids) localStorage.setItem('bhava360.home.areas.' + id, JSON.stringify({ areas: ['work'], topics: [] }));
  }, profileIds);
}
