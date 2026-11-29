"""Independent exact-contact reference for Asha using tropical Moshier and civil midnights."""
import json
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe

HERE = Path(__file__).parent
MOVERS = {'day':['moon','sun','mercury','venus','mars'], 'week':['sun','mercury','venus','mars'],
          'month':['jupiter','saturn','uranus','neptune','pluto']}
ASPECTS = {'conjunction':[0], 'sextile':[-60,60], 'square':[-90,90],
           'trine':[-120,120], 'opposition':[180]}


def scan(chart, period, civil, zone):
    zoneinfo = ZoneInfo(zone)
    first = date.fromisoformat(civil)
    if period == 'week':
        first -= timedelta(days=first.weekday())
    elif period == 'month':
        first = first.replace(day=1)
    next_day = ((first + timedelta(days=32)).replace(day=1) if period == 'month'
                else first + timedelta(days=7 if period == 'week' else 1))
    def midnight(day):
        return datetime.combine(day, time(), zoneinfo).timestamp()/86400 + 2440587.5
    start = midnight(first)
    end = midnight(next_day)
    groups = defaultdict(list)
    observed = []
    targets = {p:v['longitude'] for p,v in chart['positions'].items()}
    targets.update({p:chart['houses']['P'][p] for p in ('asc','mc')})
    for mover in MOVERS[period]:
        body = getattr(swe,mover.upper())
        def lon(t):
            return swe.calc_ut(t,body,swe.FLG_MOSEPH)[0][0]
        a = start
        x = lon(a)
        while a < end:
            b = min(end,a+1/48)
            y = lon(b)
            if period == 'week' and mover in ('mercury', 'venus', 'mars'):
                def speed(t):
                    return swe.calc_ut(t, body, swe.FLG_MOSEPH | swe.FLG_SPEED)[0][3]
                if speed(a) * speed(b) < 0:
                    lo, hi = a, b
                    while hi-lo > 1e-8:
                        mid = (lo+hi)/2
                        if speed(mid)*speed(a)>0:
                            lo = mid
                        else:
                            hi = mid
                    at = (lo+hi)/2
                    for target, n in chart['positions'].items():
                        if abs((lon(at)-n['longitude']+180)%360-180) <= 1:
                            local = datetime.fromtimestamp((at-2440587.5)*86400,zoneinfo)
                            groups[f'{mover}/{target}/station'].append(local.date().isoformat())
            for target,n in targets.items():
                for aspect,angles in ASPECTS.items():
                    for angle in angles:
                        def deviation(v):
                            return (v-n-angle+180)%360-180
                        left,right = deviation(x),deviation(y)
                        if left*right > 0 or abs(left-right)>180 or right==0:
                            continue
                        lo,hi = a,b
                        if left==0:
                            hi=lo
                        while hi-lo>1e-8:
                            mid=(lo+hi)/2
                            if deviation(lon(mid))*left>0:
                                lo=mid
                            else:
                                hi=mid
                        local=datetime.fromtimestamp(((lo+hi)/2-2440587.5)*86400,zoneinfo).date().isoformat()
                        groups[f'{mover}/{target}/{aspect}'].append(local)
                        if period == 'day' and mover == 'moon':
                            at = (lo+hi)/2
                            cusps = chart['houses']['P']['cusps']
                            house = next(i+1 for i,cusp in enumerate(cusps)
                                         if (lon(at)-cusp)%360 < (cusps[(i+1)%12]-cusp)%360)
                            observed.append(dict(key=f'{mover}/{target}/{aspect}', moonHouse=house,
                                exactLocal=datetime.fromtimestamp((at-2440587.5)*86400,zoneinfo).isoformat()))

                        if period=='week' and mover==target and mover in ('sun','mars') and aspect=='conjunction':
                            groups[f'{mover}/{target}/return'].append(local)
            a,x=b,y
    return dict(period=period,localDate=civil,viewerTimeZone=zone,contacts=dict(sorted(groups.items())), moonExacts=observed,
                localStart=first.isoformat(), localEnd=(next_day-timedelta(days=1)).isoformat(),
                startUtc=datetime.combine(first,time(),zoneinfo).astimezone(timezone.utc).isoformat(),
                endUtc=datetime.combine(next_day,time(),zoneinfo).astimezone(timezone.utc).isoformat())


def main():
    chart=json.loads((HERE/'western.json').read_text())['charts'][0]
    cases=[scan(chart,p,d,z) for p,d,z in [
        ('day','2025-03-09','Asia/Kolkata'),('day','2025-03-09','America/Los_Angeles'),
        ('week','2025-03-11','Asia/Kolkata'),('week','2050-09-01','Asia/Kolkata'),
        ('month','2025-03-01','America/Los_Angeles'),('week','2025-04-01','America/Los_Angeles')]]
    (HERE/'western-horoscope.json').write_text(json.dumps(dict(source=f'pyswisseph {swe.version} / tropical Moshier',cases=cases),indent=2)+'\n')


if __name__ == '__main__':
    main()
