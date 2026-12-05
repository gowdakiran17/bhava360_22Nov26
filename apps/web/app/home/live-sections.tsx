import { timeRangeFormatter } from '../../lib/time-range';
import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AIBadge,
  AreaMedallion,
  EmptyState,
  Icon,
  LifeLandscape,
  PeriodMark,
  ToneTag,
} from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { areas, fill, type Period } from './chrome';
import { FeedbackIcon } from './illustrations';

type Data = HomeDTO & { feed: NonNullable<HomeDTO['feed']> };
function displayDate(
  locale: Locale,
  instant: Date,
  options: Intl.DateTimeFormatOptions,
) {
  const formatter = new Intl.DateTimeFormat(
    locale === 'en' ? 'en-IN' : locale,
    options,
  );
  const formatted = formatter.format(instant);
  if (locale === 'en' && options.hour)
    return formatted.replace(
      /\s*(am|pm)\b/gi,
      (_, period: string) => ' ' + period.toUpperCase(),
    );
  // ICU versions differ on spacing after the comma in Kannada dates.
  if (locale === 'kn' && options.year)
    return formatted.replace(/,(?=\p{N})/gu, ', ');
  return formatted;
}
export function civil(
  locale: Locale,
  date: string,
  options: Intl.DateTimeFormatOptions,
) {
  return displayDate(locale, new Date(date + 'T12:00:00Z'), {
    ...options,
    timeZone: 'UTC',
  });
}
function local(
  locale: Locale,
  data: HomeDTO,
  utc: string,
  options: Intl.DateTimeFormatOptions,
) {
  return displayDate(locale, new Date(utc), {
    ...options,
    timeZone: data.timeZone,
  });
}
function dayHref(locale: Locale, date: string) {
  return '/planning/panchang?' + new URLSearchParams({ lang: locale, date });
}

