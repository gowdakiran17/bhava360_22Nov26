import { renderToStaticMarkup } from 'react-dom/server';
import { chartDivisionCatalogue, dashaCatalogue } from '@bhava360/i18n';
import { describe, expect, it, vi } from 'vitest';
import { resolveBirth } from '../../../../../packages/core/src';
import { buildDasha } from '../../../../api/src/consumer/dasha';
import { liveDasha } from './display';
import { Dasha } from './dasha';
import { dashaSample, finerPeriods, subPeriods, today } from './sample';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe('Dasha sample views', () => {
  it('shows six main periods, the frozen Now card and the local reminder', () => {
    const html = renderToStaticMarkup(<Dasha view="timeline" locale="en" preserveLocale sample={dashaSample('en')} />);
    expect(html.match(/class="dasha-bar"/g)).toHaveLength(6);
    expect(html).toContain('3 Dec 2026');
    expect(html).toContain('/chart/dasha/events?lang=en');
    expect(html).toContain('/chart/dasha/period?lang=en');
    expect(html).toContain('href="/chart?lang=en" aria-current="page"');
    expect(html).toContain('role="switch" aria-checked="true"');
  });

  it('renders nine sub-periods, without technical details and no form', () => {
    const html = renderToStaticMarkup(<Dasha view="period" locale="en" sample={dashaSample('en')} />);
    expect(html.match(/class="dasha-bar"/g)).toHaveLength(9);
    expect(html).toContain('Jupiter–Mars');
    expect(html).not.toContain('Admin only');
    expect(html).not.toMatch(/Vimshottari|<form/);
  });

  it('keeps the frozen sub-periods contiguous and Mars–Rahu current', () => {
    expect(finerPeriods).toHaveLength(9);
    for (const periods of [subPeriods, finerPeriods]) {
      periods.slice(1).forEach(([, start], index) => expect(start).toBe(periods[index][2]));
    }
    expect(finerPeriods.find(([, start, end]) => start <= today && today < end)?.[0]).toBe('rahu');
  });

  it('renders the four fixed event associations and a comparison', () => {
    const html = renderToStaticMarkup(<Dasha view="events" locale="en" sample={dashaSample('en')} />);
    expect(html.match(/class="dasha-row dasha-event"/g)).toHaveLength(4);
    expect(html.match(/in Jupiter–Mercury/g)).toHaveLength(2);
    expect(html).toContain('in Jupiter–Venus');
    expect(html).toContain('in Jupiter–Moon');
    expect(html).toContain(dashaCatalogue('en').compareCopy);
    expect(html).not.toMatch(/\bsoon\b/i);
  });

  it.each(['kn', 'hi'] as const)('uses the complete %s draft catalogue', locale => {
    const copy = dashaCatalogue(locale);
    expect(Object.keys(copy).sort()).toEqual(Object.keys(dashaCatalogue('en')).sort());
    expect(renderToStaticMarkup(<Dasha view="events" locale={locale} sample={dashaSample(locale)} />)).toContain(copy.eventsIntro);
  });
});

it.each(['en', 'kn', 'hi'] as const)('keeps dates for every major period when wording is absent in %s', async locale => {
  const timeZone = 'Asia/Kolkata';
  const dto = await buildDasha({
    id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known',
  }, locale, new Set(), true, 'production', null, new Date('2026-12-03T04:10:00Z'));
  const display = liveDasha(dto, locale)!;
  const main = display.main;
  expect(display.sub.find(period => period.id === display.nextId)?.lord).toBe(dto.feed?.nextSub?.lord);
  expect(display.nextId).toBe('sub-' + Date.parse(dto.feed!.nextSub!.startUtc));
  expect(main).toHaveLength(dto.feed!.mainPeriods.length);
  expect(main.every(p => p.note.includes(' – ') && p.wording === null)).toBe(true);
  expect(Object.values(chartDivisionCatalogue(locale)).every(text => text.trim())).toBe(true);
});


describe.each(['en', 'kn', 'hi'] as const)('Dasha systems in %s', locale => {
  it.each(['vimshottari', 'yogini', 'chara'] as const)('renders the %s selector and projects localized periods', async system => {
    const timeZone = 'Asia/Kolkata';
    const profile = {
      id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
      birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
    };
    const now = new Date('2020-12-03T04:10:00Z');
    const dto = await buildDasha(profile, locale, new Set(), true, 'test', null, now, undefined, system);
    const display = liveDasha(dto, locale)!;
    const c = dashaCatalogue(locale);
    const html = renderToStaticMarkup(<Dasha view="timeline" locale={locale} system={system} />);
    for (const label of [c.dashaSystemVimshottari, c.dashaSystemYogini, c.dashaSystemChara, c.dashaSystemAshtottari])
      expect(html).toContain(label);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).not.toMatch(/class="chip"[^>]* disabled=""/);
    expect(display.main.find(p => p.current)?.note).toContain(' – ');
    expect(display.overview.text).toBeTruthy();
    if (system === 'chara') {
      const period = dto.feed!.mainPeriods.find(p => p.startUtc === dto.feed!.main?.start)!;
      expect('years' in period && typeof period.years).toBe('number');
      if ('years' in period && typeof period.years === 'number') {
        const years = new Intl.NumberFormat(locale, { style: 'unit', unit: 'year' }).format(period.years);
        expect(display.main.find(p => p.current)?.note).toContain(years);
      }
      expect(display.sub).toHaveLength(0);
    } else {
      expect(display.sub.find(p => p.current)?.note).toContain(' – ');
    }
    if (system === 'yogini') expect(display.overview.text).toBe(display.main.find(p => p.current)?.wording);

    const current = dto.feed!.main!;
    for (const [instant, expected] of [
      [Date.parse(current.start as string) + 86400000, c.dashaSystemJunctionRecent],
      [Date.parse(current.end as string) - 86400000, c.dashaSystemJunction],
      [(Date.parse(current.start as string) + Date.parse(current.end as string)) / 2, undefined],
    ] as const) {
      expect(liveDasha({ ...dto, instantUtc: new Date(instant).toISOString() }, locale)?.junction).toBe(expected);
    }
  });
});
