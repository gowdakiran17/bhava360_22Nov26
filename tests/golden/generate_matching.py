"""Rebuild the Lahiri matching benchmark using pyswisseph and the fixed pair reference."""
import csv
import json
from pathlib import Path
import swisseph as swe
from generate_vedic import FIXTURES, FLAGS, benchmark

HERE = Path(__file__).resolve().parent
REFERENCE = HERE.parents[1] / "kb/examples/matching-pair-reference.csv"


def reference_tables():
    # First-pada midpoints cover all 24 sign halves. Reindex the independently
    # transcribed factor columns by their actual inputs, without using engine matrices.
    tables = [{} for _ in range(18)]
    with REFERENCE.open() as stream:
        for row in csv.DictReader(stream):
            a, b = int(row["row_star"]), int(row["column_star"])
            points = row["north_at_first_pada"] + "," + row["south_at_first_pada"]
            for table, key, raw in zip(tables, keys((a-1)*48000+6000, (b-1)*48000+6000), points.split(",")):
                value = float(raw)
                if table.setdefault(key, value) != value:
                    raise ValueError("Inconsistent reference table")
    return tables


def keys(x, y):
    star = (int(x//48000)+1, int(y//48000)+1)
    sign = (int(x//108000), int(y//108000))
    half = (int(x//54000), int(y//54000))
    return [sign, half, star, star, sign, star, sign, star,
            star, star, star, star, star, sign, sign, sign, star, star]


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    tables = reference_tables()
    charts = []
    for fixture in FIXTURES:
        data = benchmark(*fixture, "known")
        arc = data["positions"]["moon"]["longitude"] * 3600
        charts.append(dict(name=data["name"], birthInstantUtc=data["utc"].replace("+00:00", "Z"),
                           latitude=data["latitude"], longitude=data["longitude"], timeZone=data["timeZone"],
                           moonArcsec=arc, sign=int(arc//108000)+1, star=int(arc//48000)+1, pada=int(arc//12000)%4+1))
    pairs = []
    for a in charts:
        for b in charts:
            if a is b:
                continue
            values = [table[key] for table, key in zip(tables, keys(a["moonArcsec"], b["moonArcsec"]))]
            pairs.append(dict(row=a["name"], column=b["name"], north=values[:8], south=list(map(bool, values[8:]))))
    result = dict(source="pyswisseph / matching-pair-reference.csv", version=swe.version, mode=1, charts=charts, pairs=pairs)
    HERE.joinpath("matching.json").write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
