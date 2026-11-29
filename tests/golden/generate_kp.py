"""Independent integer arcs and Swiss mode-5 (Moshier) KP benchmarks."""
from datetime import datetime, timezone
from fractions import Fraction
import json
from pathlib import Path
from zoneinfo import ZoneInfo
import swisseph as swe
from generate_vedic import FIXTURES, BODIES

HERE = Path(__file__).parent
ORDER = 'ketu venus sun moon mars rahu jupiter saturn mercury'.split()
YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17]
FLAGS = swe.FLG_MOSEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED


def intervals():
    rows, parents = [], []
    start = 0
    for star in range(27):
        for i in range(9):
            lord = (star + i) % 9
            end = start + 400 * YEARS[lord]
            cuts = [x for x in range(108000, 1296000, 108000) if start < x < end]
            for a,b in zip([start,*cuts],[*cuts,end]):
                rows.append(dict(number=len(rows)+1,sign=a//108000+1,nakshatra=star+1,
                                 star_lord=ORDER[star%9],sub_lord=ORDER[lord],start_arcsec=a,end_arcsec=b))
            parents.append((start,end,lord))
            start=end
    return rows, parents


def numbered(jd, lat, target):
    offset=swe.get_ayanamsa_ex_ut(jd,swe.FLG_MOSEPH)[1]
    eps=swe.calc_ut(jd,swe.ECL_NUT,swe.FLG_MOSEPH)[0][0]
    goal=(target+offset)%360
    # Invert the Swiss eastern ascendant numerically, independently of the TS formula.
    cusp=lambda theta:swe.houses_armc(theta%360,lat,eps,b'P')[0]
    start=cusp(0)[0]
    lo,hi=0,360
    for _ in range(52):
        mid=(lo+hi)/2
        if (cusp(mid)[0]-start)%360 < (goal-start)%360:
            lo=mid
        else:
            hi=mid
    result=[(v-offset)%360 for v in cusp(hi)]
    assert abs((result[0]-target+180)%360-180)<1e-8
    return result


def main():
    swe.set_sid_mode(swe.SIDM_KRISHNAMURTI)
    rows,parents=intervals()
    kb=json.loads((HERE.parents[1]/'kb/dist-json/admin/kp.json').read_text())
    assert rows==kb['resources']['kp/number-horary/249-divisions.yaml']['intervals']
    charts=[]
    for name,date,time,_,lat,lon in FIXTURES:
        utc=datetime.fromisoformat(f'{date}T{time}').replace(tzinfo=ZoneInfo('Asia/Kolkata')).astimezone(timezone.utc)
        jd=utc.timestamp()/86400+2440587.5
        pos={g:swe.calc_ut(jd,swe.TRUE_NODE if g=='rahu' else b,FLAGS)[0][0] for g,b in BODIES.items()}
        pos['ketu']=(pos['rahu']+180)%360
        for latitude in ([lat,66.4,72] if name=='Asha' else [lat]):
            try:
                cusps=list(swe.houses_ex(jd,latitude,lon,b'P',swe.FLG_SIDEREAL)[0])
            except swe.Error:
                cusps=None
            charts.append(dict(name=name,instantUtc=utc.isoformat().replace('+00:00','Z'),latitude=latitude,longitude=lon,cusps=cusps,positions=pos))
    first=charts[0]
    jd=datetime.fromisoformat(first['instantUtc']).timestamp()/86400+2440587.5
    numbered_rows=[numbered(jd,first['latitude'],r['start_arcsec']/3600) for r in rows]
    # Each interior sub-sub edge retains its full parent, including across a sign cut.
    fine=[]
    for a,b,lord in parents:
        n=0
        for i in range(8):
            k=(lord+i)%9
            n+=YEARS[k]
            edge=Fraction(a,3600)+Fraction((b-a)*n,120*3600)
            fine.append([float(edge),ORDER[k],ORDER[(k+1)%9]])
    (HERE/'kp.json').write_text(json.dumps(dict(source='pyswisseph '+swe.version,rows=rows,charts=charts,
        numbered=numbered_rows,fine=fine),ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()
