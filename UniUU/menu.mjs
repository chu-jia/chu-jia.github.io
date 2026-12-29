// The logo menu: language, contact, help, rating. Opens when you hover the logo or press the small arrow.
import { h } from './fx.mjs';
import { L, lang, exact, LANGS } from './i18n.mjs';

// en / de / zh switch, used in the menu and on the landing page (short labels there)
export const langSeg = (onLang, short) => h('div.seg' + (short ? '.short' : ''), { role: 'group', 'aria-label': 'Language' }, LANGS.map(([k, name, code]) => h('button', { type: 'button', lang: code, 'aria-label': name, 'aria-pressed': String(lang === k), onclick: () => { if (lang !== k) onLang(k); } }, short ? (k === 'zh' ? name[0] : k.toUpperCase()) : name)));

export const CONTACT = 'chu.jia66@gmail.com'; // change the contact address here only

// place: the row at the top, a link to the start page or back to the courses
// member: only people who entered the site can rate. onLang: redraws the page after a language change
export function logoMenu({ logo, member, place, demo, api, toast, onError, onLang }) {
  let timer = 0, loaded = false;
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast(L('Could not copy. Please write to {0}', CONTACT)); } };

  const langs = langSeg(onLang);

  const box = h('textarea', { rows: 3, maxLength: 1500, placeholder: 'What went wrong, or what is unclear?', 'aria-label': 'Your question' });
  const letter = () => `${box.value.trim()}\n\n---\nUniUU ${location.hash || '#start'}`;
  const filled = e => { if (box.value.trim()) return true; e.preventDefault(); box.focus(); toast('Write your question first.'); return false; };
  const mail = h('a.btn.solid', { href: `mailto:${CONTACT}`, onclick: e => { if (!filled(e)) return; mail.href = `mailto:${CONTACT}?subject=${encodeURIComponent('UniUU help')}&body=${encodeURIComponent(letter())}`; toast('Press send in your email app. If it did not open, press Copy and send it yourself.'); } }, 'Send by email');

  const score = h('p.soft', { role: 'status' }), stars = h('div.stars', { role: 'group', 'aria-label': 'Rate UniUU' }, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', 'aria-label': L('{0} {0|star|stars}', n), onclick: async () => { try { show(await api('rate.set', { stars: n })); toast('Thanks for rating.'); } catch (e) { onError(e); } } }, '★')));
  const show = r => { stars.childNodes.forEach((b, i) => { b.classList.toggle('on', i < r.mine); b.setAttribute('aria-pressed', String(i + 1 === r.mine)); }); score.textContent = demo ? exact(r.mine ? 'In the preview, your rating stays in this browser.' : 'Tap a star to rate') : r.count ? L('{0} stars on average, {1} {1|rating|ratings}', r.average, r.count) : exact('No ratings yet. Be the first'); };

  const panel = h('div.menu', { hidden: true, id: 'logomenu' },
    place ? h('a.place', { href: place[0] }, place[1]) : null,
    h('section', {}, h('h3', {}, 'Language'), langs),
    h('section', {}, h('h3', {}, 'Contact'), h('div.row', {}, h('a', { href: `mailto:${CONTACT}` }, CONTACT), h('button.quiet', { type: 'button', onclick: () => copy(CONTACT, 'Email address copied.') }, 'Copy'))),
    h('section', {}, h('h3', {}, 'Help'), box, h('div.row', {}, mail, h('button.quiet', { type: 'button', onclick: e => { if (filled(e)) copy(`${CONTACT}\n\n${letter()}`, 'Question and address copied.'); } }, 'Copy'))),
    h('section', {}, h('h3', {}, 'Rate us'), member ? [stars, score] : h('p.soft', {}, 'You can rate after you enter UniUU.')));
  const arrow = h('button.more', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'logomenu', 'aria-label': 'Language, contact, help and rating', onclick: () => open(panel.hidden) });
  const root = h('div.logo-menu', {}, logo, arrow, panel);

  function open(on) {
    clearTimeout(timer); if (panel.hidden === !on) return;
    panel.hidden = !on; arrow.setAttribute('aria-expanded', String(on));
    if (on) document.addEventListener('pointerdown', outside); else document.removeEventListener('pointerdown', outside);
    if (on && member && !loaded) { loaded = true; api('rate.get').then(show).catch(e => { loaded = false; onError(e); }); }
  }
  const outside = e => { if (!root.isConnected || !root.contains(e.target)) open(false); };
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => open(true), 90); } });
  // Stay open while someone is writing, even if the mouse leaves
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => { if (document.activeElement !== box && !box.value.trim()) open(false); }, 320); } });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); arrow.focus(); } });
  return root;
}
