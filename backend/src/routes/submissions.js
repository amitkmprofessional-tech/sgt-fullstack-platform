const submissionRateLimit = require("../middleware/submissionRateLimit");
const router = require("express").Router();
const submissions = require("../controllers/submissions");

router.post("/enquiries", submissionRateLimit(), submissions.createEnquiry);
router.post("/appointments", submissionRateLimit(), submissions.createAppointment);

// Only direct local tooling may inspect customer data in development and tests.
function localOnly(req, res, next) {
  const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
  if (!["development", "test"].includes(process.env.NODE_ENV) ||
      !local.includes(req.socket.remoteAddress) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(req.hostname) ||
      req.get("Origin") || req.get("Forwarded") || req.get("X-Forwarded-For")) {
    return next("route");
  }
  next();
}

router.get("/enquiries", localOnly, submissions.listEnquiries);
router.get("/appointments", localOnly, submissions.listAppointments);

module.exports = router;
