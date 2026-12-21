const test = require("node:test");
const assert = require("node:assert/strict");
const readiness = require("../src/lib/readiness");
for (const state of ["ready", "error", "timeout", "draining"]) {
  test("readiness " + state, async () => {
    let calls = 0;
    const probe = readiness({ async $queryRaw() {
      calls++;
      if (state === "error") throw Error("private");
      if (state === "timeout") return new Promise(() => {});
      return [1];
    } }, 20);
    const res = {
      code: 200, set(k,v) { this[k] = v; },
      status(n) { this.code = n; return this; }, json(body) { return body; },
    };
    const result = await probe({ app: { locals: { draining: state === "draining" } } }, res);
    assert.equal(res.code, state === "ready" ? 200 : 503);
    assert.deepEqual(result, {status: state === "ready" ? "ready" : "unavailable"});
    assert.equal(res["Cache-Control"], "no-store");
    assert.equal(calls, state === "draining" ? 0 : 1);
  });
}
