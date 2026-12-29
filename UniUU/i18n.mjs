// Languages. The code is written in English; the other languages live in locales/. English is the default, and the logo menu switches.
import * as de from './locales/de.mjs';
import * as zh from './locales/zh.mjs';
import { store } from './api.mjs';

const PACKS = { de, zh };
export const LANGS = [['en', 'English', 'en'], ['de', de.NAME, de.CODE], ['zh', zh.NAME, zh.CODE]]; // id, name, HTML code
export let lang, locale; let words, shapes;
const use = l => { lang = Object.hasOwn(PACKS, l) ? l : 'en'; words = PACKS[lang]?.WORDS || {}; shapes = null; locale = lang === 'en' ? 'en-GB' : PACKS[lang].CODE; document.documentElement.lang = LANGS.find(x => x[0] === lang)[2]; document.title = PACKS[lang]?.TITLE || 'UniUU'; };
export function setLang(l) { use(l); store.set('uniuu.lang', lang); }
use(store.get('uniuu.lang'));

// {0} inserts value 0; {0|tree|trees} picks singular or plural
const fill = (s, args) => s.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? args[i] : Number(args[i]) === 1 ? one : many));
// Whole-string lookup. Unknown strings come back unchanged, so text written by users is never touched
export const exact = s => (typeof s === 'string' && Object.hasOwn(words, s) ? words[s] : s);
// Sentences with numbers or names: L('Page {0}', n)
export const L = (key, ...args) => fill(exact(key), args.map(exact));
// Whole sentences from the server (errors, UU's fixed answers): try an exact match, then a pattern
export function tr(s) {
  if (typeof s !== 'string' || Object.hasOwn(words, s)) return exact(s);
  shapes ||= Object.keys(words).filter(k => /\{\d\}/.test(k) && !/\{\d\|/.test(k) && k.replace(/\{\d\}|[^a-z]/gi, '').length > 5).sort((a, b) => b.length - a.length).map(k => [new RegExp('^' + k.split(/\{\d\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]+?)') + '$'), words[k], [...k.matchAll(/\{(\d)\}/g)].map(m => +m[1])]);
  for (const [re, to, order] of shapes) { const m = s.match(re); if (m) { const a = []; order.forEach((n, i) => { a[n] = Object.hasOwn(words, m[i + 1]) ? words[m[i + 1]] : m[i + 1].split(', ').map(exact).join(lang === 'zh' ? '\u3001' : ', '); }); return fill(to, a); } }
  return s;
}
