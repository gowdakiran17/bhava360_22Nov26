# Vedic core positions

The calculation entry point is the typed EngineModule returned by `createVedicEngine(port)`. Create the port once with `await createSwissEphemeris()` from the Node-only adapter. Constructing the module reads the committed admin Vedic JSON export. Each subsequent `computeFacts(input)` uses only its arguments, the injected ephemeris and the catalogue. Supply the resolved birthInstantUtc, latitude (north positive), longitude (east positive), IANA timeZone and timePrecision. The time-dependent inputs are explicit; a natal result does not depend on the current clock or a database.

**Working instant.** At intake, core's resolveBirth resolves the local date and time using the place's IANA history. An ambiguous time requires a choice. Known and approximate times use the stored UTC instant. For unknown time we use noon on that local calendar date, keep the unknown precision, omit the ascendant calculation and return null for Lagna and every house. Known noon retains the ascendant. Coordinates at the geographic poles are rejected because Lagna is undefined there.

**Time scale and frame.** Use the proleptic Gregorian calendar. Julian day UT is 2440587.5 plus UTC epoch seconds divided by 86400. This slice treats UTC as UT1 and makes no external Earth-orientation lookup. Swiss handles its internal time-scale conversion in swe_calc_ut. Longitudes are apparent geocentric ecliptic degrees of date, normalized to [0, 360). Swiss sidereal mode 1 and SEFLG_SIDEREAL perform the conversion to Lahiri. The accompanying apparent ayanamsa uses swe_get_ayanamsa_ex_ut with the same ephemeris (including nutation). Applying the ayanamsa a second time would shift the chart twice.

**Grahas and Lagna.** Request SEFLG_SPEED and read longitude and degrees/day from components 0 and 3 of each Swiss result. Negative sidereal speed means retrograde. The mean ascending lunar node is Rahu by default. Request nodeType=true as the string `'true'` to use the oscillating true node. Ketu is the opposite longitude with the same speed. The ascendant comes directly from element 0 of the Swiss houses_ex ascendant/MC array, using sidereal mode and whole-sign house code W.

**Divisions.** Sign 1 is Aries. House 1 is the entire rising sign. Count signs forward modulo twelve to obtain each house. The zodiac has 108 half-open quarters of 3°20′, starting at 0° sidereal Aries. Every four quarters form one nakshatra. An exact boundary belongs to the segment that begins there. For each segment, the Vedic JSON catalogue supplies its slug, number and Vimshottari lord. Its dotted rule ID resolves the title and confirms the number and lord. [Export](../kb/dist-json/admin/vedic.json)

**Provenance.** Results include the working instant, Julian day UT, ayanamsa and the convention record. The adapter requests built-in Moshier and checks the returned calculation flags before accepting each result. The factory keeps one isolated WASM instance. Development requires only workspace dependencies from npm. SWEPH_PATH remains reserved for local file-backed operation in a later release. No ephemeris data files, network requests, Python subprocess or public projection are needed at runtime. See the [independent golden harness](../tests/golden/README.md) and [licence decision](adr/13-sweph.md).

## Divisional signs

The internal `vargas` record maps each D-number to its placements and convention. The engine reads the twelve sign lookup rows, cell boundaries, method ID and release access from the exported `vedic/vargas/methods.yaml` resource in `kb/dist-json/admin/vedic.json`. Signs are numbered Aries 1 through Pisces 12. The engine uses the unrounded Lahiri longitude. At an exact lower edge the new cell owns the point, including Aries at the zodiac wrap.

| Chart | How the lookup assigns signs |
|---|---|
| D1 | Natal sign |
| D2 | Leo then Cancer for odd-numbered signs, reversed for even signs |
| D3, D4 | From the natal sign, advance four signs per third or three signs per quarter |
| D7, D10 | Start at the natal sign for odd signs. For even signs start at its seventh (D7) or ninth (D10) |
| D9 | Start at the natal sign, its ninth or its fifth for movable, fixed or dual signs respectively |
| D12 | Start at the natal sign |
| D16, D45 | Start at Aries, Leo or Sagittarius for movable, fixed or dual signs |
| D20 | Start at Aries, Sagittarius or Leo for movable, fixed or dual signs |
| D24 | Start at Leo for odd signs or Cancer for even signs |
| D27 | Start at Aries, Cancer, Libra or Capricorn for fire, earth, air or water signs |
| D30 | Odd signs start new bands at 0°, 5°, 10°, 18° and 25°, mapping to Aries, Aquarius, Sagittarius, Gemini and Libra. Even signs start at 0°, 5°, 12°, 20° and 25°, mapping to Taurus, Virgo, Pisces, Capricorn and Scorpio |
| D40 | Start at Aries for odd signs and Libra for even signs |
| D60 | Candidate only. Start at the natal sign and advance one sign for each half degree |

Each chart records its method ID, Lahiri frame, whole-sign house system, actual ephemeris flag and time precision. D1, D9 and D10 have MVP access. Twelve charts have R2 access. The KB currently labels the D60 method stability-gated. This engine release explicitly holds it as a candidate and always suppresses its interpretation and houses.

The engine recalculates positions over five minutes on either side of the working instant, including both endpoints and the centre. It samples every thirty seconds, checks the intervening zodiac cells and refines graha speed reversals to a millisecond interval. A changed divisional sign keeps its central `sign` for inspection, sets `unstable` and clears `interpretationSign`. A whole-sign house requires both an eligible body sign and an eligible divisional Lagna. For unknown time, noon supplies working graha signs, all interpretation fields and houses are null, and the divisional Lagna is null. The five-minute check measures local sensitivity only. These records are internal engine facts.

The independent generator uses fresh pyswisseph Moshier positions and separately coded seed arithmetic. It samples every five seconds for stability and records the Swiss versions and exported method IDs. Run the generator from the development venv and run the golden tests to print a row for every available chart and body. [Reference generator](../tests/golden/generate_vargas.py) · [Golden tests](../tests/golden/vargas.test.ts)

## Panchang

The server-side Vedic engine exposes `computePanchang` for a UTC instant, an IANA zone and a geographic observer. Sunrise and sunset belong to the observer’s civil date. Vara is Sunday-zero and changes at sunrise. Before sunrise it uses the preceding local sunrise. When the required sunrise is unavailable, vara is null. A polar no-event leaves the corresponding event null; lunar limbs remain available. Calendar boundaries follow the zone’s actual offset transitions.

The Swiss adapter calls `swe_rise_trans` with Moshier, 1013.25 hPa, 15 °C and the supplied elevation (default zero metres). The default uses the apparent upper limb. The traditional option changes sunrise only to the disc centre without refraction (769). Both retain the calculated UTC instant.

Tithi and karana divide lunar elongation, nakshatra divides the Moon’s longitude, and yoga divides the sum of the solar and lunar longitudes. Each uses apparent geocentric Lahiri positions. Bracketing and bisecting the actual unwrapped angle gives inclusive starts and exclusive ends. Widths, names, paksha and stellar lords come from the admin Vedic export. Tithi number is one-based and index0 is zero-based.

### Local day, lunar month and observances

Moonrise and moonset report the first apparent-upper-limb event inside the query location’s civil date. Either may be null independently. The location, IANA zone, elevation and solar sunrise method travel with the result. Unknown birth time has no bearing on a Panchang query.

`sunriseTithis` compares the current civil date’s sunrise with the next local sunrise. Equal labels mark an adhika tithi. A forward jump over one or more labels marks kshaya and records the skipped labels, including across new moon. Either missing sunrise leaves the comparison null.

`windows` describes the day beginning at the requested civil date’s sunrise, even for a query before dawn. Every slot includes its start and excludes its end. The sunrise weekday selects the daytime eighth for Rahu Kaal, Yamaganda and Gulika. Abhijit is the eighth of fifteen daylight slots. Brahma is the fourteenth of fifteen slots from the previous sunset to sunrise. Hora divides daylight and the following night into twelve slots each, continuing the planetary sequence at sunset. Choghadiya uses eight slots on each side of sunset and a separate starting label and cycle for each. Missing or unordered solar anchors leave the complete window set null. Durations use elapsed UTC time across daylight-saving transitions.

`masa` describes the lunation containing the query instant. New moon opens the interval and the following new moon closes it. One sidereal solar sign ingress names an ordinary month. Zero ingresses mark adhika and use the next ingress name. Two ingresses mark kshaya and retain both names for review, with a null display name. The convention records `calendarProfile`, defaulting to `amanta`. Under `purnimanta` the dark fortnight takes the next bright fortnight’s name. The lunation boundaries, ingress evidence and intercalary status still describe the underlying new-moon interval.

