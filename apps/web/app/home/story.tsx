'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Sheet } from '@bhava360/ui';
import { askHref } from '../ask/prefill';
import { areaOptions, type Area } from './choice';
import { fill } from './chrome';
import { homeGreeting } from './greeting';
import { SendIcon } from './illustrations';
import {
  SteadyMark,
  ReminderIcon,
  ShareIcon,
  WhyIcon,
  AreasStars,
  TileCorner,
  WorkTileIcon,
  MoneyTileIcon,
  FamilyTileIcon,
  SupportiveMark,
  HealthTileIcon,
  CareMark,
  ActionsStars,
  TimesStars,
  HoraIcon,
  ClockIcon,
  SmallSun,
  PracticesStars,
  PracticesStrip,
  DeityIcon,
  MantraIcon,
  KindIcon,
  FoodIcon,
  PracticeLampIcon,
  PracticeWhyIcon,
  AskStars,
  WeekStars,
  SmallSupportiveMark,
  SmallSteadyMark,
  SmallCareMark,
  SeasonStars,
  JupiterArt,
  SaturnArt,
  AheadStars,
  SkyStrip,
  PanchangStars,
  Astrolabe,
  TithiIcon,
  NakshatraIcon,
  YogaIcon,
  KaranaIcon,
  WeekdayIcon,
  DirectionIcon,
  ChartShortcut,
  PanchangShortcut,
  DatesShortcut,
  MatchShortcut,
  WorkChipIcon,
  MoneyChipIcon,
  ChangeChipIcon,
  MoonChipIcon,
  DawnScene,
} from './story-art';
import './story.css';

type Panel = 'actions' | 'day' | 'names';
type Period = 'week' | 'month';
type Person = { id: string; name: string };

type Props = {
  locale: Locale;
  name: string;
  recent: Person[];
  area?: Area;
  areas: Area[];
  unread?: string;
  date?: string;
  onProfile: () => void;
  onSwitch: (id: string) => void;
  onAdd: () => void;
  onBell: () => void;
  onArea: (area: Area) => void;
  onChange: () => void;
  onRemind: () => void;
  onShare: () => void;
};

type ChapterProps = Pick<Props, 'locale' | 'onRemind' | 'onShare'> & {
  c: ReturnType<typeof catalogue>;
  link: (path: string) => string;
  setPanel: (panel: Panel) => void;
  inSheet?: boolean;
};

export function HomeStory({
  locale,
  name,
  recent,
  area,
  areas,
  unread,
  date,
  onProfile,
  onSwitch,
  onAdd,
  onBell,
  onArea,
  onChange,
  onRemind,
  onShare,
}: Props) {
  const c = catalogue(locale);
  const [panel, setPanel] = useState<Panel>();
  const [period, setPeriod] = useState<Period>();
  const link = (path: string) => path + (path.includes('?') ? '&' : '?') + 'lang=' + locale;
  const chapter = { locale, c, link, setPanel, onRemind, onShare };
  return (
    <div className="home-story home-story-surface">
      <div className="tag">{c.homeV15Sample}</div>
      <StoryHeader
        {...{
          locale,
          name,
          recent,
          area,
          areas,
          unread,
          onProfile,
          onSwitch,
          onAdd,
          onBell,
          onArea,
          onChange,
        }}
        date={date ?? c.homeV15Date}
        moon={c.homeV15Tithi}
        sample
        tabs={<StoryTabs locale={locale} onSelect={setPeriod} />}
      />
      <AnswerChapter {...chapter} />
      <AreasChapter {...chapter} />
      <ActionsChapter {...chapter} />
      <TimesChapter {...chapter} />
      <PracticesChapter {...chapter} />
      <AskChapter {...chapter} />
      <WeekChapter {...chapter} />
      <SeasonChapter {...chapter} />
      <AheadChapter {...chapter} />
      <SkyChapter {...chapter} />
      <ExploreChapter {...chapter} />
      <footer className="foot">
        {c.homeV15Footer}
        <br />
        {c.homeV15FooterSample}
      </footer>

      <Sheet
        open={!!period}
        title={period === 'month' ? c.thisMonth : c.thisWeek}
        closeLabel={c.closeSheet}
        onClose={() => setPeriod(undefined)}
      >
        {period && (
          <div className="story-period">
            <StoryTabs locale={locale} period={period} onSelect={setPeriod} />
            {period === 'week' ? <WeekChapter {...chapter} inSheet /> : <AheadChapter {...chapter} inSheet />}
          </div>
        )}
      </Sheet>
      <Sheet
        open={!!panel}
        title={
          panel === 'actions'
            ? c.homeV15WorkToday
            : panel === 'names'
              ? c.homeV14ChogSheetTitle
              : c.homeV13FullDay
        }
        closeLabel={c.closeSheet}
        onClose={() => setPanel(undefined)}
      >
        {panel === 'actions' && <ActionsChapter {...chapter} inSheet />}
        {panel === 'day' && <TimesChapter {...chapter} inSheet />}
        {panel === 'names' && (
          <ul>
            {(['Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Chal', 'Labh', 'Amrit'] as const).map(
              (slot, index) => (
                <li key={index}>{c[`homeV14Chog${slot}`]}</li>
              ),
            )}
          </ul>
        )}
      </Sheet>
    </div>
  );
}

