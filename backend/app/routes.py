import io
import re

import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from . import db, facts as facts_mod, prompts
from .chunking import chunk_text
from .llm import LLMError, embed, generate, vision_text
from .retrieval import hybrid_search

router = APIRouter(prefix="/api")

LANGS = {"en": "English", "hi": "Hindi", "te": "Telugu"}
STYLES = {"short", "calm", "plain"}
ANGLES = list(prompts.ANGLES)
MAX_WORDS = 20000
IMAGE_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


# ---------- helpers ----------
def _chapter(cid: int):
    with db.conn() as c:
        ch = c.execute("SELECT * FROM chapters WHERE id=?", (cid,)).fetchone()
        if not ch:
            raise HTTPException(404, "Chapter not found")
        rows = c.execute("SELECT idx,text FROM chunks WHERE chapter_id=? ORDER BY idx", (cid,)).fetchall()
    return ch, rows


def _opts(style: str, lang: str):
    if lang not in LANGS:
        raise HTTPException(400, "lang must be en, hi or te")
    styles = sorted({s for s in style.split(",") if s in STYLES}) or ["plain"]
    return styles, LANGS[lang]


def _store_embeddings(cid: int, chunks: list[str]):
    """Best effort: if embedding fails, search still works by keyword."""
    try:
        vecs = embed(chunks)
    except Exception:
        return
    with db.conn() as c:
        c.executemany(
            "UPDATE chunks SET embedding=? WHERE chapter_id=? AND idx=?",
            [(np.array(v, dtype=np.float32).tobytes(), cid, i) for i, v in enumerate(vecs)],
        )


def _clean_questions(qs) -> list[dict]:
    out = []
    for q in qs or []:
        opts = q.get("options")
        ans = q.get("answer")
        if q.get("q") and isinstance(opts, list) and len(opts) >= 2 and isinstance(ans, int) and 0 <= ans < len(opts):
            out.append({"q": q["q"], "options": opts[:4], "answer": ans, "hint": q.get("hint", "")})
    return out[:2]


# ---------- chapters ----------
@router.get("/health")
def health():
    return {"ok": True}


