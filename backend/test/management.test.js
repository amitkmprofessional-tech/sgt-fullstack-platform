const { before, test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { hashPassword } = require("../src/lib/password");

const old = { enquiries: randomUUID(), appointments: randomUUID() };
const api = require("../test-support/api")({
  async beforeMigration(name, db) {
    if (name !== "20261221090000_submission_status") return;
    await db.query(
      `INSERT INTO "Enquiry" (id,name,phone,product,message,"createdAt")
      VALUES ($1,'Test','0000000000','Cup','Original','2020-01-01')`,
      [old.enquiries],
    );
    await db.query(
      `INSERT INTO "Appointment" (id,name,phone,service,message,"preferredDate","createdAt")
      VALUES ($1,'Test','0000000000','Ink','Original','2027-02-03','2020-01-01')`,
      [old.appointments],
    );
  },
});

let cookie;
before(async () => {
  await api.ready;
  const email = randomUUID() + "@example.invalid";
  const password = randomBytes(24).toString("hex");
  await api.prisma.admin.create({
    data: { email, passwordHash: await hashPassword(password) },
    select: { id: true },
  });
  const login = await fetch(api.base + "/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: api.origin },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];
});

async function call(method, path, status, body, options = {}) {
  const headers = {
    "Content-Type": options.type || "application/json",
    Origin: options.origin || api.origin,
  };
  if (!options.anonymous && !options.public) headers.Cookie = cookie;
  const res = await fetch(
    api.base + (options.public ? "/" : "/admin/") + path,
    {
      method,
      headers,
      body: options.raw ?? JSON.stringify(body),
    },
  );
  assert.equal(res.status, status, method + " " + path);
  if (!options.public)
    assert.equal(res.headers.get("cache-control"), "no-store");
  if (status === 204) return;
  const result = await res.json();
  if (status >= 400) assert.equal(typeof result.error, "string");
  return result;
}

const product = {
  name: "Test mug",
  description: "Printed ceramic",
  category: "Gifts",
  price: 300,
  imageUrl: "/0.webp",
};
for (const [method, path] of [
  ["GET", "products"],
  ["POST", "products"],
  ["PATCH", "products/1"],
  ["DELETE", "products/1"],
  ...Object.entries(old).flatMap(([key, id]) => [
    ["GET", key],
    ["GET", key + "/" + id],
    ["PATCH", key + "/" + id],
  ]),
]) {
  test(
    method +
      " " +
      path.split("/")[0] +
      " requires login" +
      (path.includes("/") ? " (detail)" : ""),
    async () => {
      await call(method, path, 401, undefined, { anonymous: true });
    },
  );
}

test("admin writes reject untrusted origins, wrong content types and malformed JSON", async () => {
  await call("POST", "products", 403, product, {
    origin: "https://example.invalid",
  });
  await call("POST", "products", 400, product, { type: "text/plain" });
  await call("POST", "products", 400, null, { raw: "{" });
  await call("PATCH", "appointments/" + old.appointments, 400, null, {
    raw: "{",
  });
});

test("product lifecycle preserves the public shape and supports database pagination", async () => {
  const first = await call("POST", "products", 201, product);
  const second = await call("POST", "products", 201, {
    ...product,
    name: "Second",
    imageUrl: "https://example.invalid/photo.webp",
  });
  const page = await call("GET", "products?page=2&limit=1", 200);
  assert.deepEqual(page.pagination, {
    page: 2,
    limit: 1,
    total: 2,
    totalPages: 2,
  });
  assert.deepEqual(page.data, [first]);
  const changed = await call("PATCH", "products/" + first.id, 200, {
    price: 0,
    name: "  Mug  ",
  });
  assert.equal(changed.price, 0);
  assert.equal(changed.name, "Mug");
  const visible = await call("GET", "products/" + first.id, 200, undefined, {
    public: true,
  });
  assert.deepEqual(visible, {
    ...product,
    id: first.id,
    name: "Mug",
    price: 0,
    currency: "INR",
    isSamplePrice: true,
  });
  await call("DELETE", "products/" + first.id, 204);
  await call("GET", "products/" + first.id, 404, undefined, { public: true });
  await call("DELETE", "products/" + second.id, 204);
});

test("invalid product fields, unknown keys, out-of-range IDs and missing rows", async () => {
  for (const invalid of [
    { name: " " },
    { description: [] },
    { category: 1 },
    { price: -1 },
    { price: 2.4 },
    { price: "1" },
    { price: 2147483648 },
    { imageUrl: "javascript:alert(1)" },
    { imageUrl: "//host/a" },
    { imageUrl: "not a url" },
    { id: 1 },
    { createdAt: "date" },
    { constructor: 1 },
  ]) {
    await call("POST", "products", 400, { ...product, ...invalid });
    await call("PATCH", "products/1", 400, invalid);
  }
  for (const body of [[], {}, null, { price: 10 }])
    await call("POST", "products", 400, body);
  await call("PATCH", "products/1", 400, {});
  for (const id of ["0", "-1", "1.5", "abc", "2147483648"]) {
    await call("PATCH", "products/" + id, 400, { price: 0 });
    await call("DELETE", "products/" + id, 400);
  }
  await call("PATCH", "products/999", 404, { price: 20 });
  await call("DELETE", "products/999", 404);
});

test("invalid and duplicate pagination or filter parameters are rejected", async () => {
  for (const path of [
    "products?limit=101",
    "products?limit=0",
    "products?status=PENDING",
    "products?page=-1",
    "enquiries?page=1.5",
    "appointments?page=1&page=2",
    "enquiries?status=PENDING&status=CONTACTED",
  ]) {
    await call("GET", path, 400);
  }
});

for (const [path, statuses] of [
  ["enquiries", ["CONTACTED", "COMPLETED", "PENDING"]],
  ["appointments", ["CONFIRMED", "COMPLETED", "CANCELLED", "PENDING"]],
]) {
  const fields =
    path === "enquiries"
      ? { product: "Frame" }
      : { service: "Script", preferredDate: "2028-02-29" };
  test(
    path +
      " migration preserves existing submissions and defaults status to PENDING",
    async () => {
      const row = await call("GET", path + "/" + old[path], 200);
      assert.equal(row.status, "PENDING");
      assert.equal(row.message, "Original");
      assert.equal(row.id, old[path]);
      assert.equal(row.createdAt, "2020-01-01T00:00:00.000Z");
    },
  );

  test(
    path +
      " newest-first list, filtering, status-only updates and public contract",
    async () => {
      const body = {
        name: "Tester",
        phone: "0000000000",
        message: "Request",
        ...fields,
      };
      const created = await call(
        "POST",
        path,
        201,
        { ...body, status: "COMPLETED" },
        { public: true },
      );
      const { id, createdAt, ...returned } = created;
      assert.deepEqual(returned, body);
      const list = await call("GET", path, 200);
      assert.deepEqual(list.pagination, {
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
      });
      assert.deepEqual(list.data[0], { ...created, status: "PENDING" });
      const page = await call("GET", path + "?page=2&limit=1", 200);
      assert.equal(page.data[0].id, old[path]);
      assert.equal(page.pagination.totalPages, 2);
      for (const status of statuses) {
        const updated = await call("PATCH", path + "/" + id, 200, { status });
        assert.deepEqual(updated, { ...created, status });
        assert.deepEqual(await call("GET", path + "/" + id, 200), updated);
        const filtered = await call("GET", path + "?status=" + status, 200);
        assert.equal(filtered.pagination.total, status === "PENDING" ? 2 : 1);
        assert.deepEqual(filtered.data[0], updated);
      }
      const empty = await call("GET", path + "?status=COMPLETED", 200);
      assert.deepEqual(empty, {
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });
    },
  );

  test(
    path +
      " rejects forbidden fields, invalid statuses, malformed and unknown UUIDs",
    async () => {
      const target = path + "/" + old[path];
      const invalid = path === "appointments" ? "CONTACTED" : "CONFIRMED";
      for (const body of [
        {},
        { status: invalid },
        { status: [] },
        { status: "pending" },
        [],
        null,
        ...["name", "phone", "message", ...Object.keys(fields)].map((key) => ({
          status: "COMPLETED",
          [key]: "override",
        })),
      ]) {
        await call("PATCH", target, 400, body);
      }
      await call("GET", path + "?status=" + invalid, 400);
      for (const method of ["GET", "PATCH"]) {
        const body = method === "PATCH" ? { status: "COMPLETED" } : undefined;
        await call(method, path + "/abc", 400, body);
        await call(method, path + "/" + randomUUID(), 404, body);
      }
      assert.equal((await call("GET", target, 200)).status, "PENDING");
    },
  );
}

test("database errors are sanitized without logging request details", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  // Force a real Prisma missing-table error only inside this disposable DB.
  await api.prisma.$executeRaw`ALTER TABLE "Enquiry" RENAME TO "UnavailableEnquiry"`;
  try {
    const result = await call("GET", "enquiries", 500);
    assert.deepEqual(result, { error: "Internal server error." });
    assert.deepEqual(log.mock.calls[0].arguments, ["Internal API error", "GET"]);
  } finally {
    await api.prisma.$executeRaw`ALTER TABLE "UnavailableEnquiry" RENAME TO "Enquiry"`;
  }
});
