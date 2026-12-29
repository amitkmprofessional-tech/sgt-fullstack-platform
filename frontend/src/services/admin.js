import { API_BASE } from "./api";

const errors = {
  400: "Check the fields and try again.",
  401: "Incorrect email or password.",
  403: "This site is not allowed to make that request.",
  404: "This record is no longer available. Refresh the list.",
  413: "The submitted data is too large.",
  429: "Too many sign-in attempts. Please try again later.",
  503: "Administrator access is currently unavailable.",
};

export async function adminRequest(
  path,
  { method = "GET", body, signal } = {},
) {
  const timeout = AbortSignal.timeout(15000);
  let response;
  try {
    response = await fetch(API_BASE + "/admin/" + path, {
      method,
      credentials: "include",
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error(
      method === "GET"
        ? "Couldn’t reach the server. Check your connection."
        : "Unable to verify the request. Check your connection and refresh before retrying.",
    ), { status: 0 });
  }
  if (signal?.aborted) throw signal.reason;
  if (response.status === 401 && path !== "auth/login") {
    window.dispatchEvent(new Event("admin-session-ended"));
    throw Object.assign(new Error("Please sign in again."), { status: 401 });
  }
  if (!response.ok)
    throw Object.assign(new Error(
      errors[response.status] ||
        "The server couldn’t complete this request. Try again later.",
    ), { status: response.status });
  if (response.status === 204) return null;
  return response.json().catch(() => {
    throw new Error("The server returned an unreadable response.");
  });
}
