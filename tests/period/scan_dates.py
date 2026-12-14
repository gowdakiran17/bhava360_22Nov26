"""Reproduce the synthetic 2027 coverage calendar with offline Moshier."""

import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "golden"))
from generate_panchang_dasha import YEARS, jd
from generate_vedic import FIXTURES, FLAGS

ZONE = ZoneInfo("Asia/Kolkata")


def build():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    start = jd(datetime(2027, 1, 1, tzinfo=ZONE))

    def civil(t):
        return datetime.fromtimestamp((t - 2440587.5) * 86400, ZONE).date().isoformat()

    def moon(t):
        return swe.calc_ut(t, swe.MOON, FLAGS)[0][0]

    def saturn(t):
        return int(swe.calc_ut(t, swe.SATURN, FLAGS)[0][0] / 30)

    def speed(t):
        return swe.calc_ut(t, swe.MERCURY, FLAGS)[0][3]

    _, day, clock, *_ = FIXTURES[0]
    birth = jd(datetime.fromisoformat(day + "T" + clock).replace(tzinfo=ZONE))
    events = {
        "solarEclipse": civil(swe.sol_eclipse_when_glob(start, swe.FLG_MOSEPH)[1][0])
    }
    for name, d, clock, *_ in FIXTURES[1:2]:  # snapshot.ts checks Ravi’s antar boundary
        when = jd(datetime.fromisoformat(d + "T" + clock).replace(tzinfo=ZONE))
        phase = moon(when) * 27 / 360
        lord = int(phase) % 9
        maha = when - phase % 1 * YEARS[lord] * 365.25
        while maha < start + 365:
            antar = maha
            for offset in range(9):
                if start <= antar < start + 365:
                    events.setdefault("antar" + name, civil(antar))
                antar += YEARS[lord] * 365.25 * YEARS[(lord + offset) % 9] / 120
            maha += YEARS[lord] * 365.25
            lord = (lord + 1) % 9
        if len(events) > 1:
            break
    natal = int(moon(birth) / 30)
    for i in range(365):
        a = start + i
        if saturn(a) != saturn(a + 1) and saturn(a + 1) == (natal + 2) % 12:
            events["ashaSadeSatiEnd"] = civil(a + 0.5)
        if speed(a) * speed(a + 1) < 0:
            events.setdefault("mercuryStation", civil(a + 0.5))
        if (int(moon(a + 0.5) / 30) - natal) % 12 == 7:
            events.setdefault("ashaChandrashtama", civil(a + 0.5))
    assert len(events) == 5, events
    dates = {*events.values(), "2027-12-31"}
    for i in range(30):
        dates.add(civil(start + round(i * 364 / 29) + 0.5))
        if len(dates) == 30:
            break
    assert len(dates) == 30
    return {"events": events, "dates": sorted(dates)}


if __name__ == "__main__":
    print(json.dumps(build(), indent=2))
