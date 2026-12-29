import { useState } from "react";
import Icon from "../components/Icon.jsx";

// Sign-in gate for the admin diary. Public booking stays open; the diary,
// stats and service management need a staff or admin account. The demo
// accounts below are seeded sample logins (labelled, in-memory only) so the
// diary can be explored — they are not real credentials.
const DEMO_ACCOUNTS = [
  { label: "Demo admin", email: "admin@slotdesk.demo", password: "demo-admin-123", note: "full access, incl. services & rota" },
  { label: "Demo staff", email: "staff@slotdesk.demo", password: "demo-staff-123", note: "diary only, no catalogue changes" },
];

export default function LoginView({ onLogin, onRegister }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await onRegister(name.trim(), email.trim(), password);
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(account) {
    setMode("login");
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="auth-layout">
      <section className="panel auth-panel">
        <div className="panel-head">
          <h2>{mode === "register" ? "Create a staff account" : "Sign in to the diary"}</h2>
          <span className="muted small">staff &amp; admin only</span>
        </div>
        <p className="muted">
          Booking an appointment needs no account. The diary — customer details,
          confirmations and takings — is behind this sign-in.
        </p>

        <form onSubmit={submit}>
          {mode === "register" && (
            <label className="field">
              <span>Your name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="e.g. Alex Morgan"
              />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              required
              minLength={mode === "register" ? 8 : undefined}
              maxLength={128}
              placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
            />
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            <Icon name="check" size={16} />
            {busy ? "Please wait…" : mode === "register" ? "Create account & sign in" : "Sign in"}
          </button>
        </form>

        <p className="muted small auth-switch">
          {mode === "register" ? (
            <>
              Already have an account?{" "}
              <button type="button" className="link-btn" onClick={() => { setMode("login"); setError(""); }}>
                Sign in
              </button>
              {" "}New accounts are staff accounts; only an admin can create another admin.
            </>
          ) : (
            <>
              No account yet?{" "}
              <button type="button" className="link-btn" onClick={() => { setMode("register"); setError(""); }}>
                Create a staff account
              </button>
            </>
          )}
        </p>

        <div className="demo-accounts">
          <p className="strong small">Demo accounts (sample data — tap to fill)</p>
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              className="demo-account"
              onClick={() => fillDemo(account)}
            >
              <span className="block strong">{account.label}</span>
              <span className="block small">{account.email} · {account.password}</span>
              <span className="block muted small">{account.note}</span>
            </button>
          ))}
          <p className="muted small">
            Demo logins live in server memory and reset when the demo restarts.
            A real deployment overrides or disables them via environment variables.
          </p>
        </div>
      </section>
    </div>
  );
}
