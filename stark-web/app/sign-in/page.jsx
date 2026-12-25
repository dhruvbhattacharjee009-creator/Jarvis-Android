"use client";

import { useState } from "react";
import { authClient } from "../../lib/auth/client";
import "./sign-in.css";

export default function SignInPage() {
  const [mode, setMode] = useState("signin");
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
      const result = mode === "signup"
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (result?.error) throw new Error(result.error.message || "Authentication failed.");
      window.location.replace("/");
    } catch (err) {
      setError(err?.message || "Unable to authenticate. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-grid" />
      <section className="auth-panel">
        <div className="auth-brand"><span className="auth-mark">J</span><div><strong>STARK SYSTEMS</strong><small>PERSONAL INTELLIGENCE</small></div></div>
        <div className="auth-kicker">SECURE OPERATOR ACCESS</div>
        <h1>{mode === "signup" ? "Create your access." : "Welcome back."}</h1>
        <p className="auth-intro">Your workspace, conversations and approved memory — securely linked to your account.</p>
        <form onSubmit={submit}>
          {mode === "signup" && <label>OPERATOR NAME<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} placeholder="How should JARVIS address you?" /></label>}
          <label>EMAIL ADDRESS<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" /></label>
          <label>PASSWORD<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} maxLength={128} placeholder="At least 8 characters" /></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button type="submit" disabled={busy}>{busy ? "AUTHENTICATING…" : mode === "signup" ? "CREATE OPERATOR ACCOUNT" : "ACCESS JARVIS"}<span>↗</span></button>
        </form>
        <div className="auth-switch">{mode === "signup" ? "Already have an account?" : "New to JARVIS?"}<button onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>{mode === "signup" ? "Sign in" : "Create account"}</button></div>
        <div className="auth-foot"><span>ENCRYPTED SESSION</span><span>NEON MANAGED AUTH</span></div>
      </section>
    </main>
  );
}
