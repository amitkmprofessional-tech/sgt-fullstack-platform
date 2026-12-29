import test from "node:test";
import assert from "node:assert/strict";
import { checkSession } from "../src/services/session.js";

const wait = async () => {};
test("cold start recovers after gateway errors and timeout", async () => {
  const failures = [502, 503, 504, 0];
  const result = await checkSession(async path => {
    assert.equal(path, "auth/me");
    if (failures.length) throw { status: failures.shift() };
    return true;
  }, { wait });
  assert.equal(result, true);
});
for (const status of [401, 403, 429, 502]) {
  test("bounded calls for HTTP " + status, async () => {
    let count = 0;
    await assert.rejects(checkSession(async () => {
      count++;
      throw { status };
    }, { wait }), { status });
    assert.equal(count, status === 502 ? 7 : 1);
  });
}
test("unmount cancels pending retry", async () => {
  const controller = new AbortController();
  const pending = checkSession(async () => { throw { status: 502 }; }, {
    signal: controller.signal,
    onRetry: () => queueMicrotask(() => controller.abort()),
  });
  await assert.rejects(pending, {name:"AbortError"});
});
