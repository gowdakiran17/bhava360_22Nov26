import { GlyphIcon, HomeSky } from '@bhava360/ui';
import { AiBadge, Badge } from './badges';
import { ReportAreaArt } from './area-art';
import type { ReactNode } from 'react';
import { hubAreas, type HubDisplay, type ReportProps } from './display';

export function ReportsHub({
  c,
  comingSoon,
  localized,
  sample,
  display,
  status,
  hideContent,
  onProfile,
  onAdd,
}: ReportProps & { display: HubDisplay; status?: ReactNode; hideContent: boolean; onProfile: () => void; onAdd: () => void }) {
  const filters = [
    c.reportsAll,
    c.reportsVedic,
    c.reportsNumerology,
    c.reportsWestern,
  ];
  const readTime = (minutes: number) =>
    c.reportsMinutes.replace('{minutes}', String(minutes));
  const other = [
    {
      title: c.reportsProfile,
      badge: c.reportsNumerology,
      copy: display.numbers,
      tone: 'numerology',
      minutes: 4,
    },
    {
      title: c.reportsWesternTitle,
      badge: c.reportsWestern,
      copy: display.western,
      tone: 'western',
      minutes: 5,
    },
  ];
  return (
    <>
      <header className="reports-hero">
        <HomeSky />
        <div className="reports-profile-bar">
          <button
            type="button"
            className="reports-profile"
            aria-label={display.name + ' · ' + c.reportsProfileSwitch}
            onClick={onProfile}
          >
            <span
              className="reports-avatar"
              aria-hidden="true"
              data-initial={Array.from(display.name)[0]}
            />
            {display.name}
            <GlyphIcon name="down" size={15} />
          </button>
          <button
            type="button"
            className="reports-add"
            aria-label={c.addProfile}
            onClick={onAdd}
          >
            <GlyphIcon name="plus" size={19} />
          </button>
          <button
            type="button"
            className="reports-bell"
            aria-label={c.settingsNotifications}
            onClick={() => comingSoon(c.settingsNotifications)}
          >
            <GlyphIcon name="bell" size={20} />
          </button>
        </div>
        <h1>
          {c.reportsYour} <em>{c.reportsTitle}</em>
        </h1>
        {!hideContent && <p>{display.date}</p>}
      </header>

      <div className="reports-content">
        <a className="reports-control" href={localized('/more')}>
          <GlyphIcon name="back" size={16} />
          {c.navMore}
        </a>
        {status}
        {!hideContent && <>
        <p className="reports-intro">{display.intro}</p>
        <div className="reports-filters">
          {filters.map((filter, index) => (
            <button
              type="button"
              key={filter}
              aria-pressed={index === 0}
              onClick={index ? () => comingSoon(filter) : undefined}
            >
              {filter}
            </button>
          ))}
        </div>

        <section className="reports-panel reports-feature">
          <div className="reports-feature-top">
            <div>
              <div className="reports-badges">
                <span className="reports-kicker">{c.reportsNewForYou}</span>
                <Badge tone="new">{c.reportsNew}</Badge>
              </div>
              <h2>{c.reportsFeatured}</h2>
            </div>
            <span className="reports-calendar" aria-hidden="true">
              <svg viewBox="0 0 80 80" width="80" height="80">
                <path
                  d="M22 21h36q6 0 6 6v30q0 6-6 6H22q-6 0-6-6V27q0-6 6-6Z"
                  fill="var(--paper)"
                  stroke="var(--ink-ill)"
                  strokeWidth="2"
                />
                <path
                  d="M16 32h48M27 16v10m26-10v10"
                  stroke="var(--ink-ill)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path d="M29 53q-5-4 0-11 5 7 0 11" fill="var(--flame)" />
                <circle
                  cx="50"
                  cy="48"
                  r="6.5"
                  fill="none"
                  stroke="var(--gold)"
                />
              </svg>
            </span>
          </div>
          <p>{c.reportsTeaser}</p>
          <div className="reports-badges">
            <Badge>{c.reportsVedic}</Badge>
            {sample && <AiBadge />}
            <strong>
              {readTime(8)} · {display.ready ? c.reportsReady : c.comingSoon}
            </strong>
          </div>
          <a
            className="reports-primary"
            href={localized('/more/reports/year-2027')}
          >
            {c.reportsRead}
            <GlyphIcon name="chev" size={16} />
          </a>
        </section>

        <section className="reports-section">
          <h2>{c.reportsVedicReports}</h2>
          <div className="reports-grid">
            {hubAreas.map(({ title, teaser, art, minutes }) => (
              <button
                type="button"
                className="reports-panel reports-tile"
                key={title}
                onClick={() => comingSoon(c[title])}
              >
                <span className="reports-art" data-tone={art}>
                  <ReportAreaArt kind={art} />
                </span>
                <Badge>{c.reportsVedic}</Badge>
                <strong className="reports-tile-title">{c[title]}</strong>
                <span>{sample ? c[teaser] : c.comingSoon}</span>
                <span className="reports-tile-meta">
                  <strong>{readTime(minutes)}</strong>
                  <strong>
                    {sample ? c.reportsReady : c.comingSoon}
                    <GlyphIcon name="chev" size={12} />
                  </strong>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="reports-section">
          <h2>{c.reportsOther}</h2>
          <div className="reports-stack">
            {other.map(({ title, badge, copy, tone, minutes }) => (
              <button
                type="button"
                className="reports-panel reports-row"
                key={tone}
                onClick={() => comingSoon(title)}
              >
                <span
                  className="reports-art"
                  data-tone={tone}
                  aria-hidden="true"
                >
                  {tone === 'numerology' ? (
                    display.numberArt
                  ) : (
                    <GlyphIcon name="wheel" size={29} />
                  )}
                </span>
                <span className="reports-row-copy">
                  <Badge tone={tone}>{badge}</Badge>
                  <strong className="reports-tile-title">{title}</strong>
                  <span>{copy}</span>
                  {tone === 'western' && (
                    <span className="reports-edge">
                      <GlyphIcon name="clock" size={15} />
                      {display.edge}
                    </span>
                  )}
                  <strong>
                    {readTime(minutes)} · {sample ? c.reportsReady : c.comingSoon}
                  </strong>
                </span>
                <GlyphIcon name="chev" size={14} />
              </button>
            ))}
          </div>
        </section>

        <div className="reports-stack reports-section">
          <button
            className="reports-panel reports-row"
            type="button"
            onClick={() => comingSoon(c.reportsSaved)}
          >
            <span className="reports-art reports-art-small">
              <GlyphIcon name="bookmark" size={16} />
            </span>
            <span>
              <strong>{c.reportsSaved}</strong>
              <span>{sample ? c.reportsSavedCopy : c.comingSoon}</span>
            </span>
            <GlyphIcon name="chev" size={14} />
          </button>
          <div className="reports-panel reports-method">
            {sample && <AiBadge />}
            <p>
              {sample ? <><strong>{c.reportsMethod}</strong> {c.reportsMethodCopy}</> : c.comingSoon}
            </p>
          </div>
        </div>
              </>}
      </div>
    </>
  );
}
