const { rateLimit } = require("express-rate-limit");
const { submissionLimit } = require("../lib/config")();

module.exports = () => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: submissionLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many submissions. Please try again later." },
});
