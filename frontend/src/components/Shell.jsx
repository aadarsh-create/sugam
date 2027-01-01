import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, useMatch } from "react-router-dom";
import { usePrefs } from "../prefs.jsx";
import { readBackendStatus, subscribeBackendStatus } from "../api.js";

const STYLES = [
  ["short", "Short chunks", "Brief sentences, one idea at a time"],
  ["calm", "Calm tone", "Gentle wording, no idioms or hype"],
  ["plain", "Plain words", "Everyday words, hard terms explained"],
];
const LANGS = [["en", "English"], ["hi", "हिन्दी"], ["te", "తెలుగు"]];
const THEMES = [["chalk", "Chalk"], ["night", "Night"], ["contrast", "High contrast"]];

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Sugam home">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <path d="M3 25a14 14 0 0 1 28 0z" fill="var(--sun)" />
        <path d="M9 25a8 8 0 0 1 16 0" fill="none" stroke="var(--ink)" strokeWidth="2.5" />
      </svg>
      <span>sugam</span>
    </Link>
  );
}

function PrefsPanel() {
  const { prefs, set, setOpen } = usePrefs();
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const toggleStyle = (s) => {
    const has = prefs.style.includes(s);
    const next = has ? prefs.style.filter((x) => x !== s) : [...prefs.style, s];
    set({ style: next.length ? next : ["plain"] });
  };

  return (
    <div className="scrim" onClick={() => setOpen(false)}>
      <aside className="panel" role="dialog" aria-modal="true" aria-labelledby="prefs-title" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2 id="prefs-title">How I learn best</h2>
          <button ref={closeRef} className="btn ghost" onClick={() => setOpen(false)}>Done</button>
        </div>

        <fieldset>
          <legend>Make the text</legend>
          {STYLES.map(([k, name, hint]) => (
            <button key={k} data-k={k} className="choice" aria-pressed={prefs.style.includes(k)} onClick={() => toggleStyle(k)}>
              <strong>{name}</strong><span>{hint}</span>
            </button>
          ))}
        </fieldset>

        <fieldset>
          <legend>Language</legend>
          <div className="seg">
            {LANGS.map(([k, name]) => (
              <button key={k} aria-pressed={prefs.lang === k} onClick={() => set({ lang: k })}>{name}</button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Reading</legend>
          <label className="row">Text size
            <input type="range" min="0.9" max="1.7" step="0.1" value={prefs.size} onChange={(e) => set({ size: +e.target.value })} />
          </label>
          <label className="row">Reading speed
            <input type="range" min="0.6" max="1.4" step="0.1" value={prefs.rate} onChange={(e) => set({ rate: +e.target.value })} />
          </label>
          <div className="seg">
            <button aria-pressed={prefs.font === "atkinson"} onClick={() => set({ font: "atkinson" })}>Atkinson</button>
            <button aria-pressed={prefs.font === "lexend"} onClick={() => set({ font: "lexend" })}>Lexend</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Data</legend>
          <button className="choice" data-k="calm" aria-pressed={prefs.lowData} onClick={() => set({ lowData: !prefs.lowData })}>
            <strong>Low-data mode</strong><span>Opens one part at a time and skips pre-loading the next</span>
          </button>
        </fieldset>

        <fieldset>
          <legend>Colours</legend>
          <div className="seg">
            {THEMES.map(([k, name]) => (
              <button key={k} aria-pressed={prefs.theme === k} onClick={() => set({ theme: k })}>{name}</button>
            ))}
          </div>
        </fieldset>
      </aside>
    </div>
  );
}

export default function Shell({ children }) {
  const { open, setOpen } = usePrefs();
  const m = useMatch("/chapter/:id/*");
  const backendStatus = useSyncExternalStore(subscribeBackendStatus, readBackendStatus);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const on = () => setOffline(false), off = () => setOffline(true);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  const id = m?.params.id;
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="bar">
        <Logo />
        {id && (
          <nav aria-label="Chapter">
            <NavLink to={`/chapter/${id}/read`}>Read</NavLink>
            <NavLink to={`/chapter/${id}/ask`}>Ask</NavLink>
            <NavLink to={`/chapter/${id}/map`}>Map</NavLink>
          </nav>
        )}
        <button className="btn ghost" onClick={() => setOpen(true)} aria-haspopup="dialog">How I learn best</button>
        <span
          className={`backend-status ${backendStatus}`}
          role="status"
          aria-live="polite"
          tabIndex={0}
          title="The server can take 20-40 seconds to respond the first time because of free-tier cold starts."
          data-tooltip="The server can take 20-40 seconds to respond the first time because of free-tier cold starts."
        >
          <span className="backend-status-dot" aria-hidden="true" />
          Backend {backendStatus === "waking" ? "Waking server" : backendStatus}
        </span>
      </header>
      {offline && <p className="offline" role="status">You are offline. Parts you have already opened still work.</p>}
      <main id="main">{children}</main>
      {open && <PrefsPanel />}
    </>
  );
}