| Festival | Local dating rule |
|---|---|
| Ugadi | First Chaitra, including adhika. Use the earlier sunrise in Pratipada if two qualify, or the immediately preceding sunrise if Pratipada falls between them. |
| Deepavali (Lakshmi Puja) | Ordinary Ashvina Amavasya (Kartika Krishna under purnimanta). The tithi must overlap the first fifth of the night for a positive duration. Two qualifying evenings select the later date. |
| Sankranti | Assign the ingress instant to the sunrise-to-sunrise interval containing it. |
| Ekadashi, Purnima, Amavasya | Match the exported tithi numbers at sunrise. |
| Pradosh | Intersect either fortnight’s Trayodashi with the first fifth of the night. |

Festival results carry the local date and the qualifying UTC interval or ingress instant. An unresolved month or unqualified window yields no dated observance for that rule. The catalogue, timing evidence and partitions are internal engine data. The offline reference uses pyswisseph Moshier, relative-speed refinement of lunar crossings, Swiss solar crossing times and independent partition and festival calculations. Regenerate with `python tests/golden/generate_panchang_extras.py` in the development venv.

## Vimshottari

`computeVimshottari` returns the birth balance and one full nine-Maha cycle from the actual start of the birth Maha. The Moon’s arc through its 48,000-arcsecond star determines the elapsed fraction of the first lord’s years. Each parent begins with its own lord, then follows the exported sequence. Children receive their lord’s years divided by 120 of the full parent span. Antar and Pratyantar are included; request Sookshma explicitly. A display can clip these half-open intervals after calculation.

The convention identifies one UTC clock for every level: Julian 365.25 days by default, Savana 360 or mean Gregorian 365.2425. Each day is 86,400 elapsed seconds. Known or exact time uses the two-minute confidence assessment. The coarse approximate input uses fifteen minutes; callers can specify ±5 min, ±15 min or ±1 h directly. Unknown time uses local noon as the working instant and assesses the entire civil date. If the Moon crosses a nakshatra boundary in the interval, the balance and timeline are null. The angular, timing and convention records are internal facts.

The offline reference generator is `tests/golden/generate_panchang_dasha.py`. It computes Moshier reference events, angular intervals and the four active birth periods with PySwissEph. The golden suite compares UTC instants directly, including pre-sunrise and polar dates, both sides of a repeated civil hour and the traditional sunrise variant.

## Natal strength and formations

`createVedicEngine(port).computeStrength(input)` uses the same resolved birth instant, Lahiri chart, node selection and varga methods as the positions engine. Its `admin` result holds the worksheet and selected conventions. The `public` result projects only the English, Kannada and Hindi labels and corresponding tone from the KB strength wording table. A missing grade or incomplete house ranking withholds its label.

**Shadbala.** The seven classical grahas receive Sthana, Dig, Kala, Cheshta, Naisargika and Drik in virupas. One rupa equals sixty virupas. Positional strength uses the D1, D2, D3, D7, D9, D12 and D30 tables. Directed natural friendship combines with the temporary relationship in D1. Venus uses Libra from zero to fifteen degrees for moolatrikona; the five-degree alternative is selectable. The exaltation peak wins the shared Moon and Mercury label endpoints. The divisional strength award independently uses the half-open moolatrikona interval.

Latitude and declination come from ecliptic and equatorial Swiss calculations. Mean longitude uses Swiss orbital elements at terrestrial time, reduced to Lahiri; the mean Sun uses the opposing mean Earth. Angular diameter comes from Swiss planetary phenomena in arcminutes. Dig uses the actual meridian and horizon axes. Kala uses local apparent solar time and seasonal daylight or night divisions measured between apparent rise and set events. The arithmetic savana epoch is the local sunrise day of January 1, 2000 (Saturday); abda and masa count 360- and 30-day blocks from that epoch. The Sun’s ayana and Moon’s paksha also supply their Cheshta terms. Ishta and Kashta use the unrounded uchcha and Cheshta.

**Selected methods.** Graha Drik defaults to interpolated special peaks and signed quarters. The fixed-segment alternative applies the KB bonuses and counts Mercury and Jupiter in full. War requires an eligible pair strictly less than one degree apart. The northern body wins. The modern comparison transfers the absolute pre-war Kala difference; the classical comparison includes Sthana and Dig and divides by the absolute diameter difference. Unresolved latitude ties, multiple overlapping contestants or unavailable required diameters withhold the affected totals. Moon nature defaults to Shukla and Mercury to predominance; the convention can select Raman Ashtami, bright-72 or strict Mercury association.

**Bhava Bala and Ashtakavarga.** The default bhava midpoint is the centre of its whole sign. Sripati trisects the Asc–IC–Desc–MC quadrants, assigns each house its midpoint sign lord and measures directional strength from the opposing cardinal point in degrees divided by three. Both methods add the lord’s Shadbala, directional and aspect terms, signed occupant awards and the day, night or twilight award. The seven BAV rows each use eight contributors, including Lagna. Their raw SAV adds to 337. Shodhana operates on a separate copy, subtracting the elemental-trine minima before co-owned sign reductions. Rashi and Graha Pinda use that reduced copy. The PVR Moon contributor table is available as a separate edition. Unknown birth time withholds the Lagna-dependent calculations.

**Yogas and doshas.** Each of the activation catalogue’s 82 formations binds the grahas that actually form it. For each witness the engine evaluates cancellation and softening, checks the participants’ strength grades, then checks their participation in the selected Maha or Antar. The default period instant is birth; callers can supply `periodInstantUtc`. Mahabhagya requires an explicitly chosen branch. Optional mutual full aspects and the close Mercury combustion orb have explicit variant names. The natal Manglik default uses the inclusive six-house list from Lagna. The Raman, Rath, SGS and regional alternatives bind their own lists, origins and exceptions. Natal nodal-axis and same-sign node contacts are technical evidence.

All calculation tables come from the admin Vedic JSON export. The fixture generator uses PySwissEph Moshier and the independent Python KB worksheet arithmetic. The convention records `published_raman: unverified`; the published comparison is pending a verifiable worksheet.

## Yogini and Chara dashas

The internal engine methods `computeYogini` and `computeChara` return a timeline with one convention record for the whole tree. The record identifies the seed, variant and fixed number of elapsed UTC days per year. Majors and Antars use half-open intervals. An end instant belongs to the next period. Both methods read their calculation tables from the admin Vedic export. [Method catalogue](../kb/dist-json/admin/vedic.json)

**Yogini.** The convention uses the exported balance-rule ID `vedic.dashas-yogini.balance-calculation`. Add three to the one-based birth Moon nakshatra and take the remainder modulo eight, with zero selecting Sankata. The elapsed fraction of the 48,000-arcsecond mansion determines how much of the opening major preceded birth. The tree starts at that major’s full start and spans one 36-year cycle. Each major’s eight Antars start with its own Yogini and receive shares in proportion to their years. The default year is mean Gregorian (365.2425 days), with savana (360 days) selectable. A change of mansion across the declared precision interval withholds both the balance and the timeline. Unknown time uses local noon as the working instant and tests the whole civil date.

**Chara.** The K.N. Rao candidate variant is `pyjhora-kn-rao-candidate-v1`. The natal Lagna seeds the first major at birth. A ninth sign in Cancer through Virgo or Capricorn through Pisces makes the major sequence run backward. For each duration, the period sign’s own foot group determines the direction to its lord. Count steps, treating zero as twelve, then add one for exaltation or subtract one for debilitation of a classical planet. Nodes carry zero dignity adjustment. Cap each first-pass duration at twelve. Repeat the sign order using its complement to twelve and omit zero spans. The complete tree spans 144 fixed years. Julian (365.25 days) is the default, with mean Gregorian and savana available.

Scorpio compares Mars and Ketu. Aquarius compares Saturn and Rahu. If exactly one candidate occupies the owned sign, use the other. If both occupy it, use the classical lord. Otherwise compare companion count, support by occupation or sign aspect from Jupiter, Mercury and the classical dispositor (one count per role), exaltation, modality (dual, fixed, movable), then uncapped candidate duration. An unresolved tie withholds the timeline. A missing or unstable Lagna also withholds it. The Moon-chart tier (unknown or ±1 hour) supplies no Lagna seed.

Each Chara major has twelve equal Antars ending on the parent sign. The exported forward-sign list selects the direction, beginning one step from the parent. These candidate subdivisions carry `verification: unverified` and `visibility: admin-only`. The golden harness checks the implementation against independently calculated Swiss/Moshier charts and interval arithmetic. Source-edition verification of the Antar method remains pending. [Reference generator](../tests/golden/generate_yogini_chara.py) · [Golden tests](../tests/golden/yogini_chara.test.ts)

