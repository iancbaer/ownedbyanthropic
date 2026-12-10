export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === "www.ownedbyanthropic.com") {
      url.hostname = "ownedbyanthropic.com";
      return Response.redirect(url.toString(), 301);
    }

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

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");

    if (url.pathname.startsWith("/data/")) {
      headers.set("Cache-Control", "public, max-age=3600");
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
