// "My notes" of a course: every slide you wrote on, side by side with your notes, plus one PDF to keep.
import { h } from './fx.mjs';
import { L, exact } from './i18n.mjs';
import { openPdf, pdfStore } from './files.mjs';
import { demo } from './api.mjs';
import { openInk, paint } from './board.mjs';

const mm = (w, hh) => { const c = h('canvas'); c.width = Math.round(w); c.height = Math.round(hh); return [c, c.getContext('2d')]; };
const low = strokes => strokes.reduce((m, s) => { for (let i = 1; i < s.p.length; i += 3) if (s.p[i] > m) m = s.p[i]; return m; }, 0);

// Draws a text slide exactly where the browser lays it out, so the ink still fits
function textSlide(text, w, min) {
  const el = h('div.pre', {}, text), box = h('div.slide', { style: `position:fixed;left:-9999px;top:0;width:${w}px;height:auto;min-height:0;overflow:visible;border-radius:0`, 'aria-hidden': 'true' }, el); document.body.append(box);
  const o = box.getBoundingClientRect(), node = el.firstChild, font = getComputedStyle(el), first = getComputedStyle(el, '::first-line'), range = document.createRange(), rows = [];
  if (node) for (let i = 0; i < text.length; i++) { if (text[i] === '\n') continue; range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getClientRects()[0]; if (!r) continue; const last = rows.at(-1); if (last && Math.abs(last.mid - (r.top + r.bottom) / 2) < 4) last.s += text[i]; else rows.push({ s: text[i], x: r.left - o.left, mid: (r.top + r.bottom) / 2, y: (r.top + r.bottom) / 2 - o.top }); }
  const [c, x] = mm(w, Math.max(min, el.offsetHeight)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = font.color; x.textBaseline = 'middle';
  rows.forEach((r, i) => { const f = i ? font : first; x.font = `${f.fontWeight} ${f.fontSize} ${f.fontFamily}`; x.fillText(r.s, r.x, r.y); }); box.remove(); return c;
}
async function slideArt(l, doc, ink, n, w) {
  const strokes = ink.slides[n] || [], reach = (low(strokes) + .02) * w; let c;
  if (doc) { const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: w / v.width }); const [pic, x] = mm(vp.width, vp.height); await p.render({ canvasContext: x, viewport: vp }).promise; if (reach > pic.height) { const [big, y] = mm(w, reach); y.fillStyle = '#fff'; y.fillRect(0, 0, big.width, big.height); y.drawImage(pic, 0, 0); c = big; } else c = pic; } else c = textSlide(l.pages[n - 1].text || exact('No text on this page'), w, Math.max(w * .5, reach));
  const x = c.getContext('2d'); for (const s of strokes) paint(x, s, w); return c;
}
function noteArt(ink, n, w) {
  const strokes = ink.notes[n] || []; if (!strokes.length) return null; const [c, x] = mm(w, Math.max(.4, low(strokes) + .05) * w), g = w / 24;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(60,90,150,.28)'; for (let a = g / 2; a < w; a += g) for (let b = g / 2; b < c.height; b += g) x.fillRect(a, b, 1.6, 1.6);
  for (const s of strokes) paint(x, s, w); return c;
}
const wrote = (ink, n) => !!(ink.slides[n]?.length || ink.notes[n]?.length || ink.text[n]?.trim());

async function load(course, api) {
  return Promise.all(course.lessons.map(async b => { const l = await api('lesson.get', { id: b.id }), ink = (await openInk(b.id)).data; let doc; return { l, ink, doc: () => (doc ||= pdfStore.get(b.id).then(f => f && openPdf(f)).catch(() => null)) }; }));
}

