import { expect, it } from 'vitest';
import { homeWindows } from './home-precedence';

const at = (hours: number) => new Date(Date.UTC(2026, 11, 7, hours)).toISOString();
const range = (from: number, to: number) => ({ startUtc: at(from), endUtc: at(to) });
const chart = {
  ...range(6, 18), tara: 2, taraDirection: 'support', chandraDirection: 'support', chandrashtama: false,
} as const;
const rules = {
  daylight: range(6, 18), rahu: range(7, 8), vishti: [range(9, 10)], durmuhurta: [range(11, 12)],
  yamaganda: range(13, 14), gulika: range(15, 16), tithis: [{ ...range(0, 24), number: 2 }],
  segments: [chart], hora: [], choghadiya: [], hasBirthTime: true, newStart: false,
  affinity: () => 0, preferredLords: new Set(['sun']),
};

it('drops the hard exclusions and caps Yamaganda and Gulika', () => {
  const rows = homeWindows(rules);
  expect(rows.map(row => row.startUtc)).not.toEqual(expect.arrayContaining([at(7), at(9), at(11)]));
  expect(rows.filter(row => row.tone === 'Steady').map(row => row.startUtc)).toEqual([at(13), at(15)]);
  expect(rows.every(row => row.startUtc >= at(6) && row.endUtc <= at(18))).toBe(true);
  for (const number of [4, 9, 14, 19, 24, 29, 30]) {
    expect(homeWindows({ ...rules, newStart: true, tithis: [{ ...range(0, 24), number }] })).toEqual([]);
  }
});

it('requires both Moon checks for Supportive and treats Janma as Take care for new starts', () => {
  expect(homeWindows({ ...rules, newStart: true, segments: [{ ...chart, tara: 1 }] }).every(row => row.tone === 'Take care')).toBe(true);
  expect(homeWindows({ ...rules, segments: [{ ...chart, chandraDirection: 'neutral' }] }).every(row => row.tone === 'Steady')).toBe(true);
  expect(homeWindows({ ...rules, hasBirthTime: false }).every(row => row.tone === 'Steady')).toBe(true);
});

it('uses hora before choghadiya and both after area fit', () => {
  const timing = {
    ...rules, hora: [{ ...range(8, 9), lord: 'sun' }], choghadiya: [{ ...range(10, 11), label: 'amrit' }],
  };
  expect(homeWindows(timing)[0].startUtc).toBe(at(8));
  expect(homeWindows({ ...timing, hora: [] })[0].startUtc).toBe(at(10));
  expect(homeWindows({ ...timing, affinity: window => Number(window.startUtc === at(6)) })[0].startUtc).toBe(at(6));
});
