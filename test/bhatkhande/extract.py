# Turns the SANGEET XML files into plain note lines. In that dataset capitals are the altered notes; here they are the higher ones.
# Usage: python3 extract.py path/to/sangeet
import glob, json, os, re, sys
import xml.etree.ElementTree as ET
MAP = dict(zip('sSrRgGmMpPdDnN', 'SSRrGgmMPPDdNn'))
PC = {l: i for i, l in enumerate('SrRgGmMPdDnN')}
out = {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], 'Bhatkhande Dataset', '*.xml'))):
    rows = [' | '.join(''.join(c.itertext()) if c.text else '' for c in line.iter('CONTENT')) for line in ET.parse(f).getroot().iter('LINE')]
    t = re.sub(r'<sup>.*?</sup>', ' ', ' '.join(rows)).replace('sau', 'su').replace('ni', 'n')
    line = [PC[MAP[l]] + 12 * (o.count('u') - o.count('l')) for l, o in re.findall(r'([sSrRgGmMpPdDnN])([ul]*)', t)]
    out.setdefault(os.path.basename(f).split('-')[0], []).append({'file': os.path.basename(f), 'line': line})
json.dump(out, open('bhatkhande.json', 'w'))
print({k: (len(v), sum(len(x['line']) for x in v)) for k, v in out.items()})
