"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "./memory.css";

const CATEGORIES = ["preference", "project", "workflow", "goal", "fact"];

export default function MemoryPage() {
  const [enabled, setEnabled] = useState(false);
  const [memories, setMemories] = useState([]);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("preference");
  const [personaScope, setPersonaScope] = useState("shared");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const MEMORY_KEY = "jarvis-memories-v1";
  const MEMORY_ENABLED_KEY = "jarvis-memory-enabled-v1";

  function readLocalMemories() {
    try {
      const value = JSON.parse(localStorage.getItem(MEMORY_KEY) || "[]");
      return Array.isArray(value) ? value.filter(item => item && typeof item.id === "string") : [];
    } catch { return []; }
  }

  async function load() {
    setLoading(true);
    try {
      setMemories(readLocalMemories());
      setEnabled(localStorage.getItem(MEMORY_ENABLED_KEY) === "true");
      setError("");
    } catch { setError("This browser could not access local storage."); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function toggleMemory() {
    const next = !enabled;
    localStorage.setItem(MEMORY_ENABLED_KEY, String(next));
    setEnabled(next);
    setNotice(next ? "Local memory enabled. Only items you add are saved." : "Memory is paused. Existing items are retained but won't be used.");
    setError("");
  }

  async function addMemory(event) {
    event.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const item = { id: "memory-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8), content: content.trim(), category, personaScope, createdAt: new Date().toISOString() };
      const next = [item, ...readLocalMemories()].slice(0, 100);
      localStorage.setItem(MEMORY_KEY, JSON.stringify(next));
      setMemories(next); setContent("");
      setNotice("Memory saved on this device for " + (personaScope === "shared" ? "both assistants" : personaScope.toUpperCase()) + ".");
    } catch { setError("Unable to save. Browser storage may be full or unavailable."); }
    finally { setSaving(false); }
  }

  async function deleteMemory(id) {
    if (!window.confirm("Delete this memory from this device?")) return;
    const next = readLocalMemories().filter(item => item.id !== id);
    localStorage.setItem(MEMORY_KEY, JSON.stringify(next));
    setMemories(next); setNotice("Memory deleted from this device.");
  }

  return (
    <main className="memory-shell">
      <header className="memory-top">
        <Link href="/" className="memory-brand"><span className="memory-mark">J</span><span>J.A.R.V.I.S.<small>PERSONAL INTELLIGENCE</small></span></Link>
        <Link href="/" className="memory-back">← COMMAND CENTRE</Link>
      </header>
      <section className="memory-content">
        <div className="memory-eyebrow">INTELLIGENCE SYSTEM / PERSONAL CONTEXT</div>
        <h1>Memory <span>Engine</span></h1>
        <p className="memory-lead">A device-local memory vault. You decide what JARVIS and Lily can retain in this browser.</p>

        <section className="memory-control">
          <div><div className="memory-card-label">LONG-TERM MEMORY</div><h2>{enabled ? "Memory is enabled" : "Memory is paused"}</h2><p>{enabled ? "Both assistants may use the items below when responding on this device." : "Nothing from this vault is added to prompts while memory is paused."}</p></div>
          <button className={"memory-toggle " + (enabled ? "active" : "")} onClick={toggleMemory} disabled={loading}>{enabled ? "DISABLE MEMORY" : "ENABLE MEMORY"}</button>
        </section>

        <section className="memory-compose">
          <div className="memory-card-label">ADD APPROVED CONTEXT</div>
          <h2>What should your assistants remember?</h2>
          <p>Choose whether this context belongs to JARVIS, Lily or both. Only information you explicitly enter here is saved in this browser. It does not sync to other devices.</p>
          <form onSubmit={addMemory}>
            <div className="memory-form-row">
              <select value={personaScope} onChange={(event) => setPersonaScope(event.target.value)} aria-label="Assistant memory scope"><option value="shared">SHARED · BOTH</option><option value="jarvis">JARVIS ONLY</option><option value="lily">LILY ONLY</option></select>
              <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Memory category">
                {CATEGORIES.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
              </select>
              <span>{content.length}/2000</span>
            </div>
            <textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={2000} placeholder="Example: I'm building JARVIS as a strictly zero-rupee project. Prefer free and open-source infrastructure." disabled={!enabled} />
            <button className="memory-primary" type="submit" disabled={!enabled || !content.trim() || saving}>{saving ? "SAVING…" : "＋ SAVE TO MEMORY"}</button>
          </form>
        </section>

        <section className="memory-list-section">
          <div className="memory-list-heading"><div><div className="memory-card-label">YOUR MEMORY VAULT</div><h2>Approved memories <span>{memories.length}</span></h2></div><button onClick={load} className="memory-refresh">↻ REFRESH</button></div>
          {loading ? <div className="memory-empty">Loading your private memory vault…</div> : memories.length ? <div className="memory-list">{memories.map((item) => <article className="memory-item" key={item.id}><div className="memory-item-meta"><span>{(item.personaScope || "shared").toUpperCase()} · {item.category.toUpperCase()}</span><time>{new Date(item.updatedAt).toLocaleDateString()}</time></div><p>{item.content}</p><button onClick={() => deleteMemory(item.id)} className="memory-delete">DELETE</button></article>)}</div> : <div className="memory-empty">No approved memories yet. Add a preference, project detail or goal above.</div>}
        </section>
        {error && <div className="memory-message error">{error}</div>}
        {notice && <div className="memory-message">{notice}</div>}
        <footer className="memory-footer">PRIVATE BY DESIGN · ACCOUNT-SCOPED · USER-CONTROLLED</footer>
      </section>
    </main>
  );
}
