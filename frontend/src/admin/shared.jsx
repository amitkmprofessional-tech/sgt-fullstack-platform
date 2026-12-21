import { useState, useEffect } from "react";
import { adminRequest } from "../services/admin";
import { label } from "./format";
export function Badge({ value }) {
  return <span className={"badge " + value}>{label(value)}</span>;
}

async function summary(signal) {
  const paths = [
    "products?limit=1",
    "enquiries?limit=1",
    "appointments?limit=1",
    "enquiries?status=PENDING&limit=4",
    "appointments?status=PENDING&limit=4",
  ];
  return Promise.all(paths.map((path) => adminRequest(path, { signal })));
}

export function Resource({ path, children }) {
  const [result, setResult] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const task = path
      ? adminRequest(path, { signal: controller.signal })
      : summary(controller.signal);
    task
      .then((data) => {
        if (!controller.signal.aborted) setResult({ data, path });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error, path });
      });
    return () => controller.abort();
  }, [path, attempt]);
  if (!result || result.path !== path) return <p role="status">Loading…</p>;
  if (result.error)
    return (
      <div role="alert">
        {result.error.message}{" "}
        <button
          onClick={() => {
            setResult(null);
            retry(attempt + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  return children(result.data);
}
