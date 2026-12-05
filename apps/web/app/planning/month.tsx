import { Card, GlyphIcon } from '@bhava360/ui';
import type { Locale } from '@bhava360/i18n';
import type { Copy, PlannerData, Pick } from './data';
export function Month({
  c,
  locale,
  data,
  picks,
  unavailable,
  selected,
  onDay,
  onSoon,
}: {
  c: Copy;
  locale: Locale;
  data: PlannerData | null;
  picks: readonly Pick[];
  unavailable: React.ReactNode;
  selected: number | null;
  onDay: (n: number) => void;
  onSoon: (s: string) => void;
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
          onClick={() => onSoon(c.plannerPrev)}
          aria-label={c.plannerPrev}
        >
          <GlyphIcon name="back" size={16} />
        </button>
        <button
          onClick={() => onSoon(c.plannerNext)}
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
                best = picks.some((x) => x.day === day),
                mark = data.markers[day];
              return (
                <button
                  key={day}
                  id={data.month ? 'plan-day-' + data.month + '-' + String(day).padStart(2, '0') : undefined}
                  className="plan-date"
                  data-past={!tone}
                  data-best={best}
                  aria-current={
                    day === data.currentDay ? 'date' : undefined
                  }
                  aria-pressed={day === selected}
                  aria-label={[
                    data.datePart(day, { day: 'numeric', month: 'long' }),
                    tone && c[tone],
                    best && c.plannerBestMark,
                    mark && c[mark],
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onClick={() => onDay(day)}
                >
                  {number.format(day)}
                  {tone && <i data-mark={tone} />}
                  {mark && <i className="corner-pip" data-mark={mark} />}
                </button>
              );
            })}
          </div>
          <div className="plan-legend">
            {legend.map((key) => (
              <span key={key}>
                <i data-mark={key} />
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
