import { Card, EmptyState, GlyphIcon } from '@bhava360/ui';
import type { Locale } from '@bhava360/i18n';
import { bestDates, tones, markers, datePart, type Copy } from './sample';
export function Month({
  c,
  locale,
  ready,
  purchase,
  selected,
  onDay,
  onSoon,
}: {
  c: Copy;
  locale: Locale;
  ready: boolean;
  purchase: boolean;
  selected: boolean;
  onDay: (n: number) => void;
  onSoon: (s: string) => void;
}) {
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
      {ready ? (
        <>
          <div
            className="plan-grid"
            role="group"
            aria-label={c.sampleMonthSubtitle}
          >
            {[7, 8, 9, 10, 11, 12, 13].map((n) => (
              <strong key={n}>
                {locale === 'en'
                  ? datePart(locale, n, { weekday: 'short' }).slice(0, 2)
                  : datePart(locale, n, { weekday: 'short' })}
              </strong>
            ))}
            <span />
            {tones.map((tone, i) => {
              const day = i + 1,
                best = purchase && bestDates.some((x) => x.day === day),
                mark = markers[day];
              return (
                <button
                  key={day}
                  className="plan-date"
                  data-past={!tone}
                  data-best={best}
                  aria-current={day === 3 ? 'date' : undefined}
                  aria-pressed={day === 14 && selected}
                  aria-label={[
                    datePart(locale, day, { day: 'numeric', month: 'long' }),
                    tone && c[tone],
                    best && c.plannerBestMark,
                    mark && c[mark],
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onClick={() => onDay(day)}
                >
                  {day}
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
            <b>{c.homeKeyDates}:</b> {c.plannerKeys}
          </p>
        </>
      ) : (
        <EmptyState title={c.comingSoon} />
      )}
    </Card>
  );
}
