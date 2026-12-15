import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Button, Card, Chip } from '@bhava360/ui';
import { FlowHero, type LabelledTone } from './flow';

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
  missingTime?: boolean;
  mars?: Band | null;
  ideas?: string[];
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
  const total = Object.keys(result.bands).length;
  const empty = !total && !result.aiLine && !result.overview && !result.western?.some(Boolean)
    && !result.numerology && !result.mars && !result.ideas?.length;
  return <>
    <FlowHero locale={locale} eyebrow={total === 8 ? c.matchEight : c.moreCompatibility} heading={result.lead ?? result.title}
      tone={result.tone} label={result.tone ? labels[result.tone] : undefined}>
      {result.overview && <p>{result.overview}</p>}
      {result.missingTime && !total
        ? <p>{c.compatBirthTimeNeeded.replace('{pair}', () => result.title)}</p>
        : empty && <p>{c.compatReadingsEmpty}</p>}
      {!empty && <Button variant="ghost" onClick={onShare}>{c.homeV14Share}</Button>}
    </FlowHero>
    {total > 0 && <div className="cf-chips">
      {(Object.keys(counts) as LabelledTone[]).map(tone =>
        <span key={tone} className="cf-pill" data-tone={tone}>
          {countStrings[tone].replace('{n}', number.format(counts[tone]))}
        </span>)}
    </div>}
    {(Object.keys(matchFactors) as MatchFactor[]).map(factor => {
      const band = result.bands[factor];
      if (!band) return null;
      const title = c[matchFactors[factor]];
      const detail = factor === 'gana' || factor === 'nadi';
      return <Card key={factor}>
        <div className="cf-row">
          <div>
            <h2>{detail ? <button className="cf-row-button" onClick={() => onBand(factor)}>{title}</button> : title}</h2>
            {band.summary && <p>{band.summary}</p>}
          </div>
          {band && <span className="cf-pill" data-tone={band.tone}>{labels[band.tone]}</span>}
        </div>
      </Card>;
    })}
    {result.mars && <Card title={c.compatMars}>
      <span className="cf-pill" data-tone={result.mars.tone}>{labels[result.mars.tone]}</span>
      {result.mars.summary && <p>{result.mars.summary}</p>}
    </Card>}
    {result.aiLine && <aside className="cf-ai"><AIBadge label={c.aiBadge} /><p>{result.aiLine}</p></aside>}
    {result.western?.some(Boolean) && <Card title={c.compatWesternHeading}>
      {result.western.map((text, index) => text &&
        <p key={index}>{[c.compatSun, c.compatMoon, c.compatVenus][index]} · {text}</p>)}
    </Card>}
    {result.numerology && <Card title={c.compatLifePair}><p>{result.numerology}</p></Card>}
    {!!result.ideas?.length && <Card title={c.compatHelp}>
      <ul className="cf-list">{result.ideas.map(text => <li key={text}>{text}</li>)}</ul>
    </Card>}
    <small className="cf-muted">{c.matchReflect}</small>
  </>;
}

export function MatchBand({ locale, result, factor, back }: {
  locale: Locale; result: MatchResult; factor: 'gana' | 'nadi'; back: () => void;
}) {
  const c = catalogue(locale);
  const nadi = factor === 'nadi';
  const band = result.bands[factor];
  if (!band) return <Card><p>{c.compatReadingsEmpty}</p><Button onClick={back}>{c.matchBack}</Button></Card>;
  const checks = [c.matchMoonCheck, c.matchBalanceCheck, c.matchHealthCheck];
  const ideas = nadi ? [c.matchHealthTalk, c.matchMonday, c.matchDoctor] : [c.matchDisagreement, c.matchQuiet, c.matchHobby];
  const list = (items: string[]) => <ul className="cf-list">{items.map(item => <li key={item}>{item}</li>)}</ul>;
  return <>
    <FlowHero locale={locale} eyebrow={nadi ? c.matchNadiPart : c.matchGanaPart}
      heading={nadi && result.sameNadi ? c.matchNadiLead : !nadi && result.ganaHeading ? result.ganaHeading : c[matchFactors[factor]]}
      tone={band?.tone} label={band && bandLabels(locale)[band.tone]}>
      <p>{(nadi && result.sameNadi ? c.matchNadiBody : !nadi && result.ganaDetail ? result.ganaDetail : band?.summary) ?? bandLabels(locale)[band.tone]}</p>
    </FlowHero>
    {nadi && <Card title={c.matchFamilyChecks}>{list(checks)}</Card>}
    <Card title={c.homeWhatMayHelp}>{list(ideas)}</Card>
    {nadi && <Button variant="ghost" onClick={back}>{c.matchBack}</Button>}
  </>;
}
