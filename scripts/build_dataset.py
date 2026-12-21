#!/usr/bin/env python3
"""
Builds the verified FEC 2025-2026 campaign finance disclosure dataset for ownedbyanthropic.com
from official Federal Election Commission bulk disclosure files and the unitedstates/congress-legislators registry.
"""

import csv
import json
import os
import re
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

from reconcile_independent_expenditures import CANDIDATE as RECONCILED_CANDIDATE, reconcile

ROOT = "/home/ian/.gemini/antigravity/scratch/ownedbyanthropic"
RAW = f"{ROOT}/raw_data"
FEC = f"{RAW}/fec26"
OUT_DIR = f"{ROOT}/public/data"
os.makedirs(OUT_DIR, exist_ok=True)

# Verified Leadership PAC / Single-Candidate JFC -> sponsoring politician FEC candidate ID & Bioguide ID
# Verified directly against FEC committee filings & sponsorship records
LEADERSHIP_PAC_SPONSORS = {
    "C00439521": {"cand_id": "H2AL03032", "bioguide": "R000575", "pac_name": "AMERICAN SECURITY PAC", "kind": "Leadership PAC"},
    "C00787317": {"cand_id": "H8MA03106", "bioguide": "T000482", "pac_name": "SPIKE PAC", "kind": "Leadership PAC"},
    "C00826230": {"cand_id": "H2FL15241", "bioguide": "L000597", "pac_name": "LAUREL LEE VICTORY FUND", "kind": "Joint Fundraising Committee"},
    "C00489336": {"cand_id": "S4WV00159", "bioguide": "C001047", "pac_name": "WILD AND WONDERFUL PAC", "kind": "Leadership PAC"},
    "C00881490": {"cand_id": "H4CA20181", "bioguide": "F000480", "pac_name": "FONGRESS PAC", "kind": "Leadership PAC"},
    "C00866111": {"cand_id": "H4RI01265", "bioguide": "A000380", "pac_name": "AMERICANS MAKING OPPORTUNITIES PAC", "kind": "Leadership PAC"},
    "C00821058": {"cand_id": "S2AL00145", "bioguide": "B001319", "pac_name": "ALABAMA FIRST PAC", "kind": "Leadership PAC"},
    "C00757922": {"cand_id": "H0UT01205", "bioguide": "M001213", "pac_name": "EXPECT MORE LEADERSHIP PAC", "kind": "Leadership PAC"},
    "C00623512": {"cand_id": "H4AR02141", "bioguide": "H001072", "pac_name": "IN THE ARENA PAC", "kind": "Leadership PAC"},
    "C00826362": {"cand_id": "S2MO00544", "bioguide": "S001227", "pac_name": "WINNING FOR AMERICA PAC", "kind": "Leadership PAC"},
}

# Explicit FEC candidate ID -> Bioguide overrides for former/returning members with new 2026 FEC IDs
FEC_TO_BIOGUIDE_OVERRIDE = {
    "H6TX33082": "A000376",  # Colin Z. Allred (former Rep. TX-32, running TX-33)
}

# Local self-hosted official public-domain / CC portraits (119th Congress & top candidates not yet on unitedstates.github.io)
LOCAL_PORTRAIT_OVERRIDES = {
    "H001104": "/portraits/H001104.jpg",      # Sen. Jon Husted (119th Congress official portrait)
    "B001321": "/portraits/B001321.jpg",      # Rep. Tom Barrett (119th Congress official portrait)
    "H8CA11116": "/portraits/H8CA11116.jpg",  # Scott Wiener
    "H6NY12214": "/portraits/H6NY12214.jpg",  # Alexander Bores
    "H6CO08013": "/portraits/H6CO08013.jpg",  # Manny Rutinel
    "S6MI00392": "/portraits/S6MI00392.jpg",  # Mallory McMorrow
    "S6MN00440": "/portraits/S6MN00440.jpg",  # Peggy Flanagan
    "H6NY10267": "/portraits/H6NY10267.jpg",  # Brad Lander
    "S6MI00418": "/portraits/S6MI00418.jpg",  # Abdul El-Sayed
    "H8VA05106": "/portraits/H8VA05106.jpg",  # Tom Perriello
    "H6TX09124": "/portraits/H6TX09124.jpg",  # Briscoe Cain
}

# Clean display name fixes for FEC ALL-CAPS names (Mc/O'/De La/etc.)
NAME_DISPLAY_FIXES = {
    "Mallory Mcmorrow": "Mallory McMorrow",
    "Margaret Flanagan": "Peggy Flanagan",
    "Abdul El-sayed": "Abdul El-Sayed",
    "Thomas Perriello": "Tom Perriello",
    "Carlos De La Cruz Jr.": "Carlos De La Cruz Jr.",
    "Alexander Bores": "Alex Bores",
}

# Verified FEC donor name normalization (swapped first/last or nickname variants for the same Anthropic employee)
DONOR_CANONICAL_ALIASES = {
    ("DANIEL", "ZIEGLER"): ("ZIEGLER", "DANIEL"),
    ("THOMAS", "DRAKE"): ("DRAKE", "THOMAS"),
    ("BELL", "MATTHEW"): ("BELL", "MATT"),
    ("EHRLICH", "JAKE"): ("EHRLICH", "JACOB"),
    ("LEE", "RAPH"): ("LEE", "RAPHAEL"),
    ("HURLIMANN", "SYLVI"): ("HURLIMANN", "SYLVIA"),
    ("EVANS", "MONTY"): ("EVANS", "MONTGOMERY"),
    ("KRIEGER", "MICHEL"): ("KRIEGER", "MIKE"),
    ("MERRILL", "NICK"): ("MERRILL", "NICHOLAS"),
    ("BLEICH", "JEFF"): ("BLEICH", "JEFFREY"),
    ("RADHAKRISHNAN", "ANSH"): ("RADHAKRISHNAN", "ANSHUMAN"),
    ("DUMAS", "MAX"): ("DUMAS", "MAXIMILLIAN"),
}

def slugify(text):
    import unicodedata
    s = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii").lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "record"

def norm_donor_key(raw):
    s = (raw or "").upper().strip()
    if "," in s:
        last, rest = [x.strip() for x in s.split(",", 1)]
        toks = [t.rstrip(".") for t in rest.split() if t.rstrip(".") not in ("MR", "MRS", "MS", "DR", "JR", "SR", "II", "III", "IV")]
        first = toks[0] if toks else ""
        last = re.sub(r"[^A-Z\-]", "", last)
        first = re.sub(r"[^A-Z\-]", "", first)
        key = (last, first)
        return DONOR_CANONICAL_ALIASES.get(key, key)
    clean = re.sub(r"[^A-Z\s\-]", "", s).strip()
    parts = clean.split()
    if len(parts) >= 2:
        key = (parts[-1], parts[0])
        return DONOR_CANONICAL_ALIASES.get(key, key)
    return (clean, "")

