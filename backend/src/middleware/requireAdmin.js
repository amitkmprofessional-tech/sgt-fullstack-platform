const prisma = require("../lib/prisma");
const { sessionId } = require("../lib/adminAuth");

module.exports = async function requireAdmin(req, res, next) {
  const id = sessionId(req);
  const admin =
    id &&
    (await prisma.admin.findUnique({
      where: { id },
      select: { id: true, email: true },
    }));
  if (!admin)
    return res.status(401).json({ error: "Authentication required." });
  req.admin = admin;
  next();
};
