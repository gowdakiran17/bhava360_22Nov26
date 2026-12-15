'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import type { BabyNameCheckDTO } from '../../../../api/src/consumer/baby-names';
import { Action, Mandala, Note } from './chrome';
import { useSoundLabel } from './sound-labels';
import { format, type Copy } from './copy';

export type CheckedName = { name: string; check: NonNullable<BabyNameCheckDTO['check']> };
type Report = CheckedName['check']['report'];
type Pairing = NonNullable<Report['numbers']['lifePathPairing']>;

function planet(c: Copy, value: string) {
  return c[('chart' + value.charAt(0).toUpperCase() + value.slice(1)) as keyof Copy] ?? value;
}

function toneText(c: Copy, tone: Pairing['tone']) {
  return { supportive: c.rptNumSupportive, steady: c.rptNumSteady, care: c.rptNumCare }[tone];
}

function soundText(c: Copy, vedic: Report['vedic']) {
  if (!vedic) return c.namesCheckSoundUnavailable;
  if (vedic.namePada && !vedic.sameStar) return c.rptAnotherStar;
  if (vedic.soundAlike && vedic.sameStar) return c.rptSoundAlike;
  return vedic.match === 'exact' ? c.rptExact : vedic.match === 'star' ? vedic.timeKnown ? c.rptSameStar : c.rptStarFit.replace('{star}', vedic.star)
    : vedic.match === 'sign' ? c.rptSameMoon : c.rptDifferent;
}

function SoundTag({ c, vedic }: { c: Copy; vedic: Report['vedic'] }) {
  if (!vedic) return null;
  return <span className="rpt-tag" data-tone="steady">{soundText(c, vedic)}</span>;
}

function ToneTag({ c, pairing }: { c: Copy; pairing: Pairing | null }) {
  if (!pairing) return null;
  return <span className="rpt-tag" data-tone={pairing.tone}>
    {toneText(c, pairing.tone)}
  </span>;
}

function master(number: number | null): number is 11 | 22 | 33 {
  return number === 11 || number === 22 || number === 33;
}
function masterLine(c: Copy, nameNumber: number | null, childNumber: number | null) {
  if (master(nameNumber)) return format(c.rptMasterName, { n: nameNumber });
  return master(childNumber) ? format(c.rptMasterChild, { n: childNumber }) : null;
}

export function NameReportSummary({ locale, value, onOpen }: {
  locale: Locale; value: CheckedName; onOpen: () => void;
}) {
  const c = catalogue(locale);
  const soundLabel = useSoundLabel();
  const { vedic, numbers } = value.check.report;
  const pada = vedic?.namePada;
  return <section className="names-panel rpt-summary" aria-label={c.rptTitle}>
    <div className="rpt-summary-head">
      <strong className="display">{value.name}</strong>
      <a href="#name-report" onClick={event => { event.preventDefault(); onOpen(); }}>{c.rptRead}</a>
    </div>
    {value.check.checkedAs && <p className="rpt-checked-as">{format(c.namesCheckSpelling, { name: value.check.checkedAs })}</p>}
    <div className="rpt-summary-row">
      <GlyphIcon name="moon" size={17} />
      <span>{pada ? format(vedic?.soundAlike ? c.rptNameSoundsLike : c.rptFromPada, {
        sound: soundLabel(pada.sound), pada: pada.pada, n: pada.pada, star: pada.star, name: value.name,
      }) : soundText(c, vedic)}</span>
      <SoundTag c={c} vedic={vedic} />
    </div>
    <div className="rpt-summary-row">
      <b className="rpt-hash" aria-hidden="true">#</b>
      <span>{numbers.expression.value != null && numbers.lifePath.value != null
        ? format(c.rptNumberSummary, { name: numbers.expression.value, life: numbers.lifePath.value })
        : c.rptUnavailable}</span>
      <ToneTag c={c} pairing={numbers.lifePathPairing} />
    </div>
    {numbers.lifePathPairing?.masterPending && <p className="rpt-checked-as">
      {masterLine(c, numbers.expression.value, numbers.lifePath.value)}
    </p>}
  </section>;
}

