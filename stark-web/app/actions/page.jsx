"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "./actions.css";

const CATEGORIES = ["preference", "project", "workflow", "goal", "fact"];

export default function ActionsPage() {
  const [approvals, setApprovals] = useState([]);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("fact");
  const [personaScope, setPersonaScope] = useState("shared");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/actions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load action history.");
      setApprovals(data.approvals || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function requestSave(event) {
    event.preventDefault();
    if (!content.trim() || busy) return;
    setBusy("create"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/actions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability: "memory.save", category, personaScope, content: content.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to request approval.");
      setContent(""); setNotice("Approval request created. Nothing is saved until you approve it.");
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(""); }
  }

  async function decide(id, decision) {
    setBusy(id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/actions/" + id + "/decision", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to process approval.");
      setNotice(data.result || (decision === "approve" ? "Request approved." : "Request rejected."));
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(""); }
  }

  const date = (value) => value ? new Date(value).toLocaleString() : "—";
  return <main className="actions-shell">
    <header className="actions-top">
      <Link href="/" className="actions-brand"><span className="actions-mark">J</span><span>J.A.R.V.I.S.<small>SECURE ACTION ENGINE</small></span></Link>
      <Link href="/" className="actions-back">← COMMAND CENTRE</Link>
    </header>
    <section className="actions-content">
      <div className="actions-eyebrow">INTELLIGENCE SYSTEM / PERMISSION BROKER</div>
      <h1>Action <span>Control</span></h1>
      <p className="actions-lead">JARVIS must request approval before executing a registered capability. Requests expire after 15 minutes and can only be decided by their owner.</p>
      <section className="actions-panel">
        <div className="actions-label">REGISTERED CAPABILITY · MEMORY.SAVE</div>
        <h2>Request a controlled action</h2>
        <p>This first capability saves a memory only after your explicit approval. It does not execute arbitrary code or access external accounts.</p>
        <form onSubmit={requestSave}>
          <div className="actions-form-row">
            <select value={personaScope} onChange={e => setPersonaScope(e.target.value)} aria-label="Assistant memory scope"><option value="shared">SHARED · BOTH</option><option value="jarvis">JARVIS ONLY</option><option value="lily">LILY ONLY</option></select>
            <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Memory category">{CATEGORIES.map(x => <option key={x} value={x}>{x.toUpperCase()}</option>)}</select>
            <span>{content.length}/2000</span>
          </div>
          <textarea value={content} maxLength={2000} onChange={e => setContent(e.target.value)} placeholder="Describe the memory JARVIS should save…" />
          <button className="actions-primary" disabled={!content.trim() || busy}>{busy === "create" ? "REQUESTING…" : "REQUEST APPROVAL"}</button>
        </form>
      </section>
      <section className="actions-panel">
        <div className="actions-list-head"><div><div className="actions-label">AUDIT TRAIL</div><h2>Approval history <span>{approvals.length}</span></h2></div><button className="actions-refresh" onClick={load}>↻ REFRESH</button></div>
        {loading ? <div className="actions-empty">Loading approval history…</div> : approvals.length ? <div className="actions-list">{approvals.map(item => <article className="actions-item" key={item.id}>
          <div className="actions-item-head"><span>{item.capability}</span><b data-status={item.status}>{item.status.toUpperCase()}</b></div>
          <p>{item.summary}</p><small>Created {date(item.createdAt)} · Expires {date(item.expiresAt)}</small>
          {item.result && <small className="actions-result">{item.result}</small>}
          {item.status === "pending" && <div className="actions-decisions"><button disabled={!!busy} onClick={() => decide(item.id, "approve")}>APPROVE & EXECUTE</button><button disabled={!!busy} onClick={() => decide(item.id, "reject")}>REJECT</button></div>}
        </article>)}</div> : <div className="actions-empty">No action requests yet. Create one above to test the approval workflow.</div>}
      </section>
      {error && <div className="actions-message error">{error}</div>}
      {notice && <div className="actions-message">{notice}</div>}
      <footer className="actions-footer">OWNER-BOUND · EXPLICIT APPROVAL · AUDITABLE · ALLOWLISTED</footer>
    </section>
  </main>;
}
