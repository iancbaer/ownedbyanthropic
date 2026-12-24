"""Extract non-memo candidate-linked records from the official FEC pas226 bulk.
Usage: python scripts/build_openai_network_ie.py <bulk_directory> <bulk_date>
This is a partial reported-rows snapshot; do not add rapid notices or infer funding.
"""
import json,datetime,sys
from pathlib import Path
from decimal import Decimal
raw=Path(sys.argv[1]); vintage=sys.argv[2]
cn={p[0]:p for l in open(raw/'cn.txt',encoding='latin1') if (p:=l.rstrip('\n').split('|'))}
pacs={'C00923417':'Think Big','C00916692':'American Mission'}
rs=[];seen=set()
for l in open(raw/'itpas2.txt',encoding='latin1'):
 p=l.rstrip('\n').split('|')
 if p[0] not in pacs or p[5] not in ('24E','24A') or p[19]=='X' or not p[14]:continue
 if p[-1] in seen:continue
 seen.add(p[-1]); c=cn.get(p[16])
 if c:
  a,b=c[1].split(',',1); name=(b.strip(' ,')+' '+a.strip(' ,')).title()
 else:name='Unresolved FEC candidate ID'
 dt=datetime.datetime.strptime(p[13],"%m%d%Y").date().isoformat() if p[13] else None
 rs.append(dict(candidateId=p[16],candidate=name,state=c[4] if c else '',party=c[2] if c else '',committeeId=p[0],committee=pacs[p[0]],direction='support' if p[5]=='24E' else 'oppose',date=dt,amount=float(Decimal(p[14])),fileNumber=p[18],imageNumber=p[4],url='https://docquery.fec.gov/cgi-bin/fecimg/?'+p[4]))
print(len(rs),sum(x['amount'] for x in rs))
json.dump(dict(bulkDate=vintage,rows=rs),open(Path(__file__).resolve().parents[1]/'public/data/openai-network-ie.json','w'),separators=(',',':'))
