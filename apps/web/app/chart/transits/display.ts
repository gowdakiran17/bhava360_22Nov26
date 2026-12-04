import type { CSSProperties } from 'react';
import type { TransitsDTO } from '../../../../api/src/consumer/transits';
import { catalogue, type Locale } from '@bhava360/i18n';
import { chartDate, chartPosition } from '../live-display';

export const slow = ['Saturn', 'Jupiter', 'Rahu', 'Ketu'] as const;
export const fast = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'] as const;
export const phases = ['RisingPhase', 'MiddlePhase', 'LastPhase'] as const;
const phaseNames = { rising: 'Rising', middle: 'Middle', closing: 'Closing' } as const;
export const steps = ['Ends', 'Fourth', 'Period', 'Next'] as const;

export function liveTransits(data: TransitsDTO, locale: Locale) {
  const c = catalogue(locale);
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
    : phaseAvailable ? c.transitsLiveOutside : c.transitsSoon;
  let reading: { text: string | null; aiLine: string | null } | undefined;
  let years = ['', '', '', ''];
  let barStyle: CSSProperties | undefined;
  let phaseStyles: CSSProperties[] | undefined;

  if (feed?.view === 'sky') {
    copy.transitsSkyStamp = c.transitsLiveStamp.replace('{date}',
      f(instantUtc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }));
    copy.transitsSkyIntro = feed.moon ?? c.transitsSoon;
    copy.transitsLastEntry = c.transitsSade + ' · ' + phaseLabel;
    copy.transitsLastEntryCopy = feed.cycleEnd ? c.transitsLiveUntil.replace('{date}', date(feed.cycleEnd)) : c.transitsSoon;
    for (const name of [...slow, ...fast]) {
      const p = feed.movers.find(mover => mover.body === name.toLowerCase());
      copy[`transits${name}`] = p?.name
        ? [p.name, p.sign].filter(Boolean).join(' · ') : c.transitsSoon;
      copy[`transits${name}Copy`] = p?.text ?? c.transitsSoon;
      if (name !== 'Ketu')
        copy[`transits${name}Date`] = p?.next
          ? c.transitsLiveUntil.replace('{date}', date(p.next.startUtc)) : c.transitsSoon;
    }
    const rahu = feed.movers.find(p => p.body === 'rahu');
    const ketu = feed.movers.find(p => p.body === 'ketu');
    copy.transitsMoveDate = rahu?.next ? date(rahu.next.startUtc) : c.transitsSoon;
    copy.transitsMoveHeading = rahu?.next?.sign && ketu?.next?.sign
      ? c.transitsLiveMove.replace('{rahu}', rahu.next.sign).replace('{ketu}', ketu.next.sign)
      : c.transitsSoon;
    copy.transitsRahuHouse = rahu?.next?.sign ?? c.transitsSoon;
    copy.transitsKetuHouse = ketu?.next?.sign ?? c.transitsSoon;
    copy.transitsFromMoon = c.transitsLiveAreas;
    copy.transitsMoonNote = feed.areas.slice(0, 2).map(({ name, text }) => name + ' · ' + text).join(' ') || c.transitsSoon;
    copy.transitsDusk = c.transitsSoon;
    reading = feed.move;
  }

  if (feed?.view === 'sade-sati') {
    copy.transitsCycle = c.transitsSade;
    copy.transitsStretch = phaseLabel;
    copy.transitsCycleIntro = feed.cycle ? dates(feed.cycle) : c.transitsSoon;
    copy.transitsReturn = feed.upcomingReturn
      ? c.transitsLiveReturn.replace('{date}', date(feed.upcomingReturn)) : c.transitsSoon;
    copy.transitsRoutine = feed.areas[0]?.text ?? c.transitsSoon;
    copy.transitsSaving = feed.areas[1]?.text ?? c.transitsSoon;
    copy.transitsElders = feed.areas[2]?.text ?? c.transitsSoon;
    copy.transitsLamp = c.transitsSoon;
    copy.transitsTemple = c.transitsSoon;
    copy.transitsNoPurchase = c.transitsSoon;
    const marks = phases.map((name, index) => {
      const p = feed.phases[index];
      const phaseKey = phaseNames[p.phase];
      copy[`transits${name}`] = [c[`transitsLive${phaseKey}`], p.sign].filter(Boolean).join(' · ');
      copy[`transits${name}Copy`] = p.dates ? dates(p.dates) : c.transitsSoon;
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
    copy.transitsEndsCopy = feed.cycleEnd ? date(feed.cycleEnd) : c.transitsSoon;
    copy.transitsFourthCopy = feed.nextPhase ? dates(feed.nextPhase) : c.transitsSoon;
    copy.transitsPeriodCopy = feed.nextMainStart ? date(feed.nextMainStart) : c.transitsSoon;
    copy.transitsNextCopy = feed.nextCycleStart ? date(feed.nextCycleStart) : c.transitsSoon;
    copy.transitsOther = c.transitsSoon;
    copy.transitsFamilyCopy = c.transitsSoon;
  }
  return { copy, instantUtc, phaseIndex, years, reading, barStyle, phaseStyles };
}
