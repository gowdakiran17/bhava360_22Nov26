"""Asha at synthetic destinations; independent sidereal whole-sign reference."""
import json
from pathlib import Path

import swisseph as swe

from generate_vedic import BODIES, FLAGS

swe.set_sid_mode(swe.SIDM_LAHIRI)
jd = swe.julday(1992, 3, 12, 10 / 60, swe.GREG_CAL)
positions = {name: swe.calc_ut(jd, code, FLAGS)[0][0] for name, code in BODIES.items()}
positions["ketu"] = (positions["rahu"] + 180) % 360


def reference(label, longitude):
    latitude = 12.97
    cusps, angles = swe.houses_ex(jd, latitude, longitude, b"W", swe.FLG_SIDEREAL)
    houses = {name: int(((lon - cusps[0]) % 360) // 30) + 1 for name, lon in positions.items()}
    return dict(id=label, latitude=latitude, longitude=longitude, ascendant=angles[0], houses=houses)


result = dict(source=f"pyswisseph / Swiss {swe.version}, Lahiri, W, mean node, Moshier",
              natal=reference("Asha", 77.59),
              destinations=[reference("nearby", 78), reference("west", -74), reference("boundary", 92.44)])
Path(__file__).with_name("vedic-relocation.json").write_text(json.dumps(result, indent=2) + "\n")
