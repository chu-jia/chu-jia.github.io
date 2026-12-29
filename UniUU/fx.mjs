// Small animations and a helper for building the page
import { exact } from './i18n.mjs';
const WORDS = new Set(['aria-label', 'placeholder', 'alt', 'label']);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (let [k, v] of Object.entries(props || {})) {
    if (WORDS.has(k)) v = exact(v);
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.startsWith('aria') && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false).map(exact));
  return el;
}

// Cards tilt with the mouse; buttons fill with colour from where the mouse enters
let tilted = null;
const level = () => { if (tilted) { tilted.style.setProperty('--rx', '0deg'); tilted.style.setProperty('--ry', '0deg'); tilted = null; } };
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || calm.matches) return;
  const t = e.target.closest?.('[data-tilt]');
  if (t !== tilted) level();
  if (t) { tilted = t; const b = t.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; t.style.setProperty('--ry', `${(x - .5) * 13}deg`); t.style.setProperty('--rx', `${(.5 - y) * 11}deg`); t.style.setProperty('--gx', `${x * 100}%`); t.style.setProperty('--gy', `${y * 100}%`); }
}, { passive: true });
document.addEventListener('pointerleave', level);
document.addEventListener('pointerover', e => { const b = e.target.closest?.('button, .btn'); if (!b || b.contains(e.relatedTarget)) return; const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`); });

// The highlight slides to the item under the mouse and back again afterwards
export function glide(box, item, isOn) {
  const blob = h('span.blob', { 'aria-hidden': 'true' }); box.prepend(blob);
  const to = el => { if (!el) { blob.style.opacity = 0; return; } blob.style.opacity = 1; blob.style.width = `${el.offsetWidth}px`; blob.style.height = `${el.offsetHeight}px`; blob.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`; };
  const home = () => to([...box.querySelectorAll(item)].find(isOn));
  box.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const el = e.target.closest(item); if (el) to(el); } });
  box.addEventListener('pointerleave', home); box.addEventListener('focusin', e => to(e.target.closest(item))); box.addEventListener('focusout', home);
  return home;
}

// Scatter petals
export function burst(x, y, n = 26) {
  if (calm.matches) return;
  const cols = ['#ff7faa', '#ffd04f', '#ffffff', '#9b86ff', '#ff6b5e', '#7be0b4'];
  for (let i = 0; i < n; i++) {
    const p = h('i.petal', { 'aria-hidden': 'true' }); p.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % 6]}`;
    (document.querySelector('dialog[open]') || document.body).append(p);
    const a = Math.random() * 6.28, d = 60 + Math.random() * 150, s = Math.random() * 700 - 350;
    p.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - 60}px) rotate(${s * .6}deg) scale(1.1)`, offset: .35, easing: 'cubic-bezier(.3,0,.7,1)' }, { transform: `translate(${Math.cos(a) * d * 1.3 + 30}px, ${Math.sin(a) * d + 210}px) rotate(${s}deg) scale(.7)`, opacity: 0 }], { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => p.remove();
  }
}
export const shake = el => { if (!calm.matches) el?.animate([0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 }); };
export const burstAt = el => { const b = el?.getBoundingClientRect(); if (b) burst(b.left + b.width / 2, b.top + b.height / 2); };