def format_donor_display(last, first):
    def cap_word(w):
        if "-" in w:
            return "-".join(cap_word(x) for x in w.split("-"))
        if w.startswith("MC") and len(w) > 3:
            return "Mc" + w[2:].capitalize()
        return w.capitalize()
    return f"{cap_word(first)} {cap_word(last)}".strip()

def format_occupation(raw):
    if not raw:
        return "Anthropic Staff"
    s = raw.strip()
    up = s.upper()
    mapping = {
        "MTS": "Member of Technical Staff",
        "MEMBER OF TECHNICAL STAFF": "Member of Technical Staff",
        "CEO": "Chief Executive Officer",
        "CHIEF EXECUTIVE OFFICER": "Chief Executive Officer",
        "AI RESEARCHER": "AI Researcher",
        "ML RESEARCHER": "ML Researcher",
        "MACHINE LEARNING RESEARCHER": "Machine Learning Researcher",
        "RESEARCH SCIENTIST": "Research Scientist",
        "RESEARCH ENGINEER": "Research Engineer",
        "SOFTWARE ENGINEER": "Software Engineer",
        "EXECUTIVE": "Executive",
        "CO-FOUNDER": "Co-Founder",
        "COFOUNDER": "Co-Founder",
        "CPO": "Chief Product Officer",
        "CFO": "Chief Financial Officer",
        "GENERAL COUNSEL": "General Counsel",
    }
    if up in mapping:
        return mapping[up]
    if up == s:
        return " ".join(w if w in ("AI", "ML", "CEO", "CTO", "CFO", "CPO", "VP", "IT", "HR") else w.capitalize() for w in s.split())
    return s

PARTY_CAUCUS_META = {
    "C00027466": {"label": "National Republican Senatorial Committee (NRSC)", "party": "REP", "category": "National Party Committee"},
    "C00042366": {"label": "Democratic Senatorial Campaign Committee (DSCC)", "party": "DEM", "category": "National Party Committee"},
    "C00075820": {"label": "National Republican Congressional Committee (NRCC)", "party": "REP", "category": "National Party Committee"},
    "C00000935": {"label": "Democratic Congressional Campaign Committee (DCCC)", "party": "DEM", "category": "National Party Committee"},
    "C00365536": {"label": "CHC BOLD PAC (Congressional Hispanic Caucus)", "party": "DEM", "category": "Congressional Caucus PAC"},
    "C00506907": {"label": "ASPIRE PAC (Asian American & Pacific Islander)", "party": "DEM", "category": "Congressional Caucus PAC"},
    "C00899633": {"label": "GOP Winning Women 2026", "party": "REP", "category": "Joint Fundraising Committee"},
    "C00685297": {"label": "Elect Democratic Women", "party": "DEM", "category": "Congressional Caucus PAC"},
    "C00147512": {"label": "Congressional Black Caucus PAC", "party": "DEM", "category": "Congressional Caucus PAC"},
    "C00326439": {"label": "House Conservatives Fund", "party": "REP", "category": "Congressional Caucus PAC"},
    "C00409730": {"label": "New Democrat Coalition Action Fund", "party": "DEM", "category": "Congressional Caucus PAC"},
}

def fmt_date(d):
    if not d:
        return ""
    d = d.strip()
    if len(d) == 8 and d.isdigit():
        return f"{d[4:8]}-{d[0:2]}-{d[2:4]}"
    # Handle DD-MON-YY or YYYY-MM-DD
    if re.match(r"^\d{4}-\d{2}-\d{2}$", d):
        return d
    m = re.match(r"^(\d{2})-([A-Z]{3})-(\d{2})$", d.upper())
    if m:
        months = {"JAN":"01","FEB":"02","MAR":"03","APR":"04","MAY":"05","JUN":"06",
                  "JUL":"07","AUG":"08","SEP":"09","OCT":"10","NOV":"11","DEC":"12"}
        return f"20{m.group(3)}-{months.get(m.group(2),'01')}-{m.group(1)}"
    return d

def norm_party(p):
    p = (p or "").strip().upper()
    if p in ("DEM", "D", "DFL", "DEMOCRATIC PARTY", "DEMOCRAT"):
        return "DEM"
    if p in ("REP", "R", "REPUBLICAN PARTY", "REPUBLICAN"):
        return "REP"
    if p in ("IND", "I", "IDP", "INDEPENDENT"):
        return "IND"
    return "OTHER"

def clean_fec_name(raw_name):
    """Convert 'LAST, FIRST MIDDLE MR.' into 'First Last' cleanly."""
    if not raw_name:
        return ""
    # Strip honorifics/suffixes noise
    s = raw_name.strip()
    if "," in s:
        last, rest = [x.strip() for x in s.split(",", 1)]
        # Remove trailing honorifics from rest
        rest_tokens = [t for t in rest.split() if t.upper().rstrip(".") not in ("MR", "MRS", "MS", "DR", "HON", "SEN", "REP", "CONGRESSMAN", "SENATOR")]
        # Check for Jr/III/Sr at end of rest or last
        suffix = ""
        cleaned_rest = []
        for t in rest_tokens:
            if t.upper().rstrip(".") in ("JR", "SR", "II", "III", "IV"):
                suffix = t.upper().rstrip(".")
                if suffix in ("JR", "SR"):
                    suffix = suffix.title() + "."
            else:
                cleaned_rest.append(t)
        first = cleaned_rest[0] if cleaned_rest else ""
        # Deduplicate repeated first name like "S. BRETT BRETT"
        if len(cleaned_rest) >= 2 and len(first) <= 2 and first.endswith("."):
            first = cleaned_rest[1]
        full = f"{first} {last}".strip()
        if suffix:
            full += f" {suffix}"
        return " ".join(w.capitalize() if w.isupper() and w not in ("II", "III", "IV") else w for w in full.split())
    return s.title()

# 1. Load legislators-current & legislators-historical for Bioguide + portrait + official names
cur_legs = json.load(open(f"{RAW}/legislators-current.json"))
hist_legs = json.load(open(f"{RAW}/legislators-historical.json"))

fec_to_leg = {}
name_state_to_leg = {}
bioguide_to_leg = {}

