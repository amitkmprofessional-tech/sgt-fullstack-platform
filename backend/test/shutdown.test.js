const test = require("node:test");
const assert = require("node:assert/strict");
const install = require("../src/lib/shutdown");
const { EventEmitter } = require("node:events");

test("signals drain once before disconnecting", async () => {
  const runtime = new EventEmitter();
  const app = {locals:{}};
  const events = [];
  let finish;
  const stop = install({close(cb) { events.push("close"); finish = cb; }},
    app, { $disconnect() { events.push("disconnect"); } }, 1000, runtime);
  runtime.emit("SIGINT");
  runtime.emit("SIGTERM");
  assert.equal(app.locals.draining, true);
  assert.deepEqual(events, ["close"]);
  finish();
  await stop();
  assert.deepEqual(events, ["close", "disconnect"]);
  assert.deepEqual(runtime.eventNames(), []);
});
test("hard deadline terminates stalled shutdown", async () => {
  const runtime = new EventEmitter();
  const events = [];
  runtime.exit = code => events.push(code);
  let finish;
  const stop = install({close(cb) { finish = cb; }, closeAllConnections() { events.push("force"); }},
    {locals:{}}, {async $disconnect() {}}, 5, runtime);
  const pending = stop();
  await new Promise(resolve => setTimeout(resolve, 25));
  finish();
  await pending;
  assert.deepEqual(events, ["force", 1]);
});
