"""Independent UTC-second-grid calendar/support reference, synthetic data only.

Python ZoneInfo supplies labels at each UTC second; this does not reuse the
TypeScript offset probes, transition bisection or civil-hour partition algorithm.
"""
import json, math, os, platform, runpy, subprocess
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
helper=runpy.run_path('scripts/benchmarks/timestamp-zoneinfo-reference.py')
CASES=[
 ('America/New_York','2026-03-08T05:00:00Z','2026-03-09T04:00:00Z'),
 ('America/New_York','2026-11-01T04:00:00Z','2026-11-02T05:00:00Z'),
 ('Australia/Lord_Howe','2026-10-03T13:30:00Z','2026-10-04T13:00:00Z'),
 ('Australia/Lord_Howe','2026-04-04T13:00:00Z','2026-04-05T13:30:00Z'),
 ('Asia/Kathmandu','1985-12-31T18:30:00Z','1986-01-01T18:15:00Z'),
 ('Africa/Monrovia','1972-01-07T00:44:30Z','1972-01-08T00:00:00Z'),
 ('Europe/Paris','1911-03-09T23:50:39Z','1911-03-11T00:00:00Z'),
 ('Pacific/Kwajalein','1969-09-29T13:00:00Z','1969-10-01T12:00:00Z'),
 ('Pacific/Apia','2011-12-29T10:00:00Z','2011-12-31T10:00:00Z'),
 ('UTC','2026-12-01T23:58:00Z','2026-12-02T01:00:00Z'),
]
def stamp(s): return int(datetime.fromisoformat(s.replace('Z','+00:00')).timestamp())
def iso(t): return datetime.fromtimestamp(t,timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
def quantile(values,p):
 if not values:return None
 values=sorted(values); i=(len(values)-1)*p; a=math.floor(i); b=math.ceil(i)
 return values[a]+(values[b]-values[a])*(i-a)
rows=[]
for case_index,(zone,first,last) in enumerate(CASES):
 start,target=stamp(first),stamp(last)
 count=math.ceil((target-start)/300)
 drop=[20,21,22,23,24,25] if case_index==0 else []
 readings=[{'t':iso(start+i*300),'v':12 if i%3==0 else 6} for i in range(count) if i not in drop]
 times=[stamp(r['t']) for r in readings]; end=times[-1]+300
 tz=ZoneInfo(zone)
 local_days=[datetime.fromtimestamp(t,timezone.utc).astimezone(tz).date().isoformat() for t in times]
 bucket={}; profile=[[] for _ in range(24)]; profile_days=[set() for _ in range(24)]
 for t,r in zip(times,readings):
  local=datetime.fromtimestamp(t,timezone.utc).astimezone(tz);profile[local.hour].append(r['v']);profile_days[local.hour].add(local.date().isoformat())
 # Include whole calendar days; only retain labels touched by the observation window.
 touched=set(); index=0
 for t in range((start//86400-2)*86400,(end//86400+3)*86400):
  local=datetime.fromtimestamp(t,timezone.utc).astimezone(tz); key=local.date().isoformat()
  day=bucket.setdefault(key,[[0,0,0,0,0] for _ in range(24)])
  cell=day[local.hour];cell[0]+=1
  if start<=t<end:
   touched.add(key);cell[1]+=1
   while index+1<len(times) and times[index+1]<=t:index+=1
   if 0<=t-times[index]<300:
    cell[2]+=1;cell[3]+=int(3.9<=readings[index]['v']<=10);cell[4]+=readings[index]['v']
 first_day,last_day=min(touched),max(touched)
 # Missing calendar dates (including the skipped Apia date) remain explicit.
 days=[]; day_number=datetime.fromisoformat(first_day).date().toordinal()
 while day_number<=datetime.fromisoformat(last_day).date().toordinal():
  key=datetime.fromordinal(day_number).date().isoformat(); values=bucket.get(key,[[0]*5 for _ in range(24)])
  days.append({'day':key,'hours':[[v/60 for v in c] for c in values]});day_number+=1
 totals=[sum(c[j] for d in days for c in d['hours']) for j in range(5)]
 expected={'days':days,'summary':{'days':len(set(local_days)),'windowMinutes':(end-start)/60,'observedMinutes':totals[2],
    'inRangeMinutes':totals[3],'avg':totals[4]/totals[2],'tir':100*totals[3]/totals[2]},
   'profile':[{'hour':f'{h:02}:00','n':len(profile[h]),'days':len(profile_days[h]),
     **{name:quantile(profile[h],p) for name,p in [('p05',.05),('p25',.25),('median',.5),('p75',.75),('p95',.95)]}} for h in range(24)]}
 rows.append({'zone':zone,'start':first,'count':count,'dropIndices':drop,'readings':readings,'expected':expected})
worker=r"""
const fs=require('node:fs');const {buildCgmQuality}=require('./src/lib/cgm-quality.ts');const {computeStats,buildAgp}=require('./src/lib/cgm.ts');
const rows=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify({runtime:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz},outputs:rows.map(r=>{
const q=buildCgmQuality(r.readings,r.zone),s=computeStats(r.readings,r.zone);return {days:q.days.map(d=>({day:d.day,hours:d.hours.map(c=>[c.calendarMinutes,c.windowMinutes,c.observedMinutes,c.inRangeMinutes,c.glucoseMinutes])})),summary:{days:s.days,windowMinutes:q.windowMinutes,observedMinutes:q.observedMinutes,inRangeMinutes:q.inRangeMinutes,avg:s.avg,tir:s.tir},profile:buildAgp(r.readings,r.zone)};
})}));
"""
def close(a,b,path=''):
 if isinstance(a,dict):
  assert a.keys()==b.keys(),path
  for key in a:close(a[key],b[key],path+'/'+str(key))
 elif isinstance(a,list):
  assert len(a)==len(b),path
  for i,(x,y) in enumerate(zip(a,b)):close(x,y,path+'/'+str(i))
 elif isinstance(a,(int,float)) and a is not None:
  assert abs(a-b)<1e-7,(path,a,b)
 else:assert a==b,(path,a,b)
runs=[]
for device in ['Asia/Shanghai','America/New_York']:
 observed=json.loads(subprocess.run(['node','--import','tsx','-e',worker],input=json.dumps(rows),env={**os.environ,'TZ':device},capture_output=True,text=True,check=True).stdout)
 for row,actual in zip(rows,observed['outputs']):close(row['expected'],actual,row['zone'])
 runs.append({'deviceZone':device,'runtime':observed['runtime'],'passedCases':len(rows)})
for row in rows:del row['readings']
result={'date':'2026-12-15','syntheticOnly':True,'reference':'Python datetime/ZoneInfo UTC-second grid; independent calendar labels and left-hold support integration',
 'python':platform.python_version(),'databases':{z:helper['zone_data'](z) for z,_,_ in CASES},'cases':rows,'runs':runs,'checks':len(rows)*len(runs),'passed':len(rows)*len(runs),
 'limits':'Selected second-aligned cases; not exhaustive tzdb conformance, subsecond transition validation, source authentication or clinical validity.'}
Path('docs/validation/cgm-report-zone-reference-2026-12-15.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({'checks':result['checks'],'passed':result['passed']}))
