function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    signal?.addEventListener("abort", cancel, { once: true });
  });
}

// Only retry the idempotent session lookup while a sleeping service starts.
export async function checkSession(request, { signal, onRetry, wait = pause } = {}) {
  const delays = [2000, 4000, 8000, 12000, 16000, 20000];
  const deadline = Date.now() + 75000;
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    try {
      return await request("auth/me", { signal });
    } catch (error) {
      signal?.throwIfAborted();
      const delay = delays[attempt];
      if (![0, 502, 503, 504].includes(error.status) ||
          !delay || Date.now() + delay >= deadline) throw error;
      onRetry?.();
      await wait(delay, signal);
    }
  }
}
