import { committeeReport } from "./report";
interface ShareDonor {
  name: string;
  occupation: string;
  location: string;
  total: number;
  toCandidates: number;
  toSuperPacs: number;
  candidatesCount: number;
}

interface ShareIndex {
  d: Record<string, ShareDonor>;
}

function fmtUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

function buildDonorMeta(slug: string, donor: ShareDonor, origin: string) {
  const title = `${donor.name} (${donor.occupation}) — Anthropic Employee FEC Disclosures`;
  const parts: string[] = [`${fmtUsd(donor.total)} total disclosed federal political giving`];
  if (donor.toCandidates > 0) {
    parts.push(`${fmtUsd(donor.toCandidates)} across ${donor.candidatesCount} federal candidates`);
  }
  if (donor.toSuperPacs > 0) {
    parts.push(`${fmtUsd(donor.toSuperPacs)} to super PACs`);
  }
  const description = `Official FEC 2025–2026 Schedule A filings for ${donor.name} (Anthropic): ${parts.join(" · ")}.`;

  return {
    title,
    description,
    url: `${origin}/d/${slug}`,
    image: null,
  };
}

function applyShareMeta(
  response: Response,
  meta: { title: string; description: string; url: string; image: string | null },
): Response {
  const rewriter = new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute("content", meta.description);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute("content", meta.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute("content", meta.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute("content", meta.url);
      },
    })
    .on('meta[name="twitter:card"]', {
      element(el) {
        el.setAttribute("content", "summary");
      },
    })
    .on('link[rel="canonical"]', { element(el) { el.remove(); } })
    .on("head", {
      element(el) {
        const escapedTitle = meta.title.replace(/"/g, "&quot;");
        const escapedDesc = meta.description.replace(/"/g, "&quot;");
        const escapedUrl = meta.url.replace(/"/g, "&quot;");
        el.append(`<link rel="canonical" href="${escapedUrl}" />`, { html: true });
        el.append(`<meta name="twitter:title" content="${escapedTitle}" />`, { html: true });
        el.append(`<meta name="twitter:description" content="${escapedDesc}" />`, { html: true });
        if (meta.image) {
          const escapedImg = meta.image.replace(/"/g, "&quot;");
          el.append(`<meta property="og:image" content="${escapedImg}" />`, { html: true });
          el.append(`<meta name="twitter:image" content="${escapedImg}" />`, { html: true });
        }
      },
    });

  return rewriter.transform(response);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === "www.ownedbyanthropic.com") {
      url.hostname = "ownedbyanthropic.com";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/committee-report") return committeeReport(request, env);

    if (url.pathname === "/api/health") {
      console.log(
        JSON.stringify({
          message: "health_check",
          method: request.method,
          path: url.pathname,
        }),
      );
      return Response.json(
        {
          ok: true,
          service: "ownedbyanthropic",
          cycle: "2025-2026",
          dataSource: "Federal Election Commission (FEC) Official Bulk Disclosures",
        },
        {
          headers: {
            "Cache-Control": "public, max-age=300",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    }

    // Donor profiles retain their existing dynamic metadata. Candidate HTML is generated at build time.
    if (url.pathname.startsWith("/d/")) {
      const slug = decodeURIComponent(url.pathname.slice(3).replace(/\/+$/, ""));
      const indexUrl = new URL("/", url.origin);
      const htmlRes = await env.ASSETS.fetch(new Request(indexUrl.toString()));

      let shareMeta: { title: string; description: string; url: string; image: string | null } | null = null;
      if (slug) {
        try {
          const shareIndexRes = await env.ASSETS.fetch(
            new Request(new URL("/data/share-index.json", url.origin).toString()),
          );
          if (shareIndexRes.ok) {
            const shareIndex = (await shareIndexRes.json()) as ShareIndex;
            const origin = "https://ownedbyanthropic.com";
            if (shareIndex.d[slug]) {
              shareMeta = buildDonorMeta(slug, shareIndex.d[slug], origin);
            }
          }
        } catch (err) {
          console.error(
            JSON.stringify({
              message: "share_meta_error",
              path: url.pathname,
              error: err instanceof Error ? err.message : String(err),
            }),
          );
        }
      }

      const headers = new Headers(htmlRes.headers);
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Cache-Control", "public, max-age=300");

      const baseRes = new Response(htmlRes.body, {
        status: htmlRes.status,
        statusText: htmlRes.statusText,
        headers,
      });

      return shareMeta ? applyShareMeta(baseRes, shareMeta) : baseRes;
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");

    if (url.pathname.startsWith("/data/")) {
      headers.set("Cache-Control", "public, max-age=300, must-revalidate");
    } else if (url.pathname.startsWith("/portraits/")) {
      headers.set("Cache-Control", "public, max-age=86400");
    }

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
} satisfies ExportedHandler<Env>;
