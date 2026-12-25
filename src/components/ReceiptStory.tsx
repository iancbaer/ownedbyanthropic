import { ExternalLink } from "lucide-react";
import type { Politician, Transaction } from "../types";
import { formatCurrency, formatDate } from "../utils";
import "../receipt-story.css";

const CAMPAIGN = "Principal Campaign Committee";
const LIMIT = 6;

function describe(t: Transaction) {
  if (t.channel === "superpac") {
    if (t.amount < 0) return "Outside spending · vendor refund";
    return t.supportOppose === "oppose" ? "Outside spending against" : "Outside spending in support";
  }
  if (t.channel === "employee") {
    return t.amount < 0 ? "Personal gift adjustment" : "Personal gift to campaign";
  }
  const recipient = t.subChannel === CAMPAIGN ? "campaign" : t.subChannel;
  if (t.amount < 0) {
    const kind = t.recipientCommitteeName?.startsWith("VOID") ? "void" : "adjustment";
    return `AnthroPAC ${kind} · ${recipient}`;
  }
  return `AnthroPAC to ${recipient}`;
}

// Use individual filings, never a date subtotal linked to just one of its records.
function highlights(rows: Transaction[]) {
  const chronological = [...rows].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  if (rows.length <= LIMIT) return chronological;
  const selected = new Set<Transaction>();
  function add(row?: Transaction) {
    if (row && selected.size < LIMIT) selected.add(row);
  }
  const byAmount = [...chronological].sort((a, b) => b.amount - a.amount);
  // Retain corrections and PAC activity even when larger independent expenses dominate.
  chronological.filter((r) => r.amount < 0 || r.channel === "anthropac").forEach(add);
  add(chronological[0]);
  add(chronological.filter((r) => r.date).at(-1));
  add(chronological.find((r) => !r.date));
  add(byAmount.find((r) => r.channel === "employee"));
  add(byAmount.find((r) => r.supportOppose === "support"));
  add(byAmount.find((r) => r.supportOppose === "oppose"));
  byAmount.forEach(add);
  return chronological.filter((r) => selected.has(r));
}

function narrative(p: Politician) {
  const parts: string[] = [];
  const pac = p.transactions.filter((r) => r.channel === "anthropac");
  const linked = pac.find((r) => r.subChannel !== CAMPAIGN && r.amount > 0);
  const personal = p.transactions.filter((r) => r.channel === "employee");
  const outside = p.transactions.filter((r) => r.channel === "superpac");
  if (p.anthropacPrincipal) {
    const adjusted = pac.some((r) => r.subChannel === CAMPAIGN && r.amount < 0);
    parts.push(
      `AnthroPAC contributed ${formatCurrency(p.anthropacPrincipal)} to the principal campaign committee for ${p.name}${adjusted ? " after adjustments" : ""}.`,
    );
  } else if (pac.some((r) => r.subChannel === CAMPAIGN && r.amount < 0)) {
    parts.push(
      `After adjustments, AnthroPAC contributions to the principal campaign committee for ${p.name} netted to $0.`,
    );
  }
  if (linked && p.anthropacLeadership) {
    const kind =
      linked.subChannel === "Leadership PAC" ? "leadership PAC" : "joint fundraising committee";
    const recipient = `${linked.recipientCommitteeName}, a ${kind} linked to ${p.name}`;
    const adjusted = pac.some((r) => r.subChannel !== CAMPAIGN && r.amount < 0);
    parts.push(
      `${recipient}, received ${formatCurrency(p.anthropacLeadership)} from AnthroPAC${adjusted ? " after adjustments" : ""}. This committee is separate from the campaign.`,
    );
  }
  if (personal.length) {
    const n = p.employeeDonorCount;
    const donors = n === 1 ? "one donor" : `${n} donors`;
    const subject = parts.length ? "The campaign" : `The campaign for ${p.name}`;
    const net = personal.some((r) => r.amount < 0) ? "net " : "";
    parts.push(
      `${subject} reported ${formatCurrency(p.employeeDirect)} in ${net}personal contributions from ${donors} who listed Anthropic as their employer.`,
    );
    if (personal.length > LIMIT) {
      const daily = new Map<string, number>();
      for (const t of personal) {
        if (t.date) daily.set(t.date, (daily.get(t.date) ?? 0) + Math.round(t.amount * 100));
      }
      const peak = [...daily.entries()].sort((a, b) => b[1] - a[1])[0];
      if (peak && daily.size > 1 && peak[1] > 0) {
        parts.push(
          `The largest daily total for those gifts was ${formatCurrency(peak[1] / 100)} on ${formatDate(peak[0])}.`,
        );
      }
    }
    if (!pac.length) parts.push("These records show no AnthroPAC contribution.");
  }
  if (outside.length) {
    const sources = [...new Set(outside.map((t) => t.sourceCommitteeName).filter(Boolean))].join(
      " and ",
    );
    const positions = [
      p.superPacSupport && `${formatCurrency(p.superPacSupport)} in support of`,
      p.superPacOppose && `${formatCurrency(p.superPacOppose)} opposing`,
    ]
      .filter(Boolean)
      .join(" and ");
    if (positions) {
      parts.push(
        `${sources || "Outside committees"} reported independent spending of ${positions} ${p.name}.`,
      );
    }
    if (pac.length || personal.length) {
      parts.push("The campaign total excludes this outside spending.");
    } else {
      parts.push(
        "These records cover only independent spending. None of that money went to the campaign.",
      );
    }
  }
  return parts.join(" ");
}

export function ReceiptStory({ politician }: { politician: Politician }) {
  const count = politician.transactions.length;
  if (!count) return null;
  const entries = highlights(politician.transactions);
  const partial = entries.length < count;
  return (
    <section className="receipt-story" aria-label="Federal filing summary">
      <h3>What the filings show</h3>
      <p>{narrative(politician)}</p>
      <div className="receipt-story-heading">
        <h4>Filing timeline</h4>
        <span>
          {partial
            ? `${entries.length} selected from ${count} entries`
            : `${count} ${count === 1 ? "entry" : "entries"}`}
        </span>
      </div>
      <ol role="list" aria-label="FEC records in transaction date order">
        {entries.map((t, i) => {
          const date = t.date ? formatDate(t.date) : "Undated";
          const label = describe(t);
          const amount = formatCurrency(t.amount);
          return (
            <li key={`${t.fileNumber}-${t.imageNumber}-${i}`}>
              {t.date ? <time dateTime={t.date}>{date}</time> : <span>{date}</span>}
              <span className="receipt-story-kind">{label}</span>
              <strong className={t.amount < 0 ? "receipt-story-minus" : undefined}>{amount}</strong>
              <a
                href={t.fecPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open FEC filing ${t.fileNumber} for ${label}, ${amount}, ${date} (new tab)`}
              >
                FEC filing <ExternalLink size={12} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ol>
      {partial && (
        <p className="receipt-story-note">
          The timeline highlights selected transactions. Totals include all entries and adjustments.
        </p>
      )}
    </section>
  );
}
