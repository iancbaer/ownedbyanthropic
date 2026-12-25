import type { DisclosureDataset, PartyCaucusCommittee } from "../src/types";

const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
const escapeText = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const sum = (rows: PartyCaucusCommittee[], party?: string) =>
  rows.reduce((n, c) => n + (!party || c.party === party ? c.total : 0), 0);

function subtotal(label: string, rows: PartyCaucusCommittee[]) {
  return `<tr><th scope="row">${escapeText(label)}</th><td>${money(sum(rows, "DEM"))}</td>
    <td>${money(sum(rows, "REP"))}</td><td>${money(sum(rows))}</td></tr>`;
}

function filingRows(rows: PartyCaucusCommittee[]) {
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return rows
    .flatMap((c) => c.transactions.map((t) => ({ c, t })))
    .sort((a, b) => a.t.date.localeCompare(b.t.date) || a.c.name.localeCompare(b.c.name))
    .map(({ c, t }) => {
      const recipient = `https://www.fec.gov/data/committee/${encodeURIComponent(c.id)}/?cycle=2026`;
      const filing = t.fecPdfUrl.startsWith("https://docquery.fec.gov/")
        ? t.fecPdfUrl
        : "https://www.fec.gov/data/committee/C00946111/?cycle=2026#filings";
      const name = escapeText(c.name);
      const stamp = date.format(new Date(t.date));
      return `<tr data-cents="${Math.round(t.amount * 100)}">
        <th scope="row"><a href="${recipient}">${name}</a>
          <span class="detail">${escapeText(c.id)} · ${escapeText(c.party)} · ${escapeText(c.category)}</span></th>
        <td><time datetime="${escapeText(t.date)}">${stamp}</time></td>
        <td><a href="${escapeText(filing)}" aria-label="FEC filing ${escapeText(t.fileNumber)} for ${name}, ${stamp}">${escapeText(t.fileNumber)}</a></td>
        <td>${money(t.amount)}</td></tr>`;
    })
    .join("");
}

