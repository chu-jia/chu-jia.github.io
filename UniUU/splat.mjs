// Gaussian splatting renderer: the world is made of hundreds of thousands of soft 3D ellipsoids (Gaussians).
// Each has a centre, a covariance (size and direction) and a colour. Every frame they are projected to soft ellipses and blended from far to near.
import * as T from './vendor/three.module.min.js';

const ROW = 512; // 512 Gaussians per texture row, 4 texels each
// tag: 0 plain; -1 grass (repeats around the camera); -2 ground moss; -3 light mist; above 0 a tree that can be pointed at
export function createSplats({ gl, scene, uniforms, GROUND, max, grass, span }) {
  const rows = Math.ceil(max / ROW), D = new Float32Array(rows * ROW * 16), C = new Uint8Array(rows * ROW * 4);
  const data = new T.DataTexture(D, ROW * 4, rows, T.RGBAFormat, T.FloatType), color = new T.DataTexture(C, ROW, rows, T.RGBAFormat, T.UnsignedByteType);
  data.needsUpdate = color.needsUpdate = true;
  const U = { ...uniforms, tData: { value: data }, tColor: { value: color }, uView: { value: new T.Vector2(1, 1) }, uFocal: { value: 1 }, uHot: { value: -1 }, uSpan: { value: span }, uReveal: { value: 1e3 } };
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, 2, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const order = new T.InstancedBufferAttribute(new Float32Array(max), 1); order.setUsage(T.DynamicDrawUsage); geo.setAttribute('idx', order); geo.instanceCount = 0;
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide,
    vertexShader: `precision highp float; precision highp sampler2D; attribute float idx; uniform sampler2D tData,tColor; uniform vec2 uView,uOff; uniform float uFocal,uHot,uSpan,uReveal; uniform vec3 uTint; varying vec2 v; varying vec4 c; ${GROUND}
      void main(){ int i=int(idx+.5); ivec2 q=ivec2((i%${ROW})*4,i/${ROW}); vec4 a=texelFetch(tData,q,0),b=texelFetch(tData,q+ivec2(1,0),0),e=texelFetch(tData,q+ivec2(2,0),0),r=texelFetch(tData,q+ivec2(3,0),0); c=texelFetch(tColor,ivec2(i%${ROW},i/${ROW}),0);
        vec3 w; mat3 S; float bias=.35; gl_Position=vec4(0.,0.,2.,1.);
        if(e.w<-.5&&e.w>-1.5){ // Grass: each blade is one long thin Gaussian, bent by wind and mouse
          vec2 o=uOff-uSpan*.5,p=mod(a.xy*uSpan-o,uSpan)+o; float far=length(p-cameraPosition.xz),d=abs(p.x-pathX(p.y));
          float h=(.22+a.z*.5)*(.3+.7*smoothstep(.6,2.6,d))*(1.-smoothstep(uSpan*.34,uSpan*.5,far)); if(h<.02) return; float t=a.w*6.283;
          float wind=sin(uTime*1.3+p.x*.35+p.y*.22)*.5+sin(uTime*2.7+p.x*.9)*.2; vec2 lean=vec2(.55,.2)*wind*.4+vec2(sin(t*3.),cos(t*5.))*.5;
          vec2 m=p-uMouse.xz; float md=length(m)+.001; lean+=m/md*smoothstep(2.6,0.,md)*1.6; vec3 dir=normalize(vec3(lean.x,1.,lean.y));
          w=vec3(p.x,height(p),p.y)+dir*h*.46; float L=h*.3,W=.011+a.z*.013+far*.0011; S=outerProduct(dir,dir)*(L*L-W*W)+mat3(W*W);
          c.rgb=mix(moss(p),mix(uTip,uSun,.1+a.z*.3),.04+.8*a.z*smoothstep(.15,.75,noise(p*.33)+.25))*(.6+c.r*.62)+uSun*smoothstep(2.4,0.,md)*.12; c.a*=.9;
        } else {
          float age=max(uTime-e.z,0.),g=age>3.?1.:1.-exp(-age*3.2)*cos(age*7.5); if(g<.02) return; vec3 k=(a.xyz-r.xyz)*g; w=r.xyz+k;
          S=mat3(b.x,b.y,b.z,b.y,b.w,e.x,b.z,e.x,e.y)*g*g; vec2 m=r.xz-uMouse.xz; float md=length(m)+.01,s=a.w,ph=r.w; float hot=(e.w>.5&&abs(uHot+1.-e.w)<.5)?1.:0.;
          w.xz+=(vec2(sin(uTime*1.1+ph)*.5+sin(uTime*2.3+ph*2.)*.18,cos(uTime*.9+ph)*.3)+m/md*smoothstep(2.6,0.,md)*2.4)*s; w.y+=sin(uTime*1.7+ph+a.x*3.)*s*.12;
          if(e.w<-2.5){ c.rgb=mix(uFog,uSun,c.r)*(1.-uNight*.35); c.a*=smoothstep(2.,9.,distance(w,cameraPosition)); } // light mist between the trees
          else if(e.w<-1.5){ c.rgb=moss(w.xz)*(.62+c.r*.75)+uSun*c.g*.12; bias=1.4; }
          else { float lum=dot(c.rgb,vec3(.3,.6,.1)); c.rgb=mix(c.rgb*uTint,c.rgb*mix(vec3(.42,.5,.95),vec3(.95,.92,1.1),lum),uNight*.8)+uSun*pow(lum,3.)*.12*(1.-uNight)+hot*.14; }
        }
        vec4 p=viewMatrix*vec4(w,1.); float z=-p.z; if(z<.35) return;
        // Opening: the Gaussians light up in rings, moving away from the camera
        float on=smoothstep(0.,7.,uReveal-z); if(on<=0.) return; c.rgb+=uSun*(1.-on)*.8;
        mat3 V=mat3(viewMatrix); S=V*S*transpose(V); float f=uFocal/z; vec3 jx=vec3(f,0.,f*p.x/z),jy=vec3(0.,f,f*p.y/z); vec3 sx=S*jx,sy=S*jy;
        float A=dot(jx,sx)+.35,B=dot(jx,sy),E=dot(jy,sy)+.35,mid=(A+E)*.5,rad=length(vec2((A-E)*.5,B)),l1=mid+rad,l2=max(mid-rad,.1);
        vec2 u=abs(B)<1e-4?(A>=E?vec2(1.,0.):vec2(0.,1.)):normalize(vec2(B,l1-A)); vec2 M=min(sqrt(2.*l1),900.)*u*mix(.25,1.,on),N=min(sqrt(2.*l2),900.)*vec2(u.y,-u.x)*mix(.25,1.,on);
        vec4 clip=projectionMatrix*p; vec2 n=clip.xy/clip.w; if(abs(n.x)>1.6||abs(n.y)>1.6) return;
        v=position.xy; n+=(position.x*M+position.y*N)*2./uView; vec4 dz=projectionMatrix*vec4(p.xy,p.z+min(bias,z*.3),1.);
        c.rgb=fogged(c.rgb,length(w-cameraPosition)*mix(.85,.6,uNight)); c.a*=smoothstep(.35,1.5,z)*on; gl_Position=vec4(n,dz.z/dz.w,1.); }`,
    fragmentShader: 'precision highp float; varying vec2 v; varying vec4 c; void main(){ float d=dot(v,v); if(d>4.) discard; gl_FragColor=vec4(c.rgb,min(1.,exp(-d)*1.45-.02)*c.a); }',
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);

  // Writes one Gaussian. A, B, N are orthogonal directions; sa, sb, sn their standard deviations
  const put = (i, x, y, z, A, B, N, sa, sb, sn, col, alpha, o) => {
    const k = i * 16, a2 = sa * sa, b2 = sb * sb, n2 = sn * sn, q = (m, n) => a2 * A[m] * A[n] + b2 * B[m] * B[n] + n2 * N[m] * N[n];
    D[k] = x; D[k + 1] = y; D[k + 2] = z; D[k + 3] = o.sway || 0; D[k + 4] = q(0, 0); D[k + 5] = q(0, 1); D[k + 6] = q(0, 2); D[k + 7] = q(1, 1); D[k + 8] = q(1, 2); D[k + 9] = q(2, 2); D[k + 10] = o.born ?? -99; D[k + 11] = o.tag || 0;
    D[k + 12] = o.x; D[k + 13] = o.y; D[k + 14] = o.z; D[k + 15] = o.x * 1.7 + o.z * .9;
    const c = i * 4; C[c] = col[0]; C[c + 1] = col[1]; C[c + 2] = col[2]; C[c + 3] = alpha * 255;
  };
  const seed = (i, a, b, c, d, shade) => { const k = i * 16; D[k] = a; D[k + 1] = b; D[k + 2] = c; D[k + 3] = d; D[k + 11] = -1; C[i * 4] = shade * 255; C[i * 4 + 3] = 255; };
  // Upload only the rows that changed
  const flush = (from, to) => {
    if (to <= from) return; dirty = true; const p = gl.properties.get(data).__webglTexture; if (!p) { data.needsUpdate = color.needsUpdate = true; return; }
    const g = gl.getContext(), r0 = from / ROW | 0, n = Math.ceil(to / ROW) - r0, sub = (t, type, arr, w) => { gl.state.activeTexture(g.TEXTURE0); gl.state.bindTexture(g.TEXTURE_2D, gl.properties.get(t).__webglTexture); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texSubImage2D(g.TEXTURE_2D, 0, 0, r0, w, n, g.RGBA, type, arr); };
    sub(data, g.FLOAT, D.subarray(r0 * ROW * 16, (r0 + n) * ROW * 16), ROW * 4); sub(color, g.UNSIGNED_BYTE, C.subarray(r0 * ROW * 4, (r0 + n) * ROW * 4), ROW); gl.state.unbindTexture();
  };

  // Sort from far to near (counting sort) and drop what cannot be seen
  const LV = 4096, keys = new Uint16Array(max), ids = new Uint32Array(max), count = new Uint32Array(LV + 1), last = { x: 1e9, y: 0, z: 0, fx: 0, fz: 0, ox: 0, oz: 0 }; let dirty = true, used = [], wait = 0;
  const sort = (cam, force) => {
    const e = cam.matrixWorld.elements, cx = e[12], cz = e[14]; let fx = -e[8], fz = -e[10]; const off = uniforms.uOff.value;
    if (!force && !dirty && Math.abs(cx - last.x) + Math.abs(cz - last.z) < .12 && Math.abs(fx - last.fx) + Math.abs(fz - last.fz) < .012 && off.x === last.ox && off.y === last.oz) return;
    if (!force && --wait > 0) return; wait = 2; dirty = false; const t0 = performance.now(); Object.assign(last, { x: cx, z: cz, fx, fz, ox: off.x, oz: off.y });
    const l = Math.hypot(fx, fz); fx /= l; fz /= l; const wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect * 1.15 + .12, FAR = 82, q = LV / FAR; let n = 0; count.fill(0);
    const take = (i, x, z) => { const dx = x - cx, dz = z - cz, d = dx * fx + dz * fz; if (d < .3 || d > FAR) return; const s = dx * fz - dz * fx; if ((s < 0 ? -s : s) > d * wide + 1.6) return; const k = LV - 1 - (d * q | 0); keys[n] = k; ids[n++] = i; count[k + 1]++; };
    const ox = off.x - span / 2, oz = off.y - span / 2;
    for (let i = 0; i < api.grass; i++) { const k = i * 16; let x = (D[k] * span - ox) % span, z = (D[k + 1] * span - oz) % span; if (x < 0) x += span; if (z < 0) z += span; take(i, x + ox, z + oz); }
    for (const [a, b] of used) for (let i = a; i < b; i++) take(i, D[i * 16], D[i * 16 + 2]);
    for (let i = 0; i < LV; i++) count[i + 1] += count[i];
    const out = order.array; for (let i = 0; i < n; i++) out[count[keys[i]]++] = ids[i];
    geo.instanceCount = n; order.clearUpdateRanges(); order.addUpdateRange(0, n); order.needsUpdate = true; api.ms = performance.now() - t0;
  };
  const api = { put, seed, flush, sort, U, grass, ms: 0, get n() { return geo.instanceCount; }, ranges(r) { used = r; dirty = true; }, resize(w, h, fov) { U.uView.value.set(w, h); U.uFocal.value = h / 2 / Math.tan(fov * Math.PI / 360); } };
  return api;
}
