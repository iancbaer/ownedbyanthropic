import json, re, collections, pathlib, datetime, sys
from decimal import Decimal
D=pathlib.Path(sys.argv[1])
rows=json.load(open(D/'OPENAI.json'))
cm={p[0]:p for line in open(D/'cm.txt',encoding='latin1') if (p:=line.rstrip('\n').split('|'))}
cn={p[0]:p for line in open(D/'cn.txt',encoding='latin1') if (p:=line.rstrip('\n').split('|'))}
ccl=collections.defaultdict(set)
for line in open(D/'ccl.txt',encoding='latin1'):
 p=line.rstrip('\n').split('|')
 if p[5] in ('P','A') and p[2]=='2026':ccl[p[3]].add(p[0])
legi={}
for current in (False,True):
 for leg in json.load(open(D/('legislators-current.json' if current else 'legislators-historical.json'))):
  for cid in leg['id'].get('fec',[]):legi[cid]=(leg,current)
def disp(raw):
 parts=raw.split(',',1)
 return (' '.join([parts[1].strip(' ,'),parts[0].strip(' ,')]) if len(parts)==2 else raw).title()
def candidate(ids,cid):
 ids=set(ids)
 master=cm[cid]
 preferred=master[14] if len(master)>14 else ''
 if len(ids)>1:
  if preferred not in ids:raise ValueError((cid,ids))
  # FEC machine IDs may differ across cycles. Require same name, location and office.
  # Rob Menendez's alternate ID has a middle initial, so first and last words suffice.
  names={(cn[k][1].split(',')[0].strip(),cn[k][1].split(',')[1].strip().split()[0],cn[k][4],cn[k][5],cn[k][6]) for k in ids}
  if len(names)!=1:raise ValueError((cid,ids,names))
 else:preferred=next(iter(ids))
 c=cn[preferred]
 leg,iscur=next((legi[x] for x in [preferred,*sorted(ids)] if x in legi),(None,False))
 data=dict(id=preferred,name=disp(c[1]),fecIds=[preferred]+sorted(ids-{preferred}),party=c[2] if c[2] in ('DEM','REP','IND') else 'OTHER',state=c[4],office=c[5],district=c[6],incumbent=c[7]=='I',formerMember=False,bioguide=None,opensecrets=None,wikipedia=None,photoUrl=None)
 if leg:
  ident=leg['id']; data.update(bioguide=ident['bioguide'],opensecrets=ident.get('opensecrets'),wikipedia=ident.get('wikipedia'),photoUrl=f"https://theunitedstates.io/images/congress/225x275/{ident['bioguide']}.jpg",incumbent=iscur,formerMember=not iscur)
 return data
inc=[]; other=[]; excluded=collections.Counter()
seen=set()
for r in rows:
 emp=r['contributor_employer'].strip()
 if not re.fullmatch(r'OPENAI(?:[ ,.]*(?:OPCO(?:[ ,.]*(?:LLC))?|GROUP[ ,.]PBC|FOUNDATION|L[.]?P[.]?|LLC|INC[.]?))?',emp,re.I):excluded['unrelated employer']+=1;continue
 if r['contribution_receipt_date'][:4] not in ('2025','2026'):excluded['outside dates']+=1;continue
 if r['memo_code']=='X' or r['memoed_subtotal']:excluded['memo']+=1;continue
 if r['committee_id'] in ('C00401224','C00694323'):excluded['conduit']+=1;continue
 if r['line_number']!='11AI':
  excluded['other line']+=1
  if r['line_number']=='17':other.append(dict(name=disp(r['contributor_name']),employer=emp,date=r['contribution_receipt_date'],amount=r['contribution_receipt_amount'],committee=r['committee']['name'],committeeId=r['committee_id'],line=r['line_number'],url=r['pdf_url']))
  continue
 key=(r['committee_id'],r['transaction_id'],r['contribution_receipt_date'],r['contribution_receipt_amount'])
 if key in seen:excluded['duplicate']+=1;continue
 seen.add(key)
 cid=r['committee_id']; c=cm[cid]
 pol=candidate(ccl[cid],cid) if ccl[cid] else None
 cat='Candidate' if pol else ('Super PAC' if c[9] in ('O','U','V','W') else 'Party / JFC')
 inc.append(dict(name=disp(r['contributor_name']),rawName=r['contributor_name'],employer=emp,occupation=(r['contributor_occupation'] or 'Not reported').title(),date=r['contribution_receipt_date'],amount=r['contribution_receipt_amount'],committeeId=cid,committeeName=c[1],category=cat,politician=pol,transactionType=r['receipt_type'] or '',reportType=r['report_type'],fileNumber=str(r['file_number']),imageNumber=r['image_number'],fecPdfUrl=r['pdf_url'],subId=r['sub_id'],transactionId=r['transaction_id']))
print('included',len(inc),'excluded',excluded,'other',other)
out=dict(query='OPENAI',apiRows=len(rows),retrievedAt=sys.argv[2],maxReceiptDate=max(r['date'] for r in inc),excluded=dict(excluded),otherReportedReceipts=other,receipts=inc)
json.dump(out,open(pathlib.Path(__file__).with_name('openai_receipts.json'),'w'),ensure_ascii=False,separators=(',',':'))
