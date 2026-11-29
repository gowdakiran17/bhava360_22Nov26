"""Generate independent tropical Moshier references from the synthetic Asha fixture."""
import json
from datetime import datetime, timezone
from pathlib import Path

import swisseph as swe
import yaml

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED
YEAR = 365.2425
DAY = 86400


def iso(jd):
    return datetime.fromtimestamp((jd - 2440587.5) * DAY, timezone.utc).isoformat().replace("+00:00", "Z")


def longitude(t, body):
    return swe.calc_ut(t, body, FLAGS)[0][0]


def residual(angle):
    return (angle + 180) % 360 - 180


def crossings(fn, start, end, step):
    roots = []
    a = start
    x = fn(a)
    while a < end:
        b = min(a + step, end)
        y = fn(b)
        if abs(x-y) < 180 and x*y < 0:
            lo, hi = a, b
            while hi - lo > 1e-8:
                mid = (lo+hi)/2
                if x*fn(mid) > 0:
                    lo = mid
                else:
                    hi = mid
            roots.append((lo+hi)/2)
        a, x = b, y
    return roots


def main():
    asha = json.loads((HERE/'western.json').read_text())['charts'][0]
    birth = datetime.fromisoformat(asha['birthInstantUtc'].replace('Z','+00:00')).timestamp()/DAY + 2440587.5
    sun, mars = (longitude(birth, body) for body in [swe.SUN, swe.MARS])
    roots = crossings(lambda t: residual(longitude(t,swe.MARS)-mars), birth+1, birth+100*YEAR, 1)
    loop = next(roots[i:i+3] for i in range(len(roots)-2) if roots[i+2]-roots[i] < 200)
    start, end = loop[0]-185, loop[-1]+185
    solar = crossings(lambda t: residual(longitude(t,swe.SUN)-sun), start, end, 1)[0]
    lat, lon = 12.30, 76.65
    cusps, angles = swe.houses_ex(solar,lat,lon,b'P')
    house = next(i+1 for i,c in enumerate(cusps) if (sun-c)%360 < (cusps[(i+1)%12]-c)%360)
    # Direct the natal Sun to each natal planet until a complete major-aspect pass is found.
    start_arc, end_arc = birth+20*YEAR,birth+30*YEAR
    for target in ('MOON','MERCURY','VENUS','MARS','JUPITER','SATURN'):
        natal = longitude(birth,getattr(swe,target))
        for angle in (0,60,-60,90,-90,120,-120,180):
            def diff(t):
                return residual(longitude(birth+(t-birth)/YEAR,swe.SUN)-natal-angle)
            edges = [crossings(lambda t: residual(diff(t)-level),start_arc,end_arc,10) for level in (-1,0,1)]
            if all(edges):
                arc = dict(start=iso(start_arc),end=iso(end_arc),target=target.lower(),angle=angle,
                           enter=iso(edges[0][0]),exact=iso(edges[1][0]),leave=iso(edges[2][0]))
                break
        else:
            continue
        break
    kb = yaml.safe_load((ROOT/'kb/examples/western-reference.yaml').read_text())['timing']
    result = dict(source=f'pyswisseph {swe.version}, tropical Moshier',start=iso(start),end=iso(end),
                  solar=iso(solar),mars=list(map(iso,loop)),location=dict(latitude=lat,longitude=lon),
                  asc=angles[0],mc=angles[1],sunHouse=house,arc=arc,kbSolar=kb['solar_return'],kbBirth=kb['birth_jd'])
    (HERE/'western-returns.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__ == '__main__':
    main()
