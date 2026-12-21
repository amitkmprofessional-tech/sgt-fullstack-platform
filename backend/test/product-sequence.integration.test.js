const test = require("node:test");
const assert = require("node:assert/strict");
const seed = require("../prisma/seed");
const api = require("../test-support/api")();

test("database readiness succeeds on the isolated database", async () => {
  const result = await fetch(api.base + "/ready");
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { status: "ready" });
});

test("automatic seed IDs leave the next insert free and repeat seeding preserves edits", async () => {
  const db = api.prisma;
  assert.equal(await seed(db), 6);
  const { id, createdAt, updatedAt, ...data } = await db.product.findFirst({orderBy:{id:"asc"}});
  const next = await db.product.create({ data });
  assert.equal(next.id, 7);
  await db.product.update({where:{id}, data:{name:"Edited"}});
  assert.equal(await seed(db), 0);
  assert.equal((await db.product.findUnique({where:{id}})).name, "Edited");
  assert.equal(await db.product.count(), 7);

  // Simulate the legacy explicit-ID seed at the next unused serial value.
  await db.product.create({data:{...data, id:next.id + 1}});
  await assert.rejects(db.product.create({data}), {code:"P2002"});
});
