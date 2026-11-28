"""Check the two held KRS gates and their longitude-only reference cases."""
from collections import Counter
from fractions import Fraction
import re

METHODS = ('opposite-star', 'kendra-pillars', 'hemmed-star', 'dasha-star-activation',
           'star-lord-delivery', 'navamsha-star', 'yogatara-proximity', 'cluster-star',
           'sound-house-activation', 'rahu-stars')
GATES = {'krs-nakshatra', 'bhrigu-nandi-nadi'}
DATE = re.compile(r'\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b', re.I)
BANNED = re.compile(r'\b(?:guarantee\w*|always\s+will|death|disease\w*|accident\w*|gems?|ratna\w*|donat\w*)\b|%', re.I)


def validate(rules, read, require, root):
    stars = [s['id'] for s in read('vedic/nakshatras/catalog.yaml')['nakshatras']]
    star_ids = {'vedic.nakshatras-krs.' + s for s in stars}
    method_ids = {'vedic.nakshatras-krs-methods.' + s for s in METHODS}
    reference = 'nadi.krs-nandi-nadi.planet-reference'
    expected = star_ids | method_ids | {reference}
    held = {rid for rid, r in rules.items() if r.get('feature_gate') in GATES}
    require(expected == held == set(read('governance/review/identifiers.yaml')['krs_batch_1'])
            and len(held) == 38, 'KB-64 inventory')
    gates = read('shared/conventions/profiles.yaml')['calculation_profiles']
    require(all(gates[g]['enabled'] is False for g in GATES), 'KRS gates must remain disabled')
    preview = star_ids | {'vedic.nakshatras-krs-methods.' + s for s in METHODS[:4]}
    for rid in expected:
        r = rules[rid]
        require((r['approval'], r['status'], r['visibility'], r['remedy'], r['evidence']['direction'])
                == ('draft', 'held', 'admin-only', None, 'context'), rid)
        require(r['feature_gate'] == ('bhrigu-nandi-nadi' if rid == reference else 'krs-nakshatra')
                and r['doctrine_profile'] == 'krs-nakshatra-lens-v1', rid)
        require(r['native_review'] == {'kn':'pending','hi':'pending'}, rid)
        require(all(s['book'] and s['edition'] and s['other_locator'] and s['verification']=='locator_medium'
                    for s in r['sources']) and '://' not in str(r), rid+' locator')
        require(('user_text' in r) == (rid in preview), rid+' preview eligibility')
        if rid in preview:
            require(set(r['user_text']) == {'en','kn','hi'} and
                    all(not BANNED.search(s) for s in r['user_text'].values()), rid+' preview')
        if rid in star_ids:
            require(r['krs']['to_verify'] is True and 0 <= r['krs']['yogatara_sidereal_deg'] < 360, rid)
        path = root/r['system']/r['topic']/(rid.split('.')[-1]+'.yaml')
        require(not DATE.search(path.read_text()), str(path))
    fixture = 'examples/krs-nakshatra-reference.yaml'
    require(not DATE.search((root/fixture).read_text()) and not DATE.search((root/'governance/validation/krs_lens.py').read_text()), fixture)
    facts = read('shared/fact-dictionary/catalog.yaml')['facts']
    keys = {key for key, spec in facts.items() if spec['producer'] == 'vedic.krs-lens'}
    require(len(keys) == 40 and all(facts[key]['dependencies'] and facts[key]['unknown_if'] for key in keys),
            'KRS derived fact registry')
    require('unknown birth time' in facts['krs.sound_house_activation.active']['unknown_if'], 'Lagna suppression')
    cases = read(fixture)['cases']
    require(set(cases) == {'Asha','Ravi','Meera','Kabir','Dev'}, fixture)
    def index(lon):
        return int((Fraction(str(lon)) % 360) * 27 // 360)
    def star(lon):
        return stars[index(lon)]
    a,r,m,k,d = (cases[name] for name in ('Asha','Ravi','Meera','Kabir','Dev'))
    mars = a['longitudes']['mars']
    require(star(mars) == a['star'] and star(mars+180) == a['opposite'] and
            [star(mars+x) for x in (90,180,270)] == a['pillars'], 'Asha opposite and pillars')
    def hemmed(occupied):
        return [s for i,s in enumerate(stars) if (i-1)%27 in occupied and (i+1)%27 in occupied]
    require(hemmed({index(x) for x in r['longitudes'].values()}) == r['hemmed']
            and hemmed({26,1}) == [stars[0]] and not hemmed({1}), 'hemmed neighbours')
    moon = Fraction(str(m['longitudes']['moon']))
    marker = rules['vedic.nakshatras-krs.'+m['near_yogatara']]['krs']['yogatara_sidereal_deg']
    proximity = rules['vedic.nakshatras-krs-methods.yogatara-proximity']['krs']
    require(star(moon) == m['star'] and abs(Fraction(str(marker))-moon) == Fraction(str(m['distance_deg']))
            and m['proximity'] is None and proximity['orb_deg'] is None and proximity['to_verify'] is True,
            'Meera equal span and unset orb')
    venus = k['longitudes']['venus']
    require(star(venus) == k['star'] and venus*9%360 == k['d9_deg'] and star(k['d9_deg']) == k['d9_star'], 'Kabir D9')
    counts = Counter(star(x) for x in d['longitudes'].values())
    threshold = rules['vedic.nakshatras-krs-methods.cluster-star']['krs']['minimum_grahas']
    require(threshold == 3 and [s for s,count in counts.items() if count >= threshold] == d['cluster'], 'Dev cluster')
    signs = [s['id'] for s in read('vedic/signs/catalog.yaml')['signs']]
    swati_sign = stars.index(d['sound_star'])*40//(3*30)
    require(1+(swati_sign-signs.index(d['lagna_sign']))%12 == d['sound_house'], 'Dev whole-sign house')
    require(star(360) == stars[0] and star(Fraction(40,3)) == stars[1], 'half-open boundaries')
    print('KB-64: 38 held admin rules, 31 trilingual previews and five longitude fixtures passed.')
