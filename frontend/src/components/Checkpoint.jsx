import { useState } from "react";
import { ANGLES, ANGLE_NAME, ranked, record } from "../insights.js";


export default function Checkpoint({ questions, fetchAngle }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [tries, setTries] = useState(0);
  const [alt, setAlt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const q = questions[qi];

  if (!q) return null;
  const right = picked === q.answer;

  async function pick(n) {
    if (picked !== null) return;
    setPicked(n);
    if (last) { record(last, n === q.answer); setLast(null); }
    if (n === q.answer) { setAlt(null); return; }
    const angle = ranked()[tries % ANGLES.length];
    setBusy(true);
    try {
      const r = await fetchAngle(angle);
      setAlt({ angle, text: r.text });
      setLast(angle);
      setTries((t) => t + 1);
    } catch {
      setAlt({ angle: "", text: q.hint || "Have another look at this part, then try again." });
    } finally {
      setBusy(false);
    }
  }

  const retry = () => setPicked(null);
  const next = () => { setQi((x) => x + 1); setPicked(null); setAlt(null); };

  return (
    <section className="check" aria-labelledby="chk">
      <h2 id="chk">Quick check {questions.length > 1 && `(${qi + 1} of ${questions.length})`}</h2>
      <p className="q">{q.q}</p>
      <div className="opts">
        {q.options.map((o, n) => (
          <button
            key={n}
            className={"opt" + (picked === n ? (right ? " good" : " off") : "")}
            aria-pressed={picked === n}
            onClick={() => pick(n)}
            disabled={picked !== null && picked !== n}
          ><span className="ltr" aria-hidden="true">{"ABCD"[n]}</span>{o}</button>
        ))}
      </div>

      <div aria-live="polite">
        {right && <p className="msg ok">Yes, that's it.</p>}
        {picked !== null && !right && (
          <div className="again">
            <p className="msg">Not quite, and that's fine. Here it is {alt?.angle ? ANGLE_NAME[alt.angle] : "again"}.</p>
            {busy ? <div className="skel" aria-label="Preparing another explanation" /> : alt && <p className="reading">{alt.text}</p>}
          </div>
        )}
      </div>

      {picked !== null && !right && !busy && <button className="btn primary" onClick={retry}>Try the question again</button>}
      {right && qi + 1 < questions.length && <button className="btn primary" onClick={next}>Next question</button>}
    </section>
  );
}