## Jaimini facts

Call `computeJaimini` with the birth instant, IANA zone, coordinates and precision. The admin tree uses one variant ID composed from the selected karaka scheme, Karakamsha reference, Arudha exception and dual-lord profile. Output signs run from Aries = 1 to Pisces = 12. The calculation uses the exported Jaimini tables with the existing Lahiri D1/D9 positions and Parashari strength calculations. [Jaimini catalogue](../kb/dist-json/admin/jaimini.json)

- **Chara karakas and Karakamsha.** Rank unrounded progress in the natal sign. The seven-body scheme assigns AK through DK. The eight-body alternative inserts PiK after MK and ranks Rahu by its remaining arc. Equal scores retain their slots with null roles. The default reference uses AK’s D9 sign and D9 occupants. Lagnamsa uses the D9 ascendant. D1 projection uses AK’s D9 sign with natal occupants. Locators are `jaimini.karakamsa.atmakaraka`, `jaimini.karakamsa.swamsa` and `jaimini.karakamsa.d1-projection`.
- **Arudhas.** Project the whole-sign distance from the house to its ruler forward from the ruler. The default advances a projection in the first or seventh from the source by nine more signs. The raw variant retains the initial projection. AL aliases A1 and UL aliases A12. The second from UL is one sign forward. Scorpio and Aquarius use the shared dual-lord ranking with unrounded intra-sign progress as the last comparison for padas and lord-based Argala. Either node measures progress backward. A tie withholds the dependent selection. Locators are `jaimini/arudha-padas/methods.yaml` and `jaimini/lordship/dual-lords.yaml`.
- **Sign aspects and Argala.** Each D1 sign lists its occupants, the signs it aspects, and occupants aspecting it. Count nine grahas once per Argala reference. Ketu in that sign reverses the paired offsets and the special-third count. Primary offsets are 2/12, 4/10 and 11/3. The secondary pair is 5/9. Zero interveners means absent. Otherwise a count advantage survives or obstructs and an equal count is unresolved. Three qualifying malefics in the counted third constitute a separate intervention. Lord-based results bind the selected co-lord’s occupied sign. Locators are `jaimini.rashi-drishti.sign-contact`, `jaimini.argala.intervention`, `jaimini.argala.obstruction` and `jaimini.argala.special-third`.
- **Fixed karakas.** Use the role map at `jaimini/raja-yogas/synthesis.yaml#sthira_karakas`. Compare unrounded total Shadbala in virupas under `parashari-strength-v1` for Sun/Venus and Moon/Mars. Equal or unavailable totals withhold the parent designation. Edition verification of the fixed-role map is pending in the KB.

Known times use the two-minute interval. Other declared precisions use their recorded bounds. Karakamsha requires the same AK and D9 sign throughout the declared birth window. Lagnamsa checks the rising D9 sign over that window. It checks chart changes across the interval at most thirty seconds apart, including the central chart and endpoints. An unstable rank, pada or reference is withheld independently. Unknown time uses working noon and checks the civil date for planet-only facts. Moon-chart precision withholds Lagna-dependent facts.

For the stable default Karakamsha reference, `projectJaiminiReference` takes the caller’s approved rule IDs and requested locale. It returns only the exported EN/KN/HI text or null. All alternate variants and computed evidence stay internal. The golden reference uses independent pyswisseph Moshier charts, sign arithmetic and the existing independent strength worksheet. [Reference generator](../tests/golden/generate_jaimini.py) · [Golden suite](../tests/golden/jaimini.test.ts)

### Gochara and Saturn phases

`computeGochara` takes the natal instant, place, precision, a UTC range and an optional snapshot instant inside that range (default: range start). The nine moving bodies use Lahiri with the mean node. Each sign window includes its start and excludes its end. The solver unwraps longitude across Aries, brackets speed reversals separately, and bisects the crossings on both sides of a station. A return to the same unwrapped sign marks a re-entry. The body windows are clipped to the request. Saturn phase segments and episode endpoints give the actual crossings, including when the request covers only part of an episode.

House distances count inclusively from each stable natal reference. An unstable Moon sign withholds Moon-relative houses, Vedha and Saturn phases. An unavailable Lagna withholds Lagna rows and BAV. At the snapshot, forward Vedha tests the other eligible occupants of the paired Moon-relative house after filtering mutual exemptions. The admin reverse variant reports relief separately. For seven grahas the transit uses unreduced contributor bits from the same BAV calculation as natal strength. The current kakshya selects one contributor from that row. The default Moon table is Raman/Santhanam, with PVR Table 20 selectable.

The sign-based Sade Sati episode runs from the first entry into the sign preceding the natal Moon through the last exit from the following sign. Retrograde gaps inside the episode have no active phase. Dhaiya uses the fourth and eighth signs from the Moon. The admin Kantaka option annotates angular signs. The admin degree option anchors three bands at natal Moon longitude minus 45 degrees and preserves sign-based Dhaiya. Approval-gated consumer projection selects only localized KB text. Numerical support, obstructions, dates and alternative profiles are available in the internal result.

Method locators: `vedic/transits/evidence.yaml`, `vedic/transits/vedha.yaml` (Rao, ch. 26 §26.3, table 63), `vedic.doshas.sade-sati`, `vedic/strength/ashtakavarga/bindu.yaml`, and `vedic.strength-ashtakavarga.kakshya` in the admin Vedic export. Regenerate the independent Moshier benchmark with `python tests/golden/generate_gochara.py`.

### Nakshatra Nadi (held, admin-only)

`createVedicEngine(port, access).computeNadi(input)` returns a result only when the trusted server caller supplies an admin audience and the `engine.nadi` flag is explicitly true. Build the access context from staff authorization and server flags. The default engine skips the calculation and its YAML loader. The loader reads the nine CN-A01–A09 bindings and their calculation prerequisites directly from the Nakshatra Nadi YAML directory. Each internal chart carries the `kp-chalita` convention and unverified status.

The Swiss adapter uses Krishnamurti mode 5 for both positions and angles, with the true node and its antipode. The Ascendant, IC, Descendant and MC are house centres. Forward quadrant trisection gives the other centres. Each circular midpoint starts the next bhava, while ownership follows whole signs from the Lagna sign. The house boundary flag covers one degree on either side. Star and sub intervals include the lower endpoint. Subdivisions start with the star lord and follow the Vimshottari proportions. The period convention uses a Julian year of 365.25 days.

Each PL combines occupancy and ownership. Nodes collect their occupied bhava and the combinations of their dispositor, same-sign and aspecting classical planets. NL and SL look up the corresponding lords’ combinations. The power-planet set combines unused star lords and self-star bodies. The separate power-house set subtracts the chart-wide NL union from the PL union. For an uncertain time, sign, star and sub facts are checked across the declared interval. A missing house frame withholds the lines.

An optional query binds an Antar lord and event houses for an internal gate check. NL supplies the witness, with PL also eligible for an untenanted lord. Only a passing gate receives line weights. A self-star lord uses PL and NL alone. The chart always reports cusp promise unavailable, event timing withheld and the transit trigger withheld. The text-only preview takes one of the required locales and uses the KB’s quiet or withheld copy.

Method locators and rule IDs come from `kb/nadi/nakshatra-nadi/module.yaml#class_method_index`. Regenerate the independent five-chart benchmark with `python tests/golden/generate_nadi.py`; it uses pyswisseph mode 5 and Swiss Porphyry quadrant divisions as the Sripati centres.

### Muhurta election windows

`computeMuhurta` binds one of the eight election activity profiles (or its declared alias) to a city, coordinates, IANA zone and half-open UTC range. Each participant supplies a chart ID, birth instant, birth zone and precision. Marriage requires two distinct chart IDs. Tara and Chandra use each person's sign and star only when both are stable over the birth interval. Missing participants or unstable Moons produce limited evidence.

Windows split at actual local sunrise, sunset, Rahu Kaal and other exclusion endpoints, Panchang and pada transitions, election Lagna and D9 boundaries, sign changes, and relevant speed reversals and combustion thresholds. The convention records Lahiri, mean nodes, apparent upper-limb sunrise with refraction, the regional switches and the optional Abhijit overlay. The optional lunar Abhijit interval changes only the activity's star preference; the daytime Abhijit interval is recorded separately. Each city uses its own civil days and UTC offsets.

Each window preserves the individual Tara and Chandra directions and named reliefs. The Panchaka remainder qualifies its underlying observations and does not count toward the minimum of three independent channels. Hard exclusions take precedence. Gandanta and unresolved hard inputs withhold recommendations. The default regional switches enable Kharmas, angular Asta and Adhika for their listed activities. Chaturmas, Holashtak and regional Panchaka are opt-in. A southern travel restriction needs the departure direction when the Moon enters the relevant sector.

