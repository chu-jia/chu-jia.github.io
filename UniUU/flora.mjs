// Builds flowers and trees out of Gaussians. One brush stroke in paint.mjs is one Gaussian in space here.
import { rng, TREE_KINDS, kindOf } from './paint.mjs';

const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = v => Math.max(0, Math.min(255, v)), gain = (c, k) => c.map(v => clamp(v * k));
const unit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UP = [0, 1, 0], SUN = unit([-.45, .8, -.1]);
// Orthogonal axes with d as the long axis, roughly facing n
const frame = (d, n) => { const A = unit(d); let B = cross(n, A); if (Math.hypot(...B) < .01) B = cross([1, 0, .3], A); B = unit(B); return [A, B, unit(cross(A, B))]; };

const PAL = [
  { p: ['#ffffff', '#e9ecff', '#d8defa'], eye: ['#ffc93d', '#f08a24'], n: 12, w: .07, l: .17, up: .25 },
  { p: ['#ff5a57', '#ff7a68', '#e33b4b'], eye: ['#2b1634', '#5b2b4a'], n: 7, w: .13, l: .16, up: .55 },
  { p: ['#ff9fc0', '#ffdbe6', '#ec6f9b'], eye: ['#ec6f9b', '#ff9fc0'], n: 9, w: .12, l: .15, up: .5, full: 3 },
  { p: ['#4166e8', '#7c96ff', '#c4ccff'], spire: true },
  { p: ['#ffd24a', '#ffe07e', '#f7ae2b'], eye: ['#c9691a', '#ffe9a0'], n: 7, w: .12, l: .14, up: .6 },
  { p: ['#b79bff', '#d9c9ff', '#8d6cf0'], cup: true },
].map(k => ({ ...k, p: k.p.map(hex), eye: k.eye?.map(hex) }));

export const FLOWER_MAX = 34;
// Plants a flower at (x,y,z) and returns the number of Gaussians used. s is the full height
export function flower(S, i0, x, y, z, s, kind, seed, born) {
  const r = rng(seed), o = { x, y, z, born, sway: 0 }; let i = i0;
  const add = (p, d, n, sa, sb, sn, col, a, sway) => { const [A, B, N] = frame(d, n); o.sway = sway; S.put(i++, x + p[0] * s, y + p[1] * s, z + p[2] * s, A, B, N, sa * s, sb * s, sn * s, gain(col, .92 + r() * .16), a, o); };
  if (kind === 7) { // pink sapling
    for (let k = 0; k < 4; k++) add([0, .1 + k * .17, 0], UP, [0, 0, 1], .1, .022, .022, hex('#5b9a52'), 1, k * .03 * s);
    for (let k = 0; k < 12; k++) { const a = k * 2.4, h = .32 + k * .045, l = .2 - k * .008, d = [Math.cos(a), .75 + k * .06, Math.sin(a)]; add([Math.cos(a) * l * .7, h + l * .5, Math.sin(a) * l * .7], d, UP, l * .55, .055, .02, mix(hex('#ff6fa6'), hex('#ffe0ec'), r()), .95, .1 * s); }
    return i - i0;
  }
  if (kind === 6) { // a tuft of grass with tiny flowers
    for (let k = 0; k < 14; k++) { const a = r() * 6.28, t = r() * .16, d = [Math.cos(a) * .4, 1, Math.sin(a) * .4], h = .3 + r() * .28; add([Math.cos(a) * t + d[0] * h * .4, h * .5, Math.sin(a) * t + d[2] * h * .4], d, [0, 0, 1], h * .34, .017, .012, mix(hex('#2f7a55'), hex('#a7dd84'), r()), .9, .05 * s); }
    for (let k = 0; k < 16; k++) { const a = r() * 6.28, t = Math.sqrt(r()) * .26; add([Math.cos(a) * t, .42 + r() * .3, Math.sin(a) * t], [Math.cos(a), .4, Math.sin(a)], UP, .032, .028, .016, hex(r() < .55 ? '#ffffff' : '#ffc4da'), .95, .08 * s); }
    return i - i0;
  }
  const P = PAL[kind], top = P.spire ? .55 : .8, bend = [(r() - .5) * .16, (r() - .5) * .16], green = hex('#4f8f4a');
  for (let k = 0; k < 4; k++) { const t = (k + .5) / 4; add([bend[0] * t * t, top * t, bend[1] * t * t], [bend[0] * t, 1, bend[1] * t], [0, 0, 1], top / 7, .013, .013, mix(hex('#1d4a35'), green, t), .95, .11 * t * t * s); }
  for (let k = 0; k < 2; k++) { const a = r() * 6.28; add([Math.cos(a) * .09, .2 + k * .14, Math.sin(a) * .09], [Math.cos(a), .9, Math.sin(a)], UP, .085, .03, .01, mix(green, hex('#8cc76a'), r()), .9, .03 * s); }
  const cx = bend[0], cz = bend[1], sw = .11 * s;
  if (P.spire) { for (let k = 0; k < 26; k++) { const t = k / 26, a = k * 2.4, w = .1 * (1 - t) + .018; add([cx + Math.cos(a) * w, .42 + t * .56, cz + Math.sin(a) * w], [Math.cos(a), .5, Math.sin(a)], UP, .05 - t * .02, .034 - t * .014, .025, mix(P.p[0], P.p[1 + (r() < .3)], r() * .8 + t * .3), .95, sw); } return i - i0; }
  if (P.cup) { for (let k = 0; k < 9; k++) { const a = k * .698 * (k > 5 ? 2 : 1.5), w = k > 5 ? .03 : .07; add([cx + Math.cos(a) * w, .86, cz + Math.sin(a) * w], [Math.cos(a) * .28, 1, Math.sin(a) * .28], [Math.cos(a), 0, Math.sin(a)], .1, .05, .02, P.p[k % 3], .97, sw); } return i - i0; }
  // The flower head leans towards the path and the petals open around it
  const f = unit([(r() - .5) * .9, .75 + r() * .4, .55 + r() * .3]), e1 = unit(cross(f, [1, .1, 0])), e2 = cross(f, e1), at = (a, k, u) => [0, 1, 2].map(q => (e1[q] * Math.cos(a) + e2[q] * Math.sin(a)) * k + f[q] * u);
  for (let ring = 0; ring < (P.full || 1); ring++) { const n = Math.max(5, P.n - ring * 2), k = 1 - ring * .27; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + ring * .5 + (r() - .5) * .12, d = at(a, 1, P.up * (.5 + ring * .6)), c = at(a, P.l * .62 * k, ring * .035 + P.up * .04); add([cx + c[0], top + c[1], cz + c[2]], d, f, P.l * .4 * k, P.w * .46 * k, .012, mix(P.p[(j + ring) % 3], P.p[1], ring * .3), .97, sw); } }
  for (let j = 0; j < 4; j++) { const c = at(j * 1.57, .022, .04); add([cx + c[0], top + c[1], cz + c[2]], e1, f, .024, .024, .015, mix(...P.eye, r()), 1, sw); }
  return i - i0;
}

