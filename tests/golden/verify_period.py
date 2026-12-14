"""Compare offline pyswisseph calculations to observations from the real TS engines."""

import json
import subprocess
import sys
from collections import Counter
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from itertools import pairwise
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe
from generate_panchang_dasha import ORDER, YEARS, jd
from generate_vedic import FIXTURES, FLAGS
from generate_western_horoscope_v2 import ASPECTS

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tests/period"))
from scan_dates import build

BODIES = [
    "sun",
    "moon",
    "mercury",
    "venus",
    "mars",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
    "pluto",
]
counts = Counter()


@lru_cache(maxsize=32768)
def position(t, body, sidereal=False):
    return swe.calc_ut(
        t, getattr(swe, body.upper()), FLAGS if sidereal else swe.FLG_MOSEPH
    )[0][0]


def midpoint_crossings(start, end, value, step):
    """Find transitions of a discrete value in short brackets, then bisect."""
    t = start
    while t < end:
        right = min(t + step, end)
        initial = value(t)
        if initial != value(right):
            lo, hi = t, right
            while hi - lo > 1e-8:
                mid = (lo + hi) / 2
                if value(mid) == initial:
                    lo = mid
                else:
                    hi = mid
            yield (lo + hi) / 2
        t = right


def epoch(stamp):
    return jd(datetime.fromisoformat(stamp.replace("Z", "+00:00")))


def compare(kind, actual, expected, seconds=60):
    assert len(actual) == len(expected), (kind, actual, expected)
    for (key, t), (ref, u) in zip(sorted(actual), sorted(expected)):
        assert key == ref and abs(t - u) * 86400 <= seconds, (
            kind,
            key,
            ref,
            (t - u) * 86400,
        )
        counts[kind] += 1


def midnight(day, zone):
    return jd(datetime.combine(day, time(), ZoneInfo(zone)))


def birth(index):
    _, d, t, *_ = FIXTURES[index]
    return jd(
        datetime.fromisoformat(d + "T" + t).replace(tzinfo=ZoneInfo("Asia/Kolkata"))
    )


def signed(x):
    return (x + 180) % 360 - 180


def natal_targets():
    t = birth(0)
    lat, lon = FIXTURES[0][-2:]
    axes = swe.houses_ex(t, lat, lon, b"P")[1]
    return {**{b: position(t, b) for b in BODIES}, "asc": axes[0], "mc": axes[1]}


def daily(row, zone, targets):
    d = date.fromisoformat(row["localDate"])
    start, end = midnight(d, zone), midnight(d + timedelta(days=1), zone)
    city = (77.59, 12.97, 0) if zone == "Asia/Kolkata" else (-118.24, 34.05, 0)
    for key, flag in [("rise", swe.CALC_RISE), ("set", swe.CALC_SET)]:
        code, times = swe.rise_trans(
            start, swe.SUN, flag, city, 1013.25, 15, swe.FLG_MOSEPH
        )
        assert code == 0
        compare(key, [(key, epoch(row[key]))], [(key, times[0])], 120)

    def cells(t):
        lon = position(t, "moon", True)
        return int(lon * 27 / 360), int(lon / 30)

    star, sign = cells(birth(0))
    for index, field in enumerate(["moonStar", "moonSign"]):
        edges = list(
            midpoint_crossings(start, end, lambda t, i=index: cells(t)[i], 1 / 24)
        )
        segments = row["segments"]
        actual = [
            epoch(b["startUtc"]) for a, b in pairwise(segments) if a[field] != b[field]
        ]
        compare(field, [(field, t) for t in actual], [(field, t) for t in edges])
    for s in segments:
        n, r = cells((epoch(s["startUtc"]) + epoch(s["endUtc"])) / 2)
        assert (s["moonStar"], s["moonSign"], s["chandraHouse"], s["tara"]) == (
            n + 1,
            r + 1,
            (r - sign) % 12 + 1,
            (n - star) % 27 % 9 + 1,
        )
        counts["tara/chandra"] += 1
    expected = []
    for mover in BODIES[:5]:
        for target, natal in targets.items():
            for aspect, angles in ASPECTS.items():
                for angle in angles:

                    def delta(t, mover=mover, natal=natal, angle=angle):
                        return signed(position(t, mover) - natal - angle)

                    for t in midpoint_crossings(
                        start, end, lambda t: delta(t) >= 0, 1 / 24
                    ):
                        if abs(delta(t)) < 0.001:
                            expected.append((f"{mover}/{target}/{aspect}", t))
    compare(
        "local exacts", [(v["key"], epoch(v["at"])) for v in row["exacts"]], expected
    )


