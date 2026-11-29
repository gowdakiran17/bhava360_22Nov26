"""Generate independent mode-5 Moshier reference rows for the five synthetic charts."""
import json
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from itertools import accumulate
from pathlib import Path
import swisseph as swe
from generate_vedic import BODIES, FIXTURES, FLAGS

ORDER = ["ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury"]
YEARS = dict(zip(ORDER, [7, 20, 6, 10, 7, 18, 16, 19, 17]))
RULERS = "mars venus mercury moon sun mercury venus mars jupiter saturn saturn jupiter".split()
CLASSICAL = [g for g in BODIES if g != "rahu"]


def chart(fixture):
    name, date, time, _, lat, east = fixture
    zone = "Asia/Kolkata"
    utc = datetime.fromisoformat(f"{date}T{time}").replace(tzinfo=ZoneInfo(zone)).astimezone(timezone.utc)
    jd = swe.julday(utc.year, utc.month, utc.day, utc.hour + utc.minute/60)

    centres, angles = swe.houses_ex(jd, lat, east, b"O", swe.FLG_SIDEREAL)
    starts = [(c - (c - centres[i-1]) % 360 / 2) % 360 for i, c in enumerate(centres)]
    sign0 = int(angles[0] // 30)
    positions = {g: swe.calc_ut(jd, code, FLAGS)[0][0]
                 for g, code in {**BODIES, "rahu": swe.TRUE_NODE}.items()}
    positions["ketu"] = (positions["rahu"] + 180) % 360
    rows = {}
    for g, lon in positions.items():
        star, fraction = divmod(lon * 27 / 360, 1)
        i = int(star) % 9
        lords = ORDER[i:] + ORDER[:i]
        limits = accumulate(YEARS[p] for p in lords)
        sub = next(p for p, end in zip(lords, limits) if fraction * 120 < end)
        house = next(i+1 for i, s in enumerate(starts) if (lon-s) % 360 < (starts[(i+1)%12]-s) % 360)
        owned = sorted((s-sign0) % 12+1 for s, lord in enumerate(RULERS) if lord == g)
        rows[g] = dict(star=int(star)+1, starLord=lords[0], subLord=sub,
                       house=house, sign=int(lon//30)+1, owned=owned, pl=sorted({house,*owned}),
                       boundaryFlag=any(abs((lon-s+180)%360-180)<=1 for s in starts))
    for node in ["rahu", "ketu"]:
        s = rows[node]["sign"]
        conjoined = [g for g in CLASSICAL if rows[g]["sign"] == s]
        aspects = {"mars": [4, 8], "saturn": [3, 10], "jupiter": [5, 9]}
        aspected = [g for g in CLASSICAL if (s-rows[g]["sign"])%12+1 in [7,*aspects.get(g, [])]]
        lord = RULERS[s-1]
        rows[node]["agency"] = dict(dispositor=lord, conjoined=sorted(conjoined), aspectedBy=sorted(aspected))
        rows[node]["pl"] = sorted({rows[node]["house"]}.union(*(rows[g]["pl"] for g in [lord,*conjoined,*aspected])))
    for row in rows.values():
        row.update(nl=rows[row["starLord"]]["pl"], sl=rows[row["subLord"]]["pl"])
    return dict(name=name, rows=rows, birthInstantUtc=utc.isoformat().replace("+00:00","Z"),
                latitude=lat, longitude=east, timeZone=zone)


if __name__ == "__main__":
    swe.set_sid_mode(swe.SIDM_KRISHNAMURTI)
    data = dict(source="pyswisseph", version=swe.version, mode=5, backend="Moshier",
                fixtures=[chart(f) for f in FIXTURES])
    Path(__file__).with_name("nadi.json").write_text(json.dumps(data, indent=2)+"\n")
