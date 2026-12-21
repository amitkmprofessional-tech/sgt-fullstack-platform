import { useEffect, useState } from "react";
import { getHealth } from "../services/api";

export default function BackendStatus() {
  const [message, setMessage] = useState("Checking backend…");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let active = true;

    async function check() {
      try {
        const health = await getHealth(controller.signal);
        if (active) {
          setMessage(
            health.status === "OK"
              ? "Backend Connected"
              : "Backend Disconnected",
          );
        }
      } catch {
        if (active) setMessage("Backend Disconnected");
      } finally {
        clearTimeout(timeout);
      }
    }

    check();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return (
    <div className="wrap backend-status" role="status">
      {message}
    </div>
  );
}
