"""Offline reference for natal states and points. Run with the project's dev venv."""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import swisseph as swe
import yaml
from generate_vedic import FIXTURES, FLAGS
from generate_panchang_dasha import jd

HERE = Path(__file__).resolve().parent
KB = HERE.parents[1] / 'kb/vedic'
def table(path):
    return yaml.safe_load((KB / (path + '.yaml')).read_text())

PLANETS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn']
CODES = [swe.SUN, swe.MOON, swe.MARS, swe.MERCURY, swe.JUPITER, swe.VENUS, swe.SATURN, swe.MEAN_NODE]
BODIES = PLANETS + ['rahu','ketu']
LORDS = [s['lord'] for s in table('signs/catalog')['signs']]
SIGNS = [s['id'] for s in table('signs/catalog')['signs']]
FRIENDS = {g:table('planets/'+g)['graha']['natural_friendships'] for g in PLANETS}
REL = table('dignity/relationships')
DIGNITY = table('dignity/sign-dignities')
ASPECT = table('aspects/full-graha')['inclusive_distances']
ORBS = table('states/combustion-orbs')['orbs']
KALA = dict(zip(PLANETS, [30,16,6,8,10,12,1]))
STATES = table('avasthas/shayanadi')['states']
BALADI = table('states/baladi')['state']
ZONE = ZoneInfo('Asia/Kolkata')

