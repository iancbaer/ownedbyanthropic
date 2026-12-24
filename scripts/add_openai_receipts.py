#!/usr/bin/env python3
"""Replay verified OpenFEC Schedule A snapshot without changing Anthropic totals.
The manifest includes only the public, relevant fields from the selected API rows.
See README for retrieval and exclusions. Run after the existing Anthropic reconciliation.
"""
import csv, json, re, sys, unicodedata
from pathlib import Path
from collections import Counter, defaultdict
from decimal import Decimal

root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/"public/data"
data=json.loads((out/"disclosures.json").read_text())
snap=json.loads((root/"scripts/openai_receipts.json").read_text())
def slugify(s):
    return re.sub(r"[^a-z0-9]+","-",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()).strip("-") or "record"
def cents(n):return int(Decimal(str(n))*100)
def dollars(c):return c/100
def name_key(n):return " ".join(sorted(re.findall(r"[a-z0-9]+",n.lower())))

# Strip prior additions for an idempotent replay.
pols=[p for p in data["politicians"] if not p.get("openaiOnly") and not p.get("linkedIEOnly")]
for p in pols:
    p["transactions"]=[t for t in p["transactions"] if t["channel"] not in ("openai_employee","linked_ie","broad_ie")]
    for k in ("linkedPacSupport","linkedPacOppose","broadPacSupport","broadPacOppose"): p.pop(k,None)
    p["openaiDirect"]=0
    p["openaiEmployeeDonorCount"]=0
    p["latestDate"]=max((t["date"] for t in p["transactions"]),default="")
byfec={fid:p for p in pols for fid in p["fecIds"]}
bybio={p["bioguide"]:p for p in pols if p["bioguide"]}
slugs={p["slug"] for p in pols}
donors=data["employeeDonors"]
existing_receipts={(t["recipientCommitteeId"],t["date"],cents(t["amount"]),name_key(d["name"])) for d in donors for t in d["transactions"]}
existing_images={(t["recipientCommitteeId"],t["imageNumber"],t["date"],cents(t["amount"]),name_key(d["name"])) for d in donors for t in d["transactions"]}
seen_ids=set()
cross_dupes=[]
new_donors={}
counts=defaultdict(set)
for r in snap["receipts"]:
    key=(r["committeeId"],r["date"],cents(r["amount"]),name_key(r["name"]))
    if key in existing_receipts or (r["committeeId"],r["imageNumber"],r["date"],cents(r["amount"]),name_key(r["name"])) in existing_images:
        cross_dupes.append(r["subId"]); continue
    if r["subId"] in seen_ids:raise ValueError("Duplicate sub ID")
    seen_ids.add(r["subId"])
    k=r["rawName"].strip().upper()
    if k not in new_donors:
        new_donors[k]=dict(name=r["name"],occupations=Counter(),employers=Counter(),transactions=[])
    d=new_donors[k];d["occupations"][r["occupation"]]+=1;d["employers"][r["employer"]]+=1
    p=None
    if r["politician"]:
        candidate=r["politician"]
        matches={id(byfec[f]):byfec[f] for f in candidate["fecIds"] if f in byfec}
        if candidate["bioguide"] and candidate["bioguide"] in bybio:
            m=bybio[candidate["bioguide"]];matches[id(m)]=m
        if len(matches)>1:raise ValueError(("ambiguous politician",candidate,matches.keys()))
        if matches:p=next(iter(matches.values()))
        else:
            p=dict(candidate,openaiOnly=True,anthropacDirect=0,anthropacPrincipal=0,anthropacLeadership=0,employeeDirect=0,employeeDonorCount=0,superPacSupport=0,superPacOppose=0,superPacTotal=0,directCombined=0,openaiDirect=0,openaiEmployeeDonorCount=0,latestDate="",transactions=[])
            b=slugify(p["name"]);slug=b;n=2
            while slug in slugs:slug=f"{b}-{p['state'].lower()}-{n}";n+=1
            p["slug"]=slug;slugs.add(slug);pols.append(p)
            if p["bioguide"]:bybio[p["bioguide"]]=p
        # Preserve existing IDs/URLs; use alternate IDs only for matching this replay.
        for fid in candidate["fecIds"]:byfec[fid]=p
        p["openaiDirect"]=dollars(cents(p["openaiDirect"])+cents(r["amount"]))
        counts[p["id"]].add(k)
        p["transactions"].append(dict(channel="openai_employee",subChannel="OpenAI employer-reported personal contribution",date=r["date"],amount=r["amount"],donorName=r["name"],donorEmployer=r["employer"],donorOccupation=r["occupation"],recipientCommitteeId=r["committeeId"],recipientCommitteeName=r["committeeName"],transactionType=r["transactionType"],reportType=r["reportType"],fileNumber=r["fileNumber"],imageNumber=r["imageNumber"],fecPdfUrl=r["fecPdfUrl"],transactionId=r["transactionId"]))
    label=p["name"] if p else r["committeeName"]
    d["transactions"].append(dict(date=r["date"],amount=r["amount"],category=r["category"],recipientName=label,recipientCommitteeId=r["committeeId"],recipientCommitteeName=r["committeeName"],politicianId=p["id"] if p else None,politicianSlug=p["slug"] if p else None,transactionType=r["transactionType"],reportType=r["reportType"],fileNumber=r["fileNumber"],imageNumber=r["imageNumber"],fecPdfUrl=r["fecPdfUrl"],transactionId=r["transactionId"],donorEmployer=r["employer"]))

for p in pols:
    p["openaiEmployeeDonorCount"]=len(counts[p["id"]])
    p["transactions"].sort(key=lambda t:(t["date"],t["amount"]),reverse=True)
    p["latestDate"]=max((t["date"] for t in p["transactions"]),default="")
