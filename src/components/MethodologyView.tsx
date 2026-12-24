import { Download, ExternalLink, Scale, ShieldCheck } from "lucide-react";
import type { DisclosureDataset } from "../types";
import { formatCurrency } from "../utils";

interface MethodologyViewProps {
  dataset: DisclosureDataset;
}

export function MethodologyView({ dataset }: MethodologyViewProps) {
  const { meta } = dataset;

  return (
    <div>
      <div className="context-banner">
        <ShieldCheck
          size={20}
          style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }}
        />
        <div>
          <strong>Primary-Source Transparency Standard:</strong> Every dollar,
          date, and recipient on <strong>ownedbyanthropic.com</strong> is
          compiled directly from official{" "}
          <a
            href="https://www.fec.gov/data/browse-data/?tab=bulk-data"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--accent)", fontWeight: 600 }}
          >
            Federal Election Commission (FEC)
          </a>{" "}
          2025–2026 bulk disclosure files (baseline {meta.fecBulkDate}) and OpenFEC API records with linked original filings. Coverage varies by filing and committee. We do
          not editorialize, score, or conflate legally distinct spending
          channels.
        </div>
      </div>

      <div className="method-grid">
        <section className="method-card">
          <h3>1. Why Direct Corporate Donations Are Illegal</h3>
          <p>
            Under federal campaign finance law (<strong>52 U.S.C. § 30118</strong>),
            corporations such as Anthropic PBC are legally prohibited from
            making direct contributions from corporate treasury funds to federal
            candidates or national party committees.
          </p>
          <p>
            Instead, political spending connected to a corporation flows through
            three legally separate channels disclosed to the FEC, each kept
            strictly separated on this registry:
          </p>
          <ul>
            <li>
              <strong>Connected Corporate PAC (AnthroPAC):</strong> Direct
              contributions funded by voluntary employee donations.
            </li>
            <li>
              <strong>Individual Employee Giving:</strong> Personal donations
              made directly by individuals who list Anthropic as their employer.
            </li>
            <li>
              <strong>Independent Expenditures (Super PACs):</strong>{" "}
              Uncoordinated outside spending supporting or opposing candidates.
            </li>
          </ul>
        </section>

        <section className="method-card">
          <h3>2. AnthroPAC Direct Contributions (C00946111)</h3>
          <p>
            <strong>Anthropic PBC Political Action Committee</strong>{" "}
            (commonly known as <em>AnthroPAC</em>, FEC ID{" "}
            <span className="mono">C00946111</span>) registered with the FEC on
            April 3, 2026. It is funded by voluntary personal contributions from
            Anthropic employees and executives (capped at $5,000 per individual
            per year) and makes direct contributions to federal candidates,
            leadership PACs, and national party/caucus committees.
          </p>
          <p>
            Our <strong>AnthroPAC Direct</strong> tab totals all net Schedule B
            disbursements (including refund/void adjustments) to each
            politician&apos;s principal campaign committee plus any verified
            single-politician Leadership PAC or Joint Fundraising Committee,
            explicitly broken down in every dossier. Contributions to national
            party committees (DCCC, DSCC, NRCC, NRSC) and multi-member caucuses
            are reconciled separately in the{" "}
            <strong>Party &amp; Caucus Committees</strong> tab.
          </p>
        </section>

        <section className="method-card">
          <h3>3. Individual Employee &amp; Executive Giving</h3>
          <p>
            Per FEC identification rules, donors giving more than $200 in an
            election cycle must disclose their employer on Schedule A. The{" "}
            <strong>Employee Giving</strong> tab aggregates itemized personal
            contributions to principal and authorized federal candidate
            committees where the employer matches{" "}
            <span className="mono">\bANTHROPIC\b</span> (explicitly excluding
            unrelated employers containing <em>&ldquo;Philanthropic&rdquo;</em>).
          </p>
          <p>
            <strong>Anti-Double-Counting Safeguards:</strong> We exclude memo
            entries (<span className="mono">MEMO_CD = X</span>), ActBlue/WinRed
            pass-through conduit receipts (<span className="mono">C00401224</span>,{" "}
            <span className="mono">C00694323</span>), joint fundraising
            committees that split receipts across multiple committees, and
            individual donations into AnthroPAC itself (which are already
            tracked when AnthroPAC disburses funds). Individual employee giving
            represents personal speech, not corporate funds. The separate{" "}
            <strong>Top Employee Donors</strong> tab aggregates each individual
            employee&apos;s full federal giving across candidates, super PACs,
            party/joint fundraising committees, and AnthroPAC (deduplicated by
            FEC <span className="mono">SUB_ID</span> and normalized for minor
            filing name variations).
          </p>
        </section>

        <section className="method-card">
          <h3>OpenAI: employer-reported receipts and independent PAC context</h3>
          <p>OpenFEC <a href="https://api.open.fec.gov/developers/" target="_blank" rel="noreferrer">Schedule A API</a> employer query OPENAI, two-year period 2026, individuals only, retrieved {meta.openai?.retrievedAt}. All {meta.openai?.apiRows} returned rows were screened. Only 2025–2026 actual receipt dates and exact OpenAI entity-name variants were accepted. Excluded unrelated employers, memo entries, ActBlue/WinRed, other receipt lines, and duplicate records. An additional space-separated employer query was rate-limited; coverage is limited to the returned snapshot, not a complete census of people or contributions. Receipt dates run through {meta.openai?.maxReceiptDate}. Other receipts (line 17) are shown separately and are not contributions.</p>
          <p>Principal and authorized candidate committees are linked by the FEC candidate/committee master and linkage files, not inferred by political alignment. Donor grouping uses filed names; different spellings may remain separate. Any apparent overlap with the prior Anthropic dataset is checked before addition. Combined direct sums AnthroPAC, Anthropic personal candidate receipts and OpenAI personal candidate receipts, never super PAC spending or upstream donations.</p>
          <p>Leading the Future and the separate PAC independent-expenditure snapshot are contextual: the FEC filings identify their committees and spending, not the source dollars or OpenAI control. Summary totals are not added to campaign receipts. The Dec. 23 FEC 24/48-hour notice export is used once (not summed with regular reports); superseded reports are excluded. Think Big and American Mission notice totals match their current summary totals through November 23, while Guardrails Alliance has a partial itemization. Broad political funds are excluded. The main candidate search includes direct recipients only; independent expenditures remain separate context. Candidate identity is based on FEC IDs and, for two filing ID exceptions, the exact candidate name/district in source filings and matching FEC candidate records. The California state tab uses Secretary of State Power Search exports, conservatively collapsing repeated identical receipt signatures; state figures are kept separate from federal totals.</p>
        </section>
        <section className="method-card">
          <h3>4. Public First Super PAC Network (Schedule E)</h3>
          <p>
            This dataset shows {formatCurrency(meta.summary.superPacCombinedTotal, true)} in net independent expenditures from{" "}
            <strong>Jobs and Democracy PAC</strong> (<span className="mono">C00928374</span>) and{" "}
            <strong>Defending Our Values PAC</strong> (<span className="mono">C00928390</span>).
            Anthropic says its $40 million in gifts to Public First Action were{" "}
            <a href="https://www.anthropic.com/news/donation-public-first-action" target="_blank" rel="noopener noreferrer">
              restricted to public education and policy work
            </a>.
            The disclosed PAC expenditures do not establish that Anthropic funded any listed expenditure.
          </p>
          <p>
            <strong>Critical Legal Distinction:</strong> Independent
            expenditures are legally prohibited from coordinating with
            candidates and are <strong>not</strong> direct donations accepted by
            a politician. We separate Support (<span className="mono">24E</span>)
            from Opposition (<span className="mono">24A</span>) spending and
            reconcile Form 3X Schedule E with amended Form 24 24/48-hour notices
            and document verified vendor refunds where the underlying filings establish them.
          </p>
        </section>
      </div>

      <section className="method-card" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 14,
          }}
        >
          <Scale size={18} style={{ color: "var(--accent)" }} />
          <h3 style={{ margin: 0 }}>Official FEC Committee Directory</h3>
        </div>
        <div className="table-wrap" style={{ boxShadow: "none" }}>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>FEC ID</th>
                <th>Committee Name</th>
                <th>Role in Disclosure Registry</th>
                <th className="num">Reported Receipts</th>
                <th className="num">Reported Disbursements</th>
                <th>Primary Source</th>
              </tr>
            </thead>
            <tbody>
              {meta.committees.map((c) => (
                <tr key={c.id} style={{ cursor: "default" }}>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {c.id}
                  </td>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td style={{ color: "var(--ink-secondary)" }}>{c.role}</td>
                  <td className="num mono">{formatCurrency(c.totalReceipts)}</td>
                  <td className="num mono">
                    {formatCurrency(c.totalDisbursements)}
                  </td>
                  <td>
                    <a
                      href={c.fecUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fec-link"
                    >
                      FEC.gov
                      <ExternalLink size={11} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="method-grid">
        <section className="method-card">
          <h3>Download Open Disclosure Datasets</h3>
          <p>
            Journalists, researchers, and citizens can download the exact
            reconciled datasets powering this registry for independent
            verification and analysis:
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <a className="btn btn-primary" href="/data/combined-direct.csv" download>
              <Download size={14} />
              Combined Direct (CSV)
            </a>
            <a className="btn" href="/data/anthropac-direct.csv" download>
              <Download size={14} />
              AnthroPAC Direct (CSV)
            </a>
            <a className="btn" href="/data/employee-giving.csv" download>
              <Download size={14} />
              Employee Giving by Candidate (CSV)
            </a>
            <a className="btn" href="/data/top-employee-donors.csv" download>
              <Download size={14} />
              Top Employee Donors (CSV)
            </a>
            <a className="btn" href="/data/superpac-ies.csv" download>
              <Download size={14} />
              Super PAC IEs (CSV)
            </a>
            <a className="btn" href="/data/disclosures.json" download>
              <Download size={14} />
              Full Registry (JSON)
            </a>
          </div>
        </section>

        <section className="method-card">
          <h3>Public Portrait &amp; Biographical Attribution</h3>
          <p>
            Sitting and former Member of Congress portraits and Bioguide
            identifiers are sourced from the public-domain U.S. Congressional
            Pictorial Directory and GPO archives via the open-source{" "}
            <a
              href="https://github.com/unitedstates/congress-legislators"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent)", fontWeight: 600 }}
            >
              @unitedstates/congress-legislators
            </a>{" "}
            and{" "}
            <a
              href="https://github.com/unitedstates/images"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent)", fontWeight: 600 }}
            >
              @unitedstates/images
            </a>{" "}
            projects. Official 119th Congress portraits and public candidate
            headshots not yet indexed in those archives are sourced from public
            official/Wikimedia Commons releases.
          </p>
        </section>
      </div>
    </div>
  );
}
