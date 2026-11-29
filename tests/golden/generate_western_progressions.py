"""Independent daily life-time scan, refined by linear interpolation within each day."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import swisseph as swe

from generate_vedic import FIXTURES
from generate_western import PLANETS

YEAR = 365.2425
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED


def motion(jd, body):
    values, flags = swe.calc_ut(jd, getattr(swe, body.upper()), FLAGS)
    assert flags & FLAGS == FLAGS
    return values[0], values[3]


def iso(t):
    return t.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')


def reference(name, date, time, _, latitude, longitude):
    birth = datetime.fromisoformat(date + 'T' + time).replace(tzinfo=ZoneInfo('Asia/Kolkata')).astimezone(timezone.utc)
    jd = 2440587.5 + birth.timestamp()/86400
    target = motion(jd, 'sun')[0]
    def value(day):
        return (motion(jd+day/YEAR, 'moon')[0]-target+180) % 360-180

    events = {}
    previous = value(3650)
    for day in range(3651, 15000):
        current = value(day)
        for key, threshold in [('enter', -1), ('exact', 0), ('leave', 1)]:
            if previous < threshold <= current and (key == 'enter' or 'enter' in events):
                events[key] = day-1 + (threshold-previous)/(current-previous)
        if 'leave' in events:
            break
        previous = current
    assert len(events) == 3
    first, last = int(events['enter'])-2, int(events['leave'])+1500
    def instant(day):
        return iso(birth + timedelta(days=day))
    def phase_angle(day):
        ep = jd + day/YEAR
        return (motion(ep, 'moon')[0] - motion(ep, 'sun')[0]) % 360
    phases = []
    previous = phase_angle(first)
    for day in range(first+1, last+1):
        current = phase_angle(day)
        if int(previous//45) != int(current//45):
            index = int(current//45)
            fraction = ((45*index-previous) % 360) / ((current-previous) % 360)
            phases.append(dict(index=index, instantUtc=instant(day-1+fraction)))
        previous = current
    assert phases
    day = int(events['exact'])
    return dict(name=name,birthInstantUtc=iso(birth),timeZone='Asia/Kolkata',latitude=latitude,longitude=longitude,
                instantUtc=instant(day),windowStartUtc=instant(first),windowEndUtc=instant(last),
                positions={body:motion(jd+day/YEAR,body) for body in ('sun','moon','mercury','venus','mars')},
                phase=int(phase_angle(day)//45),changes=phases,events={k:instant(v) for k,v in events.items()})


if __name__ == '__main__':
    data = dict(source=f'pyswisseph {swe.version}, Moshier tropical, daily life-time scan',
                cases=[reference(*f) for f in FIXTURES])
    Path(__file__).with_name('western-progressions.json').write_text(json.dumps(data,indent=2)+'\n')
