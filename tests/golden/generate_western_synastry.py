"""Offline independent cross-chart scan using tropical Moshier positions."""
from datetime import datetime
from pathlib import Path
import json
from zoneinfo import ZoneInfo

import swisseph as swe

from generate_vedic import FIXTURES
from generate_western import PLANETS

ASPECTS = [('conjunction', 0, 6), ('sextile', 60, 3), ('square', 90, 5),
           ('trine', 120, 5), ('opposition', 180, 6), ('quincunx', 150, 2)]
WIDENING = dict(sun=2, moon=2, mercury=1, venus=1, mars=1, jupiter=.5, saturn=.5)


def chart(date, time, _, lat, lon):
    civil = datetime.fromisoformat(date+'T'+time).replace(tzinfo=ZoneInfo('Asia/Kolkata'))
    jd = 2440587.5 + civil.timestamp()/86400

    def sample(t):
        points = {}
        for planet in PLANETS:
            pos, flag = swe.calc_ut(t, getattr(swe, planet.upper()), swe.FLG_MOSEPH)
            assert flag & swe.FLG_MOSEPH
            points[planet] = pos[0]
        cusps, angles = swe.houses_ex(t, lat, lon, b'P')
        points.update(asc=angles[0], mc=angles[1])
        return points, cusps

    points, cusps = sample(jd)
    samples = [sample(jd+s/86400)[0] for s in range(-120, 121, 10)]
    return {p: x for p, x in points.items() if all(row[p]//30 == x//30 for row in samples)}, cusps


def overlays(points, cusps):
    return {p: next(i+1 for i, c in enumerate(cusps)
                    if (points[p]-c) % 360 < (cusps[(i+1) % 12]-c) % 360)
            for p in PLANETS if p in points}


def pair(a, b, charts):
    left, ca = charts[a]
    right, cb = charts[b]
    contacts = []
    for p, x in left.items():
        for q, y in right.items():
            sep = abs((x-y+180) % 360-180)
            for aspect, angle, base in ASPECTS:
                orb = base if aspect == 'quincunx' else base+max(WIDENING.get(p, 0), WIDENING.get(q, 0))
                deviation = abs(sep-angle)
                if deviation <= orb:
                    contacts.append([p, q, aspect, round(deviation, 6), orb])
                    break
    return dict(a=a, b=b, contacts=contacts, aInB=overlays(left, cb), bInA=overlays(right, ca))


if __name__ == '__main__':
    charts = {name: chart(*args) for name, *args in FIXTURES}
    data = dict(source='pyswisseph '+swe.version+' / Moshier tropical / Placidus / known time',
                pairs=[pair(a, b, charts) for a, b in [('Asha','Ravi'), ('Meera','Kabir'), ('Dev','Asha')]])
    Path(__file__).with_name('western-synastry.json').write_text(json.dumps(data, indent=2)+'\n')
