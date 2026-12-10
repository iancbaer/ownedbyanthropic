import type { PartyCode, Politician } from "./types";

export function formatCurrency(amount: number, compact = false): string {
  if (compact) {
    const abs = Math.abs(amount);
    if (abs >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 100_000) {
      return `$${Math.round(amount / 1_000).toLocaleString("en-US")}K`;
    }
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDate(iso: string): string {
  if (!iso || iso.length < 10) return iso || "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const mIdx = Number(m) - 1;
  if (mIdx < 0 || mIdx > 11) return iso;
  return `${months[mIdx]} ${Number(d)}, ${y}`;
}

export function formatPartyLabel(party: PartyCode): string {
  switch (party) {
    case "DEM":
      return "Democrat";
    case "REP":
      return "Republican";
    case "IND":
      return "Independent";
    default:
      return "Other";
  }
}

export function formatPartyShort(party: PartyCode): string {
  switch (party) {
    case "DEM":
      return "D";
    case "REP":
      return "R";
    case "IND":
      return "I";
    default:
      return "O";
  }
}

export function formatRoleLabel(p: Politician): string {
  const loc =
    p.office === "H" && p.district && p.district !== "00"
      ? `${p.state}\u2011${p.district}`
      : p.state || "US";
  if (p.incumbent) {
    return `${p.office === "S" ? "Sen." : "Rep."} · ${loc}`;
  }
  if (p.formerMember) {
    return `Former Member · ${loc}`;
  }
  return `${p.office === "S" ? "Senate" : "House"} Candidate · ${loc}`;
}

export function getInitials(name: string): string {
  const parts = name
    .replace(/\b(Jr\.|Sr\.|II|III|IV)\b/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
