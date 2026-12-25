# Owned by Anthropic (`ownedbyanthropic.com`)

An independent, primary-source public disclosure registry tracking California campaign contributions by **Anthropic PBC** and federal campaign finance filings linked to **Anthropic PBC**, its connected corporate PAC (**AnthroPAC**, FEC ID `C00946111`), individual Anthropic employees, and the **Public First** super PAC network during the **2025–2026** federal election cycle.

## Disclosure Channels Tracked

Every legally distinct channel is reconciled and presented separately to preserve strict factual accuracy:

1. **AnthroPAC Direct Contributions (`C00946111`)** — Net Schedule B contributions from *Anthropic PBC Political Action Committee* to federal candidate principal campaign committees and verified single-politician leadership PACs / joint fundraising committees.
2. **Party & Caucus Committees** — AnthroPAC contributions to national party committees (`DCCC`, `DSCC`, `NRCC`, `NRSC`) and other party, caucus and joint committees. The contribution totals exclude operating expenses.
3. **Individual Employee & Executive Giving** — FEC Schedule A itemized personal contributions to principal/authorized federal candidate committees from donors listing Anthropic as their employer (strictly excluding unrelated `"Philanthropic"` employers, memo duplicates, conduit pass-throughs, and transfers to AnthroPAC itself).
4. **Top Employee Donors (`/d/<slug>`)** — Deduplicated directory of every individual Anthropic employee and executive who made disclosed federal political contributions across candidate campaigns, super PACs, party/joint fundraising committees, and AnthroPAC.
5. **Public First Super PAC Network Independent Expenditures** — Uncoordinated FEC Schedule E spending (split into Support vs. Oppose) by *Jobs and Democracy PAC* (`C00928374`) and *Defending Our Values PAC* (`C00928390`), part of the *Public First Action* network. These records identify the spending committee, not the source of the dollars for any particular expenditure. Anthropic says its gifts to Public First Action were restricted to education and policy work.
6. **California campaigns** — Receipts naming Anthropic PBC as the contributor. Regular filings, additional late notices, reversals and matching notices are reconciled separately. California amounts never enter federal totals.

## Research and record pages

The build writes complete HTML, individual metadata, a sitemap and an RSS feed. Candidate profiles live at `/p/<slug>` and `/california/<slug>`. Donor profiles at `/d/<slug>` retain the Worker’s dynamic share previews. Only the production committee report is configured to request ads, subject to its existing US and privacy checks.

The research section uses `src/research.json` for article copy, tables and sources, and `src/Journal.tsx` for related records and the dated update log. When changing figures, check the related articles, source links and update dates against the filings. Match the provisional October 30 California notices to later regular entries before counting new receipts. The update log and feed reflect editorial changes. They do not automatically fetch new filings.

## Primary Sources

- **California Secretary of State** — [Power Search](https://powersearch.sos.ca.gov/advanced.php) and CAL-ACCESS committee ledgers linked from each transaction. The reviewed input is in `scripts/california-source.json`.
- **Federal Election Commission (FEC) 2025–2026 Bulk Data**: `cm26.zip`, `cn26.zip`, `ccl26.zip`, `pas226.zip`, `oth26.zip`, `indiv26.zip`, `webk26.zip`, `independent_expenditure_2026.csv`
- **Congressional Portraits & Bioguide Metadata**: [`@unitedstates/congress-legislators`](https://github.com/unitedstates/congress-legislators), [`@unitedstates/images`](https://github.com/unitedstates/images), and official 119th Congress / public-domain portraits

## Local development and review

```bash
npm ci
npm run dev        # Local Vite dev server
npm run build      # Type-check, bundle, render pages, CSV, sitemap, feed and redirects
npm run review     # Also create review/Owned-by-Anthropic-Review.html
npm test           # Rebuild and check records, links, metadata, ad isolation and offline data
npm run cf:dev     # Local Cloudflare Workers preview
```

Use Node 22.12+ and Python 3.10+ for the local checks. The review file runs without a server. It substitutes initials for externally hosted portraits and disables ads. External source links require an internet connection. The review commands do not deploy the site.

Rebuild the California snapshot with `python3 scripts/build_california.py`. The script validates transaction IDs and reviewed totals and produces `public/data/california.json`. The build generates the transaction CSV and its matching candidate pages from that same file.

Rebuild the federal dataset from official FEC bulk downloads with the following command.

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
