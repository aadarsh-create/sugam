import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { splitSentences, useSpeech, useVoiceInput } from "../hooks.js";
import { usePrefs } from "../prefs.jsx";

const HOW = { keyword: "exact words", meaning: "meaning" };

function Answer({ a, id, lang, rate }) {
  const sentences = useMemo(() => splitSentences(a.answer).flat(), [a.answer]);
  const speech = useSpeech(sentences, lang, rate);
  return (
    <article className="card answer">
      <p className="q">{a.question}</p>
      <p className="reading" lang={lang}>
        {sentences.map((s, k) => <span key={k} className={"sent" + (speech.active === k ? " on" : "")}>{s}</span>)}
      </p>
      <div className="tools">
        {speech.playing
          ? <button className="btn ghost" onClick={speech.stop}>Stop</button>
          : <button className="btn ghost" onClick={() => speech.play(0)}>Listen to the answer</button>}
      </div>
      {a.found && a.sources.length > 0 && (
        <details open>
          <summary>Where this comes from</summary>
          {a.sources.map((s) => (
            <blockquote key={s.idx}>
              <p>{s.text}</p>
              <footer>
                <Link to={`/chapter/${id}/read?part=${s.idx}`}>Open part {s.idx + 1}</Link>
                {s.found_by.length > 0 && <span className="muted"> Found by {s.found_by.map((x) => HOW[x]).join(" and ")}</span>}
              </footer>
            </blockquote>
          ))}
        </details>
      )}
    </article>
  );
}

export default function Ask() {
  const { id } = useParams();
  const { prefs } = usePrefs();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [items, setItems] = useState([]);
  const voice = useVoiceInput(prefs.lang, (t) => setQ(t));

  async function submit(e) {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true); setErr("");
    try {
      const a = await api.ask(id, q, prefs.lang);
      setItems((x) => [{ ...a, question: q, key: Date.now() }, ...x]);
      setQ("");
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="narrow">
      <h1>Ask this chapter</h1>
      <p className="lead">Answers come only from your chapter. If it isn't there, Sugam says so.</p>
      <form onSubmit={submit} className="askbox">
        <label htmlFor="q">Your question</label>
        <textarea id="q" rows="3" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="tools">
          <button className="btn primary" disabled={busy || !q.trim()}>{busy ? "Looking through the chapter" : "Get answer"}</button>
          {voice.supported && (
            <button type="button" className="btn ghost" aria-pressed={voice.on} onClick={voice.toggle}>
              {voice.on ? "Listening. Tap to stop" : "Speak your question"}
            </button>
          )}
        </div>
      </form>
      {err && <p className="msg bad" role="alert">{err}</p>}
      <div aria-live="polite">
        {items.map((a) => <Answer key={a.key} a={a} id={id} lang={prefs.lang} rate={prefs.rate} />)}
      </div>
    </section>
  );
}
