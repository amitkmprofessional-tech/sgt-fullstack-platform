const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { Client } = require("pg");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const bcrypt = require("bcrypt");
const { createFirstAdmin } = require("../scripts/create-admin");
require("dotenv").config({ quiet: true });

function credentials() {
  const password = randomBytes(32).toString("hex");
  return {
    email: randomUUID() + "@example.invalid",
    password,
    confirmation: password,
  };
}

test("first administrator on disposable PostgreSQL", async (t) => {
  const database = "sgt_admin_test_" + randomUUID().replaceAll("-", "");
  const url = new URL(process.env.DATABASE_URL);
  assert.match(database, /^sgt_admin_test_[a-f0-9]{32}$/);
  assert.notEqual(decodeURIComponent(url.pathname.slice(1)), database);
  // Never let connection-string options override the selected database.
  url.search = "";
  url.pathname = "/postgres";
  const maintenance = new Client({ connectionString: url.href });
  url.pathname = "/" + database;
  const connectionString = url.href;
  const clients = [];
  let created = false;
  async function verify(db) {
    const rows = await db.$queryRaw`SELECT current_database() AS db`;
    assert.ok(rows[0].db === database, "Unexpected Prisma database; aborting.");
  }
  async function connect() {
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    clients.push(client);
    await verify(client);
    return client;
  }

  try {
    await maintenance.connect();
    const check = await maintenance.query("SELECT current_database() AS db");
    assert.ok(check.rows[0].db === "postgres");
    await maintenance.query(
      'CREATE DATABASE "' + database + '" TEMPLATE template0',
    );
    created = true;
    const setup = new Client({ connectionString });
    try {
      await setup.connect();
      const result = await setup.query("SELECT current_database() AS db");
      assert.ok(
        result.rows[0].db === database,
        "Unexpected migration database; aborting.",
      );
      await setup.query(
        await readFile(
          join(
            __dirname,
            "../prisma/migrations/20261220173812_init/migration.sql",
          ),
          "utf8",
        ),
      );
    } finally {
      await setup.end();
    }

    const a = await connect();
    const b = await connect();
    // Node subtests record failures without rejecting the parent promise.
    async function step(name, run) {
      let completed = false;
      await t.test(name, async () => {
        await verify(a);
        await verify(b);
        await run();
        completed = true;
      });
      if (!completed)
        throw new Error(
          "Integration step failed; aborting remaining operations.",
        );
    }
    const first = credentials();
    await step(
      "creates one account, persists after reconnect and verifies bcrypt",
      async () => {
        await createFirstAdmin(a, async () => first);
        const original = await a.admin.findFirstOrThrow({
          select: { id: true },
        });
        await a.$disconnect();
        await verify(a);
        const rows = await a.admin.findMany();
        assert.equal(rows.length, 1);
        const record = rows[0];
        assert.ok(record.id === original.id && record.email === first.email);
        assert.ok(
          record.passwordHash !== first.password &&
            record.passwordHash.startsWith("$2b$"),
        );
        assert.equal(bcrypt.getRounds(record.passwordHash), 12);
        assert.ok(await bcrypt.compare(first.password, record.passwordHash));
        assert.ok(
          !(await bcrypt.compare(credentials().password, record.passwordHash)),
        );
      },
    );

    await step("sequential duplicate is blocked before prompting", async () => {
      await assert.rejects(
        createFirstAdmin(b, () => assert.fail("unexpected prompt")),
        /already exists/,
      );
      assert.equal(await b.admin.count(), 1);
    });

    await verify(a);
    await a.admin.deleteMany();
    await step(
      "two different emails race through independent Prisma clients",
      async () => {
        const ready = Promise.withResolvers();
        let arrivals = 0;
        const contenders = [credentials(), credentials()];
        const timer = setTimeout(
          () => ready.reject(new Error("Prompt barrier timeout")),
          5000,
        );
        try {
          const results = await Promise.allSettled(
            [a, b].map((db, index) =>
              createFirstAdmin(db, async () => {
                if (++arrivals === 2) ready.resolve();
                await ready.promise;
                return contenders[index];
              }),
            ),
          );
          assert.equal(arrivals, 2);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
          );
          const loser = results.find((r) => r.status === "rejected");
          assert.ok(loser.reason.message.includes("already exists"));
          const rows = await a.admin.findMany({ select: { email: true } });
          assert.equal(rows.length, 1);
          assert.ok(
            rows[0].email ===
              contenders[results.findIndex((r) => r.status === "fulfilled")]
                .email,
          );
        } finally {
          clearTimeout(timer);
        }
      },
    );

    await verify(b);
    await b.admin.deleteMany();
    await step(
      "a real unique constraint failure rolls back the first insert and releases the lock",
      async () => {
        // Repeat the same INSERT inside the interactive transaction to force P2002.
        const failing = a.$extends({
          query: {
            admin: {
              async create({ args, query }) {
                await query(args);
                return query(args);
              },
            },
          },
        });
        await assert.rejects(
          createFirstAdmin(failing, credentials),
          (error) => error.code === "P2002",
        );
        assert.equal(await b.admin.count(), 0);
        await createFirstAdmin(b, credentials);
        assert.equal(await b.admin.count(), 1);
      },
    );
  } finally {
    try {
      const closed = await Promise.allSettled(
        clients.map((client) => client.$disconnect()),
      );
      if (created) await maintenance.query('DROP DATABASE "' + database + '"');
      assert.ok(
        closed.every((r) => r.status === "fulfilled"),
        "Prisma cleanup failed",
      );
    } finally {
      await maintenance.end();
    }
  }
});