function steps(values: number[]) {
  return values.map((value, i) => i === 0 ? String(value) :
    `${String(values[i - 1]).split('').join(' + ')} = ${value}`).join(' → ');
}

function shortSteps(values: number[]) {
  return values.join(' → ');
}

function NumberBox({ value, label, foot, primary = false, labelFirst = false }: {
  value: number | null; label: string; foot?: string; primary?: boolean; labelFirst?: boolean;
}) {
  return <div className="rpt-box" data-primary={primary || undefined}>
    {labelFirst && <span>{label}</span>}
    <b className="display">{value ?? '—'}</b>
    {!labelFirst && <span>{label}</span>}{foot && <small>{foot}</small>}
  </div>;
}

function LetterTable({ label, table }: { label: string; table: Record<string, string> }) {
  return <div>
    <h3 className="names-eyebrow">{label}</h3>
    <dl className="rpt-letters">{Object.entries(table).map(([number, letters]) =>
      <div key={number}><dt>{number}</dt><dd lang="en">{letters}</dd></div>)}</dl>
  </div>;
}

export function LiveNameReport({ locale, child, value, onSeeNames, onAnother }: {
  locale: Locale; child: string; value: CheckedName; onSeeNames: () => void; onAnother: () => void;
}) {
  const c = catalogue(locale);
  const soundLabel = useSoundLabel();
  const { name, check } = value;
  const { vedic, numbers: n, themes, spellings, pairingText } = check.report;
  const pada = vedic?.namePada;
  const sign = vedic && `${vedic.moonSign.rashi} (${vedic.moonSign.name})`;
  const childPada = vedic?.childPada;
  const childToken = vedic?.childSound;
  const childSound = childToken && soundLabel(childToken);
  const pairings = [
    { label: c.rptPairLife, fit: c.rptFitLife, steady: c.rptFit3Steady, care: c.rptFit3Care, value: n.lifePath.value, pair: n.lifePathPairing },
    { label: c.rptPairDay, fit: c.rptFitDay, steady: c.rptFit4Steady, care: c.rptFit4Care, value: n.birthday.value, pair: n.birthdayPairing },
  ];
  const dates = (date: string, timeZone: string) => new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone,
  }).format(new Date(date));
  const time = (date: string, timeZone: string) => new Intl.DateTimeFormat(locale, {
    hour: 'numeric', minute: '2-digit', timeZone,
  }).format(new Date(date));
  const part = (item: Report['numbers']['vowels']) => item.value === null ? c.rptUnavailable
    : [ [...item.letters].join(' + '),
        ...(item.weights.length > 1 ? [item.weights.join(' + ')] : []),
        shortSteps(item.steps),
      ].join(' = ');
  const heroTone = n.lifePathPairing?.tone;
  const heroText = heroTone && {
    supportive: c.rptHeroSupportive, steady: c.rptHeroSteady, care: c.rptHeroCare,
  }[heroTone];
  const otherStar = vedic && pada && !vedic.sameStar;
  const soundLine = pada && vedic
    ? otherStar
      ? format(vedic.soundAlike ? c.rptOtherStarClose : c.rptOtherStarBegins, {
          name, sound: soundLabel(pada.sound), otherStar: pada.star, star: vedic.star,
        })
      : format(vedic.soundAlike ? c.rptNameSoundsLike : c.rptNameBegins, {
          name, sound: soundLabel(pada.sound), n: pada.pada, star: pada.star,
        })
    : format(c.rptHeroSoundUnknown, { name });
  const heroMatch = childSound && pada && !otherStar ? format(
    vedic?.match === 'exact' ? c.rptHeroExactSound
      : vedic?.soundAlike && childToken === pada.sound ? c.rptHeroCloseSound : c.rptHeroOtherSound,
    { sound: childSound },
  ) : null;
  const childPadaValues = childPada && childSound && vedic
    ? { star: vedic.star, pada: childPada, sound: childSound } : null;
  const reviewTone = heroTone === 'steady' || heroTone === 'care' ? heroTone : null;
  const alternatePadaTakeaway = reviewTone && childPadaValues && vedic?.sameStar && pada && pada.pada !== childPada
    ? format(reviewTone === 'steady' ? c.rptTakeawaySteady : c.rptTakeawayCare, { name, ...childPadaValues })
    : null;
  const otherStarTakeaway = reviewTone && otherStar && vedic
    ? format(reviewTone === 'steady' ? c.rptTakeawayOtherSteady : c.rptTakeawayOtherCare, { name, star: vedic.star })
    : null;
  const [year, month, day] = n.birthDate.split('-');
  const [monthSteps, daySteps, yearSteps] = n.components;
  const componentSum = [daySteps, monthSteps, yearSteps].map(chain => chain.at(-1)).join(' + ');
  const reportName = (number: number, ruler: string | null) => ruler ? `${number} ${planet(c, ruler)}` : number;


  return <div id="name-report" className="names-content rpt-content">
    <section className="names-panel rpt-card rpt-hero">
      <p className="names-eyebrow">{format(c.rptChecked, { child })}</p>
      <h2 className="display">{name}</h2>
      {check.checkedAs && <p className="rpt-checked-as">{format(c.namesCheckSpelling, { name: check.checkedAs })}</p>}
      <p>{alternatePadaTakeaway ?? otherStarTakeaway ?? <>
        {soundLine}{heroMatch && <> {heroMatch}</>}{heroText && <> {heroText}</>}
      </>}
        {otherStarTakeaway && childPadaValues && <> {format(c.rptTryChildSound, childPadaValues)}</>}
      </p>
      {otherStarTakeaway && <p>{soundLine}</p>}
      <div className="rpt-boxes">
        <div className="rpt-box"><span>{c.rptVedic}</span><SoundTag c={c} vedic={vedic} /></div>
        <div className="rpt-box"><span>{c.rptNumerology}</span><ToneTag c={c} pairing={n.lifePathPairing} /></div>
      </div>
    </section>

    <section className="names-panel rpt-card">
      <p className="names-eyebrow">{c.rptPartVedic}</p>
      <h2>{c.rptBirthStar}</h2>
      {vedic && sign ? <>
        <div className="rpt-star">
          <Mandala />
          <h3 className="display">{vedic.star}{childPada ? ' · ' + format(c.namesPada, { n: childPada }) : ''}</h3>
          <p>{format(c.rptMoonLord, { sign, lord: planet(c, vedic.lord) })}</p>
        </div>
        <p className="names-eyebrow">{format(c.rptStarting, { star: vedic.star })}</p>
        <div className="rpt-padas">{vedic.padas.map(tile => {
          const childTile = tile.pada === childPada;
          const nameTile = pada?.starId === tile.starId && pada.pada === tile.pada;
          return <div className="rpt-box" key={tile.pada} data-child={childTile || undefined} data-name={nameTile || undefined}>
            <span>{format(c.namesPada, { n: tile.pada })}</span><b>{soundLabel(tile.sound)}</b>
            {childTile && <small>{c.rptYourChild}</small>}
            {nameTile && <small lang="en">{name}</small>}
          </div>;
        })}</div>
        {pada && <Note>{soundLine}</Note>}
        {pada && vedic.sameMoonSign && <Note>{format(c.rptSoundMoon, { sound: soundLabel(pada.sound), sign })}</Note>}
        <h3>{c.rptTraditionHeading}</h3>
        <p>{c.rptTradition}</p>
        {childSound && childPada && <p>{format(c.rptChildPadaLine, { childSound, childPada })}
          {pada && vedic.sameStar && <> {format(c.rptSoundOtherPada, { sound: soundLabel(pada.sound), n: pada.pada })}</>}</p>}
        {vedic.timing && childPada ? <Note>{format(c.rptTimeWindow, {
          date: dates(vedic.timing.birth, vedic.timing.timeZone),
          n: childPada,
          from: time(vedic.timing.from, vedic.timing.timeZone),
          to: time(vedic.timing.to, vedic.timing.timeZone),
        })} {format(vedic.timing.nearBoundary ? c.rptTimeEdge : c.rptTimeInside, {
          time: time(vedic.timing.birth, vedic.timing.timeZone),
        })}</Note> : <Note>{c.rptTimeUnknown}</Note>}
      </> : <Note>{c.namesCheckSoundUnavailable}</Note>}
    </section>

    <section className="names-panel rpt-card">
      <p className="names-eyebrow">{c.rptPartNumbers}</p>
      <h2>{format(c.rptNameNumber, { name })}</h2>
      <p>{c.rptWestern}</p>
      <h3 className="names-eyebrow">{c.rptLetters}</h3>
      <dl className="rpt-letters" lang="en">{[...n.expression.letters].map((letter, index) =>
        <div key={index} data-vowel={n.vowels.letters.includes(letter) || undefined}>
          <dt>{letter}</dt><dd>{n.expression.weights[index]}</dd>
        </div>)}</dl>
      <p>{c.rptVowels} {part(n.vowels)}</p>
      <p>{c.rptConsonants} {part(n.consonants)}</p>
      <p>{c.rptAllLetters} {n.expression.value === null ? c.rptUnavailable : steps(n.expression.steps)}</p>
      <div className="rpt-boxes">
        <NumberBox value={n.expression.value} label={c.rptNameLabel} foot={c.rptFromAll} primary labelFirst />
        <NumberBox value={n.vowels.value} label={c.rptSoul} foot={c.rptFromVowels} labelFirst />
        <NumberBox value={n.consonants.value} label={c.rptPersonality} foot={c.rptFromConsonants} labelFirst />
      </div>
    </section>

    <section className="names-panel rpt-card">
      <h2>{c.rptRelate}</h2>
      <h3>{c.rptChildNumbers}</h3>
      <div className="rpt-boxes">
        <NumberBox value={n.lifePath.value} label={c.rptLifePath} />
        <NumberBox value={n.birthday.value} label={c.rptBirthDay} />
      </div>
      <p className="rpt-components">
        <span>{day} → {shortSteps(daySteps.length === 1 ? daySteps : daySteps.slice(1))},</span>{' '}
        <span>{month} → {shortSteps(monthSteps.length === 1 ? monthSteps : monthSteps.slice(1))},</span>{' '}
        <span>{[year, ...yearSteps.slice(1)].join(' → ')};</span>{' '}
        <span>{componentSum} = {shortSteps(n.lifePath.steps)}</span>
      </p>
      <p>{c.rptRulerTradition}</p>
      {pairings.map(({ label, value, pair }) => <div className="rpt-pair" key={label}>
        <div className="rpt-summary-row">
          <span>{label}{pair && n.expression.value !== null && value !== null &&
            <> · {reportName(n.expression.value, pair.nameRuler)} ↔ {reportName(value, pair.childRuler)}</>}</span>
          <ToneTag c={c} pairing={pair} />
        </div>
        {pair?.masterPending ? <p>{masterLine(c, n.expression.value, value)}</p>
          : pair && pairingText[pair.tone] && <p>{format(pairingText[pair.tone]!, {
              a: planet(c, pair.nameRuler), b: planet(c, pair.childRuler),
            })}</p>}
      </div>)}
      {check.reflection && <Note>{check.reflection}</Note>}
      <div className="rpt-legend">{(['supportive', 'steady', 'care'] as const).map(tone =>
        <span key={tone} className="rpt-tag" data-tone={tone}>{toneText(c, tone)}</span>)}</div>
    </section>

    <section className="names-panel rpt-card">
      <h2>{c.rptThemes}</h2>
      {[
        [c.rptNameLabel, n.expression.value, themes.expression],
        [c.rptLifePath, n.lifePath.value, themes.lifePath],
        [c.rptSoul, n.vowels.value, themes.vowels],
        [c.rptPersonality, n.consonants.value, themes.consonants],
      ].map(([label, value, text]) => <div className="rpt-theme" key={label}>
        <b className="rpt-tag">{value ?? '—'}</b>
        <div><strong>{label}</strong><p>{text ?? (typeof value === 'number' && master(value) ? format(c.rptMasterTheme, { n: value }) : value == null ? c.rptUnavailable : c.homeV15Unavailable)}</p></div>
      </div>)}
    </section>

    <details className="names-panel rpt-card">
      <summary>{c.rptHow}</summary>
      <LetterTable label={c.rptPythTable} table={n.tables.pythagorean} />
      <p>{c.rptReduce}</p>
      <p>{format(c.rptRulers, {
        rulers: Object.entries(n.rulers).map(([number, ruler]) => `${number} ${planet(c, ruler)}`).join(', '),
      })}</p>
      <LetterTable label={c.rptChaldean} table={n.tables.chaldean} />
      <p>{c.rptNoNine}</p>
      <p>{n.chaldean?.root != null && n.chaldean.total != null ? format(c.rptChaldeanLine, {
        name, sum: n.chaldean.total, n: n.chaldean.root, planet: planet(c, n.rulers[n.chaldean.root]),
      }) : c.rptUnavailable}</p>
    </details>

    <section className="names-panel rpt-card rpt-fits">
      <h2>{c.rptFitsWell}</h2>
      {vedic?.sameStar && <Note icon="check2">{format(c.rptStarFit, { star: vedic.star })}</Note>}
      {vedic?.sameMoonSign && sign && <Note icon="check2">{format(c.rptMoonFit, { sign })}</Note>}
      {pairings.filter(({ pair }) => pair?.tone === 'supportive').map(({ label, fit, value }) =>
        <Note icon="check2" key={label}>{format(fit, { a: n.expression.value ?? '—', b: value ?? '—' })}</Note>)}
      {!vedic?.sameStar && !vedic?.sameMoonSign && !pairings.some(({ pair }) => pair?.tone === 'supportive') &&
        <p>{c.rptFamily}</p>}
    </section>

    <section className="names-panel rpt-card">
      <h2>{c.rptConsider}</h2>
      {childSound && pada && vedic?.sameStar && pada.pada !== childPada &&
        <Note>{format(c.rptConsiderPada, { childSound, sound: soundLabel(pada.sound), n: pada.pada })}</Note>}
      {n.vowels.value !== null && n.consonants.value !== null && n.lifePath.value !== null &&
        <Note>{format(c.rptSeparate, { a: n.vowels.value, b: n.consonants.value, c: n.lifePath.value })}</Note>}
      <Note>{c.rptFamily}</Note>
      {pairings.map(({ label, value, pair, steady, care }) => pair && pair.tone !== 'supportive' &&
        <Note key={label}><span className="rpt-consider-pair">
          <span>{format(pair.tone === 'steady' ? steady : care, { a: n.expression.value ?? '—', b: value ?? '—' })}</span>
          <ToneTag c={c} pairing={pair} />
        </span></Note>)}
      {childSound && <Action onClick={onSeeNames}>{format(c.rptSeeNames, { sound: childSound })}</Action>}
    </section>

    <section className="names-panel rpt-card">
      <h2>{c.rptSpellings}</h2>
      {spellings.length > 0 && <p>{c.rptSpellingInfo}</p>}
      {[
        { spelling: check.checkedAs ?? name, number: n.expression.value, pairing: n.lifePathPairing, label: c.rptTyped },
        ...spellings.map(row => ({ ...row, label: row.number === n.expression.value ? c.rptSameNumber
          : row.pairing?.masterPending ? masterLine(c, row.number, n.lifePath.value) : '' })),
      ].map(({ spelling, number, pairing, label }) => <div className="rpt-spelling" key={spelling}>
        <div><strong lang="en">{spelling}</strong>{label && <small>{label}</small>}</div>
        <b className="rpt-tag">{number ?? '—'}</b>{pairing && <ToneTag c={c} pairing={pairing} />}
      </div>)}
      <p>{c.rptDocuments}</p>
    </section>

    <section className="names-panel rpt-card">
      <p>{format(c.rptPrivate, { name })}</p><p>{c.rptClosing}</p>
      <Action secondary onClick={onAnother}>{c.rptAnother}</Action>
    </section>
  </div>;
}