def monthly(row, zone, targets):
    start, end = [midnight(date(2026, m, 1), zone) for m in (11, 12)]
    expected = []
    for mover in BODIES[5:]:
        for target, natal in targets.items():
            for aspect, angles in ASPECTS.items():
                for angle in angles:

                    def inside(t, mover=mover, natal=natal, angle=angle):
                        return abs(signed(position(t, mover) - natal - angle)) <= 1

                    edges = [start, *midpoint_crossings(start, end, inside, 0.25), end]
                    for a, b in pairwise(edges):
                        if inside((a + b) / 2):
                            key = (mover, target, aspect)
                            expected.extend(
                                [(key + ("enter",), a), (key + ("leave",), b)]
                            )
    actual = [
        ((s["mover"], s["target"], s["aspect"], kind), epoch(p[field]))
        for s in row["series"]
        for p in s["passes"]
        for kind, field in [("enter", "startUtc"), ("leave", "endUtc")]
    ]
    compare("slow window edges", actual, expected)
    expected = []
    for kind, angle in [("new", 0), ("full", 180)]:

        def phase(t, angle=angle):
            return signed(position(t, "moon") - position(t, "sun") - angle)

        for t in midpoint_crossings(start, end, lambda t: phase(t) >= 0, 0.25):
            if abs(phase(t)) < 0.001:
                expected.extend(
                    [
                        ((kind, k), t)
                        for k, v in targets.items()
                        if abs(signed(position(t, "moon") - v)) <= 3
                    ]
                )
    compare(
        "lunations",
        [((v["kind"], v["target"]), epoch(v["exactUtc"])) for v in row["lunations"]],
        expected,
    )


def other_events(row, zone):
    def transitions(key, start, end, value):
        edges = list(
            midpoint_crossings(midnight(start, zone), midnight(end, zone), value, 0.25)
        )
        compare(
            key, [(key, epoch(v["atUtc"])) for v in row[key]], [(key, t) for t in edges]
        )

    transitions(
        "stations",
        date(2027, 2, 8),
        date(2027, 2, 15),
        lambda t: swe.calc_ut(t, swe.MERCURY, FLAGS)[0][3] > 0,
    )
    transitions(
        "sankranti",
        date(2027, 2, 1),
        date(2027, 3, 1),
        lambda t: int(position(t, "sun", True) / 30),
    )
    t = birth(1)
    phase = position(t, "moon", True) * 27 / 360
    lord = int(phase) % 9
    t -= phase % 1 * YEARS[lord] * 365.25
    start, end = [midnight(date(2027, m, 1), zone) for m in (11, 12)]
    expected = []
    while t < end:
        a = t
        for offset in range(9):
            i = (lord + offset) % 9
            if start <= a < end:
                expected.append((ORDER[i], a))
            a += YEARS[lord] * 365.25 * YEARS[i] / 120
        t += YEARS[lord] * 365.25
        lord = (lord + 1) % 9
    compare(
        "antar", [(v["toLord"], epoch(v["atUtc"])) for v in row["boundaries"]], expected
    )


def main():
    assert build() == json.loads((ROOT / "tests/period/dates.json").read_text())
    out = subprocess.check_output(
        [
            "pnpm",
            "--filter",
            "@bhava360/db",
            "exec",
            "tsx",
            str(ROOT / "tests/period/snapshot.ts"),
        ],
        cwd=ROOT,
    )
    rows = json.loads(out)
    assert [r["zone"] for r in rows] == ["Asia/Kolkata", "America/Los_Angeles"]
    targets = natal_targets()
    # The daily Mercury square remains inside the one-degree transit orb
    # at the opening midnight for both ends of Asha's birth-time interval.
    start = midnight(date(2027, 9, 18), "Asia/Kolkata")
    for offset in [-1 / 24, 0, 1 / 24]:
        natal = position(birth(0) + offset, "mercury")
        assert abs(signed(position(start, "mercury") - natal + 90)) <= 1
        counts["stable Mercury square controls"] += 1
    for row in rows:
        assert [d["localDate"] for d in row["days"]] == build()["dates"]
        for day in row["days"]:
            daily(day, row["zone"], targets)
        monthly(row, row["zone"], targets)
        other_events(row, row["zone"])
    assert all(
        counts[k]
        for k in [
            "rise",
            "set",
            "moonStar",
            "moonSign",
            "tara/chandra",
            "local exacts",
            "slow window edges",
            "lunations",
            "stations",
            "sankranti",
            "antar",
        ]
    )
    print(f"pyswisseph {swe.version}, both zones:", dict(counts))


if __name__ == "__main__":
    main()
