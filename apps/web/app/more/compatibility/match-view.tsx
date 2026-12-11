import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Button, Card, Chip } from '@bhava360/ui';
import { FlowHero, PendingSection, type LabelledTone } from './flow';

export const matchFactors = {
  varna: 'matchVarna', vashya: 'matchVashya', tara: 'matchTara', yoni: 'matchYoni',
  'graha-maitri': 'matchMaitri', gana: 'matchGana', bhakoot: 'matchBhakoot', nadi: 'matchNadi',
} as const;
export type MatchFactor = keyof typeof matchFactors;
export type Band = { tone: LabelledTone; summary?: string | null };
type Person = { id: string; name: string };
export type MatchResult = {
  title: string;
  lead?: string;
  overview?: string | null;
  tone?: LabelledTone;
  aiLine?: string | null;
  bands: Partial<Record<MatchFactor, Band>>;
  western?: (string | null)[] | null;
  numerology?: string | null;
  ganaDetail?: string;
  ganaHeading?: string | null;
  sameNadi?: boolean;
};

export function MatchPicker({ locale, people, first, second, onFirst, onSecond, onAdd, disabled }: {
  locale: Locale; people: Person[]; first?: string; second?: string;
  onFirst: (id: string) => void; onSecond: (id: string) => void; onAdd: () => void; disabled?: boolean;
}) {
  const c = catalogue(locale);
  return <>
    <h1 className="sr-only">{c.moreCompatibility}</h1>
    <p>{c.matchIntro}</p>
    <fieldset className="cf-pick">
      <legend className="cf-eyebrow">{c.matchFirst}</legend>
      <div className="cf-chips">
        {people.filter(person => person.id !== second).map(person => <Chip
          key={person.id} selected={person.id === first} disabled={disabled}
          onClick={() => onFirst(person.id)}>{person.name}</Chip>)}
      </div>
    </fieldset>
    <fieldset className="cf-pick">
      <legend className="cf-eyebrow">{c.matchSecond}</legend>
      <div className="cf-chips">
        {people.filter(person => person.id !== first).map(person => <Chip
          key={person.id} selected={person.id === second} disabled={disabled}
          onClick={() => onSecond(person.id)}>{person.name}</Chip>)}
        <Chip disabled={disabled} onClick={onAdd}>{c.matchNew}</Chip>
      </div>
    </fieldset>
    <Card title={c.matchKnow}><p>{c.matchGuide}</p></Card>
  </>;
}

export function bandLabels(locale: Locale): Record<LabelledTone, string> {
  const c = catalogue(locale);
  return { Supportive: c.matchEasy, Steady: c.matchWorkable, 'Take care': c.compatCare };
}

export function MatchResults({ locale, result, onBand, onShare }: {
  locale: Locale; result: MatchResult; onBand: (factor: 'gana' | 'nadi') => void; onShare: () => void;
}) {
  const c = catalogue(locale);
  const labels = bandLabels(locale);
  const counts = { Supportive: 0, Steady: 0, 'Take care': 0 };
  for (const band of Object.values(result.bands)) counts[band.tone]++;
  const countStrings = { Supportive: c.matchEasyCount, Steady: c.matchWorkCount, 'Take care': c.matchCareCount };
  const number = new Intl.NumberFormat(locale);
  return <>
    <FlowHero locale={locale} eyebrow={c.matchEight} heading={result.lead ?? result.title}
      tone={result.tone} label={result.tone ? labels[result.tone] : undefined}>
      <p>{result.overview ?? c.comingSoon}</p>
      <Button variant="ghost" onClick={onShare}>{c.homeV14Share}</Button>
    </FlowHero>
    {!!Object.keys(result.bands).length && <div className="cf-chips">
      {(Object.keys(counts) as LabelledTone[]).map(tone =>
        <span key={tone} className="cf-pill" data-tone={tone}>
          {countStrings[tone].replace('{n}', number.format(counts[tone]))}
        </span>)}
    </div>}
    {(Object.keys(matchFactors) as MatchFactor[]).map(factor => {
      const band = result.bands[factor];
      const title = c[matchFactors[factor]];
      const detail = factor === 'gana' || factor === 'nadi';
      return <Card key={factor}>
        <div className="cf-row">
          <div>
            <h2>{detail ? <button className="cf-row-button" onClick={() => onBand(factor)}>{title}</button> : title}</h2>
            <p>{band?.summary ?? c.comingSoon}</p>
          </div>
          {band && <span className="cf-pill" data-tone={band.tone}>{labels[band.tone]}</span>}
        </div>
      </Card>;
    })}
    {result.aiLine
      ? <aside className="cf-ai"><AIBadge label={c.aiBadge} /><p>{result.aiLine}</p></aside>
      : <PendingSection title={c.compatHelp} locale={locale} />}
    {result.western?.some(Boolean)
      ? <Card title={c.compatWesternHeading}>{result.western.map((text, index) =>
        <p key={index}>{[c.compatSun, c.compatMoon, c.compatVenus][index]} · {text ?? c.comingSoon}</p>)}</Card>
      : <PendingSection title={c.compatWesternHeading} locale={locale} />}
    {result.numerology ? <Card title={c.compatLifePair}><p>{result.numerology}</p></Card>
      : <PendingSection title={c.compatLifePair} locale={locale} />}
    <small className="cf-muted">{c.matchReflect}</small>
  </>;
}

export function MatchBand({ locale, result, factor, back }: {
  locale: Locale; result: MatchResult; factor: 'gana' | 'nadi'; back: () => void;
}) {
  const c = catalogue(locale);
  const nadi = factor === 'nadi';
  const band = result.bands[factor];
  const checks = [c.matchMoonCheck, c.matchBalanceCheck, c.matchHealthCheck];
  const ideas = nadi ? [c.matchHealthTalk, c.matchMonday, c.matchDoctor] : [c.matchDisagreement, c.matchQuiet, c.matchHobby];
  const list = (items: string[]) => <ul className="cf-list">{items.map(item => <li key={item}>{item}</li>)}</ul>;
  return <>
    <FlowHero locale={locale} eyebrow={nadi ? c.matchNadiPart : c.matchGanaPart}
      heading={nadi && result.sameNadi ? c.matchNadiLead : !nadi && result.ganaHeading ? result.ganaHeading : c[matchFactors[factor]]}
      tone={band?.tone} label={band && bandLabels(locale)[band.tone]}>
      <p>{(nadi && result.sameNadi ? c.matchNadiBody : !nadi && result.ganaDetail ? result.ganaDetail : band?.summary) ?? c.comingSoon}</p>
    </FlowHero>
    {nadi && <Card title={c.matchFamilyChecks}>{list(checks)}</Card>}
    <Card title={c.homeWhatMayHelp}>{list(ideas)}</Card>
    {nadi && <Button variant="ghost" onClick={back}>{c.matchBack}</Button>}
  </>;
}
