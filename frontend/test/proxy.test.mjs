import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";

const env = { API_ORIGIN: "https://api.example.org" };
const url = "https://studio.example.org/api/";
test("fails closed on missing, insecure or recursive origins", async () => {
  for (const API_ORIGIN of [undefined, "http://example.org", new URL(url).origin]) {
    assert.equal((await onRequest({ env: { API_ORIGIN }, request: new Request(url) })).status, 503);
  }
});
test("preserves browser origin and only forwards the admin cookie to admin routes", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (target, options) => {
    calls.push({ target, ...options });
    return new Response("{}", { headers: { "Set-Cookie": "sgt_admin=; Max-Age=0; HttpOnly" } });
  });
  const headers = { origin: "https://untrusted.example.org", cookie: "other=1; sgt_admin=fixture" };
  const request = new Request(url + "admin/auth/logout", { method: "POST", headers });
  const result = await onRequest({ request, env });
  assert.match(result.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.equal(calls[0].headers.get("origin"), headers.origin);
  assert.equal(calls[0].headers.get("cookie"), "sgt_admin=fixture");
  assert.equal(calls[0].redirect, "manual");
  await onRequest({ request: new Request(url + "products?search=mug", {headers}), env });
  assert.equal(calls[1].target, env.API_ORIGIN + "/api/products?search=mug");
  assert.equal(calls[1].headers.has("cookie"), false);
});