For marriage, the export provides malefic Latta counts and requires star obstruction to be resolved. A positive Latta blocks directly. A separate election Vedha table is missing. A caller with reviewed evidence can supply bounded `starVedha` intervals; uncovered intervals with no known blocker remain unresolved. The engine keeps the angular combustion test independent of that evidence.

The admin result contains the chronological partition and the eligible list ranked by tone, then UTC start and end. Consumer projection selects the approved activity and window-rule copy, localized tone and offset-bearing local endpoints. The optional Abhijit convention is admin-only. Method locators are `vedic/muhurta/selection.yaml`, `ranking-policy.yaml`, `region-policy.yaml`, and the selected `vedic.muhurta.*` activity in the admin Vedic export. Regenerate the five-fixture reference with `python tests/golden/generate_muhurta.py`.

### Matching

`computeMatching` takes two birth inputs with explicit consent and opposite declared roles (`row` and `column`). Array order and personal attributes never assign roles. Both Moons use the merged engine’s Lahiri positions. The sign, star and pada must stay stable throughout each declared birth interval. North also requires a stable Vashya class at the Sagittarius and Capricorn half-sign boundaries. A missing prerequisite withholds the reading. An unavailable Lagna independently withholds Lagna-based Kuja context.

The default `north` record preserves eight ordered factor values and their raw sum. Tara counts inclusively in both directions. The Bhakoot table gives zero for Aquarius and Cancer in either order. Each of Nadi and Bhakoot has its own parihara selection. KB-10 softens a qualifying objection. Explicit Raman selection can cancel it. Both preserve the base points. The internal summary starts from the bands below eighteen, eighteen through less than twenty-five, and twenty-five or above. It considers each uncancelled caution once. Each chart first resolves its natal Manglik exceptions under the same school, origin and house list. Pair balance is applied to two residual placements only when their shared school permits it.

The separate admin profile `raman-ten-porutham` records ten base agreements and separately identifies partial or contextual factors. The consumer projection for the default northern method selects only `localized_tone` and qualitative `user_text` in English, Kannada or Hindi. Technical evidence and alternative Manglik profiles are internal.

Method locators in the admin Vedic export include `vedic/matching/north-profile.yaml`, `vedic/matching/south-profile.yaml`, `vedic/matching/factors.yaml`, `vedic/matching/summary.yaml`, `vedic.matching.nadi`, `vedic.matching.bhakoot`, `vedic.matching.manglik-comparison` and `vedic.doshas.mars-partnership`. Regenerate the synthetic chart benchmark with `python tests/golden/generate_matching.py`. It combines pyswisseph Moon states with factor lookups independently reconstructed from the fixed KB reference CSV.

### Prashna question charts

`computePrashna` accepts a structured question category and intent, the accepted question time, its coordinates and IANA zone, and a forward horizon in days. The caller can supply UTC or a civil date and time. A repeated hour requires the matching offset or fold. A skipped hour is unresolved. Sensitive intents take precedence over chart casting and method selection. Health and litigation receive the localized referral. The immediate-support result tells the caller to open the local support flow. The lost-item route can suggest another search. An accepted KP number delegates to the separate KP frame and uses the routed primary cusp.

The standard method casts one Lahiri whole-sign chart with mean nodes. The primary house varies by topic and trip length. Its lord is compared once with each distinct querent significator (Lagna lord and Moon). Sign separation selects the ray and the inclusive mean planetary orb bounds the contact. Signed relative speed distinguishes application from separation. Applying conjunction supplies supportive testimony, qualified by the topic lord’s natural disposition. Exact sextiles, squares, trines and oppositions can testify at the question instant. A future review date requires a solved application and a one-direction leaning. Mixed or inconclusive evidence has no review date.

The solver follows the original ray across sign ingress, brackets changes of motion and bisects perfection. A station of either actor interrupts timing. The KB calls for intervening prohibition but supplies no separate prohibition table. This implementation conservatively withholds timing if either actor perfects another listed aspect with a third classical graha first. Optional `historyDays` enables transfer checks. Nakta requires an uninterrupted past and future contact. Yamaya requires both principals to reach the slower collector, allowing the first collection en route to the second. Reception qualifies existing testimony. Neither transfer nor reception creates a review date.

Internal evidence retains UTC and offset-bearing local time, the convention, pairs, capacity in D1 and individually stable D9 positions. Kerala study requires an admin engine context and explicit observations for Arudha or the three Ashtamangala heaps. The standard consumer projection selects approved localized leaning text and reasons and the local review date. All calculated judgments carry `verification: unverified`.

Method locators are `vedic/prashna/questions.yaml`, `vedic/prashna/judgment.yaml`, `vedic/tajika/aspects.yaml`, `vedic.prashna.arudha`, and `vedic.prashna.ashtamangala`. Regenerate the synthetic question benchmarks with `python tests/golden/generate_prashna.py`.

### KP and numbered Prashna

`computeKp` uses Krishnamurti sidereal mode 5, the true lunar node and its antipode. A successful Swiss sidereal Placidus call must supply twelve distinct cusp longitudes in zodiac order. Each house starts at its cusp and ends immediately before the next cusp. A failed or malformed solution withholds cuspal testimony and numbered judgment. Independent planetary subdivisions remain available. An accepted question uses its specified instant. For a birth with declared precision, the confidence gate withholds house testimony for approximate and unknown times and checks the stability of the retained stellar subdivisions.

Each longitude selects the half-open row in the numeric horary catalogue. The six subdivisions that span sign boundaries have two catalogue numbers each. Finer divisions and transit tests use the original stellar sub interval. Classical planets own houses by cusp sign. A node retains separate testimony from its sign lord, star lord and classical companions within three degrees. The ranked levels and four-step actors remain separate in the internal chart. Support and denial are evaluated from the selected cusp sub lord’s direct and represented houses.

For a numbered chart, add the actual KP offset to the selected lower bound. At the local latitude and true obliquity, right ascension minus the rising semi-diurnal arc gives the ARMC. Compute tropical Placidus at this ARMC, subtract the offset once and validate cusp one before binding the exact lower bound. Actual planetary longitudes, the sunrise weekday and the actual Ascendant supply the ruling roles even for numbered questions. A repeated planet must occupy at least two roles.

For a selected event and UTC horizon, the existing Vimshottari subdivision routine starts from the KP Moon with the default Julian year. All three period lords must signify the event, with at least one ruling planet corroborating. Only promised or mixed judgments can produce a timing interval. The transit solver brackets the entry and exit of the Sun, Moon or Jupiter in the event cusp’s or a period lord’s stellar sub. The engine clips each passage to its period and horizon, retains the mixed testimony and ranks by distinct corroborating lords. Technical evidence is internal. The public projection selects approved KP judgment text for the requested language.

Method locators include `kp.cusps.placidus`, `kp/number-horary/249-divisions.yaml`, `kp/significators/bhava360.yaml`, `kp/cusps/event-groups.yaml`, `kp/judgement/chain.yaml` and `vedic.prashna.kp-horary`. Regenerate the independent benchmark with `python tests/golden/generate_kp.py`.

### Numerology

`numerology.computeFacts` calculates one selected system. The India market defaults to Chaldean and other markets default to Pythagorean. An explicit system takes precedence. Birth and target inputs are Gregorian civil days. Personal year changes on January 1 of the target year. Omitted inputs withhold only the metrics that need them. For example, a confirmed name alone can supply Expression, while Maturity also needs the birth date.

For a Hindi or Kannada spelling, `previewNumerologyName` offers a letter-by-letter Latin preview. The caller supplies the accepted spelling in `confirmedLatin` and may record the preview script. Latin normalization accepts ASCII letters and the KB separators after NFC normalization. Y belongs to the consonant partition. A partition with no letters has no value. The internal record retains the selected school, spelling, partition weights, reduction chains and matched stages.

Pythagorean Life Path reduces the birth month, day and year individually before combining them. Every reduction stops at a single digit or a retained master. The admin engine also supports the full-date digit-sum convention. Debt evidence records each eligible pre-reduction match and its stage. Chaldean uses its own letter weights and single-digit reductions. An original total from 10 through 52 can select its compound entry and any documented source equivalent. Ank Jyotish derives Moolank from the birth day and Bhagyank from all the birth-date digits.

Lo Shu counts nonzero birth digits in the fixed grid. Requested Moolank, Bhagyank and explicitly consented Kua overlays have separate labels and counts stay tied to the original digits. Gregorian Kua requires opt-in, a volunteered calculation convention and a year from 1900 through 2099. The standalone Kua system uses the same calculation as the overlay.

