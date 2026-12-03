"""Official account authentication backed by SQLite + scrypt password hashing + signed tokens."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import threading
import time
from pathlib import Path

from fastapi import HTTPException, status

from .config import BACKEND_DIR, Settings

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
TOKEN_TTL_SECONDS = 30 * 24 * 3600


def _b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64d(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def _hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${_b64e(salt)}${_b64e(derived)}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        algo, salt_b64, hash_b64 = stored.split("$", 2)
        if algo != "scrypt":
            return False
        salt = _b64d(salt_b64)
        expected = _b64d(hash_b64)
        derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=len(expected))
        return hmac.compare_digest(derived, expected)
    except Exception:  # noqa: BLE001
        return False


class AuthService:
    def __init__(self, settings: Settings) -> None:
        db_path = Path(settings.auth_db_path) if settings.auth_db_path else (BACKEND_DIR / "data" / "frameshift.db")
        if not db_path.is_absolute():
            db_path = (BACKEND_DIR / db_path).resolve()
        db_path.parent.mkdir(parents=True, exist_ok=True)
        self.db_path = db_path
        self._secret = self._resolve_secret(settings.auth_secret, db_path.parent)
        self._lock = threading.Lock()
        self._init_db()

    def _resolve_secret(self, configured: str, data_dir: Path) -> bytes:
        if configured:
            return configured.encode("utf-8")
        secret_file = data_dir / ".auth_secret"
        if secret_file.is_file():
            raw = secret_file.read_text(encoding="utf-8").strip()
            if raw:
                return raw.encode("utf-8")
        generated = secrets.token_urlsafe(32)
        secret_file.write_text(generated, encoding="utf-8")
        return generated.encode("utf-8")

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                )
                """
            )

    def _issue_token(self, user: dict) -> str:
        now = int(time.time())
        payload = {
            "sub": user["id"],
            "email": user["email"],
            "name": user["name"],
            "iat": now,
            "exp": now + TOKEN_TTL_SECONDS,
        }
        body = _b64e(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        sig = _b64e(hmac.new(self._secret, body.encode("ascii"), hashlib.sha256).digest())
        return f"{body}.{sig}"

    def register(self, name: str, email: str, password: str) -> tuple[dict, str]:
        clean_name = name.strip()
        clean_email = email.strip().lower()
        if len(clean_name) < 2 or len(clean_name) > 80:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Enter your full name (2–80 characters).")
        if not EMAIL_RE.match(clean_email):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Enter a valid email address.")
        if len(password) < 8:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Password must be at least 8 characters.")
        if len(password) > 128:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Password is too long.")

        pw_hash = _hash_password(password)
        now = int(time.time())
        with self._lock, self._connect() as conn:
            try:
                cur = conn.execute(
                    "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                    (clean_name, clean_email, pw_hash, now),
                )
                user_id = int(cur.lastrowid)
            except sqlite3.IntegrityError as exc:
                raise HTTPException(
                    status.HTTP_409_CONFLICT,
                    "An account with this email already exists. Please sign in instead.",
                ) from exc

        user = {"id": user_id, "name": clean_name, "email": clean_email}
        return user, self._issue_token(user)

    def login(self, email: str, password: str) -> tuple[dict, str]:
        clean_email = email.strip().lower()
        if not EMAIL_RE.match(clean_email) or not password:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")

        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT id, name, email, password_hash FROM users WHERE email = ?",
                (clean_email,),
            ).fetchone()

        if row is None or not _verify_password(password, row["password_hash"]):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")

        user = {"id": int(row["id"]), "name": str(row["name"]), "email": str(row["email"])}
        return user, self._issue_token(user)

    def verify_token(self, token: str) -> dict:
        try:
            body, sig = token.split(".", 1)
            expected = _b64e(hmac.new(self._secret, body.encode("ascii"), hashlib.sha256).digest())
            if not hmac.compare_digest(sig, expected):
                raise ValueError("bad signature")
            payload = json.loads(_b64d(body).decode("utf-8"))
            if int(payload.get("exp", 0)) < int(time.time()):
                raise ValueError("expired")
            user_id = int(payload["sub"])
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please sign in again.") from exc

        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT id, name, email FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account not found. Please sign in again.")
        return {"id": int(row["id"]), "name": str(row["name"]), "email": str(row["email"])}
