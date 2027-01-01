import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { splitSentences, useSpeech } from "../hooks.js";
import { usePrefs } from "../prefs.jsx";
import Checkpoint from "../components/Checkpoint.jsx";
import Proof from "../components/Proof.jsx";
import { insight } from "../insights.js";

export default function Reader() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { prefs } = usePrefs();
  const [chapter, setChapter] = useState(null);
  const [i, setI] = useState(Math.max(0, Number(sp.get("part")) || 0));
  const [part, setPart] = useState(null);
  const [err, setErr] = useState("");
  const [orig, setOrig] = useState(false);
  const [seen, setSeen] = useState(() => new Set());
  const key = `${prefs.style.join(",")}|${prefs.lang}`;

  useEffect(() => { api.chapter(id).then(setChapter).catch((e) => setErr(e.message)); }, [id]);

  useEffect(() => {
    if (!chapter) return;
    let live = true;
    setPart(null); setErr(""); setOrig(false);
    api.part(id, i, prefs).then((p) => live && setPart(p)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, i, key, id]);

  // warm the cache for the next part so it opens instantly
  useEffect(() => {
    if (!prefs.lowData && part && chapter && i + 1 < chapter.chunks.length) api.part(id, i + 1, prefs).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  const shown = orig ? chapter?.chunks[i]?.text ?? "" : part?.text ?? "";
  const paras = useMemo(() => splitSentences(shown), [shown]);
  const flat = useMemo(() => paras.flat(), [paras]);
  const speech = useSpeech(flat, orig ? "en" : prefs.lang, prefs.rate);

  if (err && !chapter) return <section className="narrow"><p className="msg bad" role="alert">{err}</p></section>;
  if (!chapter) return <section className="narrow"><div className="skel" /></section>;

  const total = chapter.chunks.length;
  const go = (n) => { speech.stop(); setSeen((x) => new Set(x).add(i)); setI(n); window.scrollTo({ top: 0 }); };
  let n = 0;

  return (
    <div className="layout">
      <aside className="rail" aria-label="Parts of this chapter">
        <p className="crumb">{chapter.title}</p>
        <ol className="steps">
          {chapter.chunks.map((_, k) => (
            <li key={k}>
              <button className={"step" + (k === i ? " now" : seen.has(k) ? " seen" : "")} aria-current={k === i ? "step" : undefined} aria-label={`Part ${k + 1}`} onClick={() => go(k)}>{k + 1}</button>
            </li>
          ))}
        </ol>
        <div className="tools col">
          {speech.playing
            ? <button className="btn primary" onClick={speech.stop}>Stop listening</button>
            : <button className="btn primary" onClick={() => speech.play(0)} disabled={!shown}>Listen to this part</button>}
          <button className="btn" aria-pressed={orig} onClick={() => { speech.stop(); setOrig((v) => !v); }}>
            {orig ? "Show reshaped text" : "Show the original"}
          </button>
        </div>
        {(() => { const s = insight(); return s && <p className="insight">Sugam is learning how you learn: {s.text} cleared up {s.worked} of {s.shown} mistakes.</p>; })()}
        {!speech.hasVoice && <p className="msg">No {prefs.lang === "te" ? "Telugu" : "Hindi"} voice on this device. Try Chrome on Android, or read along on screen.</p>}
      </aside>

      <article>
        <div className="sheet">
          <h1>Part {i + 1} <small>of {total}</small></h1>
          {part && !orig && <Proof orig={chapter.chunks[i].text} part={part} lang={prefs.lang} />}
          {err && <p className="msg bad" role="alert">{err}</p>}
          {!shown && !err && <div className="skel tall" aria-label="Preparing this part" />}
          <div className="reading" lang={orig ? "en" : prefs.lang}>
            {paras.map((ss, pi) => (
              <p key={pi}>
                {ss.map((s) => {
                  const k = n++;
                  return <span key={k} className={"sent" + (speech.active === k ? " on" : "")} onClick={() => speech.playing && speech.play(k)}>{s}</span>;
                })}
              </p>
            ))}
          </div>
        </div>

        {part && !orig && (
          <Checkpoint key={`${i}|${key}`} questions={part.questions} fetchAngle={(angle) => api.reexplain(id, i, { angle, style: prefs.style, lang: prefs.lang })} />
        )}

        <div className="pager">
          <button className="btn" onClick={() => go(i - 1)} disabled={i === 0}>Previous part</button>
          {i + 1 < total
            ? <button className="btn primary" onClick={() => go(i + 1)}>Next part</button>
            : <Link className="btn primary" to={`/chapter/${id}/ask`}>Finished. Ask a question</Link>}
        </div>
      </article>
    </div>
  );
}
