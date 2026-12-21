const jwt = require("jsonwebtoken");

const production = process.env.NODE_ENV === "production";
const origin =
  process.env.FRONTEND_ORIGIN || (production ? "" : "http://localhost:5173");
const url = URL.parse(origin);
if (
  !url ||
  url.origin !== origin ||
  !["https:", "http:"].includes(url.protocol) ||
  (production && url.protocol !== "https:")
) {
  throw new Error(
    "Set FRONTEND_ORIGIN to an exact frontend origin (HTTPS in production).",
  );
}

const secret = process.env.JWT_SECRET;
if ((production || secret) && Buffer.byteLength(secret?.trim() || "") < 32) {
  throw new Error(
    "Configure JWT_SECRET with at least 32 bytes of random key material.",
  );
}

const duration = /^([1-9]\d*)([smh])$/.exec(
  process.env.JWT_EXPIRES_IN || "30m",
);
const seconds =
  duration && Number(duration[1]) * { s: 1, m: 60, h: 3600 }[duration[2]];
if (!seconds || seconds > 86400)
  throw new Error("Invalid JWT_EXPIRES_IN (expected 1s to 24h).");

const cookieName = "sgt_admin";
const cookieOptions = {
  httpOnly: true,
  secure: production || url.protocol === "https:",
  sameSite: "lax",
  path: "/api/admin",
};
const claims = { issuer: "sgt-api", audience: "sgt-admin" };

function setSession(res, id) {
  const token = jwt.sign({}, secret, {
    ...claims,
    subject: id,
    algorithm: "HS256",
    expiresIn: seconds,
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: seconds * 1000 });
}

function sessionId(req) {
  const token = req.cookies?.[cookieName];
  if (!secret || typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, secret, {
      ...claims,
      algorithms: ["HS256"],
      maxAge: seconds,
    });
    if (!Number.isInteger(payload.exp) || typeof payload.sub !== "string")
      return null;
    return payload.sub;
  } catch {
    return null;
  }
}

function clearSession(res) {
  res.clearCookie(cookieName, cookieOptions);
}

module.exports = {
  origin,
  enabled: Boolean(secret),
  setSession,
  sessionId,
  clearSession,
};
