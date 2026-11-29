"""Independent known-time benchmarks for the five natal screens (synthetic instants)."""
from datetime import date, timedelta
import json
from pathlib import Path
import swisseph as swe

from generate_vedic import BODIES, FLAGS


def reference(day):
    jd = swe.julday(day.year, day.month, day.day, 6.0)
    lon = {g: swe.calc_ut(jd, code, FLAGS)[0][0] for g, code in BODIES.items()}
    lon['ketu'] = (lon['rahu'] + 180) % 360
    signs = {g: int(x // 30) for g, x in lon.items()}
    asc = swe.houses_ex(jd, 12.97, 77.59, b'W', swe.FLG_SIDEREAL)[1][0]
    pairs = [(g, n) for g in ('sun', 'moon', 'jupiter', 'saturn') for n in ('rahu', 'ketu')
             if signs[g] == signs[n]]
    grahan = [(g, n) for g, n in pairs if g in ('sun', 'moon')]
    bound = dict(grahan=grahan, pitru=[p for p in grahan if (signs[p[0]] - int(asc // 30)) % 12 == 8],
                 shrapit=[p for p in pairs if p == ('saturn', 'rahu')])
    bound['guru-chandal'] = [p for p in pairs if p[0] == 'jupiter']
    arcs = [(x-lon['rahu']) % 360 for g, x in lon.items() if g not in ('rahu', 'ketu')]
    return dict(utc=day.isoformat()+'T06:00:00Z', confined=all(a <= 180 for a in arcs),
                interior=all(0 < a < 180 for a in arcs),
                bound={k: [dict(body=g, node=n, close=abs((lon[g]-lon[n]+180) % 360-180) <= 1)
                           for g, n in ps] for k, ps in bound.items()})


if __name__ == '__main__':
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    rows = []
    covered = set()
    for offset in range(8000):
        row = reference(date(2030, 1, 1) + timedelta(days=offset))
        pairs = row['bound']
        cases = {k for k, value in pairs.items() if value}
        if row['confined']:
            cases.add('axis')
        if not any(pairs.values()) and not row['confined']:
            cases.add('none')
        if len({p['node'] for p in pairs['grahan']}) == 2:
            cases.add('opposite-nodes')
        if any(p['close'] for ps in pairs.values() for p in ps):
            cases.add('close')
        if cases - covered:
            covered |= cases
            rows.append(row)
        if len(covered) == 8:
            break
    assert len(covered) == 8
    Path(__file__).with_name('vedic-doshas.json').write_text(json.dumps({
        'source': f'pyswisseph {swe.version}, Moshier, Lahiri, mean node, whole sign',
        'latitude': 12.97, 'longitude': 77.59, 'cases': rows}, indent=2)+'\n')
