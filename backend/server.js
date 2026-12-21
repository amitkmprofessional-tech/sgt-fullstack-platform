const express = require("express");
const cors = require("cors");
require("dotenv").config({ quiet: true });
const settings = require("./src/lib/config")();
const prisma = require("./src/lib/prisma");

const app = express();
app.set("trust proxy", false);
app.use(require("./src/middleware/securityHeaders")(settings.production));

const { origin } = require("./src/lib/adminAuth");
app.use(
  "/api/admin",
  cors({
    origin: (source, done) => done(null, source === origin),
    credentials: true,
  }),
  require("./src/routes/admin"),
);
// Public storefront requests never receive credentialed CORS headers.
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "SGT Backend is running successfully!",
  });
});

app.get("/api/ready", require("./src/lib/readiness")(prisma));

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    service: "SGT API",
  });
});

app.use("/api/products", require("./src/routes/products"));
app.use("/api", require("./src/routes/submissions"));
app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found." });
});

app.use("/api", (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  if (status >= 500) console.error("Internal API error", req.method);
  res
    .status(status)
    .json({
      error: status >= 500 ? "Internal server error." : "Invalid request.",
    });
});

if (require.main === module) {
  const { port, host } = settings;
  const server = app.listen(port, host, () => {
    console.log(`SGT server running on http://${host}:${port}`);
  });
  require("./src/lib/shutdown")(server, app, prisma, settings.shutdownMs);
}

module.exports = app;
