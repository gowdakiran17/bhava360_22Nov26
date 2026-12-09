"""Independent Swiss/Moshier snapshots of Asha's career watches and a changing vedha."""
from datetime import datetime, timezone
import json
from pathlib import Path

import swisseph as swe
from generate_vedic import benchmark, FIXTURES, BODIES, FLAGS

HERE = Path(__file__).parent
UTC = timezone.utc


def utc(t):
    return datetime.fromtimestamp((t-2440587.5)*86400, UTC).isoformat().replace('+00:00','Z')


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    chart = benchmark(*FIXTURES[0], 'known')
    natal = {g:int(p['longitude']//30) for g,p in chart['positions'].items()}
    natal['lagna'] = int(chart['lagna']//30)
    kb = json.loads((HERE/'../../kb/dist-json/admin/vedic.json').read_text())['resources']
    vedha = kb['vedic/transits/vedha.yaml']
    aspects = kb['vedic/aspects/full-graha.yaml']['inclusive_distances']
    bindu = kb['vedic/strength/ashtakavarga/bindu.yaml']['offsets']
    lords = [r['lord'] for r in kb['vedic/signs/catalog.yaml']['signs']]
    area = kb['vedic/transits/qualifiers.yaml']['areas']['career']['houses']

    def snapshot(t):
        signs = {g:int(swe.calc_ut(t,p,FLAGS)[0][0]//30) for g,p in BODIES.items()}
        signs['ketu'] = (signs['rahu']+6)%12
        houses = {g:(s-natal['moon'])%12+1 for g,s in signs.items()}
        def bav(g, s):
            return sum((s-natal[p])%12+1 in cells for p,cells in bindu[g].items())
        high_sav = {g:sum(bav(p,signs[g]) for p in bindu)>=28 for g in ('jupiter','saturn')}
        pace = all(high_sav[g] and bav(g,signs[g])>=4 for g in high_sav)
        blocks = {}
        for g,h in houses.items():
            paired = vedha['support_to_obstruction'].get(g,{}).get(str(h))
            blocks[g] = any(houses[p]==paired and p!=g and
                            not any(set(pair)=={g,p} for pair in vedha['mutual_exemptions'])
                            for p in vedha['eligible_blockers'])
        rows, doubles = [], []
        for ref in ('moon','lagna'):
            hits = {}
            for g in signs:
                hits[g] = set()
                for h in area:
                    s=(natal[ref]+h-1)%12
                    if any((target-signs[g])%12+1 in [1,*aspects[g]] for target in (s,natal[lords[s]])):
                        hits[g].add(h)
            both = sorted(hits['jupiter'] & hits['saturn'])
            doubles += [[ref,h,pace] for h in both]
            for g in signs:
                if not hits[g]:
                    continue
                h=houses[g]
                fav = str(h) in vedha['support_to_obstruction'].get(g,{'3':1,'6':1,'11':1})
                points=bav(g,signs[g]) if g in bindu else None
                support,challenge=[],[]
                if ref=='moon' and fav and not blocks[g]: support.append('moon-house')
                if points is not None and points>=5: support.append('bav')
                if g in high_sav and both and pace: support.append('double-transit')
                if high_sav.get(g): support.append('sav')
                if ref=='moon' and blocks[g]: challenge.append('vedha')
                if points is not None and points<=3: challenge.append('bav')
                if ref=='moon' and g=='saturn' and h in (12,1,2,4,8): challenge.append('saturn-phase')
                if ref=='moon' and not fav: challenge.append('moon-house')
                if support or challenge:
                    rows.append(dict(reference=ref,body=g,house=(signs[g]-natal[ref])%12+1,
                                     stance='caution' if not fav else 'neutral' if blocks[g] else 'support',
                                     support=sorted(support),challenge=sorted(challenge)))
        return dict(rows=rows,doubles=doubles)

    samples={}
    t=swe.julday(2026,1,1,0)
    for i in range(365 * 30):
        at=t+i
        s=snapshot(at)
        if any('vedha' in r['challenge'] and r['support'] for r in s['rows']):
            samples.setdefault('blocked',dict(at=utc(at),**s))
        if any(row[2] for row in s['doubles']):
            samples.setdefault('paced',dict(at=utc(at),**s))
        if len(samples)==2: break
    assert len(samples)==2
    # Solve the first change to a specific Moon-relative watch from independent samples.
    def blocked(t):
        return any(r['body']=='venus' and r['reference']=='moon' and 'vedha' in r['challenge'] for r in snapshot(t)['rows'])
    left=t
    for i in range(1,8761):
        right=t+i/24
        if not blocked(left) and blocked(right): break
        left = right
    else: raise ValueError('Missing Venus watch edge')
    a,b=left,right
    for _ in range(32):
        mid=(a+b)/2
        if blocked(left)==blocked(mid): a=mid
        else: b=mid
    edge=dict(body='venus',start=utc(left),end=utc(right),at=utc(b),enters=blocked(right))
    phases={}
    for year in range(1993,2030):
        for month in (1,7):
            t=swe.julday(year,month,1,0)
            h=(int(swe.calc_ut(t,swe.SATURN,FLAGS)[0][0]//30)-natal['moon'])%12+1
            if h in (12,4,8,7): phases.setdefault(h,utc(t))
    assert len(phases)==4
    for i in range(730):
        t=swe.julday(2025,1,1,0)+i
        node_houses=[(int(swe.calc_ut(t,p,FLAGS)[0][0]//30)-natal['moon'])%12+1 for p in (swe.MEAN_NODE,swe.TRUE_NODE)]
        if node_houses[0]!=node_houses[1]:
            break
    assert node_houses[0]!=node_houses[1]
    node=dict(at=utc(t),mean=node_houses[0],true=node_houses[1])
    # Bracket the Saturn Moon-to-Lagna subdivision crossing at half-day cadence.
    def saturn_cell(jd):
        return int(swe.calc_ut(jd, swe.SATURN, FLAGS)[0][0] // 3.75)
    for half_day in range(2000):
        left = swe.julday(2026, 1, 1, 0) + half_day / 2
        right = left + 0.5
        old, new = saturn_cell(left), saturn_cell(right)
        if old % 8 == 6 and new == old + 1:
            break
    else:
        raise ValueError('Missing Saturn subdivision crossing')
    a, b = left, right
    for _ in range(32):
        mid = (a+b)/2
        if saturn_cell(mid) == old:
            a = mid
        else:
            b = mid
    sign = old // 8
    marks = [(sign-natal[lord])%12+1 in bindu['saturn'][lord] for lord in ('moon', 'lagna')]
    subdivision = dict(start=utc(left), end=utc(right), at=utc(b), sign=sign+1, marks=marks)
    (HERE/'vedic-kakshya.json').write_text(json.dumps(dict(source='pyswisseph '+swe.version+' / Lahiri / Moshier', saturn=subdivision),indent=2)+'\n')
    data=dict(node=node,source='pyswisseph '+swe.version+' / Lahiri / Moshier',samples=samples,edge=edge,phases=phases)
    (HERE/'vedic-transit-areas.json').write_text(json.dumps(data,indent=2)+'\n')


if __name__=='__main__':
    main()
