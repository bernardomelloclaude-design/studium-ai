import React, { useEffect, useState } from "react";
import { Routes, Route, Link, NavLink, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import Landing from "./pages/Landing";
import AuthPage from "./pages/AuthPage";
import Pricing from "./pages/Pricing";
import Studio from "./pages/Studio";

function initialTheme() {
  try {
    const saved = localStorage.getItem("rn_theme");
    if (saved) return saved;
  } catch { /* ignore */ }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Studium AI home">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="30" height="30">
          <rect x="4" y="3" width="20" height="26" rx="4" fill="var(--brand)" />
          <rect x="8" y="9" width="12" height="2.4" rx="1.2" fill="#fff" opacity=".9" />
          <rect x="8" y="14" width="9" height="2.4" rx="1.2" fill="#fff" opacity=".7" />
          <rect x="7" y="19" width="14" height="4" rx="2" fill="var(--accent)" />
          <circle cx="26" cy="8" r="3.2" fill="var(--accent)" />
        </svg>
      </span>
      <span className="logo-text">Studium <em>AI</em></span>
    </Link>
  );
}

function Nav({ theme, setTheme }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  return (
    <header className="nav">
      <div className="nav-inner">
        <Logo />
        <nav className={`nav-links ${open ? "open" : ""}`}>
          <NavLink to="/app">Studio</NavLink>
          <NavLink to="/pricing">Pricing</NavLink>
          {user ? (
            <>
              <span className="nav-user" title={user.email}>
                <span className="avatar">{(user.name || user.email)[0].toUpperCase()}</span>
                {user.is_pro && <span className="pro-pill">PRO</span>}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/signup" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
        </nav>
        <div className="nav-tools">
          <button className="icon-btn" aria-label="Toggle dark mode"
            onClick={() => setTheme(t => (t === "light" ? "dark" : "light"))}>
            {theme === "light" ? "☾" : "☀"}
          </button>
          <button className="icon-btn menu-btn" aria-label="Menu" onClick={() => setOpen(o => !o)}>☰</button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Logo />
          <p className="footer-slogan">Made by students, for students.</p>
        </div>
        <div className="footer-links">
          <Link to="/app">Studio</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/signup">Create account</Link>
        </div>
        <p className="footer-copy">© {new Date().getFullYear()} Studium AI · Brasília</p>
      </div>
    </footer>
  );
}

function RequireAuth({ children }) {
  const { user } = useAuth();
  const loc = useLocation();
  if (user === undefined) return <div className="page-loading"><span className="spinner" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return children;
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const loc = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("rn_theme", theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <div className="shell">
      <Nav theme={theme} setTheme={setTheme} />
      <main>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/app" element={<RequireAuth><Studio /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
