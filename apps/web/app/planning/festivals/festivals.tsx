'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { PlanningSegment } from '../panchang/planning-segment';
import type { FestivalsDTO } from '../../../../api/src/consumer/festivals';
import { civilDate, PlanningFeedState, PlanningProfileSwitch, type LiveProfile } from '../live-profile';
import { reminderTypes } from './catalogue';

export type FestivalSample = typeof import('./sample');

type LiveEvent = NonNullable<FestivalsDTO['feed']>['festivals'][number];
const festivalKeys = {
  ugadi: 'Ugadi', deepavali: 'Deepavali', sankranti: 'Sankranti', ekadashi: 'Ekadashi',
  pradosh: 'Pradosh', purnima: 'Purnima', amavasya: 'Amavasya',
} as const;
const unavailable = [
  'Utpanna', 'Vinayaka', 'Vivah', 'Subramanya', 'Dhanu', 'Mokshada', 'Hanuman', 'Datta', 'Christmas', 'Sankashti',
] as const;
type Entry = {
  key: string;
  title: FestivalKey;
  kind?: 'Festival' | 'Vrat' | 'Holiday';
  day?: number;
  note: string;
  live?: LiveEvent;
};
function eventKind(id: LiveEvent['id']) {
  return ['ugadi', 'deepavali', 'sankranti'].includes(id) ? 'Festival' : 'Vrat';
}
function festivalTime(event: LiveEvent, locale: Locale, timeZone: string) {
  const format = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  const start = format.format(new Date(event.startUtc));
  return event.endUtc ? start + ' – ' + format.format(new Date(event.endUtc)) : start;
}
import './festivals.css';

const root = '/planning/festivals';
type Copy = ReturnType<typeof catalogue>;
type FestivalKey =
  Extract<keyof Copy, `festivals${string}`> extends `festivals${infer Key}` ? Key : never;