def index_leg(leg, is_current):
    ids = leg.get("id", {})
    bio = ids.get("bioguide")
    if not bio:
        return
    terms = leg.get("terms", [])
    latest = terms[-1] if terms else {}
    info = {
        "bioguide": bio,
        "official_name": leg.get("name", {}).get("official_full") or f"{leg.get('name',{}).get('first','')} {leg.get('name',{}).get('last','')}".strip(),
        "first": leg.get("name", {}).get("first", ""),
        "last": leg.get("name", {}).get("last", ""),
        "nickname": leg.get("name", {}).get("nickname", ""),
        "opensecrets": ids.get("opensecrets"),
        "wikipedia": ids.get("wikipedia"),
        "ballotpedia": ids.get("ballotpedia"),
        "current": is_current,
        "chamber": "S" if latest.get("type") == "sen" else ("H" if latest.get("type") == "rep" else ""),
        "state": latest.get("state", ""),
        "district": str(latest.get("district", "")).zfill(2) if latest.get("district") is not None else "00",
        "party": norm_party(latest.get("party", "")),
        "url": latest.get("url", ""),
    }
    bioguide_to_leg[bio] = info
    for fid in ids.get("fec", []):
        if fid not in fec_to_leg or is_current:
            fec_to_leg[fid] = info
    last_key = re.sub(r"[^A-Z]", "", info["last"].upper())
    st = info["state"].upper()
    if last_key and st:
        key = (last_key, st)
        name_state_to_leg.setdefault(key, []).append(info)

for l in cur_legs:
    index_leg(l, True)
for l in hist_legs:
    # Only index recent historical (served after 1995) to avoid ancient false matches
    terms = l.get("terms", [])
    if terms and terms[-1].get("end", "0000") >= "1995":
        index_leg(l, False)

# 2. Load FEC master tables
cm = {}
with open(f"{FEC}/cm.txt", encoding="latin1") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        cm[p[0]] = {
            "id": p[0], "name": p[1], "tres": p[2], "city": p[5], "state": p[6],
            "desig": p[8], "type": p[9], "party": p[10], "conn": p[13], "cand_id": p[14] if len(p) > 14 else ""
        }

cn = {}
with open(f"{FEC}/cn.txt", encoding="latin1") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        cn[p[0]] = {
            "id": p[0], "name": p[1], "party": norm_party(p[2]), "yr": p[3],
            "state": p[4], "office": p[5], "dist": p[6], "ici": p[7], "pcc": p[9]
        }

ccl_pa = {}
ccl_any = {}
with open(f"{FEC}/ccl.txt", encoding="latin1") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        ccl_any[p[3]] = p[0]
        if p[5] in ("P", "A"):
            ccl_pa[p[3]] = p[0]

def match_legislator(cand_id, raw_name, state):
    if cand_id in FEC_TO_BIOGUIDE_OVERRIDE:
        return bioguide_to_leg.get(FEC_TO_BIOGUIDE_OVERRIDE[cand_id])
    if cand_id in fec_to_leg:
        return fec_to_leg[cand_id]
    # Try matching by (last_name, state) + first name/nickname similarity
    if "," in (raw_name or ""):
        last_part, rest_part = raw_name.split(",", 1)
    else:
        parts = (raw_name or "").split()
        last_part = parts[-1] if parts else ""
        rest_part = parts[0] if parts else ""
    last_key = re.sub(r"[^A-Z]", "", last_part.upper())
    st = (state or "").upper()
    candidates = name_state_to_leg.get((last_key, st), [])
    if not candidates:
        return None
    if len(candidates) == 1:
        # Verify at least first initial or nickname initial matches
        c = candidates[0]
        rest_up = rest_part.upper()
        f_tok = c["first"].upper().split()[0] if c["first"] else ""
        n_tok = c["nickname"].upper().split()[0] if c["nickname"] else ""
        if (f_tok and f_tok[:2] in rest_up) or (n_tok and n_tok[:2] in rest_up) or (f_tok and rest_up.strip().startswith(f_tok[0])):
            return c
    # Multiple legislators with same last name in state (e.g. TX/CA) — require strong first/nickname match
    rest_words = set(re.findall(r"[A-Z]+", rest_part.upper()))
    for c in candidates:
        f_words = set(re.findall(r"[A-Z]+", (c["first"] + " " + c["nickname"]).upper()))
        if rest_words & f_words:
            return c
    return None

# 3. Parse AnthroPAC (C00946111) disbursements from oth_filtered.txt + itpas2.txt
# First map SUB_ID -> CAND_ID from itpas2.txt
sub_to_cand = {}
with open(f"{FEC}/itpas2.txt", encoding="latin1") as f:
    for line in f:
        if line.startswith("C00946111|"):
            p = line.rstrip("\n").split("|")
            sub_to_cand[p[21]] = p[16]

politicians = {}

def get_or_create_pol(cand_id, fallback_name="", fallback_party="OTHER", fallback_state="", fallback_office="", fallback_dist="00"):
    if cand_id in politicians:
        return politicians[cand_id]
    c = cn.get(cand_id, {})
    raw_name = c.get("name") or fallback_name
    state = c.get("state") or fallback_state
    office = c.get("office") or fallback_office
    dist = c.get("dist") or fallback_dist or "00"
    party = c.get("party") if c.get("party") and c.get("party") != "OTHER" else norm_party(fallback_party)

    leg = match_legislator(cand_id, raw_name, state)
    # Canonicalize by bioguide if a sitting member ran under two FEC IDs (e.g. House + Senate)
    if leg:
        for existing_id, pol in politicians.items():
            if pol.get("bioguide") == leg["bioguide"]:
                return pol

    display_name = leg["official_name"] if leg else clean_fec_name(raw_name)
    display_name = NAME_DISPLAY_FIXES.get(display_name, display_name)
    if leg and party == "OTHER":
        party = leg["party"]
    if leg and not state:
        state = leg["state"]
    if leg and not office:
        office = leg["chamber"]
    if leg and office == "H" and (not dist or dist == "00") and leg.get("district"):
        dist = leg["district"]

    pol = {
        "id": leg["bioguide"] if leg else cand_id,
        "fecIds": [cand_id],
        "bioguide": leg["bioguide"] if leg else None,
        "opensecrets": leg["opensecrets"] if leg else None,
        "wikipedia": leg["wikipedia"] if leg else None,
        "name": display_name,
        "party": party,
        "state": state,
        "office": office,  # 'S' or 'H' or 'P'
        "district": dist if office == "H" else "",
        "incumbent": bool(leg and leg["current"]),
        "formerMember": bool(leg and not leg["current"]),
        "photoUrl": None,
        "anthropacDirect": 0.0,
        "anthropacPrincipal": 0.0,
        "anthropacLeadership": 0.0,
        "employeeDirect": 0.0,
        "employeeDonorCount": 0,
        "employeeDonorsSet": set(),
        "superPacSupport": 0.0,
        "superPacOppose": 0.0,
        "transactions": [],
    }
    politicians[cand_id] = pol
    return pol