export function DatedRows({
  rows,
  locale,
}: {
  rows: (Data['feed']['highlights'][number] & { tone?: Data['feed']['strip'][number]['tone'] })[];
  locale: Locale;
}) {
  if (!rows.length) return <EmptyState title={catalogue(locale).homeLaneMoreDates} />;
  return (
    <div className="date-rows">
      {rows.map(({ date, text, tone }) => (
        <a key={date + text} href={dayHref(locale, date)}>
          <span className="date-tile">
            <small>{civil(locale, date, { weekday: 'short' })}</small>
            <b className="display">{civil(locale, date, { day: 'numeric' })}</b>
            <small>{civil(locale, date, { month: 'short' })}</small>
          </span>
          <p>{text}{tone && <ToneTag locale={locale} tone={tone} />}</p>
        </a>
      ))}
    </div>
  );
}
export function LiveReading({
  data,
  locale,
  period,
  open,
}: {
  data: Data;
  locale: Locale;
  period: Period;
  open: (s: string) => void;
}) {
  const { feed } = data;
  const c = catalogue(locale);
  const { localDate: day, profileId: profile } = data;
  const voteKey = 'bhava360:home-feedback:' + profile + ':' + period;
  const [feedback, setFeedback] = useState<{ profile: string; day: string; view: Period; vote: string }>();
  const vote = feedback?.profile === profile && feedback.day === day && feedback.view === period
    ? feedback.vote : '';
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(voteKey) ?? 'null');
      if (saved?.profile === profile && saved.day === day && saved.view === period &&
        (saved.vote === 'homeYes' || saved.vote === 'homeNotReally')) setFeedback(saved);
    } catch {
      // The acknowledgement remains available for the current view if storage is blocked.
    }
  }, [voteKey, profile, day, period]);
  function submitFeedback(vote: 'homeYes' | 'homeNotReally') {
    const entry = { profile, day, view: period, vote };
    setFeedback(entry);
    try {
      localStorage.setItem(voteKey, JSON.stringify(entry));
    } catch {
      // The acknowledgement is still shown in the current view.
    }
  }
  const empty = <EmptyState title={c.homeLaneReadingEmpty} />;
  const toneText = { Supportive: c.supportive, Steady: c.steady, 'Take care': c.takeCare };
  const month = feed.month;
  const eventText = { new: c.plannerNewMoon, full: c.plannerFullMoon, solar: c.plannerSunChange };
  const keyDates = [
    ...feed.highlights,
    ...(month?.events.map(({ date, event }) => {
      const tone = month.days.find(day => day.date === date)?.tone;
      return { date, text: [eventText[event], tone && toneText[tone]].filter(Boolean).join(' · ') };
    }) ?? []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      {feed.headline && <h3 data-period={period} className="display reading-head">{feed.headline}</h3>}
      {feed.reading ? (
        <p className="reading">
          {feed.aiLine && <AIBadge label={c.aiBadge} />} {feed.reading}
        </p>
      ) : (
        empty
      )}
      <div className="area-rows">
        {areas.map(({ key, icon }, i) => {
          const a = feed.areas.find(
            (row) => row.area === ['career', 'money', 'love-marriage'][i],
          );
          return (
            <div key={key} className={'area-row ' + icon}>
              <span className="area-icon">
                <AreaMedallion kind={icon} />
              </span>
              <div>
                <header>
                  {period === 'Today'
                    ? <a className="home-area-link" href={'/chart/areas/' + ['work', 'money', 'love'][i] + '?lang=' + locale}>{c[`homeArea${key}`]}</a>
                    : <b>{c[`homeArea${key}`]}</b>}
                  {a?.tone && <ToneTag locale={locale} tone={a.tone} />}
                </header>
                {a?.text ? (
                  <p>
                    {a.aiLine && <AIBadge label={c.aiBadge} />} {a.text}
                  </p>
                ) : (
                  empty
                )}
                {a?.why && <p><b>{c.homeWhy}</b> {a.why}</p>}
              </div>
            </div>
          );
        })}
      </div>
      {period === 'Week' && (
        <>
          {feed.strip.length ? (
            <ol className="mini-week">
              {feed.strip.map((day) => {
                const current = day.date === data.localDate;
                const tone =
                  day.tone === 'Supportive'
                    ? 'supportive'
                    : day.tone === 'Take care'
                      ? 'takeCare'
                      : 'steady';
                return (
                  <li
                    key={day.date}
                    aria-current={current ? 'date' : undefined}
                  >
                    <a href={dayHref(locale, day.date)}>
                    <small>
                      {current
                        ? c.today
                        : civil(locale, day.date, { weekday: 'short' })}
                    </small>
                    <b className="display">
                      {civil(locale, day.date, { day: 'numeric' })}
                    </b>
                    {day.tone && (
                      <>
                        <i className={'tone-dot ' + tone} />
                        <span className="sr-only">{c[tone]}</span>
                      </>
                    )}
                    </a>
                  </li>
                );
              })}
            </ol>
          ) : (
            empty
          )}
          <div className="tone-key">
            {(['supportive', 'steady', 'takeCare'] as const).map((t) => (
              <span key={t}>
                <i className={'tone-dot ' + t} /> {c[t]}
              </span>
            ))}
          </div>
          {feed.bestDays.length > 0 && (
            <div className="week-note Best">
              <small>{c.homeBestDay}</small>{' '}
              <b>
                {feed.bestDays
                  .map((d) =>
                    civil(locale, d, { weekday: 'short', day: 'numeric' }),
                  )
                  .join(', ')}
              </b>
              <p>{feed.bestDaysLine}</p>
            </div>
          )}
          {feed.goGentlyDay && (
            <div className="week-note Care">
              <small>{c.homeDaysToTakeCare}</small>{' '}
              <b>
                {civil(locale, feed.goGentlyDay.date, {
                  weekday: 'short',
                  day: 'numeric',
                })}
              </b>
              <p>{feed.goGentlyDay.text}</p>
            </div>
          )}
        </>
      )}
      {period === 'Month' && (
        <>
          <h3>{c.homeKeyDates}</h3>
          <DatedRows rows={keyDates} locale={locale} />
          <div className="half-month">
            {[c.homeLaneFirst, c.homeLaneSecond].map((title, index) => {
              const days = month?.days.filter(day => (Number(day.date.slice(-2)) > 15) === Boolean(index)) ?? [];
              const tones = (Object.keys(toneText) as (keyof typeof toneText)[]).flatMap(tone => {
                const dates = days.filter(day => day.tone === tone)
                  .map(day => civil(locale, day.date, { day: 'numeric' }));
                return dates.length ? [<p key={tone}>{toneText[tone]} · {new Intl.ListFormat(locale).format(dates)}</p>] : [];
              });
              return <div key={title}><small>{title}</small>{tones.length ? tones : <p>{c.homeLaneMoreDates}</p>}</div>;
            })}
          </div>
        </>
      )}
      {feed.why && <div className="why">
        <Icon name="clock" />
        <p><b>{c.homeWhy}</b> {feed.why}</p>
      </div>}
      {!!feed.detail?.length && <button
        className="read-more"
        onClick={() =>
          open(
            period === 'Today' ? c.homeDetailTitle : c[`homeReadMore${period}`],
          )
        }
      >
        {c[`homeReadMore${period}`]} &gt;
      </button>}
      <div className="feedback">
        <span>{c.homeUseful}</span>
        {(['homeYes', 'homeNotReally'] as const).map((k) => (
          <button
            key={k}
            aria-pressed={vote === k}
            onClick={() => submitFeedback(k)}
          >
            <FeedbackIcon down={k === 'homeNotReally'} /> {c[k]}
          </button>
        ))}
        <span role="status">{vote && c.homeFeedbackThanks}</span>
      </div>
    </>
  );
}
export function LiveTimes({ data, locale, full = false, nowUtc = data.instantUtc }: {
  data: Data; locale: Locale; full?: boolean; nowUtc?: string;
}) {
  const c = catalogue(locale),
    {
      times,
      panchang: { rise, set },
    } = data.feed;
  const time = (utc: string) =>
    local(locale, data, utc, { hour: 'numeric', minute: '2-digit' });
  const range = timeRangeFormatter(locale, data.timeZone);
  const traditional = times.traditional;
  const named = traditional ? [
    { ...traditional.abhijit, label: c.panAbhijit, text: c.panAbhijitMeaning, style: 'homeBestAbhijit' },
    { ...traditional.rahuKaal, label: c.panRahu, text: c.panRahuMeaning, style: 'homeAvoidRahuKaal' },
    { ...traditional.yamaganda, label: c.panYama, text: c.panYamaMeaning, style: 'homeAvoidRahuKaal' },
    { ...traditional.gulika, label: c.panGulika, text: c.panGulikaMeaning, style: 'homeAvoidRahuKaal' },
  ] : [];
  const isNamed = (window: { startUtc: string; endUtc: string }) => named.some(row =>
    row.startUtc === window.startUtc && row.endUtc === window.endUtc);
  const rows = [
    ...named,
    ...(times.best && !isNamed(times.best)
      ? [
          {
            ...times.best,
            style: 'homeBestAbhijit',
            label:
              times.best.kind === 'abhijit' && !traditional
                ? c.homeBestAbhijit
                : c.homeLiveBest,
          },
        ]
      : []),
    ...(full ? (times.good ?? []).map(w => ({
      ...w, text: undefined, style: 'homeGoodVenusHora', label: c.homeLaneGoodWindow,
    })) : []),
    ...times.avoid.filter(w => !isNamed(w)).map((w) => ({
      ...w,
      style: 'homeAvoidRahuKaal',
      label: c.homeLiveAvoid,
    })),
  ].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const now = fill(c.homeNow, { time: time(nowUtc) });
  const daylight =
    rise &&
    set &&
    Date.parse(rise) <= Date.parse(nowUtc) &&
    Date.parse(nowUtc) <= Date.parse(set);
  const pos = (utc: string) =>
    Math.max(
      0,
      Math.min(
        100,
        (100 * (Date.parse(utc) - Date.parse(rise!))) /
          (Date.parse(set!) - Date.parse(rise!)),
      ),
    );
  return (
    <>
      {rise && set && (
        <>
          <div
            className="time-track"
            role="img"
            aria-label={fill(c.homeTimelineAria, {
              sunrise: time(rise),
              sunset: time(set),
              now: time(nowUtc),
            })}
          >
            {rows.map((w) => (
              <i
                key={w.startUtc + w.style}
                className={w.style}
                style={{
                  left: pos(w.startUtc) + '%',
                  width: Math.max(0, pos(w.endUtc) - pos(w.startUtc)) + '%',
                }}
              />
            ))}
            {daylight && (
              <span style={{ left: pos(nowUtc) + '%' }}>{now}</span>
            )}
          </div>
          <div className="axis">
            <span>{time(rise)}</span>
            <span>{time(set)}</span>
          </div>
        </>
      )}
      {!daylight && <p>{now}</p>}
      {rows.map((w) => (
        <div key={w.startUtc + w.style} className={'time-row ' + w.style}>
          <header>
            <small>{w.label}</small>
            <b className="display">
              {range(w)}
            </b>
          </header>
          {w.text && <p>{w.text}</p>}
        </div>
      ))}
      {times.noWindow && <p>{times.noWindow}</p>}
      <div className="sun-times">
        {rise && (
          <span>
            {c.homeSunrise} <b>{time(rise)}</b>
          </span>
        )}
        {set && (
          <span>
            {c.homeSunset} <b>{time(set)}</b>
          </span>
        )}
      </div>
    </>
  );
}
export function LiveLife({
  data,
  locale,
}: {
  data: Data;
  locale: Locale;
}) {
  const c = catalogue(locale),
    { life, addBirthTime } = data.feed;
  const maha = life?.periods.find((p) => p.level === 'maha'),
    antar = life?.periods.find((p) => p.level === 'antar');
  const date = (utc: string) =>
    local(locale, data, utc, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const elapsed =
    antar?.start && antar.end
      ? (Date.parse(data.instantUtc) - Date.parse(antar.start)) /
        (Date.parse(antar.end) - Date.parse(antar.start))
      : null;
  return (
    <>
      <LifeLandscape />
      {maha || antar ? (
        <>
          <h3 className="display life-title">
            {antar?.label ?? maha?.label}
          </h3>
          {antar?.end && (
            <b className="until">
              <PeriodMark /> {fill(c.homeUntil, { date: date(antar.end) })}
            </b>
          )}
          {maha && (
            <p>
              {maha.label}
              {maha.end && ' · ' + fill(c.homeUntil, { date: date(maha.end) })}
            </p>
          )}
          {elapsed !== null && antar?.start && antar.end && (
            <>
              <a className="life-track" href={'/chart/dasha?lang=' + locale} aria-label={c.homeLife}>
                <i aria-hidden="true" style={{ width: 100 * elapsed + '%' }} />
              </a>
              <div className="axis life-axis">
                <span>{fill(c.homeBegan, { date: date(antar.start) })}</span>
                <span>
                  {fill(c.homeAboutMonths, {
                    done: String(
                      Math.floor(
                        (Date.parse(data.instantUtc) -
                          Date.parse(antar.start)) /
                          2629746000,
                      ),
                    ),
                    total: String(
                      Math.round(
                        (Date.parse(antar.end) - Date.parse(antar.start)) /
                          2629746000,
                      ),
                    ),
                  })}
                </span>
                <span>{date(antar.end)}</span>
              </div>
            </>
          )}
          <h3>{c.homeThisPeriodMayBring}</h3>
          {life?.user_text.length ? (
            life.user_text.map((t) => (
              <div className="life-point" key={t}>
                <p>{t}</p>
              </div>
            ))
          ) : (
            <EmptyState title={c.dsEmpty} />
          )}
          {!!life?.areas.length && (
            <div className="focus">
              <b>{c.homeFocus}</b> {life.areas.join(', ')}
            </div>
          )}
        </>
      ) : (
        <EmptyState title={c.dsEmpty} />
      )}
      {addBirthTime && <p>{addBirthTime}</p>}
      <a className="section-link end" href={'/chart/dasha?lang=' + locale}>
        {c.homeFullTimeline} &gt;
      </a>
    </>
  );
}
export function LivePanchang({ data, locale, nowUtc = data.instantUtc }: {
  data: Data; locale: Locale; nowUtc?: string;
}) {
  const c = catalogue(locale),
    p = data.feed.panchang,
    time = (utc: string) =>
      local(locale, data, utc, { hour: 'numeric', minute: '2-digit' });
  const at = Date.parse(nowUtc);
  const tithi = at < Date.parse(p.tithi.until) ? p.tithi
    : p.nextTithi && at < Date.parse(p.nextTithi.until) ? p.nextTithi : null;
  const cells = [
    [
      c.homeTithi,
      tithi?.name ?? c.panNoData,
      tithi ? fill(c.homeTill, { time: time(tithi.until) }) : '',
    ],
    [
      c.homeNakshatra,
      p.nakshatra.name,
      fill(c.homeFrom, { time: time(p.nakshatra.from) }),
    ],
    [c.homeYoga, p.yoga.name, fill(c.homeFrom, { time: time(p.yoga.from) })],
    [
      c.homeSun,
      p.rise ? time(p.rise) : c.dsEmpty,
      p.set ? fill(c.homeSets, { time: time(p.set) }) : '',
    ],
  ];
  return (
    <>
      <div className="panchang-cells">
        {cells.map(([label, name, detail]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{name}</b>
            <p>{detail}</p>
          </div>
        ))}
      </div>
      {p.context && <p>{p.context}</p>}
    </>
  );
}
