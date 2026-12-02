import { catalogue, type Locale } from '@bhava360/i18n';
import { Icon, SunOrb, Lotus } from '@bhava360/ui';
import { SendIcon } from './illustrations';
import { day, clock, fill } from './sample';
export function GoodTimes({ locale }: { locale: Locale }) {
  const c = catalogue(locale),
    time = (minutes: number) => clock(locale, minutes);
  const span = (minutes: number) =>
    (100 * minutes) / (day.sunset - day.sunrise) + '%';
  return (
    <>
      <div
        className="time-track"
        role="img"
        aria-label={fill(c.homeTimelineAria, {
          sunrise: time(day.sunrise),
          sunset: time(day.sunset),
          now: time(day.now),
        })}
      >
        {day.windows.map(([k, , start, end]) => (
          <i
            className={k}
            key={k}
            style={{
              left: span(start - day.sunrise),
              width: span(end - start),
            }}
          />
        ))}
        <span style={{ left: span(day.now - day.sunrise) }}>
          {fill(c.homeNow, { time: time(day.now) })}
        </span>
      </div>
      <div className="axis">
        <span>{time(day.sunrise)}</span>
        <span>{clock(locale, 720).replace(':00', '')}</span>
        <span>{time(day.sunset)}</span>
      </div>
      {day.windows.map(([k, body, start, end]) => (
        <div className={'time-row ' + k} key={k}>
          <header>
            <small>{c[k]}</small>
            <b className="display">
              {clock(locale, start, start >= 720)}–{time(end)}
            </b>
          </header>
          <p>{c[body]}</p>
        </div>
      ))}
      <div className="sun-times">
        <span>
          {c.homeSunrise} <b>{time(day.sunrise)}</b>
        </span>
        <span>
          {c.homeSunset} <b>{time(day.sunset)}</b>
        </span>
      </div>
    </>
  );
}
export function Life({
  locale,
  open,
}: {
  locale: Locale;
  open: (label: string) => void;
}) {
  const c = catalogue(locale),
    months = { done: '2', total: '11', date: c.sampleLifeUntil };
  return (
    <>
      <div className="life-art" aria-hidden="true">
        <SunOrb />
        <svg viewBox="0 0 80 34" aria-hidden="true">
          <path fill="var(--goodbg)" d="M0 20Q19 3 39 12T80 8v26H0Z" />
          <path fill="var(--leaf)" d="M0 29Q24 12 48 17T80 10v24H0Z" />
          <path
            fill="none"
            stroke="var(--paper)"
            strokeWidth="5"
            d="M16 34c5-7 28-8 21-14s18-6 14-15"
          />
          <path
            fill="none"
            strokeDasharray="2 2"
            stroke="var(--goldtext)"
            d="M16 34c5-7 28-8 21-14s18-6 14-15"
          />
        </svg>
        <Lotus />
      </div>
      <h3 className="display life-title">{c.sampleLifeTitle}</h3>
      <b className="until">
        <Icon name="clock" /> {fill(c.homeUntil, { date: c.sampleLifeUntil })}
      </b>
      <p>{c.sampleLifePart}</p>
      <div
        className="life-track"
        role="img"
        aria-label={fill(c.homeAboutMonthsAria, months)}
      >
        <i />
      </div>
      <div className="axis">
        <span>{fill(c.homeBegan, { date: c.sampleLifeBegan })}</span>
        <span>{fill(c.homeAboutMonths, months)}</span>
      </div>
      <h3>{c.homeThisPeriodMayBring}</h3>
      {(['Supportive', 'Steady', 'Take care'] as const).map((t, i) => (
        <div className="life-point" key={t}>
          <Icon name={t} />
          <p>
            {[c.sampleLifeTheme1, c.sampleLifeTheme2, c.sampleLifeTheme3][i]}
          </p>
        </div>
      ))}
      <div className="focus">
        <b>{c.homeFocus}</b> {c.sampleLifeFocus}
      </div>
      <button
        className="section-link end"
        onClick={() => open(c.homeFullTimeline)}
      >
        {c.homeFullTimeline} ›
      </button>
    </>
  );
}
export function Ask({ locale, href }: { locale: Locale; href: string }) {
  const c = catalogue(locale);
  return (
    <>
      <p className="ask-sub">{c.homeAskSubtitle}</p>
      <form action="/ask">
        <label className="sr-only" htmlFor="home-question">
          {c.homeAskQuestion}
        </label>
        {href.includes('?') && (
          <input type="hidden" name="lang" value={locale} />
        )}
        <input id="home-question" name="q" placeholder={c.homeAskHint} />
        <button aria-label={c.homeAskSend}>
          <SendIcon />
        </button>
      </form>
      {([1, 2, 3] as const).map((n) => (
        <a
          className="ask-prompt"
          href={
            href +
            (href.includes('?') ? '&' : '?') +
            'q=' +
            encodeURIComponent(c[`sampleAskChip${n}`])
          }
          key={n}
        >
          {c[`sampleAskChip${n}`]} <span>›</span>
        </a>
      ))}
    </>
  );
}
export function Panchang({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return (
    <div className="panchang-cells">
      {(
        [
          [c.homeTithi, c.samplePanchangTithi, c.homeTill, 1386],
          [c.homeNakshatra, c.samplePanchangNakshatra, c.homeFrom, 564],
          [c.homeYoga, c.samplePanchangYoga, c.homeFrom, 556],
          [c.homeSun, clock(locale, day.sunrise), c.homeSets, day.sunset],
        ] as const
      ).map(([label, name, template, minutes]) => (
        <div key={label}>
          <small>{label}</small>
          <b>{name}</b>
          <p>{fill(template, { time: clock(locale, minutes) })}</p>
        </div>
      ))}
    </div>
  );
}
