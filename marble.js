// Marbled paper that is still wet. The pattern is the marble sheet from the first page; it is carried along by a small fluid simulation,
// so a finger can comb through it (it rests whenever nobody touches it), and every tap lets fall a drop of ink that pushes the others aside, as in real marbling.
const V=`#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,H=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform vec2 px;uniform float dt,as;`;
export function marble(canvas,src){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))return null;
 const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x},vs=sh(gl.VERTEX_SHADER,V);
 const prog=f=>{const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,sh(gl.FRAGMENT_SHADER,H+f));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);const U={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;U[a]=gl.getUniformLocation(p,a)}return{p,U}};
 // distances are measured in heights of the picture: as = width / height
 const P={adv:prog(`uniform sampler2D v,q;uniform float k;void main(){vec2 a=u-dt*texture(v,u).xy*vec2(1./as,1.);o=texture(q,a)*k;}`),
  map:prog(`uniform sampler2D v,q;uniform float k;void main(){vec2 d=dt*texture(v,u).xy*vec2(1./as,1.);vec2 m=texture(q,u-d).xy-d;o=vec4(m*k,0.,1.);}`),
  spl:prog(`uniform sampler2D q;uniform vec2 c,f;uniform float r;void main(){vec2 d=(u-c)*vec2(as,1.);o=texture(q,u)+vec4(f*exp(-dot(d,d)/r),0.,0.);}`),
  div:prog(`uniform sampler2D v;void main(){float l=texture(v,u-vec2(px.x,0.)).x,r=texture(v,u+vec2(px.x,0.)).x,b=texture(v,u-vec2(0.,px.y)).y,t=texture(v,u+vec2(0.,px.y)).y;o=vec4(.5*(r-l+t-b),0.,0.,1.);}`),
  prs:prog(`uniform sampler2D q,d;void main(){float l=texture(q,u-vec2(px.x,0.)).x,r=texture(q,u+vec2(px.x,0.)).x,b=texture(q,u-vec2(0.,px.y)).x,t=texture(q,u+vec2(0.,px.y)).x;o=vec4((l+r+b+t-texture(d,u).x)*.25,0.,0.,1.);}`),
  grd:prog(`uniform sampler2D q,v;void main(){float l=texture(q,u-vec2(px.x,0.)).x,r=texture(q,u+vec2(px.x,0.)).x,b=texture(q,u-vec2(0.,px.y)).x,t=texture(q,u+vec2(0.,px.y)).x;vec2 e=smoothstep(0.,.03,u)*smoothstep(0.,.03,1.-u);o=vec4((texture(v,u).xy-.5*vec2(r-l,t-b))*e.x*e.y,0.,1.);}`),
  // a drop of radius r: everything outside moves away so that the area stays the same
  drm:prog(`uniform sampler2D q;uniform vec2 c;uniform float r;void main(){vec2 d=(u-c)*vec2(as,1.);float l=dot(d,d),s=sqrt(max(0.,1.-r*r/max(l,1e-6)));vec2 a=c+d*s/vec2(as,1.);o=vec4(texture(q,a).xy+(a-u),0.,1.);}`),
  dri:prog(`uniform sampler2D q;uniform vec2 c;uniform float r,R;uniform vec3 k;void main(){vec2 d=(u-c)*vec2(as,1.);float l=dot(d,d),s=sqrt(max(0.,1.-r*r/max(l,1e-6)));vec4 a=texture(q,c+d*s/vec2(as,1.));float n=smoothstep(r*1.04,r*.96,sqrt(l));o=mix(a,vec4(k,1.)*.95,n);}`),
  end:prog(`uniform sampler2D m,q,t;uniform float z,tm;
   vec3 pat(vec2 a){a=abs(fract(a*.5)*2.-1.);return texture(t,mix(vec2(.10,.13),vec2(.90,.87),a)).rgb;}
   void main(){vec2 d=texture(m,u).xy,e=(u+d-.5)*vec2(as,1.)*z+vec2(.31,.42);vec3 c=pat(e);vec4 k=texture(q,u);c=mix(c,k.rgb/max(k.a,.001),clamp(k.a*1.25,0.,1.));
   float h=dot(texture(m,u+px*2.).xy-texture(m,u-px*2.).xy,vec2(1.,-1.))*9.+(texture(q,u+px*1.5).a-texture(q,u-px*1.5).a)*.22;c+=clamp(h,-.12,.16);vec2 w=u-.5;c*=1.-.35*dot(w,w);c=mix(c,vec3(.96,.93,.88),.10);o=vec4(c,1.);}`)};
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 const fb=(w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return{t,f,w,h}},two=(w,h)=>({a:fb(w,h),b:fb(w,h),swap(){[this.a,this.b]=[this.b,this.a]}}),kill=x=>x&&[x.a||x,x.b].forEach(q=>q&&(gl.deleteTexture(q.t),gl.deleteFramebuffer(q.f)));
 let dirty=true,W=0,h=0,as=1,vel,map,ink,prs,div;const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([143,184,164,255]));const im=new Image();im.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);dirty=true};im.src=src;
 const run=(p,to,u)=>{gl.useProgram(p.p);let n=0;for(const k in u){const v=u[k],l=p.U[k];if(l===undefined)continue;if(v&&v.t){gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,v.t);gl.uniform1i(l,n++)}else if(typeof v==='number')gl.uniform1f(l,v);else gl['uniform'+v.length+'fv'](l,v)}if(p.U.as)gl.uniform1f(p.U.as,as);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:canvas.width,to?to.h:canvas.height);gl.drawArrays(gl.TRIANGLES,0,3)};
 const size=()=>{const w=canvas.clientWidth,k=canvas.clientHeight;if(!w||!k||(w===W&&k===h))return;W=w;h=k;as=w/k;const d=Math.min(devicePixelRatio||1,1.6);canvas.width=w*d;canvas.height=k*d;[vel,map,ink,prs,div].forEach(kill);const r=(n)=>as>1?[Math.round(n*as),n]:[n,Math.round(n/as)];vel=two(...r(120));prs=two(...r(120));div=fb(...r(120));map=two(...r(420));ink=two(...r(420))};
 const q=[],drops=[];let tm=0;
 return{get as(){return as},get busy(){return drops.length>0},get dirty(){return dirty||canvas.clientWidth!==W||canvas.clientHeight!==h},
  // x, y from 0 to 1 (y down), speed in heights per second
  push(x,y,vx,vy,r=.006){q.push([x,1-y,vx,-vy,r])},drop(x,y,r,c){drops.push({x,y:1-y,r,c,g:0})},
  step(dt){size();if(!vel)return;dt=Math.min(dt,.033);tm+=dt;dirty=false;
   for(const[x,y,a,b,r]of q.splice(0)){run(P.spl,vel.b,{q:vel.a,c:[x,y],f:[a,b],r});vel.swap()}
   run(P.div,div,{v:vel.a,px:[1/vel.a.w,1/vel.a.h]});for(let i=0;i<14;i++){run(P.prs,prs.b,{q:prs.a,d:div,px:[1/prs.a.w,1/prs.a.h]});prs.swap()}run(P.grd,vel.b,{q:prs.a,v:vel.a,px:[1/vel.a.w,1/vel.a.h]});vel.swap();
   run(P.map,map.b,{v:vel.a,q:map.a,dt,k:1-dt*.05});map.swap();run(P.adv,ink.b,{v:vel.a,q:ink.a,dt,k:1-dt*.045});ink.swap();
   for(const d of drops){const n=Math.min(1,d.g+dt/.42),e=v=>1-(1-v)**3,r0=d.r*e(d.g),r1=d.r*e(n),r=Math.sqrt(Math.max(0,r1*r1-r0*r0));d.g=n;run(P.drm,map.b,{q:map.a,c:[d.x,d.y],r});map.swap();const s=Math.floor(d.g*d.c.length*.999);run(P.dri,ink.b,{q:ink.a,c:[d.x,d.y],r,k:d.c[s]});ink.swap()}
   for(let i=drops.length;i--;)if(drops[i].g>=1)drops.splice(i,1);
   run(P.adv,vel.b,{v:vel.a,q:vel.a,dt,k:1-dt*3.4});vel.swap();run(P.end,null,{m:map.a,q:ink.a,t:{t:tex},z:as>1?.86:.62,tm,px:[1/map.a.w,1/map.a.h]})}}}
