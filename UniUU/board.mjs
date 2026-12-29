// Handwriting: draw on slides, or on the notes board next to them. Works with a stylus, a finger or a mouse.
// Everything is kept on this device and, on the real site, also in the account.
import { h } from './fx.mjs';
import { pdfStore } from './files.mjs';

const COLORS = [['#24408e', 'Blue'], ['#d8326f', 'Red'], ['#12805c', 'Green'], ['#f2b200', 'Yellow']];
const SIZES = { pen: .0042, mark: .03 }; // line width as a share of the page width, so ink scales with the page
const hand = { tool: 'pen', color: COLORS[0][0], stylus: false }; // shared by the slide and the board
const cache = new Map();
let kept = false; // ask the browser once not to clear this data when space runs low

// Ink of one lesson: { slides: { page: strokes }, notes: { page: strokes }, text: { page: string }, tall: { page: number } }
// Pages changed on another device arrive when a lesson opens; pages changed here are sent shortly after writing.
let remote = null;
export const syncInk = api => { remote = api; };
const part = (d, key) => { const [k, n] = key.split(':'); return [d[k], n]; };
export async function openInk(id) {
  if (!cache.has(id)) { const d = await pdfStore.get('ink:' + id); cache.set(id, { slides: {}, notes: {}, text: {}, tall: {}, at: {}, ...d }); }
  const data = cache.get(id), due = new Set(); let timer = 0, later = 0;
  const keep = () => pdfStore.put('ink:' + id, structuredClone(data));
  const send = async () => { clearTimeout(later); later = 0; if (!remote || !due.size) return; const keys = [...due], pages = {}; due.clear(); for (const k of keys) { const [m, n] = part(data, k); pages[k] = [data.at[k], m[n]]; } try { await remote('ink.set', { lid: id, pages }); } catch (e) { keys.forEach(k => due.add(k)); console.warn('Notes are not synced yet', e); if (!e.code) later = setTimeout(send, 15000); } };
  if (remote) try { const far = await remote('ink.get', { lid: id }); let news = false; for (const [k, [at, v]] of Object.entries(far)) if (!(data.at[k] >= at)) { const [m, n] = part(data, k); m[n] = v; data.at[k] = at; news = true; } for (const k of Object.keys(data.at)) if (!(far[k]?.[0] >= data.at[k])) due.add(k); if (news) keep(); send(); } catch (e) { console.warn('Using the notes on this device', e); }
  const flush = () => { if (timer) { clearTimeout(timer); timer = 0; keep(); } send(); };
  return { data, flush, save(kind, n) { const k = `${kind}:${n}`; data.at[k] = Date.now(); due.add(k); if (!kept) { kept = true; navigator.storage?.persist?.().catch(() => {}); } clearTimeout(timer); timer = setTimeout(() => { timer = 0; keep(); }, 500); clearTimeout(later); later = setTimeout(send, 1800); } };
}
export const dropInk = id => { cache.delete(id); return pdfStore.del('ink:' + id); };
export const forgetInk = () => cache.clear();

