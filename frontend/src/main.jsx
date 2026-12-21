import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

export const App = lazy(() =>
  /^\/admin(?:\/|$)/.test(location.pathname)
    ? import("./admin/Admin")
    : import("./App"),
);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Suspense fallback={<p role="status">Loading…</p>}>
      <App />
    </Suspense>
  </StrictMode>,
);
