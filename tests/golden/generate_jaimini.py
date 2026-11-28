"""Generate offline references from Moshier longitudes and independent sign arithmetic."""
import json
from collections import Counter
from importlib.metadata import version
from pathlib import Path

import swisseph as swe

from generate_vedic import benchmark, FIXTURES, BODIES as ORBITS, FLAGS

HERE = Path(__file__).resolve().parent
CLASSICAL = 'sun moon mars mercury jupiter venus saturn'.split()
BODIES = CLASSICAL + ['rahu', 'ketu']
RULERS = 'mars venus mercury moon sun mercury venus mars jupiter saturn saturn jupiter'.split()


def aspects(source, target):
    return (target-source) % 12 in [(4,7,10), (2,5,8), (3,6,9)][source % 3]


def chart(fixture, strength):
    birth = benchmark(*fixture, 'known')
    lon = {g: birth['positions'][g]['longitude'] for g in BODIES}
    signs = {g: int(x//30) for g,x in lon.items()}
    population = Counter(signs.values())

    def ruler(sign):
        a = RULERS[sign]
        b = {7:'ketu', 10:'rahu'}.get(sign)
        if not b or signs[b] == sign:
            return a
        if signs[a] == sign:
            return b

        def weight(g):
            s = signs[g]
            progress = lon[g] % 30
            return (population[s], sum(signs[p] == s or aspects(signs[p],s)
                                       for p in ['jupiter','mercury',RULERS[s]]),
                    {'mars':9,'saturn':6}.get(g) == s, s%3,
                    30-progress if g in ('rahu','ketu') else progress)
        return None if weight(a)==weight(b) else max((a,b),key=weight)

    roles = {}
    for scheme in ['seven','eight']:
        scores = {g: lon[g]%30 for g in CLASSICAL}
        if scheme == 'eight':
            scores['rahu'] = 30-lon['rahu']%30
        roles[scheme] = sorted(scores,key=scores.get,reverse=True)

    def d9(x):
        return int(x*9//30)%12+1

    alts = [[],[]]
    lagna = int(birth['lagna']//30)
    for h in range(12):
        source = (lagna+h)%12
        lord = ruler(source)
        if lord is None:
            for row in alts:
                row.append(None)
            continue
        distance = (signs[lord]-source)%12 + 1
        raw = (signs[lord]+distance-1)%12
        corrected = (raw+9)%12 if raw in (source,(source+6)%12) else raw
        for row,sign in zip(alts,(corrected,raw)):
            row.append(dict(sign=sign+1,source=source+1,lord=lord))
    relationships=[]
    for ref in range(12):
        direction = -1 if signs['ketu']==ref else 1
        def occupants(offset):
            return sorted(g for g,s in signs.items() if (s-ref)*direction%12==offset-1)
        pairs=[]
        for a,b in [(2,12),(4,10),(11,3),(5,9)]:
            left,right=occupants(a),occupants(b)
            outcome = ('absent' if not left else 'unresolved' if len(left)==len(right)
                       else 'survives' if len(left)>len(right) else 'obstructed')
            pairs.append([left,right,outcome])
        special = sorted(set(occupants(3)) & {'sun','mars','saturn','rahu','ketu'})
        relationships.append(dict(targets=[s+1 for s in range(12) if aspects(ref,s)],
                                  incoming=sorted(g for g in BODIES if aspects(signs[g],ref)),
                                  pairs=pairs,special=special,reverse=direction<0))
    def total(body):
        return sum(strength[body][k] for k in ['sthana','dig','kala','cheshta','naisargika','drik'])
    # These fixtures declare known birth time, with a two-minute radius.
    window = [birth['julianDay'] + s/86400 for s in range(-120,121,5)]
    def rising_d9(jd):
        return d9(swe.houses_ex(jd,fixture[-2],fixture[-1],b'W',swe.FLG_SIDEREAL)[1][0])
    changing = len({rising_d9(jd) for jd in window})>1
    anchors = {}
    for scheme, ranked in roles.items():
        samples = set()
        for jd in window:
            positions = {g:swe.calc_ut(jd, ORBITS[g], FLAGS)[0][0] for g in ranked}
            progress = {g:30-x%30 if g=='rahu' else x%30 for g,x in positions.items()}
            leaders = [g for g,x in progress.items() if x == max(progress.values())]
            samples.add(d9(positions[ranked[0]]) if leaders == [ranked[0]] else None)
        anchors[scheme] = samples.pop() if len(samples) == 1 else None
    return dict(name=fixture[0],birthInstantUtc=birth['utc'].replace('+00:00','Z'),latitude=fixture[-2],
                longitude=fixture[-1],timeZone=birth['timeZone'],roles=roles,
                karakamsa=anchors,
                lagnamsa=None if changing else d9(birth['lagna']),padas=alts,relations=relationships,
                father=max(('sun','venus'),key=total),mother=max(('moon','mars'),key=total))


if __name__ == '__main__':
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    strengths=json.loads((HERE/'strength_yogas.json').read_text())['fixtures']
    rows=[chart(f,next(r['shadbala'] for r in strengths if r['name']==f[0])) for f in FIXTURES]
    (HERE/'jaimini.json').write_text(json.dumps(dict(source='pyswisseph '+version('pyswisseph')+' Moshier Lahiri, mean node',rows=rows),indent=2)+'\n')
