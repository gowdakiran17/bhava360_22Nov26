"""Independent midpoint benchmark using the direction of the sum of unit vectors."""
from itertools import combinations
from math import atan2, cos, degrees, radians, sin
from pathlib import Path
import json
import swisseph as swe

from generate_vedic import FIXTURES
from generate_western_synastry import ASPECTS, WIDENING, chart


def pair(a, b, charts):
    points = {}
    for point, left in charts[a].items():
        if point not in charts[b]:
            continue
        right = charts[b][point]
        if abs(abs(left-right)-180) <= 1e-9:
            continue
        x, y = radians(left), radians(right)
        midpoint = degrees(atan2(sin(x)+sin(y), cos(x)+cos(y))) % 360
        points[point] = dict(longitude=midpoint, a=left, b=right)
    aspects = []
    for p, q in combinations(points, 2):
        sep = abs((points[p]['longitude']-points[q]['longitude']+180) % 360-180)
        for aspect, angle, base in ASPECTS:
            orb = base if aspect == 'quincunx' else base+max(WIDENING.get(p, 0), WIDENING.get(q, 0))
            if abs(sep-angle) <= orb:
                aspects.append([p, q, aspect, abs(sep-angle), orb])
                break
    return dict(a=a, b=b, points=points, aspects=aspects)


if __name__ == '__main__':
    charts = {name: chart(*args)[0] for name, *args in FIXTURES}
    pairs = [pair(a,b,charts) for a,b in [('Asha','Ravi'), ('Meera','Kabir'), ('Dev','Asha')]]
    data = dict(source='pyswisseph '+swe.version+' / tropical Moshier / unit-vector mean', pairs=pairs)
    Path(__file__).with_name('western-composite.json').write_text(json.dumps(data,indent=2)+'\n')
