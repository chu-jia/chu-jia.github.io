// All business rules of UniUU. The server and the browser demo share this one file.
// Data: user → course → lesson → quiz / mistakes. People with the same course code share a forum.
import { SAMPLE } from './sample.mjs';
import { HINTS as DE } from './locales/de.mjs';
import { HINTS as ZH } from './locales/zh.mjs';

export const TREE_MS = 25 * 60 * 1000;
const HIDE_AFTER_REPORTS = 3;
export const STAGES = ['Baby · Starseed', 'Junior · Starsprout', 'Teen · Moonwing', 'Adult · Star Guardian'];

export class AppError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const fail = (code, message) => { throw new AppError(code, message); };

export const emptyState = () => ({
  v: 1, users: {}, tokens: {}, courses: {}, lessons: {}, wrong: {},
  posts: {}, replies: {}, reports: [], timers: {}, usage: {},
});

const rid = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const text = (v, max, label, { min = 1 } = {}) => {
  const s = String(v ?? '').trim();
  if (s.length < min) fail('INPUT', `Please fill in: ${label}`);
  if (s.length > max) fail('INPUT', `${label}: ${max} characters at most`);
  return s;
};
const norm = s => s.toLowerCase().replace(/\s+/g, '');
const own = (map, id, uid, label) => {
  const x = Object.hasOwn(map, id) ? map[id] : null;
  if (!x || x.uid !== uid) fail('NOT_FOUND', `${label} not found`);
  return x;
};

