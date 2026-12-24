import { useEffect, useState } from "react";
import { ExternalLink, FileText, X } from "lucide-react";
import type { Politician, Transaction } from "../types";
import {
  formatCurrency,
  formatDate,
  formatPartyLabel,
  formatRoleLabel,
} from "../utils";
import { Portrait } from "./Portrait";
import { CopyLinkButton } from "./CopyLinkButton";

interface PoliticianDossierProps {
  politician: Politician | null;
  initialChannel?: "all" | "anthropac" | "employee" | "openai_employee" | "superpac" | "linked_ie" | "broad_ie";
  onClose: () => void;
}

export function PoliticianDossier({
  politician,
  initialChannel = "all",
  onClose,
}: PoliticianDossierProps) {
  const [channelFilter, setChannelFilter] = useState<
    "all" | "anthropac" | "employee" | "openai_employee" | "superpac" | "linked_ie" | "broad_ie"
  >(initialChannel);

  useEffect(() => {
    setChannelFilter(initialChannel);
  }, [politician?.id, initialChannel]);

  useEffect(() => {
    if (!politician) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [politician, onClose]);

  if (!politician) return null;

  const filteredTxns = politician.transactions.filter((t) =>
    channelFilter === "all" ? true : t.channel === channelFilter,
  );

  const primaryFecId = politician.fecIds[0];

  const renderTxnDetail = (t: Transaction) => {
    if (t.channel === "anthropac") {
      return (
        <>
          <div className="txn-title">
            {t.recipientCommitteeName}
            <span className="mini-pill" style={{ marginLeft: 8 }}>
              {t.subChannel}
            </span>
          </div>
          <div className="txn-sub">
            From <strong>AnthroPAC (C00946111)</strong> · {formatDate(t.date)} ·
            FEC Type <span className="mono">{t.transactionType}</span> · Report{" "}
            <span className="mono">{t.reportType}</span>
            {t.amount < 0 ? " · Refund / Void Adjustment" : ""}
          </div>
        </>
      );
    }
    if (t.channel === "employee" || t.channel === "openai_employee") {
      return (
        <>
          <div className="txn-title">
            {t.donorName || "Individual Donor"}
            <span className="mini-pill" style={{ marginLeft: 8 }}>
              {t.channel === "openai_employee" ? "OpenAI personal contribution" : "Anthropic personal contribution"}
            </span>
          </div>
          <div className="txn-sub">
            Employer: <strong>{t.donorEmployer}</strong>
            {t.donorOccupation ? ` (${t.donorOccupation})` : ""} →{" "}
            {t.recipientCommitteeName} · {formatDate(t.date)}
          </div>
        </>
      );
    }
    return (
      <>
        <div className="txn-title">
          {t.sourceCommitteeName}
          <span
            className={
              t.supportOppose === "support" ? "support-pill" : "oppose-pill"
            }
            style={{ marginLeft: 8 }}
          >
            {t.transactionType === "Adjustment"
              ? "Vendor refund"
              : t.supportOppose === "support"
                ? "IE Support (Uncoordinated)"
                : "IE Oppose (Uncoordinated)"}
          </span>
        </div>
        <div className="txn-sub">
          Vendor: {t.payee || "Disclosed Vendor"}
          {t.purpose ? ` · ${t.purpose}` : ""} · {formatDate(t.date)} ·{" "}
          <span className="mono">{t.reportType}</span>
        </div>
      </>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dossier-drawer">
        <div className="dossier-header">
          <div className="dossier-person">
            <Portrait
              src={politician.photoUrl}
              name={politician.name}
              size="dossier"
            />
            <div>
              <h2 id="dossier-heading" className="dossier-title">
                {politician.name}
              </h2>
              <p className="pol-role" style={{ marginBottom: 8 }}>
                {formatRoleLabel(politician)}
              </p>
              <div className="badge-row">
                <span className={`party-pill party-${politician.party}`}>
                  {formatPartyLabel(politician.party)}
                </span>
                {politician.bioguide && (
                  <span className="mini-pill">
                    Bioguide: {politician.bioguide}
                  </span>
                )}
                {primaryFecId && (
                  <span className="mini-pill">FEC: {primaryFecId}</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="dossier-close"
            onClick={onClose}
            aria-label="Close disclosure dossier"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dossier-body">
          <CopyLinkButton
            path={`/p/${politician.slug}`}
            variant="banner"
            ariaLabel={`Copy shareable disclosure link for ${politician.name}`}
          />

          <div className="dossier-metrics dossier-metrics-4">
            <div className="dossier-metric">
              <div className="dossier-metric-label">Combined Direct</div>
              <div
                className="dossier-metric-val"
                style={{
                  color:
                    politician.directCombined + (politician.openaiDirect ?? 0) > 0
                      ? "var(--accent)"
                      : "var(--ink-muted)",
                }}
              >
                {formatCurrency(politician.directCombined + (politician.openaiDirect ?? 0))}
              </div>
              <div className="dossier-metric-note">
                AnthroPAC + Anthropic and OpenAI personal receipts
              </div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">AnthroPAC Direct</div>
              <div className="dossier-metric-val">
                {formatCurrency(politician.anthropacDirect)}
              </div>
              <div className="dossier-metric-note">
                Campaign: {formatCurrency(politician.anthropacPrincipal)} ·
                Leadership PAC: {formatCurrency(politician.anthropacLeadership)}
              </div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">Anthropic Personal</div>
              <div className="dossier-metric-val">
                {formatCurrency(politician.employeeDirect)}
              </div>
              <div className="dossier-metric-note">
                {politician.employeeDonorCount > 0
                  ? `${politician.employeeDonorCount} personal donor${politician.employeeDonorCount === 1 ? "" : "s"} (not corporate)`
                  : "No itemized employee gifts"}
              </div>
            </div>

            <div className="dossier-metric">
              <div className="dossier-metric-label">OpenAI Personal</div>
              <div className="dossier-metric-val">{formatCurrency(politician.openaiDirect ?? 0)}</div>
              <div className="dossier-metric-note">{politician.openaiEmployeeDonorCount ?? 0} reported donor(s); not corporate</div>
            </div>
            <div className="dossier-metric">
              <div className="dossier-metric-label">Super PAC IEs</div>
              <div className="dossier-metric-val">
                {formatCurrency(politician.superPacTotal)}
              </div>
              <div className="dossier-metric-note">
                {politician.superPacTotal > 0
                  ? `Support: ${formatCurrency(politician.superPacSupport, true)} · Oppose: ${formatCurrency(politician.superPacOppose, true)}`
                  : "No Public First IE spending"}
              </div>
            </div>
          </div>

          {((politician.linkedPacSupport ?? 0) > 0 || (politician.linkedPacOppose ?? 0) > 0 || (politician.broadPacSupport ?? 0) > 0 || (politician.broadPacOppose ?? 0) > 0) && (
            <div className="context-banner" style={{marginBottom:18}}><div>
              <strong>Outside spending — not received by this campaign.</strong>
              <div>OpenAI-linked AI PACs: support {formatCurrency(politician.linkedPacSupport ?? 0)} · opposition {formatCurrency(politician.linkedPacOppose ?? 0)}</div>
              <div>MAGA Inc. (broader executive-donor connection): support {formatCurrency(politician.broadPacSupport ?? 0)} · opposition {formatCurrency(politician.broadPacOppose ?? 0)}</div>
              <small>Not attributable to a particular company or donor. Select a channel below to review the individual notices.</small>
            </div></div>
          )}
          <div className="ext-links">
            {primaryFecId && (
              <a
                className="ext-link-pill"
                href={`https://www.fec.gov/data/candidate/${primaryFecId}/`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText size={13} />
                FEC.gov Candidate Filing
                <ExternalLink size={12} />
              </a>
            )}
            {politician.bioguide && (
              <a
                className="ext-link-pill"
                href={`https://www.congress.gov/member/${politician.bioguide}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Congress.gov Profile
                <ExternalLink size={12} />
              </a>
            )}
            {politician.opensecrets && (
              <a
                className="ext-link-pill"
                href={`https://www.opensecrets.org/members-of-congress/summary?cid=${politician.opensecrets}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenSecrets Profile
                <ExternalLink size={12} />
              </a>
            )}
          </div>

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
              Itemized FEC Disclosures ({filteredTxns.length})
            </h3>
            <div className="segmented" role="group" aria-label="Filter filings by channel">
              {(
                [
                  ["all", "All"],
                  ["anthropac", "AnthroPAC"],
                  ["employee", "Anthropic personal"],
                  ["openai_employee", "OpenAI personal"],
                  ["superpac", "Public First IEs"],
                  ["linked_ie", "OpenAI-linked AI PAC IEs"],
                  ["broad_ie", "MAGA Inc. IEs"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={channelFilter === key ? "active" : ""}
                  onClick={() => setChannelFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTxns.length === 0 ? (
            <div className="empty-state" style={{ padding: "28px 16px" }}>
              No itemized FEC filings in this channel for {politician.name}.
            </div>
          ) : (
            <div className="txn-list">
              {filteredTxns.map((t, idx) => (
                <div
                  key={`${t.fileNumber}-${t.imageNumber}-${t.date}-${t.amount}-${idx}`}
                  className="txn-row"
                >
                  <div className="txn-meta">{renderTxnDetail(t)}</div>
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
