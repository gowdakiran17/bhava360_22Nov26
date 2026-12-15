'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Card, GlyphIcon, Sheet } from '@bhava360/ui';
import { WhyAnswer } from './home-sheets';
import type { NowModel } from './now';
import { fill } from './chrome';
import { PeriodView, type HomePeriod } from './period-view';
import { Ask } from './ask';
import { areaOptions, type Area } from './choice';
import type { TodayModel, WindowRow } from './today';
import { Astrolabe, AreasStars, ActionsStars, AheadStars, AskStars, CareMark, PracticesStars, PracticesStrip,
  SeasonStars, SkyStrip, SteadyMark, SupportiveMark, TimesStars, WeekStars, WorkTileIcon, MoneyTileIcon, FamilyTileIcon,
  DeityIcon, MantraIcon, KindIcon, FoodIcon, PracticeLampIcon, PanchangStars, TithiIcon, NakshatraIcon,
  YogaIcon, KaranaIcon, WeekdayIcon, DirectionIcon, JupiterArt, SaturnArt } from './story-art';
import { StoryTabs } from './story';
import './today.css';
import './v14.css';

type Tone = NonNullable<WindowRow['tone']> | 'another';
export type DayAction = { title: string; detail?: string; tone?: Tone; profileId?: string };
export type Practice = { title: string; detail?: string };
type Choghadiya = {
  name: 'Amrit' | 'Shubh' | 'Labh' | 'Chal' | 'Kaal' | 'Rog' | 'Udveg';
  label: 'VeryGood' | 'Good' | 'Trade' | 'Moving' | 'Care';
  time: string;
};
export type DayViewModel = TodayModel & {
  area?: Area;
  hold?: string;
  actions?: DayAction[];
  practices?: (Practice | undefined)[];
  practiceWhy?: string;
  weekNote?: string;
  localDate?: string;
  choghadiya?: Choghadiya[];
  moonIcon?: string;
  hora?: { line: string; leftOut?: boolean };
  keepClear?: string;
  unknown?: boolean;
  moonUncertain?: boolean;
  lowData?: boolean;
  city?: string;
  moment?: string;
  nowTimes?: NowModel;
  sadeSati?: { title: string; detail?: string };
  panchangRows?: { label: string; value: string }[];
  askHint?: string;
  askFallback?: boolean;
};

const areaSections = ['work', 'business', 'family', 'tough'] as const;
const practiceRows = [
  ['Deity', '♧', DeityIcon], ['Mantra', '📿', MantraIcon], ['Kind', '🤲', KindIcon], ['Food', '🥣', FoodIcon], ['Habit', '🪔', PracticeLampIcon],
] as const;

