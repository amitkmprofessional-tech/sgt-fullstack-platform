const products = [
  {
    name: "Customized Mug",
    description: "Ceramic mug with a name and floral print.",
    category: "Gifts",
    price: 299,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/0.webp",
  },
  {
    name: "Photo Frame",
    description: "Wooden frame for a favourite portrait.",
    category: "Gifts",
    price: 499,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/1.webp",
  },
  {
    name: "Customized Pillow",
    description: "Soft pillow with a personal photo print.",
    category: "Gifts",
    price: 549,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/3.webp",
  },
  {
    name: "Engraved Keychain",
    description: "Wooden keychain engraved with initials.",
    category: "Accessories",
    price: 149,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/2.webp",
  },
  {
    name: "Wall Clock",
    description: "Wooden clock with a floral motif.",
    category: "Home Decor",
    price: 899,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/5.webp",
  },
  {
    name: "Customized Moon Lamp",
    description: "Personalised moon lamp with a wooden stand.",
    category: "Home Decor",
    price: 999,
    currency: "INR",
    isSamplePrice: true,
    imageUrl: "/4.webp",
  },
];

async function seedProducts(prisma) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`LOCK TABLE "Product" IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.product.findFirst({ select: { id: true } })) return 0;
    const result = await tx.product.createMany({ data: products });
    return result.count;
  });
}

async function main() {
  require("dotenv").config({ quiet: true });
  if (process.env.NODE_ENV !== "development" ||
      process.argv[2] !== "--seed-empty-local" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname)) {
    throw Error("Local development only");
  }
  const prisma = require("../src/lib/prisma");
  try {
    const count = await seedProducts(prisma);
    console.log(count ? "Sample products inserted." : "Existing catalogue preserved.");
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error("Seed refused or failed. Requires local development and --seed-empty-local.");
    process.exitCode = 1;
  });
}

module.exports = seedProducts;
