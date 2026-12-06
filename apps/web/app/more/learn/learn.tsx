import { catalogue, type Locale } from '@bhava360/i18n';
import { glossaryMeaning, glossaryTerm } from '@bhava360/interpretation';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import '../more.css';
import './learn.css';
import { extraTerms } from './terms';

const planetKeys = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const;
const groups = {
  moreLanePlanets: planetKeys.map(key => key.toLowerCase()),
  moreLaneSigns: ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'],
  moreLaneHouses: Array.from({ length: 12 }, (_, index) => 'house-' + (index + 1)),
  moreLaneNakshatras: [
    'nakshatra', 'ashwini', 'bharani', 'krittika', 'rohini', 'mrigashira', 'ardra', 'punarvasu',
    'pushya', 'ashlesha', 'magha', 'purva-phalguni', 'uttara-phalguni', 'hasta', 'chitra',
    'swati', 'vishakha', 'anuradha', 'jyeshtha', 'mula', 'purva-ashadha', 'uttara-ashadha',
    'shravana', 'dhanishta', 'shatabhisha', 'purva-bhadrapada', 'uttara-bhadrapada', 'revati',
  ],
} as const;

export function Learn({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const href = (path: string) => path + '?lang=' + locale;
  const basics = [
    [glossaryTerm('lagna', locale), c.moreLearnLagna],
    [glossaryTerm('dasha', locale), c.moreLearnDasha],
    [c.chartD9, c.moreLearnNavamsa],
  ];
  return (
    <main className="phone-shell more-page learn-shell" lang={locale}>
      <header className="learn-header">
        <a href={'/more?lang=' + locale} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
        <h1>{c.moreLearn}</h1>
      </header>
      <div className="more-content">
        <section aria-labelledby="learn-chart-basics">
          <h2 className="more-section-heading" id="learn-chart-basics">{c.moreLearnChartBasics}</h2>
          <dl className="more-support-card learn-entries">
            {basics.map(([term, meaning]) => <div key={term} className="more-support-row">
              <dt>{term}</dt><dd className="more-description">{meaning}</dd>
            </div>)}
          </dl>
        </section>
        <section aria-labelledby="learn-extra">
          <h2 className="more-section-heading" id="learn-extra">{c.learnChartTravel}</h2>
          <dl className="more-support-card learn-entries">
            {extraTerms.filter(key => key !== 'Lagna' && key !== 'D9' && key !== 'Dasha').map(key => (
              <div className="more-support-row" key={key}>
                <dt>{c[`learn${key}`]}</dt>
                <dd className="more-description">{c[`learn${key}Meaning`]}</dd>
              </div>
            ))}
          </dl>
        </section>
        {(Object.keys(groups) as (keyof typeof groups)[]).map(group => (
          <section key={group} aria-labelledby={group}>
            <h2 className="more-section-heading" id={group}>{c[group]}</h2>
            <dl className="more-support-card learn-entries">
              {groups[group].map(key => {
                const term = glossaryTerm(key, locale);
                const planet = planetKeys.find(planet => planet.toLowerCase() === key);
                const meaning = planet ? c[`chartPlanetTheme${planet}`] : glossaryMeaning(key, locale);
                return term && meaning && (
                  <div className="more-support-row" key={key}>
                    <dt>{term}</dt>
                    <dd className="more-description">{meaning}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>
      <BottomNav floating active="more" label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    </main>
  );
}
