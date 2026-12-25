/** Package the built client and the same checked records in a local, ad-free review file. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const read = (path) => readFileSync("dist/" + path, "utf8");
const uri = (file, mime) =>
  "data:" + mime + ";base64," + readFileSync("dist/" + file).toString("base64");
const getAsset = (ext) => {
  const matches = readdirSync("dist/assets").filter((s) => s.endsWith(ext));
  assert.equal(matches.length, 1);
  return read("assets/" + matches[0]);
};
const icon = uri("favicon.svg", "image/svg+xml");
const data = {
  federal: JSON.parse(read("data/disclosures.json")),
  ca: JSON.parse(read("data/california.json")),
};
const portraits = {};
for (const p of data.federal.politicians) {
  if (p.photoUrl?.startsWith("/portraits/"))
    portraits[p.photoUrl] = uri(p.photoUrl.slice(1), "image/jpeg");
}
const files = {};
for (const f of readdirSync("dist/data").filter((f) => f.endsWith(".csv")))
  files["/data/" + f] = uri("data/" + f, "text/csv");
files["/feed.xml"] = uri("feed.xml", "application/xml");
const report =
  read("committee-report.html")
    .replaceAll('"/favicon.svg"', '"' + icon + '"')
    .split('<button id="choice">')[0] +
  '<button disabled>Ad choices disabled in this preview</button></footer><script>document.addEventListener("click",e=>{const a=e.target.closest("a");if(!a)return;const h=a.getAttribute("href");if(h.startsWith("/")){e.preventDefault();parent.postMessage(h,"*")}else if(h.startsWith("https:")){a.target="_blank";a.rel="noreferrer"}});if(parent.location.hash.endsWith("#privacy"))document.getElementById("privacy").scrollIntoView();</script></body></html>';
assert(!report.includes("adsbygoogle"));
const js = getAsset(".js")
  .replaceAll('"/favicon.svg"', '"' + icon + '"')
  .replaceAll("</script", "<\\/script");
const css = getAsset(".css");
const bundle = JSON.stringify({ data, files, portraits, report }).replaceAll("<", "\\u003c");
const html = `<!doctype html><html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Owned by Anthropic · Local review</title>
<link rel="icon" href="${icon}">
<style>${css}
#review-banner{padding:8px 12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 20px;font:13px/1.4 system-ui;background:#f4dfbb;color:#392619}
#review-banner a{text-underline-offset:3px;font-weight:600}
#review-banner strong{font-size:11px;letter-spacing:.08em;text-transform:uppercase}
@media print{#review-banner{display:none}}
</style></head><body>
<nav id="review-banner" aria-label="Local preview"><strong>Review only · Offline copy</strong><a href="/">Federal</a><a href="/california">California</a><a href="/research">5 reports</a><a href="/p/mike-rogers">Sample profile</a><a href="/committee-report">Committee report</a><a href="/corrections">Corrections</a><span>Copy buttons use public URLs. New pages are pending review.</span></nav>
<div id="root"><p style="padding:2rem">Open this saved file in a browser with JavaScript enabled to review the site.</p></div>
<script type="application/json" id="review-data">${bundle}</script>
<script type="module">${js}</script></body></html>`;
mkdirSync("review", { recursive: true });
writeFileSync("review/Owned-by-Anthropic-Review.html", html);
console.log(
  "Wrote a self-contained review copy. Links to public sources still require an internet connection.",
);
