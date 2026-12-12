"""Independent standard-library reference for selected fold scenarios.

Python ZoneInfo defines candidates; Python duration arithmetic defines expected
metrics under Symphony's documented support recipe. No application TS defines
expectations. This reproduces a recipe, not a published clinical estimator.
"""
import argparse
from datetime import datetime, timezone
from itertools import product
import json
import math
import os
from pathlib import Path
import platform
import runpy
import subprocess

helpers = runpy.run_path("scripts/benchmarks/timestamp-zoneinfo-reference.py")
reference, zone_data = helpers["reference"], helpers["zone_data"]
CASES = [
    {"id":"nonuniform-new-york", "zone":"America/New_York", "rows":[
        ["2026-11-01T00:55:00",2],["2026-11-01T01:00:00",6],
        ["2026-11-01T01:07:00",12],["2026-11-01T02:02:00",8]]},
    {"id":"later-collision", "zone":"America/New_York", "rows":[
        ["2026-11-01T01:30:00",6],["2026-11-01T01:30:00-05:00",8]]},
    {"id":"one-retained-fold", "zone":"America/New_York", "rows":[["2026-11-01T01:30:00",6]]},
    {"id":"half-hour-lord-howe", "zone":"Australia/Lord_Howe", "rows":[
        ["2026-04-05T01:25:00",3.9],["2026-04-05T01:35:00",10],
        ["2026-04-05T01:45:00",13.9],["2026-04-05T02:05:00",14]]},
    {"id":"23-hour-kwajalein", "zone":"Pacific/Kwajalein", "rows":[
        ["1969-09-30T01:05:00",2],["1969-09-30T12:30:00",6],
        ["1969-09-30T23:55:00",12],["1969-10-01T00:05:00",10]]},
    {"id":"subminute-paris", "zone":"Europe/Paris", "rows":[
        ["1911-03-10T23:50:30",3],["1911-03-10T23:55:30.500",6],
        ["1911-03-11T00:01:00",12]]},
    {"id":"mixed-assignment-counterexample", "zone":"America/New_York", "rows":[
        ["2026-11-01T01:00:00",2],["2026-11-01T01:07:00",2],
        ["2026-11-01T04:55:00Z",2],["2026-11-01T05:04:00Z",6]]},
]


def ms(text):
    return round(datetime.fromisoformat(text.replace("Z","+00:00")).timestamp()*1000)


