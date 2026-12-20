"""Pinned all-record public extraction and independent exact-rational reference.
Only named source headers are interpreted. Headerless records remain unassessed.
No TypeScript or application calculation is invoked.
"""
import csv,hashlib,json,sys
from pathlib import Path
from datetime import datetime,timezone
from fractions import Fraction as F
from statistics import median
RAW=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/symphony-big-ideas-cohort-1.1.3')
OUT=Path('src/data/public-meal-cohort');OUT.mkdir(exist_ok=True)
pins=json.loads(Path('scripts/benchmarks/public-meal-cohort-sources.json').read_text())
base=json.loads(Path('src/data/public-meal-study.json').read_text())
for f in pins:
 assert hashlib.sha256((RAW/f['participant']/f['name']).read_bytes()).hexdigest()==f['sha256'], f"Pinned source changed: {f['url']}"
def instant(s):return datetime.strptime(s.strip(),'%Y-%m-%d %H:%M:%S').replace(tzinfo=timezone.utc)
def machine(d):return d.isoformat(timespec='milliseconds').replace('+00:00','Z')
def oracle(raw_values,times):
 def area(points,b):
  positive=net=F(0)
  for (ta,a),(tb,z) in zip(points,points[1:]):
   dt=tb-ta;x=a-b;y=z-b;net+=(x+y)*dt/2
   if x>=0 and y>=0:positive+=(x+y)*dt/2
   elif x>0:positive+=dt*x*x/(2*(x-y))
   elif y>0:positive+=dt*y*y/(2*(y-x))
  return positive,net
 def outcome(at):
  pts=[(F(int((t-at).total_seconds()),60),v) for t,v in raw_values]
  pre=[(m,v) for m,v in pts if -30<=m<0]
  b=median([v for _,v in pre]) if pre else None
  support=sum((min(F(120),z)-max(F(0),a) for (a,_),(z,_) in zip(pts,pts[1:]) if min(F(120),z)>max(F(0),a) and z-a<=15),F(0))
  def interp(m):
   for (a,x),(z,y) in zip(pts,pts[1:]):
    if a==m:return x
    if z==m:return y
    if a<m<z:return x+(y-x)*(m-a)/(z-a) if z-a<=15 else None
   return None
  right=next((m for m,_ in pts if m>=120),F(120))
  upper=max(F(120),right) if right<=135 else F(120)
  overlaps=sum(1 for other in times if other!=at and -120<=F(int((other-at).total_seconds()),60)<=upper)
  status='ready'
  if overlaps:status='overlap'
  elif len(pre)<2 or pre[-1][0]-pre[0][0]<10 or pre[-1][0]<-15 or any(z-a>15 for (a,_),(z,_) in zip(pre,pre[1:])):status='baseline'
  elif support!=120 or interp(F(0)) is None or interp(F(120)) is None:status='incomplete'
  metrics=None
  if status=='ready':
   post=[(F(0),interp(F(0)))]+[(m,v) for m,v in pts if 0<m<120]+[(F(120),interp(F(120)))]
   pos,net=area(post,b);peak=max(v for _,v in post);peak_at=next(m for m,v in post if v==peak);alt=area(post,sum(v for _,v in pre)/len(pre))[0]
   metrics={key:float(value) for key,value in {'iAuc':pos,'netAuc':net,'peak':peak,'peakRise':peak-b,'timeToPeak':peak_at,'at120':post[-1][1],'delta120':post[-1][1]-b,'meanBaselineIAuc':alt}.items()}
  return {'status':status,'baseline':float(b) if b is not None else None,'supportMinutes':float(support),'metrics':metrics}
 return [outcome(at) for at in times]
