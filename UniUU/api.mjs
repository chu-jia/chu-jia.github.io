// Use the server when there is one. Without it (a static preview), the same rules run in the browser.
const mem = {};
export const store = {
  get(k) { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch { /* storage blocked: keep it in memory */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* same as above */ } },
};

export let demo = false;
let local = null;

// On GitHub Pages only the pages are hosted; accounts, notes and AI stay on the Render server.
// That server sleeps when nobody visits, so wake it in the background and let requests wait for it.
const away = location.hostname.endsWith('.github.io'), BASE = away ? 'https://uniuu.onrender.com/api' : 'api';
let waking = null, up = !away;
const wake = () => (waking ||= (async () => {
  for (const end = Date.now() + 100000; Date.now() < end; await new Promise(r => setTimeout(r, 2000)))
    try { const r = await fetch(BASE, { signal: AbortSignal.timeout(60000) }); if (r.ok && (await r.json()).uniuu) { up = true; return; } } catch { /* still asleep */ }
  waking = null; throw new Error('Cannot reach the server. Check your connection and try again.');
})());
async function ready() {
  if (up) return;
  const note = setTimeout(() => dispatchEvent(new Event('uniuu:waking')), 2500);
  try { await wake(); } finally { clearTimeout(note); }
}

export async function connect() {
  if (away) { wake().catch(() => {}); return; }
  try {
    const r = await fetch(BASE, { signal: AbortSignal.timeout(4000) });
    if (r.ok && (await r.json()).uniuu) return;
  } catch { /* no server */ }
  demo = true;
  const { createCore, emptyState } = await import('./core.mjs');
  let state;
  try { state = JSON.parse(store.get('uniuu.db2')) || emptyState(); } catch { state = emptyState(); }
  local = createCore({ state, save: () => store.set('uniuu.db2', JSON.stringify(state)) });
}

const tokenKey = () => (demo ? 'uniuu.token.demo2' : 'uniuu.token');
export const session = { get: () => store.get(tokenKey()), set: t => store.set(tokenKey(), t), clear: () => store.del(tokenKey()) };

export async function api(action, payload) {
  if (local) return local(session.get(), action, payload);
  await ready();
  let r;
  try {
    r = await fetch(BASE, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.get() || ''}` }, body: JSON.stringify({ action, payload }) });
  } catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error(j?.error?.message || 'The server had a problem. Please try again.'), { code: j?.error?.code });
  return j.data;
}
