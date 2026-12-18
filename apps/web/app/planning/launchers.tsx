import { catalogue, type Locale } from '@bhava360/i18n';
import { Card } from '@bhava360/ui';
import type { Pick, PlannerData } from './data';

export function PlanningLaunchers({ locale, upcoming, datePart, retry, onDay }: {
  locale: Locale;
  upcoming?: Pick;
  datePart?: PlannerData['datePart'];
  retry?: () => void;
  onDay: (day: number) => void;
}) {
  const c = catalogue(locale);
  const tiles = [
    ['dates', c.datesTitle, c.planningActivityCount],
    ['decisions', c.planningDecisions, c.planningDecisionsDetail],
    ['panchang', c.panTitle, c.planningPanchangDetail],
    ['festivals', c.festivalsTab, c.planningFestivalDetail],
    ['new-clothes', c.clothesTitle, c.planningClothesDetail],
    ['dates/child', c.planningChild, c.planningChildDetail],
  ];
  const rows = [
    ['', c.planningMonthView, c.planningMonthDetail, 'view=month#plan-dates'],
    ['festivals/reminders', c.planReminderTitle, c.panReminderDevice],
    ['festivals', c.festivalsEclipses, c.planningEclipseDetail, '#festival-eclipses'],
    ['decisions/city', c.planningCityCheck, c.planningCityDetail],
    ['dates/range', c.planningPartnerDates, c.planningPartnerDetail, 'activity=marriage'],
  ];

  function link([path, heading, detail, query]: string[]) {
    const suffix = query?.startsWith('#') ? query : query ? '&' + query : '';
    return <a key={heading} href={'/planning' + (path ? '/' + path : '') + '?lang=' + locale + suffix}>
      <strong>{heading}</strong><span>{detail}</span>
    </a>;
  }

  return <section className="plan-launchers" aria-label={c.navPlanning}>
    <p>{c.planningIntro}</p>
    <div className="plan-launcher-grid">{tiles.map(tile => <Card key={tile[0]}>{link(tile)}</Card>)}</div>
    <Card><div className="plan-launcher-rows">{rows.map(link)}</div></Card>
    {(upcoming || retry) && <Card title={c.homeUpcoming}>
      {upcoming && datePart ? <button type="button" className="plan-link" onClick={() => onDay(upcoming.day)}>
        {datePart(upcoming.day, { weekday: 'short', month: 'short', day: 'numeric' })}
        {' · '}{upcoming.title}{upcoming.windows[0] && ' · ' + upcoming.windows[0]}
      </button> : <>
        <p>{c.homeV15Unavailable}</p>
        <button type="button" className="plan-link" onClick={retry}>{c.homeLiveRetry}</button>
      </>}
    </Card>}
  </section>;
}
