import { Card, GlyphIcon } from '@bhava360/ui';
import type { Locale } from '@bhava360/i18n';
import type { Copy, PlannerData, Pick } from './data';
export function Month({
  c,
  locale,
  data,
  picks,
  care,
  unavailable,
  selected,
  onDay,
  onMove,
}: {
  c: Copy;
  locale: Locale;
  data: PlannerData | null;
  picks: readonly Pick[];
  care: PlannerData['care'];
  unavailable: React.ReactNode;
  selected: number | null;
  onDay: (n: number) => void;
  onMove?: (offset: number) => void;
}) {
  const weekday = new Intl.DateTimeFormat(
    locale === 'en' ? 'en-GB' : locale,
    {
      weekday: 'short',
      timeZone: 'UTC',
    },
  );
  const number = new Intl.NumberFormat(locale);
  const legend = [
    'supportive',
    'steady',
    'takeCare',
    'plannerBestMark',
    'today',
    'plannerNewMoon',
    'plannerFullMoon',
    'plannerSunChange',
  ] as const;
  return (
    <Card>
      <header className="plan-month-head">
        <h3>{c.homeYourMonth}</h3>
        <button
          disabled={!onMove}
          onClick={() => onMove?.(-1)}
          aria-label={c.plannerPrev}
        >
          <GlyphIcon name="back" size={16} />
        </button>
        <button
          disabled={!onMove}
          onClick={() => onMove?.(1)}
          aria-label={c.plannerNext}
        >
          <GlyphIcon name="chev" size={16} />
        </button>
      </header>
      {data ? (
        <>
          <div
            className="plan-grid"
            role="group"
            aria-label={data.monthTitle}
          >
            {Array.from({ length: 7 }, (_, i) => {
              // 5 January 1970 was a Monday.
              const name = weekday.format(Date.UTC(1970, 0, 5 + i));
              return (
                <strong key={i}>
                  {locale === 'en' ? name.slice(0, 2) : name}
                </strong>
              );
            })}
            {Array.from({ length: data.firstWeekday }, (_, i) => (
              <span key={i} />
            ))}
            {data.tones.map((tone, i) => {
              const day = i + 1,
                best = picks.some((x) => x.day === day && (!data.month || x.date?.slice(0, 7) === data.month)),
                activityCare = care.some(row => row.iso === data.month + '-' + String(day).padStart(2, '0')),
                mark = data.markers[day];
              return (
                <button
                  key={day}
                  id={data.month ? 'plan-day-' + data.month + '-' + String(day).padStart(2, '0') : undefined}
                  className="plan-date"
                  data-past={!tone}
                  data-best={best}
                  data-activity-care={activityCare}
                  aria-current={
                    day === data.currentDay ? 'date' : undefined
                  }
                  aria-pressed={day === selected}
                  aria-label={[
                    data.datePart(day, { day: 'numeric', month: 'long' }),
                    tone && c[tone],
                    best && c.plannerBestMark,
                    activityCare && c.homeDaysToTakeCare,
                    mark && c[mark],
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onClick={() => onDay(day)}
                >
                  {number.format(day)}
                  {tone && <i data-mark={tone} aria-hidden="true" />}
                  {mark && <i className="corner-pip" data-mark={mark} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="plan-legend">
            {legend.map((key) => (
              <span key={key}>
                <i data-mark={key} aria-hidden="true" />
                {c[key]}
              </span>
            ))}
          </div>
          <p className="plan-key">
            <b>{c.homeKeyDates}:</b> {data.keys}
          </p>
        </>
      ) : (
        unavailable
      )}
    </Card>
  );
}

export function Week({ c, locale, data, date, today, onDay, onMove }: {
  c: Copy;
  locale: Locale;
  data: PlannerData | null;
  date: string;
  today: string;
  onDay: (date: string) => void;
  onMove: (date: string) => void;
}) {
  const focus = new Date(date);
  const monday = focus.getUTCDate() - (focus.getUTCDay() + 6) % 7;
  const stamp = (offset: number) => new Date(Date.UTC(focus.getUTCFullYear(), focus.getUTCMonth(), monday + offset))
    .toISOString().slice(0, 10);
  const label = new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' });
  const caption = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const number = new Intl.NumberFormat(locale);
  const days = Array.from({ length: 7 }, (_, index) => stamp(index));
  return <Card>
    <header className="plan-month-head">
      <h3>{c.homeWeek}</h3>
      <button onClick={() => onMove(stamp(-7))} aria-label={c.plannerPrev}><GlyphIcon name="back" size={16} /></button>
      <button onClick={() => onMove(stamp(7))} aria-label={c.plannerNext}><GlyphIcon name="chev" size={16} /></button>
    </header>
    <div className="plan-grid" role="group" aria-label={caption.formatRange(new Date(days[0]), new Date(days[6]))}>
      {days.map(day => <strong key={day}>{label.format(new Date(day))}</strong>)}
      {days.map(day => {
        const n = Number(day.slice(-2));
        const tone = day.slice(0, 7) === data?.month ? data.tones[n - 1] : null;
        return <button key={day} id={'plan-day-' + day} className="plan-date" aria-current={day === today ? 'date' : undefined}
          aria-label={[label.format(new Date(day)), caption.format(new Date(day)), tone && c[tone]].filter(Boolean).join(' · ')}
          onClick={() => onDay(day)}>
          {number.format(n)}{tone && <i data-mark={tone} aria-hidden="true" />}
        </button>;
      })}
    </div>
  </Card>;
}