party_caucus_records = defaultdict(lambda: {"id": "", "name": "", "party": "", "category": "", "total": 0.0, "transactions": []})

with open(f"{FEC}/oth_filtered.txt", encoding="utf-8", errors="ignore") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        if p[0] != "C00946111" or p[18] == "X":
            continue
        amt = float(p[14] or 0)
        oid = p[15]
        rec_name = p[7].strip()
        dt = fmt_date(p[13])
        img = p[4].strip()
        sub_id = p[20].strip()
        rpt_tp = p[2].strip()
        file_num = p[17].strip()

        txn = {
            "channel": "anthropac",
            "subChannel": "Principal Campaign Committee",
            "date": dt,
            "amount": round(amt, 2),
            "sourceCommitteeId": "C00946111",
            "sourceCommitteeName": "Anthropic PBC Political Action Committee (AnthroPAC)",
            "recipientCommitteeId": oid,
            "recipientCommitteeName": rec_name,
            "transactionType": p[5],
            "reportType": rpt_tp,
            "fileNumber": file_num,
            "imageNumber": img,
            "fecPdfUrl": f"https://docquery.fec.gov/cgi-bin/fecimg/?{img}" if img else f"https://www.fec.gov/data/committee/C00946111/",
        }

        if oid in PARTY_CAUCUS_META:
            meta = PARTY_CAUCUS_META[oid]
            rec = party_caucus_records[oid]
            rec["id"] = oid
            rec["name"] = meta["label"]
            rec["fecName"] = rec_name
            rec["party"] = meta["party"]
            rec["category"] = meta["category"]
            rec["total"] = round(rec["total"] + amt, 2)
            rec["transactions"].append(txn)
        elif oid in LEADERSHIP_PAC_SPONSORS:
            sp = LEADERSHIP_PAC_SPONSORS[oid]
            pol = get_or_create_pol(sp["cand_id"])
            txn["subChannel"] = sp["kind"]
            pol["anthropacLeadership"] = round(pol["anthropacLeadership"] + amt, 2)
            pol["anthropacDirect"] = round(pol["anthropacDirect"] + amt, 2)
            pol["transactions"].append(txn)
        else:
            cand_id = sub_to_cand.get(sub_id) or ccl_pa.get(oid) or ccl_any.get(oid) or cm.get(oid, {}).get("cand_id")
            if not cand_id:
                print("WARNING: Unmapped AnthroPAC recipient:", oid, rec_name, amt)
                continue
            pol = get_or_create_pol(cand_id)
            if cand_id not in pol["fecIds"]:
                pol["fecIds"].append(cand_id)
            pol["anthropacPrincipal"] = round(pol["anthropacPrincipal"] + amt, 2)
            pol["anthropacDirect"] = round(pol["anthropacDirect"] + amt, 2)
            pol["transactions"].append(txn)

# 4. Parse Anthropic employee individual contributions (Schedule A, strict word boundary ANTHROPIC)
# Track BOTH candidate totals (excluding AnthroPAC/JFCs/Super PACs) AND full donor leaderboard across all federal committees!
emp_re = re.compile(r"(?<![A-Z])ANTHROPIC(?![A-Z])")
emp_total_to_cands = 0.0
emp_txn_count = 0
emp_unique_donors = set()
seen_indiv_sub_ids = set()

employee_donors_map = {}

with open(f"{FEC}/indiv_anthropic.txt", encoding="utf-8", errors="ignore") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        if len(p) < 21:
            continue
        sub_id = p[20].strip()
        if sub_id and sub_id in seen_indiv_sub_ids:
            continue
        if sub_id:
            seen_indiv_sub_ids.add(sub_id)
        emp = p[11].strip().upper()
        if not emp_re.search(emp):
            continue
        if p[18] == "X":
            continue
        cid = p[0]
        if cid in ("C00401224", "C00694323"):  # Exclude ActBlue / WinRed conduit pass-throughs
            continue
        amt = float(p[14] or 0)
        donor_raw = p[7].strip()
        d_last, d_first = norm_donor_key(donor_raw)
        d_key = f"{d_last}|{d_first}"
        dt = fmt_date(p[13])
        img = p[4].strip()
        cinfo = cm.get(cid, {})
        cmte_name = cinfo.get("name", cid)
        cand_id = ccl_pa.get(cid)
        is_cand = bool(cand_id and cand_id in cn)

        # Update employee donor profile (includes all federal political giving: candidates, Super PACs, Party/JFC, AnthroPAC)
        if d_key not in employee_donors_map:
            employee_donors_map[d_key] = {
                "name": format_donor_display(d_last, d_first),
                "occupations": defaultdict(int),
                "employers": defaultdict(int),
                "locations": defaultdict(int),
                "total": 0.0,
                "toCandidates": 0.0,
                "toSuperPacs": 0.0,
                "toPartyJfc": 0.0,
                "toAnthroPac": 0.0,
                "candidateSet": set(),
                "recipientTotals": defaultdict(lambda: {"name": "", "category": "", "amount": 0.0, "politicianId": None, "committeeId": ""}),
                "transactions": [],
            }
        ed = employee_donors_map[d_key]
        if p[12].strip():
            ed["occupations"][format_occupation(p[12].strip())] += 1
        if p[11].strip():
            ed["employers"][p[11].strip()] += 1
        if p[8].strip() and p[9].strip():
            ed["locations"][f"{p[8].strip().title()}, {p[9].strip()}"] += 1
        ed["total"] = round(ed["total"] + amt, 2)

        pol_for_txn = None
        if cid == "C00946111":
            cat = "AnthroPAC"
            ed["toAnthroPac"] = round(ed["toAnthroPac"] + amt, 2)
            rec_key = cid
            rec_label = "AnthroPAC (Anthropic PBC PAC)"
        elif is_cand:
            cat = "Candidate"
            pol_for_txn = get_or_create_pol(cand_id)
            if cand_id not in pol_for_txn["fecIds"]:
                pol_for_txn["fecIds"].append(cand_id)
            ed["toCandidates"] = round(ed["toCandidates"] + amt, 2)
            ed["candidateSet"].add(pol_for_txn["id"])
            rec_key = pol_for_txn["id"]
            rec_label = pol_for_txn["name"]
        elif cinfo.get("type") in ("O", "U", "V", "W"):
            cat = "Super PAC"
            ed["toSuperPacs"] = round(ed["toSuperPacs"] + amt, 2)
            rec_key = cid
            rec_label = cmte_name.title() if cmte_name.isupper() else cmte_name
        else:
            cat = "Party / JFC"
            ed["toPartyJfc"] = round(ed["toPartyJfc"] + amt, 2)
            rec_key = cid
            rec_label = cmte_name.title() if cmte_name.isupper() else cmte_name

        # Keep clean acronyms uppercase for committee labels
        for acr in ("PAC", "DCCC", "DSCC", "NRCC", "NRSC", "NYC", "SLF", "GOP", "USA", "CHC", "JFC"):
            rec_label = re.sub(rf"\b{acr.title()}\b", acr, rec_label)

        rt = ed["recipientTotals"][rec_key]
        rt["name"] = rec_label
        rt["category"] = cat
        rt["amount"] = round(rt["amount"] + amt, 2)
        rt["committeeId"] = cid
        if pol_for_txn:
            rt["politicianId"] = pol_for_txn["id"]

        ed["transactions"].append({
            "date": dt,
            "amount": round(amt, 2),
            "category": cat,
            "recipientName": rec_label,
            "recipientCommitteeId": cid,
            "recipientCommitteeName": cmte_name,
            "politicianId": pol_for_txn["id"] if pol_for_txn else None,
            "transactionType": p[5],
            "reportType": p[2].strip(),
            "fileNumber": p[17].strip(),
            "imageNumber": img,
            "fecPdfUrl": f"https://docquery.fec.gov/cgi-bin/fecimg/?{img}" if img else f"https://www.fec.gov/data/committee/{cid}/",
        })

        # Also update politician's employeeDirect channel (excluding AnthroPAC itself)
        if cid != "C00946111" and is_cand and pol_for_txn is not None:
            pol_for_txn["employeeDirect"] = round(pol_for_txn["employeeDirect"] + amt, 2)
            pol_for_txn["employeeDonorsSet"].add(d_key)
            emp_unique_donors.add(d_key)
            emp_total_to_cands += amt
            emp_txn_count += 1
            pol_for_txn["transactions"].append({
                "channel": "employee",
                "subChannel": "Individual Employee Contribution",
                "date": dt,
                "amount": round(amt, 2),
                "donorName": ed["name"],
                "donorEmployer": p[11].strip(),
                "donorOccupation": format_occupation(p[12].strip()),
                "recipientCommitteeId": cid,
                "recipientCommitteeName": cmte_name,
                "transactionType": p[5],
                "reportType": p[2].strip(),
                "fileNumber": p[17].strip(),
                "imageNumber": img,
                "fecPdfUrl": f"https://docquery.fec.gov/cgi-bin/fecimg/?{img}" if img else f"https://www.fec.gov/data/committee/{cid}/",
            })

