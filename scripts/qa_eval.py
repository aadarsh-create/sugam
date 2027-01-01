"""Q&A test: does Sugam stay inside the chapter and refuse what it should?
Start the backend (with a real GEMINI_API_KEY), then run:  python scripts/qa_eval.py
Prints answer accuracy, refusal accuracy and the fact-guard score. Quote these in your pitch."""
import os
import time

import httpx

BASE = os.getenv("SUGAM_API", "http://localhost:8000/api")
HERE = os.path.dirname(__file__)
CHAPTER = open(os.path.join(HERE, "sample_chapter.txt"), encoding="utf-8").read()

# (question, should the chapter answer it?, word the answer must contain)
CASES = [
    ("What pigment absorbs sunlight?", True, "chlorophyll"),
    ("Where is chlorophyll found?", True, "chloroplast"),
    ("What gas is released when water is split?", True, "oxygen"),
    ("Which molecules carry energy in the light reactions?", True, "ATP"),
    ("What sugar does the Calvin cycle make?", True, "glucose"),
    ("What is cellulose used for?", True, "structur"),
    ("Who discovered photosynthesis?", False, ""),
    ("How many chloroplasts does one leaf have?", False, ""),
    ("What is the capital of France?", False, ""),
    ("What temperature is best for photosynthesis?", False, ""),
]


def main():
    c = httpx.Client(timeout=120)
    cid = c.post(f"{BASE}/chapters", data={"title": "QA sample", "text": CHAPTER}).json()["id"]
    hits = refusals = 0
    for q, should, kw in CASES:
        r = c.post(f"{BASE}/chapters/{cid}/ask", json={"question": q, "lang": "en"}).json()
        good = (r["found"] and kw.lower() in r["answer"].lower()) if should else (not r["found"])
        hits += good and should
        refusals += good and not should
        print(("PASS " if good else "FAIL ") + q)
        time.sleep(1.5)
    parts = c.get(f"{BASE}/chapters/{cid}").json()["chunks"]
    kept = total = 0
    for p in parts:
        f = c.get(f"{BASE}/chapters/{cid}/chunks/{p['idx']}?style=plain&lang=en").json()["facts"]
        kept, total = kept + f["kept"], total + f["total"]
        time.sleep(1.5)
    n_yes = sum(1 for _, s, _ in CASES if s)
    print(f"\nAnswerable questions answered correctly: {hits}/{n_yes}")
    print(f"Unanswerable questions correctly refused: {refusals}/{len(CASES) - n_yes}")
    print(f"Facts preserved in reshaped text: {kept}/{total}")
    c.delete(f"{BASE}/chapters/{cid}")


if __name__ == "__main__":
    main()
