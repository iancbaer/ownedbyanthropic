#!/usr/bin/env python3
"""Replay AI-related notices as context only, without adding new direct-recipient profiles."""
import csv,json,re,unicodedata
from collections import defaultdict
from pathlib import Path
from decimal import Decimal
root=Path(__file__).resolve().parents[1];out=root/'public/data'
data=json.loads((out/'disclosures.json').read_text());network=json.loads((out/'openai-network-ie.json').read_text())
network['rows']=[r for r in network['rows'] if r['group']=='ai'];network['committees']=[c for c in network['committees'] if c['group']=='ai']
def cents(n):return int(Decimal(str(n))*100)
def usd(n):return n/100
def slug(s):return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip('-') or 'record'
pols=[p for p in data['politicians'] if not p.get('linkedIEOnly')]
for p in pols:
 p['transactions']=[t for t in p['transactions'] if t['channel'] not in ('linked_ie','broad_ie')]
 for k in ['broadPacSupport','broadPacOppose']:p.pop(k,None)
 for k in ['linkedPacSupport','linkedPacOppose']:p[k]=0
 p['latestDate']=max((t['date'] for t in p['transactions']),default='')
byfec={c:p for p in pols for c in p['fecIds']};bybio={p['bioguide']:p for p in pols if p['bioguide']};slugs={p['slug'] for p in pols}
for r in network['rows']:
 c=r['politician']; matches={id(byfec[x]):byfec[x] for x in c['fecIds'] if x in byfec}
 if c['bioguide'] in bybio:
  q=bybio[c['bioguide']];matches[id(q)]=q
 if len(matches)>1:raise ValueError(f"ambiguous identity {c['id']}")
 if matches:p=next(iter(matches.values()))
 else:
  r.pop('politicianSlug',None)
  continue
 for f in c['fecIds']:byfec[f]=p
 field='linkedPac'+('Support' if r['direction']=='support' else 'Oppose')
 p[field]=usd(cents(p[field])+cents(r['amount']))
 p['transactions'].append(dict(channel='linked_ie',subChannel='Independent expenditure notice (not direct receipt)',supportOppose=r['direction'],date=r['date'] or '',amount=r['amount'],sourceCommitteeId=r['committeeId'],sourceCommitteeName=r['committee'],payee=r['payee'],purpose=r['purpose'],transactionType='24E' if r['direction']=='support' else '24A',reportType='F24',fileNumber=r['fileNumber'],imageNumber=r['imageNumber'],fecPdfUrl=r['url'],transactionId=r['transactionId'],reportedCandidateId=r['reportedCandidateId']))
 r['politicianSlug']=p['slug']
for p in pols:
 p['transactions'].sort(key=lambda t:(t['date'],t['amount']),reverse=True)
 p['latestDate']=max((t['date'] for t in p['transactions']),default='')
data['politicians']=pols
def direct(p):return cents(p['directCombined'])+cents(p.get('openaiDirect',0))
def support(p):return cents(p['superPacSupport'])+cents(p['linkedPacSupport'])
def oppose(p):return cents(p['superPacOppose'])+cents(p['linkedPacOppose'])
def has(p):return direct(p)>0
rows=[p for p in pols if has(p)]
meta=dict(sourceDate=network['bulkDate'],candidatesCount=len(rows),directCount=sum(direct(p)>0 for p in rows),relatedIECount=sum(support(p)+oppose(p)>0 for p in rows),committees=network['committees'])
data['meta']['linkedPACs']=meta
(out/'disclosures.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
(out/'openai-network-ie.json').write_text(json.dumps(network,ensure_ascii=False,separators=(',',':')))
ix=json.loads((out/'share-index.json').read_text())
ix['p']={p['slug']:{k:p.get(k,0) for k in ('name','party','office','state','district','incumbent','photoUrl','anthropacDirect','employeeDirect','superPacSupport','superPacOppose','openaiDirect','linkedPacSupport','linkedPacOppose')} for p in pols}
(out/'share-index.json').write_text(json.dumps(ix,ensure_ascii=False,separators=(',',':')))
with (out/'all-candidate-disclosures.csv').open('w',newline='') as f:
 w=csv.writer(f,lineterminator='\n');w.writerow(['Name','FEC_IDs','Office','State','Party','Combined_direct_receipts_USD','AnthroPAC_USD','Anthropic_personal_USD','OpenAI_personal_USD','Public_First_IE_support_USD','Public_First_IE_oppose_USD','OpenAI_linked_AI_PAC_IE_support_USD','OpenAI_linked_AI_PAC_IE_oppose_USD','Profile'])
 for p in sorted(rows,key=lambda p:(-direct(p),p['name'])):
  w.writerow([p['name'],';'.join(p['fecIds']),p['office'],p['state'],p['party'],f"{usd(direct(p)):.2f}",p['anthropacDirect'],p['employeeDirect'],p.get('openaiDirect',0),p['superPacSupport'],p['superPacOppose'],p['linkedPacSupport'],p['linkedPacOppose'],f"https://ownedbyanthropic.com/p/{p['slug']}"])
print(meta)

# Receipt-only review ledger: no independent expenditures or broad PAC spend.
with (out/'direct-candidate-receipts.csv').open('w',newline='') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['Candidate','State','Office','Source','Donor','Reported_employer','Recipient_committee','Recipient_FEC_ID','Disclosure_category','Date','Amount_USD','FEC_filing','Profile'])
 for p in sorted(rows,key=lambda p:(-direct(p),p['name'])):
  for t in p['transactions']:
   if t['channel'] not in ('anthropac','employee','openai_employee'):continue
   w.writerow([p['name'],p['state'],p['office'],t['channel'],t.get('donorName') or t.get('sourceCommitteeName',''),t.get('donorEmployer',''),t.get('recipientCommitteeName',''),t.get('recipientCommitteeId',''),t.get('subChannel',''),t['date'],f"{t['amount']:.2f}",t['fecPdfUrl'],f"https://ownedbyanthropic.com/p/{p['slug']}"])
