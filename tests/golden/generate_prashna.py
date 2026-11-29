"""Synthetic accepted question charts, independent Moshier positions and aspect arithmetic."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
from functools import lru_cache
from zoneinfo import ZoneInfo
import swisseph as swe

HERE = Path(__file__).parent
PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn']
RULERS = ['mars','venus','mercury','moon','sun','mercury','venus','mars','jupiter','saturn','saturn','jupiter']
ORB = dict(zip(PLANETS, [15,12,7,7,8,9,9]))
FLAGS = swe.FLG_MOSEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED
SITES = [('Asha',12.97,77.59),('Ravi',12.30,76.64),('Meera',28.61,77.21),
         ('Kabir',19.08,72.88),('Dev',13.08,80.27)]
ROUTES = [('job',10),('marriage',7),('property',4),('travel-short',3),
          ('travel-long',9),('lost-item',4),('exam',5),('return-person',7)]


def review_time(jd, pairs):
    """Independent 15-minute ephemeris sweep of stations and exact contacts."""
    @lru_cache(maxsize=None)
    def position(g, t):
        x = swe.calc_ut(jd + t, PLANETS.index(g), FLAGS)[0]
        return x[0], x[3]

    def error(a, b, ray, t):
        return (position(b,t)[0] - position(a,t)[0] - ray + 180) % 360 - 180

    def crossings(a, b, ray, lo, hi):
        x, y = error(a,b,ray,lo), error(a,b,ray,hi)
        if x*y > 0 or abs(x-y) > 180:
            return None
        for _ in range(30):
            mid = (lo+hi)/2
            if x*error(a,b,ray,mid) <= 0:
                hi = mid
            else:
                lo = mid
        return hi

    dates = []
    for a,b,state in pairs:
        if state != 'applying':
            continue
        ray = 30*((int(position(b,0)[0]//30) - int(position(a,0)[0]//30))%12)
        for step in range(7*96):
            lo, hi = step/96, (step+1)/96
            t = crossings(a,b,ray,lo,hi)
            end = hi if t is None else t
            if any(position(g,lo)[1]*position(g,end)[1]<=0 for g in (a,b)):
                break
            if any(crossings(actor,third,r,lo,end) is not None
                   for actor in (a,b) for third in PLANETS if third not in (a,b)
                   for r in (0,60,90,120,180,240,270,300)):
                break
            if t is not None:
                dates.append(jd+t)
                break
    if dates:
        return datetime.fromtimestamp((min(dates)-2440587.5)*86400,timezone.utc)
    return None


def generate():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    examples = []
    for i in range(730):
        name, lat, lon = SITES[i % len(SITES)]
        route, house = ROUTES[i % len(ROUTES)]
        instant = datetime(2026,1,1,4,30,tzinfo=timezone.utc) + timedelta(days=i,hours=i%11)
        jd = instant.timestamp()/86400 + 2440587.5
        asc = swe.houses_ex(jd,lat,lon,b'W',swe.FLG_SIDEREAL)[1][0]
        positions = {g:swe.calc_ut(jd,k,FLAGS)[0] for k,g in enumerate(PLANETS)}
        rising = int(asc//30)
        lord, target = RULERS[rising], RULERS[(rising+house-1)%12]
        reasons, pairs = set(), []
        for source in dict.fromkeys([lord,'moon']):
            if source == target:
                continue
            a,b = positions[source],positions[target]
            ray = 30*((int(b[0]//30)-int(a[0]//30))%12)
            angle = min(ray,360-ray)
            residual = (b[0]-a[0]-ray+180)%360-180
            state = None
            if angle in (0,60,90,120,180) and abs(residual)<=(ORB[source]+ORB[target])/2:
                state = 'applying' if residual*(b[3]-a[3])<0 else 'separating'
                if state=='applying':
                    direction = 'friction' if angle in (90,180) else 'support'
                    reasons.add(('querent' if source==lord else 'moon')+'-'+direction)
            pairs.append([source,target,state])
        if route=='lost-item' and int(positions[target][0]//30)==rising:
            reasons.add('recovery-context')
        plus = any(r.endswith(('support','context')) for r in reasons)
        minus = any(r.endswith('friction') for r in reasons)
        leaning = ('mixed' if minus else 'leans-toward') if plus else ('leans-against' if minus else 'unclear')
        if i>=16 and leaning in {r["leaning"] for r in examples}:
            continue
        solved = review_time(jd,pairs) if plus != minus else None
        examples.append(dict(name=name,latitude=lat,longitude=lon,utc=instant.isoformat().replace('+00:00','Z'),
                             route=route,primary=house,lagna=rising+1,lord=lord,target=target,pairs=pairs,leaning=leaning,solved=solved.isoformat() if solved else None,
                             reviewDate=solved.astimezone(ZoneInfo("Asia/Kolkata")).date().isoformat() if solved else None))
        if i>=15 and len({r["leaning"] for r in examples})==4:
            break
    assert len({r['leaning'] for r in examples})==4
    return dict(source='pyswisseph '+swe.version+' / Moshier / Lahiri / whole sign',examples=examples)


if __name__=='__main__':
    (HERE/'prashna.json').write_text(json.dumps(generate(),indent=2)+'\n')
