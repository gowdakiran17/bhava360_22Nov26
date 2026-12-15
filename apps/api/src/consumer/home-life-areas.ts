import { clockFormatter, catalogue, isHomeArea, validHomeInterests, type HomeArea, type Locale } from '@bhava360/i18n';
import { glossaryTerm, message } from '@bhava360/interpretation';
import { kbJson } from '@bhava360/core/kb-json';
import { calendarDate } from '@bhava360/core';
import { invalid } from './common';
import { homeWindows, overlaps, type HomeRange } from './home-precedence';
import type { getConsumerTodayFacts, getVedicEngine } from './runtime';

export function parseHomeInterests(query: URLSearchParams) {
  if (!['area', 'areas', 'topics'].some(key => query.has(key))) return undefined;
  if (['area', 'areas', 'topics'].some(key => query.getAll(key).length > 1)) return invalid();
  const areas = query.get('areas');
  const topics = query.get('topics');
  const choice = validHomeInterests(areas ? areas.split(',') : [], topics ? topics.split(',') : []);
  if (!choice) return invalid();
  const area = query.get('area') ?? choice.areas[0];
  if (area !== undefined && (!isHomeArea(area) || !choice.areas.includes(area))) return invalid();
  return { ...choice, area };
}
export type HomeOptions = NonNullable<ReturnType<typeof parseHomeInterests>>;
export type HomeAreaTrace = {
  tara: number | null;
  chandraHouse: number | null;
  tithiClass: string;
  ruleIds: string[];
  remedyRules: string[];
};

type Calendar = ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computePanchang']>;
type Today = Pick<Awaited<ReturnType<typeof getConsumerTodayFacts>>['today'], 'segments' | 'tithiClass'>;
type Window = ReturnType<typeof homeWindows>[number];
type Future = HomeRange & { date: string; personal: boolean };
type Action = { title: string; detail: string; tone?: Window['tone'] | 'another' };
type Practice = { title: string; detail?: string };
const areaRules = {
  work: { lords: ['sun', 'mercury', 'jupiter'], ask: ['work-change', 'work-appraisal', 'work-pressure'] },
  business: { lords: ['mercury', 'venus', 'jupiter'], ask: ['biz-launch', 'biz-sign', 'biz-cash'] },
  family: { lords: ['moon', 'venus', 'jupiter'], ask: ['fam-marriage', 'fam-exams', 'fam-naming'] },
  love: { lords: ['venus', 'moon'], ask: ['fam-naming', 'low-start', 'low-moon'] },
  study: { lords: ['jupiter', 'mercury'], ask: ['fam-exams', 'low-start', 'low-moon'] },
  money: { lords: ['mercury', 'jupiter'], ask: ['biz-cash', 'low-start', 'low-moon'] },
  health: { lords: ['moon', 'jupiter'], ask: ['tough-steady', 'low-moon', 'low-start'] },
  tough: { lords: ['venus', 'moon', 'jupiter'], ask: ['tough-ease', 'tough-delay', 'tough-steady'] },
} satisfies Record<HomeArea, { lords: string[]; ask: string[] }>;

const activities: Record<HomeArea, string> = {
  work: 'important-talk', business: 'business-start', family: 'family-visit', love: 'marriage',
  study: 'education-start', money: 'purchase', health: 'family-visit', tough: 'important-talk',
};

type ActivityFactors = {
  tithi: { support: number[]; avoid: number[] };
  nakshatra: { support: string[]; avoid: string[] };
};
function activityFit(day: Calendar, area: HomeArea, window: HomeRange) {
  const factors = kbJson('admin/vedic').rules['vedic.muhurta.' + activities[area]]
    ?.rule.activity_profile?.factors as ActivityFactors | undefined;
  if (!factors) return 0;
  const star = (overlaps(window, day.nakshatra) ? day.nakshatra : day.nextNakshatra).name.toLowerCase().replaceAll(' ', '-');
  const tithi = (overlaps(window, day.tithi) ? day.tithi : day.nextTithi).number;
  return Number(factors.nakshatra.support.includes(star)) - Number(factors.nakshatra.avoid.includes(star)) +
    Number(factors.tithi.support.includes(tithi)) - Number(factors.tithi.avoid.includes(tithi));
}

const additionalActions = {
  money: [['purchase', 'start'], ['budget', 'routine'], ['compare', 'routine']],
  love: [['talk', 'start'], ['check', 'routine'], ['plans', 'routine']],
  study: [['start', 'start'], ['review', 'routine'], ['plan', 'routine']],
  health: [['prepare', 'routine'], ['notes', 'routine'], ['plan', 'untimed']],
} as const;

const popular = {
  amrit: ['Amrit', 'VeryGood'], shubh: ['Shubh', 'Good'], labh: ['Labh', 'Trade'],
  char: ['Chal', 'Moving'], kaal: ['Kaal', 'Care'], rog: ['Rog', 'Care'], udveg: ['Udveg', 'Care'],
} as const;

