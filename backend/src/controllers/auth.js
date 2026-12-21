const { randomBytes } = require("node:crypto");
const prisma = require("../lib/prisma");
const { hashPassword, verifyPassword } = require("../lib/password");
const { setSession, clearSession } = require("../lib/adminAuth");

// Use the same bcrypt work for unknown accounts. Never persist this random value.
let dummyHash;
async function login(req, res) {
  const body = req.body;
  const invalid = () =>
    res.status(400).json({ error: "Provide a valid email and password." });
  if (
    !req.is("application/json") ||
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 2 ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    !body.password.trim() ||
    Buffer.byteLength(body.password) > 72
  )
    return invalid();

  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return invalid();

  dummyHash ??= hashPassword(randomBytes(32).toString("hex"));
  const fallback = await dummyHash;
  const admin = await prisma.admin.findUnique({
    where: { email },
    select: { id: true, email: true, passwordHash: true },
  });
  const matches = await verifyPassword(
    body.password,
    admin?.passwordHash ?? fallback,
  );
  if (!admin || !matches)
    return res.status(401).json({ error: "Invalid email or password." });

  setSession(res, admin.id);
  res.json({ admin: { id: admin.id, email: admin.email } });
}

function me(req, res) {
  res.json({ admin: req.admin });
}

function logout(req, res) {
  clearSession(res);
  res.json({ message: "Logged out successfully." });
}

module.exports = { login, me, logout };
