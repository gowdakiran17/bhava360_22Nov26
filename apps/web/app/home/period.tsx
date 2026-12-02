import { FeedbackIcon } from './illustrations';
import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AreaMedallion, AIBadge, Icon, ToneTag, type Tone } from '@bhava360/ui';
import {
  ahead,
  areas,
  dates,
  tones,
  week,
  weekday,
  type Period,
} from './sample';

export function AreaRows({
  period,
  locale,
  detail = false,
}: {
  period: Period;
  locale: Locale;
  detail?: boolean;
}) {
  const c = catalogue(locale);
  return (
    <div className="area-rows">
      {areas.map(({ key, icon }, i) => (
        <div className={'area-row ' + icon} key={key}>
          {!detail && (
            <span className="area-icon">
              <AreaMedallion kind={icon} />
            </span>
          )}
          <div>
            <header>
              <b>{c[`homeArea${key}`]}</b>
              <ToneTag locale={locale} tone={tones[period][i]} />
            </header>
            <p>{c[`sample${detail ? 'Sheet' : period}${key}`]}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
export function DateRows({
  locale,
  month = false,
}: {
  locale: Locale;
  month?: boolean;
}) {
  const c = catalogue(locale);
  return (
    <div className="date-rows">
      {(month ? dates : ahead).map(([n, key, tone]) => (
        <div key={n} data-row-tone={tone}>
          <span className="date-tile">
            <small>{weekday(locale, n)}</small>
            <b className="display">{n}</b>
            {!month && (
              <small>
                {new Intl.DateTimeFormat(locale, {
                  month: 'short',
                  timeZone: 'UTC',
                }).format(Date.UTC(2026, 11, n))}
              </small>
            )}
          </span>
          <div>
            <b>
              <Icon name={tone} /> {c[`${key}Title`]}
            </b>
            <p>{c[`${key}Body`]}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
const toneKey = {
  Supportive: 'supportive',
  Steady: 'steady',
  'Take care': 'takeCare',
} as const;
function Dot({ tone }: { tone: Tone }) {
  return <i aria-hidden="true" className={'tone-dot ' + toneKey[tone]} />;
}
function WeekExtra({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return (
    <>
      <ol className="mini-week">
        {week.map(([n, word, tone]) => (
          <li key={n} aria-current={n === 3 ? 'date' : undefined}>
            <small>{n === 3 ? c.today : weekday(locale, n)}</small>
            <b className="display">{n}</b>
            <Dot tone={tone} />
            <span>{c[`sampleWeekWord${word}`]}</span>
            <span className="sr-only">{c[toneKey[tone]]}</span>
          </li>
        ))}
      </ol>
      <div className="tone-key">
        {(['Supportive', 'Steady', 'Take care'] as const).map((t) => (
          <span key={t}>
            <Dot tone={t} /> {c[toneKey[t]]}
          </span>
        ))}
      </div>
      {(['Best', 'Care'] as const).map((k) => (
        <div className={'week-note ' + k} key={k}>
          <small>{k === 'Best' ? c.homeBestDay : c.homeDaysToTakeCare}</small>{' '}
          <b>{c[`sampleWeek${k}Date`]}</b>
          <p>{c[`sampleWeek${k}Note`]}</p>
        </div>
      ))}
    </>
  );
}
export function PeriodReading({
  locale,
  period,
  open,
}: {
  locale: Locale;
  period: Period;
  open: (title: string) => void;
}) {
  const c = catalogue(locale),
    [feedback, setFeedback] = useState<string>();
  return (
    <>
      <h3 data-period={period} className="display reading-head">
        {c[`sample${period}Headline`]}
      </h3>
      <p className="reading">
        <AIBadge label={c.aiBadge} /> {c[`sample${period}Reading`]}
      </p>
      <AreaRows locale={locale} period={period} />
      {period === 'Week' && <WeekExtra locale={locale} />}
      {period === 'Month' && (
        <>
          <h3>{c.homeKeyDates}</h3>
          <DateRows locale={locale} month />
          <div className="half-month">
            {([1, 2] as const).map((n) => (
              <div key={n}>
                <small>{c[`sampleMonthHalf${n}`]}</small>
                <p>{c[`sampleMonthHalf${n}Body`]}</p>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="why">
        <Icon name="clock" />
        <p>
          <b>{c.homeWhy}</b> {c[`sample${period}Why`]}
        </p>
      </div>
      <button
        className="read-more"
        onClick={() =>
          open(
            period === 'Today' ? c.homeDetailTitle : c[`homeReadMore${period}`],
          )
        }
      >
        {c[`homeReadMore${period}`]} <span aria-hidden="true">&gt;</span>
      </button>
      <div className="feedback">
        <span>{c.homeUseful}</span>
        {(['homeYes', 'homeNotReally'] as const).map((k) => (
          <button
            aria-pressed={feedback === k}
            key={k}
            onClick={() => setFeedback(feedback === k ? undefined : k)}
          >
            <FeedbackIcon down={k === 'homeNotReally'} /> {c[k]}
          </button>
        ))}
      </div>
    </>
  );
}
export function TodayDetail({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return (
    <div className="detail-body">
      <h3>{c.homeDayFlow}</h3>
      <div className="flow">
        {(['Morning', 'LateMorning', 'Evening'] as const).map((k) => (
          <div key={k}>
            <small>{c[`home${k}`]}</small>
            <p>{c[`sampleSheet${k}`]}</p>
          </div>
        ))}
      </div>
      <h3>{c.homeAreasToday}</h3>
      <AreaRows period="Today" locale={locale} detail />
      <h3>{c.homeWhatMayHelp}</h3>
      {([1, 2, 3] as const).map((n) => (
        <p className="help-line" key={n}>
          <Icon name="check" /> {c[`sampleSheetHelp${n}`]}
        </p>
      ))}
      <h3>{c.homeWhyPlain}</h3>
      <p>{c.sampleSheetWhy}</p>
    </div>
  );
}
