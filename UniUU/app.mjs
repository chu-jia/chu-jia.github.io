import { api, connect, session, demo } from './api.mjs';
import { L, tr, exact, lang, locale, LANGS, setLang } from './i18n.mjs';
import { treeIcon, hash } from './paint.mjs';
import { h, calm, glide, burstAt, shake } from './fx.mjs';
import { createScene } from './scene.mjs';
import { landing } from './landing.mjs';
import { spirit, youyou, createHelper } from './elf.mjs';
import { logoMenu, langSeg } from './menu.mjs';
import { STAGES } from './core.mjs';
import { notesView } from './review.mjs';
import { SCHOOLS, terms, termOf, OTHER } from './lists.mjs';
import { readSlides, readPhoto, openPdf, pdfStore } from './files.mjs';
import { syncInk, openInk, dropInk, forgetInk, pad, toolbar } from './board.mjs';

// ---------- Small helpers ----------
const app = document.getElementById('app');
const scene = createScene(document.getElementById('valley'), { calm: calm.matches });
let toastTimer;
const toast = m => { const t = document.getElementById('toast'); t.textContent = tr(m); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.textContent = ''; }, 4200); };
// While a button works it shows a progress label; if it fails, the user is told why
const busy = (label, fn) => async e => {
  e.preventDefault?.();
  const b = e.submitter || e.currentTarget, old = [...b.childNodes];
  if (b.disabled) return;
  b.disabled = true; if (label) b.replaceChildren(exact(label));
  try { await fn(e); } catch (err) { onError(err); } finally { if (b.isConnected) { b.disabled = false; if (label) b.replaceChildren(...old); } }
};
const onError = err => { console.warn(err); if (err.code === 'AUTH') { session.clear(); me = null; route(); } else toast(err.message || 'Something went wrong. Please try again.'); };
const field = (label, props = {}, tag = 'input') => h('label', {}, label, h(tag, props));
const values = f => Object.fromEntries(new FormData(f));
const go = p => { if (location.hash === '#' + p) route(); else location.hash = p; };
const when = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? exact('just now') : m < 60 ? L('{0} min ago', m) : m < 1440 ? L('{0} h ago', Math.floor(m / 60)) : new Date(t).toLocaleDateString(locale); };

function modal(title, build) {
  const d = h('dialog', { onclose: () => d.remove() }), close = () => d.close();
  d.append(h('div', {}, h('div.row.split', {}, h('h2', {}, title), h('button.quiet', { type: 'button', onclick: close }, 'Close')), build(close)));
  document.body.append(d); d.showModal();
}
const confirmBox = (title, body, label, fn) => modal(title, close => h('div', {}, h('p', {}, body), h('p', {}, '\u00a0'), h('button.main', { onclick: busy('Working', async () => { await fn(); close(); }) }, label)));

