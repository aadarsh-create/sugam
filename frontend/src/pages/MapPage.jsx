import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { usePrefs } from "../prefs.jsx";

export default function MapPage() {
  const { id } = useParams();
  const { prefs } = usePrefs();
  const [data, setData] = useState(null);
  const [svg, setSvg] = useState("");
  const [err, setErr] = useState("");
  const seq = useRef(0);

  useEffect(() => {
    let live = true;
    setData(null); setErr("");
    api.map(id, prefs.lang).then((d) => live && setData(d)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [id, prefs.lang]);

  useEffect(() => {
    if (!data) return;
    let live = true;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        const css = getComputedStyle(document.documentElement);
        const v = (n) => css.getPropertyValue(n).trim();
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "loose",
          theme: "base",
          themeVariables: {
            primaryColor: v("--card"), primaryTextColor: v("--ink"), primaryBorderColor: v("--brand"),
            lineColor: v("--brand"), fontFamily: v("--font-body"), fontSize: "16px",
          },
        });
        const out = await mermaid.render(`map-${++seq.current}`, data.mermaid);
        if (live) setSvg(out.svg);
      } catch {
        if (live) setSvg(""); // the text outline below still works
      }
    })();
    return () => { live = false; };
  }, [data, prefs.theme]);

  return (
    <section className="wide">
      <h1>Concept map</h1>
      <p className="lead">The main ideas and how they connect. Select an idea to jump to its part.</p>
      {err && <p className="msg bad" role="alert">{err}</p>}
      {!data && !err && <div className="skel tall" aria-label="Building the map" />}
      {svg && <div className="map" role="img" aria-label="Concept map of the chapter" dangerouslySetInnerHTML={{ __html: svg }} />}
      {data && (
        <>
          <h2>Text outline</h2>
          <ol className="outline">
            {data.nodes.map((n) => (
              <li key={n.id}><Link to={`/chapter/${id}/read?part=${n.chunk}`}>{n.label}</Link> <span className="muted">part {n.chunk + 1}</span></li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
