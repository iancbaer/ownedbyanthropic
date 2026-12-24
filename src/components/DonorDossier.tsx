import { useEffect, useState } from "react";
import { ArrowUpRight, ExternalLink, MapPin, X } from "lucide-react";
import type { DonorTransaction, EmployeeDonor } from "../types";
import { formatCurrency, formatDate, getInitials } from "../utils";
import { CopyLinkButton } from "./CopyLinkButton";

interface DonorDossierProps {
  donor: EmployeeDonor | null;
  onClose: () => void;
  onSelectPoliticianBySlug: (slug: string) => void;
}

export function DonorDossier({
  donor,
  onClose,
  onSelectPoliticianBySlug,
}: DonorDossierProps) {
  const [catFilter, setCatFilter] = useState<
    "all" | "Candidate" | "Super PAC" | "Party / JFC" | "AnthroPAC"
  >("all");

  useEffect(() => {
    setCatFilter("all");
  }, [donor?.id]);

  useEffect(() => {
    if (!donor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [donor, onClose]);

  if (!donor) return null;

  const filteredTxns = donor.transactions.filter((t) =>
    catFilter === "all" ? true : t.category === catFilter,
  );

  const badgeClass = (cat: DonorTransaction["category"]) => {
    if (cat === "Candidate") return "cat-pill cat-cand";
    if (cat === "Super PAC") return "cat-pill cat-sp";
    if (cat === "AnthroPAC") return "cat-pill cat-pac";
    return "cat-pill cat-party";
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donor-dossier-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dossier-drawer">
        <div className="dossier-header">
          <div className="dossier-person">
            <div className="donor-avatar-lg" aria-hidden="true">
              {getInitials(donor.name)}
            </div>
            <div>
              <h2 id="donor-dossier-heading" className="dossier-title">
                {donor.name}
              </h2>
              <p className="pol-role" style={{ marginBottom: 8 }}>
                {donor.occupation} · {donor.employer}
              </p>
              <div className="badge-row">
                {donor.location && (
                  <span className="mini-pill" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <MapPin size={11} />
                    {donor.location}
                  </span>
                )}
                <span className="mini-pill">
                  {donor.txnCount} FEC filing{donor.txnCount === 1 ? "" : "s"}
                </span>
                {donor.candidatesCount > 0 && (
                  <span className="mini-pill">
                    {donor.candidatesCount} federal candidate{donor.candidatesCount === 1 ? "" : "s"}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="dossier-close"
            onClick={onClose}
            aria-label="Close employee donor dossier"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dossier-body">
          <CopyLinkButton
            path={`/d/${donor.slug}`}
            variant="banner"
            ariaLabel={`Copy shareable disclosure link for ${donor.name}`}
          />

          <div className="dossier-metrics dossier-metrics-4">
            <div className="dossier-metric">
              <div className="dossier-metric-label">Total Disclosed</div>
              <div className="dossier-metric-val" style={{ color: "var(--accent)" }}>
                {formatCurrency(donor.total)}
              </div>
              <div className="dossier-metric-note">FEC 2025–2026 Schedule A</div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">To Candidates</div>
              <div className="dossier-metric-val">
                {formatCurrency(donor.toCandidates)}
              </div>
              <div className="dossier-metric-note">
                {donor.candidatesCount} candidate{donor.candidatesCount === 1 ? "" : "s"}
              </div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">Super PACs</div>
              <div className="dossier-metric-val">
                {formatCurrency(donor.toSuperPacs)}
              </div>
              <div className="dossier-metric-note">Outside spending groups</div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">Party / JFC &amp; PAC</div>
              <div className="dossier-metric-val">
                {formatCurrency(donor.toPartyJfc + donor.toAnthroPac)}
              </div>
              <div className="dossier-metric-note">
                {donor.company === "OpenAI" ? "Other reported committees" : `AnthroPAC: ${formatCurrency(donor.toAnthroPac)}`}
              </div>
            </div>
          </div>

          {donor.topRecipients.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <h3 className="section-heading">Top Disclosed Recipients</h3>
              <div className="recipient-pills">
                {donor.topRecipients.map((rec) =>
                  rec.politicianSlug ? (
                    <button
                      key={`${rec.committeeId}-${rec.name}`}
                      type="button"
                      className="recipient-chip recipient-chip-link"
                      onClick={() => onSelectPoliticianBySlug(rec.politicianSlug!)}
                    >
                      <span className={badgeClass(rec.category)}>{rec.category}</span>
                      <strong>{rec.name}</strong>
                      <span className="mono">{formatCurrency(rec.amount)}</span>
                      <ArrowUpRight size={12} />
                    </button>
                  ) : (
                    <a
                      key={`${rec.committeeId}-${rec.name}`}
                      href={`https://www.fec.gov/data/committee/${rec.committeeId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="recipient-chip recipient-chip-link"
                    >
                      <span className={badgeClass(rec.category)}>{rec.category}</span>
                      <strong>{rec.name}</strong>
                      <span className="mono">{formatCurrency(rec.amount)}</span>
                      <ExternalLink size={11} />
                    </a>
                  ),
                )}
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 14,
            }}
          >
            <h3 className="section-heading" style={{ margin: 0 }}>
              Itemized FEC Schedule A Filings ({filteredTxns.length})
            </h3>
            <div className="segmented" role="group" aria-label="Filter filings by category">
              {(
                [
                  ["all", "All"],
                  ["Candidate", "Candidates"],
                  ["Super PAC", "Super PACs"],
                  ["Party / JFC", "Party/JFC"],
                  ...(donor.company === "OpenAI" ? [] : [["AnthroPAC", "AnthroPAC"]] as const),
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={catFilter === key ? "active" : ""}
                  onClick={() => setCatFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTxns.length === 0 ? (
            <div className="empty-state" style={{ padding: "28px 16px" }}>
              No itemized FEC filings in this category for {donor.name}.
            </div>
          ) : (
            <div className="txn-list">
              {filteredTxns.map((t, idx) => (
                <div
                  key={`${t.fileNumber}-${t.imageNumber}-${t.date}-${t.amount}-${idx}`}
                  className="txn-row"
                >
                  <div className="txn-meta">
                    <div className="txn-title">
                      {t.politicianSlug ? (
                        <button
                          type="button"
                          className="inline-pol-btn"
                          onClick={() => onSelectPoliticianBySlug(t.politicianSlug!)}
                        >
                          {t.recipientName}
                          <ArrowUpRight size={13} />
                        </button>
                      ) : (
                        t.recipientName
                      )}
                      <span className={badgeClass(t.category)} style={{ marginLeft: 8 }}>
                        {t.category}
                      </span>
                    </div>
                    <div className="txn-sub">
                      Committee: <strong>{t.recipientCommitteeName}</strong> (
                      <span className="mono">{t.recipientCommitteeId}</span>) ·{" "}
                      {formatDate(t.date)} · Report{" "}
                      <span className="mono">{t.reportType}</span>
                    </div>
                  </div>
                  <div className="txn-right">
                    <span
                      className={`txn-amount ${t.amount < 0 ? "negative" : ""}`}
                    >
                      {formatCurrency(t.amount)}
                    </span>
                    <a
                      className="fec-link"
                      href={t.fecPdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      FEC filing
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
