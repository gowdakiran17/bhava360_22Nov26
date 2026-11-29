"""Offline tropical pattern benchmark, independently enumerated from Moshier longitudes."""
from datetime import datetime
from zoneinfo import ZoneInfo
from itertools import combinations
from pathlib import Path
import json
import swisseph as swe
import yaml

from generate_vedic import FIXTURES
from generate_western import PLANETS
from generate_western_synastry import chart, WIDENING

KB = Path(__file__).resolve().parents[2] / 'kb'
ORBS = yaml.safe_load((KB/'western/aspects/orbs.yaml').read_text())['natal']


def benchmark(name, *args):
    positions, _ = chart(*args)
    return dict(name=name, patterns=classify(positions))


def classify(positions):
    planets = sorted(p for p in PLANETS if p in positions)
    def edge(a, b):
        separation = abs((positions[a]-positions[b]+180) % 360-180)
        for aspect in ['trine', 'square', 'opposition', 'sextile', 'quincunx']:
            widening = 0 if aspect == 'quincunx' else max(WIDENING.get(a, 0), WIDENING.get(b, 0))
            if abs(separation-ORBS[aspect]['angle']) <= (2.5 if aspect == 'quincunx' else ORBS[aspect]['orb']+widening):
                return aspect

    patterns = []
    for members in combinations(planets, 3):
        edges = [(edge(a,b),{a,b}) for a,b in combinations(members, 2)]
        for kind, base, side in [('grand-trine','trine','trine'),('yod','sextile','quincunx'),
                                 ('t-square','opposition','square')]:
            if sorted(e or '' for e,_ in edges) != sorted([base,side,side]):
                continue
            endpoints = next(pair for e,pair in edges if e == base)
            apex = None if base == side else next(iter(set(members)-endpoints))
            patterns.append(dict(kind=kind,members=members,apex=apex))
    for index in range(12):
        members = [p for p in planets if int(positions[p]//30) == index]
        if len(members)>=3 and set(members) & {'sun','moon','mercury','venus','mars'}:
            patterns.append(dict(kind='stellium',members=members,apex=None))
    return patterns


def dev_stable_triangles():
    # Intersect the independently detected geometries across the entire local date.
    date = next(date for name, date, *_ in FIXTURES if name == 'Dev')
    midnight = datetime.fromisoformat(date).replace(tzinfo=ZoneInfo('Asia/Kolkata'))
    start = 2440587.5 + midnight.timestamp()/86400
    stable = None
    for minute in [*range(0,1440,5), 1440-1/60]:
        jd = start + minute/1440
        positions = {p:swe.calc_ut(jd, getattr(swe,p.upper()), swe.FLG_MOSEPH)[0][0] for p in PLANETS}
        keys = {(row['kind'], tuple(row['members']), row['apex']) for row in classify(positions)
                if row['kind'] not in ('stellium','yod')}
        stable = keys if stable is None else stable & keys
    return [dict(kind=k,members=m,apex=a) for k,m,a in sorted(stable)]


if __name__ == '__main__':
    data = dict(source='pyswisseph '+swe.version+' / Moshier tropical',
                charts=[benchmark(*f) for f in FIXTURES],
                devStableTriangles=dev_stable_triangles(),
                geometry=yaml.safe_load((KB/'examples/western-reference.yaml').read_text())['patterns'])
    Path(__file__).with_name('western-patterns.json').write_text(json.dumps(data,indent=2)+'\n')
