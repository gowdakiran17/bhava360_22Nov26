import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSaved, clearSaved, listSaved, removeSaved, savedChangeEvent } from './store';

describe('device-local saved items', () => {
  const data = new Map<string, string>();
  const dispatchEvent = vi.fn();
  beforeEach(() => {
    data.clear();
    dispatchEvent.mockClear();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
      dispatchEvent,
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('caps each kind, replaces matching IDs and keeps other profiles independent', () => {
    for (let index = 0; index <= 100; index++) addSaved('name', 'asha', { id: String(index), title: 'Meera' });
    addSaved('name', 'asha', { id: '100', title: 'Ravi' });
    addSaved('name', 'ravi', { id: '100', title: 'Dev' });
    addSaved('report', 'asha', { id: 'report', title: 'Asha' });
    expect(listSaved('name', 'asha')).toHaveLength(100);
    expect(listSaved('name', 'asha')[0]).toEqual({ id: '100', title: 'Ravi' });
    expect(listSaved('name', 'asha').some(item => item.id === '0')).toBe(false);
    expect(removeSaved('name', 'asha', '100')).toBe(true);
    expect(listSaved('report', 'asha')).toHaveLength(1);
    expect(clearSaved('asha')).toBe(true);
    expect(listSaved('report', 'asha')).toEqual([]);
    expect(listSaved('name', 'ravi')).toEqual([{ id: '100', title: 'Dev' }]);
    expect(dispatchEvent.mock.lastCall?.[0]).toMatchObject({ type: savedChangeEvent, detail: { profileId: 'asha' } });
  });

  it('notifies subscribers when another tab changes a profile’s store', async () => {
    const events = new EventTarget();
    vi.stubGlobal('window', { addEventListener: events.addEventListener.bind(events), dispatchEvent });
    vi.resetModules();
    await import('./store');
    events.dispatchEvent(Object.assign(new Event('storage'), { key: 'bhava360:saved:asha' }));
    events.dispatchEvent(Object.assign(new Event('storage'), { key: 'different-setting' }));
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent.mock.lastCall?.[0]).toMatchObject({ type: savedChangeEvent, detail: { profileId: 'asha' } });
  });

  it('handles invalid or outdated saved data', () => {
    data.set('bhava360:saved:asha', '{');
    expect(listSaved('answer', 'asha')).toEqual([]);
    data.set('bhava360:saved:asha', JSON.stringify({ version: 2, items: { answer: [{}] } }));
    expect(listSaved('answer', 'asha')).toEqual([]);
  });
});
