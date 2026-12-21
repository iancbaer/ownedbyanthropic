"""Source-backed exceptions to independent expenditure bulk data."""
import csv
import json
from decimal import Decimal
from pathlib import Path

COMMITTEE = "C00928374"
CANDIDATE = "H6OH07168"
AMENDED = "2056808"
FORM_99 = "2004402"
PERIODIC_URL = f"https://docquery.fec.gov/dcdev/posted/{AMENDED}.fec"
FORM_99_URL = f"https://docquery.fec.gov/dcdev/posted/{FORM_99}.fec"
# Amended pre-primary report, FEC-2056808, physical lines 37/38/39/46.
# Accept both bulk-file precision and the exact amount published in the filing.
# Legacy date(s), legacy amount, filed amount, expenditure date, purpose, transaction ID.
RECORDS = (
    (("2026-04-22",), 18000, 18000, "2026-04-22", "Ad Production", "SE.4213"),
    (("2026-04-22",), 57720, 57720, "2026-04-22", "Digital Buy", "SE.4216"),
    (("2026-04-22", "2026-04-23"), 424280, 424280.63, "2026-04-23", "TV Buy", "SE.4218"),
    (("2026-05-04",), 70203, 70203.26, "2026-05-04", "Digital Ad Buy", "SE.4229"),
)


def cents(amount):
    return int(Decimal(str(amount)) * 100)


def reconcile(politician):
    if CANDIDATE not in politician["fecIds"]:
        raise ValueError("Wrong candidate for FEC-2056808 reconciliation")
    txns = politician["transactions"]
    if any(t.get("channel") == "superpac" and t.get("fileNumber") == FORM_99 for t in txns):
        raise ValueError("FEC-2004402 adjustment already present")
    def is_ie(t):
        return t.get("channel") == "superpac" and t.get("supportOppose") == "support"
    if cents(politician["superPacSupport"]) != sum(cents(t["amount"]) for t in txns if is_ie(t)):
        raise ValueError("Baseline support does not reconcile to the transaction list")
    matches = []
    for dates, old, new, date, purpose, transaction in RECORDS:
        rows = [t for t in txns if is_ie(t) and t.get("sourceCommitteeId") == COMMITTEE
                and t.get("fileNumber") in ("1982850", AMENDED)
                and t["date"] in dates and cents(t["amount"]) in (cents(old), cents(new))]
        if len(rows) != 1:
            raise ValueError(f"Expected one FEC-{AMENDED} counterpart for {transaction}, got {len(rows)}")
        matches.append((rows[0], new, date, purpose, transaction))
    for t, new, date, purpose, transaction in matches:
        t.update(date=date, amount=new, purpose=purpose, fileNumber=AMENDED, imageNumber="",
                 fecPdfUrl=PERIODIC_URL, transactionId=transaction)
    # The SA15 vendor refund (2056808 line 10, transaction SA15.4296) is dated April 27.
    # The committee's Form 99, item 3, says the original payment was fully refunded,
    # and FECFile did not replace the Schedule E amount despite an amended Form 24.
    txns.append({
        "channel":"superpac", "subChannel":"Independent Expenditure (Support)",
        "supportOppose":"support", "date":"2026-04-27", "amount":-57720,
        "sourceCommitteeId":COMMITTEE, "sourceCommitteeName":"Jobs and Democracy PAC",
        "payee":"BRYSON GILLETTE, LLC",
        "purpose":"Full vendor refund; offsets SE.4216. FEC-2056808 Schedule A transaction SA15.4296; FEC-2004402 Form 99 item 3.",
        "transactionType":"Adjustment", "reportType":"F99", "fileNumber":FORM_99,
        "imageNumber":"", "fecPdfUrl":FORM_99_URL,
    })
    txns.sort(key=lambda t: (t["date"], t["amount"]), reverse=True)
    politician["superPacSupport"] = sum(cents(t["amount"]) for t in txns if is_ie(t)) / 100
    politician["superPacTotal"] = (cents(politician["superPacSupport"]) + cents(politician["superPacOppose"])) / 100
    politician["latestDate"] = txns[0]["date"]


def refresh_checked_in_assets(directory):
    directory = Path(directory)
    data_path, index_path, csv_path = (directory / name for name in (
        "disclosures.json", "share-index.json", "superpac-ies.csv"))
    data, index = (json.loads(p.read_text()) for p in (data_path, index_path))
    p, = (p for p in data["politicians"] if CANDIDATE in p["fecIds"])
    share = index["p"][p["slug"]]
    old_support = cents(p["superPacSupport"])
    if cents(share["superPacSupport"]) != old_support:
        raise ValueError("Share index support disagrees with the dataset")
    with csv_path.open(newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        rows = list(reader)
    row, = (r for r in rows if CANDIDATE in r["FEC_Candidate_IDs"].split(";"))
    if cents(row["SuperPAC_Support_USD"]) != old_support:
        raise ValueError("CSV support disagrees with the dataset")
    reconcile(p)
    share["superPacSupport"] = p["superPacSupport"]
    summary = data["meta"]["summary"]
    for field, summary_field in (("superPacSupport", "superPacSupportTotal"),
                                 ("superPacOppose", "superPacOpposeTotal"),
                                 ("superPacTotal", "superPacCombinedTotal")):
        summary[summary_field] = sum(cents(item[field]) for item in data["politicians"]) / 100
    row["SuperPAC_Support_USD"] = f'{p["superPacSupport"]:.2f}'
    row["SuperPAC_Total_USD"] = f'{p["superPacTotal"]:.2f}'
    rows.sort(key=lambda r: cents(r["SuperPAC_Total_USD"]), reverse=True)
    for file, obj in ((data_path, data), (index_path, index)):
        file.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    with csv_path.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames)
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    import sys
    refresh_checked_in_assets(sys.argv[1])
