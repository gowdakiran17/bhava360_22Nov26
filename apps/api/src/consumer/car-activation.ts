import { kbJson } from '@bhava360/core/kb-json';
import type { VedicFacts } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import type { BrandRow } from './brands-data';
import { carNakshatraName, resolveCarNakshatra } from './brand-sounds';
import { carHouse, carSigns, type CarHit, type CarPlanet, type CarReading } from './car-reading';

type Graha = keyof VedicFacts['grahas'];
type Activation = NonNullable<CarReading['activation']>;
const planets: Record<Graha, CarPlanet> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter',
  venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const planetOrder = Object.keys(planets) as Graha[];
const difficultHouses = [3, 6, 8];
const comfortHouses = [1, 4, 5, 7, 9, 10, 11];

function reference() {
  const { resources } = kbJson('admin/vedic');
  return {
    stars: resources['vedic/nakshatras/catalog.yaml'].nakshatras as {
      id: string; number: number; vimshottari_lord: Graha;
    }[],
    signs: resources['vedic/signs/catalog.yaml'].signs as { id: string; number: number; lord: Graha }[],
    malefics: resources['vedic/planets/benefic-profile.yaml'].always_malefic as Graha[],
    dignity: resources['vedic/dignity/sign-dignities.yaml'].grahas as Partial<Record<Graha, {
      exaltation: string; debilitation: string;
    }>>,
  };
}

export function carActivationContext(facts: VedicFacts | null) {
  const { stars, signs, malefics, dignity } = reference();
  if (!facts?.lagna) return { stars, natal: null };
  const { lagna, grahas } = facts;
  const rising = carSigns[lagna.sign - 1];
  const chart = {
    lagna: rising,
    placements: planetOrder.map(g => ({ planet: planets[g], sign: carSigns[grahas[g].sign - 1] })),
  };
  const cusps = carSigns.map((_, index) => {
    const longitude = (lagna.longitude + 30 * index) % 360;
    const quarter = Math.floor(longitude * 3 / 10);
    return { longitude, house: index + 1, star: stars[Math.floor(quarter / 4)].number, pada: quarter % 4 + 1 };
  });
  // Use D1 dignity for an individually strong malefic. A close conjunction
  // of natural malefics also counts, including nodes with unassigned dignity.
  const strongMalefics = malefics.filter(g => {
    const placement = grahas[g];
    const sign = signs[placement.sign - 1];
    return sign.lord === g || dignity[g]?.exaltation === sign.id ||
      malefics.some(other => other !== g && grahas[other].house === placement.house &&
        Math.abs(grahas[other].longitude - placement.longitude) <= 5);
  });
  const venus = grahas.venus;
  const fourthSign = signs[(lagna.sign + 2) % 12];
  const fourthLord = grahas[fourthSign.lord];
  const gentle = dignity.venus?.debilitation === signs[venus.sign - 1].id ||
    difficultHouses.includes(venus.house!) || venus.house === 12 ||
    strongMalefics.some(g => grahas[g].house === 4 || grahas[g].house === venus.house);
  const gate = gentle ? 'gentle'
    : comfortHouses.includes(venus.house!) && comfortHouses.includes(fourthLord.house!) ? 'comfortable' : 'steady';
  return { stars, natal: { lagna, grahas, chart, cusps, signs, strongMalefics, gate, fourthLord: fourthSign.lord } } as const;
}

type Context = ReturnType<typeof carActivationContext>;

