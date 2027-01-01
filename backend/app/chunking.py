import re


def _split_long(par: str, target: int) -> list[str]:
    sents = re.findall(r"[^.!?।]+[.!?।]*\s*", par) or [par]
    out, cur, n = [], [], 0
    for s in sents:
        w = len(s.split())
        if cur and n + w > target:
            out.append("".join(cur).strip())
            cur, n = [], 0
        cur.append(s)
        n += w
    if cur:
        out.append("".join(cur).strip())
    return out


def chunk_text(text: str, target: int = 140) -> list[str]:
    """Paragraph-aware chunks of roughly `target` words, never cut mid-sentence."""
    pars = []
    for p in re.split(r"\n\s*\n", text.replace("\r", "")):
        p = re.sub(r"\s*\n\s*", " ", p).strip()
        if p:
            pars += _split_long(p, target) if len(p.split()) > target * 1.5 else [p]
    chunks, cur, n = [], [], 0
    for p in pars:
        w = len(p.split())
        if cur and n + w > target:
            chunks.append("\n\n".join(cur))
            cur, n = [], 0
        cur.append(p)
        n += w
    if cur:
        chunks.append("\n\n".join(cur))
    return chunks