# 5. Parse Anthropic-backed Super PAC Independent Expenditures (Jobs & Democracy C00928374, Defending Our Values C00928390)
# Merge Form 3X Schedule E (itpas2.txt) + any newer Form 24 notices from independent_expenditure_2026.csv not yet in itpas2
pf_pacs = {"C00928374": "Jobs and Democracy PAC", "C00928390": "Defending Our Values PAC"}
seen_ie_keys = set()

# First load from itpas2.txt (Form 3X filed reports — canonical reconciled amounts)
with open(f"{FEC}/itpas2.txt", encoding="latin1") as f:
    for line in f:
        p = line.rstrip("\n").split("|")
        if p[0] not in pf_pacs or p[19] == "X":
            continue
        tp = p[5]
        if tp not in ("24E", "24A"):
            continue
        amt = float(p[14] or 0)
        if amt == 0:
            continue
        cand_id = p[16].strip()
        dt = fmt_date(p[13])
        tran_id = p[17].strip()
        img = p[4].strip()
        seen_ie_keys.add((p[0], cand_id, dt, round(amt)))
        pol = get_or_create_pol(cand_id)
        if cand_id not in pol["fecIds"]:
            pol["fecIds"].append(cand_id)
        so = "support" if tp == "24E" else "oppose"
        if so == "support":
            pol["superPacSupport"] = round(pol["superPacSupport"] + amt, 2)
        else:
            pol["superPacOppose"] = round(pol["superPacOppose"] + amt, 2)
        pol["transactions"].append({
            "channel": "superpac",
            "subChannel": "Independent Expenditure (Support)" if so == "support" else "Independent Expenditure (Oppose)",
            "supportOppose": so,
            "date": dt,
            "amount": round(amt, 2),
            "sourceCommitteeId": p[0],
            "sourceCommitteeName": pf_pacs[p[0]],
            "payee": p[7].strip(),
            "purpose": p[20].strip() if len(p) > 20 else "",
            "transactionType": tp,
            "reportType": p[2].strip(),
            "fileNumber": p[18].strip(),
            "imageNumber": img,
            "fecPdfUrl": f"https://docquery.fec.gov/cgi-bin/fecimg/?{img}" if img else f"https://www.fec.gov/data/committee/{p[0]}/",
        })

# Second, add any late Form 24 (24/48-hr) notices from independent_expenditure_2026.csv after Oct 14 / not in itpas2 (excluding superseded filings)
ie_csv_rows = []
with open(f"{RAW}/independent_expenditure_2026.csv", encoding="latin1") as f:
    for r in csv.DictReader(f):
        if r["spe_id"] in pf_pacs:
            ie_csv_rows.append(r)

superseded_fns = set(r["prev_file_num"] for r in ie_csv_rows if r.get("prev_file_num"))
for r in ie_csv_rows:
    if r["file_num"] in superseded_fns:
        continue
    amt = float(r["exp_amo"] or 0)
    if amt == 0:
        continue
    cid = r["spe_id"]
    cand_id = r["cand_id"].strip()
    dt = fmt_date(r["exp_date"])
    if (cid, cand_id, dt, round(amt)) in seen_ie_keys:
        continue
    # Only include Post-Oct-15 Form 24 filings not yet reflected in Form 3X bulk refresh
    if dt >= "2026-10-15":
        seen_ie_keys.add((cid, cand_id, dt, round(amt)))
        pol = get_or_create_pol(
            cand_id,
            fallback_name=r["cand_name"],
            fallback_party=r["cand_pty_aff"],
            fallback_state=r["can_office_state"],
            fallback_office=r["can_office"],
            fallback_dist=r["can_office_dis"],
        )
        if cand_id not in pol["fecIds"]:
            pol["fecIds"].append(cand_id)
        so = "support" if r["sup_opp"] == "S" else "oppose"
        if so == "support":
            pol["superPacSupport"] = round(pol["superPacSupport"] + amt, 2)
        else:
            pol["superPacOppose"] = round(pol["superPacOppose"] + amt, 2)
        img = r["image_num"].strip()
        pol["transactions"].append({
            "channel": "superpac",
            "subChannel": "Independent Expenditure (Support)" if so == "support" else "Independent Expenditure (Oppose)",
            "supportOppose": so,
            "date": dt,
            "amount": round(amt, 2),
            "sourceCommitteeId": cid,
            "sourceCommitteeName": pf_pacs[cid],
            "payee": r["pay"].strip(),
            "purpose": r["pur"].strip(),
            "transactionType": "24E" if so == "support" else "24A",
            "reportType": "F24",
            "fileNumber": r["file_num"].strip(),
            "imageNumber": img,
            "fecPdfUrl": f"https://docquery.fec.gov/cgi-bin/fecimg/?{img}" if img else f"https://www.fec.gov/data/committee/{cid}/",
        })

