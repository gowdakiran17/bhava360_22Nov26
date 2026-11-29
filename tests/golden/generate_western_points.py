"""Independent tropical point references, using the existing synthetic natal inputs."""
from datetime import datetime
import json
from pathlib import Path

import swisseph as swe

HERE = Path(__file__).parent
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED


def reference(chart):
    jd = datetime.fromisoformat(chart["birthInstantUtc"].replace("Z", "+00:00")).timestamp() / 86400 + 2440587.5
    lat, lon = chart["latitude"], chart["longitude"]
    code = b"P"
    try:
        _, angles = swe.houses_ex(jd, lat, lon, code)
    except swe.Error:
        code = b"W"
        _, angles = swe.houses_ex(jd, lat, lon, code)
    sun = swe.calc_ut(jd, swe.SUN, FLAGS)[0]
    moon = swe.calc_ut(jd, swe.MOON, FLAGS)[0]
    node = swe.calc_ut(jd, swe.MEAN_NODE, FLAGS)[0]
    altitude = swe.azalt(jd, swe.ECL2HOR, (lon, lat, 0), 1013.25, 15, sun[:3])[1]
    offset = moon[0] - sun[0] if altitude >= 0 else sun[0] - moon[0]
    houses = [set(), set()]
    for seconds in range(-120, 121, 5):
        sample = jd + seconds / 86400
        cusps, _ = swe.houses_ex(sample, lat, lon, code)
        north = swe.calc_ut(sample, swe.MEAN_NODE, FLAGS)[0][0]
        for occupied, point in zip(houses, (north, (north + 180) % 360)):
            occupied.add(next(i + 1 for i, cusp in enumerate(cusps)
                              if (point - cusp) % 360 < (cusps[(i + 1) % 12] - cusp) % 360))
    return dict(houses=[next(iter(h)) if len(h) == 1 else None for h in houses], name=chart["name"], north=node[0], speed=node[3], south=(node[0]+180)%360,
                sect="day" if altitude >= 0 else "night", fortune=(angles[0]+offset)%360)


if __name__ == "__main__":
    charts = json.loads((HERE / "western.json").read_text())["charts"]
    result = dict(source=f"pyswisseph {swe.version}, tropical Moshier", charts=list(map(reference, charts)))
    (HERE / "western-points.json").write_text(json.dumps(result, indent=2) + "\n")