// A stroke: { t: 'pen' | 'mark', c: colour, p: [x, y, pressure, ...] } with x and y as shares of the width
export function paint(ctx, s, w) {
  const p = s.p, n = p.length / 3, base = SIZES[s.t] * w; if (!n) return;
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = s.c; ctx.globalAlpha = s.t === 'mark' ? .34 : 1;
  const X = i => p[i * 3] * w, Y = i => p[i * 3 + 1] * w;
  if (n === 1) { ctx.beginPath(); ctx.arc(X(0), Y(0), base * .6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
  const mid = i => [(X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2];
  if (s.t === 'mark') { ctx.lineWidth = base; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(X(i), Y(i), ...mid(i)); ctx.lineTo(X(n - 1), Y(n - 1)); ctx.stroke(); } else {
    let from = [X(0), Y(0)];
    for (let i = 1; i < n; i++) { const to = i < n - 1 ? mid(i) : [X(i), Y(i)]; ctx.lineWidth = base * (.45 + p[i * 3 + 2] * 1.1); ctx.beginPath(); ctx.moveTo(...from); ctx.quadraticCurveTo(X(i), Y(i), ...to); ctx.stroke(); from = to; }
  }
  ctx.globalAlpha = 1;
}

// A transparent writing layer that covers its parent. list() returns the strokes, set(strokes) stores them
export function pad({ list, set, scroller }) {
  const done = h('canvas', { 'aria-hidden': 'true' }), live = h('canvas', { 'aria-hidden': 'true' }), el = h('div.pad', {}, done, live), past = [];
  let W = 1, now = null, raf = 0, before = null; const touches = new Map();
  const fit = () => { const b = el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!b.width) return; W = el.offsetWidth; for (const c of [done, live]) { c.width = Math.round(el.offsetWidth * d); c.height = Math.round(el.offsetHeight * d); c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); } draw(); };
  const wipe = c => { const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.restore(); return x; };
  const draw = () => { const x = wipe(done); for (const s of list()) paint(x, s, W); };
  const sketch = () => { raf = 0; const x = wipe(live); if (now) paint(x, now, W); };
  const at = e => { if (W !== el.offsetWidth) fit(); const b = el.getBoundingClientRect(), k = el.offsetWidth / b.width; return [(e.clientX - b.left) * k / W, (e.clientY - b.top) * k / W]; };
  const commit = next => { past.push(before || list()); if (past.length > 60) past.shift(); before = null; set(next); draw(); el.dispatchEvent(new Event('ink')); };
  let wiped = null; // last eraser position, so a fast sweep leaves no gaps
  const rub = e => { const [x1, y1] = at(e), [x0, y0] = wiped || [x1, y1], steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .01)); wiped = [x1, y1]; for (let i = 1; i <= steps; i++) rubAt(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); };
  const rubAt = (x, y) => { const r = .014, keep = list().filter(s => { const m = s.t === 'mark' ? r + SIZES.mark / 2 : r; for (let i = 0; i < s.p.length; i += 3) { const ax = s.p[i], ay = s.p[i + 1], bx = s.p[i + 3] ?? ax, by = s.p[i + 4] ?? ay, l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; if (Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y) < m) return false; } return true; }); if (keep.length !== list().length) { set(keep); draw(); } };
  const add = e => { const [x, y] = at(e), p = now.p, n = p.length; if (n && Math.hypot(x - p[n - 3], y - p[n - 2]) < .0012) return; const force = e.pointerType === 'pen' && e.pressure ? e.pressure : .5; p.push(+x.toFixed(4), +y.toFixed(4), +(n ? p[n - 1] * .6 + force * .4 : force).toFixed(2)); };
  const cancel = () => { now = null; if (before) { set(before); before = null; draw(); } sketch(); };

  el.addEventListener('pointerdown', e => {
    if (e.button > 0 && e.button !== 5) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    if (e.pointerType === 'pen') hand.stylus = true;
    // Once a stylus is used, fingers and palms only scroll. Without one, one finger draws and two scroll.
    if (e.pointerType === 'touch') { touches.set(e.pointerId, e.clientY); if (hand.stylus || touches.size > 1) { if (touches.size > 1) cancel(); return; } }
    const wipeOut = hand.tool === 'erase' || e.button === 5 || e.buttons & 32;
    before = list(); now = wipeOut ? null : { t: hand.tool, c: hand.color, p: [] }; el.dataset.act = wipeOut ? 'erase' : 'draw';
    wiped = null; if (wipeOut) rub(e); else { add(e); sketch(); }
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) { const dy = e.clientY - touches.get(e.pointerId); touches.set(e.pointerId, e.clientY); if (hand.stylus || touches.size > 1) { const s = scroller?.(); if (s && s.scrollHeight > s.clientHeight + 2) s.scrollTop -= dy / touches.size; else scrollBy(0, -dy / touches.size); return; } }
    if (!before) return; const all = e.getCoalescedEvents?.() || []; if (now) { for (const x of all.length ? all : [e]) add(x); raf ||= requestAnimationFrame(sketch); } else for (const x of all.length ? all : [e]) rub(x);
  });
  const up = e => { touches.delete(e.pointerId); if (!before) return; if (now) { const s = now; now = null; sketch(); commit([...list(), s]); } else if (list() !== before) commit(list()); else before = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (before) cancel(); });
  const size = new ResizeObserver(fit); size.observe(el);
  return Object.assign(el, { undo() { if (past.length) { set(past.pop()); draw(); el.dispatchEvent(new Event('ink')); } }, clear() { if (list().length) commit([]); }, get canUndo() { return past.length > 0; } });
}

const ICON = {
  pen: 'M4 20l1-5L16.5 3.5a2.1 2.1 0 013 0l1 1a2.1 2.1 0 010 3L9 19l-5 1zM14 6l4 4', mark: 'M9 14l-3 3v3h6l2-2M9 14l5 4L21 8l-5-4-7 10zM3 21h6', erase: 'M8 20h12M5 14l8-9a2 2 0 013 0l4 4a2 2 0 010 3l-7 8H9l-4-4a1.500 1.500 0 010-2zM9 9l7 7',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-4', clear: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICON[k]); s.append(p); return s; };

// The tools. target() returns the pad they act on
export function toolbar(target) {
  const tools = [['pen', 'Pen'], ['mark', 'Highlighter'], ['erase', 'Eraser']].map(([k, t]) => h('button.tool', { type: 'button', 'data-tool': k, 'aria-label': t, title: '', onclick: () => { hand.tool = k; sync(); } }, icon(k)));
  const inks = COLORS.map(([c, t]) => h('button.ink', { type: 'button', 'data-ink': c, 'aria-label': t, style: `--ink-color:${c}`, onclick: () => { hand.color = c; if (hand.tool === 'erase') hand.tool = 'pen'; sync(); } }));
  const undo = h('button.tool', { type: 'button', 'aria-label': 'Undo', onclick: () => target()?.undo() }, icon('undo')), clear = h('button.tool', { type: 'button', 'aria-label': 'Clear this page', onclick: () => target()?.clear() }, icon('clear'));
  const el = h('div.tools', { role: 'toolbar', 'aria-label': 'Writing tools' }, tools, h('i'), inks, h('i'), undo, clear);
  const sync = () => document.querySelectorAll('.tools').forEach(mark); const mark = x => { x.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === hand.tool))); x.querySelectorAll('[data-ink]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ink === hand.color && hand.tool !== 'erase'))); };
  mark(el); return el;
}
