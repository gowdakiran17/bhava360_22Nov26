'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { PlanningSegment } from '../panchang/planning-segment';
import { events, reminderTypes, sample } from './sample';
import './festivals.css';

const root = '/planning/festivals';
type Copy = ReturnType<typeof catalogue>;
type FestivalKey =
  Extract<keyof Copy, `festivals${string}`> extends `festivals${infer Key}` ? Key : never;
type Text = (key: FestivalKey) => string;
type Event = (typeof events)[number];
type Detail = 'Vivah' | 'Mokshada';
type Open = { detail: Detail } | { placeholder: string };

function Icon({ name }: { name: 'flame' | 'target' | 'spark' | 'orbit' }) {
  const paths = {
    flame: 'M12 3c1 5 6 7 6 12a6 6 0 0 1-12 0c0-3 1-5 3-7 0 3 1 4 2 5 2-3 2-6 1-10Z',
    target: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
    spark: 'M12 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z',
    orbit: 'M22 8c2 5-14 14-20 8-3-5 16-15 20-8Zm-6 4a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  };
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function OrbGlint() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0Z" />
    </svg>
  );
}

function Month({
  c,
  t,
  href,
  locale,
  soon,
  open,
}: {
  c: Copy;
  t: Text;
  href: (path: string) => string;
  locale: Locale;
  soon: (title: string) => void;
  open: (entry: Event) => void;
}) {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    weekday.format(Date.UTC(2026, 10, 30 + index)),
  );
  return (
    <>
      <PlanningSegment
        active="festivals"
        plannerHref={href('/planning')}
        panchangHref={href('/planning/panchang')}
        locale={locale}
      />
      <section className="festivals-section">
        <h2>{t('Month')}</h2>
        <p className="festivals-context">{t('Context')}</p>
        <div className="festivals-panel festivals-calendar">
          <div className="festivals-grid">
            {weekdays.map((day, index) => (
              <span className="festivals-weekday" key={index}>
                {day}
              </span>
            ))}
            <span aria-hidden="true" />
            {Array.from({ length: 31 }, (_, index) => {
              const day = index + 1;
              const event = events.find(([date]) => date === day);
              const style = {
                'data-kind': event?.[1],
                'data-highlighted': day === sample.highlighted,
              };
              return event ? (
                <button
                  key={day}
                  type="button"
                  className="festivals-date"
                  {...style}
                  aria-label={`${day} · ${t(event[2])} · ${t(event[1])}`}
                  onClick={() => open(event)}
                >
                  {day}
                </button>
              ) : (
                <span
                  key={day}
                  className="festivals-date"
                  aria-current={day === sample.today ? 'date' : undefined}
                >
                  {day}
                </span>
              );
            })}
          </div>
          <ul className="festivals-legend">
            {(['Festival', 'Vrat', 'Holiday'] as const).map((kind) => (
              <li key={kind} data-kind={kind}>
                {t(kind)}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="festivals-section">
        <div className="festivals-section-heading">
          <h2>{t('List')}</h2>
          <span>{t('Count')}</span>
        </div>
        <ul className="festivals-panel festivals-list">
          {events.map((event) => {
            const [day, , title, note] = event;
            return (
              <li key={day}>
                <button className="festivals-row" type="button" onClick={() => open(event)}>
                  <span className="festivals-row-date">
                    <b>{day}</b>
                    <small>{weekdays[day % 7]}</small>
                  </span>
                  <span>
                    <strong>{t(title)}</strong>
                    <span className="festivals-description">{t(note)}</span>
                  </span>
                  <GlyphIcon name="chev" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="festivals-section">
        <h2>{t('Eclipses')}</h2>
        <div className="festivals-panel festivals-tile">
          <span className="festivals-icon">
            <GlyphIcon name="moon" size={16} />
          </span>
          <div>
            <strong>{t('NoEclipse')}</strong>
            <p>{t('NextEclipse')}</p>
          </div>
        </div>
      </section>
      <section className="festivals-section">
        <h2>{t('TithiDates')}</h2>
        <button
          type="button"
          className="festivals-panel festivals-tile festivals-tithi"
          onClick={() => soon(t('TithiDates'))}
        >
          <span className="festivals-icon">
            <GlyphIcon name="calday" size={16} />
          </span>
          <span>
            <strong>{t('TithiDates')}</strong>
            <span className="festivals-description">{t('TithiNote')}</span>
          </span>
          <span className="festivals-badge">{c.comingSoon}</span>
        </button>
      </section>
      <a
        className="festivals-panel festivals-tile festivals-section"
        href={href(root + '/reminders')}
      >
        <span className="festivals-icon festivals-bell">
          <GlyphIcon name="bell" size={16} />
        </span>
        <span>
          <strong>{t('Reminders')}</strong>
          <span className="festivals-description">{t('ReminderSummary')}</span>
        </span>
        <GlyphIcon name="chev" size={18} />
      </a>
    </>
  );
}

function Toggle({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: () => void;
}) {
  return (
    <button
      className="festivals-toggle"
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={change}
    />
  );
}

function Reminders({ t, soon }: { t: Text; soon: (title: string) => void }) {
  const [checked, setChecked] = useState(() =>
    reminderTypes.map(([, , , enabled]): boolean => enabled),
  );
  const [timing, setTiming] = useState<FestivalKey>('DayBefore');
  return (
    <>
      <p className="festivals-intro">{t('ReminderIntro')}</p>
      <ul className="festivals-panel festivals-list festivals-reminder-list">
        {reminderTypes.map(([name, description, icon], index) => (
          <li key={name} className="festivals-row">
            <span className="festivals-icon" data-icon-tone={index}>
              {icon === 'moon' ? <GlyphIcon name="moon" size={17} /> : <Icon name={icon} />}
            </span>
            <span>
              <strong>{t(name)}</strong>
              <span className="festivals-description">{t(description)}</span>
            </span>
            <Toggle
              label={t(name)}
              checked={checked[index]}
              change={() =>
                setChecked((previous) => previous.map((value, i) => (i === index ? !value : value)))
              }
            />
          </li>
        ))}
      </ul>
      <section className="festivals-section">
        <h2 id="festivals-timing">{t('Timing')}</h2>
        <div className="festivals-options" role="group" aria-labelledby="festivals-timing">
          {(['DayBefore', 'SameDay', 'Both'] as const).map((option) => (
            <button
              type="button"
              key={option}
              aria-pressed={timing === option}
              onClick={() => setTiming(option)}
            >
              {t(option)}
            </button>
          ))}
        </div>
      </section>
      <section className="festivals-section">
        <h2 id="festivals-style">{t('Style')}</h2>
        <div
          className="festivals-options festivals-style"
          role="group"
          aria-labelledby="festivals-style"
        >
          <button type="button" aria-pressed="true" onClick={() => soon(t('Amanta'))}>
            {t('Amanta')}
          </button>
          <button type="button" aria-pressed="false" onClick={() => soon(t('Purnimanta'))}>
            {t('Purnimanta')}
          </button>
        </div>
        <p className="festivals-style-note">{t('StyleNote')}</p>
      </section>
      <section className="festivals-section">
        <h2>{t('City')}</h2>
        <button
          type="button"
          className="festivals-panel festivals-tile"
          onClick={() => soon(t('City'))}
        >
          <span className="festivals-icon">
            <GlyphIcon name="pin" size={16} />
          </span>
          <strong>{t('Bengaluru')}</strong>
          <GlyphIcon name="chev" size={18} />
        </button>
      </section>
    </>
  );
}

function DetailCard({
  title,
  badge,
  children,
}: {
  title: ReactNode;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <section className="festivals-detail-card">
      <div className="festivals-detail-heading">
        <h3>{title}</h3>
        {badge && <span className="festivals-badge">{badge}</span>}
      </div>
      {children}
    </section>
  );
}

function Details({ detail, t, soon }: { detail: Detail; t: Text; soon: (title: string) => void }) {
  const vrat = detail === 'Mokshada';
  const times = vrat
    ? ([
        ['EkadashiTithi', 'MokshadaFrom'],
        ['EkadashiTithi', 'MokshadaTo'],
        ['FastDay', 'MokshadaDay'],
        ['Parana', 'ParanaTime'],
      ] as const)
    : ([
        ['Panchami', 'VivahFrom'],
        ['Panchami', 'VivahTo'],
        ['Observed', 'VivahDay'],
        ['Region', 'VivahRegion'],
      ] as const);
  return (
    <div className="festivals-details">
      <div className="festivals-sheet-intro">
        <div>
          {t(vrat ? 'Vrat' : 'Festival')} · {t('Month')}
        </div>
        <h3>{t(detail)}</h3>
        <p>{t(vrat ? 'MokshadaDay' : 'VivahDay')}</p>
      </div>
      <DetailCard title={t('What')}>
        <p>{t(vrat ? 'MokshadaBody' : 'VivahBody')}</p>
      </DetailCard>
      <DetailCard title={t('When')}>
        <dl className="festivals-times">
          {times.map(([label, value]) => (
            <div key={value}>
              <dt>{t(label)}</dt>
              <dd>{t(value)}</dd>
            </div>
          ))}
        </dl>
        {vrat && (
          <div className="festivals-restricted">
            <GlyphIcon name="lockx" size={16} />
            <div>
              <strong>{t('ParanaMethod')}</strong>
              <span className="festivals-description">{t('ParanaTeaser')}</span>
            </div>
            <span className="festivals-badge">{t('Restricted')}</span>
          </div>
        )}
      </DetailCard>
      {vrat && (
        <DetailCard title={t('Ways')}>
          <ul className="festivals-ways">
            {(['Water', 'Fruit', 'Meal'] as const).map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </DetailCard>
      )}
      <DetailCard title={t(vrat ? 'Notes' : 'Families')} badge={t('Optional')}>
        <ul className="festivals-customs">
          {(vrat
            ? (['ReadGita', 'Tulsi'] as const)
            : (['ReadSita', 'Flowers', 'Temple'] as const)
          ).map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
        {!vrat && <p>{t('Customs')}</p>}
      </DetailCard>
      {vrat ? (
        <p className="festivals-health">
          <span aria-hidden="true">ⓘ</span>
          {t('Health')}
        </p>
      ) : (
        <div className="festivals-reflection">
          <DetailCard
            title={
              <>
                <span className="festivals-orb">
                  <OrbGlint />
                </span>{' '}
                ✦ {t('ForYou')}
              </>
            }
          >
            <p>{t('Reflection')}</p>
          </DetailCard>
        </div>
      )}
      <div className="festivals-detail-remind">
        <strong>{t('Remind')}</strong>
        <Toggle label={t('Remind')} checked change={() => soon(t('Remind'))} />
      </div>
      <button type="button" className="festivals-add" onClick={() => soon(t('Add'))}>
        <GlyphIcon name="calday" size={17} />
        {t('Add')}
      </button>
    </div>
  );
}

export function Festivals({
  screen,
  locale,
  explicitLocale = false,
}: {
  screen: 'month' | 'reminders';
  locale: Locale;
  explicitLocale?: boolean;
}) {
  const c = catalogue(locale);
  const t: Text = (key) => c[`festivals${key}`];
  const href = (path: string) =>
    path + (locale !== 'en' || explicitLocale ? '?lang=' + locale : '');
  const [sheet, setSheet] = useState<Open | null>(null);
  const [detailAction, setDetailAction] = useState('');
  const soon = (placeholder: string) => setSheet({ placeholder });
  const detail = sheet && 'detail' in sheet ? sheet.detail : undefined;
  const close = () => setSheet(null);
  const reminders = screen === 'reminders';
  return (
    <main className="phone-shell festivals-shell" lang={locale}>
      <header className="festivals-header">
        {reminders && (
          <a href={href(root)} aria-label={c.dsBack}>
            <GlyphIcon name="back" size={23} />
          </a>
        )}
        <h1>{reminders ? t('ReminderTitle') : c.navPlanning}</h1>
        <button
          type="button"
          className="festivals-orb"
          aria-label={c.dsSwitch}
          onClick={() => soon(c.dsSwitch)}
        >
          <OrbGlint />
        </button>
      </header>
      <div className="festivals-content">
        {reminders ? (
          <Reminders t={t} soon={soon} />
        ) : (
          <Month
            c={c}
            t={t}
            href={href}
            locale={locale}
            soon={soon}
            open={([, , title]) => {
              if (title === 'Vivah' || title === 'Mokshada') setSheet({ detail: title });
              else soon(t(title));
            }}
          />
        )}
        <footer className="festivals-footer">{t('Footer')}</footer>
      </div>
      <BottomNav
        floating
        active="planning"
        label={c.navigation}
        hrefs={{
          home: href('/'),
          chart: href('/chart'),
          planning: href('/planning'),
          ask: href('/ask'),
          more: href('/more'),
        }}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      <div className={detail ? 'festivals-detail-sheet' : 'festivals-placeholder'}>
        <Sheet
          open={!!sheet}
          onClose={close}
          closeLabel={c.closeSheet}
          title={
            detail
              ? t(detail === 'Vivah' ? 'FestivalDetails' : 'VratDetails')
              : sheet && 'placeholder' in sheet
                ? sheet.placeholder
                : ''
          }
        >
          {detail ? (
            <Details detail={detail} t={t} soon={setDetailAction} />
          ) : (
            <p>{c.comingSoon}</p>
          )}
        </Sheet>
      </div>
      <div className="festivals-placeholder">
        <Sheet
          open={!!detailAction}
          onClose={() => setDetailAction('')}
          closeLabel={c.closeSheet}
          title={detailAction}
        >
          <p>{c.comingSoon}</p>
        </Sheet>
      </div>
    </main>
  );
}
