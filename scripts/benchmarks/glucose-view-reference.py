"""Independent ZoneInfo observation/meal day membership and local offset labels.

Synthetic clocks only; expected results do not use the TypeScript formatter or
calendar partition. Prior calendar-duration references remain regression tests.
"""
import json,os,platform,runpy,subprocess
from datetime import datetime,timezone
from pathlib import Path
from zoneinfo import ZoneInfo
helper=runpy.run_path('scripts/benchmarks/timestamp-zoneinfo-reference.py')
base=['2026-11-01T05:30:00.123Z','2026-11-01T06:30:00.123Z','2026-11-01T23:55:00Z','2026-11-02T00:05:00Z']
meal_times=[('first-fold','2026-11-01T05:30:00.123Z','eaten'),('second-fold','2026-11-01T06:30:00.123Z','eaten'),('late','2026-11-02T00:00:00Z','eaten'),('after-span','2026-11-02T01:00:00Z','eaten'),('planned','2026-11-01T06:00:00Z','planned')]
CASES=[('America/New_York','2026-11-01',base),('UTC','2026-11-02',base),('Asia/Shanghai','2026-11-02',base),('Asia/Kathmandu','2026-11-02',base),
 ('Australia/Lord_Howe','2026-04-05',['2026-04-04T14:45:00Z','2026-04-04T15:15:00Z','2026-04-04T15:30:00Z']),
 ('Pacific/Apia','2011-12-30',['2011-12-30T09:55:00Z','2011-12-30T10:05:00Z']),
 ('Europe/Paris','1910-01-01',['1909-12-31T23:55:00.123Z','1910-01-01T00:05:00.123Z']),
 ('America/New_York','2026-03-08',['2026-03-08T06:55:00Z','2026-03-08T07:05:00Z'])]
def dt(t):return datetime.fromisoformat(t.replace('Z','+00:00'))
def label(t,z):return dt(t).astimezone(ZoneInfo(z)).isoformat(timespec='milliseconds')
rows=[]
for zone,day,times in CASES:
 readings=[{'t':t,'v':6+i} for i,t in enumerate(times)]
 meals=[{'id':id,'at':t,'status':status} for id,t,status in meal_times] if times==base else []
 ids=[i for i,r in enumerate(readings) if dt(r['t']).astimezone(ZoneInfo(zone)).date().isoformat()==day]
 dates=sorted(set(dt(t).astimezone(ZoneInfo(zone)).date().isoformat() for t in times))
 dated=[m['id'] for m in meals if m['status']=='eaten' and dt(m['at']).astimezone(ZoneInfo(zone)).date().isoformat()==day]
 markers=[m['id'] for m in meals if m['id'] in dated and ids and dt(times[ids[0]])<=dt(m['at'])<=dt(times[ids[-1]])]
 expected={'selectedUtc':[dt(times[i]).astimezone(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z') for i in ids],
 'selectedLocal':[label(times[i],zone) for i in ids],'allLocal':[label(t,zone) for t in times],'representedDates':dates,'datedMealIds':dated,'markerIds':markers}
 rows.append({'zone':zone,'day':day,'readings':readings,'meals':meals,'expected':expected})
worker=r"""
const fs=require('node:fs');const {buildGlucoseView,glucoseViewCsvRows}=require('./src/lib/glucose-view.ts');
const cases=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify({runtime:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz},outputs:cases.map(c=>{const v=buildGlucoseView(c.readings,c.meals,{timeZone:c.zone,selectedDay:c.day});return {selectedUtc:v.rows.map(r=>r.t),selectedLocal:glucoseViewCsvRows(v,{filename:'invented.csv',uploadedAt:'2026-12-16T00:00:00Z',personal:true},'selected-day').slice(1).map(r=>r[2]),allLocal:v.readings.map(r=>v.display.localIso(r.t)),representedDates:[...v.groups.keys()],datedMealIds:v.datedMeals.map(m=>m.id),markerIds:v.markers.map(m=>m.id)};})}));
"""
runs=[]
for device in ['Asia/Shanghai','America/New_York']:
 actual=json.loads(subprocess.run(['node','--import','tsx','-e',worker],input=json.dumps(rows),env={**os.environ,'TZ':device},capture_output=True,text=True,check=True).stdout)
 for case,out in zip(rows,actual['outputs']):assert case['expected']==out,(case['zone'],case['day'],case['expected'],out)
 runs.append({'deviceZone':device,'runtime':actual['runtime'],'passedCases':len(rows)})
result={'date':'2026-12-16','syntheticOnly':True,'reference':'Python datetime/ZoneInfo observation and meal calendar labels; no TypeScript-defined expected values','python':platform.python_version(),
 'databases':{z:helper['zone_data'](z) for z,_,_ in CASES},'cases':rows,'runs':runs,'checks':len(rows)*len(runs),'passed':len(rows)*len(runs),
 'limits':'Selected day membership, UTC-offset formatting and marker placement; not source-clock validation, all-zone conformance, meal-time inference or clinical validation.'}
Path('docs/validation/glucose-view-reference-2026-12-16.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({'checks':result['checks'],'passed':result['passed']}))
