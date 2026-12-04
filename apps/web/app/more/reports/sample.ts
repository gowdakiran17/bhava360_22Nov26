import type { HubDisplay, ReportProps, YearDisplay } from './display';
import { windowSlots, yearAreas } from './display';

type Strings = ReportProps['c'];

export function sampleHub(c: Strings): HubDisplay {
  return {
    name: c.reportsName, date: c.reportsDate, intro: c.reportsIntro,
    numberArt: '4·2', numbers: c.reportsProfileCopy, western: c.reportsWesternCopy,
    edge: c.reportsEdge, ready: true,
  };
}

export function sampleYear(c: Strings): YearDisplay {
  return {
    year: '2027',
    forName: c.reportsForAsha,
    chart: c.reportsChart,
    byline: c.reportsByline,
    summary: { lines: [c.reportsShort1, c.reportsShort2, c.reportsShort3], ai: true },
    periods: [
      { label: c.reportsNow, planet: c.reportsMars, title: c.reportsMarsTitle, dates: c.reportsMarsDates, copy: c.reportsMarsCopy },
      { label: c.reportsRahuFrom, planet: c.reportsRahu, title: c.reportsRahuTitle, dates: c.reportsRahuDates, copy: c.reportsRahuCopy },
    ],
    note: c.reportsJupiterNote,
    shifts: [
      { title: c.reportsShift1, date: c.reportsShiftDate1, copy: c.reportsShiftCopy1 },
      { title: c.reportsShift2, date: c.reportsShiftDate2, copy: c.reportsShiftCopy2 },
      { title: c.reportsShift3, date: c.reportsShiftDate3, copy: c.reportsShiftCopy3 },
    ],
    windows: windowSlots.map(index => ({
      months: c[`reportsMonth${index}`],
      title: c[`reportsKeyTitle${index}`],
      date: c[`reportsKeyDate${index}`],
      copy: c[`reportsKeyCopy${index}`],
    })),
    areas: yearAreas.map(({ copy }) => ({ text: c[copy], ai: true })),
    tips: { lines: [c.reportsTip1, c.reportsTip2, c.reportsTip3, c.reportsTip4], ai: false },
  };
}
