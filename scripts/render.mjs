import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { build } from "vite";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import assert from "node:assert/strict";

const read = (file) => readFileSync(file, "utf8");
const write = (file, body) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
};
const data = Object.fromEntries(
  [
    ["federal", "disclosures"],
    ["ca", "california"],
  ].map(([key, name]) => [key, JSON.parse(read("dist/data/" + name + ".json"))]),
);
const { ca, federal } = data;
const esc = (str) =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const work = ".render-tmp";
await build({
  configFile: false,
  esbuild: { jsx: "automatic" },
  publicDir: false,
  logLevel: "error",
  build: {
    ssr: true,
    copyPublicDir: false,
    outDir: work,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        publication: "src/Publication.tsx",
        journal: "src/Journal.tsx",
        report: "worker/report.ts",
      },
      output: { entryFileNames: "[name].mjs" },
    },
  },
});
const { route, Publication } = await import("../.render-tmp/publication.mjs");
const { reports, releases, root, desk } = await import("../.render-tmp/journal.mjs");
const { committeeReport } = await import("../.render-tmp/report.mjs");
const source = read("dist/index.html");
assert(source.includes('<div id="root"></div>'));
const paths = [
  "/",
  "/methodology",
  "/research",
  ...Object.keys(desk),
  "/california",
  ...reports.map((r) => "/research/" + r.slug),
  ...ca.campaigns.map((c) => "/california/" + c.slug),
  ...federal.politicians.map((p) => "/p/" + p.slug),
];
assert.equal(new Set(paths).size, paths.length);
const csv = (entries) =>
  entries
    .map((row) => row.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","))
    .join("\r\n") + "\r\n";
write(
  "dist/data/california-receipts.csv",
  csv([
    [
      "Campaign",
      "Office",
      "District",
      "Election",
      "Committee",
      "Committee ID",
      "Contributor",
      "Date",
      "Status",
      "USD",
      "Transaction ID",
      "State ledger",
      "Profile",
    ],
    ...ca.campaigns.flatMap((c) =>
      c.receipts.map((r) => [
        c.name,
        c.office,
        c.district,
        c.year,
        c.committee,
        c.committeeId,
        ca.contributor,
        r.date,
        r.type === "late" ? "Late notice (provisional)" : "Regular",
        r.amount,
        r.id,
        r.source,
        root + "/california/" + c.slug,
      ]),
    ),
  ]),
);
for (const path of [...paths, "/404"]) {
  assert(/^\/[a-z0-9/-]*$/.test(path), path);
  const page = route(path, data);
  assert.equal(!!page.missing, path === "/404", path);
  const title = esc(page.title + " | Owned by Anthropic"),
    description = esc(page.description);
  const metadata = [
    "<title>" + title + "</title>",
    '<meta name="description" content="' + description + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:description" content="' + description + '">',
    '<meta property="og:url" content="' + root + path + '">',
    '<meta property="og:type" content="' +
      (path.startsWith("/research/") ? "article" : "website") +
      '">',
    '<meta name="twitter:card" content="summary">',
    '<link rel="canonical" href="' + root + path + '">',
    '<link rel="alternate" type="application/rss+xml" title="Disclosure updates" href="/feed.xml">',
    page.image ? '<meta property="og:image" content="' + esc(new URL(page.image, root).href) + '">' : "",
    page.missing ? '<meta name="robots" content="noindex">' : "",
  ].join("\n");
  const markup = renderToString(createElement(Publication, { path, data }));
  const html = source
    .replace(/<title>[\s\S]*?<meta name="twitter:card"[^>]*>/, () => metadata)
    .replace('<div id="root"></div>', () => '<div id="root">' + markup + "</div>");
  assert(html.includes('<link rel="canonical" href="' + root + path + '">'));
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, path);
  write(path === "/" ? "dist/index.html" : "dist" + path + ".html", html);
}
const all = [...paths, "/committee-report"];
write(
  "dist/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    all.map((path) => "  <url><loc>" + root + path + "</loc></url>").join("\n") +
    "\n</urlset>\n",
);
write(
  "dist/feed.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Owned by Anthropic</title><link>' +
    root +
    "/updates</link><description>Disclosure updates and new research</description>" +
    [...reports.map((r) => ({ path: "/research/" + r.slug, text: r.dek, ...r })), ...releases]
      .map(
        (r) =>
          "<item><title>" +
          esc(r.title) +
          "</title><link>" +
          root +
          r.path +
          '</link><guid isPermaLink="false">' +
          root +
          r.path +
          "#" +
          r.date +
          "</guid><pubDate>" +
          new Date(r.date + "T12:00:00Z").toUTCString() +
          "</pubDate><description>" +
          esc(r.text) +
          "</description></item>",
      )
      .join("\n") +
    "</channel></rss>\n",
);
const aliases = federal.politicians.filter((p) => p.id !== p.slug && !paths.includes("/p/" + p.id));
write(
  "dist/_redirects",
  aliases.map((p) => "/p/" + encodeURIComponent(p.id) + " /p/" + p.slug + " 301").join("\n") + "\n",
);
// Static development preview only. In production the Worker handles the report before assets.
const env = { ASSETS: { fetch: async () => Response.json(federal) } };
const clean = await committeeReport(new Request("https://preview.invalid/committee-report"), env);
const body = await clean.text();
assert(!body.includes("adsbygoogle"));
write("dist/committee-report.html", body);
for (const [country, url, headers, expectAd] of [
  ["US", root + "/committee-report", {}, true],
  ["GB", root + "/committee-report", {}, false],
  ["US", root + "/committee-report?privacy=1", {}, false],
  ["US", root + "/committee-report", { "Sec-GPC": "1" }, false],
  ["US", root + "/committee-report", { Cookie: "noads=1" }, false],
  ["US", "http://localhost/committee-report", {}, false],
]) {
  const req = Object.assign(new Request(url, { headers }), { cf: { country } });
  const response = await committeeReport(req, env);
  assert.equal((await response.text()).includes("adsbygoogle"), expectAd);
}
rmSync(work, { recursive: true, force: true });
console.log(
  "Rendered " + paths.length + " content pages, the committee report, 404, CSV, sitemap and RSS.",
);
