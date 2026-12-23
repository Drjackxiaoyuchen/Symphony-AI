"""Independent exact-rational reference; no TypeScript or application imports.

Run from repository root: python3 scripts/benchmarks/meal-insights-reference.py
Prints invented fixtures/expectations, not participant observations.
"""
from fractions import Fraction as F
from statistics import median
import json
import sys
from pathlib import Path
from datetime import datetime

OFFSETS = [-15, -5, 0, 5, 15]

def interpolate(points, t):
    exact = [y for x, y in points if x == t]
    if exact:
        return exact[0]
    for (x, y), (xx, yy) in zip(points, points[1:]):
        if x < t < xx and xx-x <= 15:
            return y+(yy-y)*F(t-x, xx-x)
    return None

def integrate(points, baseline, lo, hi):
    # Insert both integration boundaries AND each zero crossing, then sum
    # trapezoids only after partitioning into sign-homogeneous intervals.
    knots = [(lo, interpolate(points, lo))]
    knots += [(x, y) for x, y in points if lo < x < hi]
    knots += [(hi, interpolate(points, hi))]
    expanded = []
    for a, b in zip(knots, knots[1:]):
        expanded.append(a)
        if (a[1]-baseline)*(b[1]-baseline) < 0:
            root = a[0]+(b[0]-a[0])*(baseline-a[1])/(b[1]-a[1])
            expanded.append((root, baseline))
    expanded.append(knots[-1])
    positive = net = F(0)
    for (x, y), (xx, yy) in zip(expanded, expanded[1:]):
        area = (xx-x)*((y-baseline)+(yy-baseline))/2
        net += area
        if y >= baseline and yy >= baseline:
            positive += area
    return positive, net

def evaluate(raw, onset, other):
    points = [(x-onset, y) for x, y in raw]
    pre = [(x, y) for x, y in points if -30 <= x < 0]
    base = median([y for x, y in pre]) if pre else None
    support = sum((min(F(120), xx)-max(F(0), x)) for (x, y), (xx, yy) in zip(points, points[1:]) if xx-x <= 15 and min(F(120), xx)>max(F(0), x))
    right = next((x for x, y in points if x >= 120), F(120))
    upper = right if right <= 135 else F(120)
    count = sum(-120 <= m-onset <= upper for m in other)
    result = dict(status="ready", baseline=float(base) if base is not None else None, support=float(support), overlapCount=count, area=None, early=None, late=None)
    if count:
        result['status'] = 'overlap'
    elif len(pre) < 2 or pre[-1][0]-pre[0][0] < 10 or pre[-1][0] < -15 or any(b[0]-a[0] > 15 for a,b in zip(pre,pre[1:])):
        result['status'] = 'baseline'
    elif support != 120 or interpolate(points,0) is None or interpolate(points,120) is None:
        result['status'] = 'incomplete'
    else:
        area, net = integrate(points, base, 0, 120)
        early, en = integrate(points, base, 0, 60)
        late, ln = integrate(points, base, 60, 120)
        assert area == early+late and net == en+ln
        result.update(area=float(area), early=float(early), late=float(late), lateShare=float(100*late/area) if area else None, at60=float(interpolate(points,60)), net=float(net))
    return result

cases = []
for shape in range(6):
    for layout in range(3):
        times = list(range(-60, 181, 5)) if layout != 2 else sorted(set(list(range(-60,181,7))+[180]))
        def glucose(t):
            if shape == 0: return F(5)
            if shape == 1: return F(5)+max(F(0), 2-F(abs(t-45),30)) if t>0 else F(5)
            if shape == 2: return F(6)-F(max(t,0),120)
            if shape == 3: return F(5)+F(((t+60)//10)%5-2,2)
            if shape == 4: return F(5)+F(t,200)+max(F(0),1-F(abs(t-80),40))
            return F(5)+max(F(0),3-F(abs(t-115),5))
        raw = [(F(t), glucose(t)) for t in times]
        other = [F(125)] if layout == 1 else []
        cases.append(dict(id=f"shape-{shape}-layout-{layout}", readings=[[float(x),float(y)] for x,y in raw], otherMinutes=[float(m) for m in other], scenarios=[dict(offsetMinutes=o, **evaluate(raw,F(o),other)) for o in OFFSETS]))
for kind in ['gap', 'truncated', 'sparse-baseline']:
    times = [t for t in range(-60,181,5) if not(kind=='gap' and 45<t<80) and not(kind=='truncated' and (t < -30 or t>120)) and not(kind=='sparse-baseline' and -60<t<0)]
    raw = [(F(t),F(5)+max(F(0),2-F(abs(t-40),40))) for t in times]
    cases.append(dict(id=kind, readings=[[float(x),float(y)] for x,y in raw], otherMinutes=[], scenarios=[dict(offsetMinutes=o, **evaluate(raw,F(o),[])) for o in OFFSETS]))
if '--public' in sys.argv:
    packet = json.loads(Path('src/data/public-meal-cohort/016.json').read_text())
    study = packet['study']
    def seconds(text):
        return F(str(datetime.fromisoformat(text.replace('Z','+00:00')).timestamp()))
    raw = [(seconds(r['t'])/60,F(str(r['v']))) for r in study['readings']]
    public = []
    for event in study['events']:
        onset = seconds(event['at'])/60
        other = [seconds(e['at'])/60 for e in study['events'] if e['id'] != event['id']]
        public.append(dict(id=event['id'],scenarios=[dict(offsetMinutes=o,**evaluate(raw,onset+o,other)) for o in OFFSETS]))
    print(json.dumps(dict(method="independent-python-fractions-meal-insights-v1",origin="Existing licensed BIG IDEAs 1.1.3 participant 016 projection, not a new raw-source extraction or clinical validation",source=study['source'],expected=public),indent=2))
else:
    print(json.dumps(dict(method="independent-python-fractions-meal-insights-v1", origin="invented reference cases", cases=cases),indent=2))
