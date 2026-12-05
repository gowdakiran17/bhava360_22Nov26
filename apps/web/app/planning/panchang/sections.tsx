import { Fragment, type ReactNode } from 'react';
import { AIBadge, Card, GlyphIcon, Icon } from '@bhava360/ui';
import { SendIcon } from '../../home/illustrations';
import type { Copy, Display, OpenSheet } from './display';

const parts = [['Tithi', '10'], ['Nakshatra', '★'], ['Yoga', '∞'], ['Karana', '½'], ['Vara', '']] as const;

export function Emphasis({ text }: { text: string }) {
  return text
    .split('**')
    .map((part, index) =>
      index % 2 ? (
        <strong key={index}>{part}</strong>
      ) : (
        <Fragment key={index}>{part}</Fragment>
      ),
    );
}

export function Chips({
  labels,
  calm,
}: {
  labels: readonly string[];
  calm?: string;
}) {
  return (
    <ul className="pan-chips">
      {labels.map((label) => (
        <li key={label}>
          <Icon name="check" size={12} />
          {label}
        </li>
      ))}
      {calm && (
        <li className="pan-calm">
          <Icon name="Steady" size={12} />
          {calm}
        </li>
      )}
    </ul>
  );
}

export function WeekStrip({
  c,
  ready,
  display,
  open,
  navigate,
}: {
  c: Copy;
  ready: boolean;
  display: Display | null;
  open: OpenSheet;
  navigate?: (date: string) => void;
}) {
  function shift(days: number, title: string) {
    if (!display || !navigate) {
      open(title);
      return;
    }
    const date = new Date(display.date + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + days);
    navigate(date.toISOString().slice(0, 10));
  }
  return (
    <div className="pan-week">
      <Card>
        <div className="pan-week-top">
          <button
            type="button"
            aria-label={c.panPreviousWeek}
            onClick={() => shift(-7, c.panPreviousWeek)}
          >
            <GlyphIcon name="back" size={17} />
          </button>
          <h2>{c.panWeek}</h2>
          <button
            type="button"
            aria-label={c.panNextWeek}
            onClick={() => shift(7, c.panNextWeek)}
          >
            <GlyphIcon name="chev" size={17} />
          </button>
          <button
            type="button"
            aria-label={c.panPickDate}
            onClick={() => open(c.panPickDate)}
          >
            <Icon name="planning" size={14} />
          </button>
        </div>
        <div className="pan-week-days">
          {display?.week.map(({ date, short, day, label: name, tone }) => {
            const current = date === display.date;
            return (
              <button
                type="button"
                key={date}
                aria-current={current ? 'date' : undefined}
                aria-description={ready && tone ? `${name}, ${c[tone]}` : name}
                onClick={current && ready ? undefined : () => navigate ? navigate(date) : open(name)}
              >
                <span className="pan-eyebrow">{short}</span>{' '}
                <strong>{day}</strong>
                {ready && tone && <i data-tone={tone} />}
              </button>
            );
          })}
        </div>
        <div className="pan-week-legend">
          {ready ? (
            <>
              <strong>{c.panDots}</strong>
              {(['supportive', 'steady', 'takeCare'] as const).map((tone) => (
                <span key={tone}>
                  <i data-tone={tone} />
                  {c[tone]}
                </span>
              ))}
            </>
          ) : (
            c.panNoData
          )}
        </div>
      </Card>
    </div>
  );
}

