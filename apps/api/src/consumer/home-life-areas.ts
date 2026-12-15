import { catalogue, isHomeArea, validHomeInterests, type HomeArea, type Locale } from '@bhava360/i18n';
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
type Today = Awaited<ReturnType<typeof getConsumerTodayFacts>>['today'];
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

const reviewApprovals: ReadonlySet<string> = new Set();
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const weekdaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function homeAreaDay({ options, day, today, vishti, next, locale, environment, instantUtc, timeZone, hasBirthTime, sadeSati, child, moonUncertain, familyNames, mainLord, subLord, saturnPhase, jupiterSupport, jupiterUntil, weekDays, festivals, trace }: {
  options: HomeOptions;
  day: Calendar;
  today: Today;
  vishti: HomeRange[];
  next: Future | null;
  locale: Locale;
  environment: string;
  instantUtc: string;
  timeZone: string;
  hasBirthTime: boolean;
  sadeSati: boolean;
  child: boolean;
  moonUncertain: boolean;
  familyNames?: { grownChild?: string; child?: string };
  mainLord?: string | null;
  subLord?: string | null;
  saturnPhase?: 'rising' | 'middle' | 'closing' | null;
  jupiterSupport?: boolean;
  jupiterUntil?: string;
  weekDays?: readonly { date: string; tone?: Window['tone'] | null }[] | null;
  festivals?: readonly { id: string; date: string }[];
  trace?: (evidence: HomeAreaTrace) => void;
}) {
  const c = catalogue(locale);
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
  const newStarts = rank(true).filter(window => window.tone !== 'Take care' && Date.parse(window.endUtc) > now);
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: 'numeric', minute: 'numeric' });
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
  const range = (window: HomeRange) => time.formatRange(new Date(window.startUtc), new Date(window.endUtc));
  const on = (instant: string) => time.format(new Date(instant));
  const routineWindow = routine.find(window => Date.parse(window.endUtc) > now);
  const startWindow = newStarts[0];
  const selected = startWindow ?? (area === 'tough' ? routineWindow : undefined);
  const later = next && { nextDay: date.format(new Date(next.startUtc)), window: range(next) };
  const tithi = glossaryTerm(day.tithi.name.toLowerCase(), locale) ?? day.tithi.name;
  const params: Record<string, string> = {
    ...(later && { ...later, day: later.nextDay }), tithi,
    until: on(day.nakshatra.endUtc), time: on(day.nakshatra.endUtc),
    ...(vishti.length && { vishtiEnd: on(vishti[0].endUtc) }),
    ...(day.sunsetUtc && { sunset: on(day.sunsetUtc) }),
    ...(windows && {
      rahuEnd: on(windows.rahuKaal.endUtc), afterTime: on(windows.yamaganda.startUtc),
      yama: range(windows.yamaganda), gulika: range(windows.gulika),
    }),
  };
  const fill = (pattern: string, values: Record<string, string>) =>
    pattern.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');
  function copy(id: string, extra: Record<string, string> = {}) {
    const key = 'v14-' + id;
    if (environment !== 'test' && !reviewApprovals.has(key)) return undefined;
    const values = { ...params, ...extra };
    const pattern = message('modules/home/copy.yaml#messages/' + key, locale);
    if ([...pattern.matchAll(/\{(\w+)\}/g)].some(([, name]) => !values[name])) return undefined;
    const rendered = fill(pattern, values);
    return rendered.trim() || undefined;
  }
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
  const headline = area === 'work' ? startWindow ? copy(startWindow.tone === 'Supportive' ? 'work-answer-good' : 'work-answer-steady',
    { window: range(startWindow) }) : later ? copy('work-answer-later') : undefined
    : area === 'tough' ? selected ? fill(c.homeV14ToughWindow, { window: range(selected) })
      : later ? fill(c.homeV14ToughLater, later) : toughHold
    : area === 'business' || area === 'family' ? copy(area + '-answer') : !area ? copy('low-answer') : extraHeadline ?? extraHold;
  const hold = area === 'work' ? startWindow ? undefined : later ? copy('work-sub-later') : copy('work-hold')
    : suffix === 'tough' && selected && hasBirthTime ? toughHold
    : suffix === 'business' && later ? copy('business-hold') : extraHeadline ? extraHold : undefined;
  const laterAction = later ? fill(c.homeV14ActionLater, later) : c.homeV14ActionHold;
  function action(id: string, mode: 'start' | 'routine', variant = ''): Action | undefined {
    const title = copy('act-' + id + '-title');
    if (!title) return;
    const window = mode === 'start' ? startWindow : routineWindow;
    return window ? { title, detail: range(window), tone: window.tone } : {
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
  const todayDate = calendarDate({ instantUtc, timeZone });
  const civilDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  });
  const calendarLabel = (day: string) => civilDate.format(new Date(day + 'T12:00:00Z'));
  const list = new Intl.ListFormat(locale);
  const futureWeek = (weekDays ?? []).filter(row => row.date >= todayDate);
  const supportive = futureWeek.filter(row => row.tone === 'Supportive');
  const steady = futureWeek.filter(row => row.tone === 'Steady');
  const supportiveDate = supportive[0]?.date;
  const festival = (id: string, weekday?: number) => festivals?.find(item => item.id === id &&
    futureWeek.some(row => row.date === item.date) &&
    (weekday === undefined || new Date(item.date + 'T00:00:00Z').getUTCDay() === weekday));
  const tradeDay = supportive.find(row => new Date(row.date + 'T00:00:00Z').getUTCDay() === 3);
  const vinayaka = festival('vinayaka');
  const weekCopy = area === 'work' && supportive.length && (steady.length || !hasBirthTime)
    ? copy('week-note-work' + (hasBirthTime ? '' : '-nostar'), {
      days: list.format(supportive.map(item => calendarLabel(item.date))),
      gentleDays: list.format(steady.map(item => calendarLabel(item.date))),
    }) : area === 'business' && hasBirthTime && tradeDay && festival('amavasya', 2)
      ? copy('week-note-business', { day: calendarLabel(tradeDay.date) })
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
    action('biz-trip', 'start'), action('biz-sign', 'start'), action('biz-purchase', 'routine'),
  ] : area === 'tough' ? toughActions() : extraActions;
  const weekdayIndex = day.vara;
  const weekday = weekdayIndex === null ? undefined : c[`homeV14Weekday${weekdaysShort[weekdayIndex]}`];
  const directions = kbJson('admin/vedic').resources['vedic/panchang/election-yogas.yaml'].disha_shoola as Record<string, string>;
  const direction = weekdayIndex === null ? undefined : directions[weekdays[weekdayIndex]];
  const practices: (Practice | undefined)[] = [undefined, undefined, undefined, undefined, undefined];
  const practiceArea = hasBirthTime && suffix ? suffix : 'generic';
  const remedyRules: string[] = [];
  const practice = (titleKey: string, textKey: string, extra?: Record<string, string>): Practice | undefined => {
    const title = copy('rem-' + titleKey, extra);
    if (title) remedyRules.push('v14-rem-' + titleKey, 'v14-rem-' + textKey);
    return title ? { title, detail: copy('rem-' + textKey, extra) } : undefined;
  };
  if (weekdayIndex === 1) {
    const deity = practiceArea === 'business' ? 'ganesha-shiva' : practiceArea === 'family' ? 'family' : 'shiva';
    const mantra = copy('mantra-shiva');
    practices[0] = practice('deity-' + deity, 'deity-' + deity + '-body' + (deity === 'shiva' ? '-' + practiceArea : ''));
    if (mantra) practices[1] = practice('mantra-title', 'mantra-body-sunrise-before', {
      mantra, count: new Intl.NumberFormat(locale).format(child ? 5 : 11),
    });
    const star = day.nextNakshatra.name;
    const starFitsFamily = star.toLowerCase() === 'anuradha';
    const periodsFitWork = mainLord === 'jupiter' && subLord === 'mars';
    const kind = area && !hasBirthTime && sadeSati ? 'unknown'
      : (practiceArea === 'family' && !starFitsFamily) || (practiceArea === 'work' && !periodsFitWork) ? 'generic'
      : practiceArea;
    practices[2] = practice('kind-' + kind, 'kind-' + kind + '-body',
      { star: glossaryTerm(star.toLowerCase(), locale) ?? star });
    if (area === 'tough' && sadeSati && practices[2]) {
      const addition = copy('rem-kind-tough-sati');
      if (addition) practices[2] = { ...practices[2], detail: [practices[2].detail, addition].filter(Boolean).join(' ') };
    }
    if (area !== 'health') practices[3] = practice('food-' + practiceArea, 'food-' + practiceArea + '-body');
    practices[4] = practice('habit-lamp', practiceArea === 'work' && periodsFitWork
      ? 'habit-lamp-body-birds' : 'habit-lamp-body-plain');
  }
  if (weekdayIndex === 6 && sadeSati) {
    const deity = copy('rem-deity-shiva-body-tough-sati');
    if (deity) practices[0] = { title: deity };
  }
  const practiceReason = !hasBirthTime && !moonUncertain ? 'unknown'
    : practiceArea === 'work' && mainLord === 'jupiter' ? 'work'
    : practiceArea === 'business' ? 'business'
    : practiceArea === 'family' && day.nextNakshatra.name.toLowerCase() === 'anuradha' ? 'family'
    : practiceArea === 'tough' && saturnPhase === 'closing' ? 'tough'
    : !area ? 'low' : undefined;
  const practiceWhy = weekdayIndex === 1 && practices.some(Boolean)
    ? copy(practiceReason ? 'rem-why-' + practiceReason : 'rem-deity-shiva-body-generic')
    : undefined;
  const askHint = message('modules/home/copy.yaml#messages/v14-ask-hint-' + (suffix ?? 'low'), locale);
  const showHora = routine.find(row => row.hora);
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
  const timingDetail = rowKey && rowKey !== 'fam-doctor' ? copy('time-' + rowKey + '-text') : extraHold;
  const best = hasBirthTime ? routine.find(item => Date.parse(item.endUtc) > now) : undefined;
  return {
    area, headline, hold, timingLabel, timingDetail,
    headlineUntil: area === 'tough' ? selected?.endUtc : extraHeadline ? extraWindow?.endUtc : undefined,
    best: best ? { startUtc: best.startUtc, endUtc: best.endUtc } : undefined, actions: actions.filter((item): item is Action => !!item), practices, practiceWhy, askHint,
    windows: routine.map(({ hora, ...item }) => item).sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc)),
    nextStartDay: next, choghadiya, weekday, direction,
    day: todayDate,
    tone: (extraHeadline ? extraWindow?.tone : selected?.tone) ?? (area === 'tough' ? undefined : 'Steady' as const),
    moonUncertain,
    season: {
      period: hasBirthTime && area === 'work' ? copy('season-work-dasha')
        : hasBirthTime && area === 'business' ? copy('season-biz-dasha') : undefined,
      saturnTitle: saturnPhase === 'closing' ? copy('season-saturn-title') : undefined,
      saturn: saturnPhase === 'closing' && (area === 'work' || area === 'family' || area === 'tough')
        ? copy('season-saturn-' + area) : undefined,
      jupiterTitle: jupiterSupport && area ? copy(area === 'tough' ? 'season-jupiter-tough-title' : 'season-jupiter-title') : undefined,
      jupiter: jupiterSupport && jupiterUntil && suffix ? copy('season-jupiter-' + (area === 'business' ? 'biz' : suffix),
        { date: date.format(new Date(jupiterUntil)) }) : undefined,
    },
    weekNote,
    hora: displayHora ? { line: displayHora, leftOut: !showHora } : null,
    prompts: (rule?.ask ?? ['low-moon', 'low-start', 'low-amavasya'])
      .map(prompt).filter((line): line is string => !!line),
  };
}
