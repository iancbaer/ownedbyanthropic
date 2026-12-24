#!/usr/bin/env python3
"""Prepare a sanitized, latest-notice snapshot from FEC independent_expenditure_2026.csv.
Usage: python scripts/build_linked_pac_notices.py <raw_dir> <source_date>
Compare the totals to the committee summaries; never add the prior regular-report
snapshot to the notices. Candidate-ID exceptions are explicitly sourced.
"""
import csv, json, datetime, sys, collections
from pathlib import Path
from decimal import Decimal
root=Path(__file__).resolve().parents[1]
raw=Path(sys.argv[1]);vintage=sys.argv[2]
cn={p[0]:p for l in (raw/'cn.txt').open(encoding='latin1') if (p:=l.rstrip('\n').split('|'))}
legi={}
for current in (False,True):
 for leg in json.load((raw/('legislators-current.json' if current else 'legislators-historical.json')).open()):
  for cid in leg['id'].get('fec',[]):legi[cid]=(leg,current)
pacs={
'C00923417':{'name':'Think Big','relationship':'Leading the Future recipient','summaryTotal':18787298.15,'group':'ai'},
'C00916692':{'name':'American Mission','relationship':'Leading the Future recipient','summaryTotal':16313398.24,'group':'ai'},
'C00949487':{'name':'Guardrails Alliance','relationship':'OpenAI employee-supported; opposes Leading the Future','summaryTotal':3635305.44,'group':'ai'},
'C00892471':{'name':'MAGA Inc.','relationship':'Broader hybrid PAC; Brockman personal receipt, not an AI-focused committee','summaryTotal':44096873.15,'group':'broad'},
}
def fmt_date(s):
 return datetime.datetime.strptime(s,'%d-%b-%y').date().isoformat() if s else None
def display(s):
 a,_,b=s.partition(',');return (' '.join([b.strip(' ,'),a.strip(' ,')]) if b.strip(' ,') else a).title()
src=[x for x in csv.DictReader((raw/'ie.csv').open(encoding='latin1')) if x['spe_id'] in pacs]
superseded={x['prev_file_num'] for x in src if x['prev_file_num']}
rows=[];seen=set()
for x in src:
 if x['file_num'] in superseded or not x['exp_amo']:continue
 key=(x['spe_id'],x['file_num'],x['tran_id'])
 if key in seen:raise ValueError(f'duplicate record: {key}')
 seen.add(key);original=x['cand_id'];cid=original
 # Exact candidate name and office confirmed by the original notice and FEC candidate page.
 if not cid and x['image_num']=='202602099834288112' and x['cand_name'].upper()=='BORES, ALEXANDER' and x['can_office_state']=='NY' and x['can_office_dis']=='12':
  cid='H6NY12214'
 # Perriello's listed ID is absent in the current FEC candidate master. FEC
 # H8VA05106 identifies the same Thomas Perriello, VA-05 House candidate;
 # preserve reported ID on the item and map only this exact name/office.
 if cid=='H6VA05217' and x['cand_name'].upper()=='PERRIELLO, THOMAS' and x['can_office_state']=='VA' and x['can_office_dis']=='05':
  cid='H8VA05106'
 c=cn.get(cid); assert c,(cid,x['cand_name'])
 leg,cur=legi.get(cid,(None,False))
 name=display(c[1]);bio=leg['id']['bioguide'] if leg else None
 candidate=dict(id=cid,fecIds=[cid],name=name,party=c[2] if c[2] in ('DEM','REP','IND') else 'OTHER',state=c[4],office=c[5],district=c[6],incumbent=cur if leg else c[7]=='I',formerMember=bool(leg and not cur),bioguide=bio,opensecrets=leg['id'].get('opensecrets') if leg else None,wikipedia=leg['id'].get('wikipedia') if leg else None,photoUrl=f'https://theunitedstates.io/images/congress/225x275/{bio}.jpg' if bio else None)
 pac=pacs[x['spe_id']]
 rows.append(dict(candidateId=cid,reportedCandidateId=original,candidate=name,state=c[4],party=candidate['party'],politician=candidate,committeeId=x['spe_id'],committee=pac['name'],group=pac['group'],direction='support' if x['sup_opp']=='S' else 'oppose',date=fmt_date(x['exp_date'] or x['dissem_dt']),dateType='expenditure' if x['exp_date'] else 'dissemination',amount=float(Decimal(x['exp_amo'])),fileNumber=x['file_num'],imageNumber=x['image_num'],transactionId=x['tran_id'],purpose=x['pur'],payee=x['pay'],url='https://docquery.fec.gov/cgi-bin/fecimg/?'+x['image_num']))
for k,v in pacs.items():
 selected=[r for r in rows if r['committeeId']==k]
 v['id']=k;v['snapshotTotal']=float(sum(Decimal(str(r['amount'])) for r in selected));v['records']=len(selected)
 v['summaryCoverage']='2026-11-23'
 print(v)
json.dump(dict(bulkDate=vintage,source='FEC independent expenditure 24/48-hour notice export; superseded filings excluded; not combined with regular reports',committees=list(pacs.values()),rows=rows), (root/'public/data/openai-network-ie.json').open('w'),separators=(',',':'))
