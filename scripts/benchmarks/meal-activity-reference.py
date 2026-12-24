"""Independent rational interval-occupancy oracle, never imports application code.
Run from repo root; all intervals are invented, not participant activity.
"""
from fractions import Fraction as F
import json, random
rng=random.Random(20261224)
def expected(rows):
    # Atomic cells between ALL boundaries; midpoint occupancy, not sorted merging.
    completed=[(F(str(r['start'])),F(str(r['start']))+F(str(r['duration']))) for r in rows if r['status']=='completed']
    def occupied(lo,hi):
        points=sorted(set([F(lo),F(hi)]+[v for a,b in completed for v in (a,b) if lo<v<hi]))
        return float(sum((b-a for a,b in zip(points,points[1:]) if any(x<=(a+b)/2<y for x,y in completed)),F(0)))
    visible=[r for r in rows if F(str(r['start']))<120 and F(str(r['start']))+F(str(r['duration']))>-30]
    return dict(baselineMinutes=occupied(-30,0),firstHourMinutes=occupied(0,60),secondHourMinutes=occupied(60,120),postMealMinutes=occupied(0,120),completedCount=sum(r['status']=='completed' for r in visible),plannedCount=sum(r['status']=='planned' for r in visible),sessionIds=[r['id'] for r in sorted(visible,key=lambda r:(r['start'],r['id']))])
cases=[]
special=[[],[(-45,15),(-30,30),(0,60),(60,60),(120,10)],[(-1300,1440)],[(20,15),(30,15),(60,30)],[(0,.25),(.25,.25),(.4,.1)]]
for i in range(85):
    raw=special[i] if i<len(special) else [(rng.randrange(-1800,500)/4,rng.randrange(1,5761)/4) for _ in range(rng.randrange(1,35))]
    rows=[dict(id=f's-{j:03}',start=start,duration=duration,status='planned' if (i+j)%5==0 else 'completed') for j,(start,duration) in enumerate(raw)]
    cases.append(dict(id=f'case-{i:02}',sessions=rows,expected=expected(rows)))
print(json.dumps(dict(method='independent-fractions-atomic-occupancy-v1',origin='invented activity interval cases',cases=cases),separators=(',',':')))
