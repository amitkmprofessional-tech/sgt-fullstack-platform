import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Eye,
  EyeOff,
  Gift,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  UserRound,
} from "lucide-react";
import { checkSession } from "../services/session";
import { adminRequest } from "../services/admin";
import { Collection, Overview } from "./Records";
import "./admin.css";

const sections = {
  "": ["Overview", LayoutDashboard],
  products: ["Products", Package],
  enquiries: ["Gift enquiries", Mail],
  appointments: ["Tattoo appointments", CalendarDays],
};
const route = location.pathname.replace(/^\/admin\/?/, "").replace(/\/$/, "");
const login = route === "login";

function Brand() {
  return (
    <a className="mark" href="/">
      <Gift />
      <span>
        Shubham<small>Gifts & Tattoo</small>
      </span>
    </a>
  );
}

function Login() {
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { email, password } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    if (!email.trim() || !password.trim())
      return setError("Enter your email and password.");
    setBusy(true);
    setError("");
    try {
      await adminRequest("auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      const { admin } = await checkSession(adminRequest);
      if (admin?.id) location.replace("/admin");
      else throw new Error("Unable to verify your session.");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <main className="sign">
      <div className="signbox">
        <div className="signphoto">
          <img src="/hero.webp" alt="" />
        </div>
        <form onSubmit={submit}>
          <Brand />
          <small>Studio administration</small>
          <h1>Sign in</h1>
          <label>
            Email address
            <input type="email" name="email" autoComplete="username" required />
          </label>
          <label htmlFor="password">Password</label>
          <div className="secret">
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <a href="/">
            <ArrowLeft /> Back to storefront
          </a>
        </form>
      </div>
    </main>
  );
}

function Shell({ admin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    function checkSession() {
      if (!document.hidden) {
        adminRequest("auth/me", { signal: controller.signal })
          .then(({ admin: current }) => {
            if (current?.id !== admin.id) location.reload();
          })
          .catch(() => {
            /* The API handles 401s. Retry transient failures on the next check. */
          });
      }
    }
    const interval = setInterval(checkSession, 60000);
    document.addEventListener("visibilitychange", checkSession);
    return () => {
      clearInterval(interval);
      controller.abort();
      document.removeEventListener("visibilitychange", checkSession);
    };
  }, [admin.id]);

  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await adminRequest("auth/logout", { method: "POST" });
      location.replace("/admin/login");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="workspace">
      <aside>
        <Brand />
        <nav aria-label="Administration">
          {Object.entries(sections).map(([key, [label, Icon]]) => (
            <a
              key={key}
              href={key ? "/admin/" + key : "/admin"}
              aria-current={key === route ? "page" : undefined}
            >
              <Icon />
              {label}
            </a>
          ))}
        </nav>
        <div className="account">
          <UserRound />
          <div>
            <strong>Administrator</strong>
            <span>{admin.email}</span>
          </div>
        </div>
        <button className="logout" disabled={busy} onClick={logout}>
          <LogOut />
          {busy ? "Signing out…" : "Log out"}
        </button>
        {error && <p role="alert">{error}</p>}
      </aside>
      <main>
        <div className="top">
          <small>Studio manager</small>
          <a href="/">
            View storefront <ArrowUpRight />
          </a>
        </div>
        <h1>{sections[route][0]}</h1>
        {route ? <Collection kind={route} /> : <Overview />}
      </main>
    </div>
  );
}

export default function Admin() {
  const [admin, setAdmin] = useState(null);
  const [state, setState] = useState("checking");
  useEffect(() => {
    const controller = new AbortController();
    function end() {
      setAdmin(null);
      if (!login) location.replace("/admin/login");
      else setState("guest");
    }
    function restore(event) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("admin-session-ended", end);
    window.addEventListener("pageshow", restore);
    document.title =
      (login ? "Sign in" : sections[route]?.[0] || "Overview") +
      " · Shubham Admin";
    checkSession(adminRequest, {
      signal: controller.signal,
      onRetry: () => setState("retrying"),
    })
      .then(({ admin: profile }) => {
        if (controller.signal.aborted) return;
        if (!profile?.id) return end();
        if (login || !Object.hasOwn(sections, route))
          location.replace("/admin");
        else setAdmin(profile);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err.status !== 401)
          setState("offline");
      });
    return () => {
      controller.abort();
      window.removeEventListener("admin-session-ended", end);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  if (admin) return <Shell admin={admin} />;
  if (state === "guest") return <Login />;
  return (
    <main className="sign">
      <div>
        {state === "offline" ? (
          <>
            <p role="alert">
              We couldn’t verify your session. Please try again in a moment.
            </p>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">
            {state === "retrying"
              ? "Waiting for the server. We’ll retry automatically for about a minute."
              : "Checking your session…"}
          </p>
        )}
      </div>
    </main>
  );
}
