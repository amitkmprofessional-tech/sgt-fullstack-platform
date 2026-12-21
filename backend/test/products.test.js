const { before, test } = require("node:test");
const assert = require("node:assert/strict");
const api = require("../test-support/api")();

before(async () => {
  await api.ready;
  await api.prisma.product.createMany({ data: require("../src/data/products") });
});

async function get(path, status = 200) {
  const response = await fetch(`${api.base}/${path}`);
  assert.equal(response.status, status);
  return response.json();
}

test("health", async () => {
  assert.deepEqual(await get("health"), { status: "OK", service: "SGT API" });
});

test("all six products have sample prices and matching detail responses", async () => {
  const products = await get("products");
  assert.equal(products.length, 6);
  for (const product of products) {
    assert.equal(product.isSamplePrice, true);
    assert.equal(typeof product.price, "number");
    assert.deepEqual(await get("products/" + product.id), product);
  }
});

for (const [query, ids] of [
  ["search=mug", [1]],
  ["category=Gifts", [1, 2, 3]],
  ["category=home%20decor&search=LAMP", [6]],
  ["category=Accessories&search=mug", []],
]) {
  test(query, async () => {
    const items = await get("products?" + query);
    assert.deepEqual(items.map(item => item.id), ids);
  });
}

for (const [suffix, status] of [["/abc", 400], ["/999", 404], ["?search=a&search=b", 400], ["/%ZZ", 400]]) {
  test(suffix, async () => {
    assert.ok((await get("products" + suffix, status)).error);
  });
}
