"""Self-hosted accounts, sessions and usage tracking — SQLite + Python stdlib only.

No external auth platform: passwords are hashed with PBKDF2-SHA256 and a per-user
salt; session tokens are random and only their SHA-256 hash is stored.
"""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(os.environ.get("DB_PATH") or Path(__file__).parent / "app.db")
PBKDF2_ITERATIONS = 310_000
SESSION_DAYS = 30
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT UNIQUE NOT NULL,
    name        TEXT NOT NULL DEFAULT '',
    pw_hash     TEXT NOT NULL,
    salt        TEXT NOT NULL,
    is_pro      INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash  TEXT PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS usage (
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date        TEXT NOT NULL,
    count       INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, date)
);
CREATE TABLE IF NOT EXISTS generations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    rating      INTEGER,
    created_at  TEXT NOT NULL
);
"""


class AuthError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    with connect() as conn:
        conn.executescript(SCHEMA)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), PBKDF2_ITERATIONS).hex()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _public_user(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "email": row["email"], "name": row["name"], "is_pro": bool(row["is_pro"])}


# ── Brute-force protection (in memory, per email) ───────────────────────────
_failed: dict[str, list[float]] = {}
MAX_FAILS, WINDOW = 5, 15 * 60


def _check_throttle(email: str):
    recent = [t for t in _failed.get(email, []) if time.time() - t < WINDOW]
    _failed[email] = recent
    if len(recent) >= MAX_FAILS:
        raise AuthError("Too many failed attempts. Try again in 15 minutes.", 429)


# ── Public API ──────────────────────────────────────────────────────────────
def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires = int(time.time()) + SESSION_DAYS * 86400
    with connect() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
        conn.execute("INSERT INTO sessions VALUES (?, ?, ?)", (_hash_token(token), user_id, expires))
    return token


def signup(email: str, password: str, name: str = "") -> tuple[str, dict]:
    email = (email or "").strip().lower()
    name = (name or "").strip()[:60]
    if not EMAIL_RE.match(email):
        raise AuthError("Please enter a valid email address.")
    if len(password or "") < 8:
        raise AuthError("Password must be at least 8 characters.")
    salt = secrets.token_hex(16)
    try:
        with connect() as conn:
            cur = conn.execute(
                "INSERT INTO users (email, name, pw_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)",
                (email, name, _hash_password(password, salt), salt, _now_iso()),
            )
            user_id = cur.lastrowid
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    except sqlite3.IntegrityError:
        raise AuthError("An account with this email already exists.", 409)
    return create_session(user_id), _public_user(row)


def login(email: str, password: str) -> tuple[str, dict]:
    email = (email or "").strip().lower()
    _check_throttle(email)
    with connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    # Always run the hash so timing doesn't reveal whether the email exists
    salt = row["salt"] if row else secrets.token_hex(16)
    ok = hmac.compare_digest(_hash_password(password or "", salt), row["pw_hash"] if row else "x")
    if not row or not ok:
        _failed.setdefault(email, []).append(time.time())
        raise AuthError("Wrong email or password.", 401)
    _failed.pop(email, None)
    return create_session(row["id"]), _public_user(row)


def logout(token: str):
    with connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_hash_token(token),))


def user_from_token(token: str | None) -> dict | None:
    if not token:
        return None
    with connect() as conn:
        row = conn.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.expires_at > ?",
            (_hash_token(token), int(time.time())),
        ).fetchone()
    return _public_user(row) if row else None


def usage_today(user_id: int) -> int:
    with connect() as conn:
        row = conn.execute("SELECT count FROM usage WHERE user_id = ? AND date = ?", (user_id, _today())).fetchone()
    return row["count"] if row else 0


def reserve_generation(user_id: int, user_limit: int | None, total_limit: int) -> bool:
    """Conta uma geração se ainda houver vaga para o usuário e para o site no dia."""
    today = _today()
    conn = connect()
    try:
        conn.isolation_level = None
        conn.execute("BEGIN IMMEDIATE")
        total = conn.execute("SELECT COALESCE(SUM(count), 0) FROM usage WHERE date = ?", (today,)).fetchone()[0]
        row = conn.execute("SELECT count FROM usage WHERE user_id = ? AND date = ?", (user_id, today)).fetchone()
        used = row["count"] if row else 0
        if total >= total_limit or (user_limit is not None and used >= user_limit):
            conn.execute("ROLLBACK")
            return False
        conn.execute(
            "INSERT INTO usage (user_id, date, count) VALUES (?, ?, 1) "
            "ON CONFLICT(user_id, date) DO UPDATE SET count = count + 1",
            (user_id, today),
        )
        conn.execute("COMMIT")
        return True
    finally:
        conn.close()


def release_generation(user_id: int):
    """Devolve a vaga quando a geração falha."""
    with connect() as conn:
        conn.execute("UPDATE usage SET count = count - 1 WHERE user_id = ? AND date = ? AND count > 0",
                     (user_id, _today()))


def save_generation(user_id: int, title: str):
    with connect() as conn:
        conn.execute("INSERT INTO generations (user_id, title, created_at) VALUES (?, ?, ?)",
                     (user_id, title[:200], _now_iso()))


def rate_last_generation(user_id: int, rating: int):
    with connect() as conn:
        conn.execute(
            "UPDATE generations SET rating = ? WHERE id = "
            "(SELECT id FROM generations WHERE user_id = ? ORDER BY id DESC LIMIT 1)",
            (rating, user_id),
        )


def recent_generations(user_id: int, limit: int = 10) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, title, rating, created_at FROM generations WHERE user_id = ? ORDER BY id DESC LIMIT ?",
            (user_id, limit),
        ).fetchall()
    return [dict(r) for r in rows]


def set_pro(email: str, is_pro: bool) -> bool:
    with connect() as conn:
        cur = conn.execute("UPDATE users SET is_pro = ? WHERE email = ?", (int(is_pro), email.strip().lower()))
    return cur.rowcount > 0


def list_users() -> list[dict]:
    with connect() as conn:
        rows = conn.execute("SELECT id, email, name, is_pro, created_at FROM users ORDER BY id").fetchall()
    return [dict(r) for r in rows]
