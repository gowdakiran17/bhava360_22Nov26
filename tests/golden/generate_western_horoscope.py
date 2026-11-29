"""Independent exact-contact reference for Asha using tropical Moshier and civil midnights."""
import json
from collections import defaultdict
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe

HERE = Path(__file__).parent
MOVERS = {'day':['moon'], 'week':['sun','mercury','venus','mars'],
          'month':['jupiter','saturn','uranus','neptune','pluto']}
ASPECTS = {'conjunction':[0], 'sextile':[-60,60], 'square':[-90,90],
           'trine':[-120,120], 'opposition':[180]}


def scan(chart, period, civil, zone):
    zoneinfo = ZoneInfo(zone)
    length = {'day':1,'week':7,'month':30}[period]
    def midnight(day):
        return datetime.combine(day, time(), zoneinfo).timestamp()/86400 + 2440587.5
    start = midnight(date.fromisoformat(civil))
    end = midnight(date.fromisoformat(civil) + timedelta(days=length))
    groups = defaultdict(list)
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
                        if period=='week' and mover==target and mover in ('sun','mars') and aspect=='conjunction':
                            groups[f'{mover}/{target}/return'].append(local)
            a,x=b,y
    return dict(period=period,localDate=civil,viewerTimeZone=zone,contacts=dict(sorted(groups.items())))


if __name__=='__main__':
    chart=json.loads((HERE/'western.json').read_text())['charts'][0]
    cases=[scan(chart,p,d,z) for p,d,z in [
        ('day','2025-03-09','Asia/Kolkata'),('day','2025-03-09','America/Los_Angeles'),
        ('week','2025-03-11','Asia/Kolkata'),('week','2050-09-01','Asia/Kolkata'),
        ('month','2025-03-01','America/Los_Angeles')]]
    (HERE/'western-horoscope.json').write_text(json.dumps(dict(source=f'pyswisseph {swe.version} / tropical Moshier',cases=cases),indent=2)+'\n')
