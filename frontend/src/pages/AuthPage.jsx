import React, { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";

export default function AuthPage({ mode }) {
  const { user, login, signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/app";
  const isSignup = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      if (isSignup) await signup(name, email, password);
      else await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const otherLink = `${isSignup ? "/login" : "/signup"}${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="auth-page">
      <div className="auth-side">
        <span className="eyebrow">Studium AI</span>
        <h1 className="display small">Made by students,<br /><span className="hl">for students.</span></h1>
        <ul className="check-list">
          <li>Illustrated notes from any topic or PDF</li>
          <li>Mind maps, key terms and exam tips</li>
          <li>English, Português, Español, Français</li>
        </ul>
      </div>

      <div className="auth-card card fade-up">
        <h2>{isSignup ? "Create your account" : "Welcome back"}</h2>
        <p className="muted">{isSignup ? "Free forever. Takes 20 seconds." : "Log in to open your Studio."}</p>

        <form onSubmit={submit} className="auth-form">
          {isSignup && (
            <label className="input-group">
              <span>Name</span>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Your first name" autoComplete="given-name" />
            </label>
          )}
          <label className="input-group">
            <span>Email</span>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@school.com" autoComplete="email" />
          </label>
          <label className="input-group">
            <span>Password</span>
            <div className="pw-wrap">
              <input type={showPw ? "text" : "password"} required minLength={isSignup ? 8 : 1}
                value={password} onChange={e => setPassword(e.target.value)}
                placeholder={isSignup ? "At least 8 characters" : "Your password"}
                autoComplete={isSignup ? "new-password" : "current-password"} />
              <button type="button" className="pw-toggle" onClick={() => setShowPw(s => !s)}>{showPw ? "Hide" : "Show"}</button>
            </div>
          </label>

          {error && <div className="alert alert-error" role="alert">{error}</div>}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {loading ? <span className="spinner sm" /> : isSignup ? "Create account" : "Log in"}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? "Already have an account? " : "New here? "}
          <Link to={otherLink}>{isSignup ? "Log in" : "Create an account"}</Link>
        </p>
      </div>
    </div>
  );
}
