import { describe, expect, it } from 'vitest';
import { catalogue } from '../../../packages/i18n/src';
import { auditAreas, dashboardCounts, mapAuditRows, mapOperationRows, operationFeeds } from './operations-data';
import { operationLayouts } from './operations-view';
import { operationScreens } from './operations-routes';
import { allowed, reads } from '../../api/src/staff/policy';

describe('Admin operations display', () => {
  it('scopes the native queue by language and retains the translated proposal', () => {
    const rows = mapOperationRows('native', [
      { id: 'kn-test', locale: 'kn', i18n_key: 'admin.opsOn', state: 'pending', proposal: 'ಆನ್' },
      { id: 'hi-test', locale: 'hi', i18n_key: 'admin.opsOn', state: 'approved', proposal: 'चालू' },
    ], 'en', 'hi');
    expect(rows.map(row => row.cells)).toEqual([['admin.opsOn', 'On', 'चालू', 'admin', 'Approved']]);
  });

  it('keeps separate remedy options and respects scoped response copy', () => {
    const rows = mapOperationRows('remedies', [
      { entry: 'fixture', key: 'main', remedy: { user_text: { en: 'Water a plant' } } },
      { entry: 'fixture', key: 'second', text: 'ಸಸ್ಯಕ್ಕೆ ನೀರು ಹಾಕಿ' },
    ], 'en');
    expect(rows.map(row => row.id)).toEqual(['fixture/main', 'fixture/second']);
    expect(rows[0]?.cells).toEqual(['fixture', 'Water a plant', 'Free · optional · no claims', '—']);
    expect(rows[1]?.cells[1]).toBe('ಸಸ್ಯಕ್ಕೆ ನೀರು ಹಾಕಿ');
  });

  it('shows missing notification translations and never substitutes another language', () => {
    const [row] = mapOperationRows('notifications', [
      { id: 'fixture', template_key: 'morning', translations: { en: 'Today may suit {goodFor}.', kn: 'ಕರಡು' } },
    ], 'en');
    expect(row?.cells).toEqual(['morning', 'Today may suit {goodFor}.', 'EN · KN', 'HI missing']);
  });

  it('preserves unknown test payment columns and handles the test-only envelope', () => {
    expect(mapOperationRows('payments', { mode: 'test', items: [] }, 'en')).toEqual([]);
    expect(mapOperationRows('payments', [{ id: 'test-payment', status: 'paid' }], 'en')[0]?.cells)
      .toEqual(['—', '—', 'test-payment', '—', 'Paid']);
    expect(allowed('payments/live', 'admin')).toBe(false);
  });

  it('maps only the fields exposed by the data request queue', () => {
    const [row] = mapOperationRows('requests', [{ id: 'fixture', kind: 'delete', status: 'completed', due_at: '2026-12-07T23:00:00Z' }], 'en');
    expect(row?.cells).toEqual(['—', '—', 'Delete', expect.stringMatching(/8 Dec/), 'Done']);
  });

  it('renders staff enrollment with missing activity and gates the staff feed', () => {
    const rows = mapOperationRows('staff', [{ id: 'opaque', role: 'tester', enrolled: false }], 'en');
    expect(rows[0]?.cells).toEqual(['opaque', 'tester', 'Off', '—']);
    expect(allowed('staff/role', 'tester')).toBe(false);
  });

  it('keeps unknown dashboard metrics distinct from zero', () => {
    expect(dashboardCounts({ kb_states: [], native_pending: [] })).toEqual({
      active: undefined, questions: undefined, waiting: 0, pending: false, errors: undefined,
    });
    expect(dashboardCounts({ kb_states: [{ state: 'in_review', count: 3 }] }).waiting).toBe(3);
  });

  it('categorizes audit actions using the staff action identifier', () => {
    expect(mapAuditRows([{ role: 'owner', action: 'kb/transition' }], 'en')).toEqual([
      { area: 'auditKb', cells: ['—', 'owner', 'KB', 'kb/transition'] },
    ]);
  });

  it.each(operationScreens)('%s has three catalogues and a GET feed', screen => {
    const layout = operationLayouts[screen];
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const copy = catalogue(locale);
      for (const key of [layout.title, layout.subtitle, ...layout.columns, ...auditAreas.map(area => `admin.${area}` as const)])
        expect(copy[key]).toBeTruthy();
    }
    expect(reads.has(operationFeeds[screen]) || operationFeeds[screen] === 'staff/role').toBe(true);
  });
});
