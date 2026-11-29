"""Independent tropical natal benchmark using the offline pyswisseph Moshier backend."""
from datetime import datetime, timezone
import json
from pathlib import Path
from zoneinfo import ZoneInfo
import swisseph as swe
import yaml
from generate_vedic import FIXTURES

PLANETS = ('sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto')


def chart(name,civil,latitude,longitude):
    instant=civil.astimezone(timezone.utc)
    jd=instant.timestamp()/86400+2440587.5
    positions={}
    for planet in PLANETS:
        xx,flag=swe.calc_ut(jd,getattr(swe,planet.upper()),swe.FLG_MOSEPH|swe.FLG_SPEED)
        assert flag & swe.FLG_MOSEPH and not flag & swe.FLG_SIDEREAL
        positions[planet]={'longitude':xx[0],'speed':xx[3]}
    houses={}
    for method in 'PKWE':
        try:
            cusps,angles=swe.houses_ex(jd,latitude,longitude,method.encode(),0)
            def occupants(t):
                boundaries=swe.houses_ex(t,latitude,longitude,method.encode(),0)[0]
                values=[swe.calc_ut(t,getattr(swe,p.upper()),swe.FLG_MOSEPH)[0][0] for p in PLANETS]
                return [next(i+1 for i,c in enumerate(boundaries)
                             if (v-c)%360<(boundaries[(i+1)%12]-c)%360) for v in values]
            samples=list(zip(*(occupants(jd+s/86400) for s in range(-120,121,10))))
            houses[method]={'stable_occupied':dict(zip(PLANETS,[a[0] if len(set(a))==1 else None for a in samples])), 'cusps':cusps,'asc':angles[0],'mc':angles[1],'ic':(angles[1]+180)%360,
                'occupied':{p:next(i+1 for i,c in enumerate(cusps)
                    if (row['longitude']-c)%360<(cusps[(i+1)%12]-c)%360) for p,row in positions.items()}}
        except swe.Error:
            houses[method]=None
    return dict(name=name,birthInstantUtc=instant.isoformat().replace('+00:00','Z'),timeZone=civil.tzinfo.key,
                latitude=latitude,longitude=longitude,positions=positions,houses=houses)


def main():
    charts=[chart(name,datetime.fromisoformat(date+'T'+time).replace(tzinfo=ZoneInfo('Asia/Kolkata')),lat,lon)
            for name,date,time,_,lat,lon in FIXTURES]
    charts.append(chart('Polar scenario',datetime(2026,1,1,5,0,tzinfo=ZoneInfo('UTC')),75,15))
    assert charts[-1]['houses']['P'] is None and charts[-1]['houses']['K'] is None
    examples=yaml.safe_load((Path(__file__).resolve().parents[2]/'kb/examples/western-reference.yaml').read_text())['charts']
    reference=dict(geometry=list(examples.values()),source='pyswisseph '+swe.version+' / Moshier / tropical',charts=charts)
    Path(__file__).with_name('western.json').write_text(json.dumps(reference,indent=2)+'\n')


if __name__=='__main__':
    main()
