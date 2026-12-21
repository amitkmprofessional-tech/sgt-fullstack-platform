export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? "/api" : "http://localhost:5002/api")
).replace(/\/$/, "");

export async function getJSON(path, signal) {
  const response = await fetch(API_BASE + path, {
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GET ${path} failed with HTTP ${response.status}`);
  }
  return response.json();
}

export function getHealth(signal) {
  return getJSON("/health", signal);
}

export async function getProducts({ search, category }, signal) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  const products = await getJSON(
    params.size ? "/products?" + params : "/products",
    signal,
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
