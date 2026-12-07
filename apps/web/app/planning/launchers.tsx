import { catalogue, type Locale } from '@bhava360/i18n';
import { Card } from '@bhava360/ui';

export function PlanningLaunchers({ locale }: { locale: Locale }) {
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
    ['festivals', c.festivalsEclipses, c.planningEclipseDetail, '#festival-eclipses'],
    ['decisions/city', c.planningCityCheck, c.planningCityDetail],
    ['dates', c.planningPartnerDates, c.planningPartnerDetail, 'activity=marriage'],
  ];

  function link([path, heading, detail, query]: string[]) {
    const suffix = query?.startsWith('#') ? query : query ? '&' + query : '';
    return <a key={heading} href={'/planning' + (path ? '/' + path : '') + '?lang=' + locale + suffix}>
      <strong>{heading}</strong><span>{detail}</span>
    </a>;
  }

  return <section className="plan-launchers" aria-label={c.navPlanning}>
    <h2>{c.navPlanning}</h2>
    <p>{c.planningIntro}</p>
    <div className="plan-launcher-grid">{tiles.map(tile => <Card key={tile[0]}>{link(tile)}</Card>)}</div>
    <Card><div className="plan-launcher-rows">{rows.map(link)}</div></Card>
  </section>;
}
