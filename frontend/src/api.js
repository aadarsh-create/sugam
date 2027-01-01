const BASE = import.meta.env.VITE_API_URL || "";

let activeRequests = 0;
let backendReachable = null;
const statusListeners = new Set();

function getBackendStatus() {
  if (backendReachable === null) return "waking";
  if (activeRequests > 0) return "waiting";
  return backendReachable ? "online" : "offline";
}

function publishBackendStatus() {
  statusListeners.forEach((listener) => listener());
}

export function subscribeBackendStatus(listener) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function readBackendStatus() {
  return getBackendStatus();
}

async function req(path, opts) {
  activeRequests += 1;
  publishBackendStatus();
  let r;
  try {
    try {
      r = await fetch(`${BASE}/api${path}`, opts);
      backendReachable = true;
    } catch {
      backendReachable = false;
      throw new Error("Cannot reach the Sugam server. Check that the backend is running.");
    }
    if (!r.ok) {
      let msg = "Something went wrong. Try again.";
      try { msg = (await r.json()).detail || msg; } catch { /* keep default */ }
      throw new Error(msg);
    }
    return r.json();
  } finally {
    activeRequests -= 1;
    publishBackendStatus();
  }
}
const post = (p, body) =>
  req(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  chapters: () => req("/chapters"),
  chapter: (id) => req(`/chapters/${id}`),
  upload: (form) => req("/chapters", { method: "POST", body: form }),
  remove: (id) => req(`/chapters/${id}`, { method: "DELETE" }),
  part: (id, i, p) => req(`/chapters/${id}/chunks/${i}?style=${p.style.join(",")}&lang=${p.lang}`),
  reexplain: (id, i, body) => post(`/chapters/${id}/chunks/${i}/reexplain`, body),
  ask: (id, question, lang) => post(`/chapters/${id}/ask`, { question, lang }),
  map: (id, lang) => req(`/chapters/${id}/map?lang=${lang}`),
};