const reviewApprovals: ReadonlySet<string> = new Set([
  'v14-work-answer-good',
  'v14-work-answer-steady',
  'v14-business-hold',
  'v14-low-hold',
  'v14-low-why',
  'v14-act-work-talk-title',
  'v14-act-work-interview-title',
  'v14-act-work-finish-title',
  'v14-act-work-bigstep-title',
  'v14-act-work-bigstep-text',
  'v14-act-biz-client-title',
  'v14-act-biz-collect-title',
  'v14-act-biz-trip-title',
  'v14-act-biz-sign-title',
  'v14-act-biz-sign-text',
  'v14-act-biz-purchase-title',
  'v14-act-biz-purchase-text',
  'v14-fam-grown-marriage',
  'v14-act-tough-doctor-title',
  'v14-act-tough-followup-title',
  'v14-act-tough-hard-title',
  'v14-act-tough-rest-title',
  'v14-act-tough-rest-text',
  'v14-act-tough-big-title',
  'v14-time-wait-title',
  'v14-time-biz-hold-title',
  'v14-time-biz-back-title',
  'v14-time-fam-school-title',
  'v14-time-fam-doctor-title',
  'v14-time-tough-slow-title',
  'v14-time-tough-easy-title',
  'v14-time-tough-easy-text',
  'v14-hora-mercury-write',
  'v14-hora-venus-sales',
  'v14-hora-mercury-trade',
  'v14-hora-jupiter-partners',
  'v14-hora-jupiter-study',
  'v14-hora-venus-family',
  'v14-hora-moon-rest',
  'v14-hora-jupiter-help',
  'v14-mantra-shiva',
  'v14-mantra-guru',
  'v14-mantra-ganesha',
  'v14-mantra-saraswati',
  'v14-rem-mantra-title',
  'v14-rem-mantra-title-together',
  'v14-rem-deity-shiva',
  'v14-rem-deity-shiva-body-work',
  'v14-rem-deity-shiva-body-tough',
  'v14-rem-deity-shiva-body-generic',
  'v14-rem-deity-ganesha-shiva',
  'v14-rem-deity-ganesha-shiva-body',
  'v14-rem-deity-family',
  'v14-rem-deity-family-body',
  'v14-rem-mantra-body-business',
  'v14-rem-mantra-body-family',
  'v14-rem-mantra-body-tough',
  'v14-rem-mantra-body-sunrise-before',
  'v14-rem-mantra-body-generic',
  'v14-rem-kind-business',
  'v14-rem-kind-business-body',
  'v14-rem-kind-tough',
  'v14-rem-kind-tough-body',
  'v14-rem-kind-generic',
  'v14-rem-kind-generic-body',
  'v14-rem-food-work',
  'v14-rem-food-work-body',
  'v14-rem-food-business',
  'v14-rem-food-family',
  'v14-rem-food-tough',
  'v14-rem-food-generic',
  'v14-rem-food-generic-body',
  'v14-rem-habit-lamp',
  'v14-rem-habit-lamp-body-birds',
  'v14-rem-habit-lamp-body-plain',
  'v14-rem-habit-business',
  'v14-rem-habit-family-body',
  'v14-rem-habit-tough',
  'v14-rem-why-business',
  'v14-rem-why-unknown',
  'v14-rem-why-low',
  'v14-disha-counter-mon',
  'v14-week-note-tough',
  'v14-season-jupiter-biz',
  'v14-season-jupiter-work',
  'v14-up-bigstep-general-body',
  'v14-up-fresh-body',
  'v14-up-gentle-title',
  'v14-ask-hint-work',
  'v14-ask-hint-business',
  'v14-ask-hint-family',
  'v14-ask-hint-tough',
  'v14-ask-hint-low',
  'v14-ask-q-work-change',
  'v14-ask-q-work-appraisal',
  'v14-ask-q-work-pressure',
  'v14-ask-q-work-today',
  'v14-ask-q-biz-launch',
  'v14-ask-q-biz-sign',
  'v14-ask-q-fam-marriage',
  'v14-ask-q-fam-exams',
  'v14-ask-q-fam-naming',
  'v14-ask-q-tough-ease',
  'v14-ask-q-tough-steady',
  'v14-ask-q-low-moon',
  'v14-ask-q-low-start',
  'v14-work-sub-later',
  'v14-act-biz-client-text-later',
  'v14-time-routine-title',
  'v14-time-gentle-title',
  'v14-time-tough-light-title',
  'v14-time-fam-light-title',
  'v14-time-better-title',
  'v14-time-better-text',
  'v14-hora-sun-routine',
  'v14-hora-jupiter-talk',
  'v14-hora-venus-dues',
  'v14-hora-venus-calm',
  'v14-hora-mercury-calm',
  'v14-rem-food-unknown-body',
  'v14-season-jupiter-tough-title',
  'v14-season-jupiter-tough',
  'v14-up-talk-body',
  'v14-ask-q-low-amavasya',
  'v14-family-hold',
  'v14-sati-phase-closing',
  'v14-sati-phase-middle',
  'v14-rem-mantra-body-work',
  'v14-rem-kind-work',
  'v14-rem-kind-work-body',
  'v14-rem-kind-family',
  'v14-rem-kind-family-body',
  'v14-rem-kind-unknown',
  'v14-rem-kind-unknown-body',
  'v14-rem-why-work',
  'v14-rem-why-tough',
  'v14-season-saturn-title',
  'v14-season-saturn-work',
  'v14-season-saturn-family',
  'v14-rem-deity-shiva-body-tough-sati',
  'v14-rem-kind-tough-sati',
  'v14-work-hold',
  'v14-business-answer',
  'v14-family-answer',
  'v14-tough-answer',
  'v14-tough-hold',
  'v14-tough-why',
  'v14-sati-phase-rising',
  'v14-low-answer',
  'v14-act-work-talk-text',
  'v14-act-work-interview-text',
  'v14-act-work-interview-text-nostar',
  'v14-act-work-bigstep-text-nostar',
  'v14-act-biz-client-text',
  'v14-act-biz-trip-text',
  'v14-fam-self',
  'v14-act-tough-doctor-text',
  'v14-act-tough-followup-text',
  'v14-act-tough-hard-text',
  'v14-act-tough-big-text',
  'v14-time-wait-text',
  'v14-time-biz-hold-text',
  'v14-time-biz-back-text',
  'v14-time-fam-school-text',
  'v14-time-fam-doctor-text',
  'v14-time-tough-slow-text',
  'v14-time-foot-star-short',
  'v14-time-foot-biz',
  'v14-hora-sun-boss',
  'v14-hora-moon-home',
  'v14-rem-food-business-body',
  'v14-rem-food-family-body',
  'v14-rem-food-tough-body',
  'v14-rem-habit-business-body',
  'v14-rem-habit-tough-body',
  'v14-rem-why-family',
  'v14-week-note-work',
  'v14-week-note-work-nostar',
  'v14-season-work-dasha',
  'v14-season-biz-dasha',
  'v14-season-jupiter-title',
  'v14-season-jupiter-family',
  'v14-season-saturn-tough',
  'v14-up-bigstep-title',
  'v14-up-bigstep-body',
  'v14-up-bigstep-general-title',
  'v14-up-launch-title',
  'v14-up-launch-body',
  'v14-up-family-title',
  'v14-up-family-body',
  'v14-up-fresh-title',
  'v14-up-gentle-work',
  'v14-up-gentle-tough',
  'v14-ask-q-biz-cash',
  'v14-ask-q-tough-delay',
  'v14-work-answer-later',
  'v14-act-work-talk-text-later',
  'v14-act-work-talk-text-nostar',
  'v14-act-work-interview-text-later',
  'v14-fam-quiet',
  'v14-time-routine-text',
  'v14-time-routine-text-nostar',
  'v14-time-gentle-text',
  'v14-time-tough-light-text',
  'v14-time-fam-light-text',
  'v14-up-talk-title',
  'v14-up-gentle-business',
  'v14-rem-deity-surya',
  'v14-rem-deity-surya-body',
  'v14-mantra-surya',
  'v14-rem-mantra-body-sun',
  'v14-rem-kind-sun',
  'v14-rem-kind-sun-body',
  'v14-rem-food-sun',
  'v14-rem-food-sun-body',
  'v14-rem-habit-sun',
  'v14-rem-habit-sun-body',
  'v14-rem-deity-subrahmanya',
  'v14-rem-deity-subrahmanya-body',
  'v14-mantra-subrahmanya',
  'v14-mantra-hanuman',
  'v14-rem-mantra-body-tue',
  'v14-rem-kind-tue',
  'v14-rem-kind-tue-body',
  'v14-rem-food-tue',
  'v14-rem-food-tue-body',
  'v14-rem-habit-tue',
  'v14-rem-habit-tue-body',
  'v14-rem-deity-vishnu',
  'v14-rem-deity-vishnu-body',
  'v14-mantra-narayana',
  'v14-rem-mantra-body-wed',
  'v14-rem-kind-wed',
  'v14-rem-kind-wed-body',
  'v14-rem-food-wed',
  'v14-rem-food-wed-body',
  'v14-rem-habit-wed',
  'v14-rem-habit-wed-body',
  'v14-rem-deity-dakshinamurthy',
  'v14-rem-deity-dakshinamurthy-body',
  'v14-rem-mantra-body-thu',
  'v14-rem-kind-thu',
  'v14-rem-kind-thu-body',
  'v14-rem-food-thu',
  'v14-rem-food-thu-body',
  'v14-rem-habit-thu',
  'v14-rem-habit-thu-body',
  'v14-rem-deity-lakshmi',
  'v14-rem-deity-lakshmi-body',
  'v14-mantra-lakshmi',
  'v14-rem-mantra-body-fri',
  'v14-rem-kind-fri',
  'v14-rem-kind-fri-body',
  'v14-rem-food-fri',
  'v14-rem-food-fri-body',
  'v14-rem-habit-fri',
  'v14-rem-habit-fri-body',
  'v14-rem-deity-hanuman',
  'v14-rem-deity-hanuman-body',
  'v14-rem-mantra-body-sat',
  'v14-rem-kind-sat',
  'v14-rem-kind-sat-body',
  'v14-rem-food-sat',
  'v14-rem-food-sat-body',
  'v14-rem-habit-sat',
  'v14-rem-habit-sat-body',
  'v14-season-saturn-title-rising',
  'v14-season-saturn-title-middle',
  'v14-season-saturn-work-rising',
  'v14-season-saturn-work-middle',
  'v14-season-saturn-family-rising',
  'v14-season-saturn-family-middle',
  'v14-season-saturn-tough-rising',
  'v14-season-saturn-tough-middle',
  'v14-rem-kind-tough-sati-rising',
  'v14-rem-kind-tough-sati-middle',
  'v14-rem-habit-tough-sati-rising',
  'v14-rem-why-tough-rising',
  'v14-rem-why-tough-middle',
  'v14-rem-kind-dasha-sun',
  'v14-rem-kind-dasha-sun-body',
  'v14-rem-kind-dasha-moon',
  'v14-rem-kind-dasha-moon-body',
  'v14-rem-kind-dasha-mars',
  'v14-rem-kind-dasha-mars-body',
  'v14-rem-kind-dasha-mercury',
  'v14-rem-kind-dasha-mercury-body',
  'v14-rem-kind-dasha-jupiter',
  'v14-rem-kind-dasha-jupiter-body',
  'v14-rem-kind-dasha-venus',
  'v14-rem-kind-dasha-venus-body',
  'v14-rem-kind-dasha-saturn',
  'v14-rem-kind-dasha-saturn-body',
  'v14-disha-counter-sun',
  'v14-disha-counter-tue',
  'v14-disha-counter-wed',
  'v14-disha-counter-thu',
  'v14-disha-counter-fri',
  'v14-disha-counter-sat',
  'v14-disha-note',
  'v14-week-note-business-mercury',
  'v14-week-note-business-amavasya',
  'v14-low-line',
  'v14-work-why',
  'v14-work-why-nostar',
  'v14-business-why',
  'v14-family-why',
  'v14-act-work-finish-text',
  'v14-act-biz-collect-text',
  'v14-fam-child-study',
  'v14-act-work-finish-text-nostar',
  'v14-work-why-nostar-line',
  'v14-act-health-notes-title',
  'v14-act-health-plan-title',
  'v14-act-health-prepare-title',
  'v14-act-love-check-title',
  'v14-act-love-plans-title',
  'v14-act-love-talk-title',
  'v14-act-money-budget-title',
  'v14-act-money-compare-title',
  'v14-act-money-purchase-title',
  'v14-act-study-plan-title',
  'v14-act-study-review-title',
  'v14-act-study-start-title',
  'v14-area-action-window',
  'v14-health-answer',
  'v14-health-hold',
  'v14-love-answer',
  'v14-love-hold',
  'v14-money-answer',
  'v14-money-hold',
  'v14-study-answer',
  'v14-study-hold',
  'v14-work-why-later',
]);
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
// Home reads only this weekday catalogue and the explicit main-period kind acts.
const weekdayPractices = {
  0: ['surya', 'surya', 'sun', 'sun'],
  2: ['subrahmanya', 'subrahmanya', 'tue', 'mars'],
  3: ['vishnu', 'narayana', 'wed', 'mercury'],
  4: ['dakshinamurthy', 'guru', 'thu', 'jupiter'],
  5: ['lakshmi', 'lakshmi', 'fri', 'venus'],
  6: ['hanuman', 'hanuman', 'sat', 'saturn'],
} satisfies Partial<Record<number, readonly [string, string, string, string]>>;
const dashaKindLords: ReadonlySet<string> = new Set(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn']);

const weekdayDirections = {
  east: 'homeV14DirEast', west: 'homeV14DirWest', north: 'homeV14DirNorth', south: 'homeV14DirSouth',
} as const;
const weekdaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function homeAreaDay({ options, day, today, vishti, next, locale, instantUtc, timeZone, hasBirthTime, sadeSati, child, moonUncertain, familyNames, familyTones, eveningStar, nextHasBoth, mainLord, saturnPhase, jupiterSupport, jupiterUntil, businessWeek, weekDays, festivals, trace }: {
  options: HomeOptions;
  day: Calendar;
  today: Today;
  vishti: HomeRange[];
  next: Future | null;
  locale: Locale;
  instantUtc: string;
  timeZone: string;
  hasBirthTime: boolean;
  sadeSati: boolean;
  child: boolean;
  moonUncertain: boolean;
  familyNames?: { grownChild?: string; child?: string };
  familyTones?: readonly { name: string; tone: Window['tone'] | null }[];
  eveningStar?: { name: string; startUtc: string };
  nextHasBoth?: boolean;
  mainLord?: string | null;
  saturnPhase?: 'rising' | 'middle' | 'closing' | null;
  jupiterSupport?: boolean;
  jupiterUntil?: string;
  businessWeek?: { mercuryDay?: string; amavasyaDay?: string };
  weekDays?: readonly { date: string; tone?: Window['tone'] | null }[] | null;
  festivals?: readonly { id: string; date: string }[];
  trace?: (evidence: HomeAreaTrace) => void;
}) {
  const c = catalogue(locale);
  const certainSadeSati = sadeSati && !moonUncertain;
  const area = options.area;
  const windows = day.windows;
  const daylight = day.sunriseUtc && day.sunsetUtc && { startUtc: day.sunriseUtc, endUtc: day.sunsetUtc };
  const rule = area ? areaRules[area] : undefined;
  const topicLords = options.areas[0] === area ? options.topics.flatMap(topic => ({
    Boss: ['sun'], Interview: ['mercury'], Deals: ['mercury'], Launch: ['jupiter'],
    ChildStudy: ['mercury'], ChildHealth: ['moon'], ChildMarriage: ['venus'],
  } as Record<string, string[]>)[topic] ?? []) : [];
  const preferredLords = new Set(topicLords.length ? topicLords : rule?.lords);

  const rank = (newStart: boolean) => daylight && windows && area ? homeWindows({
    daylight, rahu: windows.rahuKaal, vishti, durmuhurta: day.durmuhurta,
    yamaganda: windows.yamaganda, gulika: windows.gulika,
    tithis: [day.tithi, day.nextTithi], segments: hasBirthTime ? today.segments : [],
    hora: windows.hora.slice(0, 12), choghadiya: windows.choghadiya.day, hasBirthTime, newStart,
    affinity: window => activityFit(day, area, window),
    preferredLords,
  }) : [];
  const now = Date.parse(instantUtc);
  const routine = rank(false).filter(window => window.tone !== 'Take care');
  const difficultTithi = today.tithiClass === 'Rikta' || day.tithi.number === 30;
  const newStarts = rank(true).filter(window => window.tone !== 'Take care' && Date.parse(window.endUtc) > now);
  const time = clockFormatter(locale, { timeZone });
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
  const range = (window: HomeRange) => time.formatRange(new Date(window.startUtc), new Date(window.endUtc));
  const on = (instant: string) => time.format(new Date(instant));
  const routineWindow = routine.find(window => Date.parse(window.endUtc) > now);
  const startWindow = newStarts[0];
  const selected = startWindow ?? (area === 'tough' ? routineWindow : undefined);
  const phaseSuffix = certainSadeSati && saturnPhase && saturnPhase !== 'closing' ? '-' + saturnPhase : '';
  const satiPhase = certainSadeSati && saturnPhase ? saturnPhase : undefined;
  const periodsFitWork = hasBirthTime && mainLord === 'jupiter';
  const starFitsFamily = eveningStar?.name.toLowerCase() === 'anuradha';
  const later = next && { nextDay: date.format(new Date(next.startUtc)), window: range(next) };
  const tithi = glossaryTerm(day.tithi.name.toLowerCase(), locale) ?? day.tithi.name;
  const nextStar = eveningStar?.name ?? day.nextNakshatra.name;
  const star = glossaryTerm(nextStar.toLowerCase(), locale) ?? nextStar;
  const params: Record<string, string> = {
    ...(later && { ...later, day: later.nextDay }), tithi, star,
    until: on(day.nakshatra.endUtc), time: on(day.nakshatra.endUtc),
    ...(vishti.length && { vishtiEnd: on(vishti[0].endUtc) }),
    ...(day.sunriseUtc && { sunrise: on(day.sunriseUtc) }),
    ...(day.sunsetUtc && { sunset: on(day.sunsetUtc) }),
    ...(windows && {
      rahuEnd: on(windows.rahuKaal.endUtc), afterTime: on(windows.yamaganda.endUtc),
      yamaStart: on(windows.yamaganda.startUtc),
      yama: range(windows.yamaganda), gulika: range(windows.gulika),
    }),
  };
  const fill = (pattern: string, values: Record<string, string>) =>
    pattern.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');
  function copy(id: string, extra: Record<string, string> = {}) {
    const key = 'v14-' + id;
    if (!reviewApprovals.has(key)) return undefined;
    const values = { ...params, ...extra };
    const pattern = message('modules/home/copy.yaml#messages/' + key, locale);
    if ([...pattern.matchAll(/\{(\w+)\}/g)].some(([, name]) => !values[name])) return undefined;
    const rendered = fill(pattern, values);
    return rendered.trim() || undefined;
  }
  const hardEnd = windows && [windows.rahuKaal, ...vishti, ...day.durmuhurta]
    .map(window => window.endUtc).reduce((latest, value) => Date.parse(latest) < Date.parse(value) ? value : latest);
  const extraArea = area === 'money' || area === 'love' || area === 'study' || area === 'health' ? area : undefined;
  const extraWindow = extraArea === 'health' ? routineWindow : startWindow ?? routineWindow;
  const extraHold = extraArea ? copy(extraArea + '-hold') : undefined;
  const extraRoutineTitle = extraArea && copy('act-' + extraArea + '-' + additionalActions[extraArea][1][0] + '-title');
  const extraHeadline = extraArea && extraWindow
    ? extraArea === 'health' || startWindow
      ? copy(extraArea + '-answer', { window: range(extraWindow) })
      : extraRoutineTitle && [extraRoutineTitle, copy('area-action-window', { window: range(extraWindow) })].join(' · ')
    : undefined;
  const suffix = area === 'work' || area === 'business' || area === 'tough' || area === 'family' ? area : undefined;
  const toughHold = area === 'tough' ? copy('tough-hold') ?? c.homeV14ToughHold : undefined;
  const noStartToday = !!daylight && !!windows && !startWindow;
  const headline = area === 'work' ? startWindow ? copy(startWindow.tone === 'Supportive' ? 'work-answer-good' : 'work-answer-steady',
    { window: range(startWindow) }) : later ? copy('work-answer-later') : undefined
    : area === 'tough' ? selected ? fill(c.homeV14ToughWindow, { window: range(selected) })
      : later ? fill(c.homeV14ToughLater, later) : toughHold
    : area === 'business' || area === 'family'
      ? noStartToday && (area === 'business' || familyNames?.child) ? copy(area + '-answer') : undefined
      : !area ? copy('low-answer') : extraHeadline ?? extraHold;
  const hold = area === 'work' ? startWindow ? undefined : later ? copy('work-sub-later') : copy('work-hold')
    : suffix === 'tough' && selected && hasBirthTime ? toughHold
    : suffix === 'business' && later ? copy('business-hold')
    : area === 'family' && noStartToday && later && familyNames?.child && familyNames.grownChild &&
      familyTones?.some(row => row.name === familyNames.child && (row.tone === 'Supportive' || row.tone === 'Steady')) &&
      familyTones?.some(row => row.name === familyNames.grownChild && row.tone)
      ? copy('family-hold', { child: familyNames.child, grownChild: familyNames.grownChild }) : extraHeadline ? extraHold : undefined;
  const laterAction = later ? fill(c.homeV14ActionLater, later) : c.homeV14ActionHold;
  function action(id: string, mode: 'start' | 'routine', variant = ''): Action | undefined {
    const title = copy('act-' + id + '-title');
    if (!title) return;
    const window = mode === 'start' ? startWindow : routineWindow;
    const finish = difficultTithi && (id === 'work-finish' || id === 'biz-collect')
      ? copy('act-' + id + '-text' + (id === 'work-finish' && !hasBirthTime ? '-nostar' : '')) : undefined;
    return window ? { title, detail: finish ?? range(window), tone: window.tone } : {
      title, detail: (later && variant ? copy('act-' + id + '-text' + variant) : undefined) ?? laterAction,
      tone: later ? 'another' : undefined,
    };
  }
  function toughActions(): Action[] {
    const window = routineWindow && range(routineWindow);
    const windowNote = window ? fill(c.homeV14ToughWindow, { window }) : laterAction;
    const morning = routineWindow && Number(new Intl.DateTimeFormat('en', {
      timeZone, hour: 'numeric', hourCycle: 'h23',
    }).format(new Date(routineWindow.startUtc))) < 12;
    const doctor = window && routineWindow?.tone === 'Steady' && routineWindow.endUtc === windows?.yamaganda.startUtc
      ? copy('act-tough-doctor-text', { window }) : undefined;
    const followup = window ? copy('act-tough-followup-text', { window }) : undefined;
    const hard = morning ? copy('act-tough-hard-text') : undefined;
    const rest = day.sunsetUtc && copy('act-tough-rest-text', { time: on(day.sunsetUtc) });
    return [
      { title: c.homeV14ToughDoctor, detail: doctor ?? [c.homeV14ToughDoctorNote, window || later ? windowNote : undefined].filter(Boolean).join(' ') },
      { title: c.homeV14ToughFollowup, detail: followup ?? [windowNote, c.homeV14ToughFollowupNote].join(' '),
        tone: routineWindow?.tone ?? (later ? 'another' : undefined) },
      { title: c.homeV14ToughHard, detail: [windowNote, hard ?? c.homeV14ToughHardNote].join(' '),
        tone: routineWindow?.tone ?? (later ? 'another' : undefined) },
      { title: c.homeV14ToughRest, detail: rest || c.homeV14ToughRestNote },
      { title: c.homeV14ToughBig, detail: startWindow ? range(startWindow) : laterAction,
        tone: startWindow?.tone ?? (later ? 'another' : undefined) },
    ];
  }
  function prompt(key: string) {
    if (key === 'fam-marriage') {
      const name = familyNames?.grownChild;
      return name ? copy('ask-q-' + key, { grownChild: name }) ?? fill(c.homeV14AskMarriageName, { name })
        : c.homeV14AskMarriage;
    }
    if (key === 'fam-exams') {
      const name = familyNames?.child;
      return name ? copy('ask-q-' + key, { child: name }) ?? fill(c.homeV14AskExamsName, { name }) : c.homeV14AskExams;
    }
    return key === 'fam-naming' ? c.homeV14AskNaming : copy('ask-q-' + key);
  }
  function fillNext(values: { nextDay: string; window: string }) {
    return c.homeV14NextWindow.replace('{nextDay}', values.nextDay).replace('{window}', values.window);
  }
  function businessTrip() {
    const standard = action('biz-trip', 'start');
    if (!standard || startWindow || !next || !windows) return standard;
    const weekdayShort = weekdaysShort[weekdayIndex];
    const localDirection = direction?.toLowerCase() as keyof typeof weekdayDirections;
    const directionKey = weekdayDirections[localDirection];
    const counter = copy('disha-counter-' + weekdayShort.toLowerCase());
    if (!directionKey || !counter) return standard;
    if (!hardEnd) return standard;
    const detail = copy('act-biz-trip-text', {
      time: on(next.startUtc), afterTime: on(hardEnd), weekday: c[`homeV14Weekday${weekdayShort}`],
      direction: c[directionKey], counter,
    });
    if (detail) remedyRules.push('v14-disha-counter-' + weekdayShort.toLowerCase());
    return { ...standard, detail: detail ?? standard.detail };
  }
  const dayDate = calendarDate({ instantUtc, timeZone });
  const weekdayIndex = day.vara ?? new Date(dayDate + 'T00:00:00Z').getUTCDay();
  const weekday = c[`homeV14Weekday${weekdaysShort[weekdayIndex]}`];
  const directions = kbJson('admin/vedic').resources['vedic/panchang/election-yogas.yaml'].disha_shoola as Record<string, string>;
  const direction = directions[weekdays[weekdayIndex]];
  const remedyRules: string[] = [];
  const civilDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  });
  const calendarLabel = (day: string) => civilDate.format(new Date(day + 'T12:00:00Z'));
  const list = new Intl.ListFormat(locale);
  const futureWeek = (weekDays ?? []).filter(row => row.date >= dayDate);
  const supportive = futureWeek.filter(row => row.tone === 'Supportive');
  const steady = futureWeek.filter(row => row.tone === 'Steady');
  const supportiveDate = supportive[0]?.date;
  const vinayaka = festivals?.find(item => item.id === 'vinayaka' && futureWeek.some(row => row.date === item.date));
  const weekCopy = area === 'work' && supportive.length && (steady.length || !hasBirthTime)
    ? copy('week-note-work' + (hasBirthTime ? '' : '-nostar'), {
      days: list.format(supportive.map(item => calendarLabel(item.date))),
      gentleDays: list.format(steady.map(item => calendarLabel(item.date))),
    })
      : area === 'family' && vinayaka ? copy('week-note-family', { date: calendarLabel(vinayaka.date) })
      : area === 'tough' && hasBirthTime && supportive.length === 1 && supportiveDate
        ? copy('week-note-tough', { day: calendarLabel(supportiveDate) })
        : undefined;
  const weekNote = weekCopy ?? (supportive.length
    ? fill(c.homeV15WeekSupportive, { days: list.format(supportive.map(item => calendarLabel(item.date))) })
    : undefined);
  const extraActions = extraArea ? additionalActions[extraArea].flatMap(([name, mode]): Action[] => {
    const title = copy('act-' + extraArea + '-' + name + '-title');
    if (!title) return [];
    const window = mode === 'start' ? startWindow : mode === 'routine' ? routineWindow : undefined;
    const detail = window && copy('area-action-window', { window: range(window) });
    return [{ title, detail: detail || extraHold || c.homeV15NoNextWindow, tone: window?.tone }];
  }) : [];
  const actions = area === 'work' ? [
    action('work-talk', 'start', '-later'), action('work-interview', 'start', '-later'),
    action('work-finish', 'routine'), action('work-bigstep', 'start'),
  ] : area === 'business' ? [
    action('biz-client', 'start', '-later'), action('biz-collect', 'routine'),
    businessTrip(), action('biz-sign', 'start'), action('biz-purchase', 'routine'),
  ] : area === 'tough' ? toughActions() : extraActions;
  const practices: (Practice | undefined)[] = [undefined, undefined, undefined, undefined, undefined];
  const practiceArea = hasBirthTime && suffix ? suffix : 'generic';
  const count = new Intl.NumberFormat(locale).format(child ? 5 : 11);
  const remedyCopy = (id: string, extra?: Record<string, string>) => {
    const text = copy(id, extra);
    if (text) remedyRules.push('v14-' + id);
    return text;
  };
  const practice = (titleKey: string, textKey: string, extra?: Record<string, string>): Practice | undefined => {
    const title = remedyCopy('rem-' + titleKey, extra);
    return title ? { title, detail: remedyCopy('rem-' + textKey, extra) } : undefined;
  };
  let practiceWhy: string | undefined;
  if (weekdayIndex === 1) {
    const deity = practiceArea === 'business' ? 'ganesha-shiva' : practiceArea === 'family' ? 'family' : 'shiva';
    const mantra = remedyCopy('mantra-shiva');
    practices[0] = practice('deity-' + deity, 'deity-' + deity + '-body' + (deity === 'shiva' ? '-' + practiceArea : ''));
    if (mantra) practices[1] = practice('mantra-title', 'mantra-body-sunrise-before', {
      mantra, count,
    });
    const kind = area && !hasBirthTime && certainSadeSati ? 'unknown'
      : (practiceArea === 'family' && !starFitsFamily) || (practiceArea === 'work' && !periodsFitWork) ? 'generic'
      : practiceArea;
    const eveningTime = eveningStar ? { time: on(eveningStar.startUtc) } : undefined;
    practices[2] = practice('kind-' + kind, 'kind-' + kind + '-body', kind === 'family' ? eveningTime : undefined);
    if (practiceArea === 'work' && periodsFitWork) practiceWhy = remedyCopy('rem-why-work');
    if (practiceArea === 'family' && starFitsFamily) practiceWhy = remedyCopy('rem-why-family', eveningTime);
    if (practiceArea === 'work' && periodsFitWork && mantra) {
      const mentorMantra = remedyCopy('mantra-guru');
      if (mentorMantra) practices[1] = practice('mantra-title', 'mantra-body-work', { mantra, mantra2: mentorMantra, count });
    }
    if (area !== 'health') practices[3] = practice('food-' + practiceArea, 'food-' + practiceArea + '-body');
    const habit = practiceArea === 'business' || practiceArea === 'tough' ? 'habit-' + practiceArea : 'habit-lamp';
    practices[4] = practice(habit, habit !== 'habit-lamp' ? habit + '-body'
      : practiceArea === 'family' ? 'habit-family-body'
      : periodsFitWork && practiceArea === 'work' ? 'habit-lamp-body-birds' : 'habit-lamp-body-plain');
  }
  const weekdaySet = (weekdayPractices as Partial<Record<number, readonly [string, string, string, string]>>)[weekdayIndex];
  if (weekdaySet) {
    const [deity, mantraId, slot, lord] = weekdaySet;
    practices[0] = practice('deity-' + deity, 'deity-' + deity + '-body');
    const mantra = remedyCopy('mantra-' + mantraId);
    if (mantra) practices[1] = practice('mantra-title', 'mantra-body-' + slot, { mantra, count });
    const kind = area === 'work' && periodsFitWork ? 'work' : slot;
    practices[2] = practice('kind-' + kind, 'kind-' + kind + '-body');
    practices[3] = practice('food-' + slot, 'food-' + slot + '-body');
    practices[4] = practice('habit-' + slot, 'habit-' + slot + '-body');
    if (area !== 'work' && !(area === 'tough' && satiPhase) && hasBirthTime && mainLord && mainLord !== lord && dashaKindLords.has(mainLord) && practices[2]) {
      const addition = remedyCopy('rem-kind-dasha-' + mainLord + '-body');
      if (addition) practices[2] = { ...practices[2], detail: [practices[2].detail, addition].filter(Boolean).join(' ') };
    }
  }
  if (weekdayIndex === 1 && area !== 'work' && !(area === 'tough' && satiPhase) && hasBirthTime && mainLord && mainLord !== 'moon' &&
    dashaKindLords.has(mainLord) && practices[2] && !(area === 'family' && starFitsFamily)) {
    const addition = remedyCopy('rem-kind-dasha-' + mainLord + '-body');
    if (addition) practices[2] = { ...practices[2], detail: [practices[2].detail, addition].filter(Boolean).join(' ') };
  }
  if (area === 'tough' && satiPhase && practices[2]) {
    practiceWhy = remedyCopy('rem-why-tough' + phaseSuffix);
    const deityDetail = practices[0]?.detail;
    if (weekdaySet && deityDetail && practiceWhy) {
      const sentences = new Intl.Segmenter(locale, { granularity: 'sentence' });
      const lead = sentences.segment(deityDetail)[Symbol.iterator]().next().value?.segment;
      const [, ...explanation] = [...sentences.segment(practiceWhy)];
      if (lead && explanation.length) {
        practiceWhy = [lead.trim(), ...explanation.map(sentence => sentence.segment.trim())].join(' ');
      }
    }
    const addition = remedyCopy('rem-kind-tough-sati' + phaseSuffix);
    if (addition) practices[2] = { ...practices[2], detail: [practices[2].detail, addition].filter(Boolean).join(' ') };
    if (satiPhase === 'rising') {
      const title = remedyCopy('rem-habit-tough-sati-rising');
      if (title) practices[4] = { title };
    } else if (satiPhase === 'middle') {
      practices[4] = practice('habit-tough', 'habit-tough-body') ?? practices[4];
    }
  }
  if (mainLord === 'rahu' || mainLord === 'ketu') remedyRules.push('home.remedy.dasha-node-omitted');
  const businessNotes = [
    businessWeek?.mercuryDay ? copy('week-note-business-mercury', { day: date.format(new Date(businessWeek.mercuryDay)) }) : undefined,
    businessWeek?.amavasyaDay ? copy('week-note-business-amavasya', { day: date.format(new Date(businessWeek.amavasyaDay)) }) : undefined,
  ].filter(Boolean);
  const phaseText = satiPhase ? copy('sati-phase-' + satiPhase) : undefined;
  const localHour = (value: string) => Number(new Intl.DateTimeFormat('en', {
    timeZone, hour: 'numeric', hourCycle: 'h23',
  }).format(new Date(value)));
  const starChange = Date.parse(day.nakshatra.endUtc);
  const covers = (at: number) => today.segments.find(segment =>
    Date.parse(segment.startUtc) <= at && at < Date.parse(segment.endUtc));
  const beforeStar = covers(starChange - 1);
  const afterStar = covers(starChange);
  const careAfterStar = hasBirthTime && !!afterStar?.taraDirection && afterStar.taraDirection !== 'support';
  const unknownLine = vishti.length && hardEnd ? copy('work-why-nostar-line', { afterTime: on(hardEnd) }) : undefined;
  const nameList = new Intl.ListFormat(locale);
  const steadyNames = familyTones?.filter(row => row.tone === 'Steady' || row.tone === 'Supportive').map(row => row.name) ?? [];
  const quietNames = familyTones?.filter(row => row.tone === 'Take care').map(row => row.name) ?? [];
  let why: string | undefined;
  if (area === 'tough' && windows && phaseText && localHour(windows.yamaganda.startUtc) < 12 &&
      Date.parse(windows.rahuKaal.endUtc) < Date.parse(windows.yamaganda.startUtc)) {
    why = copy('tough-why', { satiPhase: phaseText });
  } else if (area === 'work' && difficultTithi) {
    if (!hasBirthTime && unknownLine) why = copy('work-why-nostar', { unknownLine });
    else if (hasBirthTime && !moonUncertain && beforeStar?.taraDirection === 'support' && afterStar?.chandraDirection === 'support') {
      why = copy('work-why');
    } else if (vishti.length && later && nextHasBoth && noStartToday && careAfterStar) {
      why = copy('work-why-later');
    }
  } else if (area === 'business' && vishti.length && difficultTithi && noStartToday && careAfterStar) {
    why = copy('business-why');
  } else if (area === 'family' && vishti.length && steadyNames.length && quietNames.length && noStartToday) {
    why = copy('family-why', { steadyNames: nameList.format(steadyNames), quietNames: nameList.format(quietNames) });
  } else if (!area && difficultTithi) {
    why = copy('low-line');
  }
  if (!practiceWhy && weekdayIndex === 1 && practices.some(Boolean)) {
    const reason = !hasBirthTime && !moonUncertain ? 'unknown'
      : practiceArea === 'business' ? 'business' : !area ? 'low' : undefined;
    practiceWhy = (reason ? remedyCopy('rem-why-' + reason) : undefined)
      ?? remedyCopy('rem-deity-shiva-body-generic');
  }
  const askHint = copy('ask-hint-' + (suffix ?? 'low'));
  const showHora = routine.find(row => row.hora && Date.parse(row.hora.endUtc) > now);
  const leftOut = windows?.hora.find(hora =>
    preferredLords.has(hora.lord) && Date.parse(hora.startUtc) >= now &&
      day.durmuhurta.some(range => overlaps(hora, range)));
  const nextHora = windows?.hora.find(item => preferredLords.has(item.lord) && Date.parse(item.endUtc) > now &&
    ![windows.rahuKaal, ...day.durmuhurta, ...vishti].some(block => overlaps(item, block)));
  const hora = showHora?.hora ?? nextHora ?? leftOut;
  const planet = hora && (glossaryTerm(hora.lord, locale) ?? hora.lord);
  const earlier = hora && windows?.hora.filter(item => item.lord === hora.lord && Date.parse(item.endUtc) <= now).at(-1);
  const displayHora = hora && planet && (earlier && (showHora || nextHora)
    ? fill(c.homeNextHora, { planet, earlier: range(earlier), next: range(hora) })
    : showHora || nextHora ? c.homeV14HoraLine
    .replace('{planet}', planet).replace('{range}', range(hora)).replace('{use}', c.homeV14HoraTitleRoutine)
    : c.homeV14HoraLeftOut.replace('{planet}', planet).replace('{range}', range(hora)));
  const choghadiya = (windows?.choghadiya[day.sunsetUtc && now >= Date.parse(day.sunsetUtc) ? 'night' : 'day'] ?? []).flatMap(item => {
    const label = item.label.toLowerCase() as keyof typeof popular;
    const keys = Object.hasOwn(popular, label) ? popular[label] : undefined;
    return keys ? [{ name: keys[0], label: keys[1], startUtc: item.startUtc, endUtc: item.endUtc }] : [];
  });
  if (trace) {
    const active = today.segments.find(segment => Date.parse(segment.startUtc) <= now && now < Date.parse(segment.endUtc));
    trace({
      tara: hasBirthTime ? active?.tara ?? null : null,
      chandraHouse: moonUncertain ? null : active?.chandraHouse ?? null,
      tithiClass: today.tithiClass,
      ruleIds: active?.ruleIds ?? [],
      remedyRules,
    });
  }
  const rowKey = area === 'work' ? 'routine' : area === 'business' ? 'biz-back'
    : area === 'family' ? 'fam-doctor' : area === 'tough' ? 'tough-easy' : undefined;
  const timingLabel = rowKey ? copy('time-' + rowKey + '-title') : extraRoutineTitle;
  const timingDetail = rowKey ? copy('time-' + rowKey + '-text') : extraHold;
  const best = hasBirthTime ? routine.find(item => Date.parse(item.endUtc) > now) : undefined;
  return {
    area, headline, hold, timingLabel, timingDetail,
    headlineUntil: area === 'tough' ? selected?.endUtc : extraHeadline ? extraWindow?.endUtc : undefined,
    best: best ? { startUtc: best.startUtc, endUtc: best.endUtc } : undefined, actions: actions.filter((item): item is Action => !!item), practices,
    practiceWhy, why, askHint,
    windows: routine.map(({ hora, ...item }) => item).sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc)),
    nextStartDay: next, choghadiya, weekday, weekdayIndex, direction,
    day: dayDate,
    tone: (extraHeadline ? extraWindow?.tone : selected?.tone) ?? (area === 'tough' ? undefined : 'Steady' as const),
    moonUncertain,
    season: {
      period: periodsFitWork && area === 'work' ? copy('season-work-dasha')
        : periodsFitWork && area === 'business' ? copy('season-biz-dasha') : undefined,
      saturnTitle: satiPhase ? copy('season-saturn-title' + phaseSuffix) : undefined,
      saturn: satiPhase && (area === 'work' || area === 'family' || area === 'tough')
        ? copy('season-saturn-' + area + phaseSuffix) : undefined,
      jupiterTitle: !moonUncertain && jupiterSupport && area ? copy(area === 'tough' ? 'season-jupiter-tough-title' : 'season-jupiter-title') : undefined,
      jupiter: !moonUncertain && jupiterSupport && jupiterUntil && suffix ? copy('season-jupiter-' + (area === 'business' ? 'biz' : suffix),
        { date: date.format(new Date(jupiterUntil)) }) : undefined,
    },
    weekNote: businessNotes.length ? businessNotes.join(' ') : weekNote ?? (later ? fillNext(later) : undefined),
    hora: displayHora ? { line: displayHora, leftOut: !showHora && !nextHora } : null,
    prompts: (rule?.ask ?? ['low-moon', 'low-start', 'low-amavasya'])
      .map(prompt).filter((line): line is string => !!line),
  };
}
