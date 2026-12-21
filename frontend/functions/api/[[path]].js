// Cloudflare Pages forwards only API requests to a fixed HTTPS origin.
export async function onRequest({ request, env }) {
  const unavailable = () => Response.json({ error: "API unavailable." }, {
    status: 503, headers: { "Cache-Control": "no-store" },
  });
  const url = new URL(request.url);
  let upstream;
  try {
    upstream = new URL(env.API_ORIGIN);
  } catch {
    return unavailable();
  }
  if (upstream.protocol !== "https:" || upstream.origin !== env.API_ORIGIN ||
      upstream.origin === url.origin || !url.pathname.startsWith("/api/")) return unavailable();
  upstream.pathname = url.pathname;
  upstream.search = url.search;
  const headers = new Headers();
  for (const name of ["accept", "content-type", "origin"]) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  if (url.pathname.startsWith("/api/admin/")) {
    const session = request.headers.get("cookie")?.split(";").map(s => s.trim())
      .find(s => s.startsWith("sgt_admin="));
    if (session) headers.set("cookie", session);
  }
  try {
    const response = await fetch(upstream.href, {
      method: request.method, headers, body: request.body, redirect: "manual",
    });
    if (response.status >= 300 && response.status < 400) return unavailable();
    const result = new Response(response.body, response);
    result.headers.set("Cache-Control", "no-store");
    return result;
  } catch {
    return unavailable();
  }
}