export async function committeeReport(request: Request, env: Env) {
  const url = new URL(request.url);
  const source = await env.ASSETS.fetch(new Request(new URL("/data/disclosures.json", url)));
  if (!source.ok) return new Response("Report unavailable", { status: 503 });
  const { partyCaucusCommittees: rows, meta } = await source.json<DisclosureDataset>();
  const total = sum(rows);
  const national = rows.filter((c) => c.category === "National Party Committee");
  const caucus = rows.filter((c) => c.category === "Congressional Caucus PAC");
  const joint = rows.filter((c) => c.category === "Joint Fundraising Committee");
  const other = rows.filter((c) => !national.includes(c) && !caucus.includes(c) && !joint.includes(c));
  const share = (amount: number, base: number) =>
    base ? ((100 * amount) / base).toFixed(1) + "%" : "0%";
  const linked = meta.summary.anthropacPoliticiansTotal;
  // Keep ads out of previews, opt-outs, tagged URLs and unknown jurisdictions.
  const eligible =
    url.origin === "https://ownedbyanthropic.com" &&
    !url.search &&
    request.cf?.country === "US" &&
    request.headers.get("Sec-GPC") !== "1" &&
    !request.headers
      .get("Cookie")
      ?.split(";")
      .some((c) => c.trim() === "noads=1");
  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<link rel="canonical" href="https://ownedbyanthropic.com/committee-report">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<title>AnthroPAC party and caucus spending | Owned by Anthropic</title>
<meta name="description" content="Check ${money(total)} in AnthroPAC contributions by committee, date and party against the original Federal Election Commission filings.">
<style>
*{box-sizing:border-box}
body{max-width:970px;margin:auto;padding:0 5% 48px;background:#f6f3ec;color:#151412;font:16px/1.6 system-ui,sans-serif}
a{color:#993e1e;text-decoration-thickness:1px;text-underline-offset:3px}
a:hover{color:#151412} :focus-visible{outline:3px solid #a5421f;outline-offset:4px}
nav{display:flex;align-items:center;gap:10px 24px;flex-wrap:wrap;font-size:14px}
nav:first-of-type{padding:20px 0;border-bottom:2px solid #151412}
.brand{font:bold 22px Georgia,serif;color:#151412;text-decoration:none;margin-right:auto}
h1,h2{font-family:Georgia,serif;line-height:1.1;letter-spacing:-.025em;text-wrap:balance}
h1{font-size:clamp(33px,5vw,52px);margin:12px 0 18px}
h2{font-size:clamp(24px,3vw,32px);margin:32px 0 12px}
header{padding-top:36px}
.eyebrow,aside{font:600 12px/1.5 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#993e1e}
.lede{font:21px/1.45 Georgia,serif;max-width:65ch;margin:0 0 12px}
p{max-width:76ch;margin:12px 0}
.stamp,.detail,.hint,output{color:#575047;font-size:14px}
.detail{display:block;font-size:12px;font-weight:400;margin-top:3px}
table{width:100%;border-collapse:collapse;font-size:15px;line-height:1.35;font-variant-numeric:tabular-nums;margin:18px 0}
td,th{padding:12px 8px;border-bottom:1px solid #d5cec2;text-align:right}
th:first-child{text-align:left}th{font-weight:550}
thead th{font-size:13px;font-weight:650;border-block:1px solid #93897b;background:#ebe5d9}
tfoot th,tfoot td{border-top:2px solid #8d806d;font-weight:bold}
td:last-child{font-weight:650}
.ledger{border-top:2px solid #c2522b;margin-top:32px}
#entries td{white-space:nowrap}
#entries a{font-weight:600}
form{margin:20px 0 10px}
label{display:block;font-size:14px;font-weight:600;margin-bottom:4px}
input,button{font:inherit;border:1px solid #948875;border-radius:5px;padding:9px 12px}
input{background:#fffefa;width:min(100%,440px);color:#151412}
button{cursor:pointer;color:#fff;background:#993e1e;border-color:#993e1e}
output{display:block;margin-top:8px}
aside{text-align:center;color:#575047;margin:36px 0}aside:has([data-ad-status="unfilled"]){display:none}
footer{border-top:1px solid #b9af9f;margin-top:32px;padding-top:24px;font-size:14px}
footer p{max-width:88ch}
@media(max-width:640px){
  nav{gap:8px 16px}.brand{width:100%}header{padding-top:24px}
  .summary{font-size:13px}.summary th,.summary td{padding:10px 3px}.summary th{font-size:12px}
  .summary thead th{font-size:11px}
  #entries thead{position:absolute;clip-path:inset(50%);height:1px;width:1px;overflow:hidden}
  #entries tr:not([hidden]){display:grid;grid-template-columns:auto 1fr auto;align-items:baseline;border-top:1px solid #b9af9f;padding:14px 0;gap:8px}
  #entries th,#entries td{padding:0;border:0;text-align:left}
  #entries th{grid-column:1/-1}
  #entries td{font-size:14px}#entries td:nth-child(3) a::before{content:"FEC "}
  #entries td:last-child{text-align:right}
}
@page{size:letter portrait;margin:.58in}
@media print{
  body{max-width:none;padding:0;background:white;color:black;font:10pt/1.35 Arial,sans-serif}
  nav,form,aside,#choice{display:none!important}
  header{padding:0}h1{font-size:26pt}h2{font-size:17pt;margin:18pt 0 8pt}
  .lede{font-size:14pt}.stamp,.hint,.eyebrow{font-size:9pt}
  p{max-width:none;margin:7pt 0}a{color:inherit;text-decoration:none}
  .ledger{break-before:page;margin:0}#entries tr[hidden]{display:table-row}
  table{margin:7pt 0;font-size:9pt}thead{display:table-header-group}thead th{font-size:9pt}
  th,td{padding:4pt}tr,h2{break-inside:avoid}h2{break-after:avoid}
  .detail{font-size:8pt;margin:0}footer{font-size:8pt;margin-top:10pt;padding-top:7pt}footer p{max-width:none;margin:4pt 0}
}
</style></head><body>
<nav aria-label="Site"><a class="brand" href="/">Owned by Anthropic</a>
<a href="/methodology">Methodology</a><a href="/updates">Updates</a><a href="/contact">Contact</a></nav>
<main>
<header>
<div class="eyebrow">Committee report · ${escapeText(meta.cycle)} federal cycle</div>
<h1>Where AnthroPAC sent ${money(total)} in party and caucus contributions</h1>
<p class="lede">Of the ${rows.length} committees in this group, Democratic recipients received <b>${money(sum(rows, "DEM"))}</b> and Republican recipients received <b>${money(sum(rows, "REP"))}</b>.</p>
<p class="stamp">FEC data as of ${escapeText(meta.fecBulkDate)}</p>
</header>
<section aria-labelledby="groups">
<h2 id="groups">How the payments break down</h2>
<p>The national party committees received ${share(sum(national), total)} of the money in this report.
The rest went to congressional caucus PACs and joint fundraising committees.
The table groups each payment by the committee that received it.</p>
<table class="summary" aria-label="AnthroPAC contributions by recipient type and party">
<thead><tr><th scope="col">Recipient type</th><th scope="col">Democratic</th><th scope="col">Republican</th><th scope="col">Total</th></tr></thead>
<tbody>${subtotal("National party", national)}${subtotal("Caucus PAC", caucus)}${subtotal("Joint fundraising", joint)}${other.length ? subtotal("Other", other) : ""}</tbody>
<tfoot>${subtotal("All groups", rows)}</tfoot></table>
<p>These payments account for <strong>${share(total, total + linked)}</strong> of the ${money(total + linked)} in contributions tracked across AnthroPAC’s two recipient lists.
The other ${money(linked)} went to campaigns and committees linked to individual politicians.
We keep the two lists separate because the party committees’ receipts do not show how much they ultimately spent on any one candidate.</p>
<p><a href="/research/party-and-caucus-giving">Read the analysis of the party split and the timing of the checks</a></p>
</section>
<section aria-labelledby="check">
<h2 id="check">How to check a payment</h2>
<p>Choose the filing number in the register to see the original page of AnthroPAC’s disbursement report.
Match the recipient, payment date and amount. The same filing can cover several payments, so two rows may link to different pages of one report.</p>
<p>The committee name opens the recipient’s FEC record. Its ID stays useful when a committee uses an acronym or changes its name.
We count each payment once on <a href="https://www.fec.gov/data/committee/C00946111/?cycle=2026">AnthroPAC’s side of the transaction</a>.
Personal gifts and independent expenditures are excluded.</p>
</section>
<section class="ledger" aria-labelledby="payments">
<h2 id="payments">AnthroPAC payment register</h2>
<p class="hint">Payment dates come from the sender’s filing. DEM and REP identify the recipient’s party affiliation.</p>
<form id="filter" role="search" hidden>
<label for="lookup">Find a committee, FEC ID, date or filing number</label>
<input id="lookup" type="search" autocomplete="off" aria-controls="entries" placeholder="Try NRSC or 2013792">
<output id="matches" for="lookup" aria-live="polite"></output>
</form>
<table id="entries" aria-label="Itemized payments and FEC sources">
<thead><tr><th scope="col">Recipient</th><th scope="col">Date paid</th><th scope="col">FEC filing</th><th scope="col">Amount</th></tr></thead>
<tbody>${filingRows(rows)}</tbody></table>
<p class="hint">See an error? <a href="/corrections">Check corrections or report a discrepancy</a> with the filing number and committee ID.</p>
</section>
</main>
<script>
(() => {
  const form = document.getElementById("filter");
  const input = document.getElementById("lookup");
  const records = Array.from(document.querySelectorAll("#entries tbody tr"));
  const dollars = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD",minimumFractionDigits:0, maximumFractionDigits:2});
  const filter = () => {
    const term = input.value.trim().toLowerCase();
    let count = 0, cents = 0;
    for (const row of records) {
      const text = row.textContent + " " + row.querySelector("time").dateTime;
      row.hidden = !text.toLowerCase().includes(term);
      if (!row.hidden) {
        count++;
        cents += Number(row.dataset.cents);
      }
    }
    document.getElementById("matches").textContent = count
      ? count + (count === 1 ? " payment" : " payments") + " · " + dollars.format(cents / 100)
      : "No payments found. Clear your search to see the full register.";
  };
  form.addEventListener("submit", event => event.preventDefault());
  input.addEventListener("input", filter);
  form.hidden = false;
  filter();
})();
</script>
${
  eligible
    ? `<aside>Advertisements
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1625274729152293" crossorigin="anonymous"></script>
<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1625274729152293" data-ad-slot="5221004569" data-ad-format="auto" data-full-width-responsive="true"></ins>
<script>(window.adsbygoogle = window.adsbygoogle || []).push({});</script></aside>`
    : ""
}
<footer id="privacy"><b>Privacy and advertising</b>
<p>This independent project has no affiliation with Anthropic or the FEC. Cloudflare processes IP addresses and request logs to serve and protect this site. The registry uses Google Fonts. On this report, Google and its advertising partners may use cookies, web beacons, IP addresses and device identifiers to serve, personalize and measure ads based on visits here and elsewhere.</p>
<p><a href="https://policies.google.com/technologies/partner-sites">How Google uses data</a> · <a href="https://myadcenter.google.com/">Manage personalized ads</a> · <a href="https://optout.aboutads.info/">Other vendors</a></p>
<p>Global Privacy Control disables ads here. You can also save a one-year preference cookie on this browser.</p>
<button id="choice">Disable ads on this site</button>
<script>
const choice = document.getElementById("choice");
const off = document.cookie.split(";").some(c => c.trim() === "noads=1");
if(off) choice.textContent = "Remove my ad opt-out";
choice.onclick = () => {
 document.cookie = "noads=1; Path=/; Secure; SameSite=Lax; Max-Age=" + (off ? 0 : 31536000);
 location.replace("/committee-report#privacy");
};
</script></footer></body></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "DENY",
    },
  });
}