`projectNumerology` takes the requested locale and the approved rule IDs. It returns the localized Steady tone and deduplicated descriptive text for the matching rules. Admin evidence and the alternative Life Path calculation have no public numerical projection. The current export supplies localized reading entries for Pythagorean, Chaldean and Ank roots, with Lo Shu and Kua available as calculation tables.

Method locators are `numerology/profiles.yaml`, `numerology/transliteration.yaml`, each school's `calculation.yaml`, `numerology/chaldean/compounds.yaml`, `numerology/lo-shu/grid.yaml` and `numerology/kua/profile.yaml` in the admin numerology export. Regenerate the five synthetic references with `python tests/golden/generate_numerology.py`.

### Western tropical natal charts

`createWesternEngine(port).computeFacts(input)` calculates ten apparent geocentric planetary positions in the tropical zodiac, with speed in degrees per day. Its flag is `engine.western`. The working instant uses the shared UTC and IANA time layer. The Swiss adapter requests tropical positions directly and records the ephemeris flag used.

The default house system is Placidus (P). Koch (K), whole sign (W) and equal from the Ascendant (E) are selectable. Each house includes its starting cusp and excludes the next one, including across zero Aries. ASC and MC come from Swiss angles, and IC is the point opposite MC in all four systems. A failed Placidus or Koch calculation discards any substitute cusps. The engine then requests W and checks the rising sign over the uncertainty interval. The convention records the requested system, effective system and code, fallback flag, and the KB label identifying which system failed.

Each unordered pair among the ten planets and the reliable ASC and MC can contribute one natal aspect. The engine measures the shortest circular separation. A major aspect includes its orb boundary and takes the larger of the two point adjustments once. The optional quincunx uses its base width of two degrees. Deviations, orb widths and cusp coordinates are internal.

For known or exact times the stability interval is two minutes on either side. The explicit approximate intervals are five minutes, fifteen minutes or one hour on either side, with fifteen minutes as the generic approximate default. Unknown time uses local noon as a working instant and tests the entire civil day. The engine checks intermediate positions and brackets changes of direction in planetary motion, relative motion and motion relative to a cusp. Only stable sign, house, retrograde and aspect classifications survive. The narrow known-time interval supplies nominal degrees at the working instant. Wider intervals withhold precise degrees and deviations. An hour of uncertainty or an unknown time withholds houses, angles and angle contacts.

`projectWestern` selects localized text from approved readings matched to the retained facts. Supportive and tension contacts contribute to the tone once per selected pair. Mixed testimony gives Steady. The numerical evidence and house convention stay in the admin record.

Method locators are `western/profile.yaml`, `western/aspects/orbs.yaml#natal`, `western.houses.polar-fallback` and the natal pair families in the admin Western export. Regenerate the independent five-fixture and polar benchmarks with `python tests/golden/generate_western.py`.

### Western transits

The transit engine compares current tropical geocentric positions to the natal
longitudes available under the Western birth-time policy. It assigns current
bodies to the proven natal cusp frame. An unknown birth time uses the natal planet's local-noon position and
widens the contact orb by its full local-day longitude range, including stations
and zodiac crossings. The Moon qualifies as a natal target only in a stable sign.
These approximate passes carry entry and exit times and omit exact hits. Transit contacts use the flat KB transit orb (one degree,
including optional quincunxes). If the table is incomplete the convention records
the tightest available locked width, capped at one degree, as a default.

The search accepts UTC windows up to 400 days. Nine movers have six-hour grids. The transiting Moon appears only in the daily positions. A speed reversal splits the arc at its
station before each oriented aspect is searched for entry, perfection and exit.
Bisection stops within 1e-8 Julian day. Contacts retain repeat exacts and grazing
passes. A null boundary denotes a pass continuing beyond the supplied window.
The admin view records the current state and ephemeris. The public projection
selects approved localized copy for current contacts or contacts exact within
the window, combining support and caution according to the KB tone policy.

### Western secondary progressions

One elapsed life year of 365.2425 UTC days advances the tropical ephemeris by one
day from the working birth instant. Speeds are degrees per life day. For windows
up to one hundred such years, the five-day life-time grid and transit solver
locate stations, orb boundaries and exact contacts at the flat KB progression
orb of one degree. Phase changes cross successive 45-degree sectors of the
progressed Moon–Sun elongation, starting at conjunction. All dates use life UTC.

The engine checks progressed signs across the declared birth interval, including
motion extrema. Precise longitudes and phase dates require known or exact time.
Unknown time withholds lunar facts and natal contacts. Only approved localized
contact and phase readings enter the public projection.

**KB additions (approval: draft).** Four implementation defaults await a KB lock.
The Sun, Moon, Mercury, Venus and Mars progress. Natal planets supply contact targets. Angles take
neither role. The progressed Moon uses the proven natal house frame.

### Western synastry

Both participants must give consent before the engine calculates either natal
chart. It compares proven longitudes from chart A to chart B using the KB’s
editorial synastry orb table. Major aspects take the larger point widening once.
The optional quincunx uses its base width. Orb boundaries are inclusive.
Each chart keeps its own house-system and fallback record. For an unknown birth
time, contacts use the same noon and full-day range policy as transits. Each
unknown participant contributes their planet’s arc to the orb. Approximate
contacts omit deviation. Angles and overlays require proven birth data.
Optional names are display-only. Approved pair captions preserve chart ownership.

**KB additions (approval: draft).** Five implementation defaults await a KB lock.

- Compare the ten planets, Ascendant and MC across charts, including like points.
- Match reading IDs in either point order. A pair without a specific reading uses the generic two-chart contact.
- House overlays are admin evidence. They require a proven planetary longitude and the other chart’s proven cusps.
- Consent is an explicit boolean for each participant.
- The two-chart projection contains approved localized text only, deduplicated in rule-ID order.

### Western midpoint composite

After both participants consent, the engine takes the shorter-arc midpoint of
each corresponding pair of proven tropical longitudes. It keeps the two source
longitudes in the admin evidence. Each unordered pair of available midpoints is
tested once against the KB composite orb table, including its single larger-body
widening for major aspects. Quincunxes use their base width when selected.
A computed midpoint makes the approved general reading eligible. The additional
approved R3 reading also requires explicit R3 enablement.

**KB additions (approval: draft).** Six implementation defaults await a KB lock.

- Use the ten planets, Ascendant and MC as corresponding points.
- Use plain midpoint angles without deriving composite cusps or houses.
- Withhold a midpoint within one billionth of a degree of antipodal separation.
- Apply the composite aspect table to angle contacts too.
- Require separate explicit boolean consent for each participant.
- Omit a tone label from the public projection.

### Western natal patterns and essential dignities

Pattern membership uses the ten natal planets and stable natal aspects. Three
trines form a grand trine. An opposition with two squares forms a T-square.
A sextile with two quincunxes forms a Yod. The apex is opposite the base edge
in the latter two patterns. An out-of-sign grand trine keeps its geometry and
receives an element only when all three signs share it. Each sign with at least
three stable planets yields one maximal stellium if a personal planet belongs to it.

The traditional table supplies domicile and exaltation, their opposites, the
three triplicity rulers and Egyptian bounds. Bounds include their lower endpoint.
Ten-degree faces cycle continuously from Mars at zero Aries. Sign evidence
requires a stable sign. Bounds and faces also require a proven longitude.
The public projection uses approved localized pattern readings with a Steady tone.

**KB additions (approval: draft).** The implementation records five defaults.

- Essential dignities cover the classical seven. Modern outer-planet rulerships await a KB lock.
- Patterns use natal orbs except for Yod quincunxes, which need proven longitudes within a flat 2.5 degrees (default within the 2–3 degree range).
- Stellia require a shared sign and at least one of the five personal planets.
- Sect and selection of a day or night triplicity ruler await solar altitude on the Western port.
- Grand cross and kite await KB geometry and rules.


### KB additions — approval: draft

The proposed labels below await KB registration, approval and native review.
Only approved public-bundle text is eligible for display.

