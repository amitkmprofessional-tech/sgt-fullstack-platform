const prisma = require("../lib/prisma");
const {
  listRecords,
  positiveInteger,
  jsonObject,
} = require("../lib/adminCollection");

const select = {
  id: true,
  name: true,
  description: true,
  category: true,
  price: true,
  currency: true,
  isSamplePrice: true,
  imageUrl: true,
  createdAt: true,
  updatedAt: true,
};

function text(value, max) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= max &&
    !value.includes("\0")
  );
}

function validImage(value) {
  if (!text(value, 2048) || /[\s\\\x00-\x1f]/.test(value)) return false;
  if (value.startsWith("/")) return value.length > 1 && !value.startsWith("//");
  const url = URL.parse(value);
  return /^https?:\/\//i.test(value) && url && !url.username && !url.password;
}

const validators = {
  name: (value) => text(value, 150),
  description: (value) => text(value, 3000),
  category: (value) => text(value, 80),
  price: (value) =>
    Number.isInteger(value) && value >= 0 && value <= 2147483647,
  imageUrl: validImage,
};

function productData(req, partial) {
  if (!jsonObject(req)) return null;
  const entries = Object.entries(req.body);
  if (
    !entries.length ||
    (!partial && entries.length !== Object.keys(validators).length)
  )
    return null;
  const data = {};
  for (const [key, raw] of entries) {
    if (!Object.hasOwn(validators, key)) return null;
    const value = typeof raw === "string" ? raw.trim() : raw;
    if (!validators[key](value)) return null;
    data[key] = value;
  }
  return data;
}

const list = listRecords(prisma.product, { select });

async function create(req, res) {
  const data = productData(req, false);
  if (!data)
    return res
      .status(400)
      .json({
        error:
          "Provide valid name, description, category, price and imageUrl fields only.",
      });
  const product = await prisma.product.create({ data, select });
  res.status(201).json(product);
}

async function update(req, res) {
  if (!positiveInteger(req.params.id))
    return res.status(400).json({ error: "Invalid product ID." });
  const data = productData(req, true);
  if (!data)
    return res
      .status(400)
      .json({ error: "Invalid or unsupported product fields." });
  const product = await prisma.product.update({
    where: { id: Number(req.params.id) },
    data,
    select,
  });
  res.json(product);
}

async function remove(req, res) {
  if (
    !positiveInteger(req.params.id) ||
    req.body !== undefined ||
    req.headers["transfer-encoding"] ||
    Number(req.headers["content-length"]) > 0
  ) {
    return res
      .status(400)
      .json({ error: "Provide a valid product ID and no request body." });
  }
  await prisma.product.delete({
    where: { id: Number(req.params.id) },
    select: { id: true },
  });
  res.status(204).end();
}

module.exports = { list, create, update, remove };
