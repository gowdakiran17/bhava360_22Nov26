import { kbJson } from '@bhava360/core/kb-json';
import type { VedicFacts } from '@bhava360/engine-vedic';
import type { Locale } from '@bhava360/i18n';
import type { BrandRow } from './brands-data';
import { carNakshatraName, resolveCarNakshatra } from './brand-sounds';
import { namingSounds } from './naming-sounds';
import { carHouse, carSigns, type CarArea, type CarCare, type CarHit, type CarPlanet, type CarReading } from './car-reading';

type Graha = keyof VedicFacts['grahas'];
type Activation = NonNullable<CarReading['activation']>;
const planets: Record<Graha, CarPlanet> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter',
  venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const planetOrder = Object.keys(planets) as Graha[];
const difficultHouses = [3, 6, 8];
const supportiveHouses = [1, 2, 4, 5, 7, 9, 10, 11];
const comfortHouses = [1, 4, 5, 7, 9, 10, 11];

function reference() {
  const { resources, rules } = kbJson('admin/vedic');
  return {
    stars: resources['vedic/nakshatras/catalog.yaml'].nakshatras as {
      id: string; number: number; vimshottari_lord: Graha;
    }[],
    signs: resources['vedic/signs/catalog.yaml'].signs as { id: string; number: number; lord: Graha }[],
    malefics: resources['vedic/planets/benefic-profile.yaml'].always_malefic as Graha[],
    functional: resources['vedic/lordships/functional.yaml'].cells as Record<string, Record<Graha, { polarity: string | null }>>,
    aspects: resources['vedic/aspects/full-graha.yaml'].inclusive_distances as Record<Graha, number[]>,
    enemies: Object.fromEntries(planetOrder.map(g => [g, isNode(g) ? ['sun', 'moon']
      : rules['vedic.planets.' + g].rule.graha.natural_friendships.enemies])) as Record<Graha, Graha[]>,
    dignity: resources['vedic/dignity/sign-dignities.yaml'].grahas as Partial<Record<Graha, {
      exaltation: string; debilitation: string; moolatrikona_sign: string;
    }>>,
  };
}

function isNode(g: Graha) {
  return g === 'rahu' || g === 'ketu';
}

function separation(a: number, b: number) {
  const difference = Math.abs(a - b);
  return Math.min(difference, 360 - difference);
}