def iso(value):
    return datetime.fromtimestamp(value/1000, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z")


def summary(rows):
    ordered = sorted(rows, key=lambda r:r["t"])
    intervals = sorted((b["t"]-a["t"])/60000 for a,b in zip(ordered,ordered[1:]) if 0 < b["t"]-a["t"] <= 1200000)
    cadence = intervals[len(intervals)//2] if intervals else 5
    weights = [min(cadence,(ordered[i+1]["t"]-row["t"])/60000) if i+1<len(ordered) else cadence for i,row in enumerate(ordered)]
    observed = sum(weights)
    window = (ordered[-1]["t"]-ordered[0]["t"])/60000 + cadence
    mean = sum(row["v"]*weight for row,weight in zip(ordered,weights))/observed
    variance = sum(weight*(row["v"]-mean)**2 for row,weight in zip(ordered,weights))/observed
    return {"count":len(rows),"meanMmolL":mean,
            "tirPercent":sum(weight for row,weight in zip(ordered,weights) if 3.9<=row["v"]<=10)/observed*100,
            "cvPercent":math.sqrt(variance)/mean*100,"cadenceMinutes":cadence,
            "observedMinutes":observed,"windowMinutes":window,"coveragePercent":min(100,observed/window*100),
            "startUTC":iso(ordered[0]["t"]),"endUTC":iso(ordered[-1]["t"])}


def expected(case):
    rows = [{"text":text,"v":value,"candidates":[ms(t) for t in reference(text,case["zone"])["possibleInstants"]],"sourceRecord":i+2} for i,(text,value) in enumerate(case["rows"])]
    assert all(row["candidates"] for row in rows)
    rows.sort(key=lambda r:r["candidates"][0])
    outcomes=[]
    for policy in ("recorded","all-earlier","all-later"):
        assigned=[{**r,"index":i,"t":r["candidates"][-1 if policy=="all-later" else 0]} for i,r in enumerate(rows)]
        changed=sum(r["t"]!=r["candidates"][0] for r in assigned)
        assigned.sort(key=lambda r:(r["t"],r["sourceRecord"]))
        groups={}
        for row in assigned: groups.setdefault(row["t"],[]).append(row["sourceRecord"])
        collisions=[{"instant":iso(t),"sourceRecords":records,"omittedSourceRecords":0} for t,records in groups.items() if len(records)>1]
        outcomes.append({"policy":policy,"status":"blocked-collision" if collisions else "computed",
                         "changedReadings":changed,"reorderedReadings":sum(i!=r["index"] for i,r in enumerate(assigned)),
                         "collisionGroups":len(collisions),"collisionReadings":sum(len(c["sourceRecords"]) for c in collisions),
                         "collisions":collisions,"metrics":None if collisions else summary(assigned)})
    return {"normalizedReadings":[{"t":iso(r["candidates"][0]),"v":r["v"]} for r in rows],"scenarios":outcomes}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    worker="""
const fs=require('node:fs');const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');
const {analyzeCgmFoldSensitivity}=require('./src/lib/cgm-fold-sensitivity.ts');
const input=JSON.parse(fs.readFileSync(0,'utf8'));const p=parseCgmCsv(input);
if(!p.ok)throw Error(p.error);const source=cgmImportData(p,'invented-reference.csv','2026-12-12T00:00:00Z');
console.log(JSON.stringify({readings:source.readings,sensitivity:analyzeCgmFoldSensitivity(source).sensitivity,
versions:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz}}));
"""
    output=[];checks=0;max_error=0
    for case in CASES:
        csv="timestamp,glucose_mmol_l\n"+"\n".join(f"{t},{v}" for t,v in case["rows"])
        observed=json.loads(subprocess.run(["node","--import","tsx","-e",worker],input=json.dumps(csv),text=True,capture_output=True,check=True,env={**os.environ,"TZ":case["zone"]}).stdout)
        exp=expected(case)
        assert observed["readings"]==exp["normalizedReadings"]
        checks+=1
        for e,a in zip(exp["scenarios"],observed["sensitivity"]["scenarios"],strict=True):
            for key in ("policy","status","changedReadings","reorderedReadings","collisionGroups","collisionReadings","collisions"):
                assert a[key]==e[key],(case["id"],key,a[key],e[key]);checks+=1
            if e["metrics"] is None:
                assert a["metrics"] is None;checks+=1
            else:
                for key,value in e["metrics"].items():
                    actual=a["metrics"][key]
                    if isinstance(value,(int,float)):
                        error=abs(value-actual);max_error=max(max_error,error)
                        assert error<=1e-9,(case["id"],key,actual,value)
                    else: assert actual==value
                    checks+=1
        output.append({**case,"expected":exp,"actual":observed})
    counter=CASES[-1]
    options=[]
    for choice in product((0,1),repeat=2):
        assigned=[]
        for i,(text,value) in enumerate(counter["rows"]):
            candidates=reference(text,counter["zone"])["possibleInstants"]
            assigned.append({"t":ms(candidates[choice[i] if i<2 else 0]),"v":value})
        options.append({"choice":choice,"tirPercent":summary(assigned)["tirPercent"]})
    assert options[2]["tirPercent"]<min(options[0]["tirPercent"],options[3]["tirPercent"])
    result={"date":"2026-12-12","syntheticOnly":True,"method":"symphony-cgm-fold-sensitivity-v1",
            "reference":{"python":platform.python_version(),"implementation":"Independent Python ZoneInfo candidates and explicit duration-support arithmetic","databases":{case["zone"]:zone_data(case["zone"]) for case in CASES}},
            "tolerance":1e-9,"checks":checks,"maximumNumericError":max_error,"cases":output,
            "mixedAssignmentCounterexample":options,
            "limits":"Selected recipe/scenario validation, not a published-estimator reproduction, all-zone proof, clinical validation or exhaustive assignment uncertainty."}
    args.output.write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps({k:result[k] for k in ("checks","maximumNumericError","mixedAssignmentCounterexample")}))


if __name__=="__main__":main()
