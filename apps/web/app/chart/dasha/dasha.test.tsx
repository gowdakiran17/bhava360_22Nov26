import { renderToStaticMarkup } from 'react-dom/server';
import { dashaCatalogue } from '@bhava360/i18n';
import { describe, expect, it } from 'vitest';
import { Dasha } from './dasha';
import { dashaSample, finerPeriods, subPeriods, today } from './sample';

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

  it('renders nine sub-periods, with method details gated and no form', () => {
    const html = renderToStaticMarkup(<Dasha view="period" locale="en" sample={dashaSample('en')} />);
    expect(html.match(/class="dasha-bar"/g)).toHaveLength(9);
    expect(html).toContain('Jupiter–Mars');
    expect(html).toContain('Admin only');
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