| Rule | English | Kannada | Hindi |
|---|---|---|---|
| western.labels.birth-time-not-known | Birth time unknown. Contacts may be approximate. | ಜನನ ಸಮಯ ತಿಳಿದಿಲ್ಲ. ಗ್ರಹಸಂಬಂಧಗಳು ಅಂದಾಜಾಗಿರಬಹುದು. | जन्म का समय ज्ञात नहीं है। ग्रहों के संबंध अनुमानित हो सकते हैं। |
| western.labels.whole-sign-used | This chart uses whole-sign houses. | ಈ ಜಾತಕದಲ್ಲಿ ಪೂರ್ಣ ರಾಶಿ ಭಾವಗಳನ್ನು ಬಳಸಲಾಗಿದೆ. | इस कुंडली में पूर्ण राशि भावों का उपयोग हुआ है। |
| western.labels.synastry-pair | {a_name}'s {a_planet} and {b_name}'s {b_planet} | {a_name} ಅವರ {a_planet} ಮತ್ತು {b_name} ಅವರ {b_planet} | {a_name} का {a_planet} और {b_name} का {b_planet} |

### Vedic relocation

`createVedicRelocationEngine(port).computeFacts({ natal, destinations, workLinked })`
compares each destination with the same natal chart. Each place receives one
Vedic calculation at the natal working UTC instant, with its own latitude and
longitude. Lahiri and the natal node choice carry through. Graha longitudes
therefore agree across places. The reported Lagna degree is measured within its
sign. A graha supplies travel context only when it enters the third, ninth or
twelfth house. The fourth supplies home context. Unknown time, or an approximate
time whose D1 Lagna crosses a sign boundary in the engine sensitivity window
at either place, withholds the comparison for that destination.

The public projection reads approved relocation text from the selected EN/KN/HI
locale. House changes and coordinates stay internal. The independent Asha
reference in `tests/golden/generate_vedic_relocation.py` uses pyswisseph
sidereal whole-sign houses, including a destination just past a sign boundary.

#### KB additions

Proposed convention entries (`approval: draft`) would lock the five settings
currently reported in `convention.defaults`:

- Bind destination-work when a graha enters the tenth from another house during an explicitly work-linked comparison.
- Use whole-sign houses throughout the comparison.
- Treat the destination zone as a label and retain the natal instant even across local dates.
- Support one to three destinations per comparison (`compare_limit`).
- Withhold tone until the checker has dasha and transit evidence.

### Vedic natal doshas

`createVedicDoshaEngine(port).computeFacts(input)` evaluates five disputed
natal screens in the Lahiri frame. It shares their predicates and fact builder
with the strength engine. The standalone calculation needs only planetary
longitudes and the ascendant. Each sign-sharing witness identifies its planet
and node. Pitru also requires the ninth whole-sign house from a stable Lagna.
The one-degree proximity note applies separately to each matching pair,
including equality. The directed enclosure uses all seven classical grahas.

Known-time charts use the supplied instant. Approximate times use the existing
quarter-hour radius. Unknown times use the natal civil date and withhold the
Moon and Lagna. The calculation checks the bounds, working instant and
minute samples for changes in dependent signs, enclosure and proximity. An
unresolved witness stays unknown; an independent established witness can still
satisfy an alternative in the KB rule. Effects and disputed confidence are
internal. The public projection reads approved EN/KN/HI text for surviving
records. The enclosure additionally requires the detail option.

#### KB additions

Proposed convention entries (`approval: draft`) would lock the standalone
defaults for shared-sign formation without a degree limit, mean nodes with
explicit true-node selection, inclusive enclosure endpoints with a separate
strict-interior check, and omission of severity rankings and dosha counts.

### Avasthas, upagrahas and special lagnas

The three factories accept a Vedic natal input and use the same Lahiri chart
and node setting as the core engine. Avasthas apply to the seven classical
grahas. Deeptadi and Lajjitadi retain a separate flag for each cause. Jagradadi
resolves exaltation and ownership first, then debilitation, then the compound
relationship to the sign lord. Shayanadi uses completed ghatis since sunrise,
the occupied ninth-part **within the sign**, the two star numbers, the graha
ordinal and the rising sign. Its twelfth state includes remainder zero. Baladi
uses half-open six-degree intervals, reversing the order in even signs.

Solar upagrahas start from the working sidereal Sun and wrap each offset to a
full circle. They can be placed without a horizon if the Sun sign stays stable;
a house also needs a reliable Lagna. For Gulika and Mandi the local interval
is sunrise to sunset or sunset to the following sunrise. Before dawn the
weekday belongs to the preceding sunrise. The night sequence starts four
weekdays ahead. The start and midpoint of Saturn's segment have separate
longitudes, variants and event instants.

Hora, ghati and bhava advance from the sunrise Sun. Sree uses the Moon's
fractional star progress; indu uses the two ninth lords and retains the Moon's
degree in sign. Pranapada advances from the natal Sun with the KB modality
offset. Varnada reports a sign alone. All seven records are admin-only.

Unknown time withholds elapsed-time and Lagna-dependent results. For approximate
times the shared birth window spans fifteen minutes on either side. A change
of sunrise invalidates the elapsed-time origin, and a sunset crossing also
withholds Saturn's segment. The Lagna must pass the core D1 stability check.
Avastha witnesses that differ among the sampled charts are individually unknown.
Solar offsets for an unknown birth time use the local-noon working Sun after
checking its sign across the local date.

The study projection selects the matched Deeptadi and Jagradadi text from the
EN/KN/HI KB tables. Baladi's generic text requires separate approval of
`vedic.states.baladi`. Its rule has no explicit visibility or tradition tag;
the engine labels it approval-gated and classical from its BPHS source.

#### KB additions

Proposed defaults (`approval: draft`) would explicitly limit avasthas to the
seven classical grahas, adopt the strength chart's directed relationships,
select the existing apparent upper-limb sunrise, and define a vighati as
24 seconds. The added tables supply no approved reading IDs. The defaults
record an empty approval list; Baladi approval comes from the caller.

### Western natal auxiliary points

The admin natal chart records the tropical mean ascending node and its opposite, the descending node. Both share the mean node's longitude speed. Each point uses the natal birth-time window to check sign and house independently. Exact longitudes require known or exact time and a stable sign.

The Part of Fortune uses the geometric altitude of the Sun's centre at the observer. By day it is Ascendant + Moon − Sun, and by night Ascendant + Sun − Moon, wrapped to a full circle. An uncertain Ascendant, missing solar geometry, or a change of sect inside the window withholds Fortune. The Western polar whole-sign fallback can supply the house frame where stable. Chiron requires a geocentric tropical ephemeris position. The offline Swiss adapter reports it unavailable.

#### KB additions

Proposed conventions (`approval: draft`) appear under each point's `convention.defaults`. Use the mean node only, count altitude exactly zero as day, and assume sea level unless observer elevation is supplied in metres. Exclude auxiliary points from aspects, patterns, synastry and composite calculations. The KB has gated R3 copy for these points. Natal sign and house readings still need authored entries. Public point copy requires R3, a computed witness and approval of its individual rule.

### Western solar arc directions and returns

For solar arc directions, one ephemeris day after birth represents one tropical year of life (365.2425 days). The progressed Sun's advance is added to each proven natal planet longitude. The transit solver dates entry, exactitude and exit against natal planets for the five major aspects using the flat one-degree KB solar-arc orb. A clipped boundary is left open. Applying and separating refer to the beginning of the requested window.

Solar and Mars returns use exact tropical longitude recurrence. The solver follows continuous longitude through zero, separates direct and retrograde passes at stations, and bisects crossings to a tolerance of one hundred-millionth of a day. A target year selects the solar crossing nearest that birth anniversary. Without a target year the list includes all solar returns in the window and the chart describes the first. Each Mars crossing is listed separately. The initial natal instant is excluded. Both techniques require known or exact birth time and proven natal longitudes, with a search window of at most one hundred tropical years.

At an explicit return location, the chart uses the requested natal house system and its Western polar fallback. It compares the return Ascendant, MC and Sun house to their natal values. Without coordinates, the chart contains planetary positions alone. Public copy requires individual rule approval, and directions additionally require R3.

#### KB additions

Draft conventions (`approval: draft`) limit directions to natal planets as movers and targets and exclude angles and per-planet arc readings. Returns use exact crossings without an orb. Return locations must be supplied explicitly for houses and angles. Moon returns are outside this slice.

### Western personal horoscopes

The viewer’s IANA zone determines the civil day, Monday–Sunday week or calendar month containing the selected date. The window includes its opening instant and excludes the next period’s opening instant. The local start and end fields are inclusive dates. A daylight-saving transition can change the elapsed duration.

Daily items include exact contacts from the Moon, Sun, Mercury, Venus and Mars. Slower movers appear in the chapter list for the portion of each in-orb pass that overlaps the day. Weekly items include Sun through Mars contacts, solar and Mars returns, and Mercury, Venus and Mars stations within one degree of a natal planet. Monthly readings group slow-mover passes into series and keep Sun through Mars contacts as individual items. The independent Swiss scan explains the changes to Asha’s part 27 reference cases.

