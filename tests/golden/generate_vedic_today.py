"""Independent Swiss/Moshier reference for Asha's civil days in Bengaluru."""
from datetime import date, datetime, time, timedelta
import json
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe
from generate_vedic import BODIES, FIXTURES, FLAGS

HERE = Path(__file__).parent
ZONE = ZoneInfo('Asia/Kolkata')


def julian(instant):
    return 2440587.5 + instant.timestamp() / 86400


def longitude(t, body):
    return swe.calc_ut(t, body, FLAGS)[0][0]


def lunar_cells(t):
    moon = longitude(t, swe.MOON)
    return int(moon / 30), int(moon * 27 / 360), int(moon / 3.75)


def timing_reference(d, rise, lat, lon, kb, policy):
    """Use Swiss horizon times and sampled/bisected Vishti edges with the KB reference selector."""
    start = julian(datetime.combine(d, time(), ZONE))
    code, times = swe.rise_trans(start, swe.SUN, swe.CALC_SET, (lon, lat, 0), 1013.25, 15, swe.FLG_MOSEPH)
    assert code == 0
    sunset = times[0]
    w = (d.weekday() + 1) % 7
    tables = kb['vedic/panchang/day-night.yaml']

    def slot(kind, j, n):
        return (kind, rise + (sunset-rise)*j/n, rise + (sunset-rise)*(j+1)/n)

    candidates = [slot('abhijit', 7, 15)]
    cycle = tables['choghadiya_order']
    first = cycle.index(tables['day_first_sun_through_sat'][w])
    for i in range(8):
        kind = cycle[(first+i) % len(cycle)]
        if kind in policy['candidates']:
            candidates.append(slot(kind, i, 8))
    cycle = tables['hora_cycle']
    first = cycle.index(('sun','moon','mars','mercury','jupiter','venus','saturn')[w])
    for i in range(12):
        if cycle[(first+i) % 7] in ('moon','mercury','venus','jupiter'):
            candidates.append(slot('supportive-hora', i, 12))
    eighths = kb['vedic/panchang/limbs.yaml']['day_eighths_sunday_first']
    avoid = [slot(k, eighths[k][w]-1, 8) for k in eighths]

    def vishti(t):
        index = int((longitude(t, swe.MOON) - longitude(t, swe.SUN)) % 360 / 6)
        return 0 < index < 57 and index % 7 == 0

    cuts = [start]
    for i in range(24):
        a, b = start+i/24, start+(i+1)/24
        initial = vishti(a)
        if initial != vishti(b):
            for _ in range(32):
                mid = (a+b)/2
                if vishti(mid) == initial:
                    a = mid
                else:
                    b = mid
            cuts.append(b)
    cuts.append(start+1)
    avoid.extend(('vishti', a, b) for a,b in zip(cuts,cuts[1:]) if vishti((a+b)/2))
    # The KB reference selector uses minutes.
    minutes = lambda t: (t-start)*1440
    ranges = lambda rows: [(k,minutes(a),minutes(b)) for k,a,b in rows]
    day = dict(daylight=[minutes(rise),minutes(sunset)], weekday=d.strftime('%A'),
               candidates=ranges(candidates), exclusions=ranges(avoid))
    from home import best_time
    best = best_time(day, policy)
    merged=[]
    for kind,a,b in sorted(avoid,key=lambda row:row[1]):
        kind='yama' if kind=='yamaganda' else kind
        if merged and a<=merged[-1][2]:
            old,left,right=merged.pop()
            merged.append(('+'.join(sorted(set(old.split('+')+[kind]))),left,max(b,right)))
        else: merged.append((kind,a,b))
    avoid=[(kind,max(a,rise),min(b,sunset)) for kind,a,b in merged if max(a,rise)<min(b,sunset)]
    return dict(best=[start+m/1440 for m in best] if best else None, avoid=avoid)


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    _, day, clock, _, lat, lon = FIXTURES[0]
    birth = julian(datetime.fromisoformat(day + 'T' + clock).replace(tzinfo=ZONE))
    natal_sign, natal_star, _ = lunar_cells(birth)
    natal = {g: int(longitude(birth, p) / 30) for g, p in BODIES.items()}
    natal['lagna'] = int(swe.houses_ex(birth, lat, lon, b'W', swe.FLG_SIDEREAL)[1][0] / 30)
    kb = json.loads((HERE / '../../kb/dist-json/admin/vedic.json').read_text())['resources']
    table = kb['vedic/strength/ashtakavarga/bindu.yaml']['offsets']
    sys.path.insert(0, str(HERE / '../../kb/governance/validation'))
    common = json.loads((HERE / '../../kb/dist-json/admin/catalog.json').read_text())['resources']
    policy = common['modules/home/day.yaml']['best_time']
    blockers = {1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8}

    def reference(d):
        start = julian(datetime.combine(d, time(), ZONE))
        end = start + 1
        code, times = swe.rise_trans(start, swe.SUN, swe.CALC_RISE, (lon, lat, 0), 1013.25, 15, swe.FLG_MOSEPH)
        assert code == 0
        rise = times[0]
        tithi = 1 + int((longitude(rise, swe.MOON) - longitude(rise, swe.SUN)) % 360 / 12)
        cuts = [start]
        # Bracket the two grids independently, including coincident boundaries.
        for grid in (0, 1, 2):
            for step in range(96):
                a, b = start + step / 96, start + (step + 1) / 96
                initial = lunar_cells(a)[grid]
                if initial == lunar_cells(b)[grid]:
                    continue
                for _ in range(32):
                    m = (a + b) / 2
                    if lunar_cells(m)[grid] == initial:
                        a = m
                    else:
                        b = m
                cuts.append(b)
        cuts = sorted(set(cuts + [end]))
        rows = []
        for a, b in zip(cuts, cuts[1:]):
            at = rise if a <= rise < b else (a+b)/2
            s, n, cell = lunar_cells(at)
            house = (s - natal_sign) % 12 + 1
            tara = 1 + (n - natal_star) % 27 % 9
            blocked = house in blockers and any(
                (int(longitude(at, BODIES[g])/30) - natal_sign) % 12 + 1 == blockers[house]
                for g in ('sun', 'mars', 'jupiter', 'venus', 'saturn'))
            chandra = ('neutral' if blocked else 'support') if house in blockers else 'caution'
            td = 'neutral' if tara == 1 else 'support' if tara in (2, 4, 6, 8, 9) else 'caution'
            softened = house == 8 and td == 'support'
            if softened:
                chandra = 'neutral'
            sav = sum(1 for offsets in table.values() for g, cells in offsets.items()
                      if (s - natal[g]) % 12 + 1 in cells)
            contributors=[g for g,cells in table['moon'].items() if (s-natal[g])%12+1 in cells]
            lord=('saturn','jupiter','mars','sun','venus','mercury','moon','lagna')[cell%8]
            bav=len(contributors)
            bv=1 if bav>4 or (bav==4 and lord in contributors) else -1 if bav<4 else 0
            values={'neutral':0,'support':1,'caution':-1}
            total=(2*values[chandra]+values[td] if tithi<=15 else 2*values[td]+values[chandra])+bv
            # Asha's active Antar on these January 2026 dates is the Moon.
            linked=(s==3 or n%9==3 or d.weekday()==0)
            if total==0 and td!="caution" and (linked or (s-natal['lagna'])%12+1 in (1,4,5,7,9,10)): total=1
            tone='Steady' if softened or tara==1 else 'Take care' if house==8 and (td=='caution' or tithi==30 or tithi%5==4) else (
                'Supportive' if total>0 else 'Take care' if total<0 else 'Steady')
            rows.append(dict(start=a, end=b, house=house, star=n+1, tara=tara, sav=sav,bav=bav,kakshyaLord=lord,contributed=lord in contributors,
                             blocked=blocked, softened=softened, tone=tone))
        return dict(date=d.isoformat(), rise=rise, tithi=tithi, segments=rows, timing=timing_reference(d, rise, lat, lon, kb, policy))

    rows = []
    covered = set()
    for i in range(60):
        row = reference(date(2026, 1, 1) + timedelta(days=i))
        features = set()
        for s in row['segments']:
            if s['house'] == 8:
                features.add('softened' if s['softened'] else 'ordinary')
            if s['tara'] == 1:
                features.add('janma')
            if s['blocked']:
                features.add('vedha')
        if i < 7 or features - covered or i in (12, 15):
            following = reference(date.fromisoformat(row['date']) + timedelta(days=1))
            def tone(day):
                return next(s['tone'] for s in day['segments'] if s['start'] <= day['rise'] < s['end'])
            a, b = following['segments'][0]['start'], following['segments'][-1]['end']
            fast = (swe.SUN, swe.MERCURY, swe.VENUS, swe.MARS)
            def state(t, body):
                pos = swe.calc_ut(t, body, FLAGS)[0]
                return int(pos[0]/30), pos[3] < 0
            changed = any(state(a, body) != state(b, body) for body in fast)
            row['tomorrow'] = ('tomorrow-tone' if tone(row) != tone(following) else
                               'tomorrow-change' if changed else None)
            rows.append(row)
        covered |= features
        if i >= 15 and len(covered) == 4:
            break
    assert len(covered) == 4
    (HERE / 'vedic-today.json').write_text(json.dumps(dict(source='pyswisseph '+swe.version+' / Lahiri / Moshier', days=rows), indent=2)+'\n')


if __name__ == '__main__':
    main()
