import { useState } from "react";
import { ArrowUpRight, Download, Search } from "lucide-react";
import type source from "../public/data/california.json";
import { formatCurrency as money, formatDate } from "./utils";
import { CopyLinkButton } from "./components/CopyLinkButton";

export type StateData = typeof source;
type Campaign = StateData["campaigns"][number];
const seat = (c: Campaign) => c.office + (c.district ? " · District " + c.district : "");
const plain = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const amount = (n: number) => (n ? money(n) : "—");
export const stateUrl = (c: Campaign) => "/california/" + c.slug;
export function StateIndex({ data }: { data: StateData }) {
  const [query, setQuery] = useState("");
  const [office, setOffice] = useState("");
  const [view, setView] = useState("all");
  const [sort, setSort] = useState("regular");
  const s = data.summary;
  const options = Array.from(new Set(data.campaigns.map((c) => c.office))).sort();
  const list = data.campaigns
    .filter(
      (c) =>
        (!office || c.office === office) &&
        (view === "all" || (view === "regular" ? c.regular : c.late) > 0) &&
        plain([c.name, c.committee, c.committeeId, seat(c), c.year].join(" ")).includes(plain(query)),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, "en")
        : sort === "total"
          ? b.total - a.total
          : b.regular - a.regular,
    );
  const subtotal = (k: "regular" | "late") => money(list.reduce((s, c) => s + c[k], 0));
  return (
    <main className="paper wide">
      <div className="eyebrow">State records &nbsp; / &nbsp; California &nbsp; / &nbsp; 2025–26</div>
      <h1>California campaign receipts</h1>
      <p className="dek">
        Follow contributions from Anthropic PBC to state candidate committees. These corporate payments
        are separate from federal PAC spending and personal gifts.
      </p>
      <div className="ca-sums">
        <div>
          <span>Regular reports</span>
          <strong>{money(s.regular)}</strong>
          {s.regularCount} campaigns after reversals
        </div>
        <div>
          <span>Additional late notices</span>
          <strong>{money(s.late)}</strong>
          {s.lateCount} receipts awaiting reconciliation
        </div>
        <div>
          <span>Provisional total</span>
          <strong>{money(s.total)}</strong>
          {s.count} campaigns across both sources
        </div>
      </div>
      <div className="ca-tools">
        <label className="ca-query">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search California campaigns"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, district or committee ID"
          />
        </label>
        <select value={office} aria-label="Office" onChange={(e) => setOffice(e.target.value)}>
          <option value="">All offices</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <select value={view} aria-label="Filing status" onChange={(e) => setView(e.target.value)}>
          <option value="all">All campaigns</option>
          <option value="regular">With regular receipts</option>
          <option value="late">With late notices</option>
        </select>
        <select value={sort} aria-label="Order campaigns" onChange={(e) => setSort(e.target.value)}>
          <option value="regular">Regular amount</option>
          <option value="total">Provisional total</option>
          <option value="name">Name A–Z</option>
        </select>
        <a href="/data/california-receipts.csv" download className="btn">
          <Download size={15} /> Full CSV
        </a>
      </div>
      <div className="ca-sub" role="status">
        <strong>
          {list.length} of {s.count} campaigns
        </strong>
        <span>
          {subtotal("regular")} regular · {subtotal("late")} additional late
        </span>
      </div>
      <table className="ca-list">
        <thead>
          <tr>
            <th>Candidate</th>
            <th>Office &amp; election</th>
            <th>Regular</th>
            <th>Late only</th>
            <th>Net with late</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.committeeId}>
              <td>
                <a href={stateUrl(c)}>
                  {c.name} <ArrowUpRight size={14} />
                </a>
                <small>
                  {c.committeeId}
                  {!c.regular ? " · Late notice only" : ""}
                </small>
              </td>
              <td>
                {seat(c)}
                <small>{c.year} election</small>
              </td>
              <td data-label="Regular">{amount(c.regular)}</td>
              <td data-label="Late only" className={c.late ? "late" : ""}>
                {amount(c.late)}
              </td>
              <td data-label="Net with late">
                <b>{money(c.total)}</b>
                {!!c.late && <small>Provisional</small>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && (
        <div className="empty-state">
          No campaigns match.{" "}
          <button
            className="btn"
            onClick={() => {
              setQuery("");
              setView("all");
              setOffice("");
            }}
          >
            Reset filters
          </button>
        </div>
      )}
      <div className="under-table">
        <p>
          Late notices count once. A dash means no amount counted in that column. The late column shows
          only additional receipts pending a regular report. The CSV includes all campaigns and
          transaction IDs.
        </p>
        <p>
          <a href="/research/california-corporate-receipts">Read the California analysis</a> ·{" "}
          <a href="/methodology#california">How we checked the filings</a> ·{" "}
          <a href={data.source}>California Power Search</a>
        </p>
      </div>
    </main>
  );
}

