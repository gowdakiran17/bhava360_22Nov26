"""Independent window probes for Asha, using the existing pyswisseph birth-period reference."""
import json
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe
from generate_panchang_dasha import reference
from generate_vedic import FIXTURES


def utc(day):
    return datetime.fromtimestamp((day - 2440587.5) * 86400, timezone.utc).isoformat().replace('+00:00', 'Z')


if __name__ == '__main__':
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    _, date, clock, _, lat, lon = FIXTURES[0]
    zone = 'Asia/Kolkata'
    local = datetime.fromisoformat(date+'T'+clock).replace(tzinfo=ZoneInfo(zone))
    periods = reference('Asha', local, zone, lat, lon)['active']
    cases = []
    for level, (_, _, boundary) in zip(('maha', 'antar', 'pratyantar'), periods):
        cases.append(dict(level=level, at=utc(boundary), start=utc(boundary-1), end=utc(boundary+1)))
    result = dict(source='pyswisseph '+version('pyswisseph')+' / Moshier / Lahiri / Julian year',
                  active=[r[0] for r in periods[:3]], boundaries=cases)
    Path(__file__).with_name('vedic-dasha-window.json').write_text(json.dumps(result, indent=2)+'\n')
