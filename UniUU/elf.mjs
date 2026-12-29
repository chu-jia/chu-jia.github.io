// The UU assistant in the bottom right corner, and the sprite images
import { h } from './fx.mjs';
import { tr } from './i18n.mjs';

export const spirit = (stage, pose = 'front', alt = '') => h('img.spirit', { src: `img/s${stage}-${pose}.webp`, alt, draggable: false });
export const youyou = () => h('img.spirit', { src: 'img/youyou.webp', alt: '', draggable: false });

export function createHelper({ api, where, onError, demo }) {
  const elf = youyou(), log = h('div.log', { role: 'log', 'aria-live': 'polite' }), box = h('input', { id: 'elfask', placeholder: 'Ask me anything', maxLength: 1000, autocomplete: 'off', 'aria-label': 'Ask UU' });
  const send = h('button.main', {}, 'Ask'), ideas = h('div.chips');
  const panel = h('section.helper-panel', { hidden: true, 'aria-label': 'UU assistant' },
    h('div.row.split', {}, h('h2', {}, 'UU'), h('div', {}, h('button.quiet', { type: 'button', onclick: async () => { try { await api('elf.clear'); paint([]); } catch (e) { onError(e); } } }, 'Clear'), h('button.quiet', { type: 'button', onclick: () => toggle(false) }, 'Hide'))),
    log, ideas, h('form', { onsubmit: e => { e.preventDefault(); ask(box.value); } }, box, send),
    h('p.soft', {}, demo ? 'AI is not connected in the preview, so UU only answers questions about this site and the sample course.' : 'UU uses AI and can be wrong. Check anything important against your slides.'));
  const face = h('button.helper', { type: 'button', 'aria-expanded': 'false', 'aria-label': 'UU assistant, ask any time', onclick: () => toggle(panel.hidden) }, elf);
  const root = h('div.helper-box' + (demo ? '.lifted' : ''), {}, panel, face);
  const bubble = m => [h('p.me.pre', {}, m.q), h('div.it', {}, h('p.pre', {}, tr(m.a)), m.go ? h('a.btn', { href: '#' + m.go.to, onclick: () => { if (innerWidth < 700) toggle(false); } }, m.go.label) : null)];
  const paint = list => { log.replaceChildren(...(list.length ? list.flatMap(bubble) : [h('div.it', {}, h('p', {}, 'Hi, I’m UU. Ask me about anything unclear in class, or what to study next.'))])); log.scrollTop = log.scrollHeight; };
  let loaded = false, working = false;
  async function toggle(show) {
    panel.hidden = !show; face.setAttribute('aria-expanded', String(show));
    if (!show) { face.focus({ preventScroll: true }); return; }
    if (!loaded) { try { const r = await api('elf.get'); loaded = true; paint(r.list); ideas.replaceChildren(...r.ideas.map(t => h('button', { type: 'button', onclick: () => ask(t) }, t))); } catch (e) { onError(e); } }
    if (matchMedia('(hover: hover)').matches) box.focus();
  }
  async function ask(q, extra = {}) {
    q = q.trim(); if (!q || working) return;
    working = true; send.disabled = true; box.value = ''; log.append(h('p.me.pre', {}, q), h('div.it.think', { 'aria-label': 'UU is thinking' }, h('i'), h('i'), h('i'))); log.scrollTop = log.scrollHeight; face.classList.add('thinking');
    try { paint((await api('elf.ask', { q, ...where(), ...extra })).list); } catch (e) { log.querySelector('.think')?.remove(); log.lastElementChild?.remove(); box.value = q; onError(e); } finally { working = false; send.disabled = false; face.classList.remove('thinking'); }
  }
  // Lets a page ask on the student's behalf, e.g. to explain the open slide
  root.ask = async (q, extra) => { if (panel.hidden) await toggle(true); return ask(q, extra); };
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  return root;
}