export function StoryHeader({
  locale,
  name,
  recent,
  area,
  areas,
  unread,
  date,
  moon,
  tabs,
  sample,
  instant,
  timeZone,
  onProfile,
  onSwitch,
  onAdd,
  onBell,
  onArea,
  onChange,
}: Omit<Props, 'onRemind' | 'onShare' | 'date'> & {
  date?: ReactNode;
  moon?: string;
  tabs?: ReactNode;
  sample?: boolean;
  instant?: string;
  timeZone?: string;
}) {
  const c = catalogue(locale);
  return (
    <>
      <div className="scene">
        <DawnScene />
        <div className="appbar" data-testid="AppBar">
          <button type="button" className="prof" onClick={onProfile}>
            <span className="av" aria-hidden="true">
              {Array.from(name)[0]}
            </span>
            <span className="profile-name">{name}</span>
            <GlyphIcon name="down" size={13} />
          </button>
          {recent.map((person) => (
            <button
              type="button"
              className="av sm"
              key={person.id}
              aria-label={fill(c.homeV14SwitchTo, { name: person.name })}
              onClick={() => onSwitch(person.id)}
            >
              {Array.from(person.name)[0]}
            </button>
          ))}
          <button type="button" className="addp" aria-label={c.peopleAdd} onClick={onAdd}>
            <GlyphIcon name="plus" size={17} />
          </button>
          <button
            type="button"
            className="bell"
            aria-label={c.settingsNotifications}
            aria-description={unread}
            onClick={onBell}
          >
            <GlyphIcon name="bell" size={19} />
            {(sample || unread) && <i aria-hidden="true" />}
          </button>
        </div>
      </div>
      <header className="intro">
        <p className="idate">{date}</p>
        <h1>
          {sample ? c.homeV15Greeting : homeGreeting(locale, instant, timeZone)} <em>{name}</em>
        </h1>
        <div className="chips" role="group" aria-label={c.homeV14ChipsAria}>
          {areas.map((item) => (
            <button
              type="button"
              className={'chip' + (item === area ? ' on' : '')}
              key={item}
              aria-pressed={item === area}
              onClick={() => onArea(item)}
            >
              {item === 'work' && <WorkChipIcon />}
              {item === 'money' && <MoneyChipIcon />}
              {item === 'work'
                ? c.homeV15Work
                : item === 'money'
                  ? c.homeV15Money
                  : c[`homeV14Chip${areaOptions[item].label}`]}
            </button>
          ))}
          <button type="button" className="chip ed" onClick={onChange}>
            <ChangeChipIcon />
            {c.homeV15Change}
          </button>
          {moon && (
            <a className="chip moon-chip" href={'/planning/panchang?lang=' + locale}>
              <MoonChipIcon />
              {moon}
            </a>
          )}
        </div>
        {tabs}
      </header>
    </>
  );
}

