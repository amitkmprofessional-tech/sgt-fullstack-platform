const helmet = require("helmet");

module.exports = (production) => helmet({
  strictTransportSecurity: production ? { maxAge: 31536000, includeSubDomains: false } : false,
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  xFrameOptions: { action: "deny" },
});
