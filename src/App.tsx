import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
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
import type {
  DisclosureDataset,
  EmployeeDonor,
  PartyCode,
  Politician,
  TabKey,
  ViewMode,
} from "./types";
import {
  US_STATES,
  formatCurrency,
  formatDate,
  formatPartyLabel,
  formatPartyShort,
  formatRoleLabel,
  getInitials,
} from "./utils";
import { Portrait } from "./components/Portrait";
import { PoliticianDossier } from "./components/PoliticianDossier";
import { DonorDossier } from "./components/DonorDossier";
import { MethodologyView } from "./components/MethodologyView";
import { CaliforniaRegistry } from "./components/CaliforniaRegistry";
import { OpenAINetwork } from "./components/OpenAINetwork";
import { CopyLinkButton } from "./components/CopyLinkButton";

type SortKey = "amount_desc" | "amount_asc" | "name_asc" | "state_asc" | "recent_desc" | "support_desc" | "oppose_desc" | "broad_desc";
type CombinedSourceFilter = "ALL" | "BOTH" | "ANTHROPIC" | "OPENAI" | "PAC" | "EMP" | "DIRECT" | "SUPPORT" | "OPPOSE" | "BROAD";
const allDirect = (p: Politician) => p.directCombined + (p.openaiDirect ?? 0);
const aiSupport = (p: Politician) => p.superPacSupport + (p.linkedPacSupport ?? 0);
const aiOppose = (p: Politician) => p.superPacOppose + (p.linkedPacOppose ?? 0);
const broadTotal = (p: Politician) => (p.broadPacSupport ?? 0) + (p.broadPacOppose ?? 0);
const hasDisclosure = (p: Politician) => allDirect(p) > 0 || aiSupport(p) > 0 || aiOppose(p) > 0 || broadTotal(p) > 0;
type DonorSortKey =
  | "total_desc"
  | "cands_desc"
  | "superpacs_desc"
  | "cand_count_desc"
  | "name_asc";
type DonorCatFilter = "ALL" | "CAND" | "SUPERPAC" | "PARTY" | "ANTHROPAC";

