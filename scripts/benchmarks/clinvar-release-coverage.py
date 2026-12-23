"""Project a fixed, bounded part of an official monthly ClinVar release.

This is not a full ClinVar mirror. Only COMPLETE VariationArchive elements in
the first 16 MiB of the pinned compressed file are used; the trailing partial
record is not parsed. Patient observations and SCV narratives are not copied.
"""
import collections
import argparse
import hashlib
import json
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET
import zlib

URL = 'https://ftp.ncbi.nlm.nih.gov/pub/clinvar/xml/ClinVarVCVRelease_2026-12.xml.gz'
LENGTH = 16777216
SHA = '52df61615813b3e77b7d1a96dbda6e76f3f5eb60cffb4d2f284328e298f5f5c6'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('path', nargs='?', default='/tmp/symphony-clinvar-2026-12/prefix-16m.gz')
parser.add_argument('--download', action='store_true')
args = parser.parse_args()
path = Path(args.path)
if args.download:
    req = urllib.request.Request(URL, headers={'Range': f'bytes=0-{LENGTH-1}'})
    with urllib.request.urlopen(req, timeout=60) as response:
        assert response.status == 206
        assert response.headers['Content-Range'] == 'bytes 0-16777215/6092987831'
        data = response.read(LENGTH + 1)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
raw = path.read_bytes()
assert len(raw) == LENGTH and hashlib.sha256(raw).hexdigest() == SHA, 'Pinned prefix mismatch'
decoder = zlib.decompressobj(31)
xml = decoder.decompress(raw)
assert not decoder.eof, 'Expected an explicitly partial compressed archive'
release_date = re.search(rb'ReleaseDate="([^"]+)"', xml).group(1).decode()
chunks = re.findall(rb'<VariationArchive\s.*?</VariationArchive>', xml, re.S)
chromosomes = json.loads(Path('src/data/reference-chromosomes.json').read_text())
records = []
excluded = collections.Counter()
for chunk in chunks:
    node = ET.fromstring(chunk)
    allele = node.find('./ClassifiedRecord/SimpleAllele')
    locations = []
    if allele is not None:
        for loc in allele.findall('./Location/SequenceLocation'):
            a = loc.attrib
            assembly, chrom = a.get('Assembly'), a.get('Chr')
            primary = chromosomes.get(assembly, {}).get(chrom)
            ref, alt = a.get('referenceAlleleVCF', ''), a.get('alternateAlleleVCF', '')
            pos = a.get('positionVCF', '')
            if not (primary and re.fullmatch('[ACGT]', ref) and re.fullmatch('[ACGT]', alt)
                    and ref != alt and pos.isdigit() and a.get('Accession') == primary['accession']
                    and 0 < int(pos) <= primary['length'] and a.get('start') == a.get('stop') == pos):
                continue
            locations.append({'assembly': assembly, 'chromosome': chrom, 'position': int(pos),
                              'ref': ref, 'alt': alt, 'accession': a['Accession'],
                              'assemblyAccession': a.get('AssemblyAccessionVersion')})
    if not locations:
        excluded['no supported primary-chromosome SNV location'] += 1
        continue
    rcvs = []
    for rcv in node.findall('./ClassifiedRecord/RCVList/RCVAccession'):
        conditions = [{'db': c.get('DB'), 'id': c.get('ID'), 'name': c.text or ''}
                      for c in rcv.findall('./ClassifiedConditionList/ClassifiedCondition')]
        germ = rcv.find('./RCVClassifications/GermlineClassification')
        descriptions = [] if germ is None else [
            {'value': d.text or '', 'evaluatedOn': d.get('DateLastEvaluated'),
             'submissionCount': int(d.get('SubmissionCount')) if d.get('SubmissionCount') else None}
            for d in germ.findall('Description')]
        rcvs.append({'accession': rcv.get('Accession') + '.' + rcv.get('Version'),
                     'conditions': conditions, 'reviewStatus': germ.findtext('ReviewStatus') if germ is not None else None,
                     'descriptions': descriptions})
    records.append({'variationId': node.get('VariationID'),
                    'vcv': node.get('Accession') + '.' + node.get('Version'),
                    'name': node.get('VariationName'), 'status': node.findtext('RecordStatus'),
                    'updatedOn': node.get('DateLastUpdated'),
                    'genes': sorted(set(g.get('Symbol') for g in allele.findall('./GeneList/Gene') if g.get('Symbol'))),
                    'locations': locations, 'rcvs': rcvs,
                    'sourceRecordSha256': hashlib.sha256(chunk).hexdigest()})

source = {'id': 'clinvar-vcv-2026-12-prefix-16m', 'name': 'NCBI ClinVar',
          'releaseFile': 'ClinVarVCVRelease_2026-12.xml.gz', 'xmlReleaseDate': release_date,
          'accessDate': '2026-12-23', 'accessTimeZone': 'UTC', 'url': URL, 'compressedArchiveBytes': 6092987831,
          'prefixBytes': LENGTH, 'prefixSha256': SHA, 'completeArchiveVerified': False,
          'selection': 'All complete VariationArchive elements in compressed bytes 0-16777215, retaining supported primary-chromosome SNVs. No outcome-based selection.',
          'completeArchivesInPrefix': len(chunks), 'snvRecords': len(records),
          'conditionRecords': sum(len(r['rcvs']) for r in records), 'excluded': dict(excluded),
          'terms': 'ClinVar submitted data are freely available for any use; attribution retained. Not intended for direct diagnostic use without genetics-professional review.',
          'termsUrl': 'https://www.ncbi.nlm.nih.gov/clinvar/docs/submission_get_started/',
          'limits': 'Bounded source subset, not genome-wide coverage or latest ClinVar. Source REF/ALT equality is not an independent FASTA check. No patient observations, individual genotypes, SCV narratives or source-paper figures are redistributed.'}
output = {'source': source, 'records': records}
Path('src/data/clinvar-release-coverage.json').write_text(json.dumps(output, separators=(',', ':')) + '\n')
print(json.dumps(source, indent=2))