# Source-backed Schedule E reconciliation is applied before summaries and exports.
if RECONCILED_CANDIDATE in politicians:
    reconcile(politicians[RECONCILED_CANDIDATE])

# 6. Deduplicate politicians dict (values may share reference if merged by bioguide)
unique_pols = []
seen_obj_ids = set()
for p in politicians.values():
    if id(p) in seen_obj_ids:
        continue
    seen_obj_ids.add(id(p))
    # Skip zero-dollar rows
    if p["anthropacDirect"] == 0 and p["employeeDirect"] == 0 and p["superPacSupport"] == 0 and p["superPacOppose"] == 0:
        continue
    p["employeeDonorCount"] = len(p["employeeDonorsSet"])
    del p["employeeDonorsSet"]
    p["directCombined"] = round(p["anthropacDirect"] + p["employeeDirect"], 2)
    p["superPacTotal"] = round(p["superPacSupport"] + p["superPacOppose"], 2)
    p["transactions"].sort(key=lambda x: (x["date"], x["amount"]), reverse=True)
    p["latestDate"] = p["transactions"][0]["date"] if p["transactions"] else ""
    unique_pols.append(p)

# Assign globally unique human-readable slugs for shareable /p/<slug> URLs
unique_pols.sort(key=lambda x: (-x["anthropacDirect"], -x["employeeDirect"], -x["superPacTotal"], x["name"]))
used_pol_slugs = set()
pol_id_to_slug = {}
for p in unique_pols:
    base = slugify(p["name"])
    slug = base
    if slug in used_pol_slugs:
        slug = f"{base}-{(p['state'] or 'us').lower()}"
    n = 2
    while slug in used_pol_slugs:
        slug = f"{base}-{n}"
        n += 1
    used_pol_slugs.add(slug)
    p["slug"] = slug
    pol_id_to_slug[p["id"]] = slug

# Finalize deduplicated Anthropic employee donors list
employee_donors_list = []
used_donor_slugs = set()
for ed in sorted(employee_donors_map.values(), key=lambda x: (-x["total"], x["name"])):
    if ed["total"] <= 0:
        continue
    base = slugify(ed["name"])
    slug = base
    n = 2
    while slug in used_donor_slugs:
        slug = f"{base}-{n}"
        n += 1
    used_donor_slugs.add(slug)
    occ = max(ed["occupations"].items(), key=lambda x: x[1])[0] if ed["occupations"] else "Anthropic Staff"
    emp_label = max(ed["employers"].items(), key=lambda x: x[1])[0] if ed["employers"] else "Anthropic"
    loc = max(ed["locations"].items(), key=lambda x: x[1])[0] if ed["locations"] else ""
    ed["transactions"].sort(key=lambda x: (x["date"], x["amount"]), reverse=True)
    for t in ed["transactions"]:
        if t.get("politicianId"):
            t["politicianSlug"] = pol_id_to_slug.get(t["politicianId"])
    top_recs = sorted(ed["recipientTotals"].values(), key=lambda x: -x["amount"])
    for r in top_recs:
        if r.get("politicianId"):
            r["politicianSlug"] = pol_id_to_slug.get(r["politicianId"])
    employee_donors_list.append({
        "id": slug,
        "slug": slug,
        "name": ed["name"],
        "occupation": occ,
        "employer": emp_label,
        "location": loc,
        "total": round(ed["total"], 2),
        "toCandidates": round(ed["toCandidates"], 2),
        "toSuperPacs": round(ed["toSuperPacs"], 2),
        "toPartyJfc": round(ed["toPartyJfc"], 2),
        "toAnthroPac": round(ed["toAnthroPac"], 2),
        "candidatesCount": len(ed["candidateSet"]),
        "txnCount": len(ed["transactions"]),
        "latestDate": ed["transactions"][0]["date"] if ed["transactions"] else "",
        "topRecipients": top_recs[:6],
        "transactions": ed["transactions"],
    })

# 7. Verify Congressional Portrait URLs concurrently
def check_photo(pol):
    bio = pol.get("bioguide")
    if bio and bio in LOCAL_PORTRAIT_OVERRIDES:
        return LOCAL_PORTRAIT_OVERRIDES[bio]
    for fid in pol.get("fecIds", []):
        if fid in LOCAL_PORTRAIT_OVERRIDES:
            return LOCAL_PORTRAIT_OVERRIDES[fid]
    if pol.get("name") == "Brad Lander":
        return "/portraits/H6NY10267.jpg"
    if not bio:
        return None
    url = f"https://unitedstates.github.io/images/congress/225x275/{bio}.jpg"
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "ownedbyanthropic-builder/1.0"})
        with urllib.request.urlopen(req, timeout=8) as r:
            if r.status == 200:
                return url
    except Exception:
        pass
    return None

print(f"Checking portraits for {len(unique_pols)} unique politicians...")
with ThreadPoolExecutor(max_workers=20) as ex:
    results = list(ex.map(check_photo, unique_pols))
for pol, url in zip(unique_pols, results):
    pol["photoUrl"] = url

# Print diagnostic stats
anthro_pols = [p for p in unique_pols if p["anthropacDirect"] > 0]
emp_pols = [p for p in unique_pols if p["employeeDirect"] > 0]
sp_pols = [p for p in unique_pols if p["superPacTotal"] > 0]
with_photo_anthro = sum(1 for p in anthro_pols if p["photoUrl"])
with_photo_all = sum(1 for p in unique_pols if p["photoUrl"])

