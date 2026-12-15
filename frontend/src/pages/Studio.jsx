import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { Markmap, deriveOptions } from "markmap-view";
import { Transformer } from "markmap-lib";
import { useAuth, authHeaders } from "../auth";

const transformer = new Transformer();
const COLORS = ["#3553e0", "#e0544a", "#1f9d6b", "#e39a1b", "#7a4fe0", "#0f8fb3", "#d6409f"];

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ── PDF export ───────────────────────────────────────────────────────────────
function exportPDF(notes) {
  const w = window.open("", "_blank");
  if (!w) return;
  const css = `body{font-family:Georgia,serif;max-width:800px;margin:40px auto;color:#1d2433;line-height:1.7;padding:0 20px}h1{font-size:2rem;margin-bottom:8px}.summary{color:#5b6170;margin-bottom:32px}h2{margin:28px 0 10px;font-family:system-ui,sans-serif}ul{padding-left:20px}li{margin:4px 0}.term{display:inline-block;background:#fff4c2;border-radius:6px;padding:2px 10px;margin:4px;font-size:.9rem}.exam{background:#fff8dc;border-left:4px solid #e39a1b;padding:10px 16px;margin:8px 0;border-radius:0 8px 8px 0}img{width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin:10px 0}footer{margin-top:40px;color:#999;font-size:.8rem;font-family:system-ui}`;
  const sections = (notes.sections || []).map((s, i) => {
    const img = s.image_b64 ? `<img src="data:image/png;base64,${s.image_b64}"/>` : "";
    const points = (s.key_points || []).map(p => `<li>${esc(p)}</li>`).join("");
    return `<h2 style="color:${COLORS[i % COLORS.length]}">${esc(s.heading)}</h2>${img}<ul>${points}</ul>`;
  }).join("");
  const terms = (notes.key_terms || []).map(t => `<span class="term"><b>${esc(t.term)}</b>: ${esc(t.definition)}</span>`).join("");
  const tips = (notes.exam_tips || []).map(t => `<div class="exam">${esc(t)}</div>`).join("");
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style><title>${esc(notes.title)}</title></head><body><h1>${esc(notes.title)}</h1><p class="summary">${esc(notes.summary)}</p>${sections}${terms ? `<h2>Key Terms</h2>${terms}` : ""}${tips ? `<h2>Exam Tips</h2>${tips}` : ""}<footer>Studium AI · Made by students, for students</footer></body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 500);
}

// ── Mind map ─────────────────────────────────────────────────────────────────
function nodeToMd(node, depth) {
  if (typeof node === "string") return `${"  ".repeat(depth)}- ${node}\n`;
  let md = `${"  ".repeat(depth)}- **${node.label}**\n`;
  for (const child of node.children || []) md += nodeToMd(child, depth + 1);
  return md;
}

function buildMarkdown(data) {
  let md = `# ${data.root}\n`;
  for (const branch of data.branches || []) {
    md += `## ${branch.label}\n`;
    for (const child of branch.children || []) md += nodeToMd(child, 0);
  }
  return md;
}

const MINDMAP_OPTIONS = deriveOptions({
  color: COLORS, colorFreezeLevel: 2, maxWidth: 240,
  spacingVertical: 10, spacingHorizontal: 110, paddingX: 14,
  initialExpandLevel: -1, duration: 350,
});

