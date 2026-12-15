interface Committee {
  id: string;
  name: string;
  party: string;
  total: number;
}
const money = (n: number) => n.toLocaleString("en-US", {style:"currency", currency:"USD", maximumFractionDigits:0});
const escapeText = (s: string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");

export async function committeeReport(request: Request, env: Env) {
  const url = new URL(request.url);
  const source = await env.ASSETS.fetch(new Request(new URL("/data/disclosures.json",url)));
  if (!source.ok) return new Response("Report unavailable", {status:503});
  const {partyCaucusCommittees: rows, meta} = await source.json<{
    partyCaucusCommittees: Committee[];
    meta: { fecBulkDate: string };
  }>();
  const sum = (list: Committee[]) => list.reduce((n,c) => n+c.total,0);
  const total = sum(rows);
  const dem = sum(rows.filter(c => c.party === "DEM"));
  const rep = sum(rows.filter(c => c.party === "REP"));
  // Keep ads out of previews, opt-outs, tagged URLs and unknown jurisdictions.
  const eligible = url.origin === "https://ownedbyanthropic.com" && !url.search &&
    request.cf?.country === "US" && request.headers.get("Sec-GPC") !== "1" &&
    !request.headers.get("Cookie")?.split(";").some(c => c.trim() === "noads=1");
  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<link rel="canonical" href="https://ownedbyanthropic.com/committee-report">
<title>AnthroPAC party and caucus spending | Owned by Anthropic</title>
<style>
body{max-width:760px;margin:auto;padding:32px 5%;background:#faf9f5;color:#1d2829;font:16px/1.55 system-ui}
a{color:#125b59;text-underline-offset:3px}h1,h2{font-family:Georgia,serif;line-height:1.12}
h1{font-size:clamp(32px,5vw,48px);margin:12px 0 24px}header,footer{border-top:1px solid #b9c6c3;margin-top:30px;padding-top:20px}
small,aside{font:12px monospace;letter-spacing:1px;text-transform:uppercase}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;border-bottom:1px solid #ddd;padding:12px 4px}td:last-child,th:last-child{text-align:right;font-variant-numeric:tabular-nums}
aside{text-align:center;color:#596565;margin:36px 0}aside:has([data-ad-status="unfilled"]){display:none}
footer{font-size:14px}button{font:inherit;padding:8px;cursor:pointer}
</style></head><body>
<a href="/">← Owned by Anthropic</a>
<header><small>2025–2026 election cycle · FEC data as of ${escapeText(meta.fecBulkDate)}</small>
<h1>Where AnthroPAC sent ${money(total)} in party and caucus contributions</h1></header>
<p>Of the ${rows.length} committees in this group, Democratic recipients received <b>${money(dem)}</b> and Republican recipients received <b>${money(rep)}</b>.</p>
<p>The four national campaign committees received equal amounts. The difference between the parties comes from the smaller checks to other groups. These figures exclude candidate contributions, personal gifts and independent expenditures.</p>
<table><thead><tr><th>Recipient</th><th>Party</th><th>Amount</th></tr></thead><tbody>
${rows.map(c => `<tr><td><a href="https://www.fec.gov/data/committee/${encodeURIComponent(c.id)}/">${escapeText(c.name)}</a></td><td>${escapeText(c.party)}</td><td>${money(c.total)}</td></tr>`).join("")}
</tbody></table>
<h2>How to check the numbers</h2>
<p>Open <a href="https://www.fec.gov/data/committee/C00946111/?cycle=2026">AnthroPAC’s FEC filings</a> and compare its disbursements with the recipient committees linked above. A payment can appear on both sides. This report counts it once, on the sending side. Party labels describe the recipient and do not indicate how the money was spent.</p>
${eligible ? `<aside>Advertisements
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1625274729152293" crossorigin="anonymous"></script>
<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1625274729152293" data-ad-slot="5221004569" data-ad-format="auto" data-full-width-responsive="true"></ins>
<script>(window.adsbygoogle = window.adsbygoogle || []).push({});</script></aside>` : ""}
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
  return new Response(html, {headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Frame-Options":"DENY"}});
}
