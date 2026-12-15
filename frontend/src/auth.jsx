import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

// Self-hosted auth: talks to our own FastAPI backend (/auth/*, /me). No third-party platform.
const TOKEN_KEY = "rn_token";

const store = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

export function authHeaders() {
  const t = store.get();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function postJSON(url, body) {
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Server error (${res.status})`);
  return data;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still loading

  const refresh = useCallback(async () => {
    if (!store.get()) { setUser(null); return; }
    try {
      const res = await fetch("/me", { headers: authHeaders() });
      if (res.status === 401) { store.clear(); setUser(null); return; }
      setUser(res.ok ? await res.json() : null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = async (email, password) => {
    const { token } = await postJSON("/auth/login", { email, password });
    store.set(token);
    await refresh();
  };

  const signup = async (name, email, password) => {
    const { token } = await postJSON("/auth/signup", { name, email, password });
    store.set(token);
    await refresh();
  };

  const logout = async () => {
    try { await postJSON("/auth/logout", {}); } catch { /* token dropped locally anyway */ }
    store.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
