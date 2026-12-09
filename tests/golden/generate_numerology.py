"""Offline reference: independent integer arithmetic, Gregorian days and fixed alphabets."""
from collections import Counter
from datetime import date
import json
from pathlib import Path

PEOPLE = [('Asha','1999-01-20'), ('Ravi','1985-08-03'), ('Meera','2001-12-21'),
          ('Kabir','1978-06-09'), ('Dev','1995-01-05')]
TARGET = date(2026,11,29)
CHALDEAN = {c:n for n,group in enumerate(('AIJQY','BKR','CGLS','DMT','EHNX','UVW','OZ','FP'),1) for c in group}


def digit_sum(n):
    return sum(map(int,str(n)))


def root(n, master=False):
    while n>9 and not (master and n in (11,22,33)):
        n=digit_sum(n)
    return n


def chart(name, iso):
    birth=date.fromisoformat(iso)
    digits=iso.replace('-','')
    counts=Counter(map(int,digits))
    out={}
    for school in ('pythagorean','chaldean','ank-jyotish'):
        def collapse(n):
            return root(n,school=='pythagorean')
        birthday,month=collapse(birth.day),collapse(birth.month)
        y=collapse(birthday+month+collapse(TARGET.year))
        m=collapse(y+TARGET.month)
        values={'personal-year':y,'personal-month':m,'personal-day':collapse(m+TARGET.day)}
        if school=='ank-jyotish':
            values.update(moolank=birthday,bhagyank=root(sum(map(int,digits))))
        else:
            path=collapse(birthday+month+collapse(birth.year))
            values.update({'life-path':path,'birthday':birthday})
            letters=name.upper()
            for key,part in [('expression',letters),('soul-urge',[c for c in letters if c in 'AEIOU']),
                             ('personality',[c for c in letters if c not in 'AEIOU'])]:
                total=sum((ord(c)-65)%9+1 if school=='pythagorean' else CHALDEAN[c] for c in part)
                values[key]=collapse(total) if part else None
            if school=='pythagorean':
                values['maturity']=collapse(path+values['expression'])
            else:
                values['name-root']=values['expression']
        out[school]=values
    last=root(birth.year%100)
    male=root(((9 if birth.year>=2000 else 10)-last) or 9)
    female=root(last+(6 if birth.year>=2000 else 5))
    grid=[[counts[x] for x in row] for row in ((4,9,2),(3,5,7),(8,1,6))]
    return dict(name=name,birthDate=iso,metrics=out,grid=grid,
                kua={'male-convention':2 if male==5 else male,'female-convention':8 if female==5 else female})


if __name__=='__main__':
    reference={'targetDate':TARGET.isoformat(),'charts':[chart(*p) for p in PEOPLE]}
    Path(__file__).with_name('numerology.json').write_text(json.dumps(reference,indent=2)+'\n')
