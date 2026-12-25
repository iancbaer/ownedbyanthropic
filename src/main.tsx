import { createRoot } from "react-dom/client";
import "./styles.css";
import "./publication.css";
import "./registry.css";
import { Publication, normalPath, route, type Data } from "./Publication";
import { currentPath, offline } from "./location";

const mount = document.getElementById("root")!;
const preview = document.getElementById("review-data");
const embedded = preview ? JSON.parse(preview.textContent!) : null;
const cache: Data = embedded ? { ...embedded.data } : {};
// Keep the original records intact for download while loading only embedded portraits.
if (embedded && cache.federal) {
  cache.federal = {
    ...cache.federal,
    politicians: cache.federal.politicians.map((p) => ({
      ...p,
      photoUrl: embedded.portraits[p.photoUrl || ""] ?? null,
    })),
  };
}
const root = createRoot(mount);
async function read(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
async function start() {
  const path = normalPath(currentPath());
  if (embedded && path === "/committee-report") {
    document.title = "Committee report | Owned by Anthropic";
    const frame = <iframe title="Committee report" className="report-frame" srcDoc={embedded.report} />;
    root.render(frame);
    return;
  }
  try {
    if (
      !cache.federal &&
      (path === "/" || path.startsWith("/p/") || path.startsWith("/d/") || path === "/methodology")
    )
      cache.federal = await read("/data/disclosures.json?v=20261221-1");
    if (!cache.ca && (path.startsWith("/california") || path === "/methodology"))
      cache.ca = await read("/data/california.json?v=20261225-1");
    const page = route(path, cache);
    document.title = page.title + " | Owned by Anthropic";
    root.render(<Publication key={path} path={path} data={cache} />);
    const anchor = location.hash.split("#")[offline() ? 2 : 1];
    if (anchor)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView()),
      );
  } catch {
    // A network failure must not discard the pre-rendered links and records.
    const msg = document.createElement("p");
    msg.className = "context-banner";
    msg.textContent = "Interactive filters could not load. Reload to retry.";
    mount.prepend(msg);
  }
}
if (embedded) {
  const navigate = (href: string) => {
    if (href === "/feed.xml" || href.startsWith("/data/")) {
      const json =
        href === "/data/disclosures.json"
          ? embedded.data.federal
          : href === "/data/california.json"
            ? embedded.data.ca
            : null;
      const url = json
        ? URL.createObjectURL(new Blob([JSON.stringify(json)], { type: "application/json" }))
        : embedded.files[href];
      if (!url) return;
      const a = document.createElement("a");
      a.href = url;
      a.download = href.split("/").pop()!;
      a.click();
      if (json) setTimeout(() => URL.revokeObjectURL(url), 60000);
      return;
    }
    location.hash = href;
  };
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || !(e.target instanceof Element)) return;
    const a = e.target.closest("a");
    const href = a?.getAttribute("href");
    if (!href) return;
    if (href.startsWith("/") && !href.startsWith("//")) {
      e.preventDefault();
      navigate(href);
    } else if (href.startsWith("https:")) {
      a!.target = "_blank";
      a!.rel = "noopener noreferrer";
    }
  });
  window.addEventListener("message", (e) => {
    if (
      e.source === document.querySelector("iframe")?.contentWindow &&
      typeof e.data === "string" &&
      /^\/[^/]/.test(e.data)
    )
      navigate(e.data);
    else if (e.source === document.querySelector("iframe")?.contentWindow && e.data === "/")
      navigate("/");
  });
  window.addEventListener("hashchange", () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    void start();
  });
}
void start();
