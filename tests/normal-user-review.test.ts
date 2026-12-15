import { describe, expect, it } from 'vitest';
import { calendarWindow, resolveBirth } from '../packages/core/src';
import { catalogue, dashaCatalogue } from '../packages/i18n/src';
import { buildAsk } from '../apps/api/src/consumer/ask';
import { buildChart } from '../apps/api/src/consumer/chart';
import { buildDasha } from '../apps/api/src/consumer/dasha';
import { buildPlanner, buildPlannerDates } from '../apps/api/src/consumer/planner';
import { livePlanner } from '../apps/web/app/planning/data';
import { steadyWindowLabel } from '../apps/web/app/planning/date-quality';
import { buildHome } from '../apps/api/src/consumer/home';
import { practicalDateWindows } from '../apps/api/src/consumer/date-windows';
import { timeRangeFormatter } from '../apps/web/lib/time-range';

const day = '2026-12-06';
const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timeZone, timePrecision: 'known' as const,
};
const window = (start: string, end: string, tone = 'Steady') => ({
  startLocal: day + 'T' + start + ':00+05:30', endLocal: day + 'T' + end + ':00+05:30',
  localized_tone: tone, user_text: tone,
});

describe('normal-user review', () => {
  it('merges contiguous windows only when their wording and tone agree, then drops short windows', () => {
    expect(practicalDateWindows([
      window('11:02', '11:03'), window('11:03', '11:20'),
      window('11:21', '11:24', 'Supportive'), window('11:24', '11:29'),
      window('13:00', '13:20', 'Supportive'),
    ])).toEqual([window('11:02', '11:20'), window('13:00', '13:20', 'Supportive')]);
  });

  it('shows the coming Home Week on Sunday while retaining ISO week bounds elsewhere', async () => {
    const home = await buildHome(asha, 'week', 'en', new Set(), true, 'test', day);
    expect(home).toMatchObject({ start: '2026-12-07', end: '2026-12-13' });
    expect(calendarWindow(day, 'week', timeZone).localStart).toBe('2026-11-30');
  });

  it.each(['en', 'kn', 'hi'] as const)('shows a localized next-day label in %s', locale => {
    const result = timeRangeFormatter(locale, timeZone)({ startUtc: '2026-12-05T17:05:00Z', endUtc: '2026-12-05T18:40:00Z' });
    expect(result).not.toMatch(/12\/5|12\/6|2026/);
    expect(result).toMatch(locale === 'en' ? /10:35.*12:10/ : /10:35.*12:10/);
    expect(result).toContain(catalogue(locale).timeRangeNextDay.replace('{range}', '').trim());
  });

  it.each(['kn', 'hi'] as const)('localizes the %s birth line and Dasha planets', async locale => {
    const args = [locale, new Set<string>(), true, 'test', day] as const;
    const [chart, dasha] = await Promise.all([buildChart(asha, ...args), buildDasha(asha, ...args)]);
    expect(chart.birthDate).toContain(locale === 'kn' ? 'ಜನವರಿ' : 'जनवरी');
    expect(chart.birthTime).toBe(locale === 'kn' ? 'ಮಧ್ಯಾಹ್ನ 2:00' : 'दोपहर 2:00');
    const planets = dashaCatalogue(locale);
    const lords = dasha.feed?.mainPeriods.map(period => period.lord);
    expect(lords).toEqual(expect.arrayContaining([planets.jupiter, planets.mars, planets.rahu]));
    expect(dasha.feed?.overview.aiLine).toBeNull();
  });

  it('uses Gulika’s displayed endpoints in its note', async () => {
    const c = catalogue('en');
    const data = await buildPlanner(asha, 'en', new Set(), true, 'test', day);
    expect(data.feed).not.toBeNull();
    const planner = livePlanner({ ...data, feed: data.feed! }, 'en', c);
    const gulika = planner.times.find(row => row.title === c.plannerAlsoGulika);
    expect(gulika?.time).toMatch(/3:01.PM.*4:26.PM/);
    expect(gulika?.note).toBe(c.planGulikaRangeNote.replace('{time}', gulika!.time));
    expect(gulika?.note).not.toContain('5:52');
  });

  it('builds activity-specific chips and grounds the steady date labels in usable time', async () => {
    const args = ['en', new Set<string>(), true, 'test', day] as const;
    const vehicle = await buildPlannerDates(asha, 'plannerVehicle', day, ...args);
    expect(vehicle.picks.length).toBeGreaterThan(0);
    for (const activity of ['plannerTravel', 'plannerProperty', 'plannerWork', 'plannerCeremony']) {
      const picks = await buildPlannerDates(asha, activity, day, ...args);
      expect(picks.picks).not.toEqual(vehicle.picks);
    }
    const c = catalogue('en');
    expect(steadyWindowLabel(c, 45 * 60_000)).toBe(c.datesCompactWindow);
    expect(steadyWindowLabel(c, 100 * 60_000)).toBe(c.datesLongerWindow);
  });

  it('answers the requested vehicle purchase date in plain wording', async () => {
    const answer = await buildAsk(asha, 'Is 14 Dec good to buy a car?', 'en', new Set(), true, 'test', day);
    expect(answer.timingDate).toBe('2026-12-14');
    expect(answer.feed?.text).toContain('14 December');
    expect(answer.feed?.text).toContain(catalogue('en').askActivityVehicle.toLowerCase());
    expect(answer.feed?.aiLine).toBeNull();
  });
});
