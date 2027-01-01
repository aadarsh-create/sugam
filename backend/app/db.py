import hashlib
import json
import sqlite3

from .config import DB_PATH

SCHEMA = """
CREATE TABLE IF NOT EXISTS chapters(
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
  created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chunks(
  id INTEGER PRIMARY KEY AUTOINCREMENT, chapter_id INTEGER NOT NULL,
  idx INTEGER NOT NULL, text TEXT NOT NULL, embedding BLOB);
CREATE INDEX IF NOT EXISTS chunks_by_chapter ON chunks(chapter_id, idx);
CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""


def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def init():
    with conn() as c:
        c.executescript(SCHEMA)


def ck(*parts) -> str:
    """Cache key: same chapter + part + style + language = same generated text."""
    return hashlib.sha1("|".join(map(str, parts)).encode()).hexdigest()


def cache_get(key):
    with conn() as c:
        row = c.execute("SELECT value FROM cache WHERE key=?", (key,)).fetchone()
    return json.loads(row["value"]) if row else None


def cache_set(key, value):
    with conn() as c:
        c.execute("INSERT OR REPLACE INTO cache(key,value) VALUES(?,?)", (key, json.dumps(value)))
