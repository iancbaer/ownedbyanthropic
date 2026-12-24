# Owned by Anthropic (`ownedbyanthropic.com`)

An independent, primary-source public disclosure registry tracking federal campaign finance filings linked to **Anthropic PBC**, its connected corporate PAC (**AnthroPAC**, FEC ID `C00946111`), individual Anthropic employees, and the **Public First** super PAC network during the **2025–2026** federal election cycle.

## Disclosure Channels Tracked

Every legally distinct channel is reconciled and presented separately to preserve strict factual accuracy:

1. **AnthroPAC Direct Contributions (`C00946111`)** — Net Schedule B contributions from *Anthropic PBC Political Action Committee* to federal candidate principal campaign committees and verified single-politician leadership PACs / joint fundraising committees.
2. **Party & Caucus Committees** — AnthroPAC contributions to national party committees (`DCCC`, `DSCC`, `NRCC`, `NRSC`) and congressional caucus PACs, reconciling 100% of AnthroPAC's disbursements.
3. **Individual Employee & Executive Giving** — FEC Schedule A itemized personal contributions to principal/authorized federal candidate committees from donors listing Anthropic as their employer (strictly excluding unrelated `"Philanthropic"` employers, memo duplicates, conduit pass-throughs, and transfers to AnthroPAC itself).
4. **Top Employee Donors (`/d/<slug>`)** — Deduplicated directory of every individual Anthropic employee and executive who made disclosed federal political contributions across candidate campaigns, super PACs, party/joint fundraising committees, and AnthroPAC.
5. **Public First Super PAC Network Independent Expenditures** — Uncoordinated FEC Schedule E spending (split into Support vs. Oppose) by *Jobs and Democracy PAC* (`C00928374`) and *Defending Our Values PAC* (`C00928390`), part of the *Public First Action* network. These records identify the spending committee, not the source of the dollars for any particular expenditure. Anthropic says its gifts to Public First Action were restricted to education and policy work.

## Shareable Permalinks

Every politician (`/p/<slug>`, e.g. `https://ownedbyanthropic.com/p/mike-rogers`) and employee donor (`/d/<slug>`, e.g. `https://ownedbyanthropic.com/d/peter-lofgren`) has a dedicated shareable URL with dynamic edge-injected OpenGraph & Twitter Card previews (official portrait + FEC summary totals) served via Cloudflare Workers `HTMLRewriter`.

## Primary Sources