// A tree: curved trunk, branches and shaded clumps of leaves. w is the crown width, n the Gaussian budget
export function tree(S, i0, x, y, z, w, seed, n, { born, tag = 0 } = {}) {
  const r = rng(seed), [lo, mid, hi] = TREE_KINDS[kindOf(seed)].map(hex), o = { x, y, z, born, tag, sway: 0 }; let i = i0;
  const add = (p, d, nn, sa, sb, sn, col, a, sway) => { const [A, B, N] = frame(d, nn); o.sway = sway; S.put(i++, x + p[0] * w, y + p[1] * w, z + p[2] * w, A, B, N, sa * w, sb * w, sn * w, col, a, o); };
  const bark = hex('#7a5a72'), dark = hex('#33223f'), la = r() * 6.28, lean = .1 + r() * .12, H = .62, mid3 = t => [Math.cos(la) * lean * Math.sin(t * 2.2), t * H, Math.sin(la) * lean * Math.sin(t * 2.2)];
  const nt = Math.max(16, n * .1 | 0), nb = Math.max(12, n * .07 | 0), nl = n - nt - nb;
  for (let k = 0; k < nt; k++) { const t = Math.pow(k / nt, 1.15), a = k * 2.4, R = .05 * (1 - t * .6) + .045 * Math.exp(-t * 12), c = mid3(t), q = [Math.cos(a), 0, Math.sin(a)], lit = Math.max(0, q[0] * SUN[0] + q[2] * SUN[2]) + .25; add([c[0] + q[0] * R * .6, c[1] + .02, c[2] + q[2] * R * .6], [Math.cos(la) * lean, H * .8, Math.sin(la) * lean], q, .055, R * .6, R * .35, mix(dark, bark, Math.min(1, lit + r() * .35)), 1, t * .012 * w); }
  const tips = [], B = 6; for (let b = 0; b < B; b++) { const a = b * 2.4 + r(), L = .26 + r() * .12, s0 = mid3(.72 + b * .045), d = unit([Math.cos(a), .75 + r() * .5, Math.sin(a)]); tips.push([s0[0] + d[0] * L, s0[1] + d[1] * L, s0[2] + d[2] * L]); const m = Math.ceil(nb / B); for (let k = 0; k < m; k++) { const t = (k + .5) / m; add([s0[0] + d[0] * L * t, s0[1] + d[1] * L * t, s0[2] + d[2] * L * t], d, UP, L / m * .8, .017 * (1.3 - t), .017 * (1.3 - t), mix(dark, bark, r()), 1, .02 * w); } }
  const top = mid3(1), blobs = [...tips.map(p => [...p, .17 + r() * .05]), [top[0], top[1] + .22, top[2], .24], [top[0] - .14, top[1] + .33, top[2] + .06, .17], [top[0] + .15, top[1] + .34, top[2] - .06, .17], [top[0], top[1] + .46, top[2], .15]], area = blobs.reduce((s, b) => s + b[3] ** 2, 0), size = Math.min(2.1, Math.sqrt(700 / nl));
  let left = nl; blobs.forEach(([bx, by, bz, br], bi) => { const m = bi === blobs.length - 1 ? left : Math.round(nl * br * br / area); left -= m;
    for (let k = 0; k < m; k++) {
      const u = 1 - 2 * (k + .5) / m, a = k * 2.39996 + bi, q = Math.sqrt(1 - u * u), N = [q * Math.cos(a), u, q * Math.sin(a)], e = r(), deep = e < .2 ? .55 : e > .86 ? 1.12 + r() * .26 : .82 + r() * .3;
      const lit = Math.max(0, Math.min(1, .36 + (N[0] * SUN[0] + N[1] * SUN[1] + N[2] * SUN[2]) * .62 + (by - H - .1) * .4 + (r() - .5) * .34)) * (deep < .6 ? .35 : 1), col = lit < .5 ? mix(lo, mid, lit * 2) : mix(mid, hi, (lit - .5) * 1.9), t = r() * 6.28, tan = unit(cross(N, [Math.cos(t), .4, Math.sin(t)]));
      add([bx + N[0] * br * deep, by + N[1] * br * deep * .82, bz + N[2] * br * deep], tan, N, (.02 + r() * .02) * size * (deep > 1.1 ? .7 : 1), (.012 + r() * .009) * size * (deep > 1.1 ? .7 : 1), .009 * size, col.map(clamp), .96, .03 * w);
    } });
  return i - i0;
}
