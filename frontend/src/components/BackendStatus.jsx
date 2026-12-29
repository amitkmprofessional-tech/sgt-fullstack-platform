import { useEffect, useState } from "react";
import { getHealth } from "../services/api";

export default function BackendStatus() {
  const [message, setMessage] = useState("Checking backend…");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const update = (text) => {
      if (!signal.aborted) setMessage(text);
    };
    update("Checking backend…");
    getHealth(signal, () => update("Reconnecting…"))
      .then((health) => update(health.status === "OK" ? "Backend Connected" : "Backend Disconnected"))
      .catch(() => update("Backend Disconnected"));
    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="wrap backend-status" role="status">
      {message}
      {message === "Backend Disconnected" && (
        <button onClick={() => retry((n) => n + 1)}>Retry connection</button>
      )}
    </div>
  );
}
