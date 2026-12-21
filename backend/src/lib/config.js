const { isIP } = require("node:net");

function config(env = process.env) {
  const production = env.NODE_ENV === "production";
  const host = env.HOST ?? (production ? "0.0.0.0" : "127.0.0.1");
  if (!isIP(host) && host !== "localhost") throw Error("Invalid HOST");
  if (env.TRUST_PROXY !== undefined && env.TRUST_PROXY !== "false")
    throw Error("Proxy trust requires verified infrastructure");
  function integer(key, fallback, max) {
    const raw = env[key] ?? String(fallback);
    if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max) throw Error("Invalid " + key);
    return Number(raw);
  }
  return {
    production, host, port: integer("PORT", 5002, 65535),
    submissionLimit: integer("SUBMISSION_LIMIT", 10, 1000),
    shutdownMs: integer("SHUTDOWN_MS", 10000, 60000),
  };
}

module.exports = config;
