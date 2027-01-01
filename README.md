# 🌈 Sugam

**A chapter that meets you where you are.**

Sugam rebuilds any textbook chapter around the learner: shorter sentences, plainer words, read-aloud, Hindi and
Telugu, quick checks, and answers that come only from the page.
Built for **GHCI 27, PS2: Accessible Learning**.

[![Watch the demo](media/thumbnail.png)](https://cdn.jsdelivr.net/gh/aadarsh-create/sugam@main/media/demo.mp4)

[🌐 Live demo](https://ui-sugam.onrender.com) · [📑 Presentation](https://view.officeapps.live.com/op/view.aspx?src=https://raw.githubusercontent.com/aadarsh-create/sugam/main/media/presentation.pptx)

## 💡 The problem

Every learner gets the same chapter, in the same format, at the same speed. The student who needs it short,
spoken, or in their own language is expected to adapt. Sugam flips that: **the material adapts to the learner.**

## ✨ Features

| | Feature | What you get |
|---|---|---|
| ✍️ | **Chapter reshaper** | Short chunks, calm tone, plain words, or a mix. Facts never change. |
| 📸 | **Photo in** | Photograph printed pages (up to 12). Text and PDF work too. |
| 🔊 | **Listen mode** | Read-aloud with the current sentence highlighted, in English, Hindi and Telugu. |
| 💬 | **Ask the chapter** | Typed or spoken questions, answered only from the chapter, with the source shown. |
| 🔁 | **Another-angle checks** | Miss a question and get a new explanation: comparison, example, steps or story. |
| 🧠 | **Learns how you learn** | Remembers which explanation style works for you. Stays in your browser, no labels. |
| 🛡️ | **Fact guard** | Checks numbers and key terms survived the rewrite and shows "Facts preserved x of y". |
| 📉 | **Readability meter** | Shows the reading grade before and after (English). |
| 🗺️ | **Concept map** | Main ideas and how they connect, plus a text outline for screen readers. |
| 📴 | **Offline and low-data** | Keeps the parts you've opened. Low-data mode loads one part at a time. |

## ⚙️ How it works

```mermaid
flowchart LR
  subgraph S1["📥 Bring a chapter"]
    A["Text, PDF or photo"] --> B["Extract text"]
    B --> C["Split into parts"]
    C --> D[("SQLite")]
  end

  subgraph S2["📖 Read"]
    D --> E["Reshape + quiz<br/>one Gemini call"]
    E --> F{"Fact guard<br/>all facts kept?"}
    F -- "no, retry once" --> E
    F -- "yes" --> G["Reader, listen, checks"]
    G -- "missed a question" --> H["New explanation"]
    H --> P["Remember what worked"]
    P --> H
  end

  subgraph S3["🔎 Ask"]
    D --> I["Keyword search"]
    D --> J["Meaning search"]
    I --> K["Rank fusion"]
    J --> K
    K --> L["Answer from those<br/>passages only"]
    L --> M["Answer + source,<br/>or: not in this chapter"]
  end
```

## 🧰 Tech stack

**Backend:** FastAPI, SQLite, BM25, NumPy, pypdf · **AI:** Gemini API (text, vision, embeddings) ·
**Frontend:** React, Vite, Mermaid · **Browser:** Speech Synthesis, Speech Recognition, Service Worker

## ⚠️ Limitations

- PDFs without selectable text aren't read. Photograph those pages instead.
- Hindi and Telugu quality, and device voices, vary. Test on real phones.
- The fact guard checks numbers and key terms, not meaning, so the original is always one tap away.
- Voice questions need Chrome or Edge.

## 🚀 Getting started

You need Python 3.10+, Node 18+, and a Gemini API key from Google AI Studio.

**Backend** (terminal 1)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env               # then set GEMINI_API_KEY inside
uvicorn app.main:app --reload --port 8000
```

**Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Then add `scripts/sample_chapter.txt` on the home page and open Part 1.

**Optional settings** in `backend/.env`: `GEN_MODEL` (default `gemini-2.5-flash-lite`), `EMBED_MODEL`
(default `gemini-embedding-001`), `ALLOWED_ORIGINS`. If you get a "model not found" error, set `GEN_MODEL` to a
current model your key can use.

**Deploying:** host `frontend/dist` on any static host (set `VITE_API_URL` before building) and run the backend
with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. SQLite needs a persistent disk.
