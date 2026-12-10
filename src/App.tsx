import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Building2,
  Download,
  ExternalLink,
  Info,
  Landmark,
  LayoutGrid,
  Megaphone,
  Search,
  Table2,
  Users,
} from "lucide-react";
import type { DisclosureDataset, PartyCode, Politician, TabKey, ViewMode } from "./types";
import {
  US_STATES,
  formatCurrency,
  formatDate,
  formatPartyLabel,
  formatPartyShort,
  formatRoleLabel,
} from "./utils";
import { Portrait } from "./components/Portrait";
import { PoliticianDossier } from "./components/PoliticianDossier";
import { MethodologyView } from "./components/MethodologyView";

type SortKey = "amount_desc" | "amount_asc" | "name_asc" | "state_asc" | "recent_desc";

export default function App() {
  const [dataset, setDataset] = useState<DisclosureDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("anthropac");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [partyFilter, setPartyFilter] = useState<"ALL" | PartyCode>("ALL");
  const [chamberFilter, setChamberFilter] = useState<"ALL" | "S" | "H">("ALL");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("amount_desc");
  const [selectedPol, setSelectedPol] = useState<Politician | null>(null);

  useEffect(() => {
    fetch("/data/disclosures.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DisclosureDataset>;
      })
      .then((data) => {
        setDataset(data);
        // Support deep linking via #politician=<id>
        const hash = window.location.hash;
        if (hash.startsWith("#politician=")) {
          const targetId = decodeURIComponent(hash.slice("#politician=".length));
          const found = data.politicians.find((p) => p.id === targetId);
          if (found) setSelectedPol(found);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  const openDossier = (pol: Politician) => {
    setSelectedPol(pol);
    window.history.replaceState(null, "", `#politician=${encodeURIComponent(pol.id)}`);
  };

  const closeDossier = () => {
    setSelectedPol(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  const getTabAmount = (p: Politician, currentTab: TabKey): number => {
    if (currentTab === "anthropac") return p.anthropacDirect;
    if (currentTab === "employees") return p.employeeDirect;
    if (currentTab === "superpac") return p.superPacTotal;
    return p.anthropacDirect;
  };

  const tabPoliticians = useMemo(() => {
    if (!dataset) return [];
    return dataset.politicians.filter((p) => {
      if (tab === "anthropac") return p.anthropacDirect > 0;
      if (tab === "employees") return p.employeeDirect > 0;
      if (tab === "superpac") return p.superPacTotal > 0;
      return false;
    });
  }, [dataset, tab]);

  const availableStates = useMemo(() => {
    const s = new Set<string>();
    for (const p of tabPoliticians) {
      if (p.state) s.add(p.state);
    }
    return Array.from(s).sort();
  }, [tabPoliticians]);

  const filteredPoliticians = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tabPoliticians.filter((p) => {
      if (partyFilter !== "ALL" && p.party !== partyFilter) return false;
      if (chamberFilter !== "ALL" && p.office !== chamberFilter) return false;
      if (stateFilter !== "ALL" && p.state !== stateFilter) return false;
      if (!q) return true;
      const upperQ = q.toUpperCase();
      if (q.length === 2 && US_STATES[upperQ]) {
        return p.state === upperQ;
      }
      const stateFull = (US_STATES[p.state] || "").toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.state.toLowerCase() === q ||
        stateFull.includes(q) ||
        p.fecIds.some((id) => id.toLowerCase().includes(q)) ||
        (p.bioguide && p.bioguide.toLowerCase().includes(q)) ||
        p.transactions.some((t) =>
          (t.recipientCommitteeName || "").toLowerCase().includes(q),
        )
      );
    });

    const sorted = [...list].sort((a, b) => {
      const amtA = getTabAmount(a, tab);
      const amtB = getTabAmount(b, tab);
      if (sortKey === "amount_desc") {
        if (amtB !== amtA) return amtB - amtA;
        return b.directCombined - a.directCombined;
      }
      if (sortKey === "amount_asc") {
        if (amtA !== amtB) return amtA - amtB;
        return a.name.localeCompare(b.name);
      }
      if (sortKey === "name_asc") return a.name.localeCompare(b.name);
      if (sortKey === "state_asc") {
        return a.state.localeCompare(b.state) || amtB - amtA;
      }
      if (sortKey === "recent_desc") {
        return b.latestDate.localeCompare(a.latestDate) || amtB - amtA;
      }
      return 0;
    });
    return sorted;
  }, [tabPoliticians, query, partyFilter, chamberFilter, stateFilter, sortKey, tab]);

  // Rank map based on descending amount within the active tab (for true #1..N position even when searching/filtering)
  const tabRankMap = useMemo(() => {
    const ranked = [...tabPoliticians].sort((a, b) => {
      const diff = getTabAmount(b, tab) - getTabAmount(a, tab);
      if (diff !== 0) return diff;
      return b.directCombined - a.directCombined;
    });
    const map = new Map<string, number>();
    ranked.forEach((p, idx) => map.set(p.id, idx + 1));
    return map;
  }, [tabPoliticians, tab]);

  const maxTabAmount = useMemo(() => {
    if (tabPoliticians.length === 0) return 1;
    return Math.max(...tabPoliticians.map((p) => getTabAmount(p, tab)), 1);
  }, [tabPoliticians, tab]);

  const filteredTotal = useMemo(
    () => filteredPoliticians.reduce((sum, p) => sum + getTabAmount(p, tab), 0),
    [filteredPoliticians, tab],
  );

  const handleTabChange = (nextTab: TabKey) => {
    setTab(nextTab);
    setStateFilter("ALL");
    setPartyFilter("ALL");
    setChamberFilter("ALL");
    setQuery("");
    setSortKey("amount_desc");
  };

  if (error) {
    return (
      <div className="main-container">
        <div className="empty-state">
          <h2>Unable to load FEC disclosure dataset</h2>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="main-container">
        <div className="empty-state">
          <p className="mono">Loading verified FEC 2025–2026 disclosure registry…</p>
        </div>
      </div>
    );
  }

  const { meta, partyCaucusCommittees } = dataset;
  const s = meta.summary;

  // Dynamic partisan / support-oppose split bar values
  const isSuperPacTab = tab === "superpac";
  const splitMode = tab === "employees" ? "employees" : "anthropac";
  const demVal = splitMode === "employees" ? s.employeeDemTotal : s.anthropacDemTotal;
  const repVal = splitMode === "employees" ? s.employeeRepTotal : s.anthropacRepTotal;
  const indVal = splitMode === "employees" ? s.employeeIndTotal : s.anthropacIndTotal;
  const splitSum = Math.max(demVal + repVal + indVal, 1);
  const demPct = (demVal / splitSum) * 100;
  const repPct = (repVal / splitSum) * 100;
  const indPct = (indVal / splitSum) * 100;
  const spSum = Math.max(s.superPacSupportTotal + s.superPacOpposeTotal, 1);
  const spSupPct = (s.superPacSupportTotal / spSum) * 100;
  const spOppPct = (s.superPacOpposeTotal / spSum) * 100;

  const activeCsvUrl =
    tab === "employees"
      ? "/data/employee-giving.csv"
      : tab === "superpac"
        ? "/data/superpac-ies.csv"
        : "/data/anthropac-direct.csv";

  const dossierChannel =
    tab === "anthropac"
      ? "anthropac"
      : tab === "employees"
        ? "employee"
        : tab === "superpac"
          ? "superpac"
          : "all";

  return (
    <>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="topbar-badge">
            <span className="live-dot" aria-hidden="true" />
            <span>Public Campaign Finance Disclosure Registry · FEC {meta.cycle}</span>
          </div>
          <div className="topbar-meta">
            <span>FEC Bulk Refresh: {meta.fecBulkDate}</span>
            <a
              href="https://www.fec.gov/data/committee/C00946111/"
              target="_blank"
              rel="noopener noreferrer"
            >
              AnthroPAC C00946111 ↗
            </a>
          </div>
        </div>
      </div>

      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand-row">
            <div>
              <div className="brand-lockup">
                <img
                  src="/favicon.svg"
                  alt="Owned by Anthropic emblem"
                  className="brand-emblem"
                />
                <div>
                  <p className="brand-kicker">ownedbyanthropic.com</p>
                  <h1 className="brand-title">Owned by Anthropic</h1>
                </div>
              </div>
              <p className="brand-subtitle">
                An independent, primary-source reference tracking every U.S. politician and federal
                committee disclosed in official{" "}
                <strong>Federal Election Commission (FEC)</strong> filings tied to{" "}
                <strong>AnthroPAC (C00946111)</strong>, individual Anthropic employee contributions,
                and independent expenditures by the Anthropic-backed{" "}
                <strong>Public First</strong> super PAC network.
              </p>
            </div>

            <div className="header-actions">
              <a className="btn" href={activeCsvUrl} download>
                <Download size={14} />
                Export CSV
              </a>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleTabChange("methodology")}
              >
                <BookOpen size={14} />
                Sources &amp; Methodology
              </button>
            </div>
          </div>

          <div className="kpi-grid" role="region" aria-label="FEC disclosure summary totals">
            <button
              type="button"
              className={`kpi-card ${tab === "anthropac" ? "active" : ""}`}
              onClick={() => handleTabChange("anthropac")}
            >
              <div className="kpi-label">
                <span>AnthroPAC Direct</span>
                <span className="kpi-tag">C00946111</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.anthropacPoliticiansTotal)}</div>
              <div className="kpi-detail">
                <strong>{s.anthropacPoliticiansCount}</strong> federal politicians ·{" "}
                {formatCurrency(s.anthropacPrincipalTotal)} campaigns +{" "}
                {formatCurrency(s.anthropacLeadershipTotal)} leadership PACs
              </div>
            </button>

            <button
              type="button"
              className={`kpi-card ${tab === "committees" ? "active" : ""}`}
              onClick={() => handleTabChange("committees")}
            >
              <div className="kpi-label">
                <span>Party &amp; Caucus PACs</span>
                <span className="kpi-tag">Schedule B</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.anthropacPartyCaucusTotal)}</div>
              <div className="kpi-detail">
                <strong>{s.anthropacPartyCaucusCount}</strong> committees (DCCC, DSCC, NRCC, NRSC
                &amp; congressional caucuses)
              </div>
            </button>

            <button
              type="button"
              className={`kpi-card ${tab === "employees" ? "active" : ""}`}
              onClick={() => handleTabChange("employees")}
            >
              <div className="kpi-label">
                <span>Employee Individual</span>
                <span className="kpi-tag">Schedule A</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.employeePoliticiansTotal)}</div>
              <div className="kpi-detail">
                <strong>{s.employeePoliticiansCount}</strong> candidates · Personal gifts by{" "}
                {s.employeeDonorsCount} Anthropic staff (not corporate funds)
              </div>
            </button>

            <button
              type="button"
              className={`kpi-card ${tab === "superpac" ? "active" : ""}`}
              onClick={() => handleTabChange("superpac")}
            >
              <div className="kpi-label">
                <span>Super PAC Spending</span>
                <span className="kpi-tag">Schedule E</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.superPacCombinedTotal, true)}</div>
              <div className="kpi-detail">
                <strong>{s.superPacCandidatesCount}</strong> targeted races · Uncoordinated IEs
                (not direct donations to candidates)
              </div>
            </button>
          </div>

          <div className="bipartisan-strip" aria-label={isSuperPacTab ? "Independent expenditure support vs oppose split" : "Partisan distribution"}>
            {isSuperPacTab ? (
              <>
                <span className="split-heading">
                  Public First Super PAC Spending Split (Schedule E):
                </span>
                <div
                  className="split-bar-track"
                  role="img"
                  aria-label={`Support ${spSupPct.toFixed(1)}%, Oppose ${spOppPct.toFixed(1)}%`}
                >
                  <div style={{ width: `${spSupPct}%`, background: "#16a34a", height: "100%" }} />
                  <div style={{ width: `${spOppPct}%`, background: "#d97706", height: "100%" }} />
                </div>
                <div className="split-legend">
                  <span>
                    <span className="legend-dot" style={{ background: "#16a34a" }} />
                    Support {formatCurrency(s.superPacSupportTotal, true)} ({spSupPct.toFixed(1)}%)
                  </span>
                  <span>
                    <span className="legend-dot" style={{ background: "#d97706" }} />
                    Oppose {formatCurrency(s.superPacOpposeTotal, true)} ({spOppPct.toFixed(1)}%)
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="split-heading">
                  {splitMode === "employees"
                    ? "Anthropic Employee Individual Giving Split:"
                    : "AnthroPAC Direct Politician Contributions Split:"}
                </span>
                <div
                  className="split-bar-track"
                  role="img"
                  aria-label={`Democrats ${demPct.toFixed(1)}%, Republicans ${repPct.toFixed(1)}%`}
                >
                  <div className="split-bar-dem" style={{ width: `${demPct}%` }} />
                  <div className="split-bar-rep" style={{ width: `${repPct}%` }} />
                  {indPct > 0 && <div className="split-bar-ind" style={{ width: `${indPct}%` }} />}
                </div>
                <div className="split-legend">
                  <span>
                    <span className="legend-dot" style={{ background: "var(--dem-bar)" }} />
                    DEM {formatCurrency(demVal)} ({demPct.toFixed(1)}%)
                  </span>
                  <span>
                    <span className="legend-dot" style={{ background: "var(--rep-bar)" }} />
                    REP {formatCurrency(repVal)} ({repPct.toFixed(1)}%)
                  </span>
                  {indVal > 0 && (
                    <span>
                      <span className="legend-dot" style={{ background: "var(--ind-text)" }} />
                      IND {formatCurrency(indVal)} ({indPct.toFixed(1)}%)
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="tabs-shell" aria-label="Disclosure categories">
        <div className="tabs-inner">
          <button
            type="button"
            className={`tab-btn ${tab === "anthropac" ? "active" : ""}`}
            onClick={() => handleTabChange("anthropac")}
          >
            <Landmark size={15} />
            AnthroPAC Direct
            <span className="tab-count">{s.anthropacPoliticiansCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "employees" ? "active" : ""}`}
            onClick={() => handleTabChange("employees")}
          >
            <Users size={15} />
            Employee Giving
            <span className="tab-count">{s.employeePoliticiansCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "superpac" ? "active" : ""}`}
            onClick={() => handleTabChange("superpac")}
          >
            <Megaphone size={15} />
            Super PAC Spending (IEs)
            <span className="tab-count">{s.superPacCandidatesCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "committees" ? "active" : ""}`}
            onClick={() => handleTabChange("committees")}
          >
            <Building2 size={15} />
            Party &amp; Caucus Committees
            <span className="tab-count">{s.anthropacPartyCaucusCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "methodology" ? "active" : ""}`}
            onClick={() => handleTabChange("methodology")}
          >
            <BookOpen size={15} />
            Methodology &amp; Sources
          </button>
        </div>
      </nav>

      <main className="main-container">
        {tab === "methodology" && <MethodologyView dataset={dataset} />}

        {tab === "committees" && (
          <div>
            <div className="context-banner">
              <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Reconciling 100% of AnthroPAC Disbursements:</strong> In addition to{" "}
                <strong>{formatCurrency(s.anthropacPoliticiansTotal)}</strong> contributed directly
                to {s.anthropacPoliticiansCount} federal politicians,{" "}
                <strong>Anthropic PBC Political Action Committee (C00946111)</strong> contributed{" "}
                <strong>{formatCurrency(s.anthropacPartyCaucusTotal)}</strong> to{" "}
                {s.anthropacPartyCaucusCount} national party committees and congressional caucus
                PACs (including equal $15,000 contributions to DCCC, DSCC, NRCC, and NRSC).
              </div>
            </div>

            <div className="table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Committee</th>
                    <th>Category</th>
                    <th>Party</th>
                    <th>FEC ID</th>
                    <th>Date</th>
                    <th className="num">Amount</th>
                    <th>Primary Filing</th>
                  </tr>
                </thead>
                <tbody>
                  {partyCaucusCommittees.map((c, idx) => {
                    const latestTxn = c.transactions[0];
                    return (
                      <tr key={c.id} style={{ cursor: "default" }}>
                        <td className="mono" style={{ color: "var(--ink-muted)" }}>
                          #{idx + 1}
                        </td>
                        <td>
                          <div className="table-name">{c.name}</div>
                          <div className="table-sub mono">{c.fecName}</div>
                        </td>
                        <td style={{ color: "var(--ink-secondary)" }}>{c.category}</td>
                        <td>
                          <span className={`party-pill party-${c.party}`}>
                            {formatPartyLabel(c.party)}
                          </span>
                        </td>
                        <td className="mono">
                          <a
                            href={`https://www.fec.gov/data/committee/${c.id}/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="fec-link"
                          >
                            {c.id}
                          </a>
                        </td>
                        <td className="mono" style={{ fontSize: 12.5 }}>
                          {latestTxn ? formatDate(latestTxn.date) : "—"}
                        </td>
                        <td
                          className="num mono"
                          style={{ fontWeight: 700, color: "var(--accent)", fontSize: 15 }}
                        >
                          {formatCurrency(c.total)}
                        </td>
                        <td>
                          {latestTxn && (
                            <a
                              href={latestTxn.fecPdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="fec-link"
                            >
                              FEC PDF
                              <ExternalLink size={11} />
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(tab === "anthropac" || tab === "employees" || tab === "superpac") && (
          <>
            {tab === "anthropac" && (
              <div className="context-banner">
                <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Direct Contributions Accepted from AnthroPAC (C00946111):</strong> Federal
                  law (52 U.S.C. § 30118) bars direct corporate treasury donations to federal
                  candidates. Every politician listed below directly accepted contributions from{" "}
                  <strong>Anthropic PBC Political Action Committee</strong> (funded by voluntary
                  Anthropic employee contributions) to their principal campaign committee or
                  affiliated leadership PAC. Click any politician to inspect itemized FEC filing
                  PDFs.
                </div>
              </div>
            )}

            {tab === "employees" && (
              <div className="context-banner notice-warn">
                <AlertTriangle
                  size={18}
                  style={{ color: "#b45309", flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <strong>Personal Contributions by Individual Employees (Not Corporate Funds):</strong>{" "}
                  These FEC Schedule A disclosures reflect personal donations from individuals who
                  listed <strong>Anthropic</strong> as their employer. Per FEC rules, employer names
                  are collected solely for donor identification and do not represent corporate
                  spending by Anthropic PBC. Contributions to AnthroPAC itself are excluded here to
                  prevent double-counting.
                </div>
              </div>
            )}

            {tab === "superpac" && (
              <div className="context-banner notice-warn">
                <AlertTriangle
                  size={18}
                  style={{ color: "#b45309", flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <strong>Independent Expenditures — Not Accepted Directly by Candidates:</strong>{" "}
                  Federal law prohibits super PACs from coordinating with candidates. These FEC
                  Schedule E filings show independent spending supporting or opposing federal
                  candidates by <strong>Jobs and Democracy PAC (C00928374)</strong> and{" "}
                  <strong>Defending Our Values PAC (C00928390)</strong>, part of the{" "}
                  <strong>Public First Action</strong> network to which Anthropic PBC committed $40
                  million in 2026.
                </div>
              </div>
            )}

            <div className="toolbar">
              <div className="toolbar-left">
                <div className="search-wrap">
                  <Search size={15} className="search-icon" />
                  <input
                    type="search"
                    className="search-input"
                    placeholder="Search name, state, or FEC ID…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search politicians"
                  />
                </div>

                <select
                  className="select-input"
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value as "ALL" | PartyCode)}
                  aria-label="Filter by party"
                >
                  <option value="ALL">All Parties</option>
                  <option value="DEM">Democrat</option>
                  <option value="REP">Republican</option>
                  <option value="IND">Independent</option>
                </select>

                <select
                  className="select-input"
                  value={chamberFilter}
                  onChange={(e) => setChamberFilter(e.target.value as "ALL" | "S" | "H")}
                  aria-label="Filter by chamber"
                >
                  <option value="ALL">Senate &amp; House</option>
                  <option value="S">U.S. Senate</option>
                  <option value="H">U.S. House</option>
                </select>

                <select
                  className="select-input"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  aria-label="Filter by state"
                >
                  <option value="ALL">All States ({availableStates.length})</option>
                  {availableStates.map((st) => (
                    <option key={st} value={st}>
                      {st} — {US_STATES[st] || st}
                    </option>
                  ))}
                </select>

                <select
                  className="select-input"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  aria-label="Sort results"
                >
                  <option value="amount_desc">Highest Amount First</option>
                  <option value="amount_asc">Lowest Amount First</option>
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="state_asc">State (A–Z)</option>
                  <option value="recent_desc">Most Recent Filing</option>
                </select>
              </div>

              <div className="toolbar-right">
                <div className="segmented" role="group" aria-label="Display layout">
                  <button
                    type="button"
                    className={viewMode === "grid" ? "active" : ""}
                    onClick={() => setViewMode("grid")}
                  >
                    <LayoutGrid size={14} />
                    Portraits
                  </button>
                  <button
                    type="button"
                    className={viewMode === "table" ? "active" : ""}
                    onClick={() => setViewMode("table")}
                  >
                    <Table2 size={14} />
                    Ledger
                  </button>
                </div>
              </div>
            </div>

            <div className="results-bar">
              <span>
                Showing <strong>{filteredPoliticians.length}</strong> of{" "}
                <strong>{tabPoliticians.length}</strong> disclosed politicians · Filtered subtotal:{" "}
                <strong className="mono">{formatCurrency(filteredTotal)}</strong>
              </span>
              {(query || partyFilter !== "ALL" || chamberFilter !== "ALL" || stateFilter !== "ALL") && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => {
                    setQuery("");
                    setPartyFilter("ALL");
                    setChamberFilter("ALL");
                    setStateFilter("ALL");
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>

            {filteredPoliticians.length === 0 ? (
              <div className="empty-state">
                <p>No disclosed politicians match your current search and filter criteria.</p>
              </div>
            ) : viewMode === "grid" ? (
              <div className="pol-grid">
                {filteredPoliticians.map((p) => {
                  const amount = getTabAmount(p, tab);
                  const rank = tabRankMap.get(p.id) || 0;
                  const barPct = Math.max(4, Math.min(100, (amount / maxTabAmount) * 100));

                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="pol-card"
                      onClick={() => openDossier(p)}
                    >
                      <div className="pol-card-top">
                        <Portrait src={p.photoUrl} name={p.name} size="card" rank={rank} />
                        <div className="pol-identity">
                          <h2 className="pol-name">{p.name}</h2>
                          <p className="pol-role">{formatRoleLabel(p)}</p>
                          <div className="badge-row">
                            <span className={`party-pill party-${p.party}`}>
                              {formatPartyLabel(p.party)}
                            </span>
                            {tab === "anthropac" && p.anthropacLeadership > 0 && (
                              <span className="mini-pill">Incl. Leadership PAC</span>
                            )}
                            {tab === "employees" && (
                              <span className="mini-pill">
                                {p.employeeDonorCount} donor{p.employeeDonorCount === 1 ? "" : "s"}
                              </span>
                            )}
                            {tab === "superpac" && p.superPacSupport > 0 && (
                              <span className="support-pill">Support</span>
                            )}
                            {tab === "superpac" && p.superPacOppose > 0 && (
                              <span className="oppose-pill">Oppose</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="pol-amount-block">
                          <div>
                            <div className="amount-label">
                              {tab === "anthropac"
                                ? "AnthroPAC Direct"
                                : tab === "employees"
                                  ? "Employee Individual"
                                  : p.superPacSupport > 0 && p.superPacOppose === 0
                                    ? "Super PAC Support (IE)"
                                    : p.superPacOppose > 0 && p.superPacSupport === 0
                                      ? "Super PAC Oppose (IE)"
                                      : "Super PAC Combined (IE)"}
                            </div>
                            <div className="amount-figure">{formatCurrency(amount)}</div>
                            <div className="amount-sub">
                              {tab === "anthropac" && p.employeeDirect > 0
                                ? `+ ${formatCurrency(p.employeeDirect)} employee personal`
                                : tab === "employees" && p.anthropacDirect > 0
                                  ? `+ ${formatCurrency(p.anthropacDirect)} AnthroPAC direct`
                                  : tab === "superpac" && p.employeeDirect > 0
                                    ? `+ ${formatCurrency(p.employeeDirect)} employee personal`
                                    : `Latest FEC filing: ${formatDate(p.latestDate)}`}
                            </div>
                          </div>
                          <span className="inspect-cue">
                            Filings
                            <ArrowUpRight size={14} />
                          </span>
                        </div>
                        <div className="amount-bar" aria-hidden="true">
                          <div className="amount-bar-fill" style={{ width: `${barPct}%` }} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Politician</th>
                      <th>Party</th>
                      <th>Office</th>
                      <th className="num">
                        {tab === "anthropac"
                          ? "AnthroPAC Total"
                          : tab === "employees"
                            ? "Employee Total"
                            : "Super PAC Total"}
                      </th>
                      <th className="num">
                        {tab === "anthropac"
                          ? "Campaign / Leadership"
                          : tab === "employees"
                            ? "Unique Donors"
                            : "Support / Oppose"}
                      </th>
                      <th className="num">
                        {tab === "anthropac" ? "Employee Personal" : "AnthroPAC Direct"}
                      </th>
                      <th>Latest Filing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPoliticians.map((p) => {
                      const rank = tabRankMap.get(p.id) || 0;
                      const amt = getTabAmount(p, tab);
                      return (
                        <tr key={p.id} onClick={() => openDossier(p)}>
                          <td className="mono" style={{ color: "var(--ink-muted)", fontWeight: 600 }}>
                            #{rank}
                          </td>
                          <td>
                            <div className="table-pol-cell">
                              <Portrait src={p.photoUrl} name={p.name} size="table" />
                              <div>
                                <div className="table-name">{p.name}</div>
                                <div className="table-sub mono">
                                  {p.fecIds[0]}
                                  {p.bioguide ? ` · ${p.bioguide}` : ""}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className={`party-pill party-${p.party}`}>
                              {formatPartyShort(p.party)}
                            </span>
                          </td>
                          <td style={{ whiteSpace: "nowrap", color: "var(--ink-secondary)" }}>
                            {formatRoleLabel(p)}
                          </td>
                          <td
                            className="num mono"
                            style={{ fontWeight: 700, color: "var(--accent)", fontSize: 15 }}
                          >
                            {formatCurrency(amt)}
                          </td>
                          <td className="num mono" style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                            {tab === "anthropac"
                              ? `${formatCurrency(p.anthropacPrincipal)} / ${formatCurrency(p.anthropacLeadership)}`
                              : tab === "employees"
                                ? `${p.employeeDonorCount} donors`
                                : `S: ${formatCurrency(p.superPacSupport, true)} · O: ${formatCurrency(p.superPacOppose, true)}`}
                          </td>
                          <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {tab === "anthropac"
                              ? p.employeeDirect > 0
                                ? formatCurrency(p.employeeDirect)
                                : "—"
                              : p.anthropacDirect > 0
                                ? formatCurrency(p.anthropacDirect)
                                : "—"}
                          </td>
                          <td className="mono" style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                            {formatDate(p.latestDate)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-disclaimer">
            <strong>Owned by Anthropic (ownedbyanthropic.com)</strong> is an independent,
            non-partisan public campaign finance reference project. It is not affiliated with
            Anthropic PBC, the Federal Election Commission, or any political committee. All figures
            are compiled directly from official{" "}
            <a
              href="https://www.fec.gov/data/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "underline" }}
            >
              FEC.gov
            </a>{" "}
            2025–2026 disclosure records (bulk data vintage {meta.fecBulkDate}). Campaign
            contributions and independent expenditures are legally distinct and separated throughout
            this registry.
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontFamily: "var(--font-mono)", fontSize: 12 }}>
            <a href="/data/disclosures.json" download>
              JSON Dataset
            </a>
            <a href="/data/anthropac-direct.csv" download>
              CSV Export
            </a>
            <button
              type="button"
              onClick={() => handleTabChange("methodology")}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                font: "inherit",
                color: "inherit",
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              Methodology
            </button>
          </div>
        </div>
      </footer>

      <PoliticianDossier
        politician={selectedPol}
        initialChannel={dossierChannel}
        onClose={closeDossier}
      />
    </>
  );
}
