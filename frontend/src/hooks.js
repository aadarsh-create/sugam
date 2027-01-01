import { useCallback, useEffect, useRef, useState } from "react";

export const TAGS = { en: "en-IN", hi: "hi-IN", te: "te-IN" };

/** Split text into paragraphs of sentences (handles the Hindi danda too). */
export const splitSentences = (text) =>
  text.split(/\n\s*\n/).map((p) => p.match(/[^.!?।]+[.!?।]*\s*/g) || [p]);

/** Read sentences aloud one by one with the browser's built-in voices. */
export function useSpeech(sentences, lang, rate) {
  const [active, setActive] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [hasVoice, setHasVoice] = useState(true);
  const run = useRef(0);
  const list = useRef(sentences);
  list.current = sentences;

  useEffect(() => {
    if (!("speechSynthesis" in window)) { setHasVoice(false); return; }
    const check = () => {
      const voices = speechSynthesis.getVoices();
      setHasVoice(voices.length === 0 || voices.some((v) => v.lang.toLowerCase().startsWith(lang)));
    };
    check();
    speechSynthesis.addEventListener("voiceschanged", check);
    return () => speechSynthesis.removeEventListener("voiceschanged", check);
  }, [lang]);

  const stop = useCallback(() => {
    run.current++;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setPlaying(false);
    setActive(-1);
  }, []);

  const play = useCallback((from = 0) => {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const id = ++run.current;
    setPlaying(true);
    const speak = (i) => {
      if (id !== run.current) return;
      if (i >= list.current.length) { setPlaying(false); setActive(-1); return; }
      const u = new SpeechSynthesisUtterance(list.current[i]);
      u.lang = TAGS[lang];
      u.rate = rate;
      const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(lang));
      if (v) u.voice = v;
      u.onend = () => speak(i + 1);
      u.onerror = () => { if (id === run.current) { setPlaying(false); setActive(-1); } };
      setActive(i);
      speechSynthesis.speak(u);
    };
    speak(from);
  }, [lang, rate]);

  useEffect(() => stop, [stop]);
  return { active, playing, hasVoice, play, stop };
}

/** Speech-to-text for the question box (Chrome and Edge). */
export function useVoiceInput(lang, onText) {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [on, setOn] = useState(false);
  const ref = useRef(null);
  const toggle = () => {
    if (on) { ref.current?.stop(); return; }
    const r = new SR();
    r.lang = TAGS[lang];
    r.interimResults = false;
    r.onresult = (e) => onText(e.results[0][0].transcript);
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    ref.current = r;
    r.start();
    setOn(true);
  };
  return { supported: !!SR, on, toggle };
}
