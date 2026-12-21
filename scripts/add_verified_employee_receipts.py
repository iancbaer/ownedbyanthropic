"""Apply address-free, campaign-side nonmemo receipts verified in original FEC filings."""
import csv
import json
import re
import sys
from datetime import datetime
from decimal import Decimal
from pathlib import Path


def total(rows, key):
    return float(sum(Decimal(str(r[key])) for r in rows))


def money(v):
    return f"{v:.2f}"


def update(directory):
    directory = Path(directory)
    source = json.loads(Path(__file__).with_name("verified_employee_receipts.json").read_text())
    data_path, share_path = (directory / n for n in ("disclosures.json", "share-index.json"))
    data, shares = (json.loads(f.read_text()) for f in (data_path, share_path))
    ps, ds = data["politicians"], data["employeeDonors"]
    donors = {d["slug"]: d for d in ds}
    p_changed, d_changed, source_keys = {}, {}, set()
    for c in source:
        matches = [p for p in ps if p["bioguide"] == c["bioguide"]
                   or c["candidate"] in p["fecIds"] or p["slug"] == c["slug"]]
        if matches:
            p, = matches
            assert p["bioguide"] == c["bioguide"] and c["candidate"] in p["fecIds"]
            assert (p["party"],p["state"],p["office"],p["district"]) == ("DEM",c["state"],"H",c["district"])
        else:
            p = dict(id=c["bioguide"],fecIds=[c["candidate"]],bioguide=c["bioguide"],
                     opensecrets=None,wikipedia=None,name=c["name"],party="DEM",state=c["state"],
                     office="H",district=c["district"],incumbent=True,formerMember=False,
                     photoUrl=None,anthropacDirect=0,anthropacPrincipal=0,anthropacLeadership=0,
                     employeeDirect=0,employeeDonorCount=0,superPacSupport=0,superPacOppose=0,
                     transactions=[],directCombined=0,superPacTotal=0,latestDate="",slug=c["slug"])
            ps.append(p)
        for r in c["rows"]:
            key = (c["committee"],r["transaction"])
            assert key not in source_keys, key
            source_keys.add(key)
            d = donors[r["donor"]]
            assert d["name"].casefold() == (r["first"]+" "+r["last"]).casefold()
            assert all(re.fullmatch(r"Anthropic(?:,? PBC)?",w,re.I) for w in (d["employer"],r["employer"]))
            date=datetime.strptime(r["date"],"%Y%m%d").date().isoformat()
            amt=float(Decimal(r["amount"]))
            assert amt > 0
            def duplicate(t):
                return t.get("recipientCommitteeId")==c["committee"] and (
                    t.get("transactionId")==r["transaction"] or (t.get("date"),t.get("amount"))==(date,amt))
            pd=sum(t.get("channel")=="employee" and t.get("donorName")==d["name"] and duplicate(t)
                   for t in p["transactions"])
            dd=sum(t.get("category")=="Candidate" and duplicate(t) for t in d["transactions"])
            if pd or dd:
                if pd==dd==1:
                    continue
                raise ValueError(f"Ambiguous or partially present receipt {key}")
            common=dict(date=date,amount=amt,recipientCommitteeId=c["committee"],
                recipientCommitteeName=c["committeeName"],transactionType="SA11AI",
                reportType=r["report"],fileNumber=r["file"],imageNumber="",
                fecPdfUrl=f'https://docquery.fec.gov/dcdev/posted/{r["file"]}.fec',
                transactionId=r["transaction"],filingLine=r["line"])
            p["transactions"].append(dict(**common,channel="employee",
                subChannel="Individual Employee Contribution",donorName=d["name"],
                donorEmployer=r["employer"],donorOccupation=r["occupation"]))
            d["transactions"].append(dict(**common,category="Candidate",recipientName=p["name"],
                politicianId=p["id"],politicianSlug=p["slug"]))
            p_changed[p["slug"]]=p
            d_changed[d["slug"]]=d
    if not p_changed:
        return
    for p in p_changed.values():
        tx=[t for t in p["transactions"] if t.get("channel")=="employee"]
        p.update(employeeDirect=total(tx,"amount"),employeeDonorCount=len({t["donorName"] for t in tx}))
        p["directCombined"]=total(({"v":p["employeeDirect"]},{"v":p["anthropacDirect"]}),"v")
        p["transactions"].sort(key=lambda t:(t["date"],t["amount"]),reverse=True)
        p["latestDate"]=p["transactions"][0]["date"]
        shares["p"][p["slug"]]={k:p[k] for k in ("name","party","office","state","district","incumbent",
            "photoUrl","anthropacDirect","employeeDirect","superPacSupport","superPacOppose")}
    for d in d_changed.values():
        tx=d["transactions"]
        tx.sort(key=lambda t:(t["date"],t["amount"]),reverse=True)
        candidates=[t for t in tx if t["category"]=="Candidate"]
        # Existing donor-category assignments are unchanged; baseline totals are audited against rows.
        d.update(total=total(tx,"amount"),toCandidates=total(candidates,"amount"),txnCount=len(tx),
                 latestDate=tx[0]["date"],candidatesCount=len({t["politicianId"] for t in candidates if t.get("politicianId")}))
        for p in p_changed.values():
            rows=[t for t in candidates if t.get("politicianId")==p["id"]]
            if not rows:
                continue
            item=dict(name=p["name"],category="Candidate",amount=total(rows,"amount"),politicianId=p["id"],
                      committeeId=rows[0]["recipientCommitteeId"],politicianSlug=p["slug"])
            d["topRecipients"]=[t for t in d["topRecipients"] if t.get("politicianId")!=p["id"]]+[item]
        d["topRecipients"].sort(key=lambda r:-r["amount"])
        d["topRecipients"]=d["topRecipients"][:6]
        shares["d"][d["slug"]]={k:d[k] for k in ("name","occupation","location","total","toCandidates",
                                                 "toSuperPacs","candidatesCount")}
    ps.sort(key=lambda p:(-p["anthropacDirect"],-p["employeeDirect"],-p["superPacTotal"],p["name"]))
    ds.sort(key=lambda d:(-d["total"],d["name"]))
    comb=[p for p in ps if p["directCombined"]>0]
    emp=[p for p in ps if p["employeeDirect"]>0]
    emp_tx=[t for p in emp for t in p["transactions"] if t.get("channel")=="employee"]
    s=data["meta"]["summary"]
    s.update(combinedPoliticiansCount=len(comb),combinedPoliticiansTotal=total(comb,"directCombined"),
        combinedDemTotal=total((p for p in comb if p["party"]=="DEM"),"directCombined"),
        employeePoliticiansCount=len(emp),employeePoliticiansTotal=total(emp,"employeeDirect"),
        employeeDonorsCount=len({t["donorName"] for t in emp_tx}),employeeTxnsCount=len(emp_tx),
        employeeDemTotal=total((p for p in emp if p["party"]=="DEM"),"employeeDirect"),
        topEmployeeDonorsTotal=total(ds,"total"))
    def update_csv(name,key,replacements,sort_fields,rank=False):
        f=directory/(name+".csv")
        with f.open(newline="") as stream:
            r=csv.DictReader(stream); names,rows=r.fieldnames,list(r)
        for item in rows:
            if item[key] in replacements:
                item.update(replacements.pop(item[key]))
        rows.extend(replacements.values())
        rows.sort(key=lambda r:tuple(-Decimal(str(r[k])) for k in sort_fields))
        if rank:
            for i,item in enumerate(rows,1):
                item["Rank"]=i
        with f.open("w",newline="") as stream:
            w=csv.DictWriter(stream,names)
            w.writeheader()
            w.writerows(rows)
    def ident(p):
        return {"Name":p["name"],"Party":p["party"],"Chamber":p["office"],"State":p["state"],"District":p["district"],
                "Bioguide_ID":p["bioguide"] or "","FEC_Candidate_IDs":";".join(p["fecIds"])}
    def url(kind,r):
        return f'https://ownedbyanthropic.com/{kind}/{r["slug"]}'
    update_csv("combined-direct","Share_URL",{url("p",p):dict(**ident(p),
        Combined_Direct_USD=money(p["directCombined"]),AnthroPAC_Direct_USD=money(p["anthropacDirect"]),
        Employee_Individual_USD=money(p["employeeDirect"]),Employee_Donors=p["employeeDonorCount"],
        Share_URL=url("p",p)) for p in p_changed.values()},("Combined_Direct_USD","AnthroPAC_Direct_USD"),True)
    update_csv("employee-giving","FEC_Candidate_IDs",{";".join(p["fecIds"]):dict(**ident(p),
        Employee_Individual_USD=money(p["employeeDirect"]),Unique_Donors=p["employeeDonorCount"],
        AnthroPAC_Direct_USD=money(p["anthropacDirect"])) for p in p_changed.values()},("Employee_Individual_USD",))
    update_csv("top-employee-donors","Share_URL",{url("d",d):{"Total_Federal_Giving_USD":money(d["total"]),
        "Direct_To_Candidates_USD":money(d["toCandidates"]),"Candidates_Count":d["candidatesCount"],
        "Filings_Count":d["txnCount"]} for d in d_changed.values()},("Total_Federal_Giving_USD",),True)
    if any(p["anthropacDirect"]>0 for p in p_changed.values()):
        f=directory/"anthropac-direct.csv"
        with f.open(newline="") as stream:
            reader=csv.DictReader(stream)
            names,rows=reader.fieldnames,list(reader)
        for p in p_changed.values():
            if p["anthropacDirect"]>0:
                r,=(r for r in rows if set(r["FEC_Candidate_IDs"].split(";")) & set(p["fecIds"]))
                r.update(Employee_Individual_USD=money(p["employeeDirect"]),Latest_Filing_Date=p["latestDate"])
        with f.open("w",newline="") as stream:
            w=csv.DictWriter(stream,names)
            w.writeheader()
            w.writerows(rows)
    for file,obj in ((data_path,data),(share_path,shares)):
        file.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":")),encoding="utf8")


if __name__=="__main__":
    update(sys.argv[1])
