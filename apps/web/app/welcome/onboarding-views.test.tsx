import { createElement } from 'react';
import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FirstLook, OnboardingConsent, onboardingCopy } from './onboarding-views';

describe('onboarding views', () => {
  it.each(['en', 'kn', 'hi'] as const)('has onboarding copy for %s', locale => {
    const en = catalogue('en');
    const localized = catalogue(locale);
    const keys = Object.keys(en).filter(key => key.startsWith('fig.onboarding.')) as (keyof typeof en)[];
    expect(keys.length).toBeGreaterThan(50);
    for (const key of keys) {
      expect(localized[key]).toBeTruthy();
      expect(localized[key]).not.toMatch(/TODO-native-review|%|✦|\b(?:score|gemstone|lucky)\b/i);
    }
  });

  it('shows the synthetic first-look sections in order', () => {
    const t = onboardingCopy('en');
    const html = renderToStaticMarkup(createElement(FirstLook, {
      locale: 'en', back: '/welcome', next: '/signin', save: true,
      data: {
        birth: 'Asha · 20 Jan 1999 · 2:00 PM · Bengaluru',
        rising: 'Taurus', star: 'Shatabhisha', period: 'Jupiter period · to Jan 2030',
        risingNote: t('first-look.2'), starNote: t('first-look.4'), periodNote: t('first-look.5'),
        unknownTime: false,
      },
    }));
    const headings = ['Your first look', 'Your rising sign', 'Your Moon’s star', 'Your life right now', 'Save my chart'];
    let offset = -1;
    for (const heading of headings) {
      const next = html.indexOf(heading);
      expect(next).toBeGreaterThan(offset);
      offset = next;
    }
  });

  it('requires consent before continuing', () => {
    const html = renderToStaticMarkup(createElement(OnboardingConsent, {
      locale: 'en', back: '/signin', pending: false, onSubmit: () => {},
    }));
    expect(html).toContain('Before we start');
    expect(html).toContain('Agree and continue');
    expect(html).toContain('disabled=""');
    expect(html.match(/role="switch"/g)).toHaveLength(3);
  });
});
