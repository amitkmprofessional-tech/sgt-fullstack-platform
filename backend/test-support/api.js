const { before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID, randomBytes } = require("node:crypto");
const { readFile, readdir } = require("node:fs/promises");
const { join } = require("node:path");
const { Client } = require("pg");
require("dotenv").config({ quiet: true });

// Each node:test file runs in its own process. Point Prisma at a fresh database
// before loading the singleton or Express, and verify both connections.
module.exports = function isolatedApi({ beforeMigration } = {}) {
  const database = "sgt_api_test_" + randomUUID().replaceAll("-", "");
  const url = new URL(process.env.DATABASE_URL);
  assert.notEqual(decodeURIComponent(url.pathname.slice(1)), database);
  url.search = "";
  url.pathname = "/postgres";
  const maintenance = new Client({ connectionString: url.href });
  url.pathname = "/" + database;
  Object.assign(process.env, {
    NODE_ENV: "test",
    JWT_SECRET: randomBytes(32).toString("hex"),
    JWT_EXPIRES_IN: "30m",
    FRONTEND_ORIGIN: "http://localhost:5173",
    DATABASE_URL: url.href,
  });
  const api = { origin: process.env.FRONTEND_ORIGIN };
  let created = false;
  api.ready = (async () => {
    await maintenance.connect();
    assert.ok(
      (await maintenance.query("SELECT current_database() AS db")).rows[0]
        .db === "postgres",
    );
    await maintenance.query(
      'CREATE DATABASE "' + database + '" TEMPLATE template0',
    );
    created = true;
    const setup = new Client({ connectionString: url.href });
    try {
      await setup.connect();
      assert.ok(
        (await setup.query("SELECT current_database() AS db")).rows[0].db ===
          database,
      );
      const root = join(__dirname, "../prisma/migrations");
      const dirs = (await readdir(root, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();
      for (const name of dirs) {
        await beforeMigration?.(name, setup);
        await setup.query(
          await readFile(join(root, name, "migration.sql"), "utf8"),
        );
      }
    } finally {
      await setup.end();
    }
    api.prisma = require("../src/lib/prisma");
    assert.ok(
      (await api.prisma.$queryRaw`SELECT current_database() AS db`)[0].db ===
        database,
    );
    api.server = require("../server").listen(0, "127.0.0.1");
    await once(api.server, "listening");
    api.base = "http://127.0.0.1:" + api.server.address().port + "/api";
  })();
  before(() => api.ready);

  after(async () => {
    try {
      if (api.server) await new Promise((resolve) => api.server.close(resolve));
      await api.prisma?.$disconnect();
    } finally {
      try {
        if (created)
          await maintenance.query('DROP DATABASE "' + database + '"');
      } finally {
        await maintenance.end();
      }
    }
  });
  return api;
};
