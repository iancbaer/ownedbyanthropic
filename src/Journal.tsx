import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatDate } from "./utils";
import research from "./research.json";

export const reports = research;
const url = (slug: string) => "/research/" + slug;
export const root = "https://ownedbyanthropic.com";
const contact = "https://github.com/iancbaer/ownedbyanthropic/issues";

export const releases = [
  {
    date: "2026-12-25",
    title: "California receipts and a new reporting section",
    path: "/california",
    text: "The first state review identifies 49 campaigns in regular filings and one more in a late notice. Nine additional notices remain provisional. Federal totals are unchanged.",
  },
  {
    date: "2026-12-21",
    title: "Employee receipts and a vendor refund",
    path: "/research/voids-and-refunds",
    text: "The federal review added 22 itemized employee receipts and applied a $57,720 vendor refund to outside spending in the Ohio race involving Brian Poindexter.",
  },
  {
    date: "2026-12-19",
    title: "AnthroPAC’s post-election report",
    path: "/research/who-received-anthropac-checks",
    text: "Five voids and four positive entries reduced the candidate-linked net by $5,750. The committee reported $185,000 to principal campaigns and another $35,000 to related committees through November 23.",
  },
];

export function Navigation({ path }: { path: string }) {
  return (
    <nav className="journal-nav" aria-label="Main">
      <div>
        {path !== "/" && (
          <a className="journal-logo" href="/">
            <img src="/favicon.svg" alt="" width="29" height="29" />
            Owned by Anthropic
          </a>
        )}
        <div className="journal-links">
          {[
            ["/", "Federal"],
            ["/california", "California"],
            ["/research", "Research"],
            ["/updates", "Updates"],
            ["/methodology", "Methodology"],
            ["/about", "About"],
          ].map(([href, label]) => (
            <a
              key={href}
              aria-current={
                path === href || path.startsWith(href + "/") || (href === "/" && path.startsWith("/p/"))
                  ? "page"
                  : undefined
              }
              href={href}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function FooterLinks() {
  return (
    <nav className="journal-footer" aria-label="Project information">
      <a href="/research">Research</a>
      <a href="/updates">Updates</a>
      <a href="/methodology">Methodology</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/corrections">Corrections</a>
      <a href="/committee-report?privacy=1#privacy" referrerPolicy="no-referrer">
        Privacy &amp; ad choices
      </a>
    </nav>
  );
}

export function Spotlight() {
  return (
    <div className="front-story">
      <span>California</span>
      <a href={url(reports[0].slug)}>
        {reports[0].title} <ArrowRight size={15} />
      </a>
      <a href="/california">
        Browse state campaigns <ArrowUpRight size={14} />
      </a>
    </div>
  );
}

export function ResearchIndex() {
  return (
    <main className="paper wide journal">
      <div className="eyebrow">Original reporting &nbsp; / &nbsp; 2025–26</div>
      <h1>Research &amp; investigations</h1>
      <p className="dek">
        What the filings tell us about the source, recipient and timing of each payment. Every analysis
        links back to the records behind it.
      </p>
      <div className="story-list">
        {reports.map((r, i) => (
          <a key={r.slug} href={url(r.slug)}>
            <div className="eyebrow">
              {r.category}
              <time dateTime={r.date}>{formatDate(r.date)}</time>
            </div>
            <div>
              <h2>{r.title}</h2>
              <p>{r.dek}</p>
            </div>
            <ArrowUpRight size={i === 0 ? 33 : 24} />
          </a>
        ))}
      </div>
      <p className="under-table">
        For committee totals and individual checks, see the{" "}
        <a href="/committee-report">party and caucus report</a>.
      </p>
    </main>
  );
}

const records: Record<string, string[][]> = {
  "california-corporate-receipts": [
    ["/california", "All state campaigns"],
    ["/california/sabrina-cervantes", "Sabrina Cervantes"],
    ["/california/eloise-reyes", "Eloise Reyes"],
  ],
  "party-and-caucus-giving": [["/committee-report", "Individual committee payments"]],
  "who-received-anthropac-checks": [
    ["/p/mike-rogers", "Mike Rogers"],
    ["/p/james-e-risch", "James E. Risch"],
    ["/p/brian-schatz", "Brian Schatz"],
  ],
  "voids-and-refunds": [
    ["/p/alex-padilla", "Alex Padilla"],
    ["/p/jimmy-panetta", "Jimmy Panetta"],
    ["/p/brian-poindexter", "Brian Poindexter"],
  ],
  "employee-gifts-and-anthropac": [
    ["/p/alex-bores", "Alex Bores"],
    ["/p/mike-rounds", "Mike Rounds"],
    ["/p/manny-rutinel", "Manny Rutinel"],
  ],
};
export function Investigation({ article: r }: { article: (typeof reports)[number] }) {
  const next = reports[(reports.indexOf(r) + 1) % reports.length];
  return (
    <main className="paper story">
      <article>
        <a className="back" href="/research">
          ← Research &amp; investigations
        </a>
        <h1>{r.title}</h1>
        <p className="dek">{r.dek}</p>
        <div className="byline">
          <a href="/about">Owned by Anthropic</a>
          <time dateTime={r.date}>{formatDate(r.date)}</time>
          <span>{r.category}</span>
        </div>
        {r.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {section.table && (
              <div
                role="region"
                aria-label={section.heading + " table"}
                tabIndex={0}
                className="numbers"
              >
                <table>
                  <thead>
                    <tr>
                      {section.table[0].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.slice(1).map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, i) =>
                          i === 0 ? (
                            <th key={i} scope="row">
                              {cell}
                            </th>
                          ) : (
                            <td key={i}>{cell}</td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
        <section className="record-links">
          <h2>Explore the records</h2>
          {records[r.slug].map(([href, title]) => (
            <a key={href} href={href} referrerPolicy="no-referrer">
              {title} ↗
            </a>
          ))}
        </section>
        <section className="sources">
          <h2>Sources</h2>
          <ol>
            {r.sources.map((s) => {
              const href = s.url.replace(root + "/", "/");
              return (
                <li key={s.url}>
                  <a
                    href={href}
                    download={href.endsWith(".csv") || undefined}
                    target={href.startsWith("https:") ? "_blank" : undefined}
                    rel="noreferrer"
                  >
                    {s.label}
                  </a>
                </li>
              );
            })}
          </ol>
          <a href="/methodology">Our methods</a> · <a href="/corrections">Report an error</a>
        </section>
      </article>
      <a href={url(next.slug)} className="read-next">
        <span className="eyebrow">Next analysis</span>
        {next.title} →
      </a>
    </main>
  );
}

export const desk = {
  "/about": [
    "About this project",
    "An independent record of campaign finance disclosures tied to Anthropic.",
  ],
  "/updates": [
    "Disclosure updates",
    "A dated record of changes to the data, coverage and calculations.",
  ],
  "/contact": [
    "Contact the project",
    "Share a public filing, ask about a calculation or suggest coverage.",
  ],
  "/corrections": [
    "Corrections",
    "How to flag a mistake, trace an adjustment and verify the revised total.",
  ],
} as const;
export type DeskPage = keyof typeof desk;
export function Desk({ path }: { path: DeskPage }) {
  const [title, description] = desk[path];
  return (
    <main className="paper story">
      <div className="eyebrow">Owned by Anthropic &nbsp; / &nbsp; Project</div>
      <h1>{title}</h1>
      <p className="dek">{description}</p>
      {path === "/about" && (
        <>
          <h2>Who paid whom?</h2>
          <p>
            Owned by Anthropic is an independent, nonpartisan research project. We use public campaign
            filings to answer three questions. Who supplied the money, which committee received it, and
            what did later filings change?
          </p>
          <p>
            Our name expresses a concern about political influence. A contribution alone cannot establish
            control, a personal benefit, an agreement or a politician’s motive. We have no affiliation
            with Anthropic PBC, the Federal Election Commission or any political committee.
          </p>
          <h2>How to use the registry</h2>
          <p>
            Start in <a href="/california">California</a> for state campaign receipts that name Anthropic
            PBC as the contributor. For federal payments from the connected PAC, open{" "}
            <a href="/">Federal</a> and select AnthroPAC Only. A transaction names the receiving
            committee. Check whether that committee is a principal campaign, a leadership PAC or a joint
            fundraising committee before attributing the payment.
          </p>
          <p>
            The <a href="/research">research section</a> explains what we found. Each report identifies
            the source records so readers can reproduce the calculations. The{" "}
            <a href="/updates">update log</a> lists changes to coverage and amounts.
          </p>
          <h2>Publication and advertising</h2>
          <p>
            The registry and downloads are free to read. The{" "}
            <a href="/committee-report" referrerPolicy="no-referrer">
              committee report
            </a>{" "}
            is the only page configured for advertising. Read the{" "}
            <a href="/committee-report?privacy=1#privacy">privacy and advertising disclosures</a> or{" "}
            <a href="/contact">contact the project</a>.
          </p>
        </>
      )}
      {path === "/updates" && (
        <>
          <p>
            Dates below reflect research updates. Each source has its own reporting cutoff.{" "}
            <a href="/feed.xml">Subscribe via RSS</a>.
          </p>
          {releases.map((r) => (
            <section className="bulletin" key={r.date}>
              <time className="eyebrow" dateTime={r.date}>
                {formatDate(r.date)}
              </time>
              <h2>
                <a href={r.path}>{r.title}</a>
              </h2>
              <p>{r.text}</p>
            </section>
          ))}
          <h2>Next filing checks</h2>
          <p>
            Match California’s October 30 notices against subsequent regular reports, then check the next
            AnthroPAC filing for voids, amendments and changes in recipients. The current figures remain
            a snapshot until those checks are complete.
          </p>
        </>
      )}
      {path === "/contact" && (
        <>
          <h2>Send a public inquiry</h2>
          <p>
            Use the project’s <a href={contact}>public issue tracker</a> for questions about our
            reporting, new records or a problem using the site. You’ll need a GitHub account to post.
            Anyone can read your message.
          </p>
          <p>
            Include the page address, a link to a public filing and the question you want answered. Leave
            out private contact details, home addresses, financial information and personal documents.
          </p>
          <a className="btn btn-primary" href={contact + "/new?title=Research%20question%20"}>
            Start a public inquiry ↗
          </a>
          <h2>Is a number wrong?</h2>
          <p>
            Use the <a href="/corrections">corrections process</a> so the record and its source can be
            compared directly.
          </p>
        </>
      )}
      {path === "/corrections" && (
        <>
          <h2>Request a correction</h2>
          <ol>
            <li>Identify the page and the amount or description you believe is incorrect.</li>
            <li>
              Link to the FEC filing or California committee record. Include the transaction ID, date and
              amount if available.
            </li>
            <li>
              Describe the proposed correction. The submission is public on GitHub and requires an
              account. Omit private personal details.
            </li>
          </ol>
          <a
            className="btn btn-primary"
            href={
              contact +
              "/new?title=Correction%20request%20&body=Page%20URL%3A%20%0AOfficial%20filing%20and%20transaction%20ID%3A%20%0AProposed%20correction%3A%20"
            }
          >
            Open a public correction request ↗
          </a>
          <h2>How changes are documented</h2>
          <p>
            We compare the source and any amendments, retain reversals and apply corrections to the
            underlying record. Changes affecting totals belong in the <a href="/updates">update log</a>{" "}
            with their date and explanation.
          </p>
          <h2>Recent reconciliations</h2>
          <p>
            <a href="/california/sabrina-cervantes">Sabrina Cervantes</a> had one $5,900 late notice that
            matched a pair of regular entries. Counting the notice again would overstate the committee’s
            receipts. For an example in federal filings, see{" "}
            <a href="/research/voids-and-refunds">how the registry handles voids and a vendor refund</a>.
          </p>
        </>
      )}
    </main>
  );
}
