"""Independent XPath oracle: read original release bytes, not the app extract.
Expected metadata and query outcomes are produced without importing TS or the
extractor. Frozen LPL and GNAT2 assertions in tests add hand-inspected cases.
"""
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as E
import zlib

compressed = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/symphony-clinvar-2026-12/prefix.gz').read_bytes()
assert hashlib.sha256(compressed).hexdigest() == 'b0c46cfe7773821081e4b93e03b9f6070e7ee67f1aa9f905156895960eee538d'
text = zlib.decompressobj(16 + zlib.MAX_WBITS).decompress(compressed).decode()
parts = text.split('</VariationArchive>')[:-1]
primary = json.loads(Path('src/data/reference-chromosomes.json').read_text())
expected = []
for part in parts:
    element = E.fromstring(part[part.index('<VariationArchive '):] + '</VariationArchive>')
    for location in element.findall('./ClassifiedRecord/SimpleAllele/Location/SequenceLocation'):
        a = location.attrib
        build, chrom = a.get('Assembly'), a.get('Chr')
        molecule = primary.get(build, {}).get(chrom)
        if not molecule or a.get('Accession') != molecule['accession']:
            continue
        if not re.fullmatch('[ACGT]', a.get('referenceAlleleVCF', '')) or not re.fullmatch('[ACGT]', a.get('alternateAlleleVCF', '')):
            continue
        p = a.get('positionVCF', '')
        if not p.isdigit() or not 0 < int(p) <= molecule['length'] or a.get('start') != p or a.get('stop') != p or a['referenceAlleleVCF'] == a['alternateAlleleVCF']:
            continue
        for r in element.findall('./ClassifiedRecord/RCVList/RCVAccession'):
            conditions = r.findall('./ClassifiedConditionList/ClassifiedCondition')
            assert len(conditions) == 1, 'Unexpected source condition set; extend the oracle explicitly'
            c = conditions[0]
            condition_id = 'MedGen:' + c.get('ID') if c.get('DB') == 'MedGen' and re.fullmatch('C(?:N)?[0-9]{4,10}', c.get('ID', '')) else ''
            g = r.find('./RCVClassifications/GermlineClassification')
            descriptions = [] if g is None else g.findall('Description')
            usable = bool(descriptions) and c.text not in ('not provided', 'not specified') and all(d.text and not re.match(r'(?:not provided|no classifications?)', d.text, re.I) for d in descriptions)
            expected.append({'query': {'assembly': build, 'chromosome': chrom, 'position': p,
                'ref': a['referenceAlleleVCF'], 'alt': a['alternateAlleleVCF'],
                'condition_id': condition_id, 'accession': r.get('Accession') + '.' + r.get('Version')},
                'status': ('matched' if usable else 'condition-unresolved') if condition_id else 'condition-required',
                'vcv': element.get('Accession') + '.' + element.get('Version'),
                'classifications': [d.text for d in descriptions],
                'evaluatedOn': [d.get('DateLastEvaluated') for d in descriptions],
                'reviewStatus': g.findtext('ReviewStatus') if g is not None else None,
                'conditionName': c.text, 'sequenceAccession': a.get('Accession')})
output = {'date': '2026-12-22', 'method': 'Independent raw-prefix XML XPath query oracle; no app extract or TypeScript invocation',
          'sourcePrefixSha256': hashlib.sha256(compressed).hexdigest(), 'cases': expected}
Path('docs/validation/clinvar-annotation-reference-2026-12-22.json').write_text(json.dumps(output, indent=2) + '\n')
print({'cases': len(expected), 'matched': sum(r['status'] == 'matched' for r in expected), 'unresolved': sum(r['status'] != 'matched' for r in expected)})
