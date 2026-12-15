import { expect, it } from 'vitest';
import { kbJson } from '@bhava360/core/kb-json';
import { buildDates } from './dates';

const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata',
  latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z',
  timePrecision: 'known' as const,
};

it('keeps every activity tied to its KB profile, participant count and release gate', async () => {
  const kb = kbJson('admin/vedic');
  const profiles: Record<string, string> = kb.resources['vedic/muhurta/selection.yaml'].activity_profiles;
  expect(Object.keys(profiles)).toHaveLength(16);
  for (const [activity, id] of Object.entries(profiles)) {
    expect(id).toBe('vedic.muhurta.' + activity);
    expect(kb.rules[id].rule.activity_profile.required_people).toBe(activity === 'marriage' ? 2 : 1);
    const query = { activity, from: '2026-12-10', to: '2026-12-11' };
    const blocked = await buildDates(asha, query, 'en', new Set(), true, 'production', null);
    expect(blocked.feed?.windows).toEqual([]);
    if (activity === 'marriage') continue;
    const result = await buildDates(asha, query, 'en', new Set(), true, 'test', null);
    expect(result.activity).toBe(activity);
    expect(result.feed?.windows).toBeInstanceOf(Array);
    expect(JSON.stringify(result)).not.toMatch(/vedic\.muhurta|rule_key|weight_class/);
  }
}, 90000);