// ---------- Timer ----------
let me = null, tick = null, clock = { base: 0, at: 0, running: false, need: 1 };
const elapsed = () => Math.min(clock.need, clock.base + (clock.running ? Date.now() - clock.at : 0));
function setClock(t) {
  clock = { base: t.ms, at: Date.now(), running: t.running, need: t.need };
  me.trees = t.trees;
  paintTimer();
  clearInterval(tick);
  if (t.running) tick = setInterval(() => { paintTimer(); if (elapsed() >= clock.need) { clearInterval(tick); api('timer.get').then(afterTimer).catch(onError); } }, 1000);
}
function afterTimer(t) { setClock(t); if (t.grew) grewBox(); }
function paintTimer() {
  const b = document.querySelector('.timer'); if (!b) return;
  const ms = elapsed(), left = Math.ceil((clock.need - ms) / 1000);
  b.classList.toggle('on', clock.running);
  b.querySelector('.num').textContent = clock.running || ms > 0 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : exact('Timer');
  b.setAttribute('aria-label', exact(clock.running ? 'Pause timer' : ms > 0 ? 'Resume timer' : 'Start timer. 25 minutes grows 1 tree'));
  const step = Math.floor(ms / clock.need * 60); if (b.dataset.step !== `${me.trees}/${step}`) { b.dataset.step = `${me.trees}/${step}`; treeIcon(b.querySelector('canvas'), hash(`${me.id}:t${me.trees}`), ms / clock.need, true); }
}
const toggleTimer = busy(null, async () => { const t = await api(clock.running ? 'timer.pause' : 'timer.start'); afterTimer(t); if (!t.grew) toast(t.running ? 'Timer started. 25 minutes grows 1 tree.' : 'Paused. Your progress is kept.'); });
function grewBox() {
  scene?.forest(me, me.trees - 1);
  modal('A tree has grown', close => {
    const c = h('canvas', { style: 'width:100%;height:300px', 'aria-hidden': 'true' }), seed = hash(`${me.id}:t${me.trees - 1}`), t0 = performance.now();
    const paint = t => { const k = calm.matches ? 1 : Math.min(1, (t - t0) / 1900); treeIcon(c, seed, k); if (k < 1 && c.isConnected) requestAnimationFrame(paint); else burstAt(c); };
    requestAnimationFrame(paint);
    return h('div', {}, c, h('p', {}, L('You studied for 25 minutes. The valley now holds {0} of your {0|tree|trees}. Keep going?', me.trees)), h('p', {}, '\u00a0'), h('div.row', {},
      h('button.main', { onclick: busy('Starting', async () => { afterTimer(await api('timer.start')); close(); }) }, 'Grow another'),
      h('button', { onclick: () => { close(); if (/^#?(home|forest)?$/.test(location.hash)) route(); } }, 'Take a break')));
  });
}

// ---------- Shell ----------
// kind: empty = a sheet, 'open' = floats on the valley, 'read' = the quiet study page
const useLang = l => { setLang(l); head = null; helper?.remove(); helper = null; route(); };
const menu = (logo, member, place) => logoMenu({ logo, member, place, demo, api, toast, onError, onLang: useLang });
const langBtn = () => langSeg(useLang, true);
let helper = null, head = null, slideNav = null, leaveLanding = null;
function shell(current, body, kind) {
  leaveLanding?.(); leaveLanding = null;
  if (!head) {
    const nav = h('nav.pill', { 'aria-label': 'Main navigation' }, [['home', 'Courses'], ['terms', 'Semesters'], ['forest', 'Forest'], ['me', 'Me']].map(([p, t]) => h('a', { href: '#' + p }, t)));
    const timer = h('button.timer', { onclick: toggleTimer }, h('canvas', { 'aria-hidden': 'true' }), h('span.num', {}, 'Timer'));
    head = [demo ? h('div.demo', {}, 'Preview: your data stays in this browser and AI is not connected. Try the sample course.') : '', h('header.top', {}, menu(h('a.brand', { href: '#home', 'aria-label': 'UniUU home' }, h('span.mark', {}, h('i'))), true, ['#welcome', 'Start page']), nav, h('div.side-tools', {}, timer))];
    slideNav = glide(nav, 'a', a => a.hasAttribute('aria-current')); head.nav = nav;
  }
  if (!helper) { helper = createHelper({ api, onError, demo, where: () => { const m = location.hash.match(/^#lesson-(.+)$/); return m ? { lid: m[1], page: view.page } : {}; } }); document.body.append(helper); }
  scene?.elves(null);
  head.nav.querySelectorAll('a').forEach(a => { if (a.hash === '#' + current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.body.classList.toggle('reading', kind === 'read'); scene?.show(kind !== 'read');
  const main = kind === 'read' ? h('main.wide', {}, body) : kind === 'open' ? h('main.open', {}, body) : h('main.page', {}, h('div.sheet', {}, body));
  if (head[1].isConnected) app.lastChild.replaceWith(main); else app.replaceChildren(...head, main);
  if (kind !== 'open' || current !== 'forest') { scene?.stay('home'); scene?.hover(null); document.querySelector('.tip')?.remove(); }
  slideNav(); paintTimer();
}

// The start page. Someone already signed in sees a way back instead of the sign-up form
function gate() {
  head = null; helper?.remove(); helper = null; scene?.elves(null); document.body.classList.remove('reading'); scene?.show(true); leaveLanding?.();
  const mark = h('span.mark', { role: 'img', 'aria-label': 'UniUU' }, h('i'));
  const open = (form, place) => { const l = landing(app, scene, form, langBtn(), menu(mark, !!me, place), !!me); leaveLanding = l.end; redraw = l.draw; };
  if (me) return open(h('div.again', {}, h('h2', { style: 'font-size:38px' }, 'Welcome back'), h('p', {}, me.nick), h('a.btn.main', { href: '#home' }, 'Go to my courses')), ['#home', 'My courses']);
  const f = h('form', { onsubmit: busy('Entering', async e => {
    const v = values(e.target);
    session.set((await api('signup', { nick: v.nick, publicForest: v.see === 'all' })).token);
    me = await api('me'); await api('course.sample'); setClock(me.timer); scene?.forest(me); history.replaceState(null, '', '#home'); scrollTo(0, 0); route();
  }) },
  h('h2', { style: 'font-size:38px' }, 'Step into your valley'),
  field('Nickname (classmates see it, so skip your real name)', { name: 'nick', id: 'nick', required: true, maxLength: 16, autocomplete: 'off', placeholder: 'e.g. Night Owl' }),
  field('Who can visit your forest', { name: 'see', id: 'see' }, 'select'),
  h('button.main', {}, 'Enter UniUU'), demo ? h('p.soft', {}, 'This is a preview. Your data stays in this browser.') : h('button.quiet', { type: 'button', onclick: () => swap(true) }, 'I already have an account'));
  const back = h('form', { hidden: true, onsubmit: busy('Entering', async e => { const v = values(e.target); session.set((await api('login', { name: v.name, password: v.password })).token); me = await api('me'); setClock(me.timer); scene?.forest(me); history.replaceState(null, '', '#home'); scrollTo(0, 0); route(); }) },
    h('h2', { style: 'font-size:38px' }, 'Welcome back'), field('Login name', { name: 'name', id: 'lname', required: true, maxLength: 30, autocomplete: 'username' }), field('Password', { name: 'password', id: 'lpass', type: 'password', required: true, autocomplete: 'current-password' }), h('button.main', {}, 'Log in'), h('button.quiet', { type: 'button', onclick: () => swap(false) }, 'I am new here'));
  const swap = on => { f.hidden = on; back.hidden = !on; (on ? back : f).querySelector('input').focus(); };
  f.elements.see.append(h('option', { value: 'all' }, 'Everyone: shows nickname and tree count only'), h('option', { value: 'me' }, 'Only me'));
  open(h('div', {}, f, back));
}

// ---------- Courses ----------
const summary = c => `${exact(STAGES[c.stage].split(' · ')[0])} ${Math.round(c.progress * 100)}%${c.wrong ? L(', {0} {0|mistake|mistakes}', c.wrong) : ''}${c.exam ? L(', {0}', daysTo(c.exam)) : ''}`;
let lined = false;
async function home() {
  const [cs, fresh] = await Promise.all([api('courses'), api('me')]);
  me = fresh; scene?.forest(me);
  const greet = h('div', {}, h('h1', {}, L('{0}, what shall we study today?', me.nick)), h('p.count', {}, me.trees + me.saplings ? h('a', { href: '#forest' }, L('You have {0} {0|tree|trees} and {1} {1|sapling|saplings} in the valley', me.trees, me.saplings)) : 'The valley is still empty. Press Timer at the top right and study for 25 minutes to grow your first tree.'));
  // Devices without 3D: the sprites stand on cards instead
  if (!scene) return shell('home', [greet, h('div.courses', {}, cs.map(c => h('a.course', { href: '#course-' + c.id, 'data-tilt': true }, spirit(c.stage), h('h2', {}, c.name), h('p.soft', {}, L('{0}, {1}', school(c.school), c.code)), h('p', {}, summary(c)))), h('button.course.new', { onclick: newCourse }, 'Add a course'))], 'open');
  const tags = cs.map(c => h('a.nametag', { href: '#course-' + c.id }, h('b', {}, c.name), h('small', {}, summary(c))));
  const call = h('button.light', { type: 'button', onclick: () => gather(!lined) }), hint = h('p.hint', { role: 'status' });
  const layer = h('div.tags', {}, tags);
  const gather = on => { lined = on || calm.matches; scene.line(lined); layer.classList.toggle('on', lined); layer.closest('main')?.classList.toggle('gathered', lined); call.textContent = exact(lined ? 'Off you go, play' : 'Line up, pick a course'); call.hidden = calm.matches || !cs.length; hint.textContent = !cs.length ? exact('No sprites yet. Add a course and one will appear.') : lined ? exact('Click a sprite to open its course') : L('{0} {0|sprite is|sprites are} playing. Click one', cs.length); };
  shell('home', [greet, layer, h('div.dock', {}, hint, h('div.row', {}, call, h('button', { type: 'button', onclick: newCourse }, 'Add a course')))], 'open');
  const main = app.lastChild, dock = main.querySelector('.dock'); gather(lined);
  const measure = () => { if (!main.isConnected) return removeEventListener('resize', measure); scene.floor(dock.getBoundingClientRect().top + scrollY, document.querySelector('.helper')?.getBoundingClientRect().top); }; measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure);
  scene.elves(cs.map(c => ({ id: c.id, stage: c.stage })), (at, hot) => { main.style.cursor = hot >= 0 ? 'pointer' : ''; at.forEach((p, i) => { tags[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; tags[i].classList.toggle('hot', i === hot); }); });
  // Click a sprite to open its course; click the grass and flowers grow
  main.addEventListener('click', e => { if (e.target.closest('a, button')) return; const i = scene.elfAt(e.clientX, e.clientY); if (i < 0) scene.bloom(e.clientX, e.clientY); else go('course-' + cs[i].id); });
  await evolve(cs);
}
// Play the growth animation once
async function evolve(cs) {
  for (const c of cs.filter(x => x.evolved)) {
    const { from, to } = c.evolved; await api('course.seen', { id: c.id });
    await new Promise(done => modal('It grew up!', close => {
      const old = spirit(from), now = spirit(to, 'hero', STAGES[to]), box = h('div.evolve', {}, old, now);
      setTimeout(() => { box.classList.add('go'); setTimeout(() => burstAt(box), calm.matches ? 0 : 1100); }, 500);
      box.closest?.('dialog'); queueMicrotask(() => document.querySelector('dialog:last-of-type')?.addEventListener('close', done, { once: true }));
      return h('div', {}, box, h('h3', { style: 'text-align:center' }, STAGES[to]), h('p', { style: 'text-align:center' }, L('You have finished {1}% of {0}.', c.name, Math.round(c.progress * 100)), to === 3 ? [' ', 'The whole course is done. It will guard your valley from now on.'] : ''), h('div.row', { style: 'justify-content:center;margin-top:16px' }, h('button.main', { onclick: close }, 'Continue')));
    }));
  }
}
const growth = c => h('div.growth', {}, h('ol', { 'aria-label': L('Now: {0}', STAGES[c.stage]) }, STAGES.map((n, i) => h('li' + (i === c.stage ? '.now' : i < c.stage ? '.past' : ''), {}, spirit(i), h('small', {}, n.split(' · ')[1])))),
  h('div.meter', {}, h('i', { style: `width:${Math.max(2, c.progress * 100)}%` })),
  h('p.soft', {}, L('{0}% done, based on {1} {1|lesson|lessons} in total.', Math.round(c.progress * 100), c.planned), c.sample ? null : h('button.quiet', { onclick: () => modal('Edit course plan', close => h('form', { onsubmit: busy('Saving', async e => { await api('course.update', { id: c.id, ...values(e.target) }); close(); route(); }) }, field('Lessons this semester', { name: 'planned', id: 'planned2', type: 'number', min: 1, max: 60, value: c.planned, required: true }), field('Exam date (optional)', { name: 'exam', id: 'exam2', type: 'date', value: c.exam || '' }), h('button.main', {}, 'Save'))) }, 'Edit')));
// Universities keep their original name; a locale may add a translation
const school = exact;
const daysTo = d => { const [y, m, day] = d.split('-').map(Number), n = Math.round((new Date(y, m - 1, day) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n > 0 ? L('{0} {0|day|days} to the exam', n) : n === 0 ? 'exam today' : 'exam is over'; };
function newCourse() {
  modal('Add a course', close => {
    const langs = name => { const s = h('select', { name, id: name }); s.append(...[...LANGS.filter(l => l[0] === lang), ...LANGS.filter(l => l[0] !== lang)].map(l => l[1]).concat('Français').map(x => h('option', {}, x))); return s; };
    // A dropdown; choose Other to type your own
    const choose = (label, name, list) => {
      const own = h('input', { name: name + '2', id: name + '2', hidden: true, maxLength: name === 'term' ? 16 : 40, placeholder: 'Please fill in', 'aria-label': L('Enter {0}', label) });
      const sel = h('select', { name, id: name, required: true, onchange: () => { const o = sel.value === OTHER; own.hidden = !o; own.required = o; if (o) own.focus(); } });
      sel.append(h('option', { value: '' }, 'Choose'), ...list.map(x => (x.group ? h('optgroup', { label: x.group }, x.items.map(t => h('option', { value: t }, school(t)))) : h('option', { value: x }, tr(x)))), h('option', { value: OTHER }, 'Other, type it in'));
      return h('div', {}, h('label', {}, label, sel), own);
    };
    return h('form', { onsubmit: busy('Adding', async e => { const v = values(e.target); if (v.school === OTHER) v.school = v.school2; if (v.term === OTHER) v.term = v.term2; const c = await api('course.create', v); close(); go('course-' + c.id); }) },
      field('Course name', { name: 'name', id: 'cname', required: true, maxLength: 40, placeholder: 'e.g. Foundations of Data Science' }),
      choose('University', 'school', SCHOOLS),
      h('div.two', {}, choose('Semester', 'term', terms()), field('Course code', { name: 'code', id: 'code', required: true, maxLength: 24, placeholder: 'From your timetable' })),
      h('p.soft', {}, 'People with the same university, course code and semester share one forum.'),
      h('div.two', {}, h('label', {}, 'Explain in', langs('explainLang')), h('label', {}, 'Quiz in', langs('quizLang'))),
      h('div.two', {}, field('Lessons this semester', { name: 'planned', id: 'planned', type: 'number', min: 1, max: 60, value: 14, required: true }), field('Exam date (optional)', { name: 'exam', id: 'exam', type: 'date' })),
      h('button.main', {}, 'Add course'));
  });
}
// A course has three parts: lessons, mistakes, and everything you wrote
async function course(id, part = 'lessons') {
  const c = await api('course.get', { id });
  const input = h('input', { type: 'file', accept: '.pdf,.pptx', hidden: true, onchange: () => input.files[0] && upload(input.files[0]) });
  const status = h('p.soft', { role: 'status' }, 'PDF and PPTX. The file stays on your device; only its text is used to write the explanation.');
  const pick = h('button.main', { onclick: () => input.click() }, 'Choose slides');
  const upload = async file => {
    pick.disabled = true;
    try {
      status.textContent = exact('Reading the slides');
      const { pages, pdf } = await readSlides(file, (i, n) => { status.textContent = L('Reading page {0} of {1}', i, n); });
      const l = await api('lesson.add', { cid: id, title: file.name.replace(/\.\w+$/, '').slice(0, 80), pages, src: pdf ? 'pdf' : null });
      if (pdf) await pdfStore.put(l.id, pdf);
      go('lesson-' + l.id);
    } catch (e) { onError(e); status.textContent = tr(e.message); } finally { pick.disabled = false; input.value = ''; }
  };
  const drop = h('div.drop', { ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); } },
    h('h2', {}, L('Upload slides for lesson {0}', (c.lessons.at(-1)?.no || 0) + 1)), status, pick, input);
  shell('home', [
    h('div.sitter', {}, spirit(c.stage)),
    h('div', {}, h('h1', {}, c.name), h('p.soft', {}, L('{0}, {1}, {2}{3}', school(c.school), c.code, tr(c.term), c.exam ? L(', {0}', daysTo(c.exam)) : ''))),
    part === 'lessons' ? growth(c) : null,
    h('div.row', {}, h('a.btn', { href: '#forum-' + id }, c.sample ? 'Course forum' : L('Course forum ({0} {0|classmate|classmates})', c.classmates))),
    h('nav.parts', { 'aria-label': 'Parts of this course' }, [['course', 'lessons', 'Lessons'], ['wrong', 'wrong', c.wrong ? L('Mistakes ({0})', c.wrong) : 'Mistakes'], ['notes', 'notes', 'My notes']].map(([to, k, t]) => h('a', { href: `#${to}-${id}`, 'aria-current': k === part ? 'page' : null }, t))),
    ...(part === 'wrong' ? await mistakes(id) : part === 'notes' ? await notesView({ course: c, api, busy, toast, open: (lid, n) => { Object.assign(view, { id: lid, page: n, tab: 'notes', draft: '', photo: null, write: false }); go('lesson-' + lid); } }) : [
    c.lessons.length ? h('ol.path', {}, c.lessons.map(l => h('li' + (l.quizTotal && l.quizDone === l.quizTotal ? '.done' : ''), {}, h('span.n.num', {}, l.no),
      h('a', { href: '#lesson-' + l.id }, h('h3', {}, l.title), h('p.soft', {}, L('{0} {0|page|pages}, {1}', l.pageCount, l.quizDone ? L('{0} quiz {0|question|questions} done, {1} right', l.quizDone, l.quizRight) : l.explained ? 'Explained, quiz not done yet' : 'Not started'))),
      h('div.row', {}, h('a.btn', { href: '#lesson-' + l.id }, l.quizDone ? 'Continue' : 'Start'), c.sample ? null : h('button.quiet', { onclick: () => confirmBox('Delete this lesson?', 'Its explanation, chat, quiz and mistakes will be deleted. This cannot be undone.', 'Delete lesson', async () => { await api('lesson.delete', { id: l.id }); await pdfStore.del(l.id); await dropInk(l.id); route(); }) }, 'Delete'))))) : null,
    drop,
    h('div', {}, h('button.quiet', { onclick: () => confirmBox('Leave this course?', 'Its slides, explanations and mistakes will be deleted. This cannot be undone. Your forum posts stay.', 'Leave course', async () => { await api('course.delete', { id }); for (const l of c.lessons) { await pdfStore.del(l.id); await dropInk(l.id); } go('home'); }) }, 'Leave this course')),
    ]),
  ]);
  await evolve([c]);
}

// ---------- A lesson ----------
let leaveLesson = null;
const view = { id: null, page: 1, tab: 'explain', draft: '' };
async function lesson(id) {
  const fresh = view.id !== id; if (fresh) Object.assign(view, { id, page: 1, tab: 'explain', draft: '', photo: null, write: false });
  let l = await api('lesson.get', { id });
  const file = await pdfStore.get(id);
  let doc = null;
  if (file) try { doc = await openPdf(file); } catch { /* cannot open it: show the text */ }
  const ink = await openInk(id);
  if (view.id !== id) return;
  leaveLesson?.(); addEventListener('pagehide', ink.flush); leaveLesson = () => { ink.flush(); removeEventListener('pagehide', ink.flush); document.body.classList.remove('inking'); leaveLesson = null; };

  const slide = h('div.slide', { tabIndex: 0, 'aria-label': 'Slides' }), count = h('span.num.soft', {});
  let job = 0, sheet = null;
  // The writing layer lies on top of the slide and scrolls with it
  const lay = content => { const n = view.page; sheet = pad({ list: () => ink.data.slides[n] || [], set: s => { ink.data.slides[n] = s; ink.save('slides', n); }, scroller: () => slide }); slide.replaceChildren(h('div.leaf', {}, content, sheet)); slide.scrollTop = 0; };
  const showPage = async n => {
    view.page = Math.max(1, Math.min(l.pages.length, n)); count.textContent = `${view.page} / ${l.pages.length}`;
    const mine = ++job, textual = h('div.pre', {}, l.pages[view.page - 1].text || 'No text on this page');
    if (view.tab === 'notes') paint();
    if (!doc) { lay(textual); return; }
    try {
      const p = await doc.getPage(view.page), w = slide.clientWidth || 600, v = p.getViewport({ scale: 1 }), c = h('canvas');
      const vp = p.getViewport({ scale: Math.min(3, w / v.width * Math.min(2, devicePixelRatio || 1)) });
      c.width = vp.width; c.height = vp.height;
      await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (mine === job) lay(c);
    } catch { if (mine === job) lay(textual); }
  };
  const narrow = matchMedia('(max-width: 860px)');
  const jump = n => { if (narrow.matches) { view.tab = 'deck'; paint(); scrollTo(0, 0); } showPage(n); };
  const pg = n => h('button.pg', { onclick: () => jump(n), 'aria-label': L('Open slide {0}', n) }, L('Page {0}', n));
  const askYou = () => h('button.askyou', { type: 'button', onclick: () => helper.ask(L('Explain page {0} in simple words.', view.page), { lid: id, page: view.page, slide: true }) }, youyou(), h('span', {}, 'Stuck on this page? Ask UU, your class assistant'));
  const bar = toolbar(() => sheet), write = h('button.write', { type: 'button', 'aria-pressed': 'false', onclick: () => writing(!view.write) }, 'Write on slide');
  // UU steps aside while someone writes, so it never covers the paper or the buttons
  const clear = () => document.body.classList.toggle('inking', !!view.write || view.tab === 'notes' || (view.tab === 'deck' && narrow.matches));
  const writing = on => { view.write = on; clear(); slide.classList.toggle('writing', on); bar.hidden = !on; write.setAttribute('aria-pressed', String(on)); write.textContent = exact(on ? 'Done writing' : 'Write on slide'); };
  // On another device the ink is there but the PDF is not: pick the same file once
  const again = !file && l.src === 'pdf' ? h('input', { type: 'file', accept: '.pdf', hidden: true, onchange: busy(null, async () => { const f = again.files[0]; if (!f) return; const { pdf, pages } = await readSlides(f); if (!pdf || pages.length !== l.pages.length) { toast('This is a different file. Choose the PDF you uploaded for this lesson.'); return; } await pdfStore.put(id, pdf); route(); }) }) : null;
  const missing = again ? h('div.missing', {}, h('p', {}, 'The original PDF is not on this device yet. Choose the same file once so your writing lines up.'), h('button', { type: 'button', onclick: () => again.click() }, 'Choose the PDF'), again) : null;
  const deck = h('div.deck', {}, missing, h('div.desk', {}, write, bar), slide, h('div.pager', {}, h('button', { onclick: () => showPage(view.page - 1) }, 'Previous'), count, h('button', { onclick: () => showPage(view.page + 1) }, 'Next')),
    askYou(), h('button.askyou', { type: 'button', onclick: () => askClassmates() }, h('span.pals', {}, spirit(1), spirit(0)), h('span', {}, 'Stuck on this page? Ask classmates')));
  const askClassmates = (title = '') => postBox(l.cid, { lesson: l.title, page: view.page, title });

  const explain = () => {
    if (!l.points) return [h('h2', {}, 'Get the explanation first'), h('p', {}, L('It picks the key points from {0} {0|page|pages} and marks the page for each. Takes about half a minute.', l.pages.length)),
      h('div', {}, h('button.main', { onclick: busy('Reading the slides', async () => { l = await api('lesson.explain', { id }); if (view.id === id) paint(); }) }, 'Explain this lesson'))];
    return [l.points.map((p, i) => h('section.point', {}, h('div.row.split', {}, h('h2', {}, p.title), pg(p.page)), h('p.pre', {}, p.body), h('p', {}, h('b', {}, 'Remember: '), p.key), h('p', {}, h('b', {}, 'Watch out: '), p.trap),
      h('div', {}, h('button', { onclick: () => storyBox(i) }, 'Still lost? Tell it as a story')), l.story?.point === p.title ? storyView() : null)),
    h('p.soft', {}, l.sample ? 'This sample was written by hand.' : 'Written by AI and may contain errors. Check it against the slide pages.')];
  };
  const storyView = () => h('div.keycard', { id: 'story' }, h('h3', {}, L('Told through {0}', l.story.world)), h('p.pre', {}, l.story.story), h('h3', {}, 'Key points'), h('ul', {}, l.story.card.map(x => h('li', {}, x))), h('p', {}, h('b', {}, 'Watch out: '), l.story.trap),
    l.story.checked ? null : h('p.soft', {}, 'The story may skip a point. Trust the key points.'), h('div', {}, h('button', { onclick: () => { view.tab = 'quiz'; paint(); } }, 'Take the quiz to check')));
  const storyBox = i => modal('Which world should the story use?', close => {
    const make = w => busy('Writing the story', async () => { l = await api('lesson.story', { id, point: i, world: w }); close(); if (view.id === id) { paint(); document.getElementById('story')?.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); } });
    if (demo && l.sample) return h('div', {}, h('p', {}, 'The preview has one ready story: overfitting told through cooking.'), h('p', {}, '\u00a0'), h('button.main', { onclick: make('Cooking') }, 'Read this story'));
    return h('div.row', {}, ['Dating', 'Gaming', 'Sports', 'Cooking', 'Nature', 'Machines', 'Daily plans'].map(w => h('button', { onclick: make(w) }, w)));
  });

  const chat = () => {
    const box = h('textarea', { id: 'ask', placeholder: 'What is unclear? Ask, or attach a photo of the problem.', value: view.draft, maxLength: 2000, 'aria-label': 'Your question', oninput: () => { view.draft = box.value; } });
    const ph = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { try { if (ph.files[0]) { view.photo = await readPhoto(ph.files[0]); paint(); } } catch (e) { onError(e); } } });
    const send = (q, full) => busy('Thinking', async () => {
      const photo = view.photo;
      l = await api('lesson.ask', { id, q, page: view.page, image: photo, full });
      view.draft = ''; view.lastPhoto = photo && !full ? { data: photo, q } : null; view.photo = null; if (view.id === id) paint();
    });
    const last = l.chat.at(-1);
    return [
      l.chat.length === 0 && l.faq.length ? h('div.opts', {}, h('p.soft', {}, 'Try one of these:'), l.faq.map(q => h('button', { onclick: send(q) }, q))) : null,
      l.chat.map(m => h('div.msg', {}, h('p.q.pre', {}, m.photo ? '(photo) ' : '', m.q), h('p.pre', {}, m.a), m.pages.length ? h('div.row', {}, h('span.soft', {}, 'Based on:'), m.pages.map(pg)) : null)),
      last?.hint && view.lastPhoto ? h('div', {}, h('button', { onclick: e => { view.photo = view.lastPhoto.data; return send(view.lastPhoto.q, true)(e); } }, 'I tried. Show the full answer')) : null,
      last ? h('div', {}, h('button.quiet', { onclick: () => askClassmates(exact(last.q).slice(0, 80)) }, 'Still unclear? Ask classmates')) : null,
      h('form', { onsubmit: e => send(box.value)(e) }, box, view.photo ? h('div.row', {}, h('img', { src: view.photo, alt: 'Photo for your question', style: 'max-height:110px;max-width:180px' }), h('button.quiet', { type: 'button', onclick: () => { view.photo = null; paint(); } }, 'Remove photo')) : null,
        h('div.row', {}, h('button.main', {}, 'Ask'), h('button', { type: 'button', onclick: () => ph.click() }, 'Take or choose a photo'), ph), h('p.soft', {}, 'With a photo you get a hint first, then the full answer once you have tried.')),
    ];
  };

  const quiz = () => {
    const make = again => busy('Writing questions', async () => { l = await api('quiz.make', { id, again }); if (view.id === id) paint(); });
    if (!l.quiz.length) return [h('h2', {}, '5 questions to check this lesson'), h('p', {}, 'They come from these slides, each with its page. Wrong answers go to Mistakes.'), h('div', {}, h('button.main', { onclick: make(false) }, 'Start quiz'))];
    const done = l.quiz.filter(q => q.done).length, right = l.quiz.filter(q => q.done && q.done.choice === q.done.answer).length;
    return [
      l.quiz.map((q, i) => h('section.question', {}, h('div.row.split', {}, h('span.soft', {}, L('Question {0}, {1}', i + 1, q.level)), pg(q.page)), h('h3.pre', {}, q.q),
        choices(q, async k => { l = await api('quiz.answer', { id, qid: q.id, choice: k }); if (view.id === id) { const y = scrollY; pane.classList.add('still'); paint(); scrollTo(0, y); react(pane.querySelectorAll('.question')[i]); } if (l.quiz.every(x => x.done)) { const c = await api('course.get', { id: l.cid }); setTimeout(() => evolve([c]).catch(onError), 1400); } }),
        q.done ? h('p.pre', {}, h('b', {}, q.done.choice === q.done.answer ? 'Correct. ' : 'Not quite. Saved to Mistakes. '), q.done.why) : null,
        q.reported ? h('p.soft', {}, 'Reported. This question no longer counts as a mistake.') : h('div', {}, h('button.quiet', { onclick: () => reportQ(q) }, 'Report a problem')))),
      done === l.quiz.length ? h('div.keycard', {}, h('h2', {}, L('Done: {1} of {0} right', l.quiz.length, right)), h('p', {}, right === l.quiz.length ? 'You know this lesson well.' : 'We will remind you of these before the next lesson.'), h('div.row', {}, right < l.quiz.length ? h('a.btn', { href: '#wrong-' + l.cid }, 'Review mistakes now') : null, l.sample && demo ? null : h('button', { onclick: make(true) }, '5 more questions'), h('a.btn', { href: '#course-' + l.cid }, 'Back to course'))) : null,
    ];
  };
  const reportQ = q => modal('What is wrong with it?', close => h('form', { onsubmit: busy('Sending', async e => { l = await api('quiz.report', { id, qid: q.id, why: values(e.target).why }); close(); paint(); toast('Reported. This question no longer counts as a mistake.'); }) }, field('Details (optional)', { name: 'why', maxLength: 200 }, 'textarea'), h('button.main', {}, 'Send report')));

  // The board next to the slides: one page of notes per slide, handwritten or typed
  const board = () => {
    const n = view.page, d = ink.data, sheet2 = pad({ list: () => d.notes[n] || [], set: s => { d.notes[n] = s; ink.save('notes', n); } }), paper = h('div.paper', { style: `--tall:${d.tall[n] || 1}` }, sheet2);
    return [h('div.row.split', {}, h('h2', {}, L('Notes for page {0}', n)), h('button.quiet', { type: 'button', onclick: () => { d.tall[n] = Math.min(6, (d.tall[n] || 1) + .6); ink.save('tall', n); paper.style.setProperty('--tall', d.tall[n]); } }, 'More space')), toolbar(() => sheet2), paper,
      h('label', {}, 'Typed notes', h('textarea', { rows: 4, maxLength: 20000, value: d.text[n] || '', placeholder: 'Type here if you prefer', oninput: e => { d.text[n] = e.target.value; ink.save('text', n); } })),
      h('p.soft', {}, demo ? 'Your writing is saved on this device only. Classmates cannot see it.' : 'Your writing is saved in your account. Classmates cannot see it.'), narrow.matches ? askYou() : null];
  };

  const pane = h('div.pane', { role: 'tabpanel' }), tabs = h('div.tabs', { role: 'tablist' }), names = [['deck', 'Slides'], ['explain', 'Explain'], ['ask', 'Ask'], ['quiz', 'Quiz'], ['notes', 'Notes']];
  tabs.append(...names.map(([k, n]) => h('button' + (k === 'deck' ? '.deck-tab' : ''), { role: 'tab', 'data-k': k, onclick: () => { view.tab = k; paint(); if (k === 'deck') showPage(view.page); } }, n)));
  const slideTab = glide(tabs, 'button', b => b.getAttribute('aria-selected') === 'true');
  function paint() {
    const t = view.tab === 'deck' && !narrow.matches ? 'explain' : view.tab;
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === t))); slideTab();
    deck.classList.toggle('off', t !== 'deck'); clear();
    pane.replaceChildren(...(t === 'deck' ? [] : t === 'ask' ? chat() : t === 'quiz' ? quiz() : t === 'notes' ? board() : explain()).flat(9).filter(Boolean));
  }
  shell('home', [h('div', {}, h('a.soft', { href: '#course-' + l.cid }, 'Back to course'), h('h2', {}, L('Lesson {0}: {1}', l.no, l.title))), h('div.study', {}, deck, h('div', { style: 'grid-row:1;grid-column:2' }, tabs, pane))], 'read');
  scene?.show(false);
  writing(!!view.write); paint(); showPage(view.page); if (fresh) scrollTo(0, 0);
  redraw = () => { paint(); showPage(view.page); };
}
// Right: petals. Wrong: a little shake
const react = box => { const bad = box?.querySelector('.opts .wrong'); if (bad) shake(bad); else burstAt(box?.querySelector('.opts .right')); };
const choices = (q, pick, state = q.done) => h('div.opts', {}, q.options.map((o, k) => h('button' + (state ? (k === state.answer ? '.right' : k === state.choice ? '.wrong' : '') : ''), { disabled: !!state, onclick: busy(null, () => pick(k)) }, o, state && k === state.answer ? ' (correct answer)' : '')));

// ---------- Mistakes ----------
async function mistakes(cid) {
  const list = await api('wrong.list', { cid });
  const groups = {}; for (const w of list) (groups[exact(w.topic)] ||= []).push(w);
  const item = w => {
    const box = h('section.question', {});
    const draw = res => box.replaceChildren(...[h('div.row.split', {}, h('a.soft', { href: '#lesson-' + w.lid, onclick: () => { Object.assign(view, { id: w.lid, page: w.page, tab: 'explain', draft: '', photo: null }); } }, L('Lesson {0}, slide {1}', w.lesson, w.page)), h('span.soft', {}, L('Missed {0} {0|time|times}', w.fails))), h('h3.pre', {}, w.q),
      choices(w, async k => { const r = await api('wrong.answer', { key: w.key, choice: k }); if (!r.right) w.fails++; draw({ ...r, choice: k }); react(box); }, res),
      res ? h('p.pre', {}, h('b', {}, res.right ? 'Correct. Removed from Mistakes. ' : 'Not there yet. It stays in Mistakes. '), res.why) : null].filter(Boolean));
    draw(null); return box;
  };
  return [list.length ? h('p', {}, L('{0} {0|question|questions} to review, sorted by topic. Get one right and it leaves the list.', list.length)) : h('p', {}, 'No mistakes right now. Wrong quiz answers will show up here.'),
    Object.entries(groups).map(([t, ws]) => h('div', {}, h('h2', {}, t), ws.map(item)))];
}

// ---------- Semesters: all courses, one column per semester ----------
async function semesters() {
  const cs = await api('courses'), cols = new Map();
  for (const c of cs) { const t = c.sample ? { name: 'Sample', order: 2e6 } : termOf(c.term); if (!cols.has(t.name)) cols.set(t.name, { ...t, list: [] }); cols.get(t.name).list.push(c); }
  const now = termOf(terms()[0]).name;
  shell('terms', [h('div.row.split', {}, h('h1', {}, 'Semesters'), h('button.main', { onclick: newCourse }, 'Add a course')),
    h('div.terms', {}, [...cols.values()].sort((a, b) => a.order - b.order).map(t => h('section.term' + (t.name === now ? '.now' : ''), {}, h('h2', {}, tr(t.name)), t.name === now ? h('p.soft', {}, 'This semester') : null,
      t.list.map(c => h('article.klass', {}, h('a.klass-top', { href: '#course-' + c.id }, spirit(c.stage), h('span', {}, h('b', {}, c.name), h('small', {}, L('{0}, {1}', school(c.school), c.code)))), h('div.meter', { role: 'img', 'aria-label': `${Math.round(c.progress * 100)}%` }, h('i', { style: `width:${Math.max(2, c.progress * 100)}%` })),
        h('div.links', {}, h('a', { href: '#course-' + c.id }, L('{0} {0|lesson|lessons}', c.lessons.length)), h('a', { href: '#wrong-' + c.id }, L('{0} {0|mistake|mistakes}', c.wrong)), h('a', { href: '#notes-' + c.id }, 'My notes')))))))]);
}

// ---------- Forum ----------
const byline = x => [x.forest ? h('a', { href: '#forest-' + x.forest }, x.name) : x.name, x.mine ? ' (me)' : ''];
function postBox(cid, from = {}) {
  modal('Ask classmates', close => h('form', { onsubmit: busy('Posting', async e => {
    const v = values(e.target);
    const p = await api('forum.post', { cid, title: v.title, body: v.body, anon: !!v.anon, lesson: from.lesson, page: from.page });
    close(); toast('Question posted.'); go('post-' + p.id);
  }) },
  from.page ? h('p.soft', {}, L('Location attached: {0}, page {1}', from.lesson, from.page)) : null,
  field('Question', { name: 'title', id: 'ptitle', required: true, maxLength: 80, value: from.title || '', placeholder: 'What is unclear, in one sentence' }),
  field('More detail (optional)', { name: 'body', id: 'pbody', maxLength: 3000 }, 'textarea'),
  h('label.tick', {}, h('input', { type: 'checkbox', name: 'anon', id: 'panon', checked: true }), 'Ask anonymously'),
  h('p.soft', {}, 'Classmates cannot see who you are. The site keeps a record to handle reports.'),
  h('button.main', {}, 'Post question')));
}
async function forum(cid) {
  const [c, ps] = await Promise.all([api('course.get', { id: cid }), api('forum.list', { cid })]);
  shell('home', [h('div', {}, h('a.soft', { href: '#course-' + cid }, 'Back to course'), h('div.row.split', {}, h('h1', {}, L('{0} forum', c.name)), h('button.main', { onclick: () => postBox(cid) }, 'Ask a question'))),
    ps.length ? h('ul.thread', {}, ps.map(p => h('li', {}, h('h3', {}, h('a', { href: '#post-' + p.id }, p.title)), h('p.soft', {}, byline(p), L(', {0}{1}', when(p.at), p.page ? L(', {0}, page {1}', p.lesson, p.page) : '')), h('p.soft', {}, p.replies ? L('{0} {0|answer|answers}', p.replies) : 'No answers yet. Can you help?', p.solved ? h('span.good', {}, '  Solved') : '')))) : h('p', {}, 'No questions yet. Ask the first one, anonymously if you like.')]);
}
async function post(id) {
  const p = await api('forum.get', { id });
  const tools = (kind, x) => h('div.row', {}, x.mine ? h('button.quiet', { onclick: () => confirmBox('Delete this?', kind === 'post' ? 'The question and its answers will be deleted. This cannot be undone.' : 'This cannot be undone.', 'Delete', async () => { await api('forum.remove', { kind, id: x.id }); if (kind === 'post') history.back(); else route(); }) }, 'Delete') : [
    h('button.quiet', { onclick: () => modal('Report this', close => h('form', { onsubmit: busy('Sending', async e => { await api('forum.report', { kind, id: x.id, why: values(e.target).why }); close(); toast('Report received.'); }) }, field('Reason', { name: 'why', maxLength: 200, required: true }, 'textarea'), h('button.main', {}, 'Send report'))) }, 'Report'),
    h('button.quiet', { onclick: () => confirmBox('Block this classmate?', x.forest === null && x.name.startsWith('Anonymous') ? 'You will no longer see their anonymous posts. They are not notified.' : 'You will no longer see their posts. They are not notified.', 'Block', async () => { await api('forum.block', { kind, id: x.id }); if (kind === 'post') history.back(); else route(); }) }, 'Block')]);
  const f = h('form', { onsubmit: busy('Posting', async e => { const v = values(e.target); await api('forum.reply', { id, body: v.body, anon: !!v.anon }); route(); }) },
    field('Your answer', { name: 'body', id: 'rbody', required: true, maxLength: 3000 }, 'textarea'), h('label.tick', {}, h('input', { type: 'checkbox', name: 'anon', id: 'ranon' }), 'Answer anonymously'), h('div', {}, h('button.main', {}, 'Post answer')), p.mine ? null : h('p.soft', {}, 'If the asker marks it helpful, you get 1 sapling.'));
  shell('home', [h('div', {}, h('a.soft', { href: '#home', onclick: e => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, 'Back'), h('h1', {}, p.title), h('p.soft', {}, byline(p), L(', {0}{1}', when(p.at), p.page ? L(', {0}, page {1}', p.lesson, p.page) : ''))), p.body ? h('p.pre', {}, p.body) : null, tools('post', p),
    h('ul.thread', {}, p.list.map(r => h('li', {}, h('p.pre', {}, r.body), h('p.soft', {}, byline(r), L(', {0}', when(r.at)), r.helpful ? h('span.good', {}, '  Marked helpful') : ''),
      h('div.row', {}, r.canMark ? h('button', { onclick: busy('Sending', async () => { await api('forum.helpful', { rid: r.id }); toast('1 sapling sent.'); await route(); burstAt(document.querySelector('.good')); }) }, 'Helpful! Send a sapling') : null, tools('reply', r))))), f]);
}

// ---------- Forest ----------
async function forest(id) {
  const [f, list] = await Promise.all([api('forest.get', { id: id || me.id }), api('forest.list')]);
  const own = f.id === me.id; let deep = 0;
  const walk = d => { deep = scene?.deep(deep + d) ?? 0; };
  const box = [h('div', {}, h('h1', {}, own ? 'My forest' : L('{0}’s forest', f.nick)), h('p.count', {}, L('{0} {0|tree|trees}, {1} {1|sapling|saplings}', f.trees, f.saplings)), own ? h('p', {}, f.trees + f.saplings ? 'Trees come from study time. Pink saplings come from classmates you helped.' : 'No trees yet. Press Timer at the top right and study for 25 minutes to grow the first.') : null),
    h('div', {}, h('div.row', {}, h('button', { onclick: () => walk(.22) }, 'Walk in'), h('button', { onclick: () => walk(-.22) }, 'Walk back'), own ? null : h('a.btn', { href: '#forest' }, 'Back to my forest')),
      list.length ? h('div.near', { 'aria-label': 'Visit classmates’ forests' }, list.map(u => h('a', { href: '#forest-' + u.id }, h('h3', {}, u.nick), h('span', {}, L('{0} {0|tree|trees}, {1} {1|sapling|saplings}', u.trees, u.saplings))))) : h('p', {}, 'No classmates have shared a forest yet.'))];
  shell('forest', box, 'open'); scene?.stay('forest'); scene?.forest(f, 0);
  const main = app.lastChild, tip = h('div.tip', { hidden: true }); main.append(tip);
  main.addEventListener('wheel', e => { if (e.target.closest('.near') && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; if (document.documentElement.scrollHeight > innerHeight + 4) return; e.preventDefault(); walk(e.deltaY / 2600); }, { passive: false });
  main.addEventListener('click', e => { if (!e.target.closest('a, button')) scene?.bloom(e.clientX, e.clientY); });
  main.addEventListener('pointermove', e => { tip.style.left = `${e.clientX}px`; tip.style.top = `${e.clientY}px`; });
  scene?.hover(i => { tip.hidden = i < 0; if (i >= 0) tip.textContent = L('Tree {0}, 25 minutes', i + 1); });
}

// ---------- Me ----------
// A login name and password open the same account on another device
const account = () => h('section.account', {}, h('h2', {}, 'Use it on other devices'), h('p', {}, me.login ? L('Your login name is {0}. Log in with it on any device to find your courses and notes.', me.login) : 'Set a login name and password, then log in on your tablet or another computer. Without them you cannot get back in after clearing browser data.'),
  h('form', { style: 'max-width:520px', onsubmit: busy('Saving', async e => { const v = values(e.target); me = await api('me.login', v); toast('Saved.'); route(); }) }, field('Login name', { name: 'name', id: 'acname', value: me.login || '', required: true, minLength: 3, maxLength: 30, autocomplete: 'username' }), me.login ? field('Current password', { name: 'old', id: 'acold', type: 'password', required: true, autocomplete: 'current-password' }) : null, field(me.login ? 'New password' : 'Password (at least 8 characters)', { name: 'password', id: 'acpass', type: 'password', required: true, minLength: 8, maxLength: 200, autocomplete: 'new-password' }), h('div.row', {}, h('button.main', {}, me.login ? 'Change login' : 'Save login'), me.login ? h('button', { type: 'button', onclick: busy('Working', async () => { await api('me.logout'); await pdfStore.clear(); forgetInk(); session.clear(); me = null; location.hash = ''; route(); }) }, 'Log out and clear this device') : null)),
  h('p.soft', {}, 'Write the password down: there is no email on file, so it cannot be reset. PDF files stay on the device where you uploaded them.'));
async function mine() {
  me = await api('me');
  const s = h('select', { name: 'see', id: 'mesee' }, h('option', { value: 'all', selected: me.publicForest }, 'Everyone: shows nickname and tree count only'), h('option', { value: 'me', selected: !me.publicForest }, 'Only me'));
  shell('me', [h('h1', {}, 'Me'),
    h('form', { style: 'max-width:520px', onsubmit: busy('Saving', async e => { const v = values(e.target); me = await api('me.update', { nick: v.nick, publicForest: v.see === 'all' }); toast('Saved.'); }) }, field('Nickname', { name: 'nick', id: 'menick', value: me.nick, required: true, maxLength: 16 }), h('label', {}, 'Who can visit my forest', s), h('div', {}, h('button.main', {}, 'Save'))),
    h('p', {}, L('{0} minutes studied in total (only time that grew into trees).', me.minutes)),
    me.blocks ? h('div.row', {}, h('span', {}, L('{0} {0|block|blocks} active', me.blocks)), h('button', { onclick: busy('Removing', async () => { me = await api('me.unblockAll'); route(); }) }, 'Unblock everyone')) : null,
    demo ? h('p.soft', {}, 'Your account lives in this browser and has no password yet. If you clear browser data, you cannot get back to it.') : account(),
    h('div', {}, h('button', { onclick: () => confirmBox('Delete account?', 'Your courses, mistakes, forest and forum posts will all be deleted. This cannot be undone.', 'Delete everything', async () => { await api('me.delete'); await pdfStore.clear(); forgetInk(); session.clear(); me = null; location.hash = ''; route(); }) }, 'Delete account and all data'))]);
}

// ---------- Router ----------
let redraw = null, turn = 0, lastCourse = null;
async function route() {
  const now = ++turn; redraw = null; leaveLesson?.();
  document.querySelectorAll('dialog').forEach(d => d.close());
  if (!me) return gate();
  const [, name, id] = location.hash.match(/^#([a-z]+)(?:-(.+))?$/) || [null, 'home'];
  const pages = { home, course: id => course(id), wrong: id => (id ? course(id, 'wrong') : semesters()), notes: id => (id ? course(id, 'notes') : semesters()), terms: semesters, lesson, forum, post, forest, me: mine, welcome: gate };
  try { await (pages[name] || home)(id); const inCourse = /^(course|wrong|notes)$/.test(name) ? id : null; if (now === turn && name !== 'lesson' && !(inCourse && inCourse === lastCourse)) scrollTo(0, 0); lastCourse = inCourse; } catch (e) { if (now !== turn) return; onError(e); if (e.code === 'NOT_FOUND') go('home'); }
}
addEventListener('hashchange', () => { if (me) route(); });
let rz, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(() => { if (me) paintTimer(); redraw?.(); }, 180); });

addEventListener('uniuu:waking', () => { const t = 'The server is waking up. This can take up to a minute.', b = document.querySelector('.boot'); if (b) b.textContent = exact(t); else toast(t); });
await connect(); if (!demo) syncInk(api);
if (session.get()) try { me = await api('me'); } catch (e) { if (e.code === 'AUTH') session.clear(); else onError(e); }
if (me) { scene?.forest(me); afterTimer(me.timer); }
route();
