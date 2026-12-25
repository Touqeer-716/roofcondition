"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TITLE = "ROOF CONDITION UPDATE V2";
const SUBTITLE = "Use SSMS User";

export default function LoginPage() {
  const router = useRouter();
  const [creds, setCreds] = useState({ username: "", password: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onLogin(e) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", ...creds }),
      });
      const data = await res.json();
      if (!data.ok) {
        setMsg(data.message || "Login failed.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setMsg("Network error while logging in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <form className="card auth-card auth-form" onSubmit={onLogin}>
        <div>
          <h2>{TITLE}</h2>
          <p className="auth-subtitle">{SUBTITLE}</p>
        </div>

        <label className="field">
          <span>Username</span>
          <input
            placeholder="Username"
            value={creds.username}
            onChange={(e) => setCreds({ ...creds, username: e.target.value })}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            placeholder="Password"
            value={creds.password}
            onChange={(e) => setCreds({ ...creds, password: e.target.value })}
            required
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Signing in..." : "Login"}
        </button>

        {msg && <p className="msg msg-warn">{msg}</p>}
      </form>
    </main>
  );
}
