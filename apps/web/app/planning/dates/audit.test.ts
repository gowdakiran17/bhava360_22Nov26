import { expect, it } from 'vitest';
import { groupDates, rankDates } from './live-results';
import { localizedDateInput } from './range-values';

it('ranks supportive dates first, then prefers the longest merged usable windows', () => {
  const window = (day: string, start: string, end: string, tone = 'Steady') => ({
    startLocal: `2026-12-${day}T${start}:00+05:30`,
    endLocal: `2026-12-${day}T${end}:00+05:30`,
    localized_tone: tone,
    user_text: 'This window may give you time.',
  });
  const grouped = groupDates([
    window('06', '09:00', '09:30'),
    window('06', '09:30', '10:30'),
    window('07', '09:00', '10:00'),
    window('08', '09:00', '09:20', 'Supportive'),
    window('09', '09:00', '16:00', 'Take care'),
    { ...window('10', '09:00', '16:00', 'ಎಚ್ಚರಿಕೆ'), keepFree: 'ಈ ಸಮಯವನ್ನು ಬಿಡಬಹುದು.' },
  ]);
  const ranked = rankDates(grouped.get('2026-12')!.values(), 'Supportive', 'Take care');
  expect(ranked.map(result => result.day.date)).toEqual(['2026-12-08', '2026-12-06', '2026-12-07']);
  expect(ranked[1].window.endLocal).toContain('10:30');
  const tones: Record<string, string> = { '2026-12-06': 'Take care', '2026-12-07': 'Supportive' };
  expect(rankDates(grouped.get('2026-12')!.values(), 'Supportive', 'Take care',
    date => tones[date]).map(result => result.day.date)).toEqual(['2026-12-07', '2026-12-08']);
});

it.each(['en', 'kn', 'hi'])('round-trips the localized civil date in %s', locale => {
  const input = localizedDateInput(locale, { day: 'DD', month: 'MM', year: 'YYYY' });
  expect(input.format).toBe('DD/MM/YYYY');
  expect(input.parse(input.display('2028-02-29'))).toBe('2028-02-29');
  expect(input.parse('29/02/2027')).toBeNull();
  expect(input.parse('12/31/2026')).toBeNull();
});
