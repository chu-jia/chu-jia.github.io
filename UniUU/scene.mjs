// The UniUU valley: grass, flowers, trees and sky. The whole site uses this one scene; changing page moves the camera.
import * as T from './vendor/three.module.min.js';
import { rng, hash } from './paint.mjs';
import { createSplats } from './splat.mjs';
import { flower, tree, FLOWER_MAX } from './flora.mjs';

T.ColorManagement.enabled = false;

// ---------- Terrain: JS and the shaders use the same formula ----------
const pathX = z => Math.sin(z * .07) * 4.5 + Math.sin(z * .031 + 1) * 4;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const height = (x, z) => {
  const d = Math.abs(x - pathX(z)), v = ss(1.3, 13, d);
  const dome = Math.pow(Math.abs(Math.sin(x * .19 + z * .05 + 1.1) * Math.cos(z * .15 - x * .035)) + .0001, .55);
  return v * (1.1 + 4.6 * dome + d * .13) + Math.sin(z * .09) * .5;
};
const GROUND = /* glsl */`
  float pathX(float z){ return sin(z*.07)*4.5 + sin(z*.031+1.)*4.; }
  float dome(vec2 p){ return pow(abs(sin(p.x*.19+p.y*.05+1.1)*cos(p.y*.15-p.x*.035))+.0001,.55); }
  float height(vec2 p){ float d=abs(p.x-pathX(p.y)); float v=smoothstep(1.3,13.,d); return v*(1.1+4.6*dome(p)+d*.13)+sin(p.y*.09)*.5; }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  uniform vec3 uRoot,uTip,uSun,uFog,uPath; uniform float uTime,uNight; uniform vec3 uMouse;
  vec3 fogged(vec3 c,float d){ return mix(c,uFog,1.-exp(-pow(d*.0135,1.7))); }
  vec3 moss(vec2 p){ float n=noise(p*.5)*.6+noise(p*2.3)*.4; float o=smoothstep(.18,.95,dome(p)); float d=abs(p.x-pathX(p.y));
    vec3 c=mix(uRoot,mix(uRoot,uTip,.62),o*.8+n*.3); return mix(c,uPath*(.8+n*.4),(1.-smoothstep(.5,2.1,d))*.55); }`;

// Colours of the day: morning, dusk, starry night
const DAY = [
  { top: '#4f8fe8', hor: '#cfe6ff', root: '#0f4a3c', tip: '#9fdc7c', sun: '#fff2c9', path: '#e7c6d9', tint: '#ffffff', night: 0 },
  { top: '#5a4bb8', hor: '#ffb59e', root: '#123c4a', tip: '#8fc79a', sun: '#ffb27a', path: '#f2a7c4', tint: '#ffdccf', night: .25 },
  { top: '#080d33', hor: '#3a3f9c', root: '#07202f', tip: '#2f9a94', sun: '#8fb4ff', path: '#7a86ff', tint: '#8f9be0', night: 1 },
].map(d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'string' ? new T.Color(v) : v])));

const HOME_Z = -172; // your own forest starts here