export function DayCard({ c, display }: { c: Copy; display: Display }) {
  const times = [
    ['sunrise', c.panSunrise, display.times[0]],
    ['sunset', c.panSunset, display.times[1]],
    ['moonset', c.panMoonset, display.times[2]],
    ['moon', c.panMoonrise, display.times[3], display.moonriseDay],
  ] as const;
  return (
    <Card>
      <div className="pan-day-summary">
        <h3 className="display">
          <time dateTime={display.date}>{c.panDayDate}</time>
        </h3>
        <svg
          className="pan-phase"
          role="img"
          aria-label={c.panMoonAlt}
          viewBox="0 0 72 72"
        >
          <circle cx="36" cy="36" r="36" fill="var(--pan-phase-ring)" />
          <circle
            cx="36"
            cy="36"
            r="30"
            fill="var(--moondark)"
            stroke="var(--chipline)"
          />
          <path
            d={display.waxing ? 'M36 6A30 30 0 0 1 36 66C53 66 53 6 36 6Z' : 'M36 6A30 30 0 0 0 36 66C19 66 19 6 36 6Z'}
            fill="var(--moon1)"
            stroke="var(--moon2)"
          />
        </svg>
        <p>
          <strong>{c.panMasa}</strong>
        </p>
        <p>{c.panWaning}</p>
      </div>
      <div className="pan-day-tiles">
        {times.map(([icon, label, time, nextDay]) => (
          <div key={label}>
            <span className={`pan-icon pan-${icon}`}>
              <GlyphIcon name={icon === 'moonset' ? 'moon' : icon} size={18} />
              {icon === 'moonset' && (
                <svg
                  width="16"
                  height="4"
                  viewBox="0 0 16 4"
                  aria-hidden="true"
                >
                  <path
                    d="M2 1.5h12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </span>
            <div>
              <small className="pan-eyebrow">{label}</small>
              <strong className="display">
                {time}
                {nextDay && <small> {nextDay}</small>}
              </strong>
            </div>
          </div>
        ))}
      </div>
      <p className="pan-daylight">
        <Emphasis text={c.panDaylight} />
      </p>
    </Card>
  );
}

export function Suits({ c, display }: { c: Copy; display: Display }) {
  return (
    <>
      <h2>
        {c.panSuits} {display.ai && <AIBadge label={c.aiBadge} />}
      </h2>
      <p>
        <Emphasis text={c.panSuitsText} />
      </p>
      {display.sample ? <Chips labels={[c.panRoutine, c.panFollowups, c.panSkill]} calm={c.panBigStarts} />
        : !!display.tithiGuidance?.length && <Chips labels={display.tithiGuidance} />}
      {c.panSuitsNote && <p>{c.panSuitsNote}</p>}
    </>
  );
}

export function Parts({
  c,
  open,
  openTithi,
  tithiOpen,
  display,
}: {
  c: Copy;
  open: OpenSheet;
  openTithi: () => void;
  tithiOpen: boolean;
  display: Display;
}) {
  return (
    <Card>
      {parts.map(([part, glyph]) => (
        <button
          key={part}
          type="button"
          className="pan-part"
          data-part={part}
          data-selected={part === 'Tithi' && tithiOpen}
          aria-haspopup="dialog"
          onClick={part === 'Tithi' ? openTithi : () => open(c[`pan${part}`])}
        >
          <span className="pan-part-icon display" aria-hidden="true">
            {part === 'Vara' ? display.partDay : part === 'Tithi' ? display.tithiGlyph : glyph}
          </span>
          <span>
            <small className="pan-eyebrow">{c[`pan${part}`]}</small>
            <strong>{c[`pan${part}Title`]}</strong>
            <span>{c[`pan${part}Text`]}</span>
            {part === 'Vara' && display.varaMeaning && <span>{display.varaMeaning}</span>}
          </span>
          <GlyphIcon name="chev" size={16} />
        </button>
      ))}
    </Card>
  );
}

export function Glance({ c, display }: { c: Copy; display: Display }) {
  return (
    <Card>
      <div className="pan-timeline" role="img" aria-label={c.panGlanceAlt}>
        {(display.sample || display.timeline?.yama) && <i className="pan-time-yama" style={display.timeline?.yama} />}
        {(display.sample || display.timeline?.gulika) && <i className="pan-time-gulika" style={display.timeline?.gulika} />}
        {(display.sample || display.timeline?.morning) && <i className="pan-time-morning" style={display.timeline?.morning} />}
        {(display.sample || display.timeline?.abhijit) && <i className="pan-time-abhijit" style={display.timeline?.abhijit} />}
        {(display.sample || display.timeline?.rahu) && <i className="pan-time-rahu" style={display.timeline?.rahu} />}
        {(display.sample || display.timeline?.afternoon) && <i className="pan-time-afternoon" style={display.timeline?.afternoon} />}
        {(display.sample || display.timeline?.now) && <span className="pan-time-now" style={display.timeline?.now} />}
      </div>
      <div className="pan-time-ends">
        <span>
          {c.panSunrise} {display.times[0]}
        </span>
        <span>
          {c.panSunset} {display.times[1]}
        </span>
      </div>
      <div className="pan-time-legend">
        <span>
          <i className="pan-time-good" />
          {c.panGoodTime}
        </span>
        <span>
          <i className="pan-time-quiet" />
          {c.panWindowRahu}
        </span>
        <span>
          <i className="pan-time-overlap" />
          {c.panDurmuhurta}
        </span>
        <span aria-label={c.panNowAlt}>
          <i className="pan-time-now" />
          {c.panNow}
        </span>
      </div>
      <div className="pan-now-note">
        <GlyphIcon name="clock" size={14} />
        <p>
          <Emphasis text={c.panNowNote} />
        </p>
      </div>
    </Card>
  );
}

export function Windows({ c, display, quiet = false }: { c: Copy; display: Display; quiet?: boolean }) {
  return (
    <Card>
      {(quiet ? display.quiet : display.good).map(({ label, time, text, tone, earlier }) => (
        <div key={label + time} className="pan-window" data-window={tone}>
          <div>
            <small className="pan-eyebrow">{label}</small>
            <strong className="display">{time}</strong>
          </div>
          <p>{text}</p>
          {earlier && <small>{c.panEarlier}</small>}
        </div>
      ))}
      {quiet && (
        <p className="pan-also">
          <Emphasis text={c.panAlso} />
        </p>
      )}
    </Card>
  );
}

export function MoonNote({
  c,
  open,
  switchProfile,
}: {
  c: Copy;
  open: OpenSheet;
  switchProfile: () => void;
}) {
  return (
    <Card>
      <div className="pan-moon-note">
        <span>
          <GlyphIcon name="moon" size={17} />
        </span>
        <div>
          <h3>{c.panMoonTitle}</h3>
          <strong>{c.panMoonDates}</strong>
          <p>{c.panMoonText}</p>
        </div>
      </div>
      <div className="pan-moon-actions">
        <button type="button" onClick={() => open(c.panMoonNext)}>
          {c.panMoonNext}
        </button>
        <button type="button" onClick={switchProfile}>
          {c.dsSwitch}
        </button>
      </div>
    </Card>
  );
}

export function Festivals({ c, display }: { c: Copy; display: Display }) {
  return (
    <Card>
      <p>
        <GlyphIcon name="flame" size={16} />{' '}
        <span>
          <Emphasis text={c.panFestivalIntro} />
        </span>
      </p>
      {display.festivals.map(({ id, day, date, title, text, fast }) => (
        <div className="pan-festival" key={id}>
          <span className="pan-festival-date">
            <small className="pan-eyebrow">{day}</small>
            <strong className="display">{date}</strong>
          </span>
          <div>
            <h3>
              {title}{' '}
              {fast && <span>{c.panFast}</span>}
            </h3>
            <p>{text}</p>
          </div>
        </div>
      ))}
    </Card>
  );
}

export function Ask({
  c,
  href,
  ready,
}: {
  c: Copy;
  href: string;
  ready: boolean;
}) {
  return (
    <a className="pan-ask" href={href}>
      <span className="pan-ask-orb" aria-hidden="true">
        <GlyphIcon name="clock" size={16} />
      </span>
      <span>
        <strong>{c.panAsk}</strong> {ready && <AIBadge label={c.aiBadge} />}
        <span>{ready ? c.panQuestion : c.panAskLive}</span>
      </span>
      <span className="pan-send" aria-hidden="true">
        <SendIcon />
      </span>
    </a>
  );
}

export function Locked({ c, detail, showHint = false }: { c: Copy; detail?: boolean; showHint?: boolean }) {
  return (
    <div className="pan-locked" aria-disabled="true">
      <span className="pan-lock-icon">
        <GlyphIcon name="lockx" size={18} />
      </span>
      <div>
        {detail ? <strong>{c.panTechnical}</strong> : c.panTechnical}
        {detail && showHint && <p>{c.panTechnicalHint}</p>}
      </div>
      <span className="pan-admin pan-eyebrow">{c.chartAdmin}</span>
    </div>
  );
}

export function Soon({ children }: { children: ReactNode }) {
  return (
    <Card>
      <p className="pan-soon">{children}</p>
    </Card>
  );
}
