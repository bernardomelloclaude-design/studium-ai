import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { FREE_LIMIT, PRO_PRICE, PRO_PERIOD } from "../config";

const FEATURES = [
  { icon: "✎", title: "Illustrated notes", text: "Clear sections with key points and a picture for each idea, so the page sticks in your head." },
  { icon: "◎", title: "Mind maps", text: "See the whole chapter on one screen. Zoom, fold branches, download as SVG." },
  { icon: "Aa", title: "Key terms", text: "Every definition you need, one sentence each. Perfect for flash-card style review." },
  { icon: "!", title: "Exam tips", text: "The questions most likely to come up, written the way teachers actually ask them." },
];

const STEPS = [
  { n: "1", title: "Drop your material", text: "Type a topic, paste a chapter, or upload the PDF your teacher sent." },
  { n: "2", title: "Pick your style", text: "Quick review the night before, or a deep dive a week out. English, Português, Español, Français." },
  { n: "3", title: "Revise & export", text: "Study on screen, then export a clean PDF to print or share with your class." },
];

function PreviewCard() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-tab-row">
        <span className="ptab active">Notes</span><span className="ptab">Mind map</span><span className="ptab">Key terms</span>
      </div>
      <div className="preview-title">Photosynthesis</div>
      <p className="preview-sum">How plants turn <mark>light, water and CO₂</mark> into glucose and oxygen.</p>
      <div className="preview-sec">
        <div className="preview-img g1" />
        <div>
          <b>Light reactions</b>
          <ul><li>Happen in the thylakoids</li><li>Chlorophyll absorbs red &amp; blue light</li><li>Produce ATP and NADPH</li></ul>
        </div>
      </div>
      <div className="preview-sec">
        <div className="preview-img g2" />
        <div>
          <b>Calvin cycle</b>
          <ul><li>Takes place in the stroma</li><li>Fixes CO₂ with RuBisCO</li></ul>
        </div>
      </div>
      <div className="preview-tip">💡 Likely question: compare light-dependent vs. light-independent reactions.</div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const cta = user ? "/app" : "/signup";

  return (
    <div className="landing">
      <section className="hero-section">
        <div className="wrap hero-grid">
          <div className="hero-copy fade-up">
            <span className="eyebrow">Studium AI</span>
            <h1 className="display">
              Made by students,<br /><span className="hl">for students.</span>
            </h1>
            <p className="lead">
              Turn any topic, chapter or PDF into illustrated revision notes, a mind map,
              key terms and exam tips in under a minute.
            </p>
            <div className="hero-ctas">
              <Link to={cta} className="btn btn-primary btn-lg">{user ? "Open the Studio" : "Start free"} →</Link>
              <Link to="/pricing" className="btn btn-ghost btn-lg">See plans</Link>
            </div>
            <p className="micro">{FREE_LIMIT} free notes every day · no card needed</p>
          </div>
          <div className="hero-visual fade-up delay-1">
            <div className="sticky-note">Exam on Friday?<br />We got you.</div>
            <PreviewCard />
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <span className="eyebrow">What you get</span>
          <h2 className="h2">Everything you'd write yourself, <span className="hl">minus the four hours</span>.</h2>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <article key={f.title} className="feature fade-up" style={{ animationDelay: `${i * 0.06}s` }}>
              <span className="feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <span className="eyebrow">How it works</span>
          <h2 className="h2">Three steps. One coffee.</h2>
        </div>
        <ol className="steps">
          {STEPS.map(s => (
            <li key={s.n} className="step">
              <span className="step-n">{s.n}</span>
              <div><h3>{s.title}</h3><p>{s.text}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap section">
        <div className="story">
          <div>
            <span className="eyebrow">Why we built it</span>
            <h2 className="h2">We're students too.</h2>
          </div>
          <p>
            We built Studium AI because we were tired of spending the night before a test
            copying the textbook into a notebook. It's made the way we'd want it: fast, clear,
            in our own language, and cheap enough for a student budget.
          </p>
        </div>
      </section>

      <section className="wrap section">
        <div className="cta-band">
          <div>
            <h2 className="h2">Start free. Go Pro when exams hit.</h2>
            <p>Free: {FREE_LIMIT} notes a day. Pro: unlimited, for {PRO_PRICE}{PRO_PERIOD}.</p>
          </div>
          <div className="cta-band-actions">
            <Link to={cta} className="btn btn-accent btn-lg">{user ? "Open the Studio" : "Create free account"}</Link>
            <Link to="/pricing" className="btn btn-on-dark btn-lg">Compare plans</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
