// Landing page: scrolling down walks you through the valley
import { h, calm, glide, burst, burstAt } from './fx.mjs';
import { exact } from './i18n.mjs';
import { demo } from './api.mjs';
import { treeIcon } from './paint.mjs';
import { spirit, youyou } from './elf.mjs';
import { STAGES } from './core.mjs';

export function landing(app, scene, form, langBtn, menu, member) {
  const letters = [[0, 200], [213, 155], [381, 56], [450, 191], [655, 194]].map(([x, w], i) => h('span', { style: `--i:${i};--x:${x};--w:${w}` }, h('b')));
  const word = h('h1.word', { 'aria-label': 'UniUU' }, letters);
  letters.forEach(l => l.addEventListener('click', e => { burst(e.clientX, e.clientY, 18); l.animate([{ transform: 'none' }, { transform: 'translateY(-34%) rotate(-10deg)' }, { transform: 'translateY(4%) rotate(3deg)' }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }));

  // Drag to compare: the slide on the left, the explanation on the right
  const cmp = h('div.compare', { 'data-tilt': true }, h('span.eg', {}, 'Example'),
    h('div.side.raw', {}, h('p.tag', {}, 'Your lecturer’s slide 4'), h('h3', {}, 'Opportunity cost'), h('ul', {}, ['Value of the next-best alternative forgone', 'Arises from scarce time, money and resources', 'Not recorded as an accounting expense'].map(t => h('li', {}, t)))),
    h('div.side.told', {}, h('p.tag', {}, 'UniUU explains'), h('h3', {}, 'What did you give up for this?'), h('p', {}, 'A friend gives you a ticket for tonight’s concert, so you skip a shift that pays 100 francs. The ticket was free, but your evening cost 100 francs.'), h('p.key', {}, 'Watch out: count only the best thing you gave up, not everything.')),
    h('input', { type: 'range', min: 0, max: 100, value: 100, 'aria-label': 'Drag to compare slide and explanation', oninput: e => cmp.style.setProperty('--cut', `${e.target.value}%`) }), h('i.bar', { 'aria-hidden': 'true' }));

  // The first time it is seen, the explanation slides over by itself; after that you can drag
  const range = cmp.querySelector('input'); let touched = false; range.addEventListener('pointerdown', () => { touched = true; }); range.addEventListener('keydown', () => { touched = true; });
  const cut = v => { range.value = v; cmp.style.setProperty('--cut', `${v}%`); };
  const sweep = () => { if (calm.matches) return cut(4); const t0 = performance.now() + 1500; const go = t => { if (touched || !cmp.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 1700)); cut(100 - 96 * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };

  // Another way to tell it
  const says = { Dating: ['Two people ask you out for the same Saturday evening. Leo offers a fancy dinner, his treat. Mia, your crush all year, wants to watch the sunset by the lake. You think “free food!” and go with Leo.', 'Dinner was free. It still cost you the sunset with Mia.', 'Here: you chose the dinner and gave up the sunset. So the sunset is the opportunity cost of the dinner.'], Gaming: ['You beat the boss and get one key for two chests. Open one, and the other locks forever. On the left, a legendary sword. On the right, a baby dragon. You take the sword.', 'The key was free. The sword still cost you the dragon.', 'Here: you chose the sword and gave up the dragon. So the dragon is the opportunity cost of the sword.'], Sports: ['Cup final, 1–1, five minutes left, one substitution. A fresh defender would help you hold on for penalties. A striker might win it right now. You send on the striker.', 'The change was free. It still cost you the safer road to penalties.', 'Here: you chose the striker and gave up the defender. So the safer road to penalties is the opportunity cost of the striker.'] };
  const story = h('div.tale', { 'aria-live': 'polite' }), tell = k => story.replaceChildren(h('p', {}, says[k][0]), h('p.punch', {}, says[k][1]), h('div.key', {}, h('p', {}, h('b', {}, 'Opportunity cost is the best option you give up when you choose something else.')), h('p', {}, says[k][2]))), face = h('div.story', { 'data-tilt': true }, h('span.eg', {}, 'Example'), h('p.tag', {}, 'What is opportunity cost?'), story);
  const worlds = h('div.chips', {}, Object.keys(says).map((k, i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: e => { worlds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); const set = () => { tell(k); }; if (calm.matches) return set(); face.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(90deg)' }], { duration: 190, easing: 'ease-in' }).onfinish = () => { set(); face.animate([{ transform: 'perspective(900px) rotateY(-90deg)' }, { transform: 'perspective(900px) rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }; } }, k)));

  tell('Dating');

  // The four forms of a sprite
  const forms = STAGES.map((_, i) => spirit(i, 'hero')), stage = h('div.forms', {}, forms), about = h('p', { 'aria-live': 'polite' });
  const lines = ['You just added a course. It is still napping.', 'A little progress, and it grows ears and tiny wings.', 'Halfway through, it can fly.', 'Finish the course and it guards the valley.'];
  const steps = h('div.chips', {}, STAGES.map((n, i) => h('button', { type: 'button', onclick: e => { form4(i); if (e.isTrusted) burstAt(stage); } }, n.split(' · ')[1])));
  const form4 = i => { forms.forEach((f, k) => f.classList.toggle('on', k === i)); steps.childNodes.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); about.replaceChildren(h('b', {}, STAGES[i]), h('br'), exact(lines[i])); }; form4(0);

  const thanks = h('button', { type: 'button', onclick: e => { const b = e.currentTarget; b.textContent = exact('Sapling sent'); b.disabled = true; burstAt(b); scene?.bloom(innerWidth * .5, innerHeight * .8, 9); } }, 'Helpful! Send a sapling');

  // Hold to grow a tree
  const big = h('canvas', { 'aria-hidden': 'true' }); let grow = 0, held = false, prev = 0, seed = 1603;
  const holdText = h('span', {}, 'Hold to grow a tree');
  const step = t => { if (!big.isConnected) return; const dt = Math.min(50, t - prev); prev = t; const was = grow; grow = held ? Math.min(1, grow + dt / 2600) : Math.max(0, grow - dt / 900); if (Math.floor(was * 60) !== Math.floor(grow * 60) || (was && !grow)) treeIcon(big, seed, grow, true); hold.style.setProperty('--p', grow); if (grow >= 1) { held = false; burstAt(big); scene?.bloom(innerWidth * .32, innerHeight * .82, 12); holdText.textContent = exact('Grow another'); done = true; return; } if (held || grow > 0) requestAnimationFrame(step); };
  let done = false;
  const press = e => { if (e.type === 'keydown' && (e.repeat || ![' ', 'Enter'].includes(e.key))) return; e.preventDefault(); if (done) { done = false; grow = 0; seed = 1600 + (seed + 1) % 8; } if (calm.matches) { grow = 1; done = true; treeIcon(big, seed, 1); return; } if (held) return; held = true; prev = performance.now(); requestAnimationFrame(step); };
  const lift = () => { held = false; };
  const hold = h('button.hold', { type: 'button', onpointerdown: press, onpointerup: lift, onpointerleave: lift, onpointercancel: lift, onkeydown: press, onkeyup: lift, onblur: lift, oncontextmenu: e => e.preventDefault() }, holdText);

  const stop = (id, cls, ...kids) => h('section.stop' + cls, { id }, h('div.in', {}, kids));
  const say = (t, p) => h('div.say', {}, h('h2', {}, exact(t).split(/(?<=[\uff0c\uff1f])/).map(x => h('span.nb', {}, x))), h('p', {}, p));
  const enter = () => document.getElementById('begin').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  const stops = [
    h('section.stop.hero', { id: 'top' }, h('div.logo', {}, menu), langBtn, h('div.mid', {}, word, h('p.lead', {}, 'With you from the first lecture to the final exam.'), h('button.light', { type: 'button', onclick: enter }, 'Start walking'), h('p.hint', {}, 'Scroll down, or tap the grass'), h('div.float.mascot', {}, youyou()))),
    stop('explain', '', say('Slides that start making sense', 'Upload a PDF or PPTX. Every idea comes back in plain words, with the page it came from.'), cmp),
    stop('story', '.flip', say('Still lost? Hear it another way', 'Pick a world you know and the same idea becomes a story there, with a card of key points at the end.'), h('div', {}, face, worlds)),
    stop('grow', '', say('Every course raises a sprite', 'The more you learn, the bigger it grows. They play hide and seek in the grass and line up when you call.'), h('div.evo', {}, stage, h('div.glass', {}, about, steps))),
    stop('mates', '.flip', say('Too shy to ask? Stay anonymous', 'Everyone in your course shares one valley. Help someone and they send you a sapling.'), h('div.talk', {}, h('span.eg', {}, 'Example'), h('p.b1', {}, h('small', {}, 'Anonymous asker'), 'I skipped a work shift and a nap to study. Is my opportunity cost both of them?'), h('p.b2', {}, h('small', {}, 'Classmate'), 'Only the one you wanted more. You could not have worked and napped at the same time.'), thanks)),
    stop('forest', '', say('Your study time grows a forest', 'Every 25 minutes adds a tree that is yours alone. No two look the same, and classmates can visit.'), h('div.grow', {}, big, hold)),
    h('section.stop.gatein', { id: 'begin' }, h('div.sheet', {}, form)),
  ];
  const walk = h('main.walk', {}, stops);
  const names = [['explain', 'Explain'], ['story', 'Stories'], ['grow', 'Sprites'], ['mates', 'Classmates'], ['forest', 'Forest'], ['begin', 'Start']];
  const nav = h('nav.pill', { 'aria-label': 'Page sections' }, names.map(([id, t]) => h('a', { href: '#' + id, onclick: e => { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }, t)));
  // UU walks along: after the first screen it stands in the corner and says one line per stop
  const tips = { explain: 'I read the slides with you, page by page.', story: 'Tell me what you like, and I will explain it that way.', grow: 'I was tiny once too. Keep learning!', mates: 'Nobody will know it was you who asked.', forest: 'Twenty-five minutes. I will wait here.', begin: member ? 'Your sprites are waiting for you.' : 'Pick a nickname and we can start talking.' };
  const line = h('p.bubble', { role: 'status' }), buddy = h('div.helper-box.buddy' + (demo ? '.lifted' : ''), {}, line, h('button.helper', { type: 'button', 'aria-label': 'UU', onclick: e => { burstAt(e.currentTarget); if (here !== 'begin') enter(); else document.getElementById('nick')?.focus(); } }, youyou()));
  app.replaceChildren(walk, nav, buddy);
  const home = glide(nav, 'a', a => a.classList.contains('on'));

  // Scrolling moves the camera; the mouse nudges the letters
  let here = '', quiet = 0;
  const scrolls = () => { const max = document.documentElement.scrollHeight - innerHeight; scene?.walk(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0); const s = stops.findLast(x => x.getBoundingClientRect().top < innerHeight * .55); if (s && s.id !== here) { here = s.id; buddy.classList.toggle('on', !!tips[here]); line.textContent = exact(tips[here] || ''); line.classList.remove('hush'); clearTimeout(quiet); quiet = setTimeout(() => line.classList.add('hush'), 3600); nav.querySelectorAll('a').forEach((a, i) => a.classList.toggle('on', names[i][0] === here)); home(); } };
  const move = e => { if (e.pointerType === 'touch') return; letters.forEach(l => { const b = l.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2, k = Math.max(0, 1 - Math.hypot(dx, dy) / 300); l.firstChild.style.transform = k ? `translateY(${-k * 46}px) rotate(${dx * -.045 * k}deg) scale(${1 + k * .1})` : ''; }); };
  const tap = e => { if (!e.target.closest('button, a, input, select, .glass, .compare, .story, .talk, .sheet, .word span, .logo-menu')) scene?.bloom(e.clientX, e.clientY); };
  addEventListener('scroll', scrolls, { passive: true }); addEventListener('pointermove', move, { passive: true }); walk.addEventListener('click', tap);
  const seen = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting || x.target.classList.contains('seen')) return; x.target.classList.add('seen'); if (x.target.id === 'explain') sweep(); }), { threshold: .28 }); stops.forEach(s => seen.observe(s));
  const draw = () => { treeIcon(big, seed, grow, true); };
  draw(); scrollTo(0, 0); scrolls();
  return { draw, end() { removeEventListener('scroll', scrolls); removeEventListener('pointermove', move); clearTimeout(quiet); seen.disconnect(); } };
}
