"""Hybrid retrieval: keyword (BM25) + meaning (embeddings), merged with reciprocal rank fusion."""
import re

import numpy as np
from rank_bm25 import BM25Okapi

from . import db
from .llm import LLMError, embed


def _tok(s: str) -> list[str]:
    return re.findall(r"\w+", s.lower())


def hybrid_search(chapter_id: int, query: str, k: int = 4) -> list[dict]:
    with db.conn() as c:
        rows = c.execute(
            "SELECT idx,text,embedding FROM chunks WHERE chapter_id=? ORDER BY idx", (chapter_id,)
        ).fetchall()
    if len(rows) <= k:  # tiny chapter: hand everything to the model
        return [{"idx": r["idx"], "text": r["text"], "found_by": []} for r in rows]

    # 1) keyword ranking
    scores = BM25Okapi([_tok(r["text"]) for r in rows]).get_scores(_tok(query))
    by_keyword = [int(i) for i in np.argsort(-scores)[:8] if scores[i] > 0]

    # 2) meaning ranking (skipped if embeddings are missing or the call fails)
    by_meaning = []
    if all(r["embedding"] for r in rows):
        try:
            q = np.array(embed([query], "RETRIEVAL_QUERY")[0], dtype=np.float32)
            mat = np.vstack([np.frombuffer(r["embedding"], dtype=np.float32) for r in rows])
            sims = mat @ q / (np.linalg.norm(mat, axis=1) * np.linalg.norm(q) + 1e-9)
            by_meaning = [int(i) for i in np.argsort(-sims)[:8]]
        except (LLMError, ValueError):
            pass

    # 3) reciprocal rank fusion, remembering which method found each part
    fused: dict[int, float] = {}
    found: dict[int, set] = {}
    for ranking, name in ((by_keyword, "keyword"), (by_meaning, "meaning")):
        for rank, i in enumerate(ranking):
            fused[i] = fused.get(i, 0) + 1 / (60 + rank + 1)
            found.setdefault(i, set()).add(name)
    top = sorted(fused, key=fused.get, reverse=True)[:k]
    if not top:  # BM25 gives ~0 to words that appear in most parts; fall back to plain word overlap
        qs = set(_tok(query))
        overlap = [len(qs & set(_tok(r["text"]))) for r in rows]
        top = [int(i) for i in np.argsort(-np.array(overlap))[:k] if overlap[i] > 0]
        for i in top:
            found[i] = {"keyword"}
    return [{"idx": rows[i]["idx"], "text": rows[i]["text"], "found_by": sorted(found[i])} for i in top]
