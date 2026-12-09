"""Independent Lahiri/Moshier benchmark. Run from a dev venv with pyswisseph."""
import json
from pathlib import Path
import swisseph as swe
from generate_vedic import BODIES, FLAGS, FIXTURES, benchmark

swe.set_sid_mode(swe.SIDM_LAHIRI)
start = swe.julday(2020, 1, 1, 0)
end = swe.julday(2040, 1, 1, 0)


def crossings(origin, first=start):
    def cell(t):
        lon = swe.calc_ut(t, swe.SATURN, FLAGS)[0][0]
        return int(((lon - origin) % 360) // 30)

    rows = [[first, cell(first)]]
    t = first
    while t < end:
        right = min(end, t + 0.5)
        if cell(right) != rows[-1][1]:
            lo, hi = t, right
            while hi - lo > 1e-8:
                mid = (lo + hi) / 2
                if cell(mid) == rows[-1][1]:
                    lo = mid
                else:
                    hi = mid
            rows.append([hi, cell(right)])
        t = right
    return rows


asha = benchmark(*FIXTURES[0], "known")
kb = json.loads((Path(__file__).resolve().parents[2] / "kb/dist-json/admin/vedic.json").read_text())
bindu = kb["resources"]["vedic/strength/ashtakavarga/bindu.yaml"]
kakshya = kb["rules"]["vedic.strength-ashtakavarga.kakshya"]["rule"]["calculation"]
natal = {p: int(row["longitude"] // 30) for p, row in asha["positions"].items()}
natal["lagna"] = int(asha["lagna"] // 30)
snapshot = {}
for p in bindu["offsets"]:
    longitude = swe.calc_ut(start, BODIES[p], FLAGS)[0][0]
    sector = int(longitude // 30)
    index = int(longitude % 30 * 60 // kakshya["width_arcminutes"])
    lord = kakshya["lords"][index]
    contributors = [g for g, houses in bindu["offsets"][p].items() if (sector - natal[g]) % 12 + 1 in houses]
    count = len(contributors)
    band = next(band for band, (lo, hi) in bindu["transit_bands"].items() if lo <= count <= hi)
    snapshot[p] = dict(bindus=count, band=band, index=index, lord=lord, contributorBit=lord in contributors)
result = {"ashaBav": snapshot,"provenance": {"source": "pyswisseph", "version": swe.version, "frame": "Lahiri/Moshier"},
          "start": start, "end": end, "saturn": crossings(0),
          "ashaDegree": crossings(asha["positions"]["moon"]["longitude"] - 45, swe.julday(2019, 1, 1, 0))}
Path(__file__).with_name("gochara.json").write_text(json.dumps(result, indent=2) + "\n")
