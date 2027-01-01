// How Sugam learns how a learner learns (kept in this browser only) and the readability meter.
export const ANGLES = ["analogy", "example", "steps", "story"];
export const ANGLE_NAME = { analogy: "an everyday comparison", example: "a worked example", steps: "step by step", story: "a tiny story" };
const PLURAL = { analogy: "everyday comparisons", example: "worked examples", steps: "step-by-step walkthroughs", story: "short stories" };
const K = "sugam-learner";

const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };

/** Remember whether a re-explanation style fixed the learner's next answer. */
export function record(angle, worked) {
  const s = load();
  const a = s[angle] || { shown: 0, worked: 0 };
  a.shown++;
  if (worked) a.worked++;
  s[angle] = a;
  try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* private mode */ }
}

const score = (a, s) => { const x = s[a] || { shown: 0, worked: 0 }; return (x.worked + 1) / (x.shown + 2); };
/** Styles ordered best-first for this learner (smoothed, so new styles still get tried). */
export const ranked = () => { const s = load(); return [...ANGLES].sort((a, b) => score(b, s) - score(a, s)); };

export function insight() {
  const s = load();
  const n = Object.values(s).reduce((t, x) => t + x.shown, 0);
  const best = ranked()[0];
  const x = s[best];
  if (n < 3 || !x || !x.worked) return null;
  return { text: PLURAL[best], worked: x.worked, shown: x.shown };
}

// Flesch-Kincaid grade level (English only)
const syl = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length);
};
export function grade(text) {
  const words = text.match(/[A-Za-z']+/g) || [];
  if (words.length < 8) return null;
  const sents = (text.match(/[.!?]+(\s|$)/g) || []).length || 1;
  const syls = words.reduce((t, w) => t + syl(w), 0);
  return Math.max(1, Math.min(18, Math.round(0.39 * (words.length / sents) + 11.8 * (syls / words.length) - 15.59)));
}
