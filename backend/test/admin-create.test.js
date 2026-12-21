const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { PassThrough } = require("node:stream");
const { setImmediate: tick } = require("node:timers/promises");
const bcrypt = require("bcrypt");
const { hashPassword, verifyPassword } = require("../src/lib/password");
const {
  validateCredentials,
  createFirstAdmin,
  promptCredentials,
  runSetup,
} = require("../scripts/create-admin");

const secret = () => randomBytes(24).toString("hex");
const email = "  Admin@Example.COM ";
const password = secret();
const prompt = async () => ({ email, password, confirmation: password });

test("bcrypt cost 12, distinct from plaintext, accepts correct and rejects incorrect password", async () => {
  const hash = await hashPassword(password);
  assert.ok(hash !== password && hash.startsWith("$2b$"));
  assert.equal(bcrypt.getRounds(hash), 12);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword(secret(), hash), false);
});

test("72 UTF-8 bytes accepted, longer inputs rejected before bcrypt truncation", async () => {
  const exact = "é".repeat(36);
  const over = exact + "a";
  const hash = await hashPassword(exact);
  assert.equal(await verifyPassword(exact, hash), true);
  await assert.rejects(hashPassword(over), /72 UTF-8 bytes/);
  await assert.rejects(verifyPassword(over, hash), /72 UTF-8 bytes/);
  assert.throws(() => validateCredentials(email, over, over), /72 UTF-8 bytes/);
});

test("normalizes email and rejects malformed addresses", () => {
  assert.equal(
    validateCredentials(email, password, password),
    "admin@example.com",
  );
  for (const bad of [
    "",
    "admin",
    "a@b",
    "@example.com",
    "a@@example.com",
    "a b@example.com",
    "a@.com",
    "a..b@example.com",
  ]) {
    assert.throws(
      () => validateCredentials(bad, password, password),
      /valid email/,
    );
  }
});

test("rejects short passwords and mismatched confirmation", () => {
  const short = password.slice(0, 14);
  assert.throws(
    () => validateCredentials(email, short, short),
    /15 characters/,
  );
  assert.throws(
    () => validateCredentials(email, password, secret()),
    /do not match/,
  );
});

test("terminal hides both secrets and restores terminal mode", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  input.isTTY = output.isTTY = true;
  input.setRawMode = (value) => {
    input.isRaw = value;
  };
  let text = "";
  output.on("data", (chunk) => {
    text += chunk;
  });
  const confirmation = secret();
  const answer = promptCredentials(input, output);
  for (const line of [email, password, confirmation]) {
    input.write(line + "\r");
    await tick();
  }
  const result = await answer;
  assert.ok(
    result.password === password && result.confirmation === confirmation,
  );
  assert.ok(text.includes("Password: ") && text.includes("Confirm password: "));
  assert.ok(!text.includes(password) && !text.includes(confirmation));
  assert.equal(input.isRaw, false);
});

// No Prisma singleton, database connection or real account is used by this suite.
function fakeDb() {
  const db = {
    row: null,
    locked: false,
    admin: {
      findFirst: async () => db.row,
      create: async ({ data, select }) => {
        assert.ok(db.locked);
        assert.deepEqual(select, { id: true, email: true, createdAt: true });
        assert.equal(db.row, null);
        db.row = data;
      },
    },
    $transaction: async (fn) => fn(db),
    $executeRaw: async ([sql]) => {
      assert.match(sql, /LOCK TABLE "Admin" IN SHARE ROW EXCLUSIVE MODE/);
      db.locked = true;
    },
  };
  return db;
}

test("creates only the first account with normalized email and a verifiable hash", async () => {
  const db = fakeDb();
  await createFirstAdmin(db, prompt);
  assert.equal(db.row.email, "admin@example.com");
  assert.deepEqual(Object.keys(db.row).sort(), ["email", "passwordHash"]);
  assert.ok(await verifyPassword(password, db.row.passwordHash));
  await assert.rejects(
    createFirstAdmin(db, () => assert.fail("unexpected prompt")),
    /already exists/,
  );
});

test("an account created during prompting prevents insertion after locking", async () => {
  const db = fakeDb();
  await assert.rejects(
    createFirstAdmin(db, () => {
      db.row = { id: "existing" };
      return prompt();
    }),
    /already exists/,
  );
  assert.ok(db.locked && db.row.id === "existing");
});

test("rejects whitespace-only passwords and counts Unicode code points", async () => {
  const blank = " \t\u2003".repeat(6);
  assert.throws(() => validateCredentials(email, blank, blank), /whitespace/);
  await assert.rejects(hashPassword(blank), /whitespace/);
  const short = "🔑".repeat(14);
  assert.throws(
    () => validateCredentials(email, short, short),
    /15 characters/,
  );
  assert.equal(
    validateCredentials(email, short + "a", short + "a"),
    "admin@example.com",
  );
});

