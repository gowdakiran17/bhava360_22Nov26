"""Independent one-minute Sun-to-natal-Sun transit scan (offline Moshier)."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe

from generate_vedic import FIXTURES


def longitude(instant, body):
    jd = instant.timestamp() / 86400 + 2440587.5
    values, flag = swe.calc_ut(jd, body, swe.FLG_MOSEPH | swe.FLG_SPEED)
    assert flag & swe.FLG_MOSEPH
    return values[0]


def iso(t):
    return t.isoformat().replace('+00:00', 'Z')


def reference(name, date, time, _, latitude, longitude_east):
    zone = 'Asia/Kolkata'
    birth = datetime.fromisoformat(date + 'T' + time).replace(tzinfo=ZoneInfo(zone))
    target = longitude(birth, swe.SUN)
    start = birth.replace(year=2026).astimezone(timezone.utc) - timedelta(days=5)
    previous = None
    events = {}
    for minute in range(12 * 1440):
        instant = start + timedelta(minutes=minute)
        d = (longitude(instant, swe.SUN) - target + 180) % 360 - 180
        if previous is not None:
            for level, key in [(-1, 'enter'), (0, 'exact'), (1, 'leave')]:
                if previous < level <= d and (key == 'enter' or 'enter' in events):
                    events[key] = instant
        if 'leave' in events:
            break
        previous = d
    return dict(name=name, birthInstantUtc=iso(birth.astimezone(timezone.utc)), timeZone=zone,
                latitude=latitude, longitude=longitude_east, instantUtc=iso(events['exact']),
                windowStartUtc=iso(events['enter'] - timedelta(hours=1)),
                windowEndUtc=iso(events['leave'] + timedelta(hours=1)),
                expected={k: iso(t) for k, t in events.items()})


if __name__ == '__main__':
    data = dict(source=f'pyswisseph {swe.version}, tropical Moshier, first minute at or after crossing',
                cases=[reference(*f) for f in FIXTURES])
    Path(__file__).with_name('western-transits.json').write_text(json.dumps(data, indent=2) + '\n')
