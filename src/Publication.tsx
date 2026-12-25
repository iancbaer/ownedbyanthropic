import App from "./App";
import {
  Navigation,
  FooterLinks,
  reports,
  ResearchIndex,
  Investigation,
  Desk,
  desk,
  type DeskPage,
} from "./Journal";
import { StateIndex, StateProfile, stateUrl, type StateData } from "./California";
import { PoliticianDossier } from "./components/PoliticianDossier";
import { MethodologyView } from "./components/MethodologyView";
import { home } from "./location";
import { formatCurrency as usd } from "./utils";
import type { DisclosureDataset } from "./types";

export type Data = { federal?: DisclosureDataset; ca?: StateData };
export const normalPath = (path: string) => path.replace(/\/+$/, "") || "/";
export function route(path: string, { federal, ca }: Data) {
  path = normalPath(path);
  if ((path === "/" || path.startsWith("/d/")) && federal) {
    return {
      title: "Campaign finance registry",
      description:
        "Explore federal campaign receipts, California corporate contributions, independent expenditures and original analysis of Anthropic-related political giving.",
      body: <App dataset={federal} />,
    };
  }
  if (path === "/california" && ca)
    return {
      title: "California campaign receipts",
      description:
        "Explore verified California campaign records for Anthropic PBC, with separate totals for regular reports and additional late notices.",
      body: <StateIndex data={ca} />,
    };
  const c = ca?.campaigns.find((r) => stateUrl(r) === path);
  if (c)
    return {
      title: c.name + " · California campaign receipts",
      description:
        c.committee +
        " · Anthropic PBC contributions · " +
        (c.regular ? usd(c.regular) + " in regular filings." : "No matching regular filing.") +
        (c.late ? " " + usd(c.late) + " in additional provisional late notices." : ""),
      body: <StateProfile campaign={c} />,
    };
  if (path === "/research")
    return {
      title: "Research & investigations",
      description:
        "Original analysis of Anthropic campaign finance disclosures, including federal checks, California payments and amended reports.",
      body: <ResearchIndex />,
    };
  const article = reports.find((r) => "/research/" + r.slug === path);
  if (article)
    return { title: article.title, description: article.dek, body: <Investigation article={article} /> };
  if (Object.hasOwn(desk, path)) {
    const key = path as DeskPage;
    return { title: desk[key][0], description: desk[key][1], body: <Desk path={key} /> };
  }
  if (path === "/methodology" && federal && ca)
    return {
      title: "Sources & methodology",
      description:
        "Check filing dates, definitions, reversal rules and source records for our California and federal campaign finance data.",
      body: (
        <main className="paper wide">
          <div className="eyebrow">Data guide</div>
          <h1>Sources &amp; methodology</h1>
          <p className="dek">
            Start with the contributor and the committee that received the money. An employer listing, an
            outside ad purchase and a corporate payment answer different questions.
          </p>
          <section id="california" className="state-method">
            <h2>California corporate receipts</h2>
            <p>
              We searched <a href={ca.source}>California Power Search</a> for Anthropic in the 2025–26
              cycle, then checked committee IDs, dates, contributor names and transaction IDs in
              CAL-ACCESS. The December 10 snapshot includes monetary receipts that identify Anthropic PBC
              as the donor. It excludes individuals, unconfirmed name variants, parties and ballot
              committees.
            </p>
            <p>
              {ca.audit.method} The regular net is <b>{usd(ca.summary.regular)}</b>. Including the
              additional late notices gives a provisional <b>{usd(ca.summary.total)}</b>. A committee’s
              election year can be later than the transaction year.
            </p>
            <p>
              Check the zero balances for{" "}
              {ca.audit.reversals.map((r, i) => (
                <span key={r.committeeId}>
                  {i > 0 ? " and " : ""}
                  <a href={r.source}>{r.name}</a>
                </span>
              ))}{" "}
              or <a href="/california/sabrina-cervantes">inspect the split receipt</a>. Each{" "}
              <a href="/california">campaign record</a> links to a state ledger. Search that ledger for
              the transaction ID printed beside the amount.
            </p>
          </section>
          <h2>Federal filings</h2>
          <MethodologyView dataset={federal} />
        </main>
      ),
    };
  const p = federal?.politicians.find((p) => "/p/" + p.slug === path || "/p/" + p.id === path);
  if (p) {
    const details = [
      p.anthropacPrincipal && usd(p.anthropacPrincipal) + " from AnthroPAC to the principal campaign",
      p.anthropacLeadership && usd(p.anthropacLeadership) + " from AnthroPAC to related committees",
      p.employeeDirect && usd(p.employeeDirect) + " in personal gifts from donors listing Anthropic",
      p.superPacTotal && usd(p.superPacTotal) + " in separate outside spending",
    ].filter(Boolean);
    return {
      title: p.name + " · Federal filings",
      description: p.name + " · " + details.join(" · ") + ". See the dated FEC records.",
      image: p.photoUrl,
      body: (
        <main className="profile-page">
          <a className="back" href="/">
            ← Federal registry
          </a>
          <PoliticianDossier politician={p} standalone onClose={home} />
        </main>
      ),
    };
  }
  return {
    title: "Record unavailable",
    description: "This page could not be found.",
    missing: true,
    body: (
      <main className="paper story">
        <h1>Record unavailable</h1>
        <p>
          Check the address or return to the <a href="/">federal registry</a> or{" "}
          <a href="/california">California campaigns</a>.
        </p>
      </main>
    ),
  };
}
export function Publication({ path, data }: { path: string; data: Data }) {
  const { body } = route(path, data);
  if (path === "/" || path.startsWith("/d/")) return body;
  return (
    <>
      <Navigation path={path} />
      {body}
      <FooterLinks />
    </>
  );
}