export function StateProfile({ campaign: c }: { campaign: Campaign }) {
  const count = c.receipts.filter((r) => r.type === "regular").length;
  const days = [...new Set(c.receipts.map((r) => r.date))].map(formatDate);
  return (
    <main className="paper story">
      <a className="back" href="/california">
        ← California campaign receipts
      </a>
      <h1>{c.name}</h1>
      <div className="eyebrow">
        {seat(c)} · {c.year} election · ID {c.committeeId}
      </div>
      <p className="dek">
        {c.regular ? (
          <>
            {c.committee} reported {money(c.regular)} from Anthropic PBC in regular filings.
            {c.late > 0 &&
              " An additional late notice brings the provisional total to " + money(c.total) + "."}
          </>
        ) : (
          <>
            A late notice lists {money(c.late)} from Anthropic PBC to {c.committee}. This amount is
            provisional.
          </>
        )}
      </p>
      <div className="ca-sums">
        <div>
          <span>Regular reports</span>
          <strong>{amount(c.regular)}</strong>
        </div>
        <div>
          <span>Additional late</span>
          <strong>{amount(c.late)}</strong>
        </div>
        <div>
          <span>{c.late ? "Provisional net" : "Net received"}</span>
          <strong>{money(c.total)}</strong>
        </div>
      </div>
      <p>
        {count
          ? (count === 1
              ? "The regular report lists one contribution"
              : "Regular reports list " + count + " entries") +
            " totaling " +
            money(c.regular) +
            ". "
          : "The only record here is a late notice. "}
        {c.late
          ? "The " +
            money(c.late) +
            " notice dated October 30, 2026 remains separate until the next regular report can be checked."
          : "The committee reported " +
            (days.length === 1 ? "a receipt on " : "receipts on ") +
            days.join(" and ") +
            "."}
      </p>
      {c.committeeId === "1478172" && (
        <p>
          The July 23 notice for $5,900 matches two regular entries of $2,000 and $3,900. The calculation
          uses the two regular entries and leaves the <a href={c.lateSource}>matching notice</a> out of
          the sum.
        </p>
      )}
      <h2>Contribution timeline</h2>
      <ol className="ca-events">
        {c.receipts.map((r) => (
          <li key={r.id}>
            <div>
              <time dateTime={r.date}>{formatDate(r.date)}</time>
              <strong>{money(r.amount)}</strong>
            </div>
            <div>
              <span>{r.type === "regular" ? "Regular report" : "Late notice · provisional"}</span>
              <a href={r.source} target="_blank" rel="noopener noreferrer">
                CAL-ACCESS {r.id} ↗
              </a>
            </div>
            {r.type === "late" && r.mirrorIds.length > 0 && (
              <small>Also filed as {r.mirrorIds.join(", ")}. Counted once.</small>
            )}
          </li>
        ))}
      </ol>
      <p className="filing-note">
        Select a transaction to open the state’s committee ledger. Find the transaction ID or search for
        “Anthropic” to check the donor, date and amount. These payments went to the campaign committee.
      </p>
      <CopyLinkButton path={stateUrl(c)} variant="banner" />
      <p>
        <a href="/research/california-corporate-receipts">Read the statewide analysis</a> ·{" "}
        <a href="/corrections">Flag an error</a>
      </p>
    </main>
  );
}
