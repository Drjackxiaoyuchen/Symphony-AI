"""Independent exact-rational oracle for area, net area and peaks; no TS calls."""
from pathlib import Path
from fractions import Fraction as F
from datetime import datetime,timedelta,timezone
import json,random
root=Path(__file__).resolve().parents[2]
def integrate(points,baseline):
 b=F(str(baseline));positive=F(0);net=F(0)
 for a,z in zip(points,points[1:]):
  x=F(str(a['glucose']))-b;y=F(str(z['glucose']))-b;dt=F(str(z['minute']))-F(str(a['minute']))
  net+=(x+y)*dt/2
  if x>=0 and y>=0:positive+=(x+y)*dt/2
  elif x*y<0:
   height=max(x,y);positive+=dt*height*height/(2*abs(y-x))
 return {'positive':float(positive),'net':float(net),'exactPositive':str(positive),'exactNet':str(net)}
published=[{'minute':t,'glucose':v} for t,v in zip([0,15,30,45,60,90,120],[3.67,6.11,6.06,4.44,3.17,3.61,4.00])]
math=[{'name':'Brouns 2005 Table 5 / Fig 12','points':published,'baseline':3.67,'expected':integrate(published,3.67),'publishedRoundedArea':86.0,'note':'The published illustration rounds intermediate terms; compare unrounded table-value arithmetic separately. Not a CGM validation.'}]
for name,values in [('cross-up',[-1,1]),('cross-down',[2,-1]),('below',[-3,-1]),('positive',[2,3]),('zero',[0,0])]:
 points=[{'minute':t,'glucose':v} for t,v in zip([0,10],values)];math.append({'name':name,'points':points,'baseline':0,'expected':integrate(points,0)})
rng=random.Random(20261217);cases=[];at=datetime(2026,12,1,23,55,tzinfo=timezone.utc)
for i in range(60):
 times=[0]
 while times[-1]<120:times.append(min(120,times[-1]+rng.randint(1,15)))
 points=[{'minute':t,'glucose':rng.randint(25,110)/10} for t in times]
 readings=[{'t':(at+timedelta(minutes=t)).isoformat().replace('+00:00','Z'),'v':5} for t in [-30,-25,-20,-15,-10,-5]]
 readings += [{'t':(at+timedelta(minutes=p['minute'])).isoformat().replace('+00:00','Z'),'v':p['glucose']} for p in points]
 peak=max(p['glucose'] for p in points)
 cases.append({'name':'irregular-'+str(i),'at':at.isoformat().replace('+00:00','Z'),'readings':readings,'expected':{**integrate(points,5),'peak':peak,'peakRise':peak-5,'timeToPeak':next(p['minute'] for p in points if p['glucose']==peak),'delta120':points[-1]['glucose']-5}})
output={'date':'2026-12-17','reference':'Python fractions exact rational integration, independently specified irregular samples, fixed seed 20261217','publishedSource':'Brouns et al. DOI 10.1079/NRR2005100, Table 5 and Fig 12','mathCases':math,'pipelineCases':cases}
p=root/'docs/validation/meal-response-reference-2026-12-17.json';p.write_text(json.dumps(output,indent=2)+'\n')
print('Exact-rational expectations:',len(math),'integration cases and',len(cases),'complete irregular meal windows')
print('Published table, unrounded:',math[0]['expected'])
