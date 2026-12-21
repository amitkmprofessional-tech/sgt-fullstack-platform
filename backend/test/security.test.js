const test = require("node:test");
const assert = require("node:assert/strict");
const headers = require("../src/middleware/securityHeaders");
for (const production of [true, false]) {
  test("API headers production=" + production, () => {
    const res = { setHeader(k,v) { this[k.toLowerCase()] = v; }, removeHeader() {} };
    headers(production)({}, res, (err) => assert.ifError(err));
    assert.equal(res["x-frame-options"], "DENY");
    assert.equal(res["x-content-type-options"], "nosniff");
    assert.match(res["content-security-policy"], /default-src 'none'/);
    assert.equal(Boolean(res["strict-transport-security"]), production);
  });
}
test("ignore forwarded client addresses", () => {
  process.env.DATABASE_URL = "postgresql://127.0.0.1:1/unreachable";
  const app = require("../server");
  const req = Object.create(app.request);
  req.socket = { remoteAddress: "127.0.0.1" };
  req.headers = { "x-forwarded-for": "192.0.2.44" };
  assert.equal(req.ip, "127.0.0.1");
});
