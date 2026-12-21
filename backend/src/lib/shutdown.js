module.exports = function installShutdown(server, app, prisma, timeoutMs, runtime = process) {
  let closing;
  async function drain() {
    app.locals.draining = true;
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      runtime.exit(1);
    }, timeoutMs);
    try {
      try {
        await new Promise((resolve, reject) =>
          server.close(error => error ? reject(error) : resolve()));
      } finally {
        await prisma.$disconnect();
      }
    } catch {
      runtime.exitCode = 1;
      console.error("Server shutdown failed.");
    } finally {
      clearTimeout(deadline);
      runtime.off("SIGTERM", stop);
      runtime.off("SIGINT", stop);
    }
  }
  function stop() {
    return closing ??= drain();
  }
  runtime.on("SIGTERM", stop);
  runtime.on("SIGINT", stop);
  return stop;
};
