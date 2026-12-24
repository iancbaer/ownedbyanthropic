#!/usr/bin/env python3
"""Sanitize California Secretary of State Power Search candidate receipt exports.
Usage: python scripts/build_california_receipts.py <raw_dir>.
Source exports are searches for contributor/employer ANTHROPIC and OPENAI,
2025-2026 cycle. Power Search has no transaction ID: collapse matching receipt
signatures conservatively rather than count late/regular duplicates twice.
"""
import csv,json,re,sys,collections
from decimal import Decimal
from pathlib import Path
raw=Path(sys.argv[1]);out=Path(__file__).resolve().parents[1]/'public/data'
def norm(v):return re.sub(r'[^A-Z0-9]+',' ',(v or '').upper()).strip()
def display(v):
 a,sep,b=v.partition(',');return (b.strip(' ,')+' '+a.strip(' ,')).strip().title() if sep else v.title()
def person_key(v):return " ".join(sorted(norm(v).split()))
rows={};outside={};excluded=collections.Counter()
for company in ['Anthropic','OpenAI']:
 for r in csv.DictReader((raw/f'ca-{company}.csv').open(encoding='utf-8-sig')):
  if r['Cycle']!='2025':continue
  name=norm(r['Contributor Name']);emp=norm(r['Contributor Employer'])
  corp=(name in ('ANTHROPIC PBC','PBC ANTHROPIC') if company=='Anthropic' else bool(re.fullmatch(r'OPENAI OPCO LLC(?: [A-Z ]+)?',name)))
  personal=emp in (('ANTHROPIC','ANTHROPIC PBC','ANTHROPIC RESEARCH SERVICES') if company=='Anthropic' else ('OPENAI','OPEN AI','OPENAI OPCO LLC','OPENAI GROUP PBC','OPENAI FOUNDATION','OPENAI LP','OPENAI INC','OPENAI LLC'))
  if not corp and not personal:excluded['unverified matching name']+=1;continue
  if r['Transaction Type'] not in ('Monetary Contribution','Late Contribution'):excluded['non-monetary or other']+=1;continue
  if not r['End Date'] or not r['Recipient Committee ID']:excluded['missing date/committee']+=1;continue
  amt=Decimal(r['Amount']);dt=r['End Date'];cid=r['Recipient Committee ID']
  kind='Corporate' if corp else 'Employer-reported personal'
  who=company if corp else person_key(r['Contributor Name'])
  key=(company,kind,who,cid,dt,amt)
  candidate=r['Candidate Contribution']=='Y' and r['Recipient Name'] and r['Office']
  result=dict(company=company,kind=kind,contributor=r['Contributor Name'],employer=r['Contributor Employer'] or None,date=dt,amount=float(amt),recipient=display(r['Recipient Name']) if candidate else r['Recipient Committee'],committee=r['Recipient Committee'],committeeId=cid,office=r['Office'] if candidate else None,district=r['District'] or None,types=[r['Transaction Type']],source=f"https://cal-access.sos.ca.gov/Campaign/Committees/Detail.aspx?id={cid}")
  # Cross-report repeated identical signatures are not counted twice.
  table=rows if candidate else outside
  if key in table:
   if r['Transaction Type'] not in table[key]['types']:table[key]['types'].append(r['Transaction Type'])
   excluded['collapsed duplicate signature']+=1
  else: table[key]=result
records=sorted(rows.values(),key=lambda r:(r['recipient'],r['date'],r['company']))
noncandidate=sorted([r for r in outside.values() if r['kind']=='Corporate'],key=lambda r:-r['amount'])
stats={}
for company in ['Anthropic','OpenAI']:
 sel=[r for r in records if r['company']==company]
 stats[company]=dict(records=len(sel),recipients=len(set((r['recipient'],r['office']) for r in sel)),corporate=float(sum(Decimal(str(r['amount'])) for r in sel if r['kind']=='Corporate')),personal=float(sum(Decimal(str(r['amount'])) for r in sel if r['kind']!='Corporate')))
print(stats,'unique offices',len({(r['recipient'],r['office']) for r in records}),excluded)
json.dump(dict(dataDate='2026-12-10',retrievedAt='2026-12-23',records=records,stats=stats,exclusions=dict(excluded)),(out/'california-receipts.json').open('w'),separators=(',',':'))

# Non-candidate receipts are for review only, not published as candidate data.
research=Path(__file__).resolve().parent/'california_noncandidate_research.json'
json.dump(dict(dataDate='2026-12-10',retrievedAt='2026-12-23',note='Research only: party/ballot/other recipients, not candidate contributions. No federal candidate contribution by Parents and Kids Safe AI Coalition established.',records=noncandidate),research.open('w'),separators=(',',':'))