def reference(label,local,lat,lon):
    at=jd(local)
    def asc(t):
        return swe.houses_ex(t,lat,lon,b'W',swe.FLG_SIDEREAL)[1][0]
    def event(day,kind):
        status,t=swe.rise_trans(jd(day),swe.SUN,kind,(lon,lat,0),1013.25,15,swe.FLG_MOSEPH)
        assert status==0
        return t[0]
    midnight=local.replace(hour=0,minute=0,second=0,microsecond=0)
    if event(midnight,swe.CALC_RISE)>at:
        midnight-=timedelta(days=1)
    rise=event(midnight,swe.CALC_RISE)
    setting=event(midnight,swe.CALC_SET)
    day=at<setting
    start,end=(rise,setting) if day else (setting,event(midnight+timedelta(days=1),swe.CALC_RISE))
    slot=(6-midnight.isoweekday()%7-(0 if day else 4))%7
    width=(end-start)/8
    hours=(at-rise)*24
    pos={g:swe.calc_ut(at,code,FLAGS)[0] for g,code in zip(BODIES,CODES)}
    lng={g:v[0] for g,v in pos.items()}
    lng['ketu']=(lng['rahu']+180)%360
    sign={g:int(v//30) for g,v in lng.items()}
    a=asc(at); rising=int(a//30)
    stable=all(int(asc(at+i/1440)//30)==rising for i in range(-5,6))
    sun,moon=lng['sun'],lng['moon']
    dh=(sun+400/3)%360;vy=(-dh)%360;pa=(vy+180)%360;ind=(-pa)%360
    points=dict(dhuma=dh,vyatipata=vy,parivesha=pa,indrachapa=ind,upaketu=(ind+50/3)%360,
                gulika=asc(start+slot*width) if stable else None,mandi=asc(start+(slot+.5)*width) if stable else None)
    sunrise_sun=swe.calc_ut(rise,swe.SUN,FLAGS)[0][0]
    lagnas={key:(sunrise_sun+hours*rate)%360 for key,rate in [('hora',30),('ghati',75),('bhava',15)]}
    n=(KALA[LORDS[(rising+8)%12]]+KALA[LORDS[(sign['moon']+8)%12]])%12 or 12
    lagnas.update(sree=(a+360*((moon*27/360)%1))%360 if stable else None,
                  indu=(moon+(n-1)*30)%360 if stable else None,
                  pranapada=(sun+300*hours+[0,240,120][sign['sun']%3])%360)
    def count(i): return i+1 if i%2==0 else 12-i
    l,h=count(rising),count(int(lagnas['hora']//30))
    n=(l+h if l%2==h%2 else abs(l-h))%12 or 12
    varnada=(n if n%2 else 13-n) if stable else None
    benefic={'venus','jupiter'}
    if 0<(moon-sun)%360<=180:benefic.add('moon')
    joined={g:{p for p in BODIES if p!=g and sign[p]==sign[g]} for g in PLANETS}
    peers=joined['mercury']
    if len(peers-benefic)<=len(peers&benefic):benefic.add('mercury')
    states={}
    for ordinal,g in enumerate(PLANETS,1):
        s=sign[g]; lord=LORDS[s]; degree=lng[g]%30
        def relation(p):
            nat=FRIENDS[g]
            nature='friend' if p in nat['friends'] else 'enemy' if p in nat['enemies'] else 'neutral'
            return REL['matrix'][nature]['friend' if (sign[p]-s)%12+1 in REL['temporary_friends'] else 'enemy']
        friends={p for p in PLANETS if relation(p) in ('mitra','adhi-mitra')}
        enemies={p for p in PLANETS if relation(p) in ('shatru','adhi-shatru')}
        aspects={p for p in BODIES if p!=g and (s-sign[p])%12+1 in ASPECT[p]}
        d=DIGNITY['grahas'][g]; own=g==lord; exalt=d['exaltation']==SIGNS[s]
        rel=relation(lord); joined_g=joined[g]; adverse=bool(joined_g-benefic)
        deep=[]
        if exalt:deep.append('deepta')
        if own:deep.append('swastha')
        else:deep.append(dict(zip(['adhi-mitra','mitra','sama','shatru','adhi-shatru'],['pramudita','shanta','dina','duhkita','khala']))[rel])
        if adverse:deep.append('vikala')
        if g!='sun' and abs((lng[g]-sun+180)%360-180)<=ORBS['retrograde' if pos[g][3]<0 else 'direct'][g]:deep.append('kopa')
        lo,hi=DIGNITY['label_policy']['mt_degrees'][g]
        mt=d['moolatrikona_sign']==SIGNS[s] and lo<=degree<hi
        lajjita=bool(joined_g & {'mars','saturn','rahu','ketu'})
        disposition=dict(lajjita=(s-rising)%12==4 and lajjita if stable else None,
            garvita=exalt or mt,kshudhita=(not own and lord in enemies) or bool(enemies&joined_g) or 'saturn' in joined_g,
            trishita=s%4==3 and bool(enemies&aspects) and not bool(benefic&aspects),
            mudita=(not own and lord in friends) or bool(friends&(joined_g|aspects)) or 'jupiter' in joined_g,
            kshobhita='sun' in joined_g and bool((aspects-benefic)|(aspects&enemies)|(joined_g-benefic-{'sun'})))
        idx=((int(lng[g]*27/360)+1)*ordinal*(int(degree*9/30)+1)+int(moon*27/360)+1+int(hours*2.5)+rising+1)%12 or 12
        states[g]=dict(deeptadi=sorted(deep),jagradadi='jagrat' if own or exalt else 'sushupti' if d['debilitation']==SIGNS[s] or lord in enemies else 'swapna',
                       lajjitadi=disposition,shayanadi=next(k for k,v in STATES.items() if v==idx) if stable else None,
                       baladi=BALADI['even_sign_order' if s%2 else 'odd_sign_order'][int(degree//6)])
    return dict(label=label,utc=local.astimezone(timezone.utc).isoformat().replace('+00:00','Z'),latitude=lat,longitude=lon,
                rising=rising+1 if stable else None,points=points,lagnas=lagnas,varnada=varnada,states=states)

if __name__=='__main__':
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    rows=[reference(name,datetime.fromisoformat(day+'T'+clock).replace(tzinfo=ZONE),lat,lon)
          for name,day,clock,_,lat,lon in FIXTURES]
    def coverage():
        states=[s for row in rows for s in row['states'].values()]
        return (len({v for s in states for v in s['deeptadi']}),len({s['jagradadi'] for s in states}),
                len({k for s in states for k,v in s['lajjitadi'].items() if v}),
                len({s['shayanadi'] for s in states}-{None}),len({s['baladi'] for s in states}))
    for i in range(300):
        if coverage()==(9,3,6,12,5):break
        before=coverage()
        rows.append(reference('Scenario '+str(i+1),datetime(2030,1,1,12,tzinfo=ZONE)+timedelta(days=i*11,hours=i%12),12.97,77.59))
        if coverage()==before:rows.pop()
    assert coverage()==(9,3,6,12,5)
    HERE.joinpath('vedic-points.json').write_text(json.dumps(dict(source=f'pyswisseph / Swiss {swe.version}, Lahiri, Moshier, upper limb',cases=rows),indent=2)+'\n')