- **Federal Election Commission (FEC) 2025–2026 Bulk Data**: `cm26.zip`, `cn26.zip`, `ccl26.zip`, `pas226.zip`, `oth26.zip`, `indiv26.zip`, `webk26.zip`, `independent_expenditure_2026.csv`
- **Congressional Portraits & Bioguide Metadata**: [`@unitedstates/congress-legislators`](https://github.com/unitedstates/congress-legislators), [`@unitedstates/images`](https://github.com/unitedstates/images), and official 119th Congress / public-domain portraits

## Development & Deployment

```bash
npm install
npm run dev        # Local Vite dev server
npm run build      # Type-check + production bundle
npm run cf:dev     # Local Cloudflare Workers preview
npm run cf:deploy  # Deploy Worker + static assets to Cloudflare
```

Rebuilding the dataset from official FEC bulk downloads:

```bash
python3 scripts/build_dataset.py
```

## Disclaimer

`ownedbyanthropic.com` is an independent public-interest disclosure database. It is not affiliated with Anthropic PBC, the Federal Election Commission, or any candidate or political committee.

## December 21 filing reconciliation

The targeted reconciliation reviewed current recipient filings for selected
candidate contributions and matched those rows against the previous snapshot.
Only non-memo receipts with Anthropic reported in the employer field were
added. Duplicate rapid notices and joint-fundraising memo allocations were
not added. This is not a full refresh of every committee or the base bulk date.

For Brian Poindexter, the dataset preserves the originally reported Schedule E
entry and an explicitly labeled vendor-refund offset. See
[amended filing 2056808](https://docquery.fec.gov/dcdev/posted/2056808.fec)
and [Form 99, item 3](https://docquery.fec.gov/dcdev/posted/2004402.fec).
This was independent spending by Jobs and Democracy PAC, not money the
campaign received.

The selected employee receipt manifest carries the filing number, physical
line, and filed transaction ID. After any later bulk build, review the
manifest against the latest amendments and use
`python3 scripts/add_verified_employee_receipts.py public/data` to replay
still-applicable rows. The replay checks both the politician and donor
records before adding a receipt.

## OpenAI coverage — December 23, 2026

The All Direct view adds verified employer-reported OpenAI personal receipts to
the existing Anthropic candidate/leadership-PAC totals; the existing
`directCombined` field and Anthropic summaries retain their historic
Anthropic-only meaning and `openaiDirect` is a separate field. Export and share
previews display the combined amount with separate channels. The OpenAI tab
has candidate receipts, individual donor disclosures, and a separate
independent-expenditure snapshot of two PACs that received documented Leading
the Future contributions. OpenAI's [June 1 statement](https://openai.com/index/our-views-on-ai-policy-and-political-advocacy/)
disclaims company contributions, a connected PAC and LTF control. We do not
attribute those committees' expenditures to OpenAI or any particular donor.

Source: [OpenFEC Schedule A](https://api.open.fec.gov/developers/):
`contributor_employer=OPENAI&two_year_transaction_period=2026&is_individual=true`.
Paginated all 882 returned rows December 23 (keyset pagination by receipt
date/index); retrieved FEC cm26/cn26/ccl26 linkage tables and congressional
legislator metadata. Strictly accept OpenAI entity variants and 2025–2026
receipt dates, non-memo line 11AI, excluding conduits. Do not infer current
employment. The alternate space-separated query was rate-limited; this is a
limited snapshot. Other line-17 receipts are not added to contributions.
No private addresses are retained in the manifest. 417 accepted itemized
records, 105 filed-name donor groups, $586,211.91 in candidate-linked receipts,
$13,857,115.44 in all selected itemized receipts. Employer field is self-reported.
The separate PAC bulk file (`pas226.zip`, December 20) is partial, not a
reconciled total; it does not add rapid notices, and may include distinct
reported rows for which economic reconciliation is outstanding.

After rebuilding/reconciling the Anthropic baseline, replay the checked-in
snapshot: `python3 scripts/add_openai_receipts.py public/data`. Refresh the
manifest only after obtaining a complete paginated OpenFEC response and FEC
master tables; `prepare_openai_snapshot.py <raw_dir> <retrieval_date>` expects
OPENAI.json (array of API results), cn.txt, cm.txt, ccl.txt, and
legislators-current.json/legislators-historical.json from the congressional
registry. Raw responses containing addresses must remain outside git.
`build_openai_network_ie.py <raw_dir> <bulk_date>` extracts the separate
non-memo Schedule E snapshot from itpas2.txt and cn.txt. Verify source/date,
candidate identity, deduplication, totals and individual filing links before
publishing.

## December 23 expansion: candidate-level outside spending and California

All Politicians includes only federal candidates with selected direct receipts
to candidate-linked committees, preserving exact recipient types (principal,
leadership or joint fundraising committee). Direct campaign-linked receipt totals
are unchanged. AI-focused PAC independent spending is distinct context, never
a receipt to a candidate or proof of a specific donor's funding. No candidates
are added to the direct registry solely because of outside support or opposition.
Broad political funds such as MAGA Inc. are excluded from the candidate-facing
outside spending snapshot. The December 23 FEC notice export excludes superseded
filings and is never added to regular-report rows. Think Big and American Mission
align to Nov. 23 FEC committee summaries; Guardrails Alliance's $3,627,390 is
partial against $3,635,305.44. Candidate ID exceptions retain the reported ID.
The December 23 federal PAC-to-candidate bulk file contains no non-IE candidate
rows for the reviewed linked independent committees (Leading the Future,
Think Big, American Mission, Guardrails Alliance, Public First, Jobs and
Democracy and Defending Our Values); this is snapshot coverage, not proof of
absence in every future filing.

For California, Power Search exports (as of Dec. 10, 2026) for ANTHROPIC and
OPENAI, cycle 2025–2026, are conservatively grouped by identical donor,
recipient committee, date and amount because no filing transaction ID is
exported. Keep state company cash and employer-reported personal receipts
separate from federal figures and ballot/party committee receipts. Source:
California Secretary of State Power Search and recipient committee records.
Identical signatures can represent separate gifts; selected totals are not
an audited comprehensive total.

Rebuild sequence after the original Anthropic reconciliation:
1. `python3 scripts/add_openai_receipts.py public/data` (existing receipt snapshot).
2. `python3 scripts/build_linked_pac_notices.py <raw_dir> <source_date>` (if refreshing the notice snapshot; uses ie.csv, cn.txt and congressional data).
3. `python3 scripts/add_linked_pac_disclosures.py` (replay the notice snapshot).
4. `python3 scripts/build_california_receipts.py <raw_dir>` (if refreshing the state export; raw ca-Anthropic.csv and ca-OpenAI.csv files remain outside git).

The former regular-report-only `build_openai_network_ie.py` is superseded for
the public OpenAI-related PAC view; never add its rows to the replacement
notice data.

Review hold: these expanded records have not been deployed. The California
non-candidate research is retained outside public assets in
`scripts/california_noncandidate_research.json`. Specifically, the California
[FPPC record](https://www.fppc.ca.gov/search-filings/top-10-contributors-list/november-2026-general-election/november-2026-pending-circulating-ballot/)
identifies Parents and Kids Safe AI Coalition (CA committee 1486064) as
a ballot-measure committee with $10 million from OpenAI OpCo, LLC. The reviewed
FEC committee master and public federal search did not establish federal
candidate-related funding or independent spending by that coalition.
It is excluded from candidate totals and the candidate-facing UI.
