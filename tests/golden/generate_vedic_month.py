"""Independent sidereal Moshier reference for Asha's monthly transit durations."""
import json
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe
from generate_panchang_dasha import ORDER, YEARS
from generate_vedic import BODIES, FIXTURES, FLAGS

HERE = Path(__file__).parent
FAST = ('sun', 'mars', 'mercury', 'venus')
CLASSICAL = (*FAST, 'moon', 'jupiter', 'saturn')
CITY = ZoneInfo('Asia/Kolkata')


def position(jd, planet):
    values = swe.calc_ut(jd, BODIES[planet], FLAGS)[0]
    return int(values[0]/30), values[3] < 0


def julian(instant):
    return 2440587.5 + instant.timestamp()/86400


def local_date(jd, zone):
    return datetime.fromtimestamp((jd-2440587.5)*86400, timezone.utc).astimezone(zone).date().isoformat()


def reference(start_date, zone, moon, vedha, antars):
    next_date = (start_date+timedelta(days=32)).replace(day=1)
    start, end = (julian(datetime.combine(d, time(), zone)) for d in (start_date,next_date))
    cuts = {start, end}
    events = []
    left = start
    while left < end:
        right = min(end,left+1/24)
        for g in CLASSICAL:
            old, new = position(left,g), position(right,g)
            for field in range(2):
                if old[field] == new[field]:
                    continue
                a,b = left,right
                for _ in range(35):
                    mid = (a+b)/2
                    if position(mid,g)[field] == old[field]:
                        a=mid
                    else:
                        b=mid
                if field==0:
                    cuts.add(b)
                if g in FAST:
                    kind = ('sankranti' if g=='sun' else 'ingress') if field==0 else (
                        'retrograde-station' if new[1] else 'direct-station')
                    events.append(dict(date=local_date(b,zone),body=g,kind=kind,house=(new[0]-moon)%12+1))
        left=right

    intervals = {g:[] for g in FAST}
    slow_balance=0
    grid = sorted(cuts)
    for a,b in zip(grid,grid[1:]):
        houses = {g:(position((a+b)/2,g)[0]-moon)%12+1 for g in CLASSICAL}
        for g in (*FAST,"jupiter","saturn"):
            h = houses[g]
            obstruction = vedha['support_to_obstruction'][g].get(str(h))
            blocked = any(houses[p]==obstruction and p!=g and
                          not any({p,g}==set(pair) for pair in vedha['mutual_exemptions'])
                          for p in CLASSICAL)
            stance = 'neutral' if blocked else 'support' if obstruction else 'caution'
            if g not in FAST:
                slow_balance+=(b-a)*({"support":1,"neutral":0,"caution":-1}[stance])
                continue
            intervals[g].append((h,stance,b-a))
    rows = []
    for g, spans in intervals.items():
        durations = {h:sum(dt for k,_,dt in spans if k==h) for h,_,_ in spans}
        house = next((h for h,v in durations.items() if 2*v>end-start),None)
        votes = {s:sum(dt for h,t,dt in spans if h==house and t==s) for s in ('support','caution','neutral')}
        stance = next((s for s,v in votes.items() if 2*v>durations.get(house,0)),'neutral')
        rows.append(dict(body=g,house=house,stance=stance))
    tone='Supportive' if slow_balance>1e-7 else 'Take care' if slow_balance<-(end-start)-1e-7 else 'Steady'
    events.extend(dict(date=local_date(t,zone),body=lord,kind='antar') for t,lord in antars if start<=t<end)
    events.sort(key=lambda e:(e['date'], ['sankranti','ingress','direct-station','retrograde-station','antar'].index(e['kind']),e['body']))
    def supportive(index):
        values=[intervals[g][index][1] for g in FAST]
        return values[0]=='support' and values.count('support')>=3
    opening,closing = supportive(0),supportive(-1)
    qualifier='sustain' if opening and not closing else 'improve' if closing and not opening else None
    vedha_changed = any(h==k and s!=v for spans in intervals.values()
                        for (h,s,_),(k,v,_) in zip(spans,spans[1:]))
    return dict(date=start_date.isoformat(),zone=zone.key,rows=rows,tone=tone,vedhaChanged=vedha_changed,qualifier=qualifier,
                sankranti=[e for e in events if e['kind']=='sankranti'],comingUp=[{k:e[k] for k in ('date','body','kind')} for e in events[:3]])


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    _,day,clock,*_=FIXTURES[0]
    birth=julian(datetime.fromisoformat(day+'T'+clock).replace(tzinfo=CITY))
    moon=position(birth,'moon')[0]
    star=swe.calc_ut(birth,swe.MOON,FLAGS)[0][0]*27/360
    first=int(star)%9
    t=birth-(star%1)*YEARS[first]*365.25
    antars=[]
    for i in range(9):
        maha=(first+i)%9
        for j in range(9):
            antar=(maha+j)%9
            antars.append((t,ORDER[antar]))
            t+=365.25*YEARS[maha]*YEARS[antar]/120
    vedha=json.loads((HERE/'../../kb/dist-json/admin/vedic.json').read_text())['resources']['vedic/transits/vedha.yaml']
    months=[reference(d,z,moon,vedha,antars) for d,z in [(date(1992,11,1),CITY),(date(2026,2,1),CITY),
                                                   (date(2026,3,1),ZoneInfo('America/Los_Angeles'))]]
    # Include both directions of the optional opening/closing qualifier.
    covered={r['qualifier'] for r in months}
    for m in range(1,25):
        if {'sustain','improve'} <= covered:
            break
        candidate=reference(date(2026+(m-1)//12,(m-1)%12+1,1),CITY,moon,vedha,antars)
        if candidate['qualifier'] and candidate['qualifier'] not in covered:
            months.append(candidate)
            covered.add(candidate['qualifier'])
    assert {'sustain','improve'} <= covered
    phases={}
    for year in range(1993,2030):
        for m in (1,7):
            first=date(year,m,1)
            t=julian(datetime.combine(first,time(),CITY))
            h=(position(t,'saturn')[0]-moon)%12+1
            if h in (12,4,8,7,10):
                phases.setdefault(h,first.isoformat())
    assert len(phases)==5
    (HERE/'vedic-month.json').write_text(json.dumps(dict(source='pyswisseph '+swe.version+' / Lahiri / Moshier',
        months=months,saturn=phases),indent=2)+'\n')


if __name__=='__main__':
    main()
