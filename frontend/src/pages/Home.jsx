import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";

const FORMS = [["original", "Original"], ["short", "Short chunks"], ["plain", "Plain words"], ["listen", "Listen"], ["te", "తెలుగు"]];
const TILES = [
  ["mint", "Reshape", "Short, calm, plain text that keeps every fact."],
  ["sun", "Listen", "Read aloud, with each sentence lit as it is spoken."],
  ["lilac", "Ask", "Answers only from your chapter, with the source shown."],
  ["coral", "Check", "Quick questions, and a new explanation when you're stuck."],
];

function Shifter() {
  const [f, setF] = useState("original");
  const body = {
    original: <p className="dense">Photosynthesis converts light energy into chemical energy stored in glucose, which plants then use to fuel growth and repair.</p>,
    short: <><p>Plants catch sunlight.</p><p>They turn it into sugar.</p><p>The sugar feeds growth.</p></>,
    plain: <p>Plants use sunlight to make their own food. The food is a sugar, and it helps the plant grow and heal.</p>,
    listen: (
      <>
        <div className="wave" aria-hidden="true">{Array.from({ length: 16 }, (_, k) => <i key={k} style={{ animationDelay: `${(k * 0.13) % 0.9}s` }} />)}</div>
        <p className="spoken"><span>Plants catch sunlight.</span> <span>They turn it into sugar.</span> <span>The sugar feeds growth.</span></p>
      </>
    ),
    te: <p lang="te">మొక్కలు సూర్యరశ్మిని గ్రహిస్తాయి. అవి దానిని చక్కెరగా మారుస్తాయి. ఆ చక్కెర వాటి ఎదుగుదలకు శక్తినిస్తుంది.</p>,
  }[f];
  return (
    <div className="shifter">
      <div className="tabs" role="tablist" aria-label="Show this sentence as">
        {FORMS.map(([k, n]) => <button key={k} role="tab" aria-selected={f === k} onClick={() => setF(k)}>{n}</button>)}
      </div>
      <div className="stage" key={f} role="tabpanel" aria-live="polite">{body}</div>
      <p className="note">Same facts, different shape. Try each one.</p>
    </div>
  );
}

export default function Home() {
  const nav = useNavigate();
  const [list, setList] = useState(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = () => api.chapters().then(setList).catch((e) => { setList([]); setErr(e.message); });
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    if (!files.length && text.trim().split(/\s+/).length < 30) { setErr("Choose a file, or paste at least a few paragraphs."); return; }
    const form = new FormData();
    form.append("title", title); form.append("text", text);
    files.forEach((f) => form.append("files", f));
    setBusy(true);
    try { nav(`/chapter/${(await api.upload(form)).id}/read`); }
    catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  async function remove(c) {
    if (!window.confirm(`Remove "${c.title}"?`)) return;
    await api.remove(c.id).catch((e) => setErr(e.message));
    load();
  }

  return (
    <>
      <section className="band">
        <div className="sun" aria-hidden="true" />
        <div className="band-in">
          <div>
            <h1>One chapter, shaped for how you learn</h1>
            <p className="lead">Add a chapter. Sugam rewrites it to suit you, reads it aloud, answers from the page, and checks you understood, in English, हिन्दी or తెలుగు.</p>
            <button className="btn sunny" onClick={() => document.getElementById("add")?.scrollIntoView({ behavior: "smooth" })}>Add a chapter</button>
          </div>
          <Shifter />
        </div>
      </section>

      <div className="page">
        <div className="tiles">
          {TILES.map(([c, h, p]) => <div key={h} className={`tile ${c}`}><h3>{h}</h3><p>{p}</p></div>)}
        </div>

        <section className="grid2">
          <form className="card lilac" id="add" onSubmit={submit}>
            <h2>Add a chapter</h2>
            <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chapter 4: Photosynthesis" /></label>
            <label>Upload files or photos of pages<input type="file" multiple accept=".txt,.md,.pdf,.jpg,.jpeg,.png,.webp,image/*" onChange={(e) => setFiles([...files, ...e.target.files])} /></label>
            <label>Or take a photo of a page<input type="file" accept="image/*" capture="environment" onChange={(e) => setFiles([...files, ...e.target.files])} /></label>
            {files.length > 0 && <p className="msg">{files.length} ready: {files.map((f) => f.name).join(", ")} <button type="button" className="btn" onClick={() => setFiles([])}>Clear</button></p>}
            <label>Or paste the text<textarea rows="6" value={text} onChange={(e) => setText(e.target.value)} disabled={files.length > 0} /></label>
            {err && <p className="msg bad" role="alert">{err}</p>}
            <button className="btn primary" disabled={busy}>{busy ? "Preparing your chapter" : "Add chapter"}</button>
          </form>

          <div>
            <h2>Your chapters</h2>
            {list === null && <p className="muted">Loading</p>}
            {list?.length === 0 && <p className="muted">No chapters yet. Add one to begin.</p>}
            <ul className="list">
              {list?.map((c) => (
                <li key={c.id}>
                  <div><strong>{c.title}</strong><span className="muted" style={{ marginLeft: 0 }}>{c.parts} parts</span></div>
                  <div className="actions">
                    <Link className="btn primary" to={`/chapter/${c.id}/read`}>Open</Link>
                    <button className="btn" onClick={() => remove(c)} aria-label={`Remove ${c.title}`}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
