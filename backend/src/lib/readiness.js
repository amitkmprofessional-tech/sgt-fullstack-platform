module.exports = function readiness(prisma, timeoutMs = 2500) {
  let pending;
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    let timer;
    const unavailable = () => res.status(503).json({ status: "unavailable" });
    if (req.app.locals.draining) return unavailable();
    try {
      // Bound outstanding probes even if the database stops responding.
      pending ??= Promise.resolve(prisma.$queryRaw`SELECT 1`)
        .then(() => true)
        .finally(() => { pending = undefined; });
      const ok = await Promise.race([
        pending,
        new Promise(resolve => { timer = setTimeout(resolve, timeoutMs, false); }),
      ]);
      if (!ok || req.app.locals.draining) return unavailable();
      return res.json({ status: "ready" });
    } catch {
      return unavailable();
    } finally {
      clearTimeout(timer);
    }
  };
};