@router.post("/chapters")
def upload_chapter(title: str = Form(""), text: str = Form(""), files: list[UploadFile] = File(default=[])):
    parts = [text] if text.strip() else []
    files = sorted((f for f in files if f.filename), key=lambda f: f.filename)
    if len(files) > 12:
        raise HTTPException(400, "Add up to 12 files at a time.")
    for f in files:
        ext = "." + f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
        raw = f.file.read()
        if len(raw) > 8_000_000:
            raise HTTPException(400, f"{f.filename} is larger than 8 MB.")
        if ext == ".pdf":
            from pypdf import PdfReader

            parts.append("\n\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(raw)).pages))
        elif ext in IMAGE_TYPES:
            parts.append(vision_text(raw, IMAGE_TYPES[ext]))
        else:
            parts.append(raw.decode("utf-8", errors="ignore"))
        title = title or re.sub(r"\.\w+$", "", f.filename)
    body = "\n\n".join(p for p in parts if p.strip()).strip()
    words = len(body.split())
    if words < 30:
        raise HTTPException(400, "Could not find enough text. Photos should be sharp, flat and well lit. PDFs without selectable text are not supported, so photograph those pages instead.")
    if words > MAX_WORDS:
        raise HTTPException(400, f"That is {words} words. Upload one chapter at a time (up to {MAX_WORDS}).")
    chunks = chunk_text(body)
    title = title.strip() or "Untitled chapter"
    with db.conn() as c:
        cid = c.execute("INSERT INTO chapters(title) VALUES(?)", (title,)).lastrowid
        c.executemany(
            "INSERT INTO chunks(chapter_id,idx,text) VALUES(?,?,?)", [(cid, i, t) for i, t in enumerate(chunks)]
        )
    _store_embeddings(cid, chunks)
    return {"id": cid, "title": title, "parts": len(chunks)}


@router.get("/chapters")
def list_chapters():
    with db.conn() as c:
        rows = c.execute(
            "SELECT ch.id, ch.title, ch.created, COUNT(k.id) AS parts FROM chapters ch "
            "LEFT JOIN chunks k ON k.chapter_id=ch.id GROUP BY ch.id ORDER BY ch.id DESC"
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/chapters/{cid}")
def get_chapter(cid: int):
    ch, rows = _chapter(cid)
    return {"id": ch["id"], "title": ch["title"], "chunks": [dict(r) for r in rows]}


@router.delete("/chapters/{cid}")
def delete_chapter(cid: int):
    _chapter(cid)
    with db.conn() as c:
        c.execute("DELETE FROM chunks WHERE chapter_id=?", (cid,))
        c.execute("DELETE FROM chapters WHERE id=?", (cid,))
    return {"deleted": cid}


# ---------- reshaper + checkpoints (one AI call per part, cached) ----------
@router.get("/chapters/{cid}/chunks/{idx}")
def reshaped_part(cid: int, idx: int, style: str = "plain", lang: str = "en"):
    styles, lang_name = _opts(style, lang)
    _, rows = _chapter(cid)
    if not 0 <= idx < len(rows):
        raise HTTPException(404, "No such part")
    key = db.ck(cid, "reshape", idx, ",".join(styles), lang)
    if (hit := db.cache_get(key)) is not None:
        return hit
    original = rows[idx]["text"]
    best, keep = None, None
    for _ in range(2):  # fact guard: if facts were dropped, ask once more with the missing ones listed
        data = generate(prompts.reshape(original, styles, lang_name, keep), json_mode=True)
        if not isinstance(data, dict) or not data.get("text"):
            continue
        facts = facts_mod.check(original, data["text"])
        if best is None or facts["kept"] > best[1]["kept"]:
            best = (data, facts)
        if not facts["missing"]:
            break
        keep = facts["missing"]
    if best is None:
        raise LLMError("The AI answer was malformed. Try again.")
    data, facts = best
    out = {"idx": idx, "total": len(rows), "text": data["text"], "questions": _clean_questions(data.get("questions")), "facts": facts}
    db.cache_set(key, out)
    return out


class ReexplainIn(BaseModel):
    angle: str = "analogy"
    style: list[str] = ["plain"]
    lang: str = "en"


@router.post("/chapters/{cid}/chunks/{idx}/reexplain")
def reexplain(cid: int, idx: int, body: ReexplainIn):
    styles, lang_name = _opts(",".join(body.style), body.lang)
    angle = body.angle if body.angle in ANGLES else "analogy"
    _, rows = _chapter(cid)
    if not 0 <= idx < len(rows):
        raise HTTPException(404, "No such part")
    key = db.ck(cid, "angle", idx, angle, ",".join(styles), body.lang)
    if (hit := db.cache_get(key)) is not None:
        return hit
    text = generate(prompts.reexplain(rows[idx]["text"], styles, lang_name, angle), temperature=0.7)
    out = {"angle": angle, "text": text}
    db.cache_set(key, out)
    return out


# ---------- ask the chapter (hybrid RAG) ----------
class AskIn(BaseModel):
    question: str
    lang: str = "en"


@router.post("/chapters/{cid}/ask")
def ask_chapter(cid: int, body: AskIn):
    _, lang_name = _opts("plain", body.lang)
    _chapter(cid)
    q = body.question.strip()
    if not q:
        raise HTTPException(400, "Type or say a question first.")
    passages = hybrid_search(cid, q)
    if not passages:
        return {"found": False, "answer": "I could not find anything about that in this chapter.", "sources": []}
    data = generate(prompts.ask(q, passages, lang_name), json_mode=True, temperature=0.2)
    used = {int(i) for i in data.get("used", []) if str(i).lstrip("-").isdigit()}
    found = bool(data.get("found"))
    sources = [p for p in passages if p["idx"] in used] if found else []
    return {"found": found, "answer": data.get("answer", ""), "sources": sources}


# ---------- concept map ----------
def _build_mermaid(cid: int, nodes: list[dict], edges: list[dict], total: int):
    clean = lambda s: re.sub(r'["\[\]\(\)\{\}<>#;`\\|]', "", str(s)).strip()[:40]
    ids, safe = {}, []
    for i, n in enumerate(nodes[:12]):
        ids[str(n.get("id"))] = f"n{i}"
        chunk = n.get("chunk", 0)
        chunk = chunk if isinstance(chunk, int) and 0 <= chunk < total else 0
        safe.append({"id": f"n{i}", "label": clean(n.get("label", "")) or f"Idea {i + 1}", "chunk": chunk})
    lines = ["flowchart TD"]
    lines += [f'  {n["id"]}["{n["label"]}"]' for n in safe]
    for e in edges:
        a, b = ids.get(str(e.get("from"))), ids.get(str(e.get("to")))
        if a and b and a != b:
            lab = clean(e.get("label", ""))
            lines.append(f'  {a} -->|"{lab}"| {b}' if lab else f"  {a} --> {b}")
    lines += [f'  click {n["id"]} href "/chapter/{cid}/read?part={n["chunk"]}" _self' for n in safe]
    return "\n".join(lines), safe


@router.get("/chapters/{cid}/map")
def concept_map(cid: int, lang: str = "en"):
    _, lang_name = _opts("plain", lang)
    _, rows = _chapter(cid)
    key = db.ck(cid, "map", lang)
    if (hit := db.cache_get(key)) is not None:
        return hit
    text = "\n\n".join(f"[S{r['idx']}]\n{r['text']}" for r in rows)
    text = " ".join(text.split(" ")[:10000])
    data = generate(prompts.concept_map(text, lang_name), json_mode=True, temperature=0.2)
    if not isinstance(data, dict) or not data.get("nodes"):
        raise LLMError("Could not build a map from this chapter. Try again.")
    code, nodes = _build_mermaid(cid, data["nodes"], data.get("edges", []), len(rows))
    out = {"mermaid": code, "nodes": nodes}
    db.cache_set(key, out)
    return out