| Viewer date and period | Change to expected contacts |
|---|---|
| 9 March 2025, day | Adding fast movers includes the Sun–Neptune sextile in Kolkata and the Venus–Mercury conjunction in Los Angeles. |
| 11 March 2025, week | The Monday opening includes the Sun–Moon square and Venus–Mercury conjunction on 10 March. Mercury stations near natal Mercury on 15 March. |
| 1 September 2050, week | The Monday opening includes Sun opposite Ascendant on 29 August, Venus trine Moon on 30 August, and Mercury opposite Venus and Sun conjunct Jupiter on 31 August. |
| March 2025, month | The closing boundary advances to 1 April. The additional day contains no further slow-mover exacts. |

Each exact has a local timestamp with its UTC offset. When natal cusps are available, the engine records the transiting Moon’s natal house and selects area keys from the transiting mover’s occupied house. Repeated passes retain their individual timestamps, lunar houses and areas. Without cusps, areas come from the KB planet fallback. Public copy uses approved reading and point labels. The highest-ranked published line supplies the tone.

Unknown birth times use noon positions and widen each contact orb by the target’s full-day arc. The natal Moon requires a stable sign throughout the birth date. Angles and houses are withheld. Each approximate pass supplies its in-orb interval, with the approved birth-time note available alongside the projected readings.

#### KB additions

Four conventions await a KB lock (`approval: draft`): Monday starts the week, the station threshold is one degree, unknown birth time withholds the transiting Moon (for Jyoti’s review), and the daily chapter reports slow-mover in-orb overlap. Station facts remain internal pending approved copy.

### Western monthly series and lunations

Each Jupiter through Pluto series groups contacts by mover, natal target and major aspect. Its outer dates cover the first through last pass. Each pass retains its own in-orb interval so a retrograde return can have a gap and a later exact. A clipped endpoint records the calendar boundary. Peak dates include the opening instant and exclude the next month’s opening instant. All local dates use the viewer’s zone. Unknown-time series use the 32a noon-chart orb and withhold exact peaks.

The engine solves tropical Moon–Sun elongation at conjunction and opposition, then measures the lunar longitude against eligible natal targets. The eclipse flag measures distance from the nearer end of the mean nodal axis. It indicates proximity only. The conjunction rule ID identifies the natal contact. The event and flag are internal.

For known or exact birth times the secondary Moon uses part 17’s day-for-a-year mapping, proven natal cusps and one-degree major aspects to natal planets. Its two snapshots use the opening and closing boundaries. Changes and exact aspects belong to the half-open month. The solar return theme uses the part 26 recurrence. Its Sun house requires an explicit return location. The theme retains the date if that location is unavailable.

#### KB additions

Four month defaults are recorded with `approval: draft`. A lunation may be up to three degrees from its natal target. The eclipse indicator uses fifteen degrees from either mean node. Jupiter through Pluto supply series, while Sun through Mars supply dated contacts. The progressed Moon line follows the part 17 conventions.

### Western horoscope line selection

The engine keeps the calculated items, slow-transit passes and lunations for inspection. It ranks contacts to the natal Sun, Moon, Rising, Midheaven and the classical domicile ruler of a proven Rising sign first. Mercury, Venus and Mars follow, then Jupiter and Saturn, then the outer planets. A Jupiter-through-Pluto contact to a natal outer planet stays internal. Ties use the conventional slow-to-fast mover order, then a proven exact before an in-orb interval, then the contact ID. Solar and Mars returns take the place of the corresponding self-conjunction when a return is present.

The first contact for each natal target can become a line. The daily cap is two lines. The weekly and monthly caps are three. Other ranked candidates are available in admin `alsoPassing`. Monthly series retain each pass’s local start, peaks and end together on one line. A station or lunation can still be inspected in the underlying facts.

Public selection applies locale and approval checks before grouping. Each named contact needs the approved caption template, mover, aspect verb, and natal target. Rising uses its display label. The reading uses the approved transit pair when available, with the approved generic aspect reading as fallback. Daily lines can also show the Moon’s proven natal house and each local exact time using approved labels. A sentence shared by multiple contacts appears once per period.

The first published line sets the tone. Support gives Supportive. Caution gives Take care for a personal planet or angle and Steady elsewhere. Neutral and context give Steady. For Saturn through Pluto in conjunction, square or opposition to a luminary or angle, the tone is capped at Steady on supportive evidence.

#### KB additions

The chart-ruler convention, target and tie-break order, period caps and headline tone policy are product defaults (`approval: draft`). The headline rule supersedes the vote in the current composition table for this projection. Lunations still need approved consumer readings.

### Vedic Vimshottari date windows

Windows include the opening instant and exclude the closing instant. Each period is clipped to that interval. Changes at the same instant are ordered Maha, Antar, then Pratyantar. A changing birth Moon nakshatra withholds the timeline. Tier A carries exact dates. Tiers B and C retain Maha and Antar names and report a month for each clipped edge only when timelines calculated at both birth-interval endpoints agree in the viewer's zone. A transition must fall inside the window at both endpoints to receive a month label.

Focus uses the active lord's stable occupied and owned houses. Tier C uses the Moon frame, as do other tiers when the rising sign changes. A changing Moon sign withholds Moon-frame areas. The area keys come from the transit qualifier table. Public projection uses catalogue area names and approved period readings in the selected language.

#### KB additions

Proposed window conventions (`approval: draft`) use occupancy alone for nodes, use the catalogue's default Julian year of 365.25 days, stop after the first 120-year cycle, leave areas within each house unranked, and assign no tone.

### Vedic Today

The timing city supplies the IANA civil date and horizon. The engine uses its local sunrise for the weekday, tithi and headline segment. On a date without sunrise, it uses local noon for the headline and the instantaneous tithi, and withholds the sunrise weekday. Each segment starts at midnight or at a solved Lahiri Moon sign or nakshatra crossing, and ends at the next boundary. The closing midnight belongs to the next civil day.

Chandra uses the inclusive count from the stable natal Moon sign and the corresponding Moon transit rule. Eligible vedha blockers neutralise support. Supportive Tara can soften the eighth-sign Chandra caution. Tara requires a stable natal star. The engine evaluates simultaneous transit occupancy at sunrise or its noon fallback in the headline segment and at the midpoint of other segments. Raw Raman/Santhanam SAV can add support from 28 bindus when the confidence matrix allows it and all contributor signs and Lagna are stable. Missing testimony casts no adverse vote. Tier C uses Chandra, stable Tara and tithi only.

The home daily resolution table combines the two classical testimonies and the modern SAV modifier. Tithi class, natal occupants of the transit Moon sign and eligible Antar owned-area focus supply context. The latter requires an active, stable Antar lord that owns or fully aspects the transit Moon sign. The public projection returns local segment times, the selected public catalogue copy variant (one by default), and text from approved matched rules. Raw counts, evidence and lordship stay in the engine facts.

#### KB additions

Three product defaults await a KB lock (`approval: draft`). Moon sign and star crossings partition the date and a change in resolved tone marks a split. Janma fixes the segment at Steady even when a neutral Tara vote plus SAV could otherwise produce Supportive. The tithi classes repeat in the order Nanda, Bhadra, Jaya, Rikta and Purna, indexed by the one-based tithi number minus one modulo five.

### Vedic Today windows

The timing city's daylight supplies the candidate ranges. The selector skips Abhijit on Wednesdays and subtracts Rahu Kaal, Yamaganda, Gulika and every Vishti overlap before comparing the remaining spans. At least fifteen continuous minutes must remain. Candidate kind takes priority, followed by duration and then the earlier opening instant. Vishti is resolved independently across the entire local date, including before sunrise and during polar day or night.

The Moon segment at the chosen opening supplies Chandra, Tara, star group and Antar focus for activity selection. Days without a qualifying window use the headline segment. Matched focus areas lead, followed by the star preferences and the day's tithi preference. Chandrashtama, Janma, adverse Tara or Rikta move matched travel and starting-work suggestions to the easy list. Tomorrow's copy uses the next civil day's headline tone first, then a Sun, Mercury, Venus or Mars ingress or station. A quiet day has no tomorrow line.

#### KB additions

Four product conventions await a KB lock (`approval: draft`).

- Supportive hora uses Jupiter, Venus, Mercury and Moon. Functional-benefic personalisation is reserved for the later admin calculation.
- Amrit, Shubh and Labh use the daytime choghadiya labels.
- Windows must lie inside the timing city's civil date.
- An empty selection returns `bestTime: null` and the public no-window message.

### Vedic week

