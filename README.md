# Owned by Anthropic (`ownedbyanthropic.com`)

An independent, primary-source public disclosure registry tracking federal campaign finance filings linked to **Anthropic PBC**, its connected corporate PAC (**AnthroPAC**, FEC ID `C00946111`), individual Anthropic employees, and the Anthropic-backed **Public First** super PAC network during the **2025–2026** federal election cycle.

## Disclosure Channels Tracked

Every legally distinct channel is reconciled and presented separately to preserve strict factual accuracy:

1. **AnthroPAC Direct Contributions (`C00946111`)** — Net Schedule B contributions from *Anthropic PBC Political Action Committee* to federal candidate principal campaign committees and verified single-politician leadership PACs / joint fundraising committees.
2. **Party & Caucus Committees** — AnthroPAC contributions to national party committees (`DCCC`, `DSCC`, `NRCC`, `NRSC`) and congressional caucus PACs, reconciling 100% of AnthroPAC's disbursements.
3. **Individual Employee & Executive Giving** — FEC Schedule A itemized personal contributions to principal/authorized federal candidate committees from donors listing Anthropic as their employer (strictly excluding unrelated `"Philanthropic"` employers, memo duplicates, conduit pass-throughs, and transfers to AnthroPAC itself).
4. **Top Employee Donors (`/d/<slug>`)** — Deduplicated directory of every individual Anthropic employee and executive who made disclosed federal political contributions across candidate campaigns, super PACs, party/joint fundraising committees, and AnthroPAC.
5. **Public First Super PAC Network Independent Expenditures** — Uncoordinated FEC Schedule E spending (split into Support vs. Oppose) by *Jobs and Democracy PAC* (`C00928374`) and *Defending Our Values PAC* (`C00928390`), part of the *Public First Action* network.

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