export function createScene(canvas, { calm = false } = {}) {
  let gl;
  try { gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { return null; }
  const small = Math.min(innerWidth, innerHeight) < 620;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.35 : 1.25);
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.setPixelRatio(ratio);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, .1, 260);
  const U = { uTime: { value: 0 }, uNight: { value: 0 }, uMouse: { value: new T.Vector3(0, -99, 0) }, uRoot: { value: new T.Color() }, uTip: { value: new T.Color() }, uSun: { value: new T.Color() }, uFog: { value: new T.Color() }, uPath: { value: new T.Color() }, uTop: { value: new T.Color() }, uTint: { value: new T.Color() }, uOff: { value: new T.Vector2() } };
  const mat = (o) => new T.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms || {}) }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'uniforms')) });
  const add = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; scene.add(x); return x; };

  // Sky
  add(new T.SphereGeometry(230, 32, 20), mat({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d=position/230.; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uTop; ${GROUND}
      float fbm(vec2 p){ return noise(p)*.5+noise(p*2.1)*.27+noise(p*4.3)*.15+noise(p*9.)*.08; }
      void main(){ float y=max(d.y,0.); vec3 c=mix(uFog,uTop,pow(smoothstep(-.02,.62,d.y),.62));
        vec2 q=d.xz/(y+.16); float f=fbm(q*1.1+vec2(uTime*.006,0.)); float b=fbm(q*vec2(3.,9.));
        c=mix(c,mix(uSun,vec3(1.),.35),smoothstep(.5,.78,f+b*.12)*.55*smoothstep(.03,.2,y)*(1.-uNight*.8));
        vec3 s=normalize(vec3(-.32,.3-uNight*.02,-1.)); float a=max(dot(normalize(d),s),0.); c+=uSun*(pow(a,10.)*.3+pow(a,900.)*.9);
        vec2 g=floor(vec2(atan(d.x,-d.z)*210.,d.y*260.)); float st=step(.997,hash(g))*smoothstep(.5,.1,length(fract(vec2(atan(d.x,-d.z)*210.,d.y*260.))-.5))*uNight*smoothstep(.06,.4,d.y); c+=st*(.55+.45*sin(uTime*2.+hash(g+3.)*40.));
        gl_FragColor=vec4(c,1.); }`,
  })).renderOrder = -1;

  // Ground
  const ground = new T.PlaneGeometry(150, 130, small ? 150 : 240, small ? 130 : 210); ground.rotateX(-Math.PI / 2);
  add(ground, mat({
    vertexShader: `uniform vec2 uOff; varying vec3 w; ${GROUND} void main(){ vec2 p=position.xz+uOff; w=vec3(p.x,height(p),p.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; ${GROUND} void main(){ float e=.12; vec3 n=normalize(vec3(height(w.xz-vec2(e,0.))-height(w.xz+vec2(e,0.)),2.*e,height(w.xz-vec2(0.,e))-height(w.xz+vec2(0.,e))));
      float l=max(dot(n,normalize(vec3(-.45,.75,-.35))),0.); vec3 c=moss(w.xz)*(.5+.62*l)+uSun*pow(l,6.)*.06; float s=noise(w.xz*vec2(16.,5.)); c*=.86+s*.28; gl_FragColor=vec4(fogged(c,length(w-cameraPosition)),1.); }`,
  }));

  // ---------- Gaussian splats: grass, flowers, trees, moss ----------
  const GRASS = small ? 20000 : 62000, SPAN = small ? 30 : 38, FIXED = small ? 750 : 1750, PLANT = 90, TREES = 84, MIST = 150, TN = small ? 420 : 900, MOSS = small ? 7000 : 17000, MINE = small ? 40000 : 110000, SPROUT = 200 * 16;
  const at = {}; let MAX = 0; for (const [k, n] of [['grass', GRASS], ['moss', MOSS], ['mist', MIST], ['trees', TREES * TN], ['flowers', FIXED * FLOWER_MAX], ['plant', PLANT * FLOWER_MAX], ['mine', MINE], ['sprout', SPROUT]]) { at[k] = MAX; MAX += Math.ceil(n / 512) * 512; }
  const cloud = createSplats({ gl, scene, uniforms: U, GROUND, max: MAX, grass: GRASS, span: SPAN }), used = { moss: 0, mist: 0, trees: 0, flowers: 0, plant: 0, mine: 0, sprout: 0 };
  const ranges = () => cloud.ranges(Object.entries(used).map(([k, n]) => [at[k], at[k] + n]));
  { const r = rng(7); for (let i = 0; i < GRASS; i++) cloud.seed(i, r(), r(), r(), r(), r()); }
  { const r = rng(11); // moss: large flat Gaussians that make the far hills look soft
    for (let i = 0; i < MOSS; i++) { const z = 16 - r() * 262, x = pathX(z) + (r() < .5 ? -1 : 1) * (.8 + r() * r() * 34), y = height(x, z), e = .3, n = [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)], l = Math.hypot(...n), N = n.map(v => v / l), t = r() * 6.28, k = .16 + r() * .34 + Math.abs(x - pathX(z)) * .012;
      let A = [Math.cos(t), 0, Math.sin(t)]; const d = A[0] * N[0] + A[2] * N[2]; A = [A[0] - d * N[0], -d * N[1], A[2] - d * N[2]]; const q = Math.hypot(...A); A = A.map(v => v / q); const B = [N[1] * A[2] - N[2] * A[1], N[2] * A[0] - N[0] * A[2], N[0] * A[1] - N[1] * A[0]], c = r() * 255;
      cloud.put(at.moss + i, x, y + .05, z, A, B, N, k, k * .5, k * .22, [c, r() < .2 ? 255 : 40, 0], .75, { x, y, z, sway: 0, tag: -2 }); } used.moss = MOSS; }
  { const r = rng(31); for (let i = 0; i < MIST; i++) { const z = 6 - r() * 240, x = pathX(z) + (r() - .5) * 26, y = height(x, z) + .8 + r() * 5, k = 1.4 + r() * 2.2; cloud.put(at.mist + i, x, y, z, [1, 0, 0], [0, 1, 0], [0, 0, 1], k * 1.7, k * .6, k, [r() * 255, 0, 0], .05 + r() * .06, { x, y, z, sway: .4, tag: -3 }); } used.mist = MIST; }
  { const r = rng(21); let i = 0, n = at.flowers;
    while (i < FIXED) {
      const z = 14 - r() * 250, near = r() < .55, s = r() < .5 ? -1 : 1, d = near ? 1.1 + r() * r() * 3.2 : 3 + r() * 14, x = pathX(z) + s * d;
      if (z < HOME_Z - .5 && z > HOME_Z - 10.5 && d < 8 && r() < .74) continue; // keep room for the sprites
      const patch = Math.sin(x * .5) * Math.cos(z * .4); if (!near && patch < -.1) continue;
      const kind = r() < .16 ? 6 : near ? [0, 2, 4, 1, 5, 0][r() * 6 | 0] : [3, 1, 0, 5, 2, 4, 3][Math.floor((patch + 1) * 2.6 + r() * 1.7) % 7];
      n += flower(cloud, n, x, height(x, z) - .05, z, (kind === 3 ? 1.25 : .82) * (.65 + r() * .75), kind, i * 7 + 3); i++;
    } used.flowers = n - at.flowers; }
  let planted = 0;
  const plant = (x, z, kind = Math.random() * 6 | 0) => { const i = at.plant + planted++ % PLANT * FLOWER_MAX, n = flower(cloud, i, x, height(x, z) - .05, z, 1.05 + Math.random() * .5, kind, Math.random() * 1e6 | 0, U.uTime.value + Math.random() * .25); for (let k = n; k < FLOWER_MAX; k++) cloud.put(i + k, 0, -99, 0, [1, 0, 0], [0, 1, 0], [0, 0, 1], 0, 0, 0, [0, 0, 0], 0, { x: 0, y: -99, z: 0 }); used.plant = Math.min(planted, PLANT) * FLOWER_MAX; cloud.flush(i, i + FLOWER_MAX); ranges(); };
  // Trees along the path. The two nearest rows are tall and lean over it; none of them mix with your own forest
  { const r = rng(5); let n = at.trees; for (let i = 0; i < TREES; i++) { const z = -4 - i * 1.7, s = i % 2 ? 1 : -1, close = i % 5 < 2, d = close ? 5.4 + r() * 2.2 : 8.5 + r() * 14, x = pathX(z) + s * d; if (z < HOME_Z + 26) break; n += tree(cloud, n, x, height(x, z) - .2, z, (close ? 5.4 : 3.8) + r() * 3, 1600 + i * 4 + [1, 2, 0, 1, 3][i % 5], close ? TN : TN * .62 | 0); } used.trees = n - at.trees; }

  // Your forest
  let spots = [];
  const growForest = ({ id, trees, saplings }, from) => {
    const r = rng(hash(id)), nt = Math.min(trees, 400), ns = Math.min(saplings, 200), each = Math.min(TN, Math.floor(MINE / Math.max(1, nt))); let n = at.mine; spots = [];
    for (let i = 0; i < nt; i++) {
      const s = i % 2 ? 1 : -1, row = i / 2 | 0, z = HOME_Z - 9 - (row * 2.3 + r() * 1.6) % 46, d = 3.6 + (row * 3.1 + r() * 3) % 15, x = pathX(z) + s * d, w = 2.3 + r() * 1.5;
      n += tree(cloud, n, x, height(x, z) - .15, z, w, hash(`${id}:t${i}`), each, { tag: i + 1, born: i >= from ? U.uTime.value + .15 + Math.min(1.8, (i - from) * .05) : -99 }); spots.push({ x, z, y: height(x, z) + w * .75, w });
    }
    used.mine = n - at.mine; cloud.flush(at.mine, n); n = at.sprout;
    for (let i = 0; i < ns; i++) { const z = HOME_Z - 5.5 - (i * 1.37 + r()) % 24, s = i % 2 ? 1 : -1, x = pathX(z) + s * (1.5 + r() * 2.2); n += flower(cloud, n, x, height(x, z) - .05, z, 1.1, 7, i + 9, from === 0 ? U.uTime.value + .3 + i * .06 : -99); }
    used.sprout = n - at.sprout; cloud.flush(at.sprout, n); ranges();
  };
  ranges();

  // ---------- Sprites: one per course. They hop, chase and hide in the grass, and line up when called ----------
  // One image per form with four cells: front, side (facing left), back, cheering
  const FORM = [{ s: 1.15, hop: .34, pace: 1.7, step: .55 }, { s: 1.45, hop: .72, pace: 2.3, step: .95 }, { s: 1.95, fly: .75, pace: 1.5 }, { s: 2.25, hop: .3, pace: 1.9, step: 1.15 }];
  const loader = new T.TextureLoader(), elfTex = [], elfGeo = new T.PlaneGeometry(1, 1, 1, 1); elfGeo.translate(0, .488, 0);
  const texOf = k => elfTex[k] ||= loader.load(new URL(`./img/s${k}.webp`, import.meta.url).href, () => poke(), undefined, e => console.warn('sprite image did not load', e));
  const elves = new Map(); let band = [], lined = false, onElves = null, elfHot = -1;
  const roam = () => { const z = HOME_Z - 7.5 - Math.random() * 8, side = Math.random() < .5 ? -1 : 1; return [pathX(z) + side * (.6 + Math.random() * (cam.aspect < 1 ? 2.1 : 4.6)), z]; };
  const hop = (e, x, z) => { e.fx = e.x; e.fz = e.z; e.nx = x; e.nz = z; e.t = 0; };
  const go = (e, x, z) => { e.tx = x; e.tz = z; };
  // What to play: stroll, hide and seek, chase, hop on the spot, nap
  const play = e => {
    const r = Math.random(); e.act = 'roam'; e.time = 3 + Math.random() * 4; const others = band.filter(o => o !== e);
    if (r < .3) { e.act = 'hide'; e.time = 2.6 + Math.random() * 3.4; go(e, ...roam()); }
    else if (r < .5 && others.length) { e.act = 'chase'; e.pal = others[Math.random() * others.length | 0]; e.time = 5; }
    else if (r < .62) { e.act = 'bounce'; e.time = 1.6 + Math.random(); go(e, e.x, e.z); }
    else if (e.k === 0 && r < .84) { e.act = 'nap'; e.time = 4 + Math.random() * 3; go(e, e.x, e.z); }
    else go(e, ...roam());
  };
  const setElves = (list, fn) => {
    for (const e of elves.values()) e.m.visible = false; band = []; onElves = fn || null; elfHot = -1;
    for (const { id, stage } of list || []) {
      let e = elves.get(id);
      if (!e) {
        const u = { uTex: { value: texOf(stage) }, uAt: { value: new T.Vector3() }, uSq: { value: new T.Vector2(1, 1) }, uLean: { value: 0 }, uView: { value: new T.Vector2(0, 1) }, uLit: { value: 0 } };
        const m = add(elfGeo, mat({ blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, uniforms: u, // canvas alpha stays 1, or the page shines through as a white rim
          vertexShader: `uniform vec3 uAt; uniform vec2 uSq,uView; uniform float uLean; varying vec2 v; varying float k; ${GROUND} void main(){ vec2 d=normalize(cameraPosition.xz-uAt.xz); vec2 s=vec2(d.y,-d.x); vec3 w=uAt; w.xz+=s*(position.x*uSq.x+uLean*position.y); w.y+=position.y*uSq.y; float x=uView.y>0.?uv.x:1.-uv.x; v=vec2((x*.984+.008+uView.x)/4.,uv.y); k=length(w-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
          fragmentShader: `uniform sampler2D uTex; uniform vec3 uTint; uniform float uLit; varying vec2 v; varying float k; ${GROUND} void main(){ vec4 t=texture2D(uTex,v); float a=(t.a-.42)/max(fwidth(t.a),.0001)+.5; if(a<.05) discard; vec3 c=mix(t.rgb*mix(vec3(1.),uTint,.35),t.rgb,uNight)*(1.+uLit*.1); gl_FragColor=vec4(fogged(c,k*.4),clamp(a,0.,1.)); }` }));
        const [x, z] = roam(); m.renderOrder = 5; e = { id, m, u, x, z, fx: x, fz: z, nx: x, nz: z, tx: x, tz: z, t: 1, wait: Math.random() * 2, time: Math.random() * 2, act: 'roam', lean: 0, land: 9, up: 0, sink: 0, dir: 1, view: 0, turn: 0, ph: Math.random() * 9 }; elves.set(id, e);
      }
      e.k = stage; e.f = FORM[stage]; e.u.uTex.value = texOf(stage); e.m.visible = true; band.push(e);
    }
    line(lined || calm);
  };
  const line = on => {
    lined = on; const n = band.length; let D = 10.5, half, per; // more than two rows: stand further away
    for (;;) { half = Math.tan(cam.fov * Math.PI / 360) * D * cam.aspect; per = Math.max(2, Math.min(n || 1, Math.floor((half * 2 - .3) / (cam.aspect < 1 ? 1.75 : 2.25)))); if (Math.ceil(n / per) <= 2 || D > 22) break; D += 1.5; }
    band.forEach((e, i) => { e.pal = null; if (!on) { e.rise = 0; e.time = 0; e.wait = Math.random() * .8; return; } const row = i / per | 0, cnt = Math.min(per, n - row * per); e.act = 'line'; go(e, pathX(HOME_Z - 9) + (i % per - (cnt - 1) / 2) * Math.min(2.9, half * 1.92 / per), HOME_Z + 1.5 - D); e.rise = row * (cam.aspect < 1 ? 3.05 : 2.75) + .24; e.wait = i * .05; });
    if (calm) band.forEach(e => { e.x = e.nx = e.fx = e.tx; e.z = e.nz = e.fz = e.tz; e.t = 1; e.up = e.rise || 0; e.sink = 0; e.view = 0; });
  };
  const moveElves = dt => {
    if (!band.length) return; const p = new T.Vector3(), out = [], T0 = U.uTime.value;
    band.forEach((e, i) => {
      const f = e.f, hot = i === elfHot; e.time -= dt; e.land += dt; e.turn -= dt;
      if (!lined && e.time <= 0 && e.t >= 1) play(e);
      if (e.act === 'chase' && e.pal) go(e, e.pal.x + (e.pal.x > e.x ? -1.1 : 1.1), e.pal.z + .3);
      const dx = e.tx - e.x, dz = e.tz - e.z, far = Math.hypot(dx, dz); let vx = 0, air = 0, vz = 0;
      if (f.fly) { // Moonwing glides and never lands
        const sp = Math.min(far * 1.6, (lined ? 6 : e.act === 'chase' ? 2.6 : 1.5)) * dt; if (far > .03) { vx = dx / far; vz = dz / far; e.x += vx * sp; e.z += vz * sp; } if (far < .25) vx = vz = 0;
      } else if (e.t < 1) {
        e.t = Math.min(1, e.t + dt * f.pace * (lined ? 1.7 : e.act === 'chase' ? 1.3 : 1)); e.x = e.fx + (e.nx - e.fx) * e.t; e.z = e.fz + (e.nz - e.fz) * e.t; vx = e.nx - e.fx; vz = e.nz - e.fz; air = Math.sin(Math.PI * e.t); if (e.t === 1) { e.land = 0; e.wait = lined ? .02 : e.act === 'chase' ? .05 : .08 + Math.random() * .25; }
      } else if ((e.wait -= dt) <= 0) {
        if (far > .12) { const s = Math.min(1, f.step * (lined ? 1.4 : 1) / far); hop(e, e.x + dx * s, e.z + dz * s); } else if (hot || e.act === 'bounce') { hop(e, e.x, e.z); } else if (lined) { e.wait = 1.5 + Math.random() * 4; if (Math.random() < .35) hop(e, e.x, e.z); } else e.wait = .3;
      }
      const there = far < .3, hide = e.act === 'hide' && there && !hot && !lined && e.time > .7; // crouch in the grass with only the top showing, then jump out
      e.sink += ((hide ? (Math.sin(T0 * 1.3 + e.ph) > .82 ? .42 : .7) : 0) - e.sink) * Math.min(1, dt * (hide ? 5 : 9));
      e.up += ((e.rise || 0) - e.up) * (calm ? 1 : Math.min(1, dt * 3));
      // Turning: side view when moving sideways, back view when moving away, front view when standing still
      let view = 0; if (!there || e.t < 1) { if (Math.abs(vx) > Math.abs(vz) * .8 && Math.abs(vx) > .02) { view = 1; e.dir = vx < 0 ? 1 : -1; } else if (vz < -.02) view = 2; } if (hot || (lined && there && e.land < .7 && !f.fly) || (e.act === 'bounce' && e.t < 1)) view = 3;
      if (view !== e.view && e.turn <= 0) { e.view = view; e.turn = .16; }
      const wing = f.fly ? 1 + Math.sin(T0 * 9 + e.ph) * .035 : 1, breath = Math.sin(T0 * (e.act === 'nap' ? 1.5 : 2.4) + e.ph) * (e.act === 'nap' ? .035 : .014);
      const sq = e.t < 1 ? 1 + air * .1 : 1 - .16 * Math.exp(-e.land * 8) * Math.cos(e.land * 21) + breath;
      e.lean += ((e.t < 1 ? vx * .1 : f.fly ? vx * .16 : 0) - e.lean) * Math.min(1, dt * 7);
      const lift = f.fly ? f.fly * (1 - e.sink) + Math.sin(T0 * 1.7 + e.ph) * .16 : air * f.hop * (hot ? 1.5 : 1), S = f.s * (hot ? 1.06 : 1);
      e.u.uAt.value.set(e.x, height(e.x, e.z) + e.up + (e.up > .5 ? Math.sin(T0 * 1.6 + e.ph) * .07 : 0) + lift - e.sink * S - .04, e.z); e.u.uSq.value.set(S * (2 - sq) * wing, S * sq); e.u.uLean.value = e.lean; e.u.uView.value.set(e.view, e.view === 1 ? e.dir : 1); e.u.uLit.value = hot ? 1 : 0;
    });
    let best = -1, bd = 1e9;
    band.forEach((e, i) => { const a = e.u.uAt.value, S = e.f.s; const still = lined && Math.hypot(e.tx - e.x, e.tz - e.z) < .12; p.set(a.x, (still ? height(e.x, e.z) + (e.rise || 0) + (e.f.fly || 0) : a.y) + S * .5, a.z); const d = p.distanceTo(cam.position); p.project(cam); const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H, s = H / (2 * Math.tan(cam.fov * Math.PI / 360) * d) * S; out.push({ x, y: y - s * .54, cy: y, r: s * .46 }); if (ptr.on && Math.hypot(x - ptr.cx, y - ptr.cy) < s * .46 && d < bd) { bd = d; best = i; } });
    if (best !== elfHot) { elfHot = best; if (best >= 0) { band[best].wait = 0; band[best].turn = 0; } } band.at = out; onElves?.(out, elfHot);
  };

  // Fireflies
  const F = small ? 90 : 240, fg = new T.BufferGeometry(); { const r = rng(3), p = new Float32Array(F * 3); for (let i = 0; i < p.length; i++) p[i] = r(); fg.setAttribute('position', new T.BufferAttribute(p, 3)); }
  const flies = new T.Points(fg, mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPx: { value: ratio } },
    vertexShader: `uniform vec2 uOff; uniform float uPx; varying float a; ${GROUND} void main(){ vec2 o=uOff-17.; vec2 p=mod(position.xz*34.-o+vec2(sin(uTime*.3+position.y*40.),cos(uTime*.23+position.x*50.))*1.4,34.)+o; vec3 w=vec3(p.x,height(p)+.5+position.y*3.4+sin(uTime*.6+position.x*30.)*.4,p.y); a=(.35+.65*sin(uTime*1.6+position.x*90.))*(.3+.7*uNight); vec4 m=viewMatrix*vec4(w,1.); gl_PointSize=uPx*70./max(1.,-m.z); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float a; uniform vec3 uSun; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=pow(max(0.,1.-d),3.)+smoothstep(.22,.1,d)*.7; gl_FragColor=vec4(mix(uSun,vec3(1.,.93,.55),uNight),1.)*g*max(a,0.); }` })); flies.frustumCulled = false; scene.add(flies);

  // ---------- Camera ----------
  // Lift the picture so the nearest sprite stands above the buttons; floor is the top edge of the buttons in pixels, side the top of the helper in the corner
  let floor = 0, side = 0, shift = 0;
  const clear = e => {
    let want = 0;
    if (floor && band.length && S.mode === 'home') { const z = lined ? band.reduce((m, b) => Math.max(m, b.tz), -1e9) : HOME_Z - 7.5, x = pathX(z), q = new T.Vector3(x, height(x, z) - .1, z).project(cam); want = Math.max(0, Math.min(H * .3, (1 - q.y) / 2 * H + shift - (lined && band.length > 1 && cam.aspect < 1 ? side : floor) + 12)); }
    shift += (want - shift) * e; if (shift < .5 && !want) { if (cam.view?.enabled) cam.clearViewOffset(); shift = 0; } else cam.setViewOffset(W, H, 0, shift, W, H);
  };
  const S = { walk: 0, time: 0, mode: 'walk', turn: 0, deep: 0 }, now = { z: 9, y: 3, time: 0, lift: 0, mx: 0, my: 0, turn: 0 }, ptr = { x: 0, y: 0, on: false };
  let W = 1, H = 1, on = true, raf = 0, last = 0, slow = 0, onHover = null, hot = -1;
  const size = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 60 : 46; cam.updateProjectionMatrix(); cloud.resize(gl.domElement.width, gl.domElement.height, cam.fov); };
  const ray = new T.Raycaster(), v2 = new T.Vector2(), hit = new T.Vector3();
  const pick = (cx, cy) => { v2.set(cx / W * 2 - 1, 1 - cy / H * 2); ray.setFromCamera(v2, cam); const { origin: o, direction: d } = ray.ray; for (let t = 1.5; t < 60; t += .12 + t * .012) { hit.copy(d).multiplyScalar(t).add(o); if (hit.y < height(hit.x, hit.z)) return hit; } return null; };
  const paintTime = t => { const i = Math.min(1, Math.floor(t)), k = Math.min(1, t - i), a = DAY[i], b = DAY[i + 1]; for (const [u, n] of [['uTop', 'top'], ['uFog', 'hor'], ['uRoot', 'root'], ['uTip', 'tip'], ['uSun', 'sun'], ['uPath', 'path'], ['uTint', 'tint']]) U[u].value.copy(a[n]).lerp(b[n], k); U.uNight.value = a.night + (b.night - a.night) * k; };
  const frame = (dt, snap) => {
    const e = snap ? 1 : 1 - Math.exp(-dt * 3.2), goal = S.mode === 'walk' ? 9 - S.walk * 150 : S.mode === 'forest' ? HOME_Z + 5 - S.deep * 36 : HOME_Z + 1.5;
    now.z += (goal - now.z) * (Math.abs(goal - now.z) > 60 && S.mode !== 'walk' ? 1 : e); now.time += (S.time - now.time) * e; now.lift += ((S.mode === 'forest' ? 2.6 : S.mode === 'home' ? 1.2 : 0) - now.lift) * e;
    now.mx += (ptr.x - now.mx) * e; now.my += (ptr.y - now.my) * e; now.turn += (S.turn - now.turn) * e;
    if (!calm) U.uTime.value += dt;
    paintTime(now.time);
    const z = now.z, x = pathX(z), bob = calm ? 0 : Math.sin(z * 1.1) * .06;
    cam.position.set(x + now.mx * .7, height(x, z) + 2.15 + now.lift + bob - now.my * .25, z);
    const lz = z - 13; cam.lookAt(pathX(lz) * .75 + x * .25 + now.mx * (S.mode === 'walk' ? 5.5 : 2.4) + now.turn, height(pathX(lz), lz) + 2.7 + now.lift * .5 - now.my * 1.1, lz);
    cam.updateMatrixWorld(); clear(e); U.uOff.value.set(Math.round(x), Math.round(z - 20));
    if (ptr.on) { const p = pick(ptr.cx, ptr.cy); if (p) U.uMouse.value.lerp(p, snap ? 1 : 1 - Math.exp(-dt * 11)); }
    if (S.mode !== 'walk' && ptr.on && onHover) { let best = -1, bd = 1e9; const p = new T.Vector3(); spots.forEach((s, i) => { p.set(s.x, s.y, s.z); const dist = p.distanceTo(cam.position); p.project(cam); const px = (p.x + 1) / 2 * W, py = (1 - p.y) / 2 * H, rad = s.w * .5 * H / dist * 1.1; if (p.z < 1 && Math.hypot(px - ptr.cx, py - ptr.cy) < rad && dist < bd) { bd = dist; best = i; } }); if (best !== hot) { hot = best; cloud.U.uHot.value = best; onHover(best, ptr); } }
    moveElves(dt); cloud.U.uReveal.value = calm ? 1e3 : Math.min(1e3, cloud.U.uReveal.value + dt * (6 + cloud.U.uReveal.value * .9)); cloud.sort(cam, snap); gl.render(scene, cam);
  };
  const loop = t => { raf = requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; if (dt > .034) slow++; else slow = Math.max(0, slow - .5); if (slow > 50 && ratio > .7) { slow = 0; ratio *= .8; gl.setPixelRatio(ratio); if (ratio < 1) cloud.grass = Math.floor(cloud.grass * .75); size(); } frame(dt); };
  const run = () => { cancelAnimationFrame(raf); if (on && !document.hidden) { if (calm) frame(.016, true); else { last = performance.now(); raf = requestAnimationFrame(loop); } } };
  const poke = () => { if (calm && on) frame(.016, true); };
  addEventListener('resize', () => { size(); line(lined); if (on) poke(); else frame(.016, true); }); document.addEventListener('visibilitychange', run);
  addEventListener('pointermove', e => { ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.on = true; if (!calm) { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; } }, { passive: true });
  cloud.U.uReveal.value = calm ? 1e3 : 0; size(); run();

  return {
    walk(p) { S.mode = 'walk'; S.walk = p; S.time = Math.min(2, p * 2.15); poke(); },
    stay(mode) { S.mode = mode; S.deep = 0; const h = new Date().getHours(); S.time = h >= 7 && h < 16 ? .25 : h >= 16 && h < 19 ? 1 : h >= 5 && h < 7 ? .8 : 1.75; poke(); },
    time(t) { S.time = t; poke(); }, turn(t) { S.turn = t; poke(); },
    // from: the first tree to animate; leave it out to show them all at once
    forest(f, from = Infinity) { growForest(f, calm ? Infinity : from); poke(); }, deep(d) { S.deep = Math.max(0, Math.min(1, d)); poke(); return S.deep; },
    bloom(cx, cy, n = 5) { const p = pick(cx, cy); if (!p) return false; const { x, z } = p; for (let i = 0; i < n; i++) plant(x + (Math.random() - .5) * 1.7, z + (Math.random() - .5) * 1.7); poke(); return true; },
    elves(list, fn) { setElves(list, fn); poke(); }, line(on) { line(on || calm); poke(); }, floor(y, corner = y) { floor = y; side = Math.min(y, corner); poke(); }, elfAt(x, y) { return (band.at || []).findIndex(p => Math.hypot(p.x - x, p.cy - y) < p.r); },
    hover(fn) { onHover = fn; }, show(v) { if (on === v) return; if (!v && on) { cloud.U.uReveal.value = 1e3; frame(.016, true); } on = v; run(); },
    snap() { frame(.016, true); }, tick(dt) { frame(dt); }, stats: () => ({ splats: cloud.n, sortMs: cloud.ms }), state: now,
  };
}