export function carActivationContext(facts: VedicFacts | null) {
  const { stars, signs, malefics, dignity, enemies, functional, aspects } = reference();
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
  const lordOf = (house: number) => signs[(lagna.sign + house - 2) % 12].lord;
  const signOf = (g: Graha) => signs[grahas[g].sign - 1];
  const dispositor = (g: Graha) => signOf(g).lord;
  const dignified = (g: Graha) => dispositor(g) === g || dignity[g]?.exaltation === signOf(g).id;
  const debilitated = (g: Graha): boolean => isNode(g)
    ? debilitated(dispositor(g)) : dignity[g]?.debilitation === signOf(g).id;
  const enemySign = (g: Graha): boolean => enemies[g].includes(dispositor(g)) ||
    (isNode(g) && enemySign(dispositor(g)));
  const moonPhase = (grahas.moon.longitude - grahas.sun.longitude + 360) % 360;
  const naturalBenefic = (g: Graha) => ['jupiter', 'venus', 'mercury'].includes(g) ||
    (g === 'moon' && moonPhase > 0 && moonPhase <= 180);
  const sameHouse = (g: Graha, house: number) => grahas[g].house === house;
  const afflictedMalefic = (g: Graha): CarCare['why'] | null => {
    const basis = isNode(g) ? dispositor(g) : g;
    if (isNode(g) && enemies[g].includes(basis)) return 'enemy_sign';
    if (dignified(basis) || dignity[basis]?.moolatrikona_sign === signOf(basis).id) return null;
    if (debilitated(g)) return 'debilitated';
    if (enemySign(g)) return 'enemy_sign';
    if (functional[signs[lagna.sign - 1].id][basis].polarity === 'Malefic') return 'functional_malefic';
    // VB-07 uses a reviewer-confirmed 10° conjunction orb as an editorial choice.
    if (malefics.some(other => other !== g && separation(grahas[other].longitude, grahas[g].longitude) <= 10)) return 'two_malefics';
    return null;
  };
  const houseCare = (house: number): CarCare[] => {
    const houseLord = lordOf(house);
    const occupying = malefics.filter(g => sameHouse(g, house));
    const reason = (g: Graha, why: CarCare['why']) => ({ planet: planets[g], house, why });
    if (!difficultHouses.includes(house)) return [];
    if (!dignified(houseLord)) {
      const weak = occupying.flatMap(g => {
        const why = afflictedMalefic(g);
        return why === 'enemy_sign' || why === 'debilitated' ? [reason(g, why)] : [];
      });
      if (weak.length) return weak;
      if (occupying.length >= 2) return occupying.map(g => reason(g, 'two_malefics'));
    }
    if (house !== 8) return [];
    const afflicted = malefics.flatMap(g => {
      const why = afflictedMalefic(g);
      if (!why) return [];
      if (sameHouse(g, house)) return [reason(g, why)];
      return aspects[g].includes((house - grahas[g].house! + 12) % 12 + 1) ? [reason(g, 'aspect')] : [];
    });
    return debilitated(houseLord) ? [...afflicted, reason(houseLord, 'lord_debilitated')] : afflicted;
  };
  const venus = grahas.venus;
  const fourthLord = lordOf(4);
  const fourth = grahas[fourthLord];
  const venusDebilitated = debilitated('venus');
  const venusCombust = separation(venus.longitude, grahas.sun.longitude) <= (venus.retrograde ? 8 : 10);
  const fourthWeak = !dignified(fourthLord) && (debilitated(fourthLord) || enemySign(fourthLord) ||
    [6, 8, 12].includes(fourth.house!));
  const troublesomeVenusHouse = [6, 8, 12].includes(venus.house!);
  // VB-06 keeps these placement notes separate from the car-buying gate.
  const contacts = malefics.flatMap(planet => {
    const graha = grahas[planet];
    const nearVenus = separation(graha.longitude, venus.longitude) <= 10;
    return [
      ...(nearVenus ? [{ planet: planets[planet], placement: graha.sign === venus.sign ? 'venus_sign' as const : 'near_venus' as const }] : []),
      ...(sameHouse(planet, 4) ? [{ planet: planets[planet], placement: 'fourth' as const }] : []),
    ];
  });
  const gate = (venusDebilitated || venusCombust) && troublesomeVenusHouse && fourthWeak ? 'gentle'
    : !venusDebilitated && !venusCombust &&
      comfortHouses.includes(venus.house!) && comfortHouses.includes(fourth.house!) ? 'comfortable' : 'steady';
  const gateDetail = {
    venus: { house: venus.house!, sign: carSigns[venus.sign - 1] },
    fourthLord: { planet: planets[fourthLord], house: fourth.house! },
    contacts,
  };
  const twelfthSupportive = planetOrder.some(g => sameHouse(g, 12) && naturalBenefic(g)) &&
    !malefics.some(g => sameHouse(g, 12) && afflictedMalefic(g));
  const gateFacts = { venusDebilitated, venusCombust, troublesomeVenusHouse, fourthWeak };
  return { stars, natal: {
    lagna, grahas, chart, cusps, signs, gate, gateDetail, gateFacts, houseCare, dispositor,
    twelfthSupportive, naturalBenefic, lordOf, dignified, debilitated, enemySign,
  } } as const;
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
  const tableSound = namingSounds()[star.id]?.[origin.pada - 1];
  const alias = tableSound && sound.toLowerCase() !== tableSound.toLowerCase() ? tableSound : null;
  const reading: CarReading = {
    name, sound, alias, flavour: `vb.nk.${String(star.number).padStart(2, '0')}`, star: carNakshatraName(star.id, locale), pada: origin.pada, sign,
    lord: planets[star.vimshottari_lord], activation: null,
  };
  const natal = context.natal;
  if (!natal) return { reading, evidence: null };
  const { grahas, chart, cusps, signs, gate, gateDetail } = natal;
  const inStar = planetOrder.filter(g => grahas[g].nakshatra.number === star.number)
    .sort((a, b) => Number(grahas[b].pada === origin.pada) - Number(grahas[a].pada === origin.pada));
  const lagnaHit = cusps[0].star === star.number;
  const cusp = lagnaHit ? cusps[0] : cusps.find(c => c.star === star.number && c.pada === origin.pada)
    ?? cusps.find(c => c.star === star.number);
  const hit: CarHit = lagnaHit ? 'lagna' : cusp ? cusp.pada === origin.pada ? 'same_pada_cusp' : 'cusp'
    : inStar.length ? 'planet' : 'sign';
  const signHouse = carHouse(sign, chart.lagna);
  const house = cusp?.house ?? (inStar.length ? grahas[inStar[0]].house! : signHouse);
  const starPlanets = inStar.map(g => ({
    planet: planets[g], house: grahas[g].house!, pada: grahas[g].pada, samePada: grahas[g].pada === origin.pada,
  }));
  const care = hit === 'sign' ? [] : natal.houseCare(house);
  const supports = house === 12 ? natal.twelfthSupportive
    : supportiveHouses.includes(house) && (Boolean(cusp) || (hit === 'planet' && inStar.every(natal.naturalBenefic)));
  const band = care.length ? 'take_care' : supports && gate !== 'gentle' ? 'supportive' : 'steady';
  const bandReason = care.length ? 'VB-07 primary house care' : supports
    ? gate === 'gentle' ? 'VB-06 caps Supportive at Steady' : 'VB-08 supportive activation'
    : 'VB-08 steady activation';
  const rules = (g: Graha) => signs.filter(s => s.lord === g)
    .map(s => carHouse(carSigns[s.number - 1], chart.lagna)).sort((a, b) => a - b);
  const ruler = star.vimshottari_lord;
  const placement = grahas[ruler];
  const via = isNode(ruler) ? natal.dispositor(ruler) : null;
  const lord = {
    planet: planets[ruler], house: placement.house!, sign: carSigns[placement.sign - 1],
    rules: rules(ruler), via: via ? { planet: planets[via], rules: rules(via) } : null,
  };
  const areas: CarArea[] = [{ house, role: 'main' }, { house: lord.house, role: 'lord' }];
  for (const planet of starPlanets) {
    if (areas.length < 4 && !areas.some(entry => entry.house === planet.house)) areas.push({ house: planet.house, role: 'planet' });
  }
  // The ruler of the activated house is distinct from the star ruler.
  // Secondary links explain the reading without changing its primary band.
  const guide = natal.lordOf(house);
  const houseRuler = {
    planet: planets[guide], house: grahas[guide].house!, sign: carSigns[grahas[guide].sign - 1],
    condition: natal.dignified(guide) ? 'strong'
      : natal.debilitated(guide) || natal.enemySign(guide) ? 'strained' : 'mixed',
  } satisfies NonNullable<Activation['houseRuler']>;
  const connections = inStar.map(g => {
    const owner = isNode(g) ? natal.dispositor(g) : g;
    return { planet: planets[g], rules: rules(owner), ...(owner !== g && { via: planets[owner] }) };
  });
  const related = [...new Set([
    houseRuler.house, lord.house, ...starPlanets.map(p => p.house),
    ...connections.flatMap(p => p.rules),
  ])].filter(n => n !== house);
  const activation: Activation = {
    band, hit, house, chart, planets: starPlanets, lord, areas, houseRuler, connections, related,
    cusp: cusp ? { house: cusp.house, pada: cusp.pada, samePada: cusp.pada === origin.pada } : null,
    lordHouses: lord.rules, venusHouse: grahas.venus.house!, gate, gateDetail, care, careHouses: care.length ? [house] : [],
  };
  return { reading: { ...reading, activation }, evidence: { cusp, signHouse, bandReason } };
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
  const { lagna, cusps, gateFacts, grahas, dispositor } = context.natal;
  const { lord, gateDetail } = activation;
  const lordGraha = context.stars.find(star => `vb.nk.${String(star.number).padStart(2, '0')}` === reading.flavour)!.vimshottari_lord;
  const viaPlacement = lord.via ? grahas[dispositor(lordGraha)] : null;
  const { cusp, signHouse } = evidence;
  return [...chain,
    `Lagna: ${(lagna.longitude % 30).toFixed(2)}° ${activation.chart.lagna}, ${lagna.nakshatra.name} pada ${lagna.pada}. Lahiri.`,
    cusp
      ? `Equal cusp from the rising degree: house ${cusp.house}, ${(cusp.longitude % 30).toFixed(2)}°, ${reading.star} pada ${cusp.pada} (${cusp.pada === reading.pada ? 'same pada' : 'same star'}).`
      : `No equal cusp in this star. Primary activation by ${activation.hit} in house ${activation.house}.`,
    `Whole-sign fallback: house ${signHouse}. Planets in star: ${activation.planets.map(p => p.planet + ' in house ' + p.house).join(', ') || 'none'}.`,
    ...cusps.map(c => `Cusp ${c.house}: ${(c.longitude % 30).toFixed(2)}° ${carSigns[Math.floor(c.longitude / 30)]}, ${carNakshatraName(context.stars[c.star - 1].id, 'en')} pada ${c.pada}.`),
    `Star lord: ${lord.planet} in house ${lord.house} (${lord.sign}); rules ${lord.rules.join(', ') || 'none'}.`,
    ...(lord.via && viaPlacement ? [`Dispositor: ${lord.via.planet}; rules ${lord.via.rules.join(', ')}. Sits in house ${viaPlacement.house} (${carSigns[viaPlacement.sign - 1]}).`] : []),
    `VB-06: Venus house ${gateDetail.venus.house}, ${gateDetail.venus.sign}, debilitated ${gateFacts.venusDebilitated}, combust ${gateFacts.venusCombust}; fourth lord ${gateDetail.fourthLord.planet} in house ${gateDetail.fourthLord.house}, weak ${gateFacts.fourthWeak}. Vehicle comfort: ${activation.gate}.`,
    `VB-07: ${activation.care.map(({ planet, house, why }) => `${planet}, house ${house}, ${why}`).join('; ') || 'no primary-house care reasons'}.`,
    `Fit: ${{ supportive: 'Supportive', steady: 'Steady', take_care: 'Take care' }[activation.band]}. ${evidence.bandReason}.`,
  ];
}
