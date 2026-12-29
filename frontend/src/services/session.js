import { retryRead } from "./retryRead.js";

export function checkSession(request, options = {}) {
  return retryRead(() => request("auth/me", { signal: options.signal }), options);
}
