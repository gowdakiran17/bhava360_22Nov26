'use client';

import { localizedDateTime, timeRangeFormatter } from '../../../lib/time-range';
import { downloadCalendar } from '../../ask/calendar';
import { usePlanningPreference, usePlanningReminder } from '../reminders';
import { EclipseDetails } from '../eclipse-details';
import { useState, type ReactNode } from 'react';
import { catalogue, festivalNameKeys, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { PlanningSegment } from '../panchang/planning-segment';
import type { FestivalsDTO } from '../../../../api/src/consumer/festivals';
import { civilDate, PlanningFeedState, PlanningProfileSwitch, type LiveProfile } from '../live-profile';
import { reminderTypes } from './catalogue';

export type FestivalSample = typeof import('./sample');

type LiveEvent = NonNullable<FestivalsDTO['feed']>['festivals'][number];
type Entry = {
  key: string;
  title: FestivalKey;
  kind?: 'Festival' | 'Vrat' | 'Holiday';
  day?: number;
  note: string;
  live?: LiveEvent;
};
export function festivalList(events: LiveEvent[]) {
  return events.filter(event => {
    const specific = event.id === 'ekadashi' ? ['utpanna', 'mokshada']
      : event.id === 'sankranti' ? ['dhanu'] : [];
    return !events.some(other => other.date === event.date && specific.includes(other.id));
  });
}
function eventKind(id: LiveEvent['id']) {
  if (id === 'christmas') return 'Holiday';
  return ['ugadi', 'deepavali', 'sankranti', 'vivah', 'subramanya', 'dhanu', 'hanuman', 'datta'].includes(id)
    ? 'Festival' : 'Vrat';
}
function festivalTime(event: LiveEvent, locale: Locale, timeZone: string) {
  const format = localizedDateTime(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  const start = format(new Date(event.startUtc));
  const c = catalogue(locale);
  if (event.id === 'sankashti')
    return c.homeSankashtiMoonrise.replace('{date}', civilDate(locale, event.date, { weekday: 'short', day: 'numeric', month: 'short' }))
      .replace('{time}', start);
  if ((event.id === 'datta' || event.id === 'purnima-fast') && event.endUtc)
    return c.homeFullMoonEnds.replace('{date}', localizedDateTime(locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' })(new Date(event.endUtc)))
      .replace('{time}', format(new Date(event.endUtc)));
  return event.endUtc ? timeRangeFormatter(locale, timeZone)({ startUtc: event.startUtc, endUtc: event.endUtc }, true) : start;
}
import './festivals.css';

const root = '/planning/festivals';
type Copy = ReturnType<typeof catalogue>;
type FestivalKey =
  Extract<keyof Copy, `festivals${string}`> extends `festivals${infer Key}` ? Key : never;
type Text = (key: FestivalKey) => string;

function festivalCity(city: string | undefined, bengaluru: string) {
  return city === 'Bengaluru' ? bengaluru : city;
}
type Detail = 'Vivah' | 'Mokshada';
type Open = { tithi: true } | { eclipses: true } | { detail: Detail } | { placeholder: string } | { event: LiveEvent };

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
  c, t, href, locale, soon, open, sample, data, eclipses, tithi,
}: {
  c: Copy;
  t: Text;
  href: (path: string) => string;
  locale: Locale;
  soon: (title: string) => void;
  open: (entry: Entry) => void;
  eclipses: () => void;
  tithi: () => void;
  sample?: FestivalSample;
  data?: FestivalsDTO | null;
}) {
  const month = data?.month ?? '';
  const monthTitle = sample ? t('Month') : month
    ? civilDate(locale, month + '-01', { month: 'long', year: 'numeric' }) : c.panNoData;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' });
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
    ...festivalList(data?.feed?.festivals ?? []).map(event => ({
      key: event.id + event.startUtc, day: Number(event.date.slice(-2)), kind: eventKind(event.id),
      title: festivalNameKeys[event.id],
      note: event.id === 'christmas' ? t('PublicHoliday') : festivalTime(event, locale, data!.timeZone), live: event,
    } as const)),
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
        <p className="festivals-context">{sample ? t('Context') : festivalCity(data?.city, c.meBengaluru) ?? c.panNoData}</p>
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
        {!entries.length && <p>{c.festivalFestivalEmpty}</p>}
        <ul className="festivals-panel festivals-list">
          {entries.map((event) => {
            const { day, title, note } = event;
            return (
              <li key={event.key} id={event.live ? 'festival-' + event.live.id + '-' + event.live.date : undefined}>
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
        <h2 id="festival-eclipses">{t('Eclipses')}</h2>
        <button className="festivals-panel festivals-tile" type="button" onClick={eclipses}>
          <span className="festivals-icon">
            <GlyphIcon name="moon" size={16} />
          </span>
          <div>
            <strong>{sample ? t('NoEclipse') : c.panEclipseIntro}</strong>
            {sample && <p>{t('NextEclipse')}</p>}
          </div>
        </button>
      </section>
      <section className="festivals-section">
        <h2>{t('TithiDates')}</h2>
        <button
          type="button"
          className="festivals-panel festivals-tile festivals-tithi"
          onClick={tithi}
        >
          <span className="festivals-icon">
            <GlyphIcon name="calday" size={16} />
          </span>
          <span>
            <strong>{t('TithiDates')}</strong>
            <span className="festivals-description">{sample ? t('TithiNote') : c.festivalTithiDatesIntro}</span>
          </span>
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
          <span className="festivals-description">{sample ? t('ReminderSummary') : c.panReminderDevice}</span>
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

function SavedReminder({ profile, id, label }: { profile?: string | null; id: string; label: string }) {
  const [checked, toggle] = usePlanningReminder(profile, id);
  return <Toggle label={label} checked={checked} change={toggle} />;
}

function Reminders({ t, soon, sample, data, locale, city, pending, profile, calendarProfile, setCalendarProfile, switchProfile, copy }: {
  data?: FestivalsDTO | null; locale: Locale;
  t: Text; soon: (title: string) => void; sample?: FestivalSample; city?: string; pending: string;
  copy: Copy; profile?: string | null; calendarProfile?: string; setCalendarProfile?: (profile: string) => void; switchProfile: () => void;
}) {
  const [checked, setChecked] = useState(() =>
    reminderTypes.map(([, , , enabled]) => Boolean(sample && enabled)),
  );
  const [sampleTiming, setSampleTiming] = useState<FestivalKey>('DayBefore');
  const [savedTiming, saveTiming] = usePlanningPreference(profile, 'reminder-timing', 'SameDay');
  const upcoming = data?.profileId === profile && data?.feed
    ? festivalList(data.feed.festivals).filter(event => event.date >= data.localDate) : [];
  const timing = sample ? sampleTiming : savedTiming;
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
              <span className="festivals-description">{t(description)}</span>
            </span>
            {sample ? <Toggle
              label={t(name)}
              checked={checked[index]}
              change={() => setChecked(previous => previous.map((value, i) => i === index ? !value : value))}
            /> : <SavedReminder profile={profile} id={name} label={t(name)} />}
          </li>
        ))}
      </ul>
      <section className="festivals-section">
        {upcoming.length > 0 && <>
          <h2>{copy.homeUpcoming}</h2>
          <ul className="festivals-panel festivals-list festivals-reminder-list">
            {upcoming.map(event => {
              const title = t(festivalNameKeys[event.id]);
              const date = civilDate(locale, event.date, { weekday: 'short', day: 'numeric', month: 'long' });
              const id = event.id + ':' + event.date;
              return <li key={id} className="festivals-row">
                <GlyphIcon name="calday" size={17} />
                <span><strong>{title}</strong><span className="festivals-description">{date}</span></span>
                <SavedReminder profile={profile} id={id} label={title + ' · ' + date} />
              </li>;
            })}
          </ul>
        </>}
        <h2 id="festivals-timing">{t('Timing')}</h2>
        <div className="festivals-options" role="group" aria-labelledby="festivals-timing">
          {(['DayBefore', 'SameDay', 'Both'] as const).map((option) => (
            <button
              type="button"
              key={option}
              aria-pressed={timing === option}
              onClick={() => sample ? setSampleTiming(option) : saveTiming(option)}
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
          <button type="button" aria-pressed={sample ? true : calendarProfile === 'amanta'} onClick={() => sample ? soon(t('Amanta')) : setCalendarProfile?.('amanta')}>
            {t('Amanta')}
          </button>
          <button type="button" aria-pressed={calendarProfile === 'purnimanta'} onClick={() => sample ? soon(t('Purnimanta')) : setCalendarProfile?.('purnimanta')}>
            {t('Purnimanta')}
          </button>
        </div>
        <p className="festivals-style-note">{sample ? t('StyleNote') : copy.festivalCalendarStyle}</p>
      </section>
      <section className="festivals-section">
        <h2>{t('City')}</h2>
        <button
          type="button"
          className="festivals-panel festivals-tile"
          onClick={switchProfile}
        >
          <span className="festivals-icon">
            <GlyphIcon name="pin" size={16} />
          </span>
          <strong>{sample ? t('Bengaluru') : festivalCity(city, copy.meBengaluru) ?? pending}</strong>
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

function LiveDetails({ event, locale, data, t }: {
  event: LiveEvent; locale: Locale; data: FestivalsDTO; t: Text;
}) {
  const c = catalogue(locale);
  const vrat = eventKind(event.id) === 'Vrat';
  const day = civilDate(locale, event.date, { weekday: 'short', month: 'short', day: 'numeric' });
  const time = localizedDateTime(locale, {
    timeZone: data.timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const rows = [
    ...(event.id === 'christmas' ? [] : [[c.festivalsLiveStarts, time(new Date(event.startUtc))]]),
    ...(event.endUtc ? [[c.festivalsLiveEnds, time(new Date(event.endUtc))]] : []),
    [t('Observed'), day],
    [t('Region'), festivalCity(data.city, c.meBengaluru)],
    ...(event.parana ? [[t('Parana'), timeRangeFormatter(locale, data.timeZone)(event.parana, true)]] : []),
  ];
  return <div className="festivals-details">
    <div className="festivals-sheet-intro">
      <div>{t(eventKind(event.id))} · {civilDate(locale, event.date, { month: 'long', year: 'numeric' })}</div>
      <h3>{t(festivalNameKeys[event.id])}</h3><p>{day}</p>
    </div>
    <DetailCard title={t('When')}>
      <dl className="festivals-times">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </DetailCard>
    <DetailCard title={t(vrat ? 'Notes' : 'Families')} badge={t('Optional')}>
      <p>{c.festivalFestivalPractice}</p>
    </DetailCard>
    <div className="festivals-detail-remind">
      <strong>{t('Remind')}</strong>
      <SavedReminder profile={data.profileId} id={event.id + ':' + event.date} label={t('Remind')} />
    </div>
    <button type="button" className="festivals-add" onClick={() => downloadCalendar(event.endUtc
      ? { startUtc: event.startUtc, endUtc: event.endUtc } : { date: event.date },
    t(festivalNameKeys[event.id]), event.id + ':' + event.date)}>
      <GlyphIcon name="calday" size={17} />{t('Add')}
    </button>
  </div>;
}

function TithiDates({ data, locale, t }: { data: FestivalsDTO; locale: Locale; t: Text }) {
  const events = festivalList(data.feed?.festivals ?? []).filter(event => ['ekadashi', 'utpanna', 'mokshada', 'pradosh', 'purnima', 'amavasya'].includes(event.id));
  if (!events?.length) return <p>{catalogue(locale).festivalTithiEmpty}</p>;
  return <ul>{events.map(event => <li key={event.id + event.startUtc}>
    <strong>{t(festivalNameKeys[event.id])}</strong>{' '}
    {civilDate(locale, event.date, { weekday: 'short', day: 'numeric', month: 'short' })}
  </li>)}</ul>;
}

export function Festivals({
  screen,
  locale,
  explicitLocale = false,
  live, sample, gallery = false, month, date, calendarProfile, setCalendarProfile,
}: {
  screen: 'month' | 'reminders';
  locale: Locale;
  explicitLocale?: boolean;
  live?: LiveProfile<FestivalsDTO>;
  sample?: FestivalSample;
  gallery?: boolean;
  month?: string;
  date?: string;
  calendarProfile?: string;
  setCalendarProfile?: (value: string) => void;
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
        {(reminders || !sample) && (
          <a href={href(reminders ? root : '/planning')} aria-label={c.dsBack}>
            <GlyphIcon name="back" size={23} />
          </a>
        )}
        <h1>{reminders ? c.meFestival : sample ? c.navPlanning : c.festivalsTab}</h1>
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
          <Reminders locale={locale} data={live?.data} copy={c} t={t} soon={soon} sample={sample} city={live?.data?.city} pending={c.panReminderDevice} profile={live?.active} calendarProfile={calendarProfile}
            setCalendarProfile={setCalendarProfile} switchProfile={() => setProfilesOpen(true)} />
        ) : (
          <Month
            c={c}
            t={t}
            href={href}
            locale={locale}
            soon={soon}
            sample={sample}
            data={live?.data}
            eclipses={() => setSheet({ eclipses: true })}
            tithi={() => setSheet({ tithi: true })}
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
                : sheet && 'tithi' in sheet ? t('TithiDates')
                : sheet && 'eclipses' in sheet ? t('Eclipses') : sheet && 'placeholder' in sheet ? sheet.placeholder : ''
          }
        >
          {detail ? (
            <Details detail={detail} t={t} soon={setDetailAction} />
          ) : event && live?.data ? (
            <LiveDetails event={event} locale={locale} data={live.data} t={t} />
          ) : sheet ? (
            'tithi' in sheet && live?.data ? <TithiDates data={live.data} locale={locale} t={t} />
              : 'eclipses' in sheet && live?.active
              ? <EclipseDetails key={live.active} locale={locale} profileId={live.active} />
              : <p>{c.panNoSchedule}</p>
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
          {detailAction && <p>{c.panNoData}</p>}
        </Sheet>
      </div>
      {live && <PlanningProfileSwitch locale={locale} live={live} open={profilesOpen} close={() => setProfilesOpen(false)} />}
    </main>
  );
}