type Text = (key: FestivalKey) => string;
type Detail = 'Vivah' | 'Mokshada';
type Open = { detail: Detail } | { placeholder: string } | { event: LiveEvent };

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
  c, t, href, locale, soon, open, sample, data,
}: {
  c: Copy;
  t: Text;
  href: (path: string) => string;
  locale: Locale;
  soon: (title: string) => void;
  open: (entry: Entry) => void;
  sample?: FestivalSample;
  data?: FestivalsDTO | null;
}) {
  const month = data?.month ?? '';
  const monthTitle = sample ? t('Month') : month
    ? civilDate(locale, month + '-01', { month: 'long', year: 'numeric' }) : c.comingSoon;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const weekdays = Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2026, 10, 30 + i)));
  const firstDay = month ? new Date(month + '-01T00:00:00Z') : null;
  const offset = firstDay ? (firstDay.getUTCDay() + 6) % 7 : sample ? 1 : 0;
  const monthEnd = firstDay && new Date(firstDay);
  if (monthEnd) monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  const days = monthEnd?.getUTCDate() ?? (sample ? 31 : 0);
  const today = sample?.sample.today ?? (data?.localDate.startsWith(month) ? Number(data.localDate.slice(-2)) : 0);
  const entries: Entry[] = sample ? sample.events.map(([day, kind, title, note]) => ({
    key: String(day), day, kind, title, note: t(note),
  })) : [
    ...(data?.feed?.festivals ?? []).map(event => ({
      key: event.id + event.startUtc, day: Number(event.date.slice(-2)), kind: eventKind(event.id),
      title: festivalKeys[event.id], note: festivalTime(event, locale, data!.timeZone), live: event,
    } as const)),
    ...unavailable.map(title => ({ key: title, title, note: c.comingSoon })),
  ];
  const eventDays = new Set(entries.flatMap(entry => entry.day ?? []));
  const numbers = new Intl.NumberFormat(locale);
  return (
    <>
      <PlanningSegment
        active="festivals"
        plannerHref={href('/planning')}
        panchangHref={href('/planning/panchang')}
        locale={locale}
      />
      <section className="festivals-section">
        <h2>{monthTitle}</h2>
        <p className="festivals-context">{sample ? t('Context') : data?.city ?? c.comingSoon}</p>
        <div className="festivals-panel festivals-calendar">
          <div className="festivals-grid">
            {weekdays.map((day, index) => (
              <span className="festivals-weekday" key={index}>
                {day}
              </span>
            ))}
            <>{Array.from({ length: offset }, (_, i) => <span key={i} aria-hidden="true" />)}</>
            {Array.from({ length: days }, (_, index) => {
              const day = index + 1;
              const event = entries.find(entry => entry.day === day);
              const style = {
                'data-kind': event?.kind,
                'data-highlighted': day === sample?.sample.highlighted,
              };
              return event ? (
                <button
                  key={day}
                  type="button"
                  className="festivals-date"
                  {...style}
                  aria-current={day === today ? 'date' : undefined}
                  aria-label={`${numbers.format(day)} · ${t(event.title)} · ${event.kind ? t(event.kind) : ''}`}
                  onClick={() => open(event)}
                >
                  {numbers.format(day)}
                </button>
              ) : (
                <span
                  key={day}
                  className="festivals-date"
                  aria-current={day === today ? 'date' : undefined}
                >
                  {numbers.format(day)}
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
          <span>{sample ? t('Count') : c.festivalsLiveCount.replace('{count}', numbers.format(eventDays.size))}</span>
        </div>
        <ul className="festivals-panel festivals-list">
          {entries.map((event) => {
            const { day, title, note } = event;
            return (
              <li key={event.key}>
                <button className="festivals-row" type="button" onClick={() => open(event)}>
                  <span className="festivals-row-date">
                    <b>{day === undefined ? '–' : numbers.format(day)}</b>
                    <small>{day === undefined ? '' : weekdays[(day + offset - 1) % 7]}</small>
                  </span>
                  <span>
                    <strong>{t(title)}</strong>
                    <span className="festivals-description">{note}</span>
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
            <strong>{sample ? t('NoEclipse') : c.comingSoon}</strong>
            <p>{sample ? t('NextEclipse') : ''}</p>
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
            <span className="festivals-description">{sample ? t('TithiNote') : c.comingSoon}</span>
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
          <span className="festivals-description">{sample ? t('ReminderSummary') : c.comingSoon}</span>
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

function Reminders({ t, soon, sample, city, pending }: {
  t: Text; soon: (title: string) => void; sample?: FestivalSample; city?: string; pending: string;
}) {
  const [checked, setChecked] = useState(() =>
    reminderTypes.map(([, , , enabled]) => Boolean(sample && enabled)),
  );
  const [timing, setTiming] = useState<FestivalKey | null>(sample ? 'DayBefore' : null);
  return (
    <>
      <p className="festivals-intro">{sample ? t('ReminderIntro') : pending}</p>
      <ul className="festivals-panel festivals-list festivals-reminder-list">
        {reminderTypes.map(([name, description, icon], index) => (
          <li key={name} className="festivals-row">
            <span className="festivals-icon" data-icon-tone={index}>
              {icon === 'moon' ? <GlyphIcon name="moon" size={17} /> : icon === 'spark' && !sample ? <GlyphIcon name="calday" size={16} /> : <Icon name={icon} />}
            </span>
            <span>
              <strong>{t(name)}</strong>
              <span className="festivals-description">{sample ? t(description) : pending}</span>
            </span>
            <Toggle
              label={t(name)}
              checked={checked[index]}
              change={() => sample
                ? setChecked(previous => previous.map((value, i) => i === index ? !value : value))
                : soon(t(name))}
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
              onClick={() => sample ? setTiming(option) : soon(t(option))}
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
          <button type="button" aria-pressed={Boolean(sample)} onClick={() => soon(t('Amanta'))}>
            {t('Amanta')}
          </button>
          <button type="button" aria-pressed="false" onClick={() => soon(t('Purnimanta'))}>
            {t('Purnimanta')}
          </button>
        </div>
        <p className="festivals-style-note">{sample ? t('StyleNote') : pending}</p>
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
          <strong>{sample ? t('Bengaluru') : city ?? pending}</strong>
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

function LiveDetails({ event, locale, data, t, soon }: {
  event: LiveEvent; locale: Locale; data: FestivalsDTO; t: Text; soon: (title: string) => void;
}) {
  const c = catalogue(locale);
  const vrat = eventKind(event.id) === 'Vrat';
  const day = civilDate(locale, event.date, { weekday: 'short', month: 'short', day: 'numeric' });
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: data.timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const rows = [
    [c.festivalsLiveStarts, time.format(new Date(event.startUtc))],
    [c.festivalsLiveEnds, event.endUtc ? time.format(new Date(event.endUtc)) : c.comingSoon],
    [t('Observed'), day],
    [vrat ? t('Parana') : t('Region'), vrat ? c.comingSoon : data.city],
  ];
  return <div className="festivals-details">
    <div className="festivals-sheet-intro">
      <div>{t(eventKind(event.id))} · {civilDate(locale, event.date, { month: 'long', year: 'numeric' })}</div>
      <h3>{t(festivalKeys[event.id])}</h3><p>{day}</p>
    </div>
    <DetailCard title={t('What')}><p>{c.comingSoon}</p></DetailCard>
    <DetailCard title={t('When')}>
      <dl className="festivals-times">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </DetailCard>
    {vrat && <DetailCard title={t('Ways')}><p>{c.comingSoon}</p></DetailCard>}
    <DetailCard title={t(vrat ? 'Notes' : 'Families')} badge={t('Optional')}>
      <p>{c.comingSoon}</p>
    </DetailCard>
    {vrat ? <p className="festivals-health"><span aria-hidden="true">ⓘ</span>{t('Health')}</p>
      : <div className="festivals-reflection"><DetailCard title={t('ForYou')}><p>{c.comingSoon}</p></DetailCard></div>}
    <div className="festivals-detail-remind">
      <strong>{t('Remind')}</strong>
      <Toggle label={t('Remind')} checked={false} change={() => soon(t('Remind'))} />
    </div>
    <button type="button" className="festivals-add" onClick={() => soon(t('Add'))}>
      <GlyphIcon name="calday" size={17} />{t('Add')}
    </button>
  </div>;
}

export function Festivals({
  screen,
  locale,
  explicitLocale = false,
  live, sample, gallery = false, month, date,
}: {
  screen: 'month' | 'reminders';
  locale: Locale;
  explicitLocale?: boolean;
  live?: LiveProfile<FestivalsDTO>;
  sample?: FestivalSample;
  gallery?: boolean;
  month?: string;
  date?: string;
}) {
  const c = catalogue(locale);
  const t: Text = (key) => c[`festivals${key}`];
  function href(path: string) {
    const query = new URLSearchParams();
    if (locale !== 'en' || explicitLocale) query.set('lang', locale);
    if (path.startsWith(root)) {
      if (month) query.set('month', month);
      if (date) query.set('date', date);
    }
    const target = gallery && path.startsWith(root) ? '/dev/gallery' + path : path;
    return target + (query.size ? '?' + query : '');
  }
  const [sheet, setSheet] = useState<Open | null>(null);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [detailAction, setDetailAction] = useState('');
  const soon = (placeholder: string) => setSheet({ placeholder });
  const detail = sheet && 'detail' in sheet ? sheet.detail : undefined;
  const event = sheet && 'event' in sheet ? sheet.event : undefined;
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
          onClick={() => live && live.status !== 'signed-out' ? setProfilesOpen(true) : soon(c.dsSwitch)}
        >
          {sample ? <OrbGlint /> : <GlyphIcon name="family" size={17} />}
        </button>
      </header>
      <div className="festivals-content">
        {live && <PlanningFeedState locale={locale} live={live} />}
        {(!live || live.status === 'ready' || (live.status === 'empty' && live.active)) && (reminders ? (
          <Reminders t={t} soon={soon} sample={sample} city={live?.data?.city} pending={c.comingSoon} />
        ) : (
          <Month
            c={c}
            t={t}
            href={href}
            locale={locale}
            soon={soon}
            sample={sample}
            data={live?.data}
            open={({ title, live: entry }) => {
              if (entry) setSheet({ event: entry });
              else if (sample && (title === 'Vivah' || title === 'Mokshada')) setSheet({ detail: title });
              else soon(t(title));
            }}
          />
        ))}
        <footer className="festivals-footer">{sample ? t('Footer') : c.footer}</footer>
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
      <div className={detail || event ? 'festivals-detail-sheet' : 'festivals-placeholder'}>
        <Sheet
          open={!!sheet}
          onClose={close}
          closeLabel={c.closeSheet}
          title={
            detail
              ? t(detail === 'Vivah' ? 'FestivalDetails' : 'VratDetails')
              : event ? t(eventKind(event.id) === 'Vrat' ? 'VratDetails' : 'FestivalDetails')
                : sheet && 'placeholder' in sheet ? sheet.placeholder : ''
          }
        >
          {detail ? (
            <Details detail={detail} t={t} soon={setDetailAction} />
          ) : event && live?.data ? (
            <LiveDetails event={event} locale={locale} data={live.data} t={t} soon={setDetailAction} />
          ) : sheet ? (
            <p>{c.comingSoon}</p>
          ) : null}
        </Sheet>
      </div>
      <div className="festivals-placeholder">
        <Sheet
          open={!!detailAction}
          onClose={() => setDetailAction('')}
          closeLabel={c.closeSheet}
          title={detailAction}
        >
          {detailAction && <p>{c.comingSoon}</p>}
        </Sheet>
      </div>
      {live && <PlanningProfileSwitch locale={locale} live={live} open={profilesOpen} close={() => setProfilesOpen(false)} />}
    </main>
  );
}
