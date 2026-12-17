"""Independent source-backed equality oracle; offline, no private records or API calls."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[2]
folder=root/'docs/references/refseq-2026-12-17'
manifest=json.loads((folder/'manifest.json').read_text())
for source in manifest['sources']:
 assert hashlib.sha256((folder/source['file']).read_bytes()).hexdigest()==source['sha256']
mapping=json.loads((root/'src/data/reference-chromosomes.json').read_text());checked=0;cases=[]
for assembly,slug,start in [('GRCh38','grch38',107634815),('GRCh37','grch37',107956019)]:
 for line in (folder/(slug+'-assembly-report.txt')).read_text().splitlines():
  if line.startswith('#'):continue
  c=line.split('\t')
  if c[1]=='assembled-molecule' and c[2] in mapping[assembly]:
   assert mapping[assembly][c[2]]=={'accession':c[6],'length':int(c[8])};checked+=1
 fasta=(folder/(slug+'-chr6-window.fasta')).read_text()
 seq=''.join(fasta.splitlines()[1:]).upper()
 for i,base in enumerate(seq):
  for mismatch in [False,True]:
   ref=next(c for c in 'ACGT' if c!=base) if mismatch else base
   cases.append({'assembly':assembly,'position':start+i,'ref':ref,'expectedBase':base,'expectedStatus':'mismatch' if mismatch else 'match','fastaFile':slug+'-chr6-window.fasta','inputSha256':hashlib.sha256(fasta.encode()).hexdigest()})
assert checked==50 and len(cases)==84
result={'date':'2026-12-17','basis':'Independent Python indexing of pinned NCBI FASTA windows; synthetic REF substitutions; no ClinVar classification validation','mappingsChecked':checked,'cases':cases}
(root/'docs/validation/genome-reference-python-2026-12-17.json').write_text(json.dumps(result,indent=2)+'\n')
print(f'{checked} primary molecule mappings checked; {len(cases)} expected equality outcomes generated')