function MindMap({ data }) {
  const svgRef = useRef(null);
  const mmRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !data) return;
    const { root } = transformer.transform(buildMarkdown(data));
    if (mmRef.current) { mmRef.current.setData(root); mmRef.current.fit(); }
    else mmRef.current = Markmap.create(svgRef.current, { ...MINDMAP_OPTIONS, autoFit: true }, root);
  }, [data]);

  const downloadSVG = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([clone.outerHTML], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${data.root || "mindmap"}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="card mindmap-wrap">
      <svg ref={svgRef} style={{ width: "100%", height: 520 }} />
      <div className="mindmap-controls">
        <button onClick={() => mmRef.current?.rescale(1.25)} title="Zoom in">＋</button>
        <button onClick={() => mmRef.current?.rescale(0.8)} title="Zoom out">－</button>
        <button onClick={() => mmRef.current?.fit()} title="Fit to view">Fit</button>
        <button onClick={downloadSVG} title="Download as SVG">↓ SVG</button>
      </div>
    </div>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────
const LOADING_LINES = ["Reading your material…", "Pulling out the key ideas…", "Drawing the mind map…", "Painting the illustrations…", "Writing exam tips…"];

function Skeleton() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI(n => (n + 1) % LOADING_LINES.length), 2600); return () => clearInterval(t); }, []);
  return (
    <div className="notes-list" style={{ marginTop: 28 }}>
      <div className="loading-line"><span className="spinner sm" /> {LOADING_LINES[i]}</div>
      <div className="skeleton" style={{ height: 110, borderRadius: 18 }} />
      {[0, 1, 2].map(k => (
        <div key={k} className="card" style={{ padding: 20, display: "flex", gap: 16 }}>
          <div className="skeleton" style={{ width: 120, height: 120, flexShrink: 0, borderRadius: 12 }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="skeleton" style={{ height: 20, width: "45%" }} />
            <div className="skeleton" style={{ height: 13, width: "90%" }} />
            <div className="skeleton" style={{ height: 13, width: "75%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Rating ───────────────────────────────────────────────────────────────────
const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Perfect!"];

function StarRating() {
  const [hovered, setHovered] = useState(0);
  const [selected, setSelected] = useState(0);
  const [done, setDone] = useState(false);

  const rate = async (n) => {
    setSelected(n); setDone(true);
    try {
      await fetch("/rate", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ rating: n }) });
    } catch { /* best-effort */ }
  };

  if (done) return <div className="card rating-card fade-up"><b className="ok-text">Thanks! Your {selected}-star rating helps us improve.</b></div>;

  return (
    <div className="card rating-card">
      <span className="muted">How good were these notes?</span>
      <div className="rating-stars">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} aria-label={`${n} stars`}
            onMouseEnter={() => setHovered(n)} onMouseLeave={() => setHovered(0)} onClick={() => rate(n)}
            style={{ color: (hovered || selected) >= n ? "#e39a1b" : "var(--line)", transform: hovered === n ? "scale(1.25)" : "none" }}>★</button>
        ))}
      </div>
      <div className="rating-hint">{RATING_LABELS[hovered]}</div>
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function UsageBar({ user }) {
  if (user.is_pro) return <div className="usage pro"><span className="pro-pill">PRO</span> Unlimited notes. Thanks for supporting us!</div>;
  const used = user.generations_today ?? 0, limit = user.free_limit ?? 5;
  const pct = Math.min(100, (used / limit) * 100);
  return (
    <div className="usage">
      <div className="usage-top">
        <span><b>{Math.max(0, limit - used)}</b> of {limit} free notes left today</span>
        <Link to="/pricing">Go unlimited →</Link>
      </div>
      <div className="usage-track"><div className="usage-fill" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

// ── Studio ───────────────────────────────────────────────────────────────────
const TABS = [["notes", "Notes"], ["mindmap", "Mind map"], ["glossary", "Key terms"], ["exam", "Exam tips"]];

export default function Studio() {
  const { user, refresh } = useAuth();
  const [topic, setTopic] = useState("");
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en");
  const [detail, setDetail] = useState("detailed");
  const [style, setStyle] = useState("study");
  const [includeImages, setIncludeImages] = useState(true);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState(null);
  const [error, setError] = useState("");
  const [limitHit, setLimitHit] = useState(false);
  const [tab, setTab] = useState("notes");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!topic.trim() && !file) { setError("Type a topic or upload a PDF first."); return; }
    setError(""); setLimitHit(false); setLoading(true); setNotes(null);

    const form = new FormData();
    if (topic.trim()) form.append("topic", topic);
    if (file) form.append("file", file);
    form.append("language", language);
    form.append("detail", detail);
    form.append("style", style);
    form.append("include_images", includeImages ? "true" : "false");

    try {
      const res = await fetch("/generate", { method: "POST", body: form, headers: authHeaders() });
      let data;
      try { data = await res.json(); } catch { throw new Error(`Server error (${res.status}). Please try again.`); }
      if (res.status === 429) setLimitHit(true);
      if (!res.ok) throw new Error(data.detail || `Server error (${res.status})`);
      setNotes(data);
      setTab("notes");
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Can't reach the server. Is the backend running?" : err.message);
    } finally {
      setLoading(false);
      refresh();
    }
  };

  return (
    <div className="wrap studio">
      <div className="studio-head">
        <div>
          <span className="eyebrow">Studio</span>
          <h1 className="h1">Hi{user.name ? `, ${user.name}` : ""}. What are we revising today?</h1>
        </div>
      </div>

      <UsageBar user={user} />

      <form className="card gen-form" onSubmit={handleSubmit}>
        <textarea className="topic-input"
          placeholder="Type a topic or paste text — e.g. “Photosynthesis” or a chapter of your textbook…"
          value={topic} onChange={e => setTopic(e.target.value)} />

        <label className="file-drop">
          <span aria-hidden="true">📎</span>
          <span>{file ? file.name : "or upload a PDF / TXT file"}</span>
          {file && <button type="button" className="file-clear" onClick={e => { e.preventDefault(); setFile(null); }}>✕ remove</button>}
          <input type="file" accept=".pdf,.txt" hidden onChange={e => setFile(e.target.files[0] || null)} />
        </label>

        <div className="settings-grid">
          <SelectField label="Language" value={language} onChange={setLanguage} options={[
            { value: "en", label: "English" }, { value: "pt", label: "Português" },
            { value: "es", label: "Español" }, { value: "fr", label: "Français" },
          ]} />
          <SelectField label="Detail" value={detail} onChange={setDetail} options={[
            { value: "minimum", label: "Minimum" }, { value: "concise", label: "Concise" },
            { value: "detailed", label: "Detailed" }, { value: "comprehensive", label: "Comprehensive" },
          ]} />
          <SelectField label="Style" value={style} onChange={setStyle} options={[
            { value: "study", label: "Study notes" }, { value: "exam", label: "Exam prep" },
            { value: "quick", label: "Quick review" }, { value: "deep", label: "Deep dive" },
          ]} />
          <div className="field">
            <span>Images</span>
            <button type="button" className={`toggle-btn ${includeImages ? "on" : ""}`} onClick={() => setIncludeImages(v => !v)}>
              {includeImages ? "✓ On" : "Off"}
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error} {limitHit && <Link to="/pricing" className="alert-link">See Pro →</Link>}
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
          {loading ? "Generating…" : "Generate review notes"}
        </button>
      </form>

      {loading && <Skeleton />}

      {notes && !loading && (
        <div className="fade-up" style={{ marginTop: 32 }}>
          <div className="results-bar">
            <div className="tabs" role="tablist">
              {TABS.map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => exportPDF(notes)}>Export PDF</button>
          </div>

          <div className="notes-hero">
            <h2>{notes.title}</h2>
            <p>{notes.summary}</p>
          </div>

          {tab === "notes" && (
            <div className="notes-list">
              {(notes.sections || []).map((s, i) => (
                <div key={i} className="card section-card fade-up" style={{ animationDelay: `${i * 0.06}s`, borderLeftColor: COLORS[i % COLORS.length] }}>
                  {s.image_b64 && <img className="section-img" src={`data:image/png;base64,${s.image_b64}`} alt={s.heading} />}
                  <div className="section-body">
                    <h3 style={{ color: COLORS[i % COLORS.length] }}>{s.heading}</h3>
                    <ul>{(s.key_points || []).map((p, j) => <li key={j}>{p}</li>)}</ul>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "mindmap" && (notes.mind_map
            ? <MindMap data={notes.mind_map} />
            : <div className="card" style={{ padding: 24 }}><span className="muted">Mind map unavailable for this generation.</span></div>)}

          {tab === "glossary" && (
            <div className="terms-grid">
              {(notes.key_terms || []).map((t, i) => (
                <div key={i} className="card term-card fade-up" style={{ animationDelay: `${i * 0.04}s` }}>
                  <div className="term" style={{ color: COLORS[i % COLORS.length] }}>{t.term}</div>
                  <div className="def">{t.definition}</div>
                </div>
              ))}
            </div>
          )}

          {tab === "exam" && (
            <div className="tips-list">
              {(notes.exam_tips || []).map((tip, i) => (
                <div key={i} className="card tip-card fade-up" style={{ animationDelay: `${i * 0.05}s` }}>
                  <span className="tip-n">{i + 1}</span><span>{tip}</span>
                </div>
              ))}
            </div>
          )}

          <StarRating />
        </div>
      )}
    </div>
  );
}
