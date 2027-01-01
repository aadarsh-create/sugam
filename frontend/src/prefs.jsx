import { createContext, useContext, useEffect, useState } from "react";

const DEFAULTS = { style: ["plain"], lang: "en", font: "atkinson", size: 1.1, theme: "chalk", rate: 1, lowData: false };
const Ctx = createContext(null);

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(() => {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("sugam-prefs")) }; }
    catch { return DEFAULTS; }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try { localStorage.setItem("sugam-prefs", JSON.stringify(prefs)); } catch { /* private mode */ }
    const d = document.documentElement;
    d.dataset.theme = prefs.theme;
    d.dataset.font = prefs.font;
    d.lang = prefs.lang;
    d.style.setProperty("--scale", prefs.size);
  }, [prefs]);

  const set = (patch) => setPrefs((p) => ({ ...p, ...patch }));
  return <Ctx.Provider value={{ prefs, set, open, setOpen }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
