import { calendarDate } from '@bhava360/core';
import { kbJson } from '@bhava360/core/kb-json';
import { numerology } from '@bhava360/engine-numerology';
import { catalogue, decisionsPremiumCatalogue, type Locale } from '@bhava360/i18n';
import { invalid } from './common';
import type { HomeProfile } from './home';

export type DecisionKind = 'mobile' | 'vehicle';
export type DecisionBand = 'supportive' | 'steady' | 'take-care';
const bandLabels = { supportive: 'supportive', steady: 'steady', 'take-care': 'takeCare' } as const;
type Reason = 'Compound' | 'Repeat' | 'Varied' | 'Absent' | 'BirthdayFit' | 'LifeFit'
  | 'RulerSupport' | 'RulerSteady' | 'RulerCare';
export type NumberResult = { band: DecisionBand; label: string; reasons: string[] } | { message: string };
export type DecisionResponse = {
  profileId: string;
  feed: { access: 'off' | 'review' | 'enabled' };
  results?: NumberResult[];
};
type Relation = 'friendly' | 'neutral' | 'challenging';
const rulerReasons = {
  friendly: 'RulerSupport', neutral: 'RulerSteady', challenging: 'RulerCare',
} satisfies Record<Relation, Reason>;
type Resources = {
  'numerology/ank-jyotish/compatibility.yaml': { cells: Record<number, Relation[]> };
  'numerology/chaldean/compounds.yaml': { original_editorial_themes: Record<number, string> };
};

const dateRoot = (total: number) => total === 0 ? 0 : 1 + (total - 1) % 9;

function digitsFor(kind: DecisionKind, value: unknown) {
  if (typeof value !== 'string' || value.length > 24) return invalid();
  const text = value.trim();
  if (kind === 'mobile' && /^[0-9 -]+$/.test(text)) {
    const digits = text.replace(/[ -]/g, '');
    if (digits.length === 10) return digits;
  }
  if (kind === 'vehicle') {
    const registration = text.toUpperCase().replace(/[ -]/g, '');
    if (/^[0-9]{4}$/.test(registration)) return registration;
    const match = /^(?:[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}|[0-9]{2}BH)[0-9]{4}(?:[A-Z]{1,2})?$/.exec(registration);
    if (match) return registration.match(/[0-9]{4}(?=[A-Z]*$)/)![0];
  }
  return invalid();
}

export function buildDecisions(profile: Pick<HomeProfile, 'id' | 'birthInstantUtc' | 'timeZone'> & { birthZone?: string },
  enabled: boolean, environment: string, body?: Record<string, unknown>, locale: Locale = 'en'): DecisionResponse {
  const access = !enabled ? 'off' : environment === 'test' ? 'enabled' : 'review';
  const meta: DecisionResponse = { profileId: profile.id, feed: { access } };
  if (!body || access !== 'enabled') return meta;
  const { kind, entries, profileId } = body;
  if (profileId !== profile.id || (kind !== 'mobile' && kind !== 'vehicle')
    || !Array.isArray(entries) || entries.length < 1 || entries.length > 3) return invalid();

  const birthDate = calendarDate({ instantUtc: profile.birthInstantUtc, timeZone: profile.birthZone ?? profile.timeZone });
  const { metrics } = numerology.computeFacts({ birthDate, system: 'ank-jyotish' }).admin;
  const { resources } = kbJson<{ resources: Resources }>('admin/numerology');
  const matrix = resources['numerology/ank-jyotish/compatibility.yaml'].cells;
  const compounds = resources['numerology/chaldean/compounds.yaml'].original_editorial_themes;

  const c = catalogue(locale);
  const copy = decisionsPremiumCatalogue(locale);
  const results = entries.map((entry): NumberResult => {
    const digits = [...digitsFor(kind, entry)].map(Number);
    const total = digits.reduce((sum, digit) => sum + digit, 0);
    const root = dateRoot(total);
    const birth = metrics.moolank.value;
    const life = metrics.bhagyank.value;
    if (!root || !birth || !life) return { message: copy.dpLimited };

    const reasons: Reason[] = [];
    // The total and its compound interpretation count as one channel.
    if (Object.hasOwn(compounds, total)) reasons.push('Compound');
    const observed = new Set(digits);
    reasons.push(observed.size < digits.length ? 'Repeat' : 'Varied');
    if (kind === 'mobile' && Array.from({ length: 10 }, (_, index) => index).some(digit => !observed.has(digit)))
      reasons.push('Absent');

    const relation = matrix[birth]?.[root - 1];
    if (!relation) return { message: copy.dpLimited };
    if (root === birth) reasons.push('BirthdayFit');
    else {
      reasons.push(rulerReasons[relation]);
      if (root === life) reasons.push('LifeFit');
    }
    if (reasons.length < 3) return { message: copy.dpLimited };
    const supports = root === birth || (kind === 'mobile' && root === life) || relation === 'friendly';
    const caution = relation === 'challenging';
    const band = supports === caution ? 'steady' : supports ? 'supportive' : 'take-care';
    return { band, label: c[bandLabels[band]], reasons: reasons.map(reason => copy[`dp${reason}`]) };
  });
  return { ...meta, results };
}
