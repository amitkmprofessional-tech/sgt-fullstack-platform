import { retryRead } from "./retryRead.js";

export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? "/api" : "http://localhost:5002/api")
).replace(/\/$/, "");

export function getJSON(path, signal, onRetry) {
  return retryRead(async () => {
    const timeout = AbortSignal.timeout(15000);
    const attempt = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response;
    try {
      response = await fetch(API_BASE + path, { signal: attempt, cache: "no-store" });
    } catch (error) {
      signal?.throwIfAborted();
      throw Object.assign(new Error("Connection failed.", { cause: error }), { status: 0 });
    }
    if (!response.ok) {
      throw Object.assign(new Error("GET failed."), { status: response.status });
    }
    return response.json();
  }, { signal, onRetry });
}

export function getHealth(signal, onRetry) {
  return getJSON("/health", signal, onRetry);
}

export async function getProducts({ search, category }, signal, onRetry) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  const products = await getJSON(
    params.size ? "/products?" + params : "/products",
    signal,
    onRetry,
  );
  if (!Array.isArray(products)) throw new Error("Invalid product list");
  return products;
}

async function postRequest(path, fields) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error(
      "We couldn’t verify delivery. Check your connection before trying again.",
    );
  }
  if (response.status !== 201) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.error || "Unable to submit your request. Please try again later.",
    );
  }
}

export const sendEnquiry = (fields) => postRequest("/enquiries", fields);
export const requestAppointment = (fields) =>
  postRequest("/appointments", fields);
