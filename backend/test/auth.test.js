const { before, test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");
const jwt = require("jsonwebtoken");
const { hashPassword } = require("../src/lib/password");
const api = require("../test-support/api")();
const origin = api.origin;
const secret = () => randomBytes(32).toString("hex");
const email = randomUUID() + "@example.invalid";
const password = secret();
let prisma, admin, base;
before(async () => {
  await api.ready;
  prisma = api.prisma;
  admin = await prisma.admin.create({
    data: { email, passwordHash: await hashPassword(password) },
    select: { id: true, email: true },
  });
  base = api.base + "/admin/auth/";
});

function request(
  path,
  {
    body,
    cookie,
    source = origin,
    method = path === "me" ? "GET" : "POST",
    raw,
  } = {},
) {
  const headers = { "Content-Type": "application/json" };
  if (source !== null) headers.Origin = source;
  if (cookie) headers.Cookie = cookie;
  if (method === "OPTIONS") headers["Access-Control-Request-Method"] = "POST";
  return fetch(base + path, {
    method,
    headers,
    body: raw ?? JSON.stringify(body),
  });
}
async function login() {
  const response = await request("login", {
    body: { email: " " + email.toUpperCase() + " ", password },
  });
  assert.equal(response.status, 200);
  assert.ok(
    JSON.stringify(await response.json()) === JSON.stringify({ admin }),
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  const header = response.headers.get("set-cookie");
  assert.ok(
    header &&
      ["HttpOnly", "SameSite=Lax", "Path=/api/admin", "Max-Age=1800"].every(
        (flag) => header.includes(flag),
      ),
  );
  assert.ok(!header.includes("Secure"));
  return header.split(";")[0];
}

test("normalized login issues an HTTP-only cookie and me returns only safe fields", async () => {
  const cookie = await login();
  const me = await request("me", { cookie });
  assert.equal(me.status, 200);
  assert.ok(JSON.stringify(await me.json()) === JSON.stringify({ admin }));
  assert.equal(me.headers.get("cache-control"), "no-store");
});

test("wrong password and unknown account have identical generic responses", async () => {
  for (const body of [
    { email, password: secret() },
    { email: randomUUID() + "@example.invalid", password },
  ]) {
    const response = await request("login", { body });
    assert.equal(response.status, 401);
    assert.ok(!response.headers.has("set-cookie"));
    assert.ok((await response.json()).error === "Invalid email or password.");
  }
});

test("login rejects missing fields, malformed JSON, arrays and invalid field types", async () => {
  for (const options of [
    { body: {} },
    { body: [email, password] },
    { body: { email: 1, password } },
    { body: { email, password: {} } },
    { body: { email: "invalid", password } },
    { raw: "{" },
  ]) {
    assert.equal((await request("login", options)).status, 400);
  }
});

test("protected route rejects missing, malformed, expired and incorrectly signed cookies", async () => {
  const sign = (key, expiry) =>
    "sgt_admin=" +
    jwt.sign({}, key, {
      subject: admin.id,
      issuer: "sgt-api",
      audience: "sgt-admin",
      expiresIn: expiry,
    });
  for (const cookie of [
    undefined,
    "sgt_admin=broken",
    sign(process.env.JWT_SECRET, -60),
    sign(secret(), 60),
  ]) {
    assert.equal((await request("me", { cookie })).status, 401);
  }
});

test("credentialed preflight permits the exact origin only", async () => {
  const response = await request("login", { method: "OPTIONS" });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(
    response.headers.get("access-control-allow-credentials"),
    "true",
  );
  const denied = await request("login", {
    method: "OPTIONS",
    source: "https://example.invalid",
  });
  assert.ok(!denied.headers.has("access-control-allow-origin"));
  assert.ok(!denied.headers.has("access-control-allow-credentials"));
});

test("login and logout reject absent, null, and untrusted Origin headers", async () => {
  for (const source of [
    null,
    "null",
    "http://localhost:51730",
    "https://example.invalid",
  ]) {
    for (const path of ["login", "logout"]) {
      const response = await request(path, { source });
      assert.equal(response.status, 403);
      assert.ok(!response.headers.has("set-cookie"));
    }
  }
});

test("logout expires the exact admin cookie and unauthenticated access fails", async () => {
  const response = await request("logout", { cookie: await login() });
  assert.equal(response.status, 200);
  const cleared = response.headers.get("set-cookie");
  assert.ok(
    cleared.startsWith("sgt_admin=;") &&
      cleared.includes("Path=/api/admin") &&
      cleared.includes("HttpOnly") &&
      cleared.includes("SameSite=Lax") &&
      cleared.includes("1970"),
  );
  assert.equal((await request("me")).status, 401);
});

test("a valid token cannot authenticate a removed administrator", async () => {
  const cookie = await login();
  await prisma.admin.delete({ where: { id: admin.id }, select: { id: true } });
  assert.equal((await request("me", { cookie })).status, 401);
});

test("production rejects missing secrets and insecure origins and sets Secure", () => {
  function check(key, source) {
    return spawnSync(
      process.execPath,
      [
        "-e",
        `
      const auth=require('./src/lib/adminAuth');
      auth.setSession({cookie(name, value, opts){if(!opts.secure)process.exit(2)}},'test-id');
    `,
      ],
      {
        cwd: join(__dirname, ".."),
        env: {
          NODE_ENV: "production",
          JWT_SECRET: key,
          FRONTEND_ORIGIN: source,
        },
      },
    );
  }
  assert.equal(check("", "https://example.invalid").status, 1);
  assert.equal(check(secret(), origin).status, 1);
  assert.equal(check(secret(), "https://example.invalid").status, 0);
});

test("repeated failed login attempts are rate limited", async () => {
  for (let i = 0; i <= 10; i++) {
    const response = await request("login", {
      body: { email, password: "wrong" },
    });
    if (response.status === 429) {
      assert.ok(response.headers.has("retry-after"));
      return;
    }
    assert.equal(response.status, 401);
  }
  assert.fail("Login rate limit did not activate");
});