export function activateCar(row: BrandRow, context: Context, locale: Locale) {
  const [name, sound] = row;
  const origin = resolveCarNakshatra(row);
  const star = context.stars.find(entry => entry.id === origin?.star);
  if (!star || !origin) throw new Error('Unmapped car manufacturer: ' + name);
  // Each sign spans nine padas. The brand's pada fixes its sign even if
  // another pada of the same star contains the best matching cusp.
  const sign = carSigns[Math.floor(((star.number - 1) * 4 + origin.pada - 1) / 9)];
  const reading: CarReading = {
    name, sound, star: carNakshatraName(star.id, locale), pada: origin.pada, sign,
    lord: planets[star.vimshottari_lord], activation: null,
  };
  const natal = context.natal;
  if (!natal) return { reading, evidence: null };
  const { grahas, chart, cusps, signs, strongMalefics, gate } = natal;
  const inStar = planetOrder.filter(g => grahas[g].nakshatra.number === star.number)
    .sort((a, b) => Number(grahas[b].pada === origin.pada) - Number(grahas[a].pada === origin.pada));
  const lagnaHit = cusps[0].star === star.number;
  const cusp = lagnaHit ? cusps[0] : cusps.find(c => c.star === star.number && c.pada === origin.pada)
    ?? cusps.find(c => c.star === star.number);
  const hit: CarHit = lagnaHit ? 'lagna' : cusp ? cusp.pada === origin.pada ? 'same_pada_cusp' : 'cusp'
    : inStar.length ? 'planet' : 'sign';
  const signHouse = carHouse(sign, chart.lagna);
  const house = cusp?.house ?? (inStar.length ? grahas[inStar[0]].house! : signHouse);
  const starPlanets = inStar.map(g => ({ planet: planets[g], house: grahas[g].house! }));
  const activeHouses = new Set([house, ...starPlanets.map(p => p.house)]);
  const careHouses = [...activeHouses].filter(h =>
    difficultHouses.includes(h) && strongMalefics.some(g => grahas[g].house === h));
  const band = careHouses.length ? 'take_care'
    : cusp && !difficultHouses.includes(house) ? 'supportive' : 'steady';
  const activation: Activation = {
    band, hit, house, chart, planets: starPlanets,
    lordHouses: signs.filter(s => s.lord === star.vimshottari_lord)
      .map(s => carHouse(carSigns[s.number - 1], chart.lagna)).sort((a, b) => a - b),
    venusHouse: grahas.venus.house!, gate, careHouses,
  };
  return { reading: { ...reading, activation }, evidence: { cusp, signHouse } };
}

export function carRuleChain(row: BrandRow, facts: VedicFacts | null) {
  const context = carActivationContext(facts);
  const { reading, evidence } = activateCar(row, context, 'en');
  const { activation } = reading;
  const chain = [
    'Modern application (KRS brand-name method). Tara from the Moon, houses from the Moon and pada navamsa are not used.',
    `First sound ${reading.sound} → ${reading.star}, pada ${reading.pada}, ${reading.sign}. Star lord: ${reading.lord}.`,
  ];
  if (!activation || !context.natal || !evidence) return [...chain, 'Star-only path. Add a birth time to establish the rising degree.'];
  const { lagna, fourthLord, grahas, strongMalefics } = context.natal;
  const { cusp, signHouse } = evidence;
  return [...chain,
    `Lagna: ${(lagna.longitude % 30).toFixed(2)}° ${activation.chart.lagna}, ${lagna.nakshatra.name} pada ${lagna.pada}. Lahiri.`,
    cusp
      ? `Equal cusp from the rising degree: house ${cusp.house}, ${(cusp.longitude % 30).toFixed(2)}°, ${reading.star} pada ${cusp.pada} (${cusp.pada === reading.pada ? 'same pada' : 'same star'}).`
      : `No equal cusp in this star. Primary activation by ${activation.hit} in house ${activation.house}.`,
    `Whole-sign fallback: house ${signHouse}. Planets in star: ${activation.planets.map(p => p.planet + ' in house ' + p.house).join(', ') || 'none'}.`,
    `Star lord ruled houses: ${activation.lordHouses.join(', ') || 'none'}.`,
    `Venus in house ${activation.venusHouse}; fourth lord ${planets[fourthLord]} in house ${grahas[fourthLord].house}. Vehicle comfort: ${activation.gate}.`,
    `Strong malefics by D1 ownership, exaltation or conjunction within 5°: ${strongMalefics.map(g => planets[g] + ' in house ' + grahas[g].house).join(', ') || 'none'}. Care houses: ${activation.careHouses.join(', ') || 'none'}.`,
    `Fit: ${{ supportive: 'Supportive', steady: 'Steady', take_care: 'Take care' }[activation.band]}.`,
  ];
}