records=[]
for number in range(1,17):
 pid=f'{number:03d}'
 source={**base['source'],'participant':pid,'accessDate':'2026-12-21','files':[{k:v for k,v in f.items() if k not in ['participant','name']} for f in pins if f['participant']==pid]}
 cgm_rows=list(csv.DictReader((RAW/pid/f'Dexcom_{pid}.csv').open(encoding='utf-8-sig')))
 readings=[];raw_values=[]
 audit={'cgmRows':len(cgm_rows),'nonEgvRows':0,'invalidEgvRows':0,'foodRows':0,'invalidFoodRows':0,'separateDateTimeRows':[]}
 for r in cgm_rows:
  if r.get('Event Type')!='EGV':audit['nonEgvRows']+=1;continue
  try:
   at=instant(r['Timestamp (YYYY-MM-DDThh:mm:ss)']);v=F(r['Glucose Value (mg/dL)'])/18
   assert 1<=v<=40
  except (ValueError,KeyError,AssertionError,ZeroDivisionError):audit['invalidEgvRows']+=1;continue
  readings.append({'t':machine(at),'v':float(v)});raw_values.append((at,v))
 raw_values.sort();assert len(set(t for t,_ in raw_values))==len(raw_values),'Duplicate source times require review'
 food_path=RAW/pid/f'Food_Log_{pid}.csv'
 reader=csv.DictReader(food_path.open(encoding='utf-8-sig'))
 if not {'time_begin','logged_food'}.issubset(reader.fieldnames or []):
  food_count=sum(1 for row in csv.reader(food_path.open(encoding='utf-8-sig')))
  reason='Food log has no named header. Timing/food column positions and nutrients are not assumed.'
  packet={'status':'unassessed','source':source,'reason':reason}
  records.append({'participant':pid,'status':'unassessed','reason':reason,'readings':len(readings),'foodRows':food_count,'occasions':None,'ready':None,'held':None,'counts':None})
 else:
  groups={};unknown_rows=[]
  for index,r in enumerate(reader,2):
   audit['foodRows']+=1
   stamp=r.get('time_begin','').strip();basis='time_begin'
   if not stamp and r.get('date','').strip() and r.get('time','').strip():
    # This is an explicit source date + time, not a guessed or interpolated intake.
    stamp=r['date'].strip()+' '+r['time'].strip();basis='source date + time'
   try:at=instant(stamp)
   except ValueError:unknown_rows.append(index);audit['invalidFoodRows']+=1;continue
   if basis!='time_begin':audit['separateDateTimeRows'].append(index)
   def val(key):
    text=(r.get(key) or '').strip();return None if not text else float(text)
   item={'sourceRow':index,'name':r.get('logged_food','').strip(),'amount':r.get('amount',''),'unit':r.get('unit',''),'kcal':val('calorie'),'carbs':val('total_carb'),'protein':val('protein'),'fat':val('total_fat'),'fiber':val('dietary_fiber'),'timingBasis':basis,'sourceDate':r.get('date',''),'sourceTimeField':r.get('time',r.get('time_of_day','')),'sourceTimeBegin':r.get('time_begin','')}
   groups.setdefault(at,[]).append(item)
  if unknown_rows:raise ValueError(f'{pid}: unresolved intake rows {unknown_rows}; do not silently exclude')
  events=[{'id':f'big-ideas-{pid}-{i+1}','at':machine(at),'status':'eaten','sourceTime':at.strftime('%Y-%m-%d %H:%M:%S'),'name':' + '.join(item['name'] or '(label not supplied)' for item in foods),'foods':foods} for i,(at,foods) in enumerate(sorted(groups.items()))]
  expected=[{'id':event['id'],**out} for event,out in zip(events,oracle(raw_values,list(sorted(groups))))]
  counts={s:sum(e['status']==s for e in expected) for s in ['ready','overlap','baseline','incomplete']}
  data={'source':source,'clockConvention':base['clockConvention'],'conversion':base['conversion'],'audit':audit,'readings':readings,'events':events}
  packet={'status':'available','study':data,'reference':{'source':source,'method':'Independent raw-CSV Python/Fractions implementation of unchanged meal-response v1','expected':expected}}
  records.append({'participant':pid,'status':'available','readings':len(readings),'foodRows':audit['foodRows'],'occasions':len(events),'ready':counts['ready'],'held':len(events)-counts['ready'],'counts':counts,'separateDateTimeRows':audit['separateDateTimeRows']})
 (OUT/f'{pid}.json').write_text(json.dumps(packet,separators=(',',':'))+'\n')
 print(pid,{k:v for k,v in records[-1].items() if k not in ['reason']})
index={'dataset':base['source']['dataset'],'version':'1.1.3','sourceUrl':base['source']['url'],'licenseUrl':base['source']['licenseUrl'],'accessDate':'2026-12-21','records':records,'totals':{'sourceRecords':16,'assessableRecords':sum(r['status']=='available' for r in records),'unassessedRecords':sum(r['status']=='unassessed' for r in records),'assessableOccasions':sum(r['occasions'] or 0 for r in records),'ready':sum(r['ready'] or 0 for r in records),'held':sum(r['held'] or 0 for r in records)}}
(OUT/'catalog.json').write_text(json.dumps(index,indent=2)+'\n')
print(index['totals'])
