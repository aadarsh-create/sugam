import base64
import json
import re

import httpx

from .config import EMBED_MODEL, GEMINI_API_KEY, GEN_MODEL

BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class LLMError(Exception):
    pass


def _post(url, body):
    if not GEMINI_API_KEY:
        raise LLMError("GEMINI_API_KEY is not set. Add it to backend/.env and restart.")
    try:
        r = httpx.post(url, params={"key": GEMINI_API_KEY}, json=body, timeout=60)
    except httpx.HTTPError as e:
        raise LLMError(f"Could not reach the AI service: {e}") from e
    if r.status_code == 429:
        raise LLMError("The AI request limit was reached. Wait a minute, or try again tomorrow.")
    if r.status_code >= 400:
        raise LLMError(f"The AI service returned an error ({r.status_code}).")
    return r.json()


def generate(prompt: str, json_mode: bool = False, temperature: float = 0.4):
    cfg = {"temperature": temperature}
    if json_mode:
        cfg["responseMimeType"] = "application/json"
    data = _post(
        f"{BASE}/{GEN_MODEL}:generateContent",
        {"contents": [{"parts": [{"text": prompt}]}], "generationConfig": cfg},
    )
    try:
        text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (KeyError, IndexError) as e:
        raise LLMError("The AI returned an empty answer. Try again.") from e
    if not json_mode:
        return text
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise LLMError("The AI answer was malformed. Try again.") from e


def embed(texts: list[str], task: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    out = []
    for i in range(0, len(texts), 50):
        reqs = [
            {"model": f"models/{EMBED_MODEL}", "content": {"parts": [{"text": t}]}, "taskType": task}
            for t in texts[i : i + 50]
        ]
        data = _post(f"{BASE}/{EMBED_MODEL}:batchEmbedContents", {"requests": reqs})
        out += [e["values"] for e in data["embeddings"]]
    return out


def vision_text(data: bytes, mime: str) -> str:
    """Read a photo of a textbook page (any language Gemini can read)."""
    prompt = (
        "Transcribe all the text on this textbook page exactly as written, in reading order. "
        "Separate paragraphs with a blank line. For a diagram or figure, add one short line in [square brackets] "
        "describing it. Add no commentary. If the page has no readable text, reply with nothing."
    )
    out = _post(
        f"{BASE}/{GEN_MODEL}:generateContent",
        {"contents": [{"parts": [{"inline_data": {"mime_type": mime, "data": base64.b64encode(data).decode()}}, {"text": prompt}]}],
         "generationConfig": {"temperature": 0}},
    )
    try:
        return out["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (KeyError, IndexError):
        return ""
