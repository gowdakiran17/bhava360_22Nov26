import type { CSSProperties } from 'react';
import type { TransitsDTO } from '../../../../api/src/consumer/transits';
import { catalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import { ordinal } from '../model';
import { chartDate, chartPosition } from '../live-display';

export const slow = ['Saturn', 'Jupiter', 'Rahu', 'Ketu'] as const;
export const fast = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'] as const;
export const phases = ['RisingPhase', 'MiddlePhase', 'LastPhase'] as const;
const phaseNames = { rising: 'Rising', middle: 'Middle', closing: 'Closing' } as const;
export const steps = ['Ends', 'Fourth', 'Period', 'Next'] as const;

export function liveTransits(data: TransitsDTO, locale: Locale) {
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const { feed, instantUtc, timeZone } = data;
  const copy = { ...c, transitsFooter: c.chartLiveFooter };
  const f = (stamp: string, options: Intl.DateTimeFormatOptions) => chartDate(locale, timeZone, stamp, options);
  const date = (stamp: string) => f(stamp, { day: 'numeric', month: 'short', year: 'numeric' });
  const year = (stamp: string) => f(stamp, { year: 'numeric' });
  const dates = (p: { startUtc: string; endUtc: string }) => date(p.startUtc) + ' – ' + date(p.endUtc);
  const phase = feed && 'phase' in feed ? feed.phase : null;
  const phaseIndex = phase ? Object.keys(phaseNames).indexOf(phase) : -1;
  const phaseAvailable = feed && 'phaseAvailable' in feed && feed.phaseAvailable;
  const phaseLabel = phase ? c[`transitsLive${phaseNames[phase]}`]
    : phaseAvailable ? c.transitsLiveOutside : c.chartAddBirthTime;
  const noDates = phaseAvailable ? c.chartNoDates : c.chartAddBirthTime;
  const noReading = c.chartReadingUnavailable;
  let reading: { text: string | null; aiLine: string | null } | undefined;
  let years = ['', '', '', ''];
  let barStyle: CSSProperties | undefined;
  let phaseStyles: CSSProperties[] | undefined;
  let familyTone: string | undefined;

  if (feed?.view === 'sky') {
    copy.transitsSkyStamp = c.transitsLiveStamp.replace('{date}',
      f(instantUtc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }));
    copy.transitsSkyIntro = feed.moon ?? feed.areas.find(a => a.area === 'health')?.text ?? noReading;
    copy.transitsLastEntry = c.transitsSade + ' · ' + phaseLabel;
    copy.transitsLastEntryCopy = feed.cycleEnd ? c.transitsLiveUntil.replace('{date}', date(feed.cycleEnd)) : phaseAvailable ? c.chartNoActiveCycle : noDates;
    for (const name of [...slow, ...fast]) {
      const p = feed.movers.find(mover => mover.body === name.toLowerCase());
      copy[`transits${name}`] = p?.name
        ? [p.name, p.sign].filter(Boolean).join(' · ') : noDates;
      copy[`transits${name}Copy`] = p?.text ?? noReading;
      if (name !== 'Ketu')
        copy[`transits${name}Date`] = p?.next
          ? c.transitsLiveUntil.replace('{date}', date(p.next.startUtc)) : noDates;
    }
    const rahu = feed.movers.find(p => p.body === 'rahu');
    const ketu = feed.movers.find(p => p.body === 'ketu');
    copy.transitsMoveDate = rahu?.next ? date(rahu.next.startUtc) : noDates;
    copy.transitsMoveHeading = rahu?.next?.sign && ketu?.next?.sign
      ? c.transitsLiveMove.replace('{rahu}', rahu.next.sign).replace('{ketu}', ketu.next.sign)
      : noDates;
    copy.transitsRahuHouse = rahu?.next?.sign ?? noDates;
    copy.transitsKetuHouse = ketu?.next?.sign ?? noDates;
    copy.transitsFromMoon = c.transitsLiveAreas;
    copy.transitsMoonNote = feed.areas.slice(0, 2).map(({ name, text }) => name + ' · ' + text).join(' ') || noReading;
    reading = feed.move;
  }

  if (feed?.view === 'sade-sati') {
    copy.transitsCycle = c.transitsSade;
    copy.transitsStretch = phaseLabel;
    copy.transitsCycleIntro = feed.cycle ? dates(feed.cycle) : noDates;
    copy.transitsReturn = feed.upcomingReturn
      ? c.transitsLiveReturn.replace('{date}', date(feed.upcomingReturn)) : c.chartNoReturn;
    copy.transitsRoutine = feed.areas.find(a => a.area === 'health')?.text ?? noReading;
    copy.transitsSaving = feed.areas.find(a => a.area === 'money')?.text ?? noReading;
    copy.transitsElders = feed.areas.find(a => a.area === 'family-home')?.text ?? noReading;
    const marks = phases.map((name, index) => {
      const p = feed.phases[index];
      const phaseKey = phaseNames[p.phase];
      copy[`transits${name}`] = [c[`transitsLive${phaseKey}`], p.sign].filter(Boolean).join(' · ');
      copy[`transits${name}Copy`] = p.dates ? dates(p.dates) : noDates;
      return p.dates?.startUtc;
    });
    if (feed.cycle) {
      const { startUtc, endUtc } = feed.cycle;
      years = [...marks, endUtc].map(stamp => stamp ? year(stamp) : '');
      const [rising, middle, closing] = marks;
      if (rising && middle && closing) {
        const b = chartPosition(startUtc, endUtc, middle);
        const d = chartPosition(startUtc, endUtc, closing);
        const now = chartPosition(startUtc, endUtc, instantUtc);
        const bounds = [0, b, d, 1];
        const marker = (left: number) =>
          `linear-gradient(var(--tr-marker), var(--tr-marker)) ${left * 100}% / 2px 100% no-repeat, `;
        barStyle = {
          gridTemplateColumns: `${b}fr ${d - b}fr ${1 - d}fr`,
          // Hide the frozen pseudo-element. The three tracks still use the approved design.
          '--goldtext': 'transparent',
          background: (phase ? marker(now) : '') + 'var(--tr-inset)',
        } as CSSProperties;
        phaseStyles = phases.map((_, index) => {
          const left = bounds[index], right = bounds[index + 1];
          const fill = index === phaseIndex ? 'var(--tr-fill)' : 'var(--tr-band)';
          const position = phase && left <= now && now < right
            ? marker((now - left) / (right - left)) : '';
          return { background: position + fill };
        });
      }
    }
    reading = feed.phaseReading;
  }

  if (feed?.view === 'saturn-ahead') {
    copy.transitsFourth = c.transitsLiveNextPhase;
    copy.transitsEndsCopy = feed.cycleEnd ? date(feed.cycleEnd) : phaseAvailable ? c.chartNoActiveCycle : noDates;
    copy.transitsFourthCopy = feed.nextPhase ? dates(feed.nextPhase) : noDates;
    copy.transitsPeriodCopy = feed.nextMainStart ? date(feed.nextMainStart) : noDates;
    copy.transitsNextCopy = feed.nextCycleStart ? date(feed.nextCycleStart) : noDates;
    copy.transitsOther = feed.areas.find(a => a.area === 'health')?.text ?? noReading;
    const family = feed.areas.find(a => a.area === 'family-home');
    copy.transitsFamilyCopy = family?.text ?? noReading;
    familyTone = family?.tone ? {
      Supportive: c.chartStrong, Steady: c.steady, 'Take care': c.chartGrowing,
    }[family.tone] : undefined;
  }
  const highlights = feed?.view === 'sky' ? ['saturn', 'jupiter', 'moon'].flatMap(body => {
    const row = feed.movers.find(p => p.body === body);
    if (!row?.name || !row.sign) return [];
    const title = body === 'moon' ? t.moonToday.replace('{sign}', row.sign)
      : row.fromMoon ? t.fromMoon.replace('{planet}', row.name).replace('{sign}', row.sign)
        .replace('{house}', ordinal(c, row.fromMoon)) : row.name + ' · ' + row.sign;
    return [{ body, title, text: row.text, label: row.tone ? {
      support: c.supportive, neutral: c.steady, caution: c.takeCare,
    }[row.tone] : null }];
  }) : [];
  const skyIntro = feed?.view === 'sky' && feed.natalMoonSign ? t.slowFromMoon.replace('{sign}', feed.natalMoonSign) : null;
  const phaseSummary = feed?.view === 'sade-sati' ? {
    stamp: feed.natalMoonSign ? t.saturnMoon.replace('{sign}', feed.natalMoonSign) : copy.transitsCycle,
    intro: feed.phase === 'closing' && feed.phases[2]?.dates
      ? t.saturnLast.replace('{date}', date(feed.phases[2].dates.endUtc)) + ' ' + t.saturnPatience : copy.transitsCycleIntro,
  } : undefined;
  const following = feed?.view === 'saturn-ahead' && feed.following?.sign && feed.following.fromMoon ? {
    stamp: t.fromDate.replace('{date}', f(feed.following.startUtc, { month: 'short', year: 'numeric' })),
    intro: t.saturnMoves.replace('{sign}', feed.following.sign).replace('{house}', ordinal(c, feed.following.fromMoon)),
  } : undefined;
  return { copy, instantUtc, phaseIndex, years, reading, barStyle, phaseStyles, familyTone, highlights, skyIntro, phaseSummary, following };
}
