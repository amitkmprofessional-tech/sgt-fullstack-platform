const express = require("express");
const { rateLimit } = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const { origin, enabled } = require("../lib/adminAuth");
const requireAdmin = require("../middleware/requireAdmin");
const { login, logout, me } = require("../controllers/auth");

const router = express.Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  const source = req.get("Origin");
  // Unsafe requests require an exact trusted Origin even when no cookie exists.
  if (
    source !== origin &&
    (source !== undefined || !["GET", "HEAD"].includes(req.method))
  ) {
    return res.status(403).json({ error: "Untrusted request origin." });
  }
  if (!enabled)
    return res
      .status(503)
      .json({ error: "Administrator authentication unavailable." });
  next();
});
router.use(cookieParser());
const attempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "Too many login attempts. Try again later." },
});
router.post("/auth/login", attempts, express.json({ limit: "4kb" }), login);
router.post("/auth/logout", logout);
router.get("/auth/me", requireAdmin, me);

router.use(require("./management"));

// Keep unmatched admin requests out of the public CORS middleware.
router.use((req, res) =>
  res.status(404).json({ error: "API route not found." }),
);

module.exports = router;