export function StoryTabs({
  locale,
  period,
  onSelect,
}: {
  locale: Locale;
  period?: Period;
  onSelect: (period?: Period) => void;
}) {
  const c = catalogue(locale);
  return (
    <div className="seg" role="group" aria-label={c.navigation}>
      <button type="button" className={period ? '' : 'on'} aria-pressed={!period} onClick={() => onSelect()}>
        {c.homeV15Today}
      </button>
      <button
        type="button"
        className={period === 'week' ? 'on' : ''}
        aria-pressed={period === 'week'}
        onClick={() => onSelect('week')}
      >
        {c.homeV15Week}
      </button>
      <button
        type="button"
        className={period === 'month' ? 'on' : ''}
        aria-pressed={period === 'month'}
        onClick={() => onSelect('month')}
      >
        {c.homeV15Month}
      </button>
    </div>
  );
}

function StoryPrompt({ locale, prompt }: { locale: Locale; prompt: string }) {
  return (
    <div className="bub">
      <a href={askHref(locale, prompt)}>{prompt}</a>
    </div>
  );
}

function StoryQuestion({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return (
    <form action="/ask" className="inp">
      <label className="sr-only" htmlFor="home-story-question">
        {c.homeAskQuestion}
      </label>
      <input type="hidden" name="lang" value={locale} />
      <input
        id="home-story-question"
        name="question"
        maxLength={1000}
        placeholder={c.homeV15AskHint}
        required
      />
      <button type="submit" aria-label={c.homeAskSend}>
        <SendIcon />
      </button>
    </form>
  );
}

function AnswerChapter({ c, onRemind, onShare }: ChapterProps) {
  return (
    <section className="ch" id="home-answer">
      <div className="read">
        <div className="kick">
          <span>{c.homeV15WorkToday}</span>
          <span className="pill steady">
            <SteadyMark />
            {c.homeV15SteadyDay}
          </span>
        </div>
        <h2 className="pq">
          {c.homeV15HeadlineLead + ' '}
          <em>{c.homeV15HeadlineEmphasis}</em>
          {c.homeV15HeadlineEnd}
        </h2>
        <p className="dcap">
          {c.homeV15Lead + ' '}
          <b>{c.homeV15NextWindow}</b>
          {'.'}
        </p>
        <div className="quote">
          <span className="ai">{c.homeV15AI}</span>
          <p>{c.homeV15AiLine}</p>
        </div>
        <div className="btns">
          <button className="btn pri" type="button" onClick={onRemind}>
            <ReminderIcon />
            {c.homeV15Remind}
          </button>
          <button className="btn sec" type="button" onClick={onShare}>
            <ShareIcon />
            {c.homeV15Share}
          </button>
        </div>
        <div className="whyb">
          <b>
            <WhyIcon />
            {' ' + c.homeV15Why}
          </b>
          {c.homeV15Reason}
        </div>
      </div>
    </section>
  );
}

function AreasChapter({ c }: ChapterProps) {
  return (
    <section className="ch" id="home-areas">
      <header className="strip" style={{ background: 'var(--t-inner)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterI}</div>
        <h2>{c.homeV15Areas}</h2>
        <AreasStars />
      </header>
      <div className="cb">
        <div className="tiles">
          <div className="tile" style={{ background: 'var(--t-work)' } as CSSProperties}>
            <TileCorner />
            <span className="big">
              <WorkTileIcon />
            </span>
            <h3>{c.homeV15Work}</h3>
            <p>{c.homeV15WorkCaption}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Steady}
            </span>
          </div>
          <div className="tile" style={{ background: 'var(--t-money)' } as CSSProperties}>
            <TileCorner />
            <span className="big">
              <MoneyTileIcon />
            </span>
            <h3>{c.homeV15Money}</h3>
            <p>{c.homeV15MoneyCaption}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Steady}
            </span>
          </div>
          <div className="tile" style={{ background: 'var(--t-family)' } as CSSProperties}>
            <TileCorner />
            <span className="big">
              <FamilyTileIcon />
            </span>
            <h3>{c.homeV15Family}</h3>
            <p>{c.homeV15FamilyCaption}</p>
            <span className="pill fav">
              <SupportiveMark />
              {c.homeV15Supportive}
            </span>
          </div>
          <div className="tile" style={{ background: 'var(--t-health)' } as CSSProperties}>
            <TileCorner />
            <span className="big">
              <HealthTileIcon />
            </span>
            <h3>{c.homeV15Health}</h3>
            <p>{c.homeV15HealthCaption}</p>
            <span className="pill care">
              <CareMark />
              {c.homeV15Care}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function ActionsChapter({ c, setPanel, inSheet }: ChapterProps) {
  return (
    <section className="ch" id={inSheet ? undefined : 'home-actions'}>
      <header className="strip" style={{ background: 'var(--t-work)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterII}</div>
        <h2>{c.homeV15WorkToday}</h2>
        <ActionsStars />
        <button type="button" onClick={() => setPanel('actions')}>
          {c.homeV15AllToday}
        </button>
      </header>
      <div className="cb" style={{ paddingTop: '20px' } as CSSProperties}>
        <div className="st">
          <span className="n" style={{ background: 'var(--t-work)' } as CSSProperties}>
            {'1'}
          </span>
          <div>
            <h3>{c.homeV15Manager}</h3>
            <p>
              {c.homeV15ManagerLead + ' '}
              <b>{c.homeV15NextWindow}</b>
              {c.homeV15ManagerEnd}
            </p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Another}
            </span>
          </div>
        </div>
        <div className="st">
          <span className="n" style={{ background: 'var(--t-money)' } as CSSProperties}>
            {'2'}
          </span>
          <div>
            <h3>{c.homeV15Interview}</h3>
            <p>
              {c.homeV15InterviewLead + ' '}
              <b>{c.homeV15Wednesday}</b>
              {' ' + c.homeV15InterviewEnd}
            </p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Another}
            </span>
          </div>
        </div>
        <div className="st">
          <span className="n" style={{ background: 'var(--t-health)' } as CSSProperties}>
            {'3'}
          </span>
          <div>
            <h3>{c.homeV15Finish}</h3>
            <p>{c.homeV15FinishDetail}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Steady}
            </span>
          </div>
        </div>
        <div className="st">
          <span className="n" style={{ background: 'var(--t-family)' } as CSSProperties}>
            {'4'}
          </span>
          <div>
            <h3>{c.homeV15BigStep}</h3>
            <p>
              {c.homeV15BigStepLead + ' '}
              <b>{c.homeV15NextWindow}</b>
              {'.'}
            </p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15Another}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function TimesChapter({ c, setPanel, inSheet }: ChapterProps) {
  return (
    <section className="ch" id={inSheet ? undefined : 'home-times'}>
      <header className="strip" style={{ background: 'var(--t-money)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterIII}</div>
        <h2>{c.homeV15Times}</h2>
        <TimesStars />
        <button type="button" onClick={() => setPanel('day')}>
          {c.homeV15FullDay}
        </button>
      </header>
      <div className="cb" style={{ paddingTop: '20px' } as CSSProperties}>
        <div className="sunbar" aria-hidden="true">
          <i style={{ width: '12.45%', background: 'var(--hair)' } as CSSProperties} />
          <i style={{ width: '12.59%', background: 'var(--care)' } as CSSProperties} />
          <i style={{ width: '56.81%', background: 'var(--calm)' } as CSSProperties} />
          <i style={{ width: '18.16%', background: 'var(--care)' } as CSSProperties} />
        </div>
        <div className="hours">
          <div className="hr rs">
            <div className="tm">
              <b>{c.homeV15SunriseTime}</b>
              <small>{c.homeV15Sunrise}</small>
            </div>
            <div className="bx" style={{ color: 'var(--muted)' } as CSSProperties}>
              <p>{c.homeV15DayBegins}</p>
            </div>
          </div>
          <div className="hr">
            <div className="tm">
              <b>{c.homeV15RahuTime}</b>
              <small>{c.homeV15RahuEnd}</small>
            </div>
            <div
              className="bx"
              style={{ background: 'var(--carebg)', color: 'var(--care)' } as CSSProperties}
            >
              <span className="nowtag">{c.homeV15Now}</span>
              <br />
              <h3>{c.homeV15Wait}</h3>
              <p>{c.homeV15WaitDetail}</p>
              <span className="pill care">
                <CareMark />
                {c.homeV15Care}
              </span>
            </div>
          </div>
          <div className="hr">
            <div className="tm">
              <b>{c.homeV15RoutineTime}</b>
              <small>{c.homeV15RoutineEnd}</small>
            </div>
            <div
              className="bx"
              style={{ background: 'var(--calmbg)', color: 'var(--calm)' } as CSSProperties}
            >
              <h3>{c.homeV15Routine}</h3>
              <p>{c.homeV15RoutineDetail}</p>
              <span className="pill steady">
                <SteadyMark />
                {c.homeV15Steady}
              </span>
            </div>
          </div>
          <div className="hr">
            <div className="tm">
              <b>{c.homeV15EveningTime}</b>
              <small>{c.homeV15EveningEnd}</small>
            </div>
            <div
              className="bx"
              style={{ background: 'var(--carebg)', color: 'var(--care)' } as CSSProperties}
            >
              <h3>{c.homeV15Gentle}</h3>
              <p>{c.homeV15GentleDetail}</p>
              <span className="pill care">
                <CareMark />
                {c.homeV15Care}
              </span>
            </div>
          </div>
          <div className="hr rs">
            <div className="tm">
              <b>{c.homeV15SunsetTime}</b>
              <small>{c.homeV15Sunset}</small>
            </div>
            <div className="bx" style={{ color: 'var(--muted)' } as CSSProperties}>
              <p>{c.homeV15DayCloses}</p>
            </div>
          </div>
        </div>
        <div className="mini">
          <HoraIcon />
          {' ' + c.homeV15Hora}
        </div>
        <div className="horab">
          <ClockIcon />
          <div>
            <b>{c.homeV15HoraWindow}</b>
            <p>{c.homeV15HoraDetail}</p>
          </div>
        </div>
        <button
          className="mini"
          style={{ marginTop: '18px' } as CSSProperties}
          type="button"
          onClick={() => setPanel('names')}
        >
          <SmallSun />
          {' ' + c.homeV15Choghadiya}
        </button>
        <div className="chog">
          <span className="t-fav">
            <SupportiveMark />
            {c.homeV15VeryGood + ' '}
            <small>{c.homeV15SunriseTime}</small>
          </span>
          <span className="t-care">
            <CareMark />
            {c.homeV15Care + ' '}
            <small>{c.homeV15RahuTime}</small>
          </span>
          <span className="t-fav">
            <SupportiveMark />
            {c.homeV15Good + ' '}
            <small>{c.homeV15RoutineTime}</small>
          </span>
          <span className="t-care">
            <CareMark />
            {c.homeV15Care + ' '}
            <small>{c.homeV15YamagandaTime}</small>
          </span>
          <span className="t-care">
            <CareMark />
            {c.homeV15Care + ' '}
            <small>{c.homeV15NoonTime}</small>
          </span>
          <span className="t-steady">
            <SteadyMark />
            {c.homeV15Moving + ' '}
            <small>{c.homeV15MovingTime}</small>
          </span>
          <span className="t-steady">
            <SteadyMark />
            {c.homeV15Trade + ' '}
            <small>{c.homeV15TradeTime}</small>
          </span>
          <span className="t-fav">
            <SupportiveMark />
            {c.homeV15VeryGood + ' '}
            <small>{c.homeV15LastChoghadiya}</small>
          </span>
        </div>
        <p className="keep">{c.homeV15Keep}</p>
        <div className="next">
          <small>{c.homeV15NextLabel}</small>
          <b>{c.homeV15NextWindow}</b>
        </div>
      </div>
    </section>
  );
}

function PracticesChapter({ c }: ChapterProps) {
  return (
    <section className="ch" id="home-practices">
      <header className="strip sky" style={{ background: 'var(--t-inner)' } as CSSProperties}>
        <PracticesStars />
        <div className="num">{c.homeV15ChapterIV}</div>
        <h2>{c.homeV15Practices}</h2>
        <PracticesStrip />
      </header>
      <div className="cb">
        <div className="dsky">
          <DeityIcon />
          <p className="psub">{c.homeV15Optional}</p>
          <div className="dp">
            <span className="halo" style={{ background: 'var(--home-story-sky-orchid)' } as CSSProperties}>
              <MantraIcon />
            </span>
            <div>
              <small>{c.homeV15Deity}</small>
              <h3>{c.homeV15Shiva}</h3>
              <p>{c.homeV15ShivaDetail}</p>
            </div>
          </div>
          <div className="dp mantra">
            <span className="halo" style={{ background: 'var(--home-story-sky-rose)' } as CSSProperties}>
              <KindIcon />
            </span>
            <div>
              <small>{c.homeV15Mantra}</small>
              <h3>{c.homeV15MantraTitle}</h3>
              <p>{c.homeV15MantraDetail}</p>
            </div>
          </div>
          <div className="dp">
            <span className="halo" style={{ background: 'var(--home-story-sky-leaf)' } as CSSProperties}>
              <FoodIcon />
            </span>
            <div>
              <small>{c.homeV15Kind}</small>
              <h3>{c.homeV15KindTitle}</h3>
              <p>{c.homeV15KindDetail}</p>
            </div>
          </div>
          <div className="dp">
            <span className="halo" style={{ background: 'var(--home-story-sky-teal)' } as CSSProperties}>
              <PracticeLampIcon />
            </span>
            <div>
              <small>{c.homeV15Food}</small>
              <h3>{c.homeV15FoodTitle}</h3>
              <p>{c.homeV15FoodDetail}</p>
            </div>
          </div>
          <div className="dp">
            <span className="halo" style={{ background: 'var(--home-story-sky-blue)' } as CSSProperties}>
              <PracticeWhyIcon />
            </span>
            <div>
              <small>{c.homeV15Habit}</small>
              <h3>{c.homeV15HabitTitle}</h3>
              <p>{c.homeV15HabitDetail}</p>
            </div>
          </div>
          <p className="pfoot">{c.homeV15PracticesFoot}</p>
          <div className="whyb">
            <b>
              <WhyIcon />
              {' ' + c.homeV15PracticesWhy}
            </b>
            {c.homeV15PracticesReason}
          </div>
        </div>
      </div>
    </section>
  );
}

function AskChapter({ locale, c }: ChapterProps) {
  return (
    <section className="ch" id="home-ask">
      <header className="strip" style={{ background: 'var(--t-love)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterV}</div>
        <h2>{c.homeV15Question}</h2>
        <AskStars />
      </header>
      <div className="cb">
        <StoryPrompt locale={locale} prompt={c.homeV15PromptJob} />
        <StoryPrompt locale={locale} prompt={c.homeV15PromptAppraisal} />
        <StoryPrompt locale={locale} prompt={c.homeV15PromptPressure} />
        <StoryQuestion locale={locale} />
      </div>
    </section>
  );
}

function WeekChapter({ c, link, inSheet }: ChapterProps) {
  return (
    <section className="ch" id={inSheet ? undefined : 'home-week'}>
      <header className="strip" style={{ background: 'var(--t-work)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterVI}</div>
        <h2>{c.homeV15WorkWeek}</h2>
        <WeekStars />
        <a href={link('/planning')}>{c.homeV15Planner}</a>
      </header>
      <div className="cb" style={{ paddingTop: '20px' } as CSSProperties}>
        <div className="stones">
          <a
            className="sx on"
            href={link('/planning?view=week&date=2026-12-07')}
            aria-current="date"
            aria-label={c.homeV15Mon + ' 7 · ' + c.homeV15Steady}
          >
            <small>{c.homeV15Mon}</small>
            <span className="dot t-steady">
              <SmallSupportiveMark />
            </span>
            <b>{'7'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-08')}
            aria-label={c.homeV15Tue + ' 8 · ' + c.homeV15Care}
          >
            <span className="ev" />
            <small>{c.homeV15Tue}</small>
            <span className="dot t-care">
              <SmallSteadyMark />
            </span>
            <b>{'8'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-09')}
            aria-label={c.homeV15Wed + ' 9 · ' + c.homeV15Supportive}
          >
            <small>{c.homeV15Wed}</small>
            <span className="dot t-fav">
              <SmallCareMark />
            </span>
            <b>{'9'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-10')}
            aria-label={c.homeV15Thu + ' 10 · ' + c.homeV15Care}
          >
            <small>{c.homeV15Thu}</small>
            <span className="dot t-care">
              <SmallSteadyMark />
            </span>
            <b>{'10'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-11')}
            aria-label={c.homeV15Fri + ' 11 · ' + c.homeV15Supportive}
          >
            <small>{c.homeV15Fri}</small>
            <span className="dot t-fav">
              <SmallCareMark />
            </span>
            <b>{'11'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-12')}
            aria-label={c.homeV15Sat + ' 12 · ' + c.homeV15Care}
          >
            <small>{c.homeV15Sat}</small>
            <span className="dot t-care">
              <SmallSteadyMark />
            </span>
            <b>{'12'}</b>
          </a>
          <a
            className="sx"
            href={link('/planning?view=week&date=2026-12-13')}
            aria-label={c.homeV15Sun + ' 13 · ' + c.homeV15Steady}
          >
            <span className="ev" />
            <small>{c.homeV15Sun}</small>
            <span className="dot t-steady">
              <SmallSupportiveMark />
            </span>
            <b>{'13'}</b>
          </a>
        </div>
        <div className="legend">
          <span>
            <i className="pill fav" style={{ padding: '3px 4px' } as CSSProperties}>
              <SupportiveMark />
            </i>
            {c.homeV15Supportive}
          </span>
          <span>
            <i className="pill steady" style={{ padding: '3px 4px' } as CSSProperties}>
              <SteadyMark />
            </i>
            {c.homeV15Steady}
          </span>
          <span>
            <i className="pill care" style={{ padding: '3px 4px' } as CSSProperties}>
              <CareMark />
            </i>
            {c.homeV15Care}
          </span>
          <span>
            <i
              style={
                {
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: 'var(--gold)',
                  display: 'inline-block',
                } as CSSProperties
              }
            />
            {c.homeV15KeyDate}
          </span>
        </div>
        <p className="wnote">
          <b>{c.homeV15WeekLead}</b>
          {' ' + c.homeV15WeekDetail}
        </p>
      </div>
    </section>
  );
}

function SeasonChapter({ c, link }: ChapterProps) {
  return (
    <section className="ch" id="home-season">
      <header className="strip" style={{ background: 'var(--t-family)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterVII}</div>
        <h2>{c.homeV15Season}</h2>
        <SeasonStars />
        <a href={link('/chart/dasha')}>{c.homeV15Timeline}</a>
      </header>
      <div className="cb">
        <div className="orb">
          <JupiterArt />
          <div>
            <h3>{c.homeV15Jupiter}</h3>
            <p>{c.homeV15JupiterDetail}</p>
            <div className="facts">
              <span className="fact hi">{c.homeV15MarsDate}</span>
              <span className="fact">{c.homeV15JupiterDate}</span>
            </div>
          </div>
        </div>
        <div className="orb">
          <SaturnArt />
          <div>
            <h3>{c.homeV15Saturn}</h3>
            <p>{c.homeV15SaturnDetail}</p>
            <div className="facts">
              <span className="fact hi">{c.homeV15SaturnDate}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AheadChapter({ c, link, inSheet }: ChapterProps) {
  return (
    <section className="ch" id={inSheet ? undefined : 'home-ahead'}>
      <header className="strip" style={{ background: 'var(--t-money)' } as CSSProperties}>
        <div className="num">{c.homeV15ChapterVIII}</div>
        <h2>{c.homeV15ComingUp}</h2>
        <AheadStars />
        <a href={link('/planning')}>{c.homeV15Planner}</a>
      </header>
      <div className="cb">
        <div className="tk" style={{ '--tint': 'var(--t-money)' } as CSSProperties}>
          <div className="d" aria-hidden="true">
            <small>{c.homeV15Wed}</small>
            <b>{'9'}</b>
          </div>
          <div className="t">
            <span className="sr-only">{c.homeV15Wed} 9</span>
            <h3>{c.homeV15TicketStep}</h3>
            <p>{c.homeV15TicketStepDetail}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15ForYou}
            </span>
          </div>
        </div>
        <div className="tk" style={{ '--tint': 'var(--t-work)' } as CSSProperties}>
          <div className="d" aria-hidden="true">
            <small>{c.homeV15Fri}</small>
            <b>{'11'}</b>
          </div>
          <div className="t">
            <span className="sr-only">{c.homeV15Fri} 11</span>
            <h3>{c.homeV15TicketTalk}</h3>
            <p>{c.homeV15TicketTalkDetail}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15ForYou}
            </span>
          </div>
        </div>
        <div className="tk" style={{ '--tint': 'var(--t-inner)' } as CSSProperties}>
          <div className="d" aria-hidden="true">
            <small>{c.homeV15Wed}</small>
            <b>{'16'}</b>
          </div>
          <div className="t">
            <span className="sr-only">{c.homeV15Wed} 16</span>
            <h3>{c.homeV15Dhanurmasa}</h3>
            <p>{c.homeV15DhanurmasaDetail}</p>
          </div>
        </div>
        <div className="tk" style={{ '--tint': 'var(--t-health)' } as CSSProperties}>
          <div className="d" aria-hidden="true">
            <small>{c.homeV15Tue}</small>
            <b>{'29'}</b>
          </div>
          <div className="t">
            <span className="sr-only">{c.homeV15Tue} 29</span>
            <h3>{c.homeV15GentleDays}</h3>
            <p>{c.homeV15GentleDaysDetail}</p>
            <span className="pill steady">
              <SteadyMark />
              {c.homeV15ForYou}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function SkyChapter({ c, link }: ChapterProps) {
  return (
    <section className="ch" id="home-sky">
      <header className="strip sky" style={{ background: 'var(--t-inner)' } as CSSProperties}>
        <PracticesStars />
        <div className="num">{c.homeV15ChapterIX}</div>
        <h2>{c.homeV15Panchang}</h2>
        <SkyStrip />
        <a href={link('/planning/panchang')}>{c.homeV15PanchangFull}</a>
      </header>
      <div className="cb">
        <div className="skycard">
          <PanchangStars />
          <div className="card-map">
            <Astrolabe c={c} />
          </div>
          <div className="cap">
            <b>{c.homeV15Tithi}</b>
            <span>{c.homeV15Phase}</span>
          </div>
          <div className="dots">
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-orchid)' } as CSSProperties}>
                <TithiIcon />
              </span>
              <div>
                <small>{c.homeV15TithiLabel}</small>
                <b>{c.homeV15Tithi}</b>
              </div>
              <em>{c.homeV15TithiEnd}</em>
            </div>
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-indigo)' } as CSSProperties}>
                <NakshatraIcon />
              </span>
              <div>
                <small>{c.homeV15Star}</small>
                <b>{c.homeV15StarValue}</b>
              </div>
              <em>{c.homeV15SkyNext}</em>
            </div>
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-teal)' } as CSSProperties}>
                <YogaIcon />
              </span>
              <div>
                <small>{c.homeV15Yoga}</small>
                <b>{c.homeV15YogaValue}</b>
              </div>
              <em>{c.homeV15YogaEnd}</em>
            </div>
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-blue)' } as CSSProperties}>
                <KaranaIcon />
              </span>
              <div>
                <small>{c.homeV15Karana}</small>
                <b>{c.homeV15KaranaValue}</b>
              </div>
              <em>{c.homeV15KaranaEnd}</em>
            </div>
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-rose)' } as CSSProperties}>
                <WeekdayIcon />
              </span>
              <div>
                <small>{c.homeV15Weekday}</small>
                <b>{c.homeV15WeekdayValue}</b>
              </div>
              <em>{c.homeV15WeekdayDetail}</em>
            </div>
            <div className="dr">
              <span className="hx" style={{ background: 'var(--home-story-sky-leaf)' } as CSSProperties}>
                <DirectionIcon />
              </span>
              <div>
                <small>{c.homeV15Direction}</small>
                <b>{c.homeV15DirectionValue}</b>
              </div>
              <em>{c.homeV15DirectionDetail}</em>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ExploreChapter({ c, link }: ChapterProps) {
  return (
    <section
      className="ch"
      style={{ background: 'none', boxShadow: 'none', overflow: 'visible' } as CSSProperties}
      id="home-explore"
    >
      <div className="ex">
        <a style={{ background: 'var(var(--home-story-sky-orchid))' } as CSSProperties} href={link('/chart')}>
          <ChartShortcut />
          {c.homeV15MyChart}
        </a>
        <a
          style={{ background: 'var(var(--home-story-sky-indigo))' } as CSSProperties}
          href={link('/planning/panchang')}
        >
          <PanchangShortcut />
          {c.homeV15ExplorePanchang}
        </a>
        <a
          style={{ background: 'var(var(--home-story-sky-teal))' } as CSSProperties}
          href={link('/planning/dates')}
        >
          <DatesShortcut />
          {c.homeV15GoodDates}
        </a>
        <a
          style={{ background: 'var(var(--home-story-sky-blue))' } as CSSProperties}
          href={link('/more/compatibility')}
        >
          <MatchShortcut />
          {c.homeV15Match}
        </a>
      </div>
    </section>
  );
}
