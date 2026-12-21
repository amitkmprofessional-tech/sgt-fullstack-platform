const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../src/lib/config");

test("local and production bindings", () => {
  assert.equal(config({}).host, "127.0.0.1");
  assert.equal(config({}).port, 5002);
  assert.equal(config({ NODE_ENV: "production" }).host, "0.0.0.0");
  assert.equal(config({ HOST: "::1" }).host, "::1");
  assert.equal(config({ PORT: "10000" }).port, 10000);
});
test("reject unsafe settings", () => {
  for (const env of [{ PORT: "0" }, { PORT: "65536" }, { HOST: "*" },
    { TRUST_PROXY: "true" }, { TRUST_PROXY: "1" }, { SUBMISSION_LIMIT: "-1" },
    { SHUTDOWN_MS: "NaN" }]) assert.throws(() => config(env));
});
