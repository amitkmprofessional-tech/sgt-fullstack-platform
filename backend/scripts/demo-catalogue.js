// Render portfolio demo only. Never import local credentials or customer data.
const seedProducts = require("../prisma/seed");

async function main() {
  if (process.env.RENDER !== "true" || process.env.NODE_ENV !== "production" ||
      new URL(process.env.DATABASE_URL).pathname !== "/sgt_portfolio") {
    throw Error("Unexpected demo environment");
  }
  const prisma = require("../src/lib/prisma");
  try {
    const [row] = await prisma.$queryRaw`SELECT current_database() AS db`;
    if (row.db !== "sgt_portfolio") throw Error("Unexpected demo database");
    // Free instances have no pre-deploy hook. Verify the target before migrating.
    require("node:child_process").execFileSync("npm", ["run", "prisma:deploy"], {
      cwd: require("node:path").join(__dirname, ".."),
      stdio: "pipe",
    });
    await seedProducts(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch(() => {
  console.error("Demo catalogue initialization failed.");
  process.exitCode = 1;
});