export default function App() {
  const [dataset, setDataset] = useState<DisclosureDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("combined");
  const [openaiView, setOpenaiView] = useState<"candidates" | "donors" | "network">("candidates");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [partyFilter, setPartyFilter] = useState<"ALL" | PartyCode>("ALL");
  const [chamberFilter, setChamberFilter] = useState<"ALL" | "S" | "H">("ALL");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState<CombinedSourceFilter>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("amount_desc");

  // Top Employee Donors tab filters
  const [donorQuery, setDonorQuery] = useState("");
  const [donorCatFilter, setDonorCatFilter] = useState<DonorCatFilter>("ALL");
  const [donorSortKey, setDonorSortKey] = useState<DonorSortKey>("total_desc");

  const [selectedPol, setSelectedPol] = useState<Politician | null>(null);
  const [selectedDonor, setSelectedDonor] = useState<EmployeeDonor | null>(null);

  const syncRouteFromLocation = useCallback((data: DisclosureDataset) => {
    const pathname = window.location.pathname;
    if (pathname.startsWith("/p/")) {
      const slug = decodeURIComponent(pathname.slice(3).replace(/\/+$/, ""));
      const found = data.politicians.find((p) => p.slug === slug || p.id === slug);
      if (found) {
        setSelectedDonor(null);
        setSelectedPol(found);
        return;
      }
    }
    if (pathname.startsWith("/d/")) {
      const slug = decodeURIComponent(pathname.slice(3).replace(/\/+$/, ""));
      const found = [...data.employeeDonors, ...(data.openaiDonors ?? [])].find((d) => d.slug === slug || d.id === slug);
      if (found) {
        setSelectedPol(null);
        setSelectedDonor(found);
        setTab(found.company === "OpenAI" ? "openai" : "donors");
        setOpenaiView("donors");
        return;
      }
    }
    const hash = window.location.hash;
    if (hash.startsWith("#politician=")) {
      const targetId = decodeURIComponent(hash.slice("#politician=".length));
      const found = data.politicians.find((p) => p.id === targetId || p.slug === targetId);
      if (found) {
        setSelectedDonor(null);
        setSelectedPol(found);
        window.history.replaceState(null, "", `/p/${found.slug}`);
        return;
      }
    }
    setSelectedPol(null);
    setSelectedDonor(null);
  }, []);

  useEffect(() => {
    fetch("/data/disclosures.json?v=20261223-pac-2")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DisclosureDataset>;
      })
      .then((data) => {
        setDataset(data);
        syncRouteFromLocation(data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, [syncRouteFromLocation]);

  useEffect(() => {
    if (!dataset) return;
    const onPopState = () => syncRouteFromLocation(dataset);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dataset, syncRouteFromLocation]);

  const openPolDossier = (pol: Politician) => {
    setSelectedDonor(null);
    setSelectedPol(pol);
    window.history.pushState(null, "", `/p/${pol.slug}`);
  };

  const openDonorDossier = (donor: EmployeeDonor) => {
    setSelectedPol(null);
    setSelectedDonor(donor);
    window.history.pushState(null, "", `/d/${donor.slug}`);
  };

  const closeDossier = () => {
    setSelectedPol(null);
    setSelectedDonor(null);
    if (window.location.pathname !== "/" || window.location.hash) {
      window.history.pushState(null, "", "/");
    }
  };

  const handleSelectPoliticianBySlug = (slug: string) => {
    if (!dataset) return;
    const found = dataset.politicians.find((p) => p.slug === slug);
    if (found) {
      openPolDossier(found);
    }
  };

  const getTabAmount = (p: Politician, currentTab: TabKey): number => {
    if (currentTab === "combined") return allDirect(p);
    if (currentTab === "openai") return p.openaiDirect ?? 0;
    if (currentTab === "anthropac") return p.anthropacDirect;
    if (currentTab === "superpac") return p.superPacTotal;
    return p.directCombined;
  };

  const tabPoliticians = useMemo(() => {
    if (!dataset) return [];
    return dataset.politicians.filter((p) => {
      if (tab === "combined") return hasDisclosure(p);
      if (tab === "openai") return (p.openaiDirect ?? 0) > 0;
      if (tab === "anthropac") return p.anthropacDirect > 0;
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
      if (tab === "combined") {
        if (sourceFilter === "DIRECT" && allDirect(p) <= 0) return false;
        if (sourceFilter === "SUPPORT" && aiSupport(p) <= 0) return false;
        if (sourceFilter === "OPPOSE" && aiOppose(p) <= 0) return false;
        if (sourceFilter === "BROAD" && broadTotal(p) <= 0) return false;
        if (sourceFilter === "BOTH" && !((p.directCombined + p.superPacTotal) > 0 && ((p.openaiDirect ?? 0) + (p.linkedPacSupport ?? 0) + (p.linkedPacOppose ?? 0)) > 0)) return false;
        if (sourceFilter === "ANTHROPIC" && p.directCombined + p.superPacTotal <= 0) return false;
        if (sourceFilter === "OPENAI" && (p.openaiDirect ?? 0) + (p.linkedPacSupport ?? 0) + (p.linkedPacOppose ?? 0) <= 0) return false;
        if (sourceFilter === "PAC" && p.anthropacDirect <= 0) return false;
        if (sourceFilter === "EMP" && p.employeeDirect + (p.openaiDirect ?? 0) <= 0) return false;
      }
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
          (t.recipientCommitteeName || "").toLowerCase().includes(q) ||
          (t.donorName || "").toLowerCase().includes(q) ||
          (t.donorEmployer || "").toLowerCase().includes(q) || (t.sourceCommitteeName || "").toLowerCase().includes(q),
        )
      );
    });

    const sorted = [...list].sort((a, b) => {
      const amtA = getTabAmount(a, tab);
      const amtB = getTabAmount(b, tab);
      if (sortKey === "support_desc") return aiSupport(b) - aiSupport(a) || a.name.localeCompare(b.name);
      if (sortKey === "oppose_desc") return aiOppose(b) - aiOppose(a) || a.name.localeCompare(b.name);
      if (sortKey === "broad_desc") return broadTotal(b) - broadTotal(a) || a.name.localeCompare(b.name);
      if (sortKey === "amount_desc") {
        if (amtB !== amtA) return amtB - amtA;
        return (aiSupport(b)+aiOppose(b)+broadTotal(b)) - (aiSupport(a)+aiOppose(a)+broadTotal(a));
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
  }, [tabPoliticians, query, partyFilter, chamberFilter, stateFilter, sourceFilter, sortKey, tab]);

  const tabRankMap = useMemo(() => {
    const ranked = [...tabPoliticians].sort((a, b) => {
      const diff = getTabAmount(b, tab) - getTabAmount(a, tab);
      if (diff !== 0) return diff;
      return allDirect(b) - allDirect(a);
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

  const activeDonors = useMemo(() => tab === "openai" ? dataset?.openaiDonors ?? [] : dataset?.employeeDonors ?? [], [dataset, tab]);
  // Top Employee Donors computed lists
  const donorRankMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!dataset) return map;
    activeDonors.forEach((d, idx) => map.set(d.id, idx + 1));
    return map;
  }, [dataset, activeDonors]);

  const filteredDonors = useMemo(() => {
    if (!dataset) return [];
    const q = donorQuery.trim().toLowerCase();
    const list = activeDonors.filter((d) => {
      if (donorCatFilter === "CAND" && d.toCandidates <= 0) return false;
      if (donorCatFilter === "SUPERPAC" && d.toSuperPacs <= 0) return false;
      if (donorCatFilter === "PARTY" && d.toPartyJfc <= 0) return false;
      if (donorCatFilter === "ANTHROPAC" && d.toAnthroPac <= 0) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.occupation.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.topRecipients.some((r) => r.name.toLowerCase().includes(q)) ||
        d.transactions.some(
          (t) =>
            t.recipientName.toLowerCase().includes(q) ||
            t.recipientCommitteeName.toLowerCase().includes(q),
        )
      );
    });

    return [...list].sort((a, b) => {
      if (donorSortKey === "total_desc") return b.total - a.total;
      if (donorSortKey === "cands_desc") return b.toCandidates - a.toCandidates || b.total - a.total;
      if (donorSortKey === "superpacs_desc")
        return b.toSuperPacs - a.toSuperPacs || b.total - a.total;
      if (donorSortKey === "cand_count_desc")
        return b.candidatesCount - a.candidatesCount || b.total - a.total;
      return a.name.localeCompare(b.name);
    });
  }, [dataset, activeDonors, donorQuery, donorCatFilter, donorSortKey]);

  const filteredDonorsTotal = useMemo(
    () => filteredDonors.reduce((sum, d) => sum + d.total, 0),
    [filteredDonors],
  );

  const handleTabChange = (nextTab: TabKey) => {
    setTab(nextTab);
    setOpenaiView("candidates");
    setDonorQuery("");
    setDonorCatFilter("ALL");
    setStateFilter("ALL");
    setPartyFilter("ALL");
    setChamberFilter("ALL");
    setSourceFilter("ALL");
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

  const oa = meta.openai;
  const combinedList = dataset.politicians.filter((p) => allDirect(p) > 0);
  const combinedCount = combinedList.length;
  const totalDisclosureCount = dataset.politicians.filter(hasDisclosure).length;
  const combinedTotal = combinedList.reduce((sum, p) => sum + allDirect(p), 0);
  const isSuperPacTab = tab === "superpac";
  const isOpenai = tab === "openai";
  const isDonorsTab = tab === "donors" || (isOpenai && openaiView === "donors");
  const isAnthroPacOnlyTab = tab === "anthropac";
  const partyAmount = (party: (p: Politician) => boolean) =>
    dataset.politicians.filter(party).reduce((sum, p) => sum + (isOpenai ? (p.openaiDirect ?? 0) : isAnthroPacOnlyTab ? p.anthropacDirect : allDirect(p)), 0);
  const demVal = partyAmount(p => p.party === "DEM");
  const repVal = partyAmount(p => p.party === "REP");
  const indVal = partyAmount(p => p.party !== "DEM" && p.party !== "REP");
  const splitSum = Math.max(demVal + repVal + indVal, 1);
  const demPct = (demVal / splitSum) * 100;
  const repPct = (repVal / splitSum) * 100;
  const indPct = (indVal / splitSum) * 100;

  const spSum = Math.max(s.superPacSupportTotal + s.superPacOpposeTotal, 1);
  const spSupPct = (s.superPacSupportTotal / spSum) * 100;
  const spOppPct = (s.superPacOpposeTotal / spSum) * 100;

  const donorGrandSum = Math.max(isOpenai ? oa?.donorTotal ?? 0 : s.topEmployeeDonorsTotal, 1);
  const dCandPct = ((isOpenai ? oa?.candidateTotal ?? 0 : s.employeePoliticiansTotal) / donorGrandSum) * 100;
  const dSpPct = ((isOpenai ? oa?.superPacTotal ?? 0 : s.topEmployeeDonorsSuperPacsTotal) / donorGrandSum) * 100;
  const dPartyPct = ((isOpenai ? oa?.partyJfcTotal ?? 0 : s.topEmployeeDonorsPartyJfcTotal) / donorGrandSum) * 100;
  const dPacPct = ((isOpenai ? 0 : s.topEmployeeDonorsAnthroPacTotal) / donorGrandSum) * 100;

  const activeCsvUrl =
    tab === "california" ? "/data/california-receipts.json" : tab === "openai"
      ? (openaiView === "network" ? "/data/openai-network-ie.json" : openaiView === "donors" ? "/data/openai-donors.csv" : "/data/openai-direct.csv")
      : tab === "combined"
      ? "/data/all-candidate-disclosures.csv"
      : tab === "donors"
        ? "/data/top-employee-donors.csv"
        : tab === "superpac"
          ? "/data/superpac-ies.csv"
          : "/data/anthropac-direct.csv";

  const dossierChannel =
    tab === "openai"
      ? "openai_employee"
      : tab === "anthropac"
      ? "anthropac"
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
                An independent registry of <strong>Federal Election Commission (FEC)</strong> records:
                contributions by <strong>AnthroPAC (C00946111)</strong>, personal contributions from
                donors who report Anthropic or OpenAI as their employer, and separate independent expenditures by
                PACs in the <strong>Public First</strong> network.
              </p>
            </div>

            <div className="header-actions">
              <a className="btn" href={activeCsvUrl} download>
                <Download size={14} />
                {(isOpenai && openaiView === "network") || tab === "california" ? "Export JSON" : "Export CSV"}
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
              className={`kpi-card ${tab === "combined" ? "active" : ""}`}
              onClick={() => handleTabChange("combined")}
            >
              <div className="kpi-label">
                <span>Combined Direct</span>
                <span className="kpi-tag">Both companies</span>
              </div>
              <div className="kpi-value">{formatCurrency(combinedTotal)}</div>
              <div className="kpi-detail">
                <strong>{combinedCount}</strong> direct recipients ·{" "}
                {formatCurrency(s.anthropacPoliticiansTotal + s.employeePoliticiansTotal)} Anthropic-linked ·{" "}
                {formatCurrency(oa?.candidateTotal ?? 0)} OpenAI employee receipts
              </div>
            </button>

            <button
              type="button"
              className={`kpi-card ${tab === "anthropac" ? "active" : ""}`}
              onClick={() => handleTabChange("anthropac")}
            >
              <div className="kpi-label">
                <span>AnthroPAC Only</span>
                <span className="kpi-tag">C00946111</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.anthropacPoliticiansTotal)}</div>
              <div className="kpi-detail">
                <strong>{s.anthropacPoliticiansCount}</strong> politicians ·{" "}
                {formatCurrency(s.anthropacPrincipalTotal)} campaigns +{" "}
                {formatCurrency(s.anthropacLeadershipTotal)} leadership PACs
              </div>
            </button>

            <button
              type="button"
              className={`kpi-card ${tab === "donors" ? "active" : ""}`}
              onClick={() => handleTabChange("donors")}
            >
              <div className="kpi-label">
                <span>Top Employee Donors</span>
                <span className="kpi-tag">Schedule A</span>
              </div>
              <div className="kpi-value">{formatCurrency(s.topEmployeeDonorsTotal, true)}</div>
              <div className="kpi-detail">
                <strong>{s.topEmployeeDonorsCount}</strong> Anthropic staff · candidates, super
                PACs, party &amp; JFCs
              </div>
            </button>

            <button type="button" className={`kpi-card ${isOpenai ? "active" : ""}`} onClick={() => handleTabChange("openai")}>
              <div className="kpi-label"><span>OpenAI Employee Giving</span><span className="kpi-tag">Schedule A</span></div>
              <div className="kpi-value">{formatCurrency(oa?.donorTotal ?? 0, true)}</div>
              <div className="kpi-detail"><strong>{oa?.donorCount ?? 0}</strong> reported donors · {formatCurrency(oa?.candidateTotal ?? 0)} to candidates</div>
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

          <div
            className="bipartisan-strip"
            aria-label={
              isSuperPacTab
                ? "Independent expenditure support vs oppose split"
                : isDonorsTab
                  ? "Reported employee political spending breakdown"
                  : "Partisan distribution"
            }
          >
            {isDonorsTab ? (
              <>
                <span className="split-heading">
                  {isOpenai ? "OpenAI" : "Anthropic"} Employee Giving Breakdown ({formatCurrency(isOpenai ? oa?.donorTotal ?? 0 : s.topEmployeeDonorsTotal, true)}):
                </span>
                <div className="split-bar-track" role="img" aria-label="Employee donor spending breakdown">
                  <div className="seg-sp" style={{ width: `${dSpPct}%` }} />
                  <div className="seg-party" style={{ width: `${dPartyPct}%` }} />
                  <div className="seg-cand" style={{ width: `${dCandPct}%` }} />
                  <div className="seg-pac" style={{ width: `${dPacPct}%` }} />
                </div>
                <div className="split-legend">
                  <span>
                    <span className="legend-dot" style={{ background: "#c2522b" }} />
                    Super PACs {formatCurrency(isOpenai ? oa?.superPacTotal ?? 0 : s.topEmployeeDonorsSuperPacsTotal, true)}
                  </span>
                  <span>
                    <span className="legend-dot" style={{ background: "#6d28d9" }} />
                    Party/JFCs {formatCurrency(isOpenai ? oa?.partyJfcTotal ?? 0 : s.topEmployeeDonorsPartyJfcTotal, true)}
                  </span>
                  <span>
                    <span className="legend-dot" style={{ background: "#2563eb" }} />
                    Candidates {formatCurrency(isOpenai ? oa?.candidateTotal ?? 0 : s.employeePoliticiansTotal, true)}
                  </span>
                  {!isOpenai && <span>
                    <span className="legend-dot" style={{ background: "#0d9488" }} />
                    AnthroPAC {formatCurrency(s.topEmployeeDonorsAnthroPacTotal, true)}
                  </span>}
                </div>
              </>
            ) : isSuperPacTab ? (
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
                  {isAnthroPacOnlyTab
                    ? "AnthroPAC Direct Politician Contributions Split:"
                    : isOpenai ? "OpenAI Employee Candidate Receipts Split:" : "Combined Direct Contributions Split (AnthroPAC + Anthropic and OpenAI employees):"}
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
            className={`tab-btn ${tab === "combined" ? "active" : ""}`}
            onClick={() => handleTabChange("combined")}
          >
            <Users size={15} />
            All Politicians
            <span className="tab-count">{totalDisclosureCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "anthropac" ? "active" : ""}`}
            onClick={() => handleTabChange("anthropac")}
          >
            <Landmark size={15} />
            AnthroPAC Only
            <span className="tab-count">{s.anthropacPoliticiansCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "donors" ? "active" : ""}`}
            onClick={() => handleTabChange("donors")}
          >
            <Award size={15} />
            Top Employee Donors
            <span className="tab-count">{s.topEmployeeDonorsCount}</span>
          </button>

          <button type="button" className={`tab-btn ${isOpenai ? "active" : ""}`} onClick={() => handleTabChange("openai")}>
            <Users size={15} /> OpenAI <span className="tab-count">{oa?.candidateCount ?? 0}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "superpac" ? "active" : ""}`}
            onClick={() => handleTabChange("superpac")}
          >
            <Megaphone size={15} />
            Super PACs (IEs)
            <span className="tab-count">{s.superPacCandidatesCount}</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${tab === "committees" ? "active" : ""}`}
            onClick={() => handleTabChange("committees")}
          >
            <Building2 size={15} />
            Party &amp; Caucus
            <span className="tab-count">{s.anthropacPartyCaucusCount}</span>
          </button>

          <button type="button" className={`tab-btn ${tab === "california" ? "active" : ""}`} onClick={() => handleTabChange("california")}>
            <Landmark size={15} /> California state
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === "methodology" ? "active" : ""}`}
            onClick={() => handleTabChange("methodology")}
          >
            <BookOpen size={15} />
            Methodology
          </button>
        </div>
      </nav>

      <main className="main-container">
        {tab === "methodology" && <MethodologyView dataset={dataset} />}
        {tab === "california" && <CaliforniaRegistry />}

        {isOpenai && (
          <>
            <div className="context-banner">
              <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>OpenAI-related disclosures (not corporate expenditures).</strong> Reported personal itemized receipts: {formatCurrency(oa?.donorTotal ?? 0)}; candidate recipients: {formatCurrency(oa?.candidateTotal ?? 0)}; super PAC receipts: {formatCurrency(oa?.superPacTotal ?? 0)}; other committees: {formatCurrency(oa?.partyJfcTotal ?? 0)}. OpenAI said on <a href="https://openai.com/index/our-views-on-ai-policy-and-political-advocacy/" target="_blank" rel="noreferrer">June 1, 2026</a> it had no employee-funded PAC or corporate candidate/super PAC donations. No OpenAI-connected PAC found in the reviewed FEC committee master. These figures are employee-reported, not a current employment roster. OpenFEC snapshot {oa?.retrievedAt}; included receipt dates through {oa?.maxReceiptDate}. See methodology for coverage limits.
              </div>
            </div>
            <div className="context-banner notice-warn">
              <Info size={18} style={{flexShrink:0}} />
              <div><strong>Leading the Future (C00916114)</strong> is an independent super PAC supported personally by Greg and Anna Brockman; OpenAI disclaims control. The <a href="https://www.fec.gov/data/committee/C00916114/?cycle=2026" target="_blank" rel="noreferrer">FEC committee summary</a> reports $76,021,919.08 receipts and $52,275,749.76 disbursements through November 23, 2026, including $47 million to other committees. These are the committee's totals from all sources, not OpenAI donations or candidate receipts, and are excluded from combined direct totals.</div>
            </div>
            {!!oa?.otherReportedReceipts.length && <details className="context-banner"><summary>Other itemized Schedule A receipts (line 17, excluded from contribution totals)</summary><div>{oa.otherReportedReceipts.map(r => <p key={r.url}>{r.name} · {formatCurrency(r.amount)} · {r.committee} · {formatDate(r.date)} · <a href={r.url} target="_blank" rel="noreferrer">FEC filing</a></p>)}</div></details>}
            <div className="segmented" role="group" aria-label="OpenAI view" style={{marginBottom:16}}>
              <button type="button" className={openaiView === "candidates" ? "active" : ""} onClick={() => setOpenaiView("candidates")}>Candidate receipts ({oa?.candidateCount ?? 0})</button>
              <button type="button" className={openaiView === "donors" ? "active" : ""} onClick={() => setOpenaiView("donors")}>Reported employee donors ({oa?.donorCount ?? 0})</button>
              <button type="button" className={openaiView === "network" ? "active" : ""} onClick={() => setOpenaiView("network")}>Related PAC IEs</button>
            </div>
          </>
        )}

        {isOpenai && openaiView === "network" && <OpenAINetwork />}
        {isDonorsTab && (
          <div>
            <div className="context-banner notice-warn">
              <AlertTriangle
                size={18}
                style={{ color: "#b45309", flexShrink: 0, marginTop: 2 }}
              />
              <div>
                {isOpenai ? <><strong>Reported OpenAI employee donors.</strong> Personal itemized receipts to candidates, super PACs and other committees. Names and employers are as reported on FEC filings, not independent verification of current employment. Click any donor for source filings.</> : <><strong>Top Individual Donors Listing Anthropic as Employer (FEC Schedule A):</strong>{" "}
                Federal law (52 U.S.C. § 30104) requires public disclosure of personal political
                contributions over $200. This directory totals each individual&apos;s disclosed
                2025–2026 federal giving across{" "}
                <strong>federal candidate campaigns</strong>,{" "}
                <strong>super PACs</strong> (including Public First, Project 218, Dream NYC, and
                Defending Our Values PAC), <strong>party &amp; joint fundraising committees</strong>
                , and <strong>AnthroPAC</strong>. These are personal contributions by individuals,
                not corporate treasury expenditures. Click any employee to inspect every itemized
                FEC filing PDF.</>}
              </div>
            </div>

            <div className="toolbar">
              <div className="toolbar-left">
                <div className="search-wrap">
                  <Search size={15} className="search-icon" />
                  <input
                    type="search"
                    className="search-input"
                    placeholder="Search employee, role, or recipient…"
                    value={donorQuery}
                    onChange={(e) => setDonorQuery(e.target.value)}
                    aria-label="Search employee donors"
                  />
                </div>

                <select
                  className="select-input"
                  value={donorCatFilter}
                  onChange={(e) => setDonorCatFilter(e.target.value as DonorCatFilter)}
                  aria-label="Filter donors by giving channel"
                >
                  <option value="ALL">All Giving Channels</option>
                  <option value="CAND">Direct to Candidates</option>
                  <option value="SUPERPAC">Super PAC Donors</option>
                  <option value="PARTY">{isOpenai ? "Other Committee Donors" : "Party & JFC Donors"}</option>
                  {!isOpenai && <option value="ANTHROPAC">AnthroPAC Donors</option>}
                </select>

                <select
                  className="select-input"
                  value={donorSortKey}
                  onChange={(e) => setDonorSortKey(e.target.value as DonorSortKey)}
                  aria-label="Sort employee donors"
                >
                  <option value="total_desc">Highest Total Giving</option>
                  <option value="cands_desc">Most Direct to Candidates</option>
                  <option value="superpacs_desc">Most to Super PACs</option>
                  <option value="cand_count_desc">Most Candidates Funded</option>
                  <option value="name_asc">Name (A–Z)</option>
                </select>
              </div>

              <div className="toolbar-right">
                <div className="segmented" role="group" aria-label="Display layout">
                  <button
                    type="button"
                    className={viewMode === "grid" ? "active" : ""}
                    aria-label="Cards"
                    onClick={() => setViewMode("grid")}
                  >
                    <LayoutGrid size={14} />
                    Cards
                  </button>
                  <button
                    type="button"
                    className={viewMode === "table" ? "active" : ""}
                    aria-label="Ledger"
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
                Showing <strong>{filteredDonors.length}</strong> of{" "}
                <strong>{activeDonors.length}</strong> disclosed {isOpenai ? "OpenAI" : "Anthropic"} donors · Filtered
                total: <strong className="mono">{formatCurrency(filteredDonorsTotal)}</strong>
              </span>
              {(donorQuery || donorCatFilter !== "ALL") && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => {
                    setDonorQuery("");
                    setDonorCatFilter("ALL");
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>

            {filteredDonors.length === 0 ? (
              <div className="empty-state">
                <p>No disclosed employee donors match your current filter criteria.</p>
              </div>
            ) : viewMode === "grid" ? (
              <div className="pol-grid">
                {filteredDonors.map((d) => {
                  const rank = donorRankMap.get(d.id) || 0;
                  const tot = Math.max(d.total, 1);
                  const pSp = (d.toSuperPacs / tot) * 100;
                  const pParty = (d.toPartyJfc / tot) * 100;
                  const pCand = (d.toCandidates / tot) * 100;
                  const pPac = (d.toAnthroPac / tot) * 100;

                  return (
                    <article
                      key={d.id}
                      role="button"
                      tabIndex={0}
                      className="pol-card"
                      onClick={() => openDonorDossier(d)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openDonorDossier(d);
                        }
                      }}
                    >
                      <div>
                        <div className="pol-card-top">
                          <div className="donor-avatar" aria-hidden="true">
                            {getInitials(d.name)}
                            <span className="rank-badge">#{rank}</span>
                          </div>
                          <div className="pol-identity">
                            <h2 className="pol-name">{d.name}</h2>
                            <p className="pol-role">
                              {d.occupation}
                              {d.location ? ` · ${d.location}` : ""}
                            </p>
                            <div className="badge-row">
                              {d.candidatesCount > 0 && (
                                <span className="cat-pill cat-cand">
                                  {d.candidatesCount} candidate{d.candidatesCount === 1 ? "" : "s"}
                                </span>
                              )}
                              {d.toSuperPacs > 0 && (
                                <span className="cat-pill cat-sp">
                                  Super PACs {formatCurrency(d.toSuperPacs, true)}
                                </span>
                              )}
                              {d.toAnthroPac > 0 && (
                                <span className="cat-pill cat-pac">
                                  AnthroPAC {formatCurrency(d.toAnthroPac)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {d.topRecipients.length > 0 && (
                          <div className="donor-breakdown-mini">
                            {d.topRecipients.slice(0, 2).map((r) => (
                              <span key={`${r.committeeId}-${r.name}`} className="mini-pill">
                                {r.name}: {formatCurrency(r.amount, true)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="pol-amount-block">
                          <div>
                            <div className="amount-label">Total Federal Giving</div>
                            <div className="amount-figure">{formatCurrency(d.total)}</div>
                            <div className="amount-sub">
                              {d.txnCount} FEC filing{d.txnCount === 1 ? "" : "s"} · Latest{" "}
                              {formatDate(d.latestDate)}
                            </div>
                          </div>
                          <div className="card-actions">
                            <CopyLinkButton
                              path={`/d/${d.slug}`}
                              label="Copy link"
                              ariaLabel={`Copy shareable link for ${d.name}`}
                            />
                            <span className="inspect-cue">
                              Filings
                              <ArrowUpRight size={14} />
                            </span>
                          </div>
                        </div>
                        <div
                          className="donor-stack-bar"
                          title={`Super PACs: ${formatCurrency(d.toSuperPacs)} · Party/JFC: ${formatCurrency(d.toPartyJfc)} · Candidates: ${formatCurrency(d.toCandidates)} · AnthroPAC: ${formatCurrency(d.toAnthroPac)}`}
                        >
                          {pSp > 0 && <div className="seg-sp" style={{ width: `${pSp}%` }} />}
                          {pParty > 0 && (
                            <div className="seg-party" style={{ width: `${pParty}%` }} />
                          )}
                          {pCand > 0 && <div className="seg-cand" style={{ width: `${pCand}%` }} />}
                          {pPac > 0 && <div className="seg-pac" style={{ width: `${pPac}%` }} />}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Reported {isOpenai ? "OpenAI" : "Anthropic"} employee</th>
                      <th className="num">Total Giving</th>
                      <th className="num">To Candidates</th>
                      <th className="num">Super PACs</th>
                      <th className="num">{isOpenai ? "Other committees" : "Party / JFCs"}</th>
                      {!isOpenai && <th className="num">AnthroPAC</th>}
                      <th>Top Recipient</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDonors.map((d) => {
                      const rank = donorRankMap.get(d.id) || 0;
                      const top = d.topRecipients[0];
                      return (
                        <tr key={d.id} onClick={() => openDonorDossier(d)}>
                          <td className="mono" style={{ color: "var(--ink-muted)", fontWeight: 600 }}>
                            #{rank}
                          </td>
                          <td>
                            <div className="table-name">{d.name}</div>
                            <div className="table-sub">
                              {d.occupation}
                              {d.location ? ` · ${d.location}` : ""}
                            </div>
                          </td>
                          <td
                            className="num mono"
                            style={{ fontWeight: 700, color: "var(--accent)", fontSize: 15 }}
                          >
                            {formatCurrency(d.total)}
                          </td>
                          <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {d.toCandidates > 0 ? formatCurrency(d.toCandidates) : "—"}
                          </td>
                          <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {d.toSuperPacs > 0 ? formatCurrency(d.toSuperPacs) : "—"}
                          </td>
                          <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {d.toPartyJfc > 0 ? formatCurrency(d.toPartyJfc) : "—"}
                          </td>
                          {!isOpenai && <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {d.toAnthroPac > 0 ? formatCurrency(d.toAnthroPac) : "—"}
                          </td>}
                          <td style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                            {top ? `${top.name} (${formatCurrency(top.amount, true)})` : "—"}
                          </td>
                          <td>
                            <CopyLinkButton
                              path={`/d/${d.slug}`}
                              variant="icon"
                              ariaLabel={`Copy shareable link for ${d.name}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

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
                {" "}<a href="/committee-report" referrerPolicy="no-referrer" style={{textDecoration:"underline"}}>View the party spending breakdown →</a>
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

        {(tab === "combined" || tab === "anthropac" || tab === "superpac" || (isOpenai && openaiView === "candidates")) && (
          <>
            {tab === "combined" && (
              <div className="context-banner">
                <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Combined direct candidate-linked receipts:</strong>{" "}
                  {formatCurrency(s.anthropacPoliticiansTotal)} AnthroPAC + {formatCurrency(s.employeePoliticiansTotal)} Anthropic personal + {formatCurrency(oa?.candidateTotal ?? 0)} OpenAI personal.
                  The search now includes candidates with independent support or opposition even where no direct receipts are recorded. Every card and ledger separates direct receipts, AI-related PAC support and opposition, and broader MAGA Inc. spending. Independent spending is not money received by a campaign, and is not attributed to a company or donor simply because that donor funded a PAC. California contributions are listed separately. <button type="button" className="inline-pol-btn" onClick={() => handleTabChange("california")}>California state records →</button>{" "}
                  <button type="button" className="inline-pol-btn" onClick={() => handleTabChange("openai")}>Explore OpenAI disclosures →</button>
                </div>
              </div>
            )}

            {tab === "anthropac" && (
              <div className="context-banner">
                <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Direct Contributions Accepted from AnthroPAC (C00946111):</strong> Federal
                  law (52 U.S.C. § 30118) bars direct corporate treasury donations to federal
                  candidates. Every politician listed below directly accepted contributions from{" "}
                  <strong>Anthropic PBC Political Action Committee</strong> (funded by voluntary
                  Anthropic employee contributions) to their principal campaign committee or
                  affiliated leadership PAC. Use <strong>Copy link</strong> on any card to share a
                  direct permalink (<code>ownedbyanthropic.com/p/…</code>).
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
                  <strong>Public First Action</strong> network. These filings do not establish that Anthropic funded any listed expenditure.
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
                    placeholder="Search name, state, donor, or FEC ID…"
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

                {tab === "combined" && (
                  <select
                    className="select-input"
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value as CombinedSourceFilter)}
                    aria-label="Filter by contribution source"
                  >
                    <option value="ALL">All federal disclosures</option>
                    <option value="DIRECT">Direct receipts only</option>
                    <option value="SUPPORT">AI-related PAC support</option>
                    <option value="OPPOSE">AI-related PAC opposition</option>
                    <option value="BROAD">MAGA Inc. outside spending</option>
                    <option value="BOTH">Both companies</option>
                    <option value="ANTHROPIC">Includes Anthropic</option>
                    <option value="OPENAI">Includes OpenAI</option>
                    <option value="PAC">Includes AnthroPAC</option>
                    <option value="EMP">Includes Employees</option>
                  </select>
                )}

                <select
                  className="select-input"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  aria-label="Sort results"
                >
                  <option value="amount_desc">Highest {tab === "combined" ? "direct receipts" : "amount"} first</option>
                  {tab === "combined" && <><option value="support_desc">Highest AI PAC support</option><option value="oppose_desc">Highest AI PAC opposition</option><option value="broad_desc">Highest MAGA Inc. IEs</option></>}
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
                    aria-label="Cards"
                    onClick={() => setViewMode("grid")}
                  >
                    <LayoutGrid size={14} />
                    Portraits
                  </button>
                  <button
                    type="button"
                    className={viewMode === "table" ? "active" : ""}
                    aria-label="Ledger"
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
                <strong>{tabPoliticians.length}</strong> disclosed politicians · {tab === "combined" ? "Filtered direct receipts:" : "Filtered subtotal:"}{" "}
                <strong className="mono">{formatCurrency(filteredTotal)}</strong>
              </span>
              {(query ||
                partyFilter !== "ALL" ||
                chamberFilter !== "ALL" ||
                stateFilter !== "ALL" ||
                sourceFilter !== "ALL") && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => {
                    setQuery("");
                    setPartyFilter("ALL");
                    setChamberFilter("ALL");
                    setStateFilter("ALL");
                    setSourceFilter("ALL");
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
                    <article
                      key={p.id}
                      role="button"
                      tabIndex={0}
                      className="pol-card"
                      onClick={() => openPolDossier(p)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openPolDossier(p);
                        }
                      }}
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
                            {tab === "combined" && p.anthropacDirect > 0 && p.employeeDirect > 0 && (
                              <span className="cat-pill cat-pac">PAC + Staff</span>
                            )}
                            {tab === "combined" && p.anthropacDirect > 0 && p.employeeDirect === 0 && (
                              <span className="cat-pill cat-pac">AnthroPAC</span>
                            )}
                            {tab === "combined" && p.anthropacDirect === 0 && p.employeeDonorCount > 0 && (
                              <span className="mini-pill">
                                {p.employeeDonorCount} staff donor{p.employeeDonorCount === 1 ? "" : "s"}
                              </span>
                            )}
                            {(tab === "combined" || isOpenai) && (p.openaiDirect ?? 0) > 0 && <span className="mini-pill">OpenAI personal</span>}
                            {tab === "combined" && aiSupport(p) > 0 && <span className="support-pill">Outside support</span>}
                            {tab === "combined" && aiOppose(p) > 0 && <span className="oppose-pill">Outside opposition</span>}
                            {tab === "combined" && broadTotal(p) > 0 && <span className="mini-pill">MAGA Inc. IEs</span>}
                            {tab === "anthropac" && p.anthropacLeadership > 0 && (
                              <span className="mini-pill">Incl. Leadership PAC</span>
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
                              {tab === "combined"
                                ? "Combined direct (both companies)"
                                : isOpenai ? "OpenAI personal receipts" : tab === "anthropac"
                                  ? "AnthroPAC Direct"
                                  : p.superPacSupport > 0 && p.superPacOppose === 0
                                    ? "Super PAC Support (IE)"
                                    : p.superPacOppose > 0 && p.superPacSupport === 0
                                      ? "Super PAC Oppose (IE)"
                                      : "Super PAC Combined (IE)"}
                            </div>
                            <div className="amount-figure">{tab === "combined" && amount === 0 ? "—" : formatCurrency(amount)}</div>
                            <div className="amount-sub">
                              {tab === "combined" && amount === 0 ? "No direct receipts recorded" : tab === "combined"
                                ? `AnthroPAC ${formatCurrency(p.anthropacDirect)} · Anthropic personal ${formatCurrency(p.employeeDirect)} · OpenAI personal ${formatCurrency(p.openaiDirect ?? 0)}`
                                : isOpenai ? `${p.openaiEmployeeDonorCount ?? 0} reported donor(s) · Latest: ${formatDate(p.latestDate)}` : tab === "anthropac" && p.employeeDirect > 0
                                  ? `+ ${formatCurrency(p.employeeDirect)} employee personal`
                                  : tab === "superpac" && p.employeeDirect > 0
                                    ? `+ ${formatCurrency(p.employeeDirect)} employee personal`
                                    : `Latest FEC filing: ${formatDate(p.latestDate)}`}
                            </div>
                          </div>
                          <div className="card-actions">
                            <CopyLinkButton
                              path={`/p/${p.slug}`}
                              label="Copy link"
                              ariaLabel={`Copy shareable disclosure link for ${p.name}`}
                            />
                            <span className="inspect-cue">
                              Filings
                              <ArrowUpRight size={14} />
                            </span>
                          </div>
                        </div>
                        {tab === "combined" && (aiSupport(p)>0 || aiOppose(p)>0 || broadTotal(p)>0) && <div className="linked-ie-card">
                          {aiSupport(p)>0 && <div><strong>AI PAC support (IE):</strong> {formatCurrency(aiSupport(p))}<small> · Public First {formatCurrency(p.superPacSupport)} / OpenAI-linked {formatCurrency(p.linkedPacSupport ?? 0)}</small></div>}
                          {aiOppose(p)>0 && <div><strong>AI PAC opposition (IE):</strong> {formatCurrency(aiOppose(p))}<small> · Public First {formatCurrency(p.superPacOppose)} / OpenAI-linked {formatCurrency(p.linkedPacOppose ?? 0)}</small></div>}
                          {broadTotal(p)>0 && <div><strong>MAGA Inc. (IE):</strong> Support {formatCurrency(p.broadPacSupport ?? 0)} · Oppose {formatCurrency(p.broadPacOppose ?? 0)}</div>}
                          <small>Outside spending, not campaign receipts.</small>
                        </div>}
                        {tab === "combined" ? (
                          <div
                            className="donor-stack-bar"
                            title={`AnthroPAC: ${formatCurrency(p.anthropacDirect)} · Anthropic Employees: ${formatCurrency(p.employeeDirect)} · OpenAI Employees: ${formatCurrency(p.openaiDirect ?? 0)}`}
                          >
                            {p.anthropacDirect > 0 && (
                              <div
                                className="seg-sp"
                                style={{
                                  width: `${Math.max(2, (p.anthropacDirect / maxTabAmount) * 100)}%`,
                                }}
                              />
                            )}
                            {p.employeeDirect > 0 && (
                              <div
                                className="seg-cand"
                                style={{
                                  width: `${Math.max(2, (p.employeeDirect / maxTabAmount) * 100)}%`,
                                }}
                              />
                            )}
                            {(p.openaiDirect ?? 0) > 0 && <div className="seg-pac" style={{width: `${Math.max(2, ((p.openaiDirect ?? 0) / maxTabAmount) * 100)}%`}} />}
                          </div>
                        ) : (
                          <div className="amount-bar" aria-hidden="true">
                            <div className="amount-bar-fill" style={{ width: `${barPct}%` }} />
                          </div>
                        )}
                      </div>
                    </article>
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
                        {tab === "combined"
                          ? "Combined Total"
                          : isOpenai ? "OpenAI personal" : tab === "anthropac"
                            ? "AnthroPAC Total"
                            : "Super PAC Total"}
                      </th>
                      <th className="num">
                        {tab === "combined"
                          ? "AnthroPAC"
                          : isOpenai ? "Anthropic-linked" : tab === "anthropac"
                            ? "Campaign / Leadership"
                            : "Support / Oppose"}
                      </th>
                      <th className="num">
                        {tab === "combined"
                          ? "Anthropic personal"
                          : isOpenai ? "OpenAI donors" : tab === "anthropac"
                            ? "Employee Personal"
                            : "AnthroPAC Direct"}
                      </th>
                      {tab === "combined" && <><th className="num">OpenAI personal</th><th className="num">AI PAC support (IE)</th><th className="num">AI PAC oppose (IE)</th><th className="num">MAGA Inc. support / oppose (IE)</th></>}
                      <th>Latest Filing</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPoliticians.map((p) => {
                      const rank = tabRankMap.get(p.id) || 0;
                      const amt = getTabAmount(p, tab);
                      return (
                        <tr key={p.id} onClick={() => openPolDossier(p)}>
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
                            {tab === "combined"
                              ? p.anthropacDirect > 0
                                ? formatCurrency(p.anthropacDirect)
                                : "—"
                              : isOpenai ? formatCurrency(p.directCombined) : tab === "anthropac"
                                ? `${formatCurrency(p.anthropacPrincipal)} / ${formatCurrency(p.anthropacLeadership)}`
                                : `S: ${formatCurrency(p.superPacSupport, true)} · O: ${formatCurrency(p.superPacOppose, true)}`}
                          </td>
                          <td className="num mono" style={{ color: "var(--ink-secondary)" }}>
                            {tab === "combined"
                              ? p.employeeDirect > 0
                                ? formatCurrency(p.employeeDirect)
                                : "—"
                              : isOpenai ? p.openaiEmployeeDonorCount ?? 0 : tab === "anthropac"
                                ? p.employeeDirect > 0
                                  ? formatCurrency(p.employeeDirect)
                                  : "—"
                                : p.anthropacDirect > 0
                                  ? formatCurrency(p.anthropacDirect)
                                  : "—"}
                          </td>
                          {tab === "combined" && <><td className="num mono">{formatCurrency(p.openaiDirect ?? 0)}</td><td className="num mono">{formatCurrency(aiSupport(p))}</td><td className="num mono">{formatCurrency(aiOppose(p))}</td><td className="num mono">{formatCurrency(p.broadPacSupport ?? 0)} / {formatCurrency(p.broadPacOppose ?? 0)}</td></>}
                          <td className="mono" style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                            {formatDate(p.latestDate)}
                          </td>
                          <td>
                            <CopyLinkButton
                              path={`/p/${p.slug}`}
                              variant="icon"
                              ariaLabel={`Copy shareable disclosure link for ${p.name}`}
                            />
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
            Anthropic PBC, OpenAI, the Federal Election Commission, or any political committee. All figures
            are compiled directly from official{" "}
            <a
              href="https://www.fec.gov/data/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "underline" }}
            >
              FEC.gov
            </a>{" "}
            2025–2026 disclosure records (Anthropic bulk data vintage {meta.fecBulkDate}; OpenAI API snapshot {oa?.retrievedAt}). Campaign
            contributions and independent expenditures are legally distinct and separated throughout
            this registry.
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontFamily: "var(--font-mono)", fontSize: 12 }}>
            <a href="/committee-report" referrerPolicy="no-referrer">Committee report</a>
            <a href="/committee-report?privacy=1#privacy" referrerPolicy="no-referrer">Privacy</a>
            <a href="/data/disclosures.json" download>
              JSON Dataset
            </a>
            <a href="/data/combined-direct.csv" download>Combined Direct CSV</a>
            <a href="/data/all-candidate-disclosures.csv" download>All candidate disclosures CSV</a>
            <a href="/data/anthropac-direct.csv" download>
              AnthroPAC CSV
            </a>
            <a href="/data/top-employee-donors.csv" download>
              Employee Donors CSV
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

      <DonorDossier
        donor={selectedDonor}
        onClose={closeDossier}
        onSelectPoliticianBySlug={handleSelectPoliticianBySlug}
      />
    </>
  );
}