function terminal({ raw = false, running = false } = {}) {
  const input = new PassThrough();
  const output = new PassThrough();
  input.isTTY = output.isTTY = true;
  const rawModes = [];
  input.isRaw = raw;
  input.setRawMode = (value) => {
    rawModes.push(value);
    input.isRaw = value;
  };
  if (running) input.resume();
  else input.pause();
  let text = "";
  output.on("data", (chunk) => {
    text += chunk;
  });
  const counts = () =>
    [input, output].map((stream) =>
      ["data", "end", "close", "error"].map((event) =>
        stream.listenerCount(event),
      ),
    );
  const baseline = counts();
  return {
    input,
    output,
    text: () => text,
    check() {
      assert.deepEqual(rawModes, [true, raw]);
      assert.equal(input.isRaw, raw);
      assert.deepEqual(counts(), baseline);
      if (!input.readableEnded) assert.equal(input.readableFlowing, running);
    },
  };
}

test("single multiline paste never echoes any secret characters and restores running raw input", async () => {
  const tty = terminal({ raw: true, running: true });
  const answer = promptCredentials(tty.input, tty.output);
  const confirmation = secret();
  tty.input.write(email + "\r\n" + password + "\r\n" + confirmation + "\r\n");
  const value = await answer;
  assert.ok(value.password === password && value.confirmation === confirmation);
  assert.ok(
    tty.text() ===
      "Administrator email: " +
        email +
        "\r\nPassword: \r\nConfirm password: \r\n",
  );
  tty.check();
});

test("UTF-8 split across chunks, both backspace keys and confirmation remain hidden", async () => {
  const tty = terminal();
  const answer = promptCredentials(tty.input, tty.output);
  const bytes = Buffer.from(
    email + "\n" + password + "🔑\x7f\n" + password + "X\b",
  );
  for (const byte of bytes) tty.input.write(Buffer.from([byte]));
  await tick();
  assert.ok(tty.text().endsWith("Password: \r\nConfirm password: "));
  tty.input.write("\n");
  const value = await answer;
  assert.ok(value.password === password && value.confirmation === password);
  tty.check();
});

for (const [stage, prefix] of [
  ["email", ""],
  ["password", email + "\r"],
  ["confirmation", email + "\r" + password + "\r"],
]) {
  for (const [action, stop] of [
    ["Ctrl+C", (input) => input.write("\x03")],
    ["Ctrl+D", (input) => input.write("\x04")],
    ["EOF", (input) => input.end()],
  ]) {
    test(
      action + " during " + stage + " cancels and cleans up once",
      async () => {
        const tty = terminal();
        const answer = promptCredentials(tty.input, tty.output);
        tty.input.write(prefix);
        stop(tty.input);
        await assert.rejects(answer, /cancelled/);
        assert.ok(!tty.text().includes(password));
        tty.check();
      },
    );
  }
}

for (const stream of ["input", "output"]) {
  test(
    stream + " errors reject safely, restore terminal and disconnect once",
    async () => {
      const tty = terminal();
      const db = fakeDb();
      let disconnects = 0;
      db.$disconnect = async () => {
        disconnects++;
      };
      const result = runSetup(db, () =>
        promptCredentials(tty.input, tty.output),
      );
      await tick();
      tty.input.write(email + "\r" + password);
      tty[stream].emit("error", new Error("synthetic stream failure"));
      await assert.rejects(result, /Terminal input or output failed/);
      assert.equal(disconnects, 1);
      assert.ok(!tty.text().includes(password));
      assert.equal(db.row, null);
      tty.check();
    },
  );
}

test("failed asynchronous output write is handled", async () => {
  const tty = terminal();
  tty.output._write = (chunk, encoding, callback) =>
    setImmediate(callback, new Error("write failed"));
  await assert.rejects(
    promptCredentials(tty.input, tty.output),
    /Terminal input or output failed/,
  );
  tty.check();
});

test("successful commit followed by disconnect failure reports both outcomes", async () => {
  const db = fakeDb();
  db.$disconnect = async () => {
    throw new Error("synthetic disconnect failure");
  };
  await assert.rejects(
    runSetup(db, prompt),
    /created successfully, but database disconnection failed/,
  );
  assert.ok(db.row);
});

test("a pending write can fail after cancellation without a second cleanup", async () => {
  const tty = terminal();
  let completeWrite;
  tty.output._write = (chunk, encoding, callback) => {
    completeWrite = callback;
  };
  const answer = promptCredentials(tty.input, tty.output);
  tty.input.write("\x03");
  await assert.rejects(answer, /cancelled/);
  completeWrite(new Error("delayed output failure"));
  await tick();
  tty.check();
});

test("a synchronous terminal write failure restores the initial terminal state", async () => {
  const tty = terminal({ raw: true, running: true });
  tty.output.write = () => { throw new Error("write failed"); };
  await assert.rejects(promptCredentials(tty.input, tty.output), /output failed/);
  tty.check();
});

test("secret input preserves tabs without echo and whitespace cannot verify", async () => {
  const tty = terminal();
  const pass = password + "\t";
  const answer = promptCredentials(tty.input, tty.output);
  tty.input.write(email + "\n" + pass + "\n" + pass + "\n");
  const values = await answer;
  assert.ok(values.password === pass && values.confirmation === pass);
  assert.ok(!tty.text().includes(password) && !tty.text().includes("\t"));
  tty.check();
  const spaces = " ".repeat(15);
  const invalidHash = await bcrypt.hash(spaces, 4);
  assert.equal(await verifyPassword(spaces, invalidHash), false);
});
