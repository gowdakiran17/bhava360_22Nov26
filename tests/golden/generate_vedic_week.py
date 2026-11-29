"""Weekly Asha benchmarks from Swiss/Moshier positions, independent of the TS engine."""
import json
from datetime import date, datetime, time, timedelta
from pathlib import Path

import swisseph as swe
from generate_vedic import BODIES, FIXTURES, FLAGS
from generate_vedic_today import ZONE, julian

HERE = Path(__file__).parent
FAST = ('sun', 'mercury', 'venus', 'mars')


def generate():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    _, day, clock, _, lat, lon = FIXTURES[0]
    birth = julian(datetime.fromisoformat(day + 'T' + clock).replace(tzinfo=ZONE))
    vedha = json.loads((HERE / '../../kb/dist-json/admin/vedic.json').read_text())['resources']['vedic/transits/vedha.yaml']

    def state(jd, body):
        p = swe.calc_ut(jd, BODIES[body], FLAGS)[0]
        return int(p[0] / 30), p[3] < 0

    moon = state(birth, 'moon')[0]

    def testimony(jd):
        houses = {g: (state(jd, g)[0]-moon) % 12 + 1 for g in vedha['eligible_blockers']}
        rows = []
        for g in FAST:
            obstruction = vedha['support_to_obstruction'][g].get(str(houses[g]))
            blocked = any(h == obstruction and b != g and [g,b] not in vedha['mutual_exemptions']
                          and [b,g] not in vedha['mutual_exemptions'] for b,h in houses.items())
            rows.append(dict(body=g, house=houses[g], effective='neutral' if blocked else
                             'support' if obstruction else 'caution'))
        return rows

    def week(monday):
        start = julian(datetime.combine(monday,time(),ZONE))
        daily, events, changes = [], [], []
        for i in range(7):
            t = start+i
            calendar = (monday+timedelta(days=i)).isoformat()
            _, times = swe.rise_trans(t,swe.SUN,swe.CALC_RISE,(lon,lat,0),1013.25,15,swe.FLG_MOSEPH)
            daily.append(testimony(times[0]))
            for j in range(24):
                a, b = t+j/24, t+(j+1)/24
                if any(state(a,g)!=state(b,g) for g in vedha['eligible_blockers']):
                    before, after = testimony(a), testimony(b)
                    for k,g in enumerate(FAST):
                        if before[k]['effective'] != after[k]['effective']:
                            changes.append((calendar,g))
                        s1,r1 = state(a,g)
                        s2,r2 = state(b,g)
                        if s1!=s2:
                            events.append((calendar,g,'ingress'))
                        if r1!=r2:
                            events.append((calendar,g,'retrograde-station' if r2 else 'direct-station'))
        return dict(monday=monday.isoformat(), daily=daily, events=events,
                    firstChange=changes[0] if changes else None)

    samples = {}
    for i in range(104):
        row = week(date(2026,1,5)+timedelta(weeks=i))
        first = row['firstChange']
        if not first:
            samples.setdefault('continuity',row)
        if first and first[1]=='mercury' and (*first,'ingress') in row['events']:
            samples.setdefault('mercury',row)
        if any(e[2].endswith('station') for e in row['events']):
            samples.setdefault('station',row)
        if len(samples)==3:
            break
    assert len(samples)==3
    return dict(source='pyswisseph '+swe.version+' / Lahiri / Moshier', **samples)


if __name__ == '__main__':
    (HERE/'vedic-week.json').write_text(json.dumps(generate(),indent=2)+'\n')
