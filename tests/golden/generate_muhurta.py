"""Independent Moshier/Lahiri election samples and solar boundaries for Bengaluru."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import swisseph as swe
from generate_vedic import FIXTURES, FLAGS, benchmark

HERE = Path(__file__).parent
LAT, EAST = 12.97, 77.59
ZONE = timezone(timedelta(hours=5, minutes=30))
swe.set_sid_mode(swe.SIDM_LAHIRI)


def sample(t):
    def lon(body):
        return swe.calc_ut(t, body, FLAGS)[0][0]
    moon, sun = lon(swe.MOON), lon(swe.SUN)
    asc = swe.houses_ex(t, LAT, EAST, b"W", swe.FLG_SIDEREAL)[1][0]
    elongation = (moon-sun) % 360
    return dict(star=int(moon*27/360), quarter=int(moon*108/360)%4+1,
                tithi=int(elongation//12)+1, karana=int(elongation//6),
                yoga=int(((moon+sun)%360)*27/360)+1, sign=int(moon//30),
                lagna=int(asc//30))


def utc(jd):
    return datetime.fromtimestamp((jd-2440587.5)*86400, timezone.utc).isoformat().replace("+00:00", "Z")


def election(date, activity, people):
    midnight = datetime.fromisoformat(date).replace(tzinfo=ZONE)
    jd = midnight.timestamp()/86400+2440587.5
    def event(flag):
        status, ts = swe.rise_trans(jd, swe.SUN, flag, (EAST,LAT,0), 1013.25, 15, swe.FLG_MOSEPH)
        assert status == 0
        return ts[0]
    rise, setting = event(swe.CALC_RISE), event(swe.CALC_SET)
    weekday = (midnight.weekday()+1)%7
    slot = [8,2,7,5,6,4,3][weekday]
    eighth = (setting-rise)/8
    probes = []
    for h in range(6,18):
        t = jd + (h+0.35)/24
        s = sample(t)
        p = []
        for person in people:
            moon = person["natalMoon"]
            p.append(dict(chartId=person["chartId"],tara=1+(s["star"]-int(moon*27/360))%27%9,
                          chandra=1+(s["sign"]-int(moon//30))%12))
        probes.append(dict(at=utc(t), **s, people=p,
                           remainder=(s["tithi"]+weekday+1+s["star"]+1+s["lagna"]+1)%9))
    return dict(activity=activity, startUtc=utc(jd),endUtc=utc(jd+1),ids=[p["chartId"] for p in people],
                rise=utc(rise),set=utc(setting),rahu=[utc(rise+(slot-1)*eighth),utc(rise+slot*eighth)],probes=probes)


def venus_transition():
    def combust(t):
        venus = swe.calc_ut(t, swe.VENUS, FLAGS)[0]
        sun = swe.calc_ut(t, swe.SUN, FLAGS)[0][0]
        return abs((venus[0]-sun+180)%360-180) <= (8 if venus[3]<0 else 10)
    lo = swe.julday(2032, 1, 1, 0)
    for _ in range(730):
        hi = lo + 1
        if combust(lo) != combust(hi):
            incoming = combust(hi)
            while hi-lo > 1e-8:
                mid = (lo+hi)/2
                if combust(mid) == incoming:
                    hi = mid
                else:
                    lo = mid
            return dict(at=utc(hi), startUtc=utc(hi-0.01), endUtc=utc(hi+0.01), incoming=incoming)
        lo = hi
    raise ValueError("Expected a Venus threshold crossing")


if __name__ == "__main__":
    people = []
    for f in FIXTURES:
        c = benchmark(*f, "known")
        people.append(dict(chartId=f[0], birthInstantUtc=c["utc"].replace("+00:00","Z"),timeZone=c["timeZone"],
                           natalMoon=c["positions"]["moon"]["longitude"]))
    days = [election("2032-05-20","marriage",people[:2]), election("2032-03-18","business-start",people[2:3]),
            election("2032-12-17","travel",people[3:4])]
    HERE.joinpath("muhurta.json").write_text(json.dumps(dict(source="pyswisseph",version=swe.version,people=people,days=days,venus=venus_transition()),indent=2)+"\n")
