"""Independent Swiss/Moshier reference for Asha's civil days in Bengaluru."""
from datetime import date, datetime, time, timedelta
import json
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
    return int(moon / 30), int(moon * 27 / 360)


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    _, day, clock, _, lat, lon = FIXTURES[0]
    birth = julian(datetime.fromisoformat(day + 'T' + clock).replace(tzinfo=ZONE))
    natal_sign, natal_star = lunar_cells(birth)
    natal = {g: int(longitude(birth, p) / 30) for g, p in BODIES.items()}
    natal['lagna'] = int(swe.houses_ex(birth, lat, lon, b'W', swe.FLG_SIDEREAL)[1][0] / 30)
    kb = json.loads((HERE / '../../kb/dist-json/admin/vedic.json').read_text())['resources']
    table = kb['vedic/strength/ashtakavarga/bindu.yaml']['offsets']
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
        for grid in (0, 1):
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
            s, n = lunar_cells(at)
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
            tone = 'Steady'
            if tara != 1:
                if chandra == td == 'support' or (sav >= 28 and {chandra, td} == {'neutral', 'support'}):
                    tone = 'Supportive'
                elif chandra == td == 'caution':
                    tone = 'Take care'
            rows.append(dict(start=a, end=b, house=house, star=n+1, tara=tara, sav=sav,
                             blocked=blocked, softened=softened, tone=tone))
        return dict(date=d.isoformat(), rise=rise, tithi=tithi, segments=rows)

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
        if i < 7 or features - covered:
            rows.append(row)
        covered |= features
        if i >= 6 and len(covered) == 4:
            break
    assert len(covered) == 4
    (HERE / 'vedic-today.json').write_text(json.dumps(dict(source='pyswisseph '+swe.version+' / Lahiri / Moshier', days=rows), indent=2)+'\n')


if __name__ == '__main__':
    main()