export function DayView({ locale, model, story, retry, onChoose, share, remind, onNow, onLocation, onSwitch, onMember }: {
  locale: Locale;
  model: DayViewModel;
  story?: boolean;
  retry?: () => void;
  onChoose?: () => void;
  share?: () => void;
  onNow?: () => void;
  onLocation?: () => void;
  onSwitch?: (id: string) => void;
  onMember?: (id: string) => void;
  remind?: { label: string; onClick: () => void };
}) {
  const c = catalogue(locale);
  const [activity, setActivity] = useState<DayAction>();
  const [practicesOpen, setPracticesOpen] = useState(false);
  const [why, setWhy] = useState(false);
  const [sheet, setSheet] = useState<'day' | 'names' | 'actions'>();
  const [period, setPeriod] = useState<HomePeriod>();
  const { area, day, times, actions, practices, prompts, week, periods, shifts, upcoming, sky } = model;
  const suffix = area && areaSections.find(item => item === area);
  const sectionArea =
    suffix === 'work' ? 'Work' : suffix === 'business' ? 'Business' : suffix === 'family' ? 'Family'
      : suffix === 'tough' ? 'Tough' : undefined;
  const areaTitle = area && c[`homeV14Chip${areaOptions[area].label}`];
  const areaTiles = [...(day?.areas ?? [])];
  if (areaTitle && day?.tone && !areaTiles.some(tile => tile.label === areaTitle)) {
    areaTiles.push({ label: areaTitle, tone: day.tone });
  }
  const title = area ? c[`homeV14Kick${areaOptions[area].label}`] : c.homeV14KickGeneral;
  const href = (path: string) => path + (path.includes('?') ? '&' : '?') + 'lang=' + locale;
  const link = (label: string, path: string, accessibleLabel?: string) => <a className="today-action" href={href(path)} aria-label={accessibleLabel}>{label} <span aria-hidden="true">›</span></a>;
  const button = (label: string, onClick: () => void) => <button type="button" className="today-action" onClick={onClick}>{label} <span aria-hidden="true">›</span></button>;
  const missing = <p className="today-missing">{c.homeV15Unavailable}</p>;
  const noActions = <p className="today-missing">{c.homeV15NoActions}</p>;
  const hasPractices = practices?.some(Boolean);
  const practiceFoot = story ? 'pfoot' : undefined;
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const hasAreaPrompts = !model.askFallback && !!prompts?.length;
  const currentDate = model.localDate ?? week?.find(item => item.today)?.date;
  const betterDays = (week ?? []).filter(item => currentDate && item.date > currentDate && item.tone === 'Supportive')
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const betterDayLabel = (date: string) => dayFormat.format(new Date(date + 'T12:00:00Z'));
  const weekNote = model.weekNote ?? (betterDays.length ? fill(c.homeV15WeekSupportive, {
    days: new Intl.ListFormat(locale).format(betterDays.map(item => betterDayLabel(item.date))),
  }) : c.homeV15NoSupportiveDays);
  const whyReasons = day?.why
    ? [...new Set(Array.from(new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(day.why),
      ({ segment }) => segment.trim()).filter(Boolean))]
    : undefined;
  const toneLabel = (tone: Tone) => ({
    Supportive: c.panLiveSupportive,
    Steady: c.panLiveSteady,
    'Take care': c.panLiveTakeCare,
    another: c.homeV14PillAnother,
  })[tone];
  const toneMarks = { Supportive: SupportiveMark, Steady: SteadyMark, 'Take care': CareMark, another: SteadyMark };
  const pill = (tone: Tone, answer = false) => {
    const Mark = toneMarks[tone];
    return <span className="today-pill" data-tone={tone === 'another' ? 'Steady' : tone}>
      {story && <Mark />}
      {answer ? (story ? '' : '● ') + (tone === 'Supportive' ? c.homeV14DaySupportive : tone === 'Steady' ? c.homeV14DaySteady : c.homeV14DayGentle) : toneLabel(tone)}
    </span>;
  };
  const strips = {
    areas: [c.homeV15ChapterI, AreasStars, 'inner'],
    actions: [c.homeV15ChapterII, ActionsStars, 'work'],
    times: [c.homeV15ChapterIII, TimesStars, 'money'],
    practices: [c.homeV15ChapterIV, PracticesStrip, 'sky'],
    ask: [c.homeV15ChapterV, AskStars, 'love'],
    week: [c.homeV15ChapterVI, WeekStars, 'work'],
    season: [c.homeV15ChapterVII, SeasonStars, 'family'],
    ahead: [c.homeV15ChapterVIII, AheadStars, 'money'],
    sky: [c.homeV15ChapterIX, SkyStrip, 'sky'],
  } as const;
  function section(id: keyof typeof strips, heading: string, content?: ReactNode, edge?: ReactNode) {
    if (story && !model.lowData) {
      const [chapter, Illustration, tint] = strips[id];
      return <section id={'home-' + id} className={`today-section today-${id} ch`}>
        <header className={`strip ${tint === 'sky' ? 'sky' : 'strip-' + tint}`}>
          {id === 'practices' && <PracticesStars />}
          <Illustration />
          <div className="num">{chapter}</div>
          <h2>{heading}</h2>{edge}
        </header>
        <div className="cb">{content || missing}{retry && button(c.homeLiveRetry, retry)}</div>
      </section>;
    }
    return <section id={'home-' + id} className={'today-section today-' + id}>
      <header className="today-heading"><h2>{heading}</h2>{edge}</header>
      <Card>{content || missing}{retry && button(c.homeLiveRetry, retry)}</Card>
    </section>;
  }
  function actionRows(items: DayAction[]) {
    return <ol className="v14-actions">{items.map((item, index) => <li key={item.title}>
      {story && <span className="live-step" aria-hidden="true">{index + 1}</span>}
      <div><button type="button" className="today-action v14-action-label" onClick={() => setActivity(item)}>{item.title}</button>{item.detail && <p>{item.detail}</p>}</div>
      {item.tone && pill(item.tone)}
    </li>)}</ol>;
  }
  function timeRows(rows: WindowRow[]) {
    return <ul className="today-windows">{rows.map(row => <li key={row.id} data-current={row.current}>
      <strong>{row.current && <small className="today-now">{c.homeV14NowTag}</small>}{row.time}</strong>
      <div><b>{row.title}</b>{row.detail && <p>{row.detail}</p>}</div>{row.tone && pill(row.tone)}
    </li>)}</ul>;
  }
  function track(times: NonNullable<DayViewModel['times']>) {
    return (
        <div className="today-track">
          <div className="today-track-line" aria-hidden="true">
            {(times.bands ?? times.rows).map(row => row.range && <span key={row.id} data-tone={row.tone}
              style={{ left: row.range[0] + '%', width: row.range[1] - row.range[0] + '%' }} />)}
            {times.now != null && <i style={{ left: times.now + '%' }} />}
          </div>
          <div className="today-track-labels"><span>{times.rise}</span><span>{c.homeV13Noon}</span><span>{times.set}</span></div>
        </div>
    );
  }
  const timeSection = sectionArea ? c[`homeV14Times${sectionArea}`] : c.homeV14TimesGeneral;
  const weekHeading = sectionArea === 'Business' ? c.homeV14WeekBusiness
    : sectionArea ? c[`homeFigWeek${sectionArea}`] : c.homeTabWeek;
  const addTime = link(c.homeV13AddTime, '/more/me/family?manage=1');
  if (model.lowData && !area && onChoose) return <div className="today-content v14-day">
    <Card>
      <small>{c.homeV14PickPrompt}</small>
      <h2>{c.homeFigLowTitle}</h2>
      <p>{c.homeNoInterestsHint}</p>
      {button(c.homeFigPickAreas, onChoose)}
    </Card>
    {retry && <aside className="v14-dashed" role="status">
      <strong>{c.homeFigLowError}</strong>
      {!!model.panchangRows?.length && <p>{c.homeFigLowSaved}</p>}
      {button(c.homeLiveRetry, retry)}
    </aside>}
    {section('sky', model.city ? c.homeFigLowSky.replace('{city}', model.city) : c.homeTodayPanchang,
      model.panchangRows?.length ? <dl className="v14-kv">{model.panchangRows.map(row =>
        <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl> : undefined)}
  </div>;
  return <div className="today-content v14-day">
    {story ? <StoryTabs locale={locale} onSelect={setPeriod} /> : <div className="plus-switch" role="group" aria-label={c.navigation}>
      <button type="button" aria-pressed="true">{c.today}</button>
      <button type="button" onClick={() => setPeriod('week')}>{c.homeTabWeek}</button>
      <button type="button" onClick={() => setPeriod('month')}>{c.homeTabMonth}</button>
    </div>}
    {model.unknown && <aside className="v14-dashed">
      <strong>{c.homeFigUnknownTitle}</strong><p>{model.moonUncertain ? c.homeV14MoonSignTwo : c.homeFigUnknownBody}</p>{addTime}
    </aside>}
    {model.lowData && <aside className="v14-dashed">
      <strong>{c.homeV14LowTitle}</strong>{model.city && <p>{c.homeV14LowBody.replace('{city}', model.city)}</p>}
      {retry && button(c.homeLiveRetry, retry)}
    </aside>}
    {onChoose && !area && <aside className="v14-dashed">
      <strong>{c.homeV14LowMatters}</strong> {button(c.homeV14LowChoose, onChoose)}
    </aside>}
    <section id="home-answer" className={`today-section today-period v14-answer${story ? " ch" : ""}`}>
      <Card>
        <header className="today-heading"><h2>{title}</h2>{day?.tone && pill(day.tone, true)}</header>
        {day?.verdict ? <h3 className={story ? "pq" : undefined}>{day.verdict}</h3> : <p>{c.homeV15NoAreaReading}</p>}
        {model.hold && <p className={story ? "v14-hold dcap" : "v14-hold"}>{model.hold}</p>}
        {day?.ai && <p className={story ? "today-ai quote" : "today-ai"}><AIBadge label={c.aiBadge} /> {day.ai}</p>}
        {(remind || share) && <div className="v14-answer-buttons">
          {remind && <button type="button" className="v14-chip" onClick={remind.onClick}>{remind.label}</button>}
          {share && <button type="button" className="v14-chip" onClick={share}>{c.homeV14Share}</button>}
        </div>}
        {button(c.homeV14Why, () => setWhy(true))}
        {story && !!whyReasons?.length && <div className="whyb">{whyReasons.join(' ')}</div>}
        <WhyAnswer locale={locale} reasons={whyReasons} open={why} close={() => setWhy(false)} />
        {!day?.verdict && retry && button(c.homeLiveRetry, retry)}
      </Card>
    </section>
    {story && !model.lowData && section('areas', c.homeV15Areas, areaTiles.length ? <div className="tiles">
      {areaTiles.map((tile, index) => {
        const Icon = index === 0 ? WorkTileIcon : index === 1 ? MoneyTileIcon : FamilyTileIcon;
        return <div key={tile.label} className="tile" data-area-card={index % 4}>
          <span className="big"><Icon /></span><h3>{tile.label}</h3>
          {tile.label === areaTitle && model.hold && <p>{model.hold}</p>}
          {pill(tile.tone)}
        </div>;
      })}
    </div> : undefined)}
    {section('actions', sectionArea ? c[`homeV14Actions${sectionArea}`] : title,
      actions?.length || area === 'family' ? <>
        {actions?.length ? actionRows(actions) : noActions}
        {area === 'family' && <div className="v14-naming">
          <div><strong>{c.homeV14NamingTitle}</strong><p>{c.homeV14NamingBody}</p></div>
          {link(c.homeV14NamingOpen, '/more/baby-names')}
        </div>}
      </> : noActions,
      area === 'family' ? link(c.homeV14AddFamily, '/more/me/family?add=1') : button(c.homeV14ActionsAll, () => setSheet('actions')))}
    {area === 'tough' && <aside className="v14-dashed">
      {model.sadeSati ? <><strong>{model.sadeSati.title}</strong>{model.sadeSati.detail && <p>{model.sadeSati.detail}</p>}</> : missing}
      {link(c.chartSaturn, '/chart/transits/sade-sati')}
    </aside>}
    {area === 'tough' && <aside className="v14-dashed"><strong>{c.homeV14HelplineTitle}</strong><p>{c.homeV14HelplineBody}</p></aside>}
    {section('times', model.moment ? fill(c.homeFigTimesNow, { section: timeSection, time: model.moment.replaceAll(/\s+/g, '\u00a0') }) : timeSection, <>
      {times ? <>
        {track(times)}
        {times.rows.length ? timeRows(times.rows) : missing}
      </> : missing}
      {(model.nowTimes || onNow) && <dl className="v14-kv">
        <div><dt>{c.plusHora}</dt><dd>{model.nowTimes?.hora ?? c.homeV15Unavailable}</dd></div>
        <div><dt>{c.plusChoghadiya}</dt><dd>{model.nowTimes?.choghadiya ?? c.homeV15Unavailable}</dd></div>
        <div><dt>{c.homeFigNext}</dt><dd>{model.nowTimes?.next ?? c.homeV15NoNextWindow}</dd></div>
      </dl>}
      {model.hora && <div className="v14-hora">
        {!model.hora.leftOut && <b>{c.homeV14HoraTitle}</b>}
        <p>{model.hora.line}</p>
      </div>}
      <div className="v14-hora">
        <b>{c.homeV14ChogTitle} · {button(c.homeV14ChogNames, () => setSheet('names'))}</b>
        {model.choghadiya?.length ? <ol className="v14-chog">
          {model.choghadiya.map(item => <li key={item.time} data-kind={item.label}>{c[`homeV14Chog${item.name}`]} · {item.label === 'Care' ? c.panLiveTakeCare : item.label === 'Moving' ? c.steady : c.supportive}<small>{item.time}</small></li>)}
        </ol> : missing}
      </div>
      {model.keepClear && <p className="today-start">{model.keepClear}</p>}
      {times?.note && <p className="today-start">{times.note}</p>}
    </>, <div className="v14-area-chips">
      {onNow && button(c.homeFigNowLink, onNow)}
      {button(c.homeFullDay, () => setSheet('day'))}
    </div>)}
    {onLocation && model.city && <button type="button" className="today-action" onClick={onLocation}>📍 {model.city}</button>}
    {section('practices', story ? c.homeV15Practices : c.homeV14Remedies, <div className={story ? 'dsky' : undefined}>
      <p className={story ? "psub" : undefined}>{c.homeV14RemSub}</p>
      <ul className="v14-practices">{practiceRows.map(([key, icon, Illustration], index) => <li key={key} className={story ? 'dp' + (key === 'Mantra' ? ' mantra' : '') : undefined}>
        <span className={story ? "halo" : "v14-practice-icon"} aria-hidden="true">{story ? <Illustration /> : icon}</span>
        <div><small>{c[`homeV14Rem${key}`]}</small>
          {practices?.[index] && <><strong>{practices[index]?.title}</strong>{practices[index]?.detail && <p>{practices[index]?.detail}</p>}</>}
        </div>
      </li>)}</ul>
      {!hasPractices ? <p className={practiceFoot}>{c.homeV15PracticesUnavailable}</p>
        : practices?.some(item => !item) && <p className={practiceFoot}>{c.homeV14RemInReview}</p>}
      <p className={practiceFoot}>{c.homeV14RemFoot}</p>
      {model.unknown && <p className="today-start">{c.homeV14RemMoreTitle}</p>}
      {hasPractices ? button(c.homeFigPracticesAll, () => setPracticesOpen(true)) : link(c.homeFigPracticesAll, '/practices')}
      {model.practiceWhy && (story ? <div className="whyb"><b>{c.homeV14RemWhy}</b>{model.practiceWhy}</div> : <details><summary>{c.homeV14RemWhy}</summary><p>{model.practiceWhy}</p></details>)}
    </div>, <a className="v14-practice-link" href={href('/practices')}>{c.practiceLink}</a>)}
    {section('ask', c.homeV14AskTitle, <><strong>{hasAreaPrompts ? c.homeFigAskDay : c.homeV15AskDay}</strong><Ask locale={locale} href={href('/ask')} prompts={prompts?.length ? prompts : [c.homeAskWork, c.homeAskMoney, c.homeAskFamily]}
      hint={model.askHint ?? (hasAreaPrompts ? undefined : c.homeV15AskDay)} compact /></>)}
    {section('week', weekHeading, <>
      {!!week?.length && <>
      <div className="today-week-strip">{week.map(item => <a key={item.date} href={href('/planning?view=week&date=' + item.date)}
        aria-current={item.today ? 'date' : undefined}>
        {item.keyDate && <i className="today-key-date" />}
        <small>{item.day}</small><b>{item.number}</b>
        {item.tone && (story ? <span className="dot" data-tone={item.tone}>{(() => {
          const Mark = toneMarks[item.tone];
          return <Mark />;
        })()}</span> : <i className="today-dot" data-tone={item.tone} />)}
        <span className="sr-only">{item.tone && toneLabel(item.tone)}</span>
      </a>)}</div>
      <div className="today-legend">{(['Supportive', 'Steady', 'Take care'] as const).map(tone =>
        <span key={tone}><i className="today-dot" data-tone={tone} />{toneLabel(tone)}</span>)}
        <span><i className="today-dot today-key-date" />{c.homeV13KeyDate}</span>
      </div>
      </>}
      <p className="v14-hold">{weekNote}</p>
    </>, link(c.homeV13Planner, '/planning'))}
    {section('season', area ? c.homeFigSeason : c.homeV14LowPeriodsTitle, <>
      {model.unknown ? <div className="v14-dashed"><strong>{c.homeV14PeriodsNeedTitle}</strong>
        <p>{c.homeV14PeriodsNeedBody}</p>{addTime}</div> : periods?.length ? periods.map(item =>
          <div key={item.label} className="today-chapter"><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}
            {item.date && <div className="today-date-pills"><span>{item.date}</span></div>}
          </div>) : null}
      {shifts?.length ? shifts.map(item => <div className="today-shift" key={item.icon}>
        <span aria-hidden="true">{story ? item.icon === '♄' ? <SaturnArt /> : <JupiterArt /> : item.icon}</span><div><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}
          <div className="today-date-pills">{item.dates.map(date => <span key={date}>{date}</span>)}</div>
        </div></div>) : null}
      {!model.unknown && !periods?.length && !shifts?.length && <p>{c.homeV15NoShifts}</p>}
    </>, link(c.homeFigPlanetPeriods, '/chart/dasha', c.homeFigPlanetPeriods + ' · ' + c.homeV13Timeline))}
    {section('ahead', c.homeV13ComingUp, upcoming?.length ? upcoming.map(item => <div className="today-upcoming" key={item.date + item.title}>
      <time dateTime={item.date}><small>{new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(item.date))}</small>
        <b>{new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: 'UTC' }).format(new Date(item.date))}</b></time>
      <div><strong>{item.title}</strong>{item.detail && <p>{item.detail}</p>}</div>
      {item.personal && <small className="today-pill" data-tone="Steady">{c.homeV13ForYou}</small>}
    </div>) : <p>{c.homeV15NoUpcoming}</p>, link(c.homeV13Planner, '/planning'))}
    {section('sky', story ? c.homeV15Panchang : model.city ? fill(c.homeFigLowSky, { city: model.city }) : c.homeTodayPanchang,
      model.panchangRows?.length || sky?.tiles.length ? <div className={story ? 'skycard' : undefined}>
        {story && <>
          <PanchangStars /><div className="card-map"><Astrolabe /></div>
          {model.chips?.[0] && <div className="cap"><b>{model.chips[0]}</b></div>}
        </>}
        {!!model.panchangRows?.length && <dl className="v14-kv">{model.panchangRows.map(row =>
          <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
        {!!sky?.tiles.length && <div className={story ? 'dots' : 'today-tiles'}>
          {sky.tiles.filter((item, index, items) => {
            if (story) return items.findIndex(tile => tile.label === item.label) === index;
            return !model.panchangRows?.length ||
              ![c.homeV13Tithi, c.homeV14PanchangTithi, c.homeV14PanchangStar].includes(item.label);
          }).map(item => {
            if (!story) return <div key={item.label}><small>{item.label}</small><strong>{item.title}</strong><span>{item.detail}</span></div>;
            const Icon = ({
              [c.homeV13Tithi]: TithiIcon, [c.homeV14PanchangTithi]: TithiIcon, [c.homeV14PanchangStar]: NakshatraIcon,
              [c.homeV14PanchangYoga]: YogaIcon, [c.homeV14PanchangKarana]: KaranaIcon,
              [c.homeV14PanchangWeekday]: WeekdayIcon, [c.homeV14PanchangDirection]: DirectionIcon,
            })[item.label] ?? TithiIcon;
            return <div key={item.label} className="dr">
              <span className="hx"><Icon /></span><div><small>{item.label}</small><b>{item.title}</b></div>
              {item.detail && <em>{item.detail}</em>}
            </div>;
          })}
        </div>}
      </div> : undefined, link(c.homeV14PanchangFull, '/planning/panchang'))}
    <section id="home-explore"><header className="today-heading"><h2>{c.homeV14Explore}</h2></header>
      <div className="today-shortcuts">{([
        ['calday', c.homeV14ExploreDates, c.homeFigExploreDates, '/planning'],
        ['heart', c.moreCompatibility, c.homeFigExploreMatch, '/more/compatibility'],
        ['sun', c.homeFigCarBrands, c.homeFigExploreBrands, '/more/brands'],
        ['chart', c.navChart, c.homeFigExploreChart, '/chart'],
      ] as const).map(([icon, label, detail, path]) => <a key={path} href={href(path)}>
        <GlyphIcon name={icon} size={20} /><strong>{label}</strong><small>{detail}</small></a>)}</div>
    </section>
    <Sheet open={practicesOpen} title={c.homeV14Remedies} closeLabel={c.closeSheet} onClose={() => setPracticesOpen(false)}>
      <ul className="v14-practices">{practiceRows.map(([key], index) => <li key={key}>
        <div><small>{c[`homeV14Rem${key}`]}</small><strong>{practices?.[index]?.title}</strong>
          {practices?.[index]?.detail && <p>{practices[index]?.detail}</p>}</div>
      </li>)}</ul>
    </Sheet>
    <div className="today-sheet">
      <Sheet open={Boolean(period)} title={period === 'month' ? c.thisMonth : c.thisWeek}
        closeLabel={c.closeSheet} onClose={() => setPeriod(undefined)}>
        {period && <PeriodView key={period} period={period} locale={locale} onSelect={setPeriod} />}
      </Sheet>
      <Sheet open={!!sheet && !activity} title={sheet === 'names' ? c.homeV14ChogSheetTitle : sheet === 'actions' ? c.homeV14ActionsAll : c.homeV13FullDay}
        closeLabel={c.homeV13Done} onClose={() => setSheet(undefined)}>
        {sheet === 'actions' ? <>
          {model.city && <p>{model.city}</p>}
          {actions?.length ? actionRows(actions) : noActions}
          {link(c.figPanchangLink, '/planning/panchang')}
        </> : sheet === 'names' ? <><p>{c.homeV14ChogSheetNote}</p>
          {model.choghadiya?.length ? <ul>{model.choghadiya.map(item => <li key={item.time}>
            {item.time} · {c[`homeV14Chog${item.name}`]}
          </li>)}</ul> : missing}</> : times ? <Card>{track(times)}{times.full.length ? timeRows(times.full) : missing}</Card> : missing}
      </Sheet>
      <Sheet open={Boolean(activity)} title={activity?.title ?? ''} closeLabel={c.homeV13Done} onClose={() => setActivity(undefined)}>
        {activity && <>
          <Card>{activity.tone && pill(activity.tone)}{activity.detail ? <p>{activity.detail}</p> : missing}</Card>
          <section><h3>{c.figBetterWeek}</h3>
            {betterDays.length ? <ul>{betterDays.map(item => <li key={item.date}>
              {link(betterDayLabel(item.date), '/planning?view=day&date=' + item.date)}
            </li>)}</ul> : <p>{c.homeV15NoSupportiveDays}</p>}
          </section>
          <section><h3>{c.figIfToday}</h3>{times?.rows.length ? timeRows(times.rows) : missing}</section>
          {activity.profileId && (onSwitch || onMember) && <div className="v14-answer-buttons">
            {onSwitch && button(c.peopleSwitch, () => {
              if (activity.profileId) onSwitch(activity.profileId);
              setActivity(undefined);
            })}
            {onMember && button(c.homeFigFullDay, () => {
              if (activity.profileId) onMember(activity.profileId);
              setActivity(undefined);
            })}
          </div>}
        </>}
      </Sheet>
    </div>
  </div>;
}
