const test = require("node:test");
const assert = require("node:assert/strict");
process.env.SUBMISSION_LIMIT = "10";
process.env.DATABASE_URL = "postgresql://127.0.0.1:1/unreachable";
const app = require("../server");

test("independent limits for each public POST, unrelated requests unaffected", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await require("node:events").once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api/";
  for (const path of ["enquiries", "appointments"]) {
    const submit = () => fetch(base + path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    for (let i = 0; i < 10; i++) assert.equal((await submit()).status, 400);
    const blocked = await submit();
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
    assert.ok((await blocked.json()).error);
    assert.notEqual((await fetch(base + path, {headers:{Origin:"https://example.org"}})).status, 429);
  }
  assert.equal((await fetch(base + "health")).status, 200);
});
