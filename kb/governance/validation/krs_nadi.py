"""Private KRS Nadi profile. House numbers stay inside the held profile."""

from fractions import Fraction
import re

import swisseph as swe

from krs_lens import BANNED, DATE

GATE = "krs-nadi"
PROFILE = "krs-nadi-v1"
R1, R2 = ("nadi.krs-nadi." + slug for slug in ("r1-sign-d9-house", "r2-edge-feet"))
NAVAMSA = Fraction(10, 3)
EXCLUDED = re.compile(
    r"\b(?:divorce|affair|spouse|health|relocation|fear|lucky|crystals?)\b"
    r"|ವಿಚ್ಛೇದನ|ಅನೈತಿಕ ಸಂಬಂಧ|ಜೀವನಸಂಗಾತಿ|तलाक|तलाक़|जीवनसाथी|विवाहेतर",
    re.I,
)


def map_house(asc, house, precision):
    if asc is None or precision != "exact":
        return None
    asc = Fraction(str(asc)) % 360
    d1_sign = (asc // 30 + house - 1) % 12
    d9_lagna = (asc // NAVAMSA) % 12
    offset = asc % NAVAMSA
    return 1 + (d1_sign - d9_lagna) % 12, min(offset, NAVAMSA - offset) <= Fraction(
        1, 2
    )


def feet(longitude, body, asc=None, unknown=False, edge=1):
    if longitude is None or (unknown and body == "moon"):
        return None, None
    sign, degree = divmod(Fraction(str(longitude)) % 360, 30)
    signs = [sign]
    if degree <= edge:
        signs.append((sign - 1) % 12)
    elif 30 - degree <= edge:
        signs.append((sign + 1) % 12)
    houses = (
        None
        if unknown or asc is None
        else [1 + (s - int(asc // 30)) % 12 for s in signs]
    )
    return signs, houses


def validate(rules, read, require, root):
    profiles = read("shared/conventions/profiles.yaml")
    gate = profiles["calculation_profiles"][GATE]
    require(
        gate["enabled"] is False
        and gate["status"] == "held"
        and gate["visibility"] == "admin-only",
        GATE,
    )
    p = profiles["doctrine_profiles"][PROFILE]
    require(
        (
            p["calculation"],
            p["zodiac"],
            p["ayanamsa"],
            p["houses"],
            p["d9_method"],
            p["d9_house_origin"],
        )
        == (GATE, "sidereal", "Lahiri", "whole-sign", "BPHS", "D9 lagna"),
        PROFILE,
    )
    require(
        set(read("governance/review/identifiers.yaml")["krs_nadi_batch_1"])
        == {rid for rid, r in rules.items() if r.get("feature_gate") == GATE}
        == {R1, R2, *("nadi.krs-nadi." + slug for slug in NEW_TAGS)},
        "KRS Nadi inventory",
    )
    validate_new(rules, read, require)
    titles = ["KRS Nadi video (untitled c)", "KRS Nadi Navamsa 4", "KRS Nadi degrees"]
    refs = {
        R1: [(0, "00:11"), (0, "00:27"), (1, "01:34"), (1, "01:50")],
        R2: [(2, t) for t in ("01:06", "01:21", "02:13", "07:44")],
    }
    for rid in (R1, R2):
        r = rules[rid]
        require(
            (
                r["approval"],
                r["status"],
                r["visibility"],
                r["tag"],
                r["doctrine_profile"],
                r["remedy"],
            )
            == ("draft", "held", "admin-only", "KRS-specific", PROFILE, None),
            rid,
        )
        require(
            r["native_review"] == {"kn": "pending", "hi": "pending"}
            and r["evidence"]["direction"]
            == r["evidence"]["weight_class"]
            == "context",
            rid,
        )
        require(
            all(
                s["edition"] == "krs-nadi-course-private"
                and s["verification"] == "locator_medium"
                for s in r["sources"]
            )
            and [s["other_locator"] for s in r["sources"]]
            == [f"KRS Nadi course video: {titles[i]} @{t}" for i, t in refs[rid]],
            rid + " sources",
        )
        require("user_text" not in r and not DATE.search(str(r)), rid + " copy scope")
    lines = rules[R1]["krs"]["pair_lines"]
    require(
        len(lines) == 4
        and {(l["d1_house"], l["d9_house"]) for l in lines}
        == {(7, 3), (4, 12), (2, 8), (6, 2)},
        "R1 pair coverage",
    )
    for line in lines:
        require(set(line) == {"d1_house", "d9_house", "en", "kn", "hi"}, "R1 locales")
        for lang, modal in [("en", r"\b(?:may|can)\b"), ("kn", "ಬಹುದು"), ("hi", "सकत")]:
            text = line[lang]
            require(
                re.search(modal, text, re.I)
                and not (
                    BANNED.search(text)
                    or EXCLUDED.search(text)
                    or DATE.search(text)
                    or re.search(r"\d", text)
                ),
                "R1 private preview " + lang,
            )
    require(
        rules[R1]["krs"]["required_precision"]
        == p["r1"]["required_precision"]
        == "exact"
        and rules[R1]["krs"]["low_confidence_edge_degrees"]
        == p["r1"]["low_confidence_within_d9_edge_degrees"]
        == 0.5,
        R1,
    )
    edge, rule = p["edge"], rules[R2]["krs"]
    require(
        edge["default_degrees"] == rule["default_edge_degrees"] == 1
        and edge["admin_alternative_degrees"] == rule["admin_alternative_degrees"] == 2
        and edge["inclusive"]
        and edge["motion"] == rule["motion"] == "any"
        and "pair_lines" not in rule
        and rule["unknown_time"]
        == {"output": "sign feet only", "exclude": ["moon"], "house_feet": None}
        and rules[R2]["traditions_differ"][0]["variant"] == "teacher-inconsistent",
        R2,
    )
    degree = p["same_degree"]
    require(
        degree["maximum_degrees"] == 1
        and degree["inclusive"]
        and degree["include_nodes"]
        and not degree["include_ascendant"]
        and degree["coordinate"] == "longitude modulo 30",
        "degree policy",
    )

    def same(a, b):
        d = abs((a % 30) - (b % 30))
        return min(d, 30 - d) <= degree["maximum_degrees"]

    require(
        same(29, 60) and not same(28.99, 60) and same(12, 132), "circular same degree"
    )
    facts = read("shared/fact-dictionary/catalog.yaml")["facts"]
    for suffix in ("d9_house", "r1_low_confidence", "edge", "sign_feet", "house_feet"):
        fact = facts["krs.nadi." + suffix]
        require(
            fact["producer"] == "nadi.krs-nadi"
            and fact["dependencies"]
            and fact["unknown_if"],
            suffix,
        )
    fixture = read("examples/krs-nadi-reference.yaml")
    require(not DATE.search(str(fixture)), "KRS Nadi fixture dates")
    a = read("examples/fixtures/asha.yaml")
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    asc = swe.houses_ex(
        a["julian_day"], a["latitude"], a["longitude"], b"W", swe.FLG_SIDEREAL
    )[1][0]
    f = fixture["r1"]["Asha"]
    require(
        abs(asc - f["ascendant"]) < 1e-6
        and [map_house(asc, h, "exact") for h in range(1, 13)]
        == [(h, False) for h in f["d9_houses_in_d1_house_order"]],
        "Asha D9 houses",
    )
    b = fixture["r1"]["synthetic_boundary"]
    require(
        map_house(b["ascendant"], b["d1_house"], "exact") == (b["d9_house"], True)
        and map_house(0.5, 1, "exact") == (1, True)
        and map_house(0.501, 1, "exact") == (1, False)
        and all(
            map_house(asc, 1, precision) is None for precision in ("unknown", "±5 min")
        ),
        "R1 precision",
    )
    ravi = fixture["r2"]["Ravi"]
    for case in ravi["cases"]:
        require(
            feet(case["longitude"], "mars", ravi["ascendant"])[1] == case["houses"],
            "Ravi boundary feet",
        )
    require(
        feet(1, "rahu")[0] == [0, 11]
        and feet(28.99, "rahu")[0] == [0]
        and feet(28, "ketu", edge=2)[0] == [0, 1]
        and feet(29, "sun", 10, True) == ([0, 1], None)
        and feet(29, "moon", 10, True) == (None, None),
        "R2 threshold and unknown time",
    )
    print(
        "KRS Nadi: ten held rules, four trilingual pairs and boundary fixtures passed."
    )


NEW_TAGS = {
    "r3-trine-strings": "Nadi BNN-style",
    "r4-same-degree": "KRS-specific",
    "r5-adjacent-forward-link": "Nadi BNN-style",
    "r6-exchange-9l-10l-teaching": "KRS-specific",
    "r6-exchange-9l-10l-yoga": "CLASSICAL",
    "r7-exchange-jupiter-mercury-studious": "MODERN/POPULAR",
    "r7-exchange-jupiter-mercury-yoga": "CLASSICAL",
    "r8-career-pulls": "Nadi BNN-style",
}


def validate_new(rules, read, require):
    prefix = "nadi.krs-nadi."
    batch = {slug: rules[prefix + slug] for slug in NEW_TAGS}
    for slug, r in batch.items():
        require(
            (
                r["approval"],
                r["status"],
                r["visibility"],
                r["remedy"],
                r["tag"],
                r["doctrine_profile"],
            )
            == ("draft", "held", "admin-only", None, NEW_TAGS[slug], PROFILE),
            slug,
        )
        require(
            r["native_review"] == {"kn": "pending", "hi": "pending"}
            and r["evidence"]["direction"] == r["evidence"]["weight_class"] == "context"
            and not DATE.search(str(r)),
            slug,
        )
        for s in r["sources"]:
            if s["work_id"] == "bphs":
                require(slug == "r6-exchange-9l-10l-yoga" and s["chapter"], slug)
            else:
                require(
                    s["edition"] == "krs-nadi-course-private"
                    and re.fullmatch(
                        r"KRS Nadi course video: (KRS Nadi degrees|Billionaire chart) @\d\d:\d\d",
                        s["other_locator"],
                    ),
                    slug,
                )
        if slug.endswith(("-teaching", "-studious", "-pulls")):
            t = r["user_text"]
            require(
                set(t) == {"en", "kn", "hi"}
                and re.search(r"\b(may|can)\b", t["en"], re.I)
                and "ಬಹುದು" in t["kn"]
                and "सक" in t["hi"]
                and all(
                    not (EXCLUDED.search(v) or BANNED.search(v) or re.search(r"\d", v))
                    for v in t.values()
                ),
                slug,
            )
        elif slug.startswith(("r3", "r4", "r5")):
            require(r["user_text"] is None, slug)
        else:
            require(r.get("user_text") is None, slug)
    for number, label in (("r6", "-teaching"), ("r7", "-studious")):
        (yoga,) = [
            r
            for slug, r in batch.items()
            if slug.startswith(number) and slug.endswith("-yoga")
        ]
        (preview,) = [r for slug, r in batch.items() if slug.endswith(label)]
        require(
            preview["krs"]["requires_rule"] == yoga["id"]
            and preview["conditions"] == yoga["conditions"],
            label,
        )

    cases = read("examples/krs-nadi-reference.yaml")
    meera = cases["Meera"]
    orb = read("shared/conventions/profiles.yaml")["doctrine_profiles"][PROFILE][
        "same_degree"
    ]["maximum_degrees"]

    def contact(first, second, unknown=False):
        if "ascendant" in (first, second) or (unknown and "moon" in (first, second)):
            return None
        positions = meera["positions"]
        distance = abs(positions[first] % 30 - positions[second] % 30)
        return min(distance, 30 - distance) <= orb

    require(
        contact(*meera["wrapped_pair"])
        and not contact("mercury", "mars")
        and contact("mercury", "moon", True) is None
        and contact("ascendant", "mercury") is None,
        "Meera R4",
    )

    k = cases["Kabir"]
    signs = {body: int(deg // 30) for body, deg in k["positions"].items()}
    origin = k["origin"]
    positions, _ = feet(k["positions"][origin], origin)
    offsets = batch["r3-trine-strings"]["krs"]["sign_offsets"]

    def linked(start, offsets):
        return [
            b for b, s in signs.items() if b != origin and (s - start) % 12 in offsets
        ]

    require(
        [linked(s, offsets) for s in positions] == k["strings"], "Kabir trine strings"
    )
    require(
        linked(signs[origin], [batch["r5-adjacent-forward-link"]["krs"]["sign_offset"]])
        == k["forward"],
        "Kabir forward",
    )

    zodiac = "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces".split()
    rulers = [read(f"vedic/signs/{s}.yaml")["rasi"]["ruler"].lower() for s in zodiac]

    def exchange(asc, locations):
        if asc is None:
            return None
        lagna = int(asc // 30)
        a, b = (rulers[(lagna + h - 1) % 12] for h in (9, 10))
        if a == b:
            return "not applicable"
        return (
            rulers[int(locations[a] // 30)] == b
            and rulers[int(locations[b] // 30)] == a
        )

    require(
        exchange(k["exchange"]["asc"], k["exchange"]) is True
        and exchange(k["shared_lord_asc"], {}) == "not applicable",
        "Kabir exchange",
    )
    dev = cases["Dev"]
    pos = dev["positions"]
    params = batch["r7-exchange-jupiter-mercury-yoga"]["krs"]
    require(
        all(zodiac[pos[b] // 30] in params[b + "_in"] for b in ("jupiter", "mercury"))
        and exchange(None, pos) is None
        and map_house(None, 1, dev["precision"]) is None
        and feet(pos["mercury"], "mercury", unknown=True) == ([8], None),
        "Dev unknown time",
    )
    signs = {b: v // 30 for b, v in pos.items()}
    pulls = {
        "business": dev["mercury_retrograde"] and signs["mercury"] == signs["saturn"],
        "technical": len({signs[b] % 4 for b in ("mercury", "saturn", "rahu")}) == 1,
        "analysis": signs["mercury"] == signs["sun"],
    }
    require([k for k, v in pulls.items() if v] == dev["pulls"], "Dev work interests")