export function createCore({ state, save = () => {}, now = Date.now, ai = null, auth = null, dailyLimit = 80 }) {
  const S = state;

  S.elf ||= {}; // chats with the UU assistant
  S.ink ||= {}; // handwriting and notes: lesson → page → [time, value]
  S.ratings ||= {}; // one rating per person, can be changed

  // ---------- Internal helpers ----------
  const hubKey = c => [c.school, c.code, c.term].map(norm).join('|');
  const lessonsOf = cid => Object.values(S.lessons).filter(l => l.cid === cid).sort((a, b) => a.no - b.no);
  const useAI = (uid) => {
    if (!ai) fail('NO_AI', 'AI is not connected yet. Try the sample course; the README explains how to connect it.');
    const day = new Date(now()).toISOString().slice(0, 10);
    const u = S.usage[uid]?.day === day ? S.usage[uid] : { day, n: 0 };
    if (u.n >= dailyLimit) fail('LIMIT', 'You have used today’s AI requests. Come back tomorrow.');
    u.n++; S.usage[uid] = u;
    return ai;
  };
  const publicUser = u => ({ id: u.id, nick: u.nick, trees: u.trees, saplings: u.saplings });

  const quizView = l => (l.quiz || []).map(q => ({
    id: q.id, q: q.q, options: q.options, page: q.page, topic: q.topic, level: q.level,
    reported: !!q.reported,
    done: q.done ? { choice: q.done.choice, answer: q.answer, why: q.why } : null,
  }));
  const lessonView = l => ({
    id: l.id, cid: l.cid, no: l.no, title: l.title, pages: l.pages, src: l.src || null, sample: !!l.sample,
    points: l.points || null, chat: l.chat, story: l.story || null, quiz: quizView(l),
    faq: l.sample ? SAMPLE.faq.map(f => f.q) : [],
  });
  const lessonBrief = l => ({
    id: l.id, no: l.no, title: l.title, pageCount: l.pages.length,
    explained: !!l.points, quizTotal: l.quiz?.length || 0,
    quizDone: (l.quiz || []).filter(q => q.done).length,
    quizRight: (l.quiz || []).filter(q => q.done && q.done.choice === q.answer).length,
  });
  // Lesson progress: reading the explanation is 30%, finishing the quiz 70%. The sample is already explained, so only its quiz counts.
  const lessonDone = l => { const quiz = l.quiz?.length ? l.quiz.filter(q => q.done).length / l.quiz.length : 0; return l.sample ? quiz : (l.points ? .3 : 0) + .7 * quiz; };
  const plannedOf = (c, n) => Math.max(1, n, c.planned || (c.sample ? 1 : 14));
  const stageOf = p => (p <= 0 ? 0 : p < .5 ? 1 : p < .999 ? 2 : 3);
  const courseView = c => {
    const ls = lessonsOf(c.id), planned = plannedOf(c, ls.length), progress = Math.min(1, ls.reduce((s, l) => s + lessonDone(l), 0) / planned), stage = stageOf(progress);
    return {
      planned, progress, stage, evolved: stage > (c.seen || 0) ? { from: c.seen || 0, to: stage } : null,
      id: c.id, name: c.name, school: c.school, code: c.code, term: c.term, exam: c.exam,
      explainLang: c.explainLang, quizLang: c.quizLang, sample: !!c.sample,
      lessons: ls.map(lessonBrief),
      wrong: Object.values(S.wrong).filter(w => w.cid === c.id && !w.cleared).length,
      classmates: new Set(Object.values(S.courses).filter(x => x.hub === c.hub).map(x => x.uid)).size - 1,
    };
  };

  // Timer: each run counts only until the current tree is full, so forgetting to stop it earns nothing extra.
  const settle = (uid) => {
    const t = S.timers[uid] ||= { banked: 0, since: null };
    if (t.since !== null) {
      t.banked = Math.min(TREE_MS, t.banked + Math.max(0, now() - t.since));
      t.since = t.banked >= TREE_MS ? null : now();
    }
    let grew = false;
    if (t.banked >= TREE_MS) {
      t.banked = 0; t.since = null; grew = true;
      S.users[uid].trees++; S.users[uid].minutes += 25;
    }
    return grew;
  };
  const timerView = (uid, grew) => {
    const t = S.timers[uid];
    return { running: t.since !== null, ms: t.banked, need: TREE_MS, grew, trees: S.users[uid].trees };
  };

  // ---------- Forum ----------
  const isBlocked = (uid, x) => (S.users[uid].blocks || []).some(b => b.uid === x.uid && (!b.anonOnly || x.anon));
  const visible = (uid, x) => x.uid === uid || (!isBlocked(uid, x) && !x.hidden);
  const who = (x, post) => {
    if (x.anon) return { name: x.uid === post?.uid && post?.anon ? 'Anonymous asker' : 'Anonymous classmate', forest: null };
    const u = S.users[x.uid];
    return u ? { name: u.nick, forest: u.publicForest ? u.id : null } : { name: 'Deleted account', forest: null };
  };
  const enrolled = (uid, hub) => Object.values(S.courses).some(c => c.uid === uid && c.hub === hub);
  const repliesOf = pid => Object.values(S.replies).filter(r => r.pid === pid);
  const getPost = (uid, id) => {
    const p = Object.hasOwn(S.posts, id) ? S.posts[id] : null;
    if (!p || !enrolled(uid, p.hub) || !visible(uid, p)) fail('NOT_FOUND', 'Question not found');
    return p;
  };
  const postBrief = (uid, p) => {
    const rs = repliesOf(p.id).filter(r => visible(uid, r));
    return { id: p.id, title: p.title, body: p.body, lesson: p.lesson, page: p.page, at: p.at, ...who(p, p), mine: p.uid === uid, replies: rs.length, solved: rs.some(r => r.helpful) };
  };
  const findContent = (uid, kind, id) => {
    if (kind === 'post') return getPost(uid, id);
    const r = Object.hasOwn(S.replies, id) ? S.replies[id] : null;
    if (!r) fail('NOT_FOUND', 'Answer not found');
    getPost(uid, r.pid);
    return r;
  };

  const addCourse = (uid, d) => {
    const c = { id: rid(), uid, ...d };
    c.hub = d.sample ? 'sample' : hubKey(c);
    S.courses[c.id] = c;
    return c;
  };
  const markWrong = (uid, l, q, right) => {
    const key = `${l.id}:${q.id}`;
    const w = S.wrong[key];
    if (!right) S.wrong[key] = { key, uid, cid: l.cid, lid: l.id, qid: q.id, topic: q.topic, fails: (w?.fails || 0) + 1, cleared: false };
    else if (w) w.cleared = true;
  };
  const lessonsPlanned = v => { const n = Number(v || 14); if (!Number.isInteger(n) || n < 1 || n > 60) fail('INPUT', 'Enter 1 to 60 lessons'); return n; };
  const checkChoice = (q, choice) => {
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) fail('INPUT', 'Choose an answer');
  };

  // ---------- UU assistant ----------
  const IDEAS = ['What should I study next?', 'What have I not mastered yet?', 'How do I get a tree?'];
  const weak = uid => [...new Set(Object.values(S.wrong).filter(w => w.uid === uid && !w.cleared).map(w => w.topic))];
  // the course with the most open mistakes
  const worst = uid => { const n = {}; for (const w of Object.values(S.wrong)) if (w.uid === uid && !w.cleared) n[w.cid] = (n[w.cid] || 0) + 1; const cid = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return cid ? `wrong-${cid}` : 'terms'; };
  const about = (q, en, k) => en.test(q) || DE[k].test(q) || ZH[k].test(q);
  // Questions that need no AI are answered from the data: cheaper and more accurate
  const known = (uid, q, loose) => {
    const w = weak(uid), mine = Object.values(S.courses).filter(c => c.uid === uid), is = (t, re, k) => q === t || (loose && about(q, re, k));
    if (is(IDEAS[1], /mistake|master|weak/i, 'mistakes')) return w.length ? { a: `These topics are still in Mistakes: ${w.slice(0, 6).join(', ')}. Get one right and it leaves the list.`, go: { to: worst(uid), label: 'Review mistakes' } } : { a: 'Mistakes is empty. Wrong quiz answers go there automatically.' };
    if (is(IDEAS[0], /next|what should i/i, 'next')) {
      if (w.length) return { a: `Fix “${w[0]}” in Mistakes first, then start a new lesson.`, go: { to: worst(uid), label: 'Review mistakes' } };
      for (const c of mine) for (const l of lessonsOf(c.id)) if (!l.quiz?.length || l.quiz.some(x => !x.done)) return { a: `The quiz for lesson ${l.no} of ${c.name}, “${l.title}”, is not finished. Pick up from there.`, go: { to: `lesson-${l.id}`, label: 'Continue' } };
      return { a: mine.length ? 'You are up to date. Upload the slides for the next lesson.' : 'Add a course first, then upload the slides for lesson 1.', go: { to: 'home', label: 'Go to courses' } };
    }
    if (is(IDEAS[2], /tree|timer|sapling/i, 'tree')) return { a: 'Press Timer at the top right. 25 minutes of study grows a tree. When you answer a classmate and they mark it helpful, you get a sapling.', go: { to: 'forest', label: 'See my forest' } };
    if (loose) {
      if (about(q, /anonym|forum|classmate/i, 'forum')) return { a: 'Open a course and press Course forum to ask. Posts are anonymous by default: classmates cannot see who you are, and the site keeps a record to handle reports.' };
      if (about(q, /pdf|ppt|upload|slide/i, 'upload')) return { a: 'Open a course and drop a PDF or PPTX into the upload area. Scanned slides cannot be read yet.' };
      const f = SAMPLE.faq.find(x => x.q === q) || (about(q, /what.*overfit/i, 'whatOverfit') ? { a: `${SAMPLE.points[0].body}\n\nRemember: ${SAMPLE.points[0].key}` } : about(q, /overfit/i, 'overfit') ? SAMPLE.faq[0] : about(q, /validation set|test set/i, 'sets') ? SAMPLE.faq[1] : about(q, /fold/i, 'folds') ? SAMPLE.faq[2] : null);
      if (f) return { a: f.a };
      return { a: 'I need AI to answer that. Right now I can only answer questions about this site and the sample course. The README explains how to connect it.' };
    }
    return null;
  };
  const elfView = uid => ({ list: (S.elf[uid] || []).map(({ q, a, go }) => ({ q, a, go })), ideas: IDEAS });

  // ---------- Public actions ----------
  const open = {
    signup({ nick, publicForest }) {
      const u = { id: rid(), nick: text(nick, 16, 'Nickname'), publicForest: publicForest !== false, trees: 0, saplings: 0, minutes: 0, blocks: [], at: now() };
      const token = rid() + rid();
      S.users[u.id] = u; S.tokens[token] = u.id;
      return { token };
    },
  };

  // ---------- Login name and password, to use an account on several devices ----------
  const tries = new Map(); // wrong passwords per login name
  const byLogin = name => Object.values(S.users).find(u => u.login?.name.toLowerCase() === name.toLowerCase());
  const needAuth = () => { if (!auth) fail('INPUT', 'Accounts only work on the real site, not in the preview.'); };
  const goodPassword = pw => { if (typeof pw !== 'string' || pw.length < 8) fail('INPUT', 'Use at least 8 characters for the password'); if (pw.length > 200) fail('INPUT', 'This password is too long'); return pw; };
  open.login = async ({ name, password }) => {
    needAuth(); const n = text(name, 30, 'Login name'), k = n.toLowerCase(), t = tries.get(k);
    if (t?.n >= 6 && now() < t.until) fail('LIMIT', 'Too many wrong passwords. Wait 10 minutes and try again.');
    if (tries.size > 5000) tries.clear();
    tries.set(k, { n: (t && now() < t.until ? t.n : 0) + 1, until: now() + 600000 });
    const u = byLogin(n), ok = await auth.verify(String(password || '').slice(0, 200), u?.login.hash || 'AAAAAAAAAAAAAAAAAAAAAA==.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
    if (!u || !ok) fail('INPUT', 'Login name or password is wrong');
    tries.delete(k); const token = rid() + rid(); S.tokens[token] = u.id; return { token };
  };

  const act = {
    async 'me.login'(uid, { name, password, old }) {
      needAuth(); const u = S.users[uid], n = text(name, 30, 'Login name', { min: 3 }); goodPassword(password);
      if (u.login && !(await auth.verify(String(old || ''), u.login.hash))) fail('INPUT', 'The current password is wrong');
      const hash = await auth.hash(password), taken = byLogin(n); if (taken && taken.id !== uid) fail('INPUT', 'This login name is taken');
      u.login = { name: n, hash }; return act.me(uid);
    },
    'me.logout'(uid, _, token) { delete S.tokens[token]; return {}; },
    me(uid) {
      const grew = settle(uid);
      const u = S.users[uid];
      return { ...publicUser(u), minutes: u.minutes, publicForest: u.publicForest, blocks: u.blocks.length, login: u.login?.name || null, timer: timerView(uid, grew), ai: !!ai };
    },
    'me.update'(uid, { nick, publicForest }) {
      const u = S.users[uid];
      if (nick !== undefined) u.nick = text(nick, 16, 'Nickname');
      if (publicForest !== undefined) u.publicForest = !!publicForest;
      return act.me(uid);
    },
    'me.unblockAll'(uid) { S.users[uid].blocks = []; return act.me(uid); },
    'me.delete'(uid) {
      const gone = (map, f) => { for (const k of Object.keys(map)) if (f(map[k], k)) delete map[k]; };
      const posts = new Set(Object.values(S.posts).filter(p => p.uid === uid).map(p => p.id));
      gone(S.replies, r => r.uid === uid || posts.has(r.pid));
      gone(S.posts, p => p.uid === uid);
      for (const m of [S.courses, S.lessons, S.wrong, S.ink]) gone(m, x => x.uid === uid);
      gone(S.tokens, id => id === uid);
      S.reports = S.reports.filter(r => r.by !== uid);
      for (const u of Object.values(S.users)) u.blocks = u.blocks.filter(b => b.uid !== uid);
      delete S.timers[uid]; delete S.usage[uid]; delete S.elf[uid]; delete S.ratings[uid]; delete S.users[uid];
      return {};
    },

    'courses'(uid) { return Object.values(S.courses).filter(c => c.uid === uid).map(courseView); },
    'course.get'(uid, { id }) { return courseView(own(S.courses, id, uid, 'Course')); },
    'course.create'(uid, d) {
      const c = {
        name: text(d.name, 40, 'Course name'), school: text(d.school, 40, 'University'), code: text(d.code, 24, 'Course code'), term: text(d.term, 16, 'Semester'),
        exam: /^\d{4}-\d\d-\d\d$/.test(d.exam || '') ? d.exam : null, planned: lessonsPlanned(d.planned),
        explainLang: text(d.explainLang || 'English', 16, 'Explanation language'), quizLang: text(d.quizLang || 'English', 16, 'Quiz language'),
      };
      if (Object.values(S.courses).some(x => x.uid === uid && x.hub === hubKey(c))) fail('INPUT', 'You already have this course');
      return courseView(addCourse(uid, c));
    },
    'course.update'(uid, { id, planned, exam }) {
      const c = own(S.courses, id, uid, 'Course');
      if (planned !== undefined) c.planned = lessonsPlanned(planned);
      if (exam !== undefined) c.exam = /^\d{4}-\d\d-\d\d$/.test(exam || '') ? exam : null;
      return courseView(c);
    },
    'course.seen'(uid, { id }) { const c = own(S.courses, id, uid, 'Course'); c.seen = courseView(c).stage; return courseView(c); },
    'course.sample'(uid) {
      const had = Object.values(S.courses).find(c => c.uid === uid && c.sample);
      if (had) return courseView(had);
      const c = addCourse(uid, { ...SAMPLE.course, sample: true });
      const l = { id: rid(), uid, cid: c.id, no: 1, title: SAMPLE.title, pages: SAMPLE.pages, sample: true, points: SAMPLE.points, chat: [], quiz: structuredClone(SAMPLE.quiz), story: null };
      S.lessons[l.id] = l;
      return courseView(c);
    },
    'course.delete'(uid, { id }) {
      own(S.courses, id, uid, 'Course');
      for (const [k, w] of Object.entries(S.wrong)) if (w.cid === id) delete S.wrong[k];
      for (const [k, l] of Object.entries(S.lessons)) if (l.cid === id) { delete S.lessons[k]; delete S.ink[k]; }
      delete S.courses[id];
      return {};
    },

    'lesson.add'(uid, { cid, title, pages, src }) {
      const c = own(S.courses, cid, uid, 'Course');
      if (!Array.isArray(pages) || !pages.length) fail('INPUT', 'These slides are empty');
      if (pages.length > 200) fail('INPUT', 'Up to 200 pages per file. Please split it.');
      const clean = pages.map((p, i) => ({ n: i + 1, text: String(p?.text ?? '').slice(0, 8000) }));
      const total = clean.reduce((s, p) => s + p.text.trim().length, 0);
      if (total < 40) fail('INPUT', 'No text found. Scanned slides are not supported yet. Use a PDF or PPTX with selectable text.');
      if (total > 400000) fail('INPUT', 'Too much text in one file. Please split it.');
      const no = (lessonsOf(cid).at(-1)?.no || 0) + 1;
      const l = { id: rid(), uid, cid: c.id, no, title: text(title, 80, 'Title'), src: src === 'pdf' ? 'pdf' : null, pages: clean, points: null, chat: [], quiz: null, story: null };
      S.lessons[l.id] = l;
      return lessonView(l);
    },
    'lesson.get'(uid, { id }) { return lessonView(own(S.lessons, id, uid, 'Lesson')); },
    'lesson.delete'(uid, { id }) {
      own(S.lessons, id, uid, 'Lesson');
      for (const [k, w] of Object.entries(S.wrong)) if (w.lid === id) delete S.wrong[k];
      delete S.lessons[id]; delete S.ink[id];
      return {};
    },
    async 'lesson.explain'(uid, { id }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      if (!l.points) l.points = await useAI(uid).explain(l, S.courses[l.cid]);
      return lessonView(l);
    },
    async 'lesson.ask'(uid, { id, q, page, image, full }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      const question = text(q || (image ? 'Please look at the problem in this photo' : ''), 2000, 'Question');
      if (image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) fail('INPUT', 'Only JPG, PNG or WebP images work');
      const ready = l.sample && !image ? SAMPLE.faq.find(f => f.q === question) : null;
      const at = Number.isInteger(page) && page >= 1 && page <= l.pages.length ? page : null;
      const a = ready ? { text: ready.a, pages: ready.pages } : await useAI(uid).answer(l, S.courses[l.cid], { question, page: at, image, full: !!full });
      l.chat.push({ q: question, photo: !!image, page: at, a: a.text, pages: a.pages, hint: !!image && !full });
      if (l.chat.length > 60) l.chat.shift();
      return lessonView(l);
    },
    async 'lesson.story'(uid, { id, point, world }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      const p = l.points?.[point];
      if (!p) fail('INPUT', 'Get the explanation first, then pick a point');
      const w = ['Dating', 'Gaming', 'Sports', 'Cooking', 'Nature', 'Machines', 'Daily plans'].includes(world) ? world : 'Cooking';
      const ready = l.sample && !ai ? SAMPLE.story : null;
      if (ready) l.story = { ...ready };
      else l.story = { ...(await useAI(uid).story(l, S.courses[l.cid], p, w)), point: p.title, world: w, page: p.page };
      return lessonView(l);
    },

    async 'quiz.make'(uid, { id, again }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      if (l.quiz?.length && !again) return lessonView(l);
      const old = (l.quiz || []);
      const brain = useAI(uid);
      if (!l.points) l.points = await brain.explain(l, S.courses[l.cid]);
      const made = await brain.quiz(l, S.courses[l.cid], old.map(q => q.q));
      // Old mistakes must stay answerable, so only drop old questions that left no mistake.
      l.archive = [...(l.archive || []), ...old.filter(q => S.wrong[`${l.id}:${q.id}`] && !S.wrong[`${l.id}:${q.id}`].cleared)];
      l.quiz = made.map(q => ({ id: rid(), ...q }));
      return lessonView(l);
    },
    'quiz.answer'(uid, { id, qid, choice }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      const q = l.quiz?.find(x => x.id === qid) || fail('NOT_FOUND', 'Question not found');
      if (q.done) return lessonView(l);
      checkChoice(q, choice);
      q.done = { choice };
      if (!q.reported) markWrong(uid, l, q, choice === q.answer);
      return lessonView(l);
    },
    'quiz.report'(uid, { id, qid, why }) {
      const l = own(S.lessons, id, uid, 'Lesson');
      const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === qid) || fail('NOT_FOUND', 'Question not found');
      q.reported = String(why || 'Problem with the question').slice(0, 200);
      delete S.wrong[`${l.id}:${q.id}`]; // reported questions do not count as mistakes
      return lessonView(l);
    },

    'rate.get'(uid) { const all = Object.values(S.ratings); return { mine: S.ratings[uid] || 0, count: all.length, average: all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length * 10) / 10 : 0 }; },
    'rate.set'(uid, { stars }) { if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail('INPUT', 'Choose 1 to 5 stars'); S.ratings[uid] = stars; return act['rate.get'](uid); },

    'ink.get'(uid, { lid }) { own(S.lessons, lid, uid, 'Lesson'); return S.ink[lid]?.p || {}; },
    // Pages are merged one by one; the newer version of a page wins
    'ink.set'(uid, { lid, pages }) {
      const l = own(S.lessons, lid, uid, 'Lesson'), p = { ...S.ink[lid]?.p };
      for (const [k, v] of Object.entries(pages || {})) {
        const m = k.match(/^(slides|notes|text|tall):(\d{1,3})$/), at = Math.min(Number(v?.[0]), now() + 60000); if (!m || !(at > 0) || +m[2] < 1 || +m[2] > l.pages.length) fail('INPUT', 'These notes cannot be saved');
        const x = v[1], ok = m[1] === 'text' ? typeof x === 'string' : m[1] === 'tall' ? x >= 1 && x <= 6 : Array.isArray(x) && x.every(s => s && Array.isArray(s.p) && s.p.every(Number.isFinite) && /^(pen|mark)$/.test(s.t) && /^#[0-9a-f]{6}$/i.test(s.c)); if (!ok) fail('INPUT', 'These notes cannot be saved');
        if (!(p[k]?.[0] > at)) p[k] = [at, m[1] === 'slides' || m[1] === 'notes' ? x.map(s => ({ t: s.t, c: s.c, p: s.p })) : x];
      }
      if (JSON.stringify(p).length > 4e6) fail('INPUT', 'This lesson has too much writing to sync. It stays on this device.');
      S.ink[lid] = { uid, p }; return {};
    },

    'elf.get'(uid) { return elfView(uid); },
    'elf.clear'(uid) { delete S.elf[uid]; return elfView(uid); },
    async 'elf.ask'(uid, { q, lid, page, slide }) {
      const question = text(q, 1000, 'Question');
      const open0 = lid && Object.hasOwn(S.lessons, lid) && S.lessons[lid].uid === uid ? S.lessons[lid] : null;
      // "Explain this page": reuse the explanation if this page already has one, so it costs nothing
      const pt = slide ? open0?.points?.find(p => p.page === page) : null;
      let r = pt ? { a: `${pt.body}\n\nRemember: ${pt.key}` } : slide && !ai ? { a: 'I have no explanation for this page yet. Once AI is connected, I can explain any page.' } : slide ? null : known(uid, question, !ai);
      if (!r) {
        const l = open0;
        const courses = Object.values(S.courses).filter(c => c.uid === uid).map(c => ({ course: c.name, exam: c.exam, lessons: lessonsOf(c.id).map(x => x.title) }));
        r = await useAI(uid).helper({ question, lesson: l, page: l && Number.isInteger(page) ? page : null, courses, weak: weak(uid).slice(0, 12), history: (S.elf[uid] || []).slice(-5) });
      }
      if (r.go?.to === 'wrong') r = { ...r, go: { ...r.go, to: worst(uid) } };
      (S.elf[uid] ||= []).push({ q: question, a: r.a, go: r.go || null }); if (S.elf[uid].length > 30) S.elf[uid].shift();
      return elfView(uid);
    },

    'wrong.list'(uid, { cid } = {}) {
      return Object.values(S.wrong).filter(w => w.uid === uid && !w.cleared && (!cid || w.cid === cid)).map(w => {
        const l = S.lessons[w.lid];
        const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === w.qid);
        return { key: w.key, topic: w.topic, fails: w.fails, course: S.courses[w.cid].name, cid: w.cid, lid: l.id, lesson: l.no, q: q.q, options: q.options, page: q.page };
      });
    },
    'wrong.answer'(uid, { key, choice }) {
      const w = own(S.wrong, key, uid, 'Question');
      const l = S.lessons[w.lid];
      const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === w.qid);
      checkChoice(q, choice);
      const right = choice === q.answer;
      markWrong(uid, l, q, right);
      return { right, answer: q.answer, why: q.why };
    },

    'forum.list'(uid, { cid }) {
      const c = own(S.courses, cid, uid, 'Course');
      return Object.values(S.posts).filter(p => p.hub === c.hub && visible(uid, p)).sort((a, b) => b.at - a.at).slice(0, 100).map(p => postBrief(uid, p));
    },
    'forum.post'(uid, d) {
      const c = own(S.courses, d.cid, uid, 'Course');
      const p = {
        id: rid(), uid, hub: c.hub, title: text(d.title, 80, 'Question'), body: text(d.body, 3000, 'More detail', { min: 0 }), anon: !!d.anon,
        lesson: d.lesson ? String(d.lesson).slice(0, 80) : null, page: Number.isInteger(d.page) && d.page > 0 ? d.page : null, at: now(),
      };
      S.posts[p.id] = p;
      return { id: p.id };
    },
    'forum.get'(uid, { id }) {
      const p = getPost(uid, id);
      return {
        ...postBrief(uid, p),
        list: repliesOf(p.id).filter(r => visible(uid, r)).sort((a, b) => (b.helpful ? 1 : 0) - (a.helpful ? 1 : 0) || a.at - b.at)
          .map(r => ({ id: r.id, body: r.body, at: r.at, helpful: !!r.helpful, mine: r.uid === uid, ...who(r, p), canMark: p.uid === uid && r.uid !== uid && !r.helpful })),
      };
    },
    'forum.reply'(uid, { id, body, anon }) {
      const p = getPost(uid, id);
      const r = { id: rid(), uid, pid: p.id, body: text(body, 3000, 'Answer'), anon: !!anon, at: now() };
      S.replies[r.id] = r;
      return act['forum.get'](uid, { id });
    },
    'forum.helpful'(uid, { rid: r0 }) {
      const r = findContent(uid, 'reply', r0);
      const p = S.posts[r.pid];
      if (p.uid !== uid) fail('FORBIDDEN', 'Only the asker can mark an answer helpful');
      if (r.uid === uid) fail('FORBIDDEN', 'You cannot mark your own answer helpful');
      if (!r.helpful) { r.helpful = true; if (S.users[r.uid]) S.users[r.uid].saplings++; }
      return act['forum.get'](uid, { id: p.id });
    },
    'forum.remove'(uid, { kind, id }) {
      const x = findContent(uid, kind, id);
      if (x.uid !== uid) fail('FORBIDDEN', 'You can only delete your own posts');
      if (kind === 'post') { for (const r of repliesOf(id)) delete S.replies[r.id]; delete S.posts[id]; } else delete S.replies[id];
      return {};
    },
    'forum.report'(uid, { kind, id, why }) {
      const x = findContent(uid, kind, id);
      if (x.uid === uid) fail('INPUT', 'You cannot report your own post');
      if (!S.reports.some(r => r.by === uid && r.id === id)) S.reports.push({ by: uid, kind: kind === 'post' ? 'post' : 'reply', id, why: String(why || '').slice(0, 200), at: now() });
      if (S.reports.filter(r => r.id === id).length >= HIDE_AFTER_REPORTS) x.hidden = true;
      return {};
    },
    'forum.block'(uid, { kind, id }) {
      const x = findContent(uid, kind, id);
      if (x.uid === uid) fail('INPUT', 'You cannot block yourself');
      // When blocking from an anonymous post, hide only that person's anonymous posts. If their named posts vanished too, it would reveal who they are.
      S.users[uid].blocks.push({ uid: x.uid, anonOnly: !!x.anon });
      return {};
    },

    'timer.start'(uid) { settle(uid); S.timers[uid].since = now(); return timerView(uid, false); },
    'timer.pause'(uid) { const grew = settle(uid); S.timers[uid].since = null; return timerView(uid, grew); },
    'timer.get'(uid) { return timerView(uid, settle(uid)); },

    'forest.list'(uid) {
      return Object.values(S.users).filter(u => u.publicForest && u.id !== uid).sort((a, b) => b.trees - a.trees || b.saplings - a.saplings).slice(0, 60).map(publicUser);
    },
    'forest.get'(uid, { id }) {
      const u = Object.hasOwn(S.users, id) ? S.users[id] : null;
      if (!u || (!u.publicForest && id !== uid)) fail('NOT_FOUND', 'This forest is private');
      return publicUser(u);
    },
  };

  if (!S.users['demo-a']) seedSample(S, now);

  return async function call(token, action, payload = {}) {
    if (Object.hasOwn(open, action)) { const r = await open[action](payload || {}); await save(); return r; }
    if (!Object.hasOwn(act, action)) fail('NOT_FOUND', 'Unknown action');
    const uid = token && Object.hasOwn(S.tokens, token) ? S.tokens[token] : null;
    if (!uid) fail('AUTH', 'Please choose a nickname first');
    const r = await act[action](uid, payload || {}, token);
    await save();
    return structuredClone(r);
  };
}

// Fictional classmates for the sample forum and forests. Every name contains "Sample".
function seedSample(S, now) {
  for (const [id, nick, trees, saplings] of [['demo-a', 'Sample Student A', 14, 3], ['demo-b', 'Sample Student B', 6, 8], ['demo-c', 'Sample Student C', 23, 1]])
    S.users[id] = { id, nick, trees, saplings, minutes: trees * 25, publicForest: true, blocks: [], at: now() };
  SAMPLE.posts.forEach((p, i) => {
    const pid = `demo-p${i}`;
    S.posts[pid] = { id: pid, uid: p.uid, hub: 'sample', title: p.title, body: p.body, anon: p.anon, lesson: SAMPLE.title, page: p.page, at: now() - (i + 1) * 5400000 };
    p.replies.forEach((r, j) => { S.replies[`${pid}r${j}`] = { id: `${pid}r${j}`, uid: r.uid, pid, body: r.body, anon: false, helpful: r.helpful, at: now() - i * 3600000 }; });
  });
}