export async function notesView({ course, api, open, busy, toast }) {
  const packs = await load(course, api), mine = p => p.l.pages.map((_, i) => i + 1).filter(n => wrote(p.ink, n)), total = packs.reduce((s, p) => s + mine(p).length, 0); let all = false; const gone = (await Promise.all(packs.map(async p => p.l.src === 'pdf' && !(await pdfStore.get(p.l.id))))).some(Boolean);
  const list = h('div.shelf'), eye = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { eye.unobserve(e.target); e.target.fill(); } }), { rootMargin: '500px' });
  const card = (p, n) => {
    const art = h('div.art'), el = h('button.leafcard', { type: 'button', 'aria-label': L('Open slide {0}', n), onclick: () => open(p.l.id, n) }, h('span.soft', {}, L('Page {0}', n)), art, p.ink.text[n]?.trim() ? h('p.pre', {}, p.ink.text[n].trim()) : null);
    el.fill = async () => { const s = await slideArt(p.l, await p.doc(), p.ink, n, 640), q = noteArt(p.ink, n, 640); art.replaceChildren(...[s, q].filter(Boolean)); }; eye.observe(el); return el;
  };
  const draw = () => { eye.disconnect(); list.replaceChildren(...packs.map(p => { const ns = all ? p.l.pages.map((_, i) => i + 1) : mine(p); return ns.length ? h('section', {}, h('h3', {}, L('Lesson {0}: {1}', p.l.no, p.l.title)), h('div.leaves', {}, ns.map(n => card(p, n)))) : null; }).filter(Boolean)); if (!list.childNodes.length) list.append(h('p', {}, 'Nothing here yet. Open a lesson, write on a slide or on the notes board, and it shows up here.')); };
  const pick = h('div.seg.two-way', { role: 'group', 'aria-label': 'Which pages' }, [['Pages I wrote on', false], ['All slides', true]].map(([t, v]) => h('button', { type: 'button', 'aria-pressed': String(all === v), onclick: e => { all = v; pick.childNodes.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, t)));
  const save = h('button.main', { type: 'button', onclick: busy(null, async e => { const b = save, old = b.textContent; try { const n = await savePdf(course, packs, all ? null : wrote, (i, m) => { b.textContent = L('Page {0} of {1}', i, m); }); toast(n ? 'Your PDF is downloading.' : 'There are no pages to save yet.'); } finally { b.textContent = old; } }) }, 'Download as PDF');
  draw();
  return [h('p', {}, L('{0} {0|page|pages} with your writing, from {1} {1|lesson|lessons}.', total, course.lessons.length)), gone ? h('p.soft', {}, 'Some PDFs are not on this device. Open those lessons and choose the file once to see the original slides here.') : null, h('div.row', {}, pick, save), list, h('p.soft', {}, demo ? 'Slides, writing and notes are saved on this device automatically. Download the PDF at the end of term to keep a copy anywhere.' : 'Your writing and notes are saved in your account, the PDF files on this device. Download the PDF at the end of term to keep a copy anywhere.')];
}

// ---------- PDF: each page is drawn on a canvas and stored as a picture ----------
const W = 1684, H = 1190, M = 70, COL = 740; // A4 landscape at 144 dpi
async function savePdf(course, packs, keep, tick) {
  const jobs = packs.flatMap(p => p.l.pages.map((_, i) => [p, i + 1])).filter(([p, n]) => !keep || keep(p.ink, n)); if (!jobs.length) return 0; const shots = [];
  await document.fonts.ready;
  for (let i = 0; i < jobs.length; i++) { tick(i + 1, jobs.length); const [p, n] = jobs[i]; for (const c of await sheets(course, p, n)) shots.push(new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer())); await new Promise(r => setTimeout(r)); }
  const url = URL.createObjectURL(new Blob([pdf(shots)], { type: 'application/pdf' })), a = h('a', { href: url, download: `${exact(course.name).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'UniUU'} notes.pdf` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return shots.length;
}
async function sheets(course, p, n) {
  const css = getComputedStyle(document.documentElement), show = css.getPropertyValue('--show'), body = css.getPropertyValue('--cn'), out = [];
  const blank = () => { const [c, x] = mm(W, H); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'top'; x.fillStyle = '#0f2f33'; x.font = `500 30px ${show}`; x.fillText(L('Lesson {0}: {1}', p.l.no, exact(p.l.title)).slice(0, 80), M, 44); x.fillStyle = '#4a666a'; x.font = `500 22px ${body}`; x.textAlign = 'right'; x.fillText(`${exact(course.name).slice(0, 40)}, ${L('Page {0}', n)}`, W - M, 50); x.textAlign = 'left'; out.push(c); return x; };
  const top = 110, room = H - top - 60, note = noteArt(p.ink, n, COL), typed = p.ink.text[n]?.trim(), side = note || typed, art = await slideArt(p.l, await p.doc(), p.ink, n, side ? COL * 1.5 : 1500);
  let x = blank(); const k = Math.min((side ? COL : W - 2 * M) / art.width, (side ? room * (typed ? .7 : 1) : room) / art.height), aw = art.width * k, ah = art.height * k, ax = side ? M : (W - aw) / 2; x.drawImage(art, ax, top, aw, ah); x.strokeStyle = '#cfdde0'; x.lineWidth = 2; x.strokeRect(ax, top, aw, ah);
  if (typed) { // typed notes below the slide, continued on new pages if needed
    let y = top + ah + 24; x.fillStyle = '#0f2f33'; x.font = `500 24px ${body}`; const put = s => { if (y > H - 80) { x = blank(); x.fillStyle = '#0f2f33'; x.font = `500 24px ${body}`; y = top; } x.fillText(s, M, y); y += 36; };
    for (const para of typed.split('\n')) { let row = ''; for (const word of para.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) || ['']) { if (row && x.measureText(row + word).width > COL) { put(row); row = ''; } row += word; } put(row); }
  }
  if (note) { let from = 0, first = true, col = 1; let y = out[0].getContext('2d'); while (from < note.height) { const part = Math.min(room, note.height - from); if (!first && col > 1) { y = blank(); col = 0; } y.drawImage(note, 0, from, COL, part, M + col * (COL + 64), top, COL, part); y.strokeStyle = '#cfdde0'; y.lineWidth = 2; y.strokeRect(M + col * (COL + 64), top, COL, part); from += part; col++; first = false; } }
  return out;
}
export function pdf(shots) {
  const enc = new TextEncoder(), parts = [], at = []; let len = 0; const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); len += b.length; }, obj = (i, ...b) => { at[i] = len; put(`${i} 0 obj\n`); b.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${shots.length}/Kids[${shots.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  shots.forEach((s, i) => { const n = 3 + i * 3, draw = 'q 842 0 0 595 0 0 cm /I Do Q'; obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`); obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${s.length}>>stream\n`, s, '\nendstream'); obj(n + 2, `<</Length ${draw.length}>>stream\n${draw}\nendstream`); });
  const x = len; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts);
}
