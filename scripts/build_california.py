"""Rebuild the California corporate campaign receipts from the reviewed snapshot.

Run python3 scripts/build_california.py from a checkout. The companion file
contains the Power Search committee records and CAL-ACCESS filing/transaction
IDs. A single regular record can also have a matching late notice. Only
unmatched, specifically reviewed late notices contribute to provisional USD.
"""

import json
import re
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "california-source.json"
OUTPUT = HERE.parent / "public" / "data" / "california.json"
COMMITTEE = "https://cal-access.sos.ca.gov/Campaign/Committees/Detail.aspx"


def slug(name):
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]+", "-", plain.lower()).strip("-")


def reconcile(cid, committee, duplicates):
    regular_url = f"{COMMITTEE}?id={cid}&view=received&page=*"
    late_url = f"{COMMITTEE}?id={cid}&view=late1&page=*"
    name = committee["name"]
    rows = committee["records"]
    receipts = []

    def duplicate(kind, row, counted, excluded):
        duplicates.append({
            "kind": kind, "name": name, "committeeId": cid,
            "date": row["date"], "amount": row["amount"],
            "countedIds": counted, "excludedIds": excluded,
            "source": late_url if kind == "repeated-notice" else regular_url,
            "lateSource": late_url,
        })

    for row in rows:
        date, amount = row["date"], row["amount"]
        notices = row.get("lateIds", [])
        if "regularId" in row:
            tx = row["regularId"]
            if row.get("alsoReportedLate"):
                # Power Search marks both types even where a notice ID is unavailable.
                duplicate("matching-notice", row, [tx], notices)
            kind, url, mirrors = "regular", regular_url, notices
        else:
            tx, *mirrors = notices
            # Cervantes reported the July notice as two regular receipt lines.
            if (cid, tx) == ("1478172", "3171488-IDT67"):
                parts = [r for r in rows if r["date"] == date and "regularId" in r]
                if sorted(r["amount"] for r in parts) != [2000, 3900] or amount != 5900:
                    raise ValueError("Recheck Cervantes's split July receipt")
                duplicate("split-notice", row, [r["regularId"] for r in parts], notices)
                continue
            if date != "2026-10-30" or any(
                r["date"] == date and "regularId" in r for r in rows
            ):
                raise ValueError(f"Reconcile late filing {tx} against regular reports")
            if mirrors:
                duplicate("repeated-notice", row, [tx], mirrors)
            kind, url = "late", late_url
        receipts.append({
            "date": date, "amount": amount, "type": kind, "id": tx,
            "source": url, "mirrorIds": mirrors,
        })

    regular = sum(r["amount"] for r in receipts if r["type"] == "regular")
    late = sum(r["amount"] for r in receipts if r["type"] == "late")
    return {
        "name": name, "slug": slug(name), "office": committee["office"],
        "district": committee["district"],
        "year": int(re.search(r"\b20\d\d\b", committee["committee"])[0]),
        "committee": committee["committee"], "committeeId": cid,
        "regular": regular, "late": late, "total": regular + late,
        "source": regular_url, "lateSource": late_url, "receipts": receipts,
    }


def build(snapshot):
    campaigns, reversals, duplicates = [], [], []
    seen = set()
    for cid, committee in snapshot["committees"].items():
        for row in committee["records"]:
            for tx in ([row["regularId"]] if "regularId" in row else []) + row.get("lateIds", []):
                if not re.fullmatch(r"\d{7}-[A-Za-z0-9-]+", tx) or tx in seen:
                    raise ValueError(f"Invalid or repeated filing/transaction ID {tx}")
                seen.add(tx)
        campaign = reconcile(cid, committee, duplicates)
        if campaign["total"] == 0:
            reversals.append(campaign)
        elif campaign["total"] > 0:
            campaigns.append(campaign)
        else:
            raise ValueError(f"Negative campaign net for {cid}")
    campaigns.sort(key=lambda c: (-c["total"], c["name"].split()[-1], c["name"]))
    summary = {
        "count": len(campaigns),
        "regularCount": sum(c["regular"] > 0 for c in campaigns),
        "lateCount": sum(r["type"] == "late" for c in campaigns for r in c["receipts"]),
        **{k: sum(c[k] for c in campaigns) for k in ("regular", "late", "total")},
    }
    if summary != {
        "count": 50, "regularCount": 49, "lateCount": 9,
        "regular": 210400, "late": 35900, "total": 246300,
    }:
        raise ValueError(f"Review the snapshot totals before publishing: {summary}")
    if {c["committeeId"] for c in reversals} != {"1456428", "1479050"}:
        raise ValueError("Recheck reversed receipts")
    if len({c["slug"] for c in campaigns}) != len(campaigns):
        raise ValueError("Duplicate California campaign slug")
    return {
        **{k: snapshot[k] for k in ("dataDate", "reviewedAt", "source", "contributor")},
        "summary": summary, "campaigns": campaigns,
        "audit": {
            "reversals": reversals,
            "duplicates": duplicates,
            "method": (
                "Regular reports include negative entries. Two campaigns netted to zero. "
                "Matching late notices count once, including the July 23 Cervantes notice "
                "reported as $2,000 and $3,900 in the regular filing. Nine additional "
                "October 30 notices remain provisional until regular reports confirm them."
            ),
        },
    }


if __name__ == "__main__":
    report = build(json.loads(SOURCE.read_text(encoding="utf-8")))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["summary"]))