print(f"\n=== DATASET SUMMARY ===")
print(f"Total unique politicians across all channels: {len(unique_pols)} ({with_photo_all} verified portraits)")
print(f"AnthroPAC direct politicians: {len(anthro_pols)} ({with_photo_anthro}/{len(anthro_pols)} verified portraits) | Total: ${sum(p['anthropacDirect'] for p in anthro_pols):,.2f}")
print(f"  - Principal campaign: ${sum(p['anthropacPrincipal'] for p in anthro_pols):,.2f}")
print(f"  - Leadership PAC/JFC: ${sum(p['anthropacLeadership'] for p in anthro_pols):,.2f}")
print(f"AnthroPAC Party & Caucus committees: {len(party_caucus_records)} | Total: ${sum(r['total'] for r in party_caucus_records.values()):,.2f}")
print(f"AnthroPAC GRAND TOTAL: ${sum(p['anthropacDirect'] for p in anthro_pols) + sum(r['total'] for r in party_caucus_records.values()):,.2f}")
print(f"Employee direct candidates: {len(emp_pols)} | Total: ${sum(p['employeeDirect'] for p in emp_pols):,.2f} ({emp_txn_count} txns, {len(emp_unique_donors)} donors)")
print(f"Super PAC targeted candidates: {len(sp_pols)} | Support: ${sum(p['superPacSupport'] for p in sp_pols):,.2f} | Oppose: ${sum(p['superPacOppose'] for p in sp_pols):,.2f}")

print("\nAnthroPAC politicians WITHOUT verified portrait:")
for p in sorted(anthro_pols, key=lambda x: -x["anthropacDirect"]):
    if not p["photoUrl"]:
        print(f"  ${p['anthropacDirect']:7,.2f} | {p['name']} | bioguide={p['bioguide']} | fec={p['fecIds']} | {p['party']}-{p['state']}{p['district']} ({p['office']})")

print("\nTop 15 AnthroPAC Direct Politicians:")
for p in sorted(anthro_pols, key=lambda x: (-x["anthropacDirect"], -x["employeeDirect"]))[:15]:
    print(f"  ${p['anthropacDirect']:7,.2f} (P:${p['anthropacPrincipal']:,.0f} L:${p['anthropacLeadership']:,.0f}) | Emp:${p['employeeDirect']:9,.2f} | photo={'YES' if p['photoUrl'] else 'NO '} | {p['name']} ({p['party']}-{p['state']}{p['district']})")

# Check missing party on any politician
missing_party = [p for p in unique_pols if p["party"] == "OTHER"]
if missing_party:
    print("\nPoliticians with party=OTHER:")
    for p in missing_party:
        print(f"  {p['name']} | {p['fecIds']} | {p['state']} | anthro=${p['anthropacDirect']} emp=${p['employeeDirect']} sp=${p['superPacTotal']}")

# Write JSON & CSVs
party_caucus_list = sorted(party_caucus_records.values(), key=lambda x: -x["total"])
for r in party_caucus_list:
    r["transactions"].sort(key=lambda x: x["date"], reverse=True)

# Party splits for AnthroPAC direct, employee direct, and combined direct
comb_pols = [p for p in unique_pols if p["directCombined"] > 0]
comb_dem = sum(p["directCombined"] for p in comb_pols if p["party"] == "DEM")
comb_rep = sum(p["directCombined"] for p in comb_pols if p["party"] == "REP")
comb_ind = sum(p["directCombined"] for p in comb_pols if p["party"] not in ("DEM", "REP"))

anthro_dem = sum(p["anthropacDirect"] for p in anthro_pols if p["party"] == "DEM")
anthro_rep = sum(p["anthropacDirect"] for p in anthro_pols if p["party"] == "REP")
anthro_ind = sum(p["anthropacDirect"] for p in anthro_pols if p["party"] not in ("DEM", "REP"))

emp_dem = sum(p["employeeDirect"] for p in emp_pols if p["party"] == "DEM")
emp_rep = sum(p["employeeDirect"] for p in emp_pols if p["party"] == "REP")
emp_ind = sum(p["employeeDirect"] for p in emp_pols if p["party"] not in ("DEM", "REP"))

dataset = {
    "meta": {
        "generatedAt": "2026-12-10",
        "cycle": "2025–2026",
        "fecBulkDate": "2026-12-10",
        "anthropacCoverage": "2026-04-03 to 2026-09-30 (FEC Bulk M10) / 2026-11-23 (FEC Summary)",
        "committees": [
            {
                "id": "C00946111",
                "name": "Anthropic PBC Political Action Committee (AnthroPAC)",
                "role": "Connected Corporate PAC (Direct Contributions)",
                "fecUrl": "https://www.fec.gov/data/committee/C00946111/",
                "registered": "2026-04-03",
                "totalReceipts": 440840.70,
                "totalDisbursements": 315920.27,
            },
            {
                "id": "C00930503",
                "name": "Public First",
                "role": "Super PAC in the Public First network",
                "fecUrl": "https://www.fec.gov/data/committee/C00930503/",
                "totalReceipts": 4910655.00,
                "totalDisbursements": 4694825.78,
            },
            {
                "id": "C00928374",
                "name": "Jobs and Democracy PAC",
                "role": "Super PAC (Public First Network — Democratic-aligned IEs)",
                "fecUrl": "https://www.fec.gov/data/committee/C00928374/",
                "totalReceipts": 21025723.37,
                "totalDisbursements": 20970375.72,
            },
            {
                "id": "C00928390",
                "name": "Defending Our Values PAC",
                "role": "Super PAC (Public First Network — Republican-aligned IEs)",
                "fecUrl": "https://www.fec.gov/data/committee/C00928390/",
                "totalReceipts": 8466067.63,
                "totalDisbursements": 8414202.58,
            },
        ],
        "summary": {
            "combinedPoliticiansCount": len(comb_pols),
            "combinedPoliticiansTotal": round(sum(p["directCombined"] for p in comb_pols), 2),
            "combinedDemTotal": round(comb_dem, 2),
            "combinedRepTotal": round(comb_rep, 2),
            "combinedIndTotal": round(comb_ind, 2),
            "anthropacPoliticiansCount": len(anthro_pols),
            "anthropacPoliticiansTotal": round(sum(p["anthropacDirect"] for p in anthro_pols), 2),
            "anthropacPrincipalTotal": round(sum(p["anthropacPrincipal"] for p in anthro_pols), 2),
            "anthropacLeadershipTotal": round(sum(p["anthropacLeadership"] for p in anthro_pols), 2),
            "anthropacPartyCaucusCount": len(party_caucus_list),
            "anthropacPartyCaucusTotal": round(sum(r["total"] for r in party_caucus_list), 2),
            "anthropacDemTotal": round(anthro_dem, 2),
            "anthropacRepTotal": round(anthro_rep, 2),
            "anthropacIndTotal": round(anthro_ind, 2),
            "employeePoliticiansCount": len(emp_pols),
            "employeePoliticiansTotal": round(sum(p["employeeDirect"] for p in emp_pols), 2),
            "employeeDonorsCount": len(emp_unique_donors),
            "employeeTxnsCount": emp_txn_count,
            "employeeDemTotal": round(emp_dem, 2),
            "employeeRepTotal": round(emp_rep, 2),
            "employeeIndTotal": round(emp_ind, 2),
            "superPacCandidatesCount": len(sp_pols),
            "superPacSupportTotal": round(sum(p["superPacSupport"] for p in sp_pols), 2),
            "superPacOpposeTotal": round(sum(p["superPacOppose"] for p in sp_pols), 2),
            "superPacCombinedTotal": round(sum(p["superPacTotal"] for p in sp_pols), 2),
            "topEmployeeDonorsCount": len(employee_donors_list),
            "topEmployeeDonorsTotal": round(sum(d["total"] for d in employee_donors_list), 2),
            "topEmployeeDonorsSuperPacsTotal": round(sum(d["toSuperPacs"] for d in employee_donors_list), 2),
            "topEmployeeDonorsPartyJfcTotal": round(sum(d["toPartyJfc"] for d in employee_donors_list), 2),
            "topEmployeeDonorsAnthroPacTotal": round(sum(d["toAnthroPac"] for d in employee_donors_list), 2),
        },
    },
    "politicians": unique_pols,
    "partyCaucusCommittees": party_caucus_list,
    "employeeDonors": employee_donors_list,
}

