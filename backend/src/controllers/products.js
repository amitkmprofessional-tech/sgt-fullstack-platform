const prisma = require("../lib/prisma");

const select = {
  id: true,
  name: true,
  description: true,
  category: true,
  price: true,
  currency: true,
  isSamplePrice: true,
  imageUrl: true,
};

// Prisma uses ILIKE on PostgreSQL. Treat user-entered wildcards as literal text.
function literalPattern(value) {
  return value.trim().replace(/[\\%_]/g, "\\$&");
}

async function listProducts(req, res, next) {
  try {
    const { search = "", category = "" } = req.query;
    if (typeof search !== "string" || typeof category !== "string") {
      return res.status(400).json({ error: "Supply search and category at most once each." });
    }

    const term = literalPattern(search);
    const group = literalPattern(category);
    const where = {};
    if (term) {
      const match = { contains: term, mode: "insensitive" };
      where.OR = [{ name: match }, { description: match }];
    }
    if (group) {
      where.category = { equals: group, mode: "insensitive" };
    }

    const products = await prisma.product.findMany({
      where,
      select,
      orderBy: { id: "asc" },
    });
    return res.json(products);
  } catch (error) {
    return next(error);
  }
}

async function getProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return res.status(400).json({ error: "Product ID must be a positive integer." });
    }

    // Positive safe integers outside PostgreSQL's Int range cannot match a row.
    const product = Number(id) <= 2147483647
      ? await prisma.product.findUnique({ where: { id: Number(id) }, select })
      : null;
    if (!product) return res.status(404).json({ error: "Product not found." });
    return res.json(product);
  } catch (error) {
    return next(error);
  }
}

module.exports = { listProducts, getProduct };
