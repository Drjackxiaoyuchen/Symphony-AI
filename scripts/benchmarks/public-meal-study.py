"""Build an attributed timing-only public extract and an independent rational oracle.

Inputs: the two v1.1.3 participant 001 files, downloaded from the URLs in metadata.
No application/TypeScript code is called. Source local clock is a numerical axis,
not authenticated UTC. No food portion or missing nutrient is imputed.
"""
import csv, hashlib, json, sys
from pathlib import Path
from datetime import datetime, timezone
from fractions import Fraction as F
from statistics import median
raw=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/symphony-big-ideas-1.1.3')
base='https://physionet.org/files/big-ideas-glycemic-wearable/1.1.3/001/'
files=['Dexcom_001.csv','Food_Log_001.csv']
pinned_sha256={'Dexcom_001.csv': '6333b21185f23834ab929e5d8bf9045bbed6268cdfd5030adab3c7d5ef689ef5', 'Food_Log_001.csv': 'f3811306821427602c43a1a99d1b215d8dd1a1bce9edc627b33360975b2bcace'}
for f in files:
 assert hashlib.sha256((raw/f).read_bytes()).hexdigest()==pinned_sha256[f], f'Pinned public input changed: {f}'
source={'dataset':'BIG IDEAs Lab Glycemic Variability and Wearable Device Data','version':'1.1.3','participant':'001','url':'https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/','doi':'10.13026/aw6y-fc44','authors':'Cho, P., Kim, J., Bent, B., & Dunn, J. (2026)','license':'ODC-By 1.0','licenseUrl':'https://opendatacommons.org/licenses/by/1-0/','accessDate':'2026-12-20','files':[{'url':base+f,'sha256':hashlib.sha256((raw/f).read_bytes()).hexdigest(),'bytes':(raw/f).stat().st_size} for f in files],'notice':'Contains information from BIG IDEAs Lab Glycemic Variability and Wearable Device Data, made available under the ODC Attribution License.'}
clock='Source wall-clock labels are used as a fixed arithmetic axis. A Z suffix is a computational anchor only, not a verified UTC offset. Display source time directly; no device-timezone conversion. No absolute-time or DST accuracy is established.'
def instant(s):
 d=datetime.strptime(s.strip(),'%Y-%m-%d %H:%M:%S');return d.replace(tzinfo=timezone.utc)
def machine(d):return d.isoformat(timespec='milliseconds').replace('+00:00','Z')
readings=[]; raw_values=[];audit={'cgmRows':0,'nonEgvRows':0,'invalidEgvRows':0,'foodRows':0,'invalidFoodRows':0}
for r in csv.DictReader((raw/files[0]).open(encoding='utf-8-sig')):
 audit['cgmRows']+=1
 if r['Event Type']!='EGV':audit['nonEgvRows']+=1;continue
 try:
  at=instant(r['Timestamp (YYYY-MM-DDThh:mm:ss)']);v=F(r['Glucose Value (mg/dL)'])/18
  if not F(1)<=v<=F(40):raise ValueError('out of range')
 except (ValueError,KeyError,ZeroDivisionError):audit['invalidEgvRows']+=1;continue
 readings.append({'t':machine(at),'v':float(v)});raw_values.append((at,v))
groups={}
for index,r in enumerate(csv.DictReader((raw/files[1]).open(encoding='utf-8-sig')),2):
 audit['foodRows']+=1
 try:at=instant(r['time_begin']);name=r['logged_food'].strip();assert name
 except (ValueError,KeyError,AssertionError):audit['invalidFoodRows']+=1;continue
 def val(key):
  s=r.get(key,'').strip()
  return None if not s else float(s)
 item={'sourceRow':index,'name':name,'amount':r['amount'],'unit':r['unit'],'kcal':val('calorie'),'carbs':val('total_carb'),'protein':val('protein'),'fat':val('total_fat'),'fiber':val('dietary_fiber')}
 groups.setdefault(at,[]).append(item)
events=[{'id':f'big-ideas-001-{i+1}','at':machine(at),'status':'eaten','sourceTime':at.strftime('%Y-%m-%d %H:%M:%S'),'name':' + '.join(item['name'] for item in foods),'foods':foods} for i,(at,foods) in enumerate(sorted(groups.items()))]
raw_values.sort(); times=[instant(e['sourceTime']) for e in events]
# Keep all valid source points; compare source duplicates explicitly instead of assuming uniqueness.
assert len(set(t for t,_ in raw_values))==len(raw_values),'Study needs explicit duplicate policy'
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
expected=[{'id':e['id'],**outcome(at)} for e,at in zip(events,times)]
payload={'source':source,'clockConvention':clock,'conversion':'EGV mg/dL divided by 18 to mmol/L; valid range 1–40 mmol/L. Metadata/alerts excluded.','audit':audit,'readings':readings,'events':events}
Path('src/data/public-meal-study.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
Path('docs/validation/public-meal-study-reference-2026-12-20.json').write_text(json.dumps({'source':source,'clockConvention':clock,'method':'Independent Python/Fractions recreation of declared meal-response v1, not the study publication model','expected':expected},indent=2)+'\n')
print({'readings':len(readings),'foodRows':audit['foodRows'],'events':len(events),'statusCounts':{s:sum(e['status']==s for e in expected) for s in ['ready','overlap','baseline','incomplete']},'audit':audit})