with open(f"{OUT_DIR}/disclosures.json", "w") as out:
    json.dump(dataset, out, separators=(",", ":"))
print(f"\nWrote {OUT_DIR}/disclosures.json ({os.path.getsize(f'{OUT_DIR}/disclosures.json'):,} bytes)")
print(f"Top Employee Donors: {len(employee_donors_list)} individuals | Grand total: ${sum(d['total'] for d in employee_donors_list):,.2f}")

# Compact share index for Cloudflare Worker edge OpenGraph / Twitter card metadata on /p/<slug> and /d/<slug>
share_index = {
    "p": {
        p["slug"]: {
            "name": p["name"],
            "party": p["party"],
            "office": p["office"],
            "state": p["state"],
            "district": p["district"],
            "incumbent": p["incumbent"],
            "photoUrl": p["photoUrl"],
            "anthropacDirect": p["anthropacDirect"],
            "employeeDirect": p["employeeDirect"],
            "superPacSupport": p["superPacSupport"],
            "superPacOppose": p["superPacOppose"],
        }
        for p in unique_pols
    },
    "d": {
        d["slug"]: {
            "name": d["name"],
            "occupation": d["occupation"],
            "location": d["location"],
            "total": d["total"],
            "toCandidates": d["toCandidates"],
            "toSuperPacs": d["toSuperPacs"],
            "candidatesCount": d["candidatesCount"],
        }
        for d in employee_donors_list
    },
}
with open(f"{OUT_DIR}/share-index.json", "w") as out:
    json.dump(share_index, out, separators=(",", ":"))
print(f"Wrote {OUT_DIR}/share-index.json ({os.path.getsize(f'{OUT_DIR}/share-index.json'):,} bytes)")

# Write CSV exports
with open(f"{OUT_DIR}/combined-direct.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Rank", "Name", "Party", "Chamber", "State", "District", "Combined_Direct_USD", "AnthroPAC_Direct_USD", "Employee_Individual_USD", "Employee_Donors", "Bioguide_ID", "FEC_Candidate_IDs", "Share_URL"])
    for idx, p in enumerate(sorted(comb_pols, key=lambda x: (-x["directCombined"], -x["anthropacDirect"])), 1):
        w.writerow([idx, p["name"], p["party"], p["office"], p["state"], p["district"], f"{p['directCombined']:.2f}", f"{p['anthropacDirect']:.2f}", f"{p['employeeDirect']:.2f}", p["employeeDonorCount"], p["bioguide"] or "", ";".join(p["fecIds"]), f"https://ownedbyanthropic.com/p/{p['slug']}"])

with open(f"{OUT_DIR}/anthropac-direct.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Name", "Party", "Chamber", "State", "District", "AnthroPAC_Total_USD", "Principal_Campaign_USD", "Leadership_PAC_JFC_USD", "Employee_Individual_USD", "Bioguide_ID", "FEC_Candidate_IDs", "Latest_Filing_Date"])
    for p in sorted(anthro_pols, key=lambda x: (-x["anthropacDirect"], -x["employeeDirect"])):
        w.writerow([p["name"], p["party"], p["office"], p["state"], p["district"], f"{p['anthropacDirect']:.2f}", f"{p['anthropacPrincipal']:.2f}", f"{p['anthropacLeadership']:.2f}", f"{p['employeeDirect']:.2f}", p["bioguide"] or "", ";".join(p["fecIds"]), p["latestDate"]])

with open(f"{OUT_DIR}/employee-giving.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Name", "Party", "Chamber", "State", "District", "Employee_Individual_USD", "Unique_Donors", "AnthroPAC_Direct_USD", "Bioguide_ID", "FEC_Candidate_IDs"])
    for p in sorted(emp_pols, key=lambda x: -x["employeeDirect"]):
        w.writerow([p["name"], p["party"], p["office"], p["state"], p["district"], f"{p['employeeDirect']:.2f}", p["employeeDonorCount"], f"{p['anthropacDirect']:.2f}", p["bioguide"] or "", ";".join(p["fecIds"])])

with open(f"{OUT_DIR}/superpac-ies.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Name", "Party", "Chamber", "State", "District", "SuperPAC_Support_USD", "SuperPAC_Oppose_USD", "SuperPAC_Total_USD", "FEC_Candidate_IDs", "Share_URL"])
    for p in sorted(sp_pols, key=lambda x: -x["superPacTotal"]):
        w.writerow([p["name"], p["party"], p["office"], p["state"], p["district"], f"{p['superPacSupport']:.2f}", f"{p['superPacOppose']:.2f}", f"{p['superPacTotal']:.2f}", ";".join(p["fecIds"]), f"https://ownedbyanthropic.com/p/{p['slug']}"])

with open(f"{OUT_DIR}/top-employee-donors.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Rank", "Name", "Occupation", "Employer", "Location", "Total_Federal_Giving_USD", "Direct_To_Candidates_USD", "Super_PACs_USD", "Party_And_JFCs_USD", "AnthroPAC_USD", "Candidates_Count", "Filings_Count", "Share_URL"])
    for idx, d in enumerate(employee_donors_list, 1):
        w.writerow([idx, d["name"], d["occupation"], d["employer"], d["location"], f"{d['total']:.2f}", f"{d['toCandidates']:.2f}", f"{d['toSuperPacs']:.2f}", f"{d['toPartyJfc']:.2f}", f"{d['toAnthroPac']:.2f}", d["candidatesCount"], d["txnCount"], f"https://ownedbyanthropic.com/d/{d['slug']}"])
print("Wrote CSV exports successfully.")