pols=[p for p in pols if not p.get("openaiOnly") or p["openaiDirect"]!=0]
openai_donors=[]
donor_slugs={d["slug"] for d in donors}
for k,d in new_donors.items():
    tx=sorted(d["transactions"],key=lambda t:(t["date"],t["amount"]),reverse=True)
    b="openai-"+slugify(d["name"]);slug=b;n=2
    while slug in donor_slugs:slug=f"{b}-{n}";n+=1
    donor_slugs.add(slug)
    recipients={}
    for t in tx:
        key=t["politicianId"] or t["recipientCommitteeId"]
        v=recipients.setdefault(key,dict(name=t["recipientName"],category=t["category"],amount=0,politicianId=t["politicianId"],politicianSlug=t["politicianSlug"],committeeId=t["recipientCommitteeId"]))
        v["amount"]=dollars(cents(v["amount"])+cents(t["amount"]))
    def subtotal(c):return dollars(sum(cents(t["amount"]) for t in tx if t["category"]==c))
    total=dollars(sum(cents(t["amount"]) for t in tx))
    openai_donors.append(dict(id=slug,slug=slug,name=d["name"],occupation=d["occupations"].most_common(1)[0][0],employer=d["employers"].most_common(1)[0][0],company="OpenAI",location="",total=total,toCandidates=subtotal("Candidate"),toSuperPacs=subtotal("Super PAC"),toPartyJfc=subtotal("Party / JFC"),toAnthroPac=0,candidatesCount=len({t["politicianId"] for t in tx if t["politicianId"]}),txnCount=len(tx),latestDate=tx[0]["date"],topRecipients=sorted(recipients.values(),key=lambda x:-x["amount"])[:8],transactions=tx))
openai_donors.sort(key=lambda d:(-d["total"],d["name"]))
data["politicians"]=pols;data["openaiDonors"]=openai_donors
summary=dict(retrievedAt=snap["retrievedAt"],maxReceiptDate=snap["maxReceiptDate"],apiRows=snap["apiRows"],receiptsCount=len(seen_ids),candidateCount=sum(p["openaiDirect"]>0 for p in pols),donorCount=len(openai_donors),candidateTotal=dollars(sum(cents(p["openaiDirect"]) for p in pols)),donorTotal=dollars(sum(cents(d["total"]) for d in openai_donors)),superPacTotal=dollars(sum(cents(d["toSuperPacs"]) for d in openai_donors)),partyJfcTotal=dollars(sum(cents(d["toPartyJfc"]) for d in openai_donors)),crossSourceDuplicates=len(cross_dupes),otherReportedReceipts=snap["otherReportedReceipts"])
assert cents(summary["candidateTotal"])==sum(cents(d["toCandidates"]) for d in openai_donors)
assert cents(summary["donorTotal"])==sum(cents(summary[k]) for k in ("candidateTotal","superPacTotal","partyJfcTotal"))
data["meta"]["openai"]=summary
(out/"disclosures.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
ix=json.loads((out/"share-index.json").read_text())
ix["p"]={p["slug"]:{k:p[k] for k in ("name","party","office","state","district","incumbent","photoUrl","anthropacDirect","employeeDirect","superPacSupport","superPacOppose","openaiDirect")} for p in pols}
ix["d"]={d["slug"]:{**{k:d[k] for k in ("name","occupation","location","total","toCandidates","toSuperPacs","candidatesCount")},"company":d.get("company","Anthropic")} for d in donors+openai_donors}
(out/"share-index.json").write_text(json.dumps(ix,ensure_ascii=False,separators=(",",":")))
def write_candidate_csv(filename,rows,openai_only=False):
    with (out/filename).open("w",newline="") as f:
        w=csv.writer(f,lineterminator="\n");w.writerow(["Rank","Name","Party","Chamber","State","District","Combined_Direct_USD","AnthroPAC_Direct_USD","Anthropic_Employee_Individual_USD","OpenAI_Employee_Individual_USD","Anthropic_Employee_Donors","OpenAI_Employee_Donors","Bioguide_ID","FEC_Candidate_IDs","Share_URL"])
        for i,p in enumerate(rows,1):
            a=cents(p["directCombined"]);o=cents(p["openaiDirect"])
            w.writerow([i,p["name"],p["party"],p["office"],p["state"],p["district"],f"{dollars(a+o):.2f}",f"{p['anthropacDirect']:.2f}",f"{p['employeeDirect']:.2f}",f"{p['openaiDirect']:.2f}",p["employeeDonorCount"],p["openaiEmployeeDonorCount"],p["bioguide"] or "",";".join(p["fecIds"]),f"https://ownedbyanthropic.com/p/{p['slug']}"])
write_candidate_csv("combined-direct.csv",sorted([p for p in pols if cents(p["directCombined"])+cents(p["openaiDirect"])>0],key=lambda p:-(cents(p["directCombined"])+cents(p["openaiDirect"]))))
write_candidate_csv("openai-direct.csv",sorted([p for p in pols if p["openaiDirect"]>0],key=lambda p:-p["openaiDirect"]),True)
with (out/"openai-donors.csv").open("w",newline="") as f:
    w=csv.writer(f,lineterminator="\n");w.writerow(["Name","Reported_Employer","Reported_Occupation","Total_Itemized_Receipts_USD","Candidates_USD","Super_PAC_USD","Other_Committees_USD","Transactions","Share_URL"])
    for d in openai_donors:w.writerow([d["name"],d["employer"],d["occupation"],f"{d['total']:.2f}",f"{d['toCandidates']:.2f}",f"{d['toSuperPacs']:.2f}",f"{d['toPartyJfc']:.2f}",d["txnCount"],f"https://ownedbyanthropic.com/d/{d['slug']}"])
print(summary)
