"""Independent expanded-release oracle from original compressed bytes.
Does not import the extractor, application pack, or TypeScript. Produces all
supported build/RCV/explicit-condition contexts, including held contexts.
"""
import collections
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as E
import zlib

raw = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/symphony-clinvar-2026-12/prefix-16m.gz').read_bytes()
assert len(raw) == 16777216 and hashlib.sha256(raw).hexdigest() == '52df61615813b3e77b7d1a96dbda6e76f3f5eb60cffb4d2f284328e298f5f5c6'
text = zlib.decompressobj(31).decompress(raw).decode()
primary = json.loads(Path('src/data/reference-chromosomes.json').read_text())
cases, covered, archives = [], set(), 0
for fragment in text.split('</VariationArchive>')[:-1]:
    original = fragment[fragment.index('<VariationArchive '):] + '</VariationArchive>'
    node = E.fromstring(original)
    archives += 1
    vcv = node.get('Accession') + '.' + node.get('Version')
    for location in node.findall('./ClassifiedRecord/SimpleAllele/Location/SequenceLocation'):
        loc = location.attrib
        build, chrom = loc.get('Assembly'), loc.get('Chr')
        molecule = primary.get(build, {}).get(chrom)
        if not molecule or loc.get('Accession') != molecule['accession']:
            continue
        ref, alt, pos = loc.get('referenceAlleleVCF', ''), loc.get('alternateAlleleVCF', ''), loc.get('positionVCF', '')
        if not (re.fullmatch('[ACGT]', ref) and re.fullmatch('[ACGT]', alt) and ref != alt and pos.isdigit()
                and 0 < int(pos) <= molecule['length'] and loc.get('start') == loc.get('stop') == pos):
            continue
        covered.add(vcv)
        for rcv in node.findall('./ClassifiedRecord/RCVList/RCVAccession'):
            conditions = [{'db': c.get('DB'), 'id': c.get('ID'), 'name': c.text or ''}
                          for c in rcv.findall('./ClassifiedConditionList/ClassifiedCondition')]
            germ = rcv.find('./RCVClassifications/GermlineClassification')
            descriptions = [] if germ is None else [{'value': d.text or '', 'evaluatedOn': d.get('DateLastEvaluated'),
                'submissionCount': int(d.get('SubmissionCount')) if d.get('SubmissionCount') else None} for d in germ.findall('Description')]
            ids = sorted(set('MedGen:' + c['id'] for c in conditions if c['db'] == 'MedGen' and re.fullmatch(r'C(?:N)?\d{4,10}', c['id'] or ''))) or ['']
            usable = (len(conditions) == 1 and conditions[0]['db'] == 'MedGen'
                      and conditions[0]['name'].lower() not in ('not provided', 'not specified')
                      and bool(descriptions) and all(d['value'] and not re.match(r'(?:not provided|no classifications?)', d['value'], re.I) for d in descriptions))
            for condition_id in ids:
                cases.append({'query': {'assembly': build, 'chromosome': chrom, 'position': pos, 'ref': ref, 'alt': alt,
                    'condition_id': condition_id, 'accession': rcv.get('Accession') + '.' + rcv.get('Version')},
                    'status': 'condition-required' if not condition_id else 'matched' if usable else 'condition-unresolved',
                    'vcv': vcv, 'conditions': conditions, 'descriptions': descriptions,
                    'reviewStatus': germ.findtext('ReviewStatus') if germ is not None else None,
                    'sequenceAccession': loc['Accession'], 'sourceRecordSha256': hashlib.sha256(original.encode()).hexdigest()})
output = {'date': '2026-12-23', 'sourcePrefixSha256': hashlib.sha256(raw).hexdigest(),
          'scope': 'Independent raw-XML parsing/matching cases, not clinical accuracy or population coverage.',
          'summary': {'completeArchives': archives, 'supportedSnvs': len(covered), 'cases': len(cases), 'statuses': dict(collections.Counter(c['status'] for c in cases))}, 'cases': cases}
Path('docs/validation/clinvar-coverage-reference-2026-12-23.json').write_text(json.dumps(output, separators=(',', ':')) + '\n')
print(json.dumps(output['summary'], indent=2))