The timing city's IANA calendar supplies the seven dates and the following Monday's exclusive midnight. The strip reuses each date's Vedic Today segments. The fast-mover table samples Sun, Mercury, Venus and Mars at the same local sunrise or polar noon as the daily headline. Each sample uses the stable natal Moon and the KB's forward vedha pairs and exemptions. An unstable natal Moon withholds house and stance. Dated ingresses and stations remain astronomical events.

A dated Maha or Antar transition from the dasha window takes headline priority. Otherwise, the engine compares effective stances on either side of each classical graha's ingress, including changes caused by a blocker. The earliest change wins. Sun, Mercury, Venus and Mars resolve simultaneous changes in that order. A station alone can appear in highlights while the headline indicates continuity. Each highlight uses the timing city's local date.

#### KB additions

The following product defaults are recorded with `approval: draft`.

- Monday starts the week and Sunday closes it.
- The strip keeps the daily headline tone and marks split days. Each segment retains its original tone.
- The first area from the opening Antar focus guides best-day selection. Use the headline segment when its focus matches, then the first matching segment, then the daily headline tone. Rank Supportive, Steady and Take care in that order and break ties by earlier date. Without an available focus, use the daily tones. The go-gently date uses the first Chandrashtama segment in the week, then the first Take care day, and otherwise stays empty.
- The product caps dated highlights at five. Tier C keeps the Moon-based strip and shows the add-birth-time flag.

### Vedic month

The timing city's calendar supplies two local midnights. The closing midnight belongs to the following month. The Sun, Mars, Mercury and Venus each have one testimony from the stable natal Moon. The engine divides elapsed time at every classical graha's sign ingress, so changes in vedha can split a stay even while the mover remains in the same house. A house must occupy more than half the full month. A stance must occupy more than half the time in that house. Withheld time remains in both applicable denominators. Ties and blocked favourable testimony give neutral results.

The Sun and at least two agreeing fast movers produce Supportive or Take care. Other combinations produce Steady. Sankranti records the local date and the Sun's incoming Moon-relative house. The three coming-up items are distinct dated events in calendar order. On a shared date, sankranti precedes other ingresses, stations and Antar changes. The theme retains part 28's clipped dates or month-resolution bounds.

Jupiter and Saturn provide separate background intervals. During Sade Sati, natal Saturn's own or exalted sign can support the reading and its debilitation can qualify it as demanding. Other signs use Saturn's directed compound friendship with the sign lord. Only a stable condition with approved copy supplies a nuance. Saturn-sign SAV of at least 28, Saturn BAV of at least four, or Saturn's Lagna-lord or Yogakaraka role can add support. The SAV qualification is modern. A stable, functionally Benefic or Yogakaraka Antar can add a timing qualifier. Tier C withholds Lagna-dependent qualifiers.

#### KB additions

The following conventions await a KB lock (`approval: draft`).

- Use the timing city's calendar month, including offset changes within it.
- Treat Ardhashtama and Ashtama as classical. The monthly Kantaka label for the seventh and tenth places is modern/popular.
- Only Tier A supplies Pratyantar. Coarser boundary dates stay at their available resolution and cannot create a dated coming-up item.
- Assess functional benefit against the registered Lagna polarity and part 28's stable owned houses. A Moon-frame fallback supplies no functional-benefic timing qualifier.
- For the catalogue's sustain and improve sentences, compare the opening and closing fast-mover testimony. Use sustain when an initially supportive tone eases, and improve when the closing tone becomes supportive. This copy choice has no monthly vote.

### Vedic transit area watches

For each requested life area, the engine binds the catalogue's whole-sign houses and the natal sign of each house lord separately from the Moon and the Lagna. Occupation or a full graha aspect can establish contact. Either known target can establish a hit when the other is uncertain. A changing natal reference withholds that frame. Tier C uses the stable Moon alone.

The area predicates run for one graha, reference and interval at a time. Moon-house testimony uses the Moon rule and its forward vedha exemptions. A blocked favourable house supplies neutral effective testimony and a challenge chip. Qualifying BAV can independently supply support on the same date. The Lagna is a secondary area reference and carries the Moon stance when available. An explicitly requested inverse vedha lists potential relief sources in the internal evidence. The public projection uses approved area-watch and double-transit sentences in the requested language.

Jupiter and Saturn must simultaneously reach the same bound house or its lord to establish a double transit. Its interval records the geometric contact separately from its pace. A pace-qualified contact can supply support. SAV of at least 28 in the moving Jupiter or Saturn sign is a separate modern support qualifier. BAV, SAV and the pace qualification require stable contributors including Lagna. Sade Sati, Ardhashtama and Ashtama use classical Moon distances. The gentler Kantaka background for the seventh and tenth places uses the modern/popular tag.

#### KB additions

Three conventions are recorded as drafts (`approval: draft`).

- The natal Moon sets the stance first. Lagna supplies secondary context.
- Double-transit pace follows `transit.double.pace_supported`. Both movers must meet the pipeline's SAV and own-BAV thresholds for a pace-qualified chip.
- Intervals include their opening instant and exclude their closing instant. Each record is clipped to the requested window, and adjacent intervals with identical evidence are joined.

### Dated transit contacts and kakshya

A natal contact lasts while a mover occupies the sign of a stable natal graha. The active-period link intersects that contact with the Vimshottari window. At approximate birth times, the intersection uses the span common to the birth-time candidates. Month labels are for display. Only Tier A includes Pratyantar. Simultaneous levels for the same mover and natal target share a single interval. The Moon supplies the primary reference. A stable Lagna can supply a secondary reference when the Moon sign is uncertain. Tier C withholds these three lists and retains the existing Moon watches.

For Saturn and Jupiter the engine follows each 225-arcminute boundary in either direction and looks up the current contributor in the unreduced natal BAV. A missing or unstable contributor withholds its subdivision. The public projection admits approved area-specific copy for a natal contact, a Maha or Antar contact, or a positive contributor mark.

#### KB additions

The engine records these proposed conventions in its defaults (`approval: draft`).

- Each dasha level needs at least one elapsed day of overlap inside the requested window before coincident levels are combined.
- Kakshya timings and contributor names stay admin-only. A positive bit can enable the existing generic support sentence.
- Rahu and Ketu can participate in sign contacts. They have no individual BAV rows for kakshya.

### Period signals

The interpretation package adapts engine results to dated, internal evidence. A reading ID can be absent for a timed event without a reading. Each adapter reports only tones supplied by its system. Week has daily tones and no overall Vedic tone. Pythagorean cycles supply light context with the localized Steady convention. The caller supplies the UTC coverage of the numerology query. The adapters make no headline choice.

The output matrix controls birth-time dependencies. Withheld factors yield no signal. A stable Moon sign or birth star can supply daily evidence for Dev. A dasha bound known to calendar-month precision yields a reporting envelope clipped to the query, with month resolution recorded in the evidence. Only source exact events have an exact instant. Western passes retain their separate windows.

#### KB additions

Draft conventions for review (`approval: draft`).

- Period lords supply the base, slow transits the chapter, ingresses, stations and exact contacts the trigger, daily Moon and birth-star factors the daily layer, and personal cycles the light layer.
- The personal anchor follows the factor or the contacted natal point. Solar and lunar timing windows use the luminary anchor. Area evidence from the rising frame uses the lagna-lord anchor.
- Pythagorean personal cycles prefer the number-specific reading when present and keep the generic cycle ID as a fallback.

### Period composer

The composer consumes the adapters’ signals and preserves the tones supplied by each system. Callers pass the viewer’s IANA time zone for local dates, the confidence tier for the birth-time invitation, and the database-approved rule IDs for individual reading text. UTC is the deterministic fallback zone. Timing and weekly recommendations come from the corresponding engine outputs. A strip date without a supplied tone stays empty. The public projection contains the localized reading. The separate admin record links each line to its source signals and copy history.

#### KB additions

Draft product defaults (`approval: draft`).

- A shared area needs independent factors from different systems for agreement. Opposing directions call for gentle conflict copy. Without agreement the Vedic system leads, followed by Western. A weekly dasha boundary and fresh daily signals receive period-specific preference. Numerology supplies supporting context.
- Rank by period layer, personal anchor, distance to the requested date, independent corroboration, date and stable identity. The day, week and month highlight limits are three, five and four respectively. Monthly summaries cover up to three areas.
- Rotate by 32-bit FNV-1a over the UTF-8 JSON tuple of person, date and message key. Try the next unused variant in the seven-day history. Quiet days can also draw on the public routine and pace suggestions. For a required family with every eligible wording used, reuse the least recently displayed variant. A daily chapter can refer to its earlier introduction during the same seven-day span.
- “Your day”, “Your week” and “Your month” belong to the UI localization catalogue.
