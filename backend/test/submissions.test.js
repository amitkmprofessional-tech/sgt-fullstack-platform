const { test } = require("node:test");
const assert = require("node:assert/strict");
// Keep validation cases independent of the separate rate-limit tests.
process.env.SUBMISSION_LIMIT = "100";
const api = require("../test-support/api")();

async function request(path, status, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(`${api.base}/${path}`, options);
  assert.equal(response.status, status);
  if (!options && status === 200) assert.equal(response.headers.get("cache-control"), "no-store");
  const result = await response.json();
  if (status === 400) assert.ok(result.error);
  return result;
}

const customer = { name: "Amit", phone: "9999999999" };
const examples = {
  enquiries: { ...customer, product: "Customized Mug", message: "I want a customized birthday mug" },
  appointments: { ...customer, preferredDate: "2027-01-15", service: "Tattoo", message: "I want a small tattoo" },
};

for (const [path, body] of Object.entries(examples)) {
  test(path + " creates and retrieves independent records", async () => {
    assert.deepEqual(await request(path, 200), []);
    const first = await request(path, 201, { ...body, name: "  Amit  ", phone: " 9999999999 ", id: "ignored", extra: true });
    await new Promise(resolve => setTimeout(resolve, 5));
    const second = await request(path, 201, body);
    for (const { id, createdAt, ...fields } of [first, second]) {
      assert.ok(id && id !== "ignored");
      assert.equal(new Date(createdAt).toISOString(), createdAt);
      assert.deepEqual(fields, body);
    }
    assert.notEqual(first.id, second.id);
    await api.prisma.$disconnect();
    assert.deepEqual(await request(path, 200), [second, first]);
    const model = path === "enquiries" ? api.prisma.enquiry : api.prisma.appointment;
    const stored = await model.findUnique({ where: { id: first.id } });
    assert.equal(stored.message, body.message);
  });

  test(path + " blocks production, unset environments and cross-origin reads", async (t) => {
    t.after(() => { process.env.NODE_ENV = "test"; });
    process.env.NODE_ENV = "production";
    await request(path, 404);
    delete process.env.NODE_ENV;
    await request(path, 404);
    process.env.NODE_ENV = "development";
    const response = await fetch(`${api.base}/${path}`, {
      headers: { Origin: "https://example.com" },
    });
    assert.equal(response.status, 404);
    await request(path, 200);
  });

  test(path + " rejects arrays and malformed JSON", async () => {
    await request(path, 400, []);
    const response = await fetch(`${api.base}/${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
    });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  });

  test(path + " rejects missing and blank fields", async () => {
    for (const key of Object.keys(body)) {
      for (const value of [undefined, "   "]) {
        const result = await request(path, 400, { ...body, [key]: value });
        assert.ok(result.error.includes(key));
      }
    }
  });

  test(path + " rejects invalid phones without saving them", async () => {
    const initial = await request(path, 200);
    for (const phone of ["123", "99999999999", "999999999x", 9999999999]) {
      const result = await request(path, 400, { ...body, phone });
      assert.match(result.error, /phone/);
    }
    assert.deepEqual(await request(path, 200), initial);
  });
}

test("appointments reject invalid calendar dates", async () => {
  for (const preferredDate of ["2027-02-29", "15/01/2027", "2027-13-01"]) {
    const result = await request("appointments", 400, { ...examples.appointments, preferredDate });
    assert.match(result.error, /preferredDate/);
  }
});
