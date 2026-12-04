'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { CompatibilityView, type CompatibilityContent } from './compatibility-view';
import { Gana } from './gana';
import { checks, ideas, pair, western, type SampleProfile } from './sample';

export function SampleCompatibility({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const labels = { natural: c.compatNatural, good: c.compatGood, care: c.compatCare };
  const person = (profile: SampleProfile) => ({
    id: profile.id,
    name: c[profile.name],
    initial: profile.initial,
    birth: c[profile.birth],
    moon: c[profile.moon],
    mars: { title: c[profile.mars], summary: c[profile.marsSummary] },
    life: { title: c[profile.life], path: profile.path, reduction: profile.id === 'ravi' ? c.compatLifeReduction : undefined },
  });
  const content: CompatibilityContent = {
    people: [person(pair[0]), person(pair[1])],
    title: c.compatPair,
    systems: c.compatSystems,
    ask: c.compatAskPair,
    askQuestion: c.compatAskQuestion,
    technicalSummary: c.compatTechnicalSummary,
    glance: {
      title: c.compatMatch,
      overview: c.compatOverview,
      note: c.compatBandNote,
      ai: true,
      chips: [
        { tone: 'natural', label: c.compatValuesFamily },
        { tone: 'natural', label: c.compatEnergy },
        { tone: 'good', label: c.compatFriendlyThinking },
        { tone: 'care', label: c.compatPaceCare },
      ],
    },
    checks: checks.map(({ title, name, summary, band }) => ({
      title: c[title], eyebrow: c[name], summary: c[summary],
      band: { tone: band, label: labels[band] }, gana: name === 'compatGana',
    })),
    mars: { together: c.compatMarsTogether, band: { tone: 'natural', label: c.compatBalanced } },
    western: western.map(({ name, signs, summary, band }) => ({
      title: c[name], signs: [c[signs[0]], c[signs[1]]], summary: c[summary],
      band: { tone: band, label: band === 'good' ? c.compatFriendly : c.compatLively },
    })),
    sunNote: c.compatSunNote,
    life: { title: c.compatBuilderCarer, summary: c.compatLifeSummary, band: { tone: 'natural', label: c.compatNatural } },
    ideas: ideas.map(({ icon, title, summary }) => ({ icon, title: c[title], summary: c[summary] })),
  };
  return <CompatibilityView locale={locale} content={content} gana={(onAction) => <Gana c={c} onAction={onAction} />} />;
}
