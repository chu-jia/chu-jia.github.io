// The candy island on the projects page.
// Geometry and light were made beforehand (island-mesh.json holds the numbers as base64, island.json says where each part is); this file moves the camera, the cat and the toys.
import * as T from './three.module.min.js';
import {makeRunner,makePaws} from './runcat.js';
const PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,rnd=(a,b)=>a+Math.random()*(b-a),pick=l=>l[Math.floor(Math.random()*l.length)];

// Colour may never exceed opacity in a see-through canvas. Rounding can push it one step too far, and Safari then shows coloured specks:
// after every picture this pass lifts the opacity by a hair and leaves the colours alone.
const sealer=gl=>{const c=gl.getContext();c.disable(c.DITHER);const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.,0.,0.,.014);}',depthTest:false,depthWrite:false,transparent:true,toneMapped:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor})),s=new T.Scene(),k=new T.Camera();m.frustumCulled=false;s.add(m);return()=>{const a=gl.autoClear;gl.autoClear=false;gl.render(s,k);gl.autoClear=a}};
export async function mount({host,names,clips,cell,onHouse,onSay,onReady,still}){
 const get=n=>{const p=globalThis.PRE&&PRE[n];if(p){delete PRE[n];return p}return fetch(n).then(r=>{if(!r.ok)throw new Error(n);return r.json()})},[meta,text]=await Promise.all([get('island.json'),get('island-mesh.json')]);
 const raw=text.map(s=>atob(s)),bin=new ArrayBuffer(raw.reduce((a,s)=>a+s.length,0));{const u=new Uint8Array(bin);let o=0;for(const s of raw)for(let i=0;i<s.length;i++)u[o++]=s.charCodeAt(i)}
 // four numbers per point is what graphics cards like
 const four=(A,o,n)=>{const a=new A(bin,o,n*3),b=new A(n*4);for(let i=0;i<n;i++){b[i*4]=a[i*3];b[i*4+1]=a[i*3+1];b[i*4+2]=a[i*3+2]}return b};
 const canvas=document.createElement('canvas');host.prepend(canvas);
 const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true});const seal=sealer(gl);
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.12;gl.setClearColor(0,0);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.5,160),world=new T.Group();scene.add(world);

 // ---------- light: a soft sky, a warm sun, and a tiny studio for reflections
 {const s=new T.Scene(),b=(c,i,p,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(...p);m.lookAt(0,0,0);s.add(m)};
  s.background=new T.Color('#d9c3d6');b('#fff6ea',7,[-4,7,5],5,5);b('#ffd3e2',3,[7,3,2],5,7);b('#c5efe2',3,[-7,2,-3],5,7);b('#ffffff',2,[0,9,-3],9,5);b('#b48fb0',.6,[0,-7,0],14,14);
  const g=new T.PMREMGenerator(gl);scene.environment=g.fromScene(s,.03).texture;scene.environmentIntensity=.55;g.dispose()}
 scene.add(new T.HemisphereLight('#fff5f4','#ecc6d6',1.5));
 const sun=new T.DirectionalLight('#fff0dc',2.1);sun.position.set(-5.5,10,6.2);scene.add(sun);

 // ---------- materials. The alpha of each vertex colour holds how much sun reaches it.
 const HQ={uH:{value:new T.Vector3(99,99,0)},uR:{value:1}},bend=s=>{Object.assign(s.uniforms,HQ);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uH;uniform float uR;').replace('#include <begin_vertex>',`#include <begin_vertex>
{vec3 q0=(modelMatrix*vec4(transformed,1.)).xyz;float hm=smoothstep(2.3*uR,1.75*uR,distance(q0.xz,uH.xy))*uH.z;if(abs(hm)>.001){mat3 m3=mat3(modelMatrix);vec3 dl=vec3((q0.x-uH.x)*hm*.27,-max(q0.y,0.)*hm*.46,(q0.z-uH.y)*hm*.27);transformed+=(dl*m3)/dot(m3[0],m3[0]);}}`)},soft=m=>{m.onBeforeCompile=bend;return m};
 const lit=m=>{m.onBeforeCompile=s=>{bend(s);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   float sunV=vColor.a;reflectedLight.directDiffuse*=mix(.3,1.,sunV);reflectedLight.directSpecular*=sunV;`).replace('#include <opaque_fragment>',`float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=rim*vec3(1.,.72,.82)*.2;
   #include <opaque_fragment>`)};return m};
 const M={mat:lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.82})),gloss:lit(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.34,clearcoat:.6,clearcoatRoughness:.22})),gold:lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.26,metalness:.78,envMapIntensity:2.2})),
  glow:soft(new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(1.25,1.15,1)})),tea:soft(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.08,clearcoat:1})),cloud:new T.MeshStandardMaterial({color:'#fff4f6',roughness:1,emissive:'#ffc9d6',emissiveIntensity:.24})};
 const geo=p=>{const g=new T.BufferGeometry(),V=(A,o,n,k)=>new A(bin,o,n*k);
  g.setAttribute('position',new T.BufferAttribute(four(Int16Array,p.p,p.n),4,true));g.setAttribute('normal',new T.BufferAttribute(four(Int8Array,p.q,p.n),4,true));
  // colours are stored as sRGB bytes
  const c=V(Uint8Array,p.c,p.n,4),f=new Uint8Array(c.length);for(let i=0;i<c.length;i++){const u=c[i]/255;f[i]=i%4===3?c[i]:Math.round(255*(u<=.04045?u/12.92:((u+.055)/1.055)**2.4))}
  g.setAttribute('color',new T.BufferAttribute(f,4,true));g.setIndex(new T.BufferAttribute(V(p.w===2?Uint16Array:Uint32Array,p.x,p.i,1),1));g.boundingSphere=new T.Sphere(new T.Vector3(),p.s*1.8);return g};
 const parts={};for(const p of meta.parts){const m=new T.Mesh(geo(p),M[p.m]);m.scale.setScalar(p.s);(parts[p.o]??=[]).push(m)}
 const make=(n,to=world)=>{const g=new T.Group();parts[n].forEach(m=>g.add(m.clone()));g.position.set(...meta.at[n]);to.add(g);return g};
 make('static').children.forEach(m=>m.frustumCulled=false);
 const gt=await new T.TextureLoader().loadAsync('ground.webp');gt.colorSpace=T.SRGBColorSpace;gt.anisotropy=8;
 {const g=new T.CircleGeometry(7.45,96);g.rotateX(-PI/2);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)+7.6)/15.2,1-(p.getZ(i)+7.6)/15.2);const m=new T.Mesh(g,new T.MeshBasicMaterial({map:gt,toneMapped:false}));m.position.y=.012;world.add(m)}

 // ---------- things that move by themselves
 const home=meta.homes,fwd=home.map(h=>new T.Vector3(Math.sin(h.ry),0,Math.cos(h.ry))),side=home.map(h=>new T.Vector3(Math.cos(h.ry),0,-Math.sin(h.ry)));
 const bubble=make('bubble'),scope=make('scope'),quiz=make('quiz');bubble.rotation.y=home[2].ry;scope.rotation.y=home[3].ry;quiz.rotation.y=home[4].ry;const mic=make('mic');mic.rotation.y=home[1].ry;[quiz,mic].forEach(g=>g.scale.setScalar(.93));scope.scale.setScalar(.99);
 const bars=Array.from({length:7},(_,i)=>{const b=make('bar'+i);b.rotation.y=home[3].ry+.35;b.scale.setScalar(.99);b.userData={x:i,to:i};return b}),bdir=new T.Vector3(Math.cos(home[3].ry+.35),0,-Math.sin(home[3].ry+.35)),b0=bars[0].position.clone();
 let order=[3,0,5,2,6,1,4],sj=0,sn=6,sNext=0;order.forEach((b,i)=>bars[b].userData.x=bars[b].userData.to=i);
 const sortStep=t=>{if(t<sNext)return;sNext=t+.42;if(sn<=0){order=[...order].sort(()=>Math.random()-.5);order.forEach((b,i)=>bars[b].userData.to=i);sn=6;sj=0;sNext=t+1.2;return}
  if(order[sj]>order[sj+1]){[order[sj],order[sj+1]]=[order[sj+1],order[sj]];bars[order[sj]].userData.to=sj;bars[order[sj+1]].userData.to=sj+1;bars[order[sj+1]].userData.up=1}if(++sj>=sn){sj=0;sn--;if(!sn)sNext=t+3}};
 const ball=make('ball');ball.position.set(1.4,.2,1.9);const bv={v:0,a:Math.atan2(1.4,1.55),r:2.05};
 const flies=Array.from({length:4},(_,i)=>{const g=new T.Group(),w=[0,1].map(k=>{const m=parts.fly[0].clone();m.material=new T.MeshStandardMaterial({color:['#ffd9e4','#e98ba5','#bfe8d6','#fff3e2'][i],side:T.DoubleSide,roughness:.7,emissive:'#e8a0b4',emissiveIntensity:.25});m.scale.x*=k?-1:1;g.add(m);return m});g.scale.setScalar(1.25);world.add(g);return{g,w,o:i*1.9}});
 const isl=[[-11,1.2,-4,1.25],[11.3,2.3,-5,1.1],[-9.4,3.9,-9,.9],[9.6,-1.4,2,.85],[4,4.6,-13,1]].map(([x,y,z,s],i)=>{const g=make('islet');g.position.set(x,y,z);g.scale.setScalar(s);g.userData={y,o:i*1.7};return g});
 const clouds=Array.from({length:13},(_,i)=>{const g=make('cloud'+i%2),u=i/13;g.position.set(mix(-24,24,(u*5.3)%1),[-5.2,-3.6,-6.4,-2.6][i%4],mix(-15,7,(u*3.1)%1));const s=rnd(1.3,2.7);g.scale.set(s*1.15,s*.8,s);g.userData={v:rnd(.12,.32)};return g});
 const loadTex=async n=>{const t=await new T.TextureLoader().loadAsync(n);t.colorSpace=T.SRGBColorSpace;return t};
 const spr=(map,w,h,cy=.5)=>{const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,toneMapped:false,alphaTest:.02}));s.scale.set(w,h,1);s.center.set(.5,cy);return s};
 // striped cloth, for the balloon in the distance and for the parachute
 const stripes=(g,n,cols,alongX)=>{const p=g.attributes.position,c=new Float32Array(p.count*3),q=cols.map(x=>new T.Color(x));for(let i=0;i<p.count;i++){const a=(Math.atan2(p.getZ(i),p.getX(i))/(PI*2)+1)%1*n,k=q[Math.floor(a+1e-4)%q.length];c.set([k.r,k.g,k.b],i*3)}g.setAttribute('color',new T.BufferAttribute(c,3));return g};
 const balloon=new T.Group();{const g=stripes(new T.LatheGeometry(new T.SplineCurve([[.2,0],[.34,.18],[.85,.85],[1.12,1.55],[.98,2.2],[.52,2.62],[0,2.74]].map(p=>new T.Vector2(...p))).getPoints(40),96),16,['#f28fac','#fff3ea','#a9d8c2','#fff3ea']);const m=new T.Mesh(g,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.5,clearcoat:.4}));m.position.y=1.05;const b=make('basket',balloon);b.position.set(0,0,0);balloon.add(m);world.add(balloon)}
 // sugar sparkles
 const dot=document.createElement('canvas');dot.width=dot.height=64;{const c=dot.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffffffb0');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)}
 const dt=new T.CanvasTexture(dot),SP=70,sp=new T.BufferGeometry(),spA=new Float32Array(SP*3),spS=Array.from({length:SP},()=>({x:rnd(-9,9),y:rnd(.2,7),z:rnd(-8,7),o:rnd(0,9),v:rnd(.1,.32)}));sp.setAttribute('position',new T.BufferAttribute(spA,3));const spM=new T.Points(sp,new T.PointsMaterial({map:dt,size:.13,transparent:true,depthWrite:false,color:'#fffaf0',toneMapped:false}));spM.frustumCulled=false;world.add(spM);
 const steam=Array.from({length:5},(_,i)=>{const s=spr(dt,.6,.6);s.material=s.material.clone();s.material.depthWrite=false;s.userData.o=i/5;world.add(s);return s});
 const puffs=Array.from({length:14},()=>{const s=spr(dt,.3,.3);s.material=s.material.clone();s.material.depthWrite=false;s.material.color.set('#fff0f2');s.visible=false;world.add(s);return s});let pi=0;
 const puff=(x,y,z,n)=>{for(let i=0;i<n;i++){const s=puffs[pi++%14];s.visible=true;s.position.set(x,y+.08,z);const a=rnd(0,6.3);s.userData={l:1,vx:Math.cos(a)*.9,vz:Math.sin(a)*.9}}};

 // ---------- the cat: your own frames, drawn on a card. The turning clip doubles as a view from every side.
 const cc=document.createElement('canvas'),K=.75;cc.width=Math.round(cell.w*K);cc.height=Math.round(cell.h*K);const cx=cc.getContext('2d'),ct=new T.CanvasTexture(cc);ct.colorSpace=T.SRGBColorSpace;ct.generateMipmaps=false;ct.minFilter=T.LinearFilter;
 const CH=1.62,cat=new T.Group(),cs=spr(ct,CH*cell.w/cell.h,CH,.012);cs.center.x=.53;cat.add(cs);
 const sh=new T.Mesh(new T.PlaneGeometry(1.25,.85).rotateX(-PI/2),new T.MeshBasicMaterial({map:dt,color:'#5a2346',transparent:true,opacity:.42,depthWrite:false,toneMapped:false}));sh.position.y=.03;world.add(sh,cat);
 const runner=makeRunner(cell);world.add(runner.group);
 const bm={};const need=n=>bm[n]??=clips(n).then(f=>f&&createImageBitmap(f,{resizeWidth:cc.width*6,resizeHeight:cc.height*6,resizeQuality:'high'})).then(b=>bm[n].b=b).catch(()=>{});
 let shown='';const show=(n,i)=>{const b=bm[n]?.b;if(!b)return false;const k=n+i;if(k===shown)return true;shown=k;const w=b.width/6,h=b.height/6;cx.clearRect(0,0,cc.width,cc.height);cx.drawImage(b,i%6*w,Math.floor(i/6)*h,w,h,0,0,cc.width,cc.height);ct.needsUpdate=true;return true};
 await need('spin');show('spin',0);need('hello').then(()=>need('cheer')).then(()=>need('dance'));
 // which of the 36 turning frames shows her from angle a (0 = towards us, + = towards the left of the screen)
 const VIEW=[[0,0],[90,9],[180,17],[270,26],[360,35]],view=a=>{a=((a*180/PI)%360+360)%360;for(let i=1;i<5;i++)if(a<=VIEW[i][0]){const[p,q]=VIEW[i-1],[r,s]=VIEW[i];return Math.round(q+(a-p)/(r-p)*(s-q))}return 0};
 const LEN={hello:2.3,cheer:2.1,dance:2.1,spin:1.9};
 const C={x:0,z:2.35,y:0,yaw:0,v:0,ph:0,rk:0,tr:0,way:[],hop:null,act:null,wait:1.2,then:null,sq:0,call:-1,face:0};
 // where she may walk: a ring round the tea cup, the way to each door, and the front lawn through the gate
 const RC=.35,RR=2.12,ringP=a=>[Math.sin(a)*RR,RC+Math.cos(a)*RR],ang=(x,z)=>Math.atan2(x,z-RC),wrap=a=>((a+PI*3)%(PI*2))-PI;
 const doors=home.map((h,i)=>[h.x+fwd[i].x*1.98+side[i].x*.72,h.z+fwd[i].z*1.98+side[i].z*.72]);doors[6]=[-1.62,5.95];const visit=(i,f)=>go(...doors[i],f,i===6); // the tent stands on the lawn, so she leaves by the front
 const lawn={pond:[-1.15,4.65],picnic:[1.55,5.55],gate:[0,5.6]};
 const inRing=()=>Math.hypot(C.x,C.z-RC)<2.75;
 const route=(tx,tz,front)=>{const w=[];if(!inRing()){if(C.front){w.push([0,4.1],[0,3.2])}else w.push(ringP(ang(C.x,C.z)))}const a0=w.length?ang(...w[w.length-1]):ang(C.x,C.z),a1=front?0:ang(tx,tz),d=wrap(a1-a0),n=Math.ceil(Math.abs(d)/.42);for(let i=1;i<=n;i++)w.push(ringP(a0+d*i/n));if(front)w.push([0,3.2],[0,4.1]);w.push([tx,tz]);C.front=!!front;return w};
 const go=(x,z,then,front)=>{C.way=route(x,z,front);C.then=then||null;C.act=null;C.wait=0};
 const act=(n,k=1,then)=>{need(n);C.act={n,t:0,k};C.then=then||null};
 const jump=(h,d,then)=>{C.hop={x0:C.x,z0:C.z,x1:C.x,z1:C.z,y0:C.y,y1:C.y,h,d,t:0};C.then=then||null};
 const swat=()=>{const d=pick([-1,1]);bv.v=d*rnd(2.4,3.4);C.sq=.25};
 const chase=n=>{const a=bv.a,p=[Math.sin(a)*RR,RC+Math.cos(a)*RR];go(p[0],p[1],()=>{swat();if(n>1)C.after=[.75,()=>chase(n-1)];else act('cheer')})};
 const bounce=n=>{C.sq=.3;jump(rnd(1.1,1.7),.72,()=>{if(n>1&&C.call<0)bounce(n-1);else{const x=.45,z=3.4;C.hop={x0:C.x,z0:C.z,x1:x,z1:z,y0:C.y,y1:0,h:.7,d:.5,t:0};C.then=()=>{C.x=x;C.z=z;C.front=true;act(pick(['cheer','spin']))}}})};
 const PLAY=[()=>chase(3),()=>chase(4),()=>{const i=Math.floor(rnd(0,home.length));visit(i,()=>{C.look=0;act(pick(['hello','cheer','spin']))})},()=>{const i=Math.floor(rnd(0,home.length));visit(i,()=>act('dance',2))},
  ()=>go(.55,3.35,()=>{C.hop={x0:C.x,z0:C.z,x1:1.3,z1:3.95,y0:0,y1:.78,h:1,d:.55,t:0};C.then=()=>{C.x=1.3;C.z=3.95;bounce(4)}},1),
  ()=>go(...lawn.pond,()=>act(pick(['hello','spin'])),1),()=>go(...lawn.picnic,()=>act('cheer',2),1),
  ()=>{const a=ang(C.x,C.z);go(...ringP(a+PI*.98*pick([-1,1])),()=>act('dance',2))},()=>{const n=3;const f=k=>jump(rnd(.6,1.1),.5,()=>k>1?f(k-1):act('hello'));f(n)}];
 let last=-1;const play=()=>{let i;do i=Math.floor(Math.random()*PLAY.length);while(i===last);last=i;PLAY[i]()};
 const catStep=(dt,t)=>{
  if(C.after){C.after[0]-=dt;if(C.after[0]<=0){const f=C.after[1];C.after=null;if(C.call<0)f()}}
  if(C.hop){const h=C.hop;h.t+=dt/h.d;const u=Math.min(1,h.t);C.x=mix(h.x0,h.x1,u);C.z=mix(h.z0,h.z1,u);C.y=mix(h.y0,h.y1,u)+h.h*4*u*(1-u);
   if(h.x1!==h.x0||h.z1!==h.z0){const want=Math.atan2(h.x1-h.x0,h.z1-h.z0);C.yaw+=wrap(want-C.yaw)*Math.min(1,dt*16)}
   if(u>=1){C.hop=null;C.y=h.y1;C.sq=.2;puff(C.x,C.y,C.z,4);if(C.then){const f=C.then;C.then=null;f()}}}
  else if(C.way.length){
   // a real run: pick up speed, look a little ahead, take corners as curves, slow down before stopping
   while(C.way.length>1&&Math.hypot(C.way[0][0]-C.x,C.way[0][1]-C.z)<.62)C.way.shift();
   const[x,z]=C.way[0],dx=x-C.x,dz=z-C.z,d=Math.hypot(dx,dz),end=C.way.length===1;let rest=d;for(let i=1;i<C.way.length;i++)rest+=Math.hypot(C.way[i][0]-C.way[i-1][0],C.way[i][1]-C.way[i-1][1]);
   const want=Math.atan2(dx,dz),off=wrap(want-C.yaw),spin=clamp(off*9,-7.5,7.5);C.yaw+=Math.abs(spin*dt)>Math.abs(off)?off:spin*dt;C.tr+=(clamp(spin/5,-1,1)-C.tr)*Math.min(1,dt*8);
   const top=(C.call>=0?4.3:2.9)*(Math.abs(off)>1?.35:1),vt=Math.min(top,.9+rest*3.1);C.v+=clamp(vt-C.v,-14*dt,9*dt);
   const g=end&&d<.7?want:C.yaw,s=Math.min(d,C.v*dt);C.x+=Math.sin(g)*s;C.z+=Math.cos(g)*s;C.y=Math.max(0,C.y-dt*4);
   C.ph=(C.ph+C.v*dt/mix(.75,1.5,clamp(C.v/4.3,0,1)))%1;if(C.v>3.4&&Math.random()<dt*7)puff(C.x-Math.sin(C.yaw)*.35,0,C.z-Math.cos(C.yaw)*.35,1);
   if(end&&d<.07){C.way.shift();C.v=0;C.sq=.16;if(C.then){const f=C.then;C.then=null;f()}else C.wait=1}}
  else if(C.act){C.act.t+=dt;const a=C.act;if(a.t>=LEN[a.n]*a.k){C.act=null;C.wait=rnd(.5,1.6);const f=C.then;C.then=null;f&&f()}}
  else if(!C.after&&(C.wait-=dt)<0){if(C.call>=0){act(pick(['hello','cheer','spin','dance']));C.wait=99}else play()}
  // draw: on her feet while she runs, your clips the rest of the time
  const run=C.way.length>0&&!C.hop;C.rk+=((run?1:0)-C.rk)*Math.min(1,dt*(run?14:22));runner.group.visible=run||C.rk>.45;cs.visible=!runner.group.visible;if(!run)C.tr*=1-Math.min(1,dt*8);
  const ca=Math.atan2(cam.position.x-C.x,cam.position.z-C.z);
  if(C.act){const n=C.act.n,i=Math.min(35,Math.floor(C.act.t/LEN[n]%1*36));if(!show(n,i))show('spin',0);C.yaw+=wrap(ca-C.yaw)*Math.min(1,dt*10)}
  else{if(!C.hop&&!C.way.length)C.yaw+=wrap(ca-C.yaw)*Math.min(1,dt*7);show('spin',view(-wrap(C.yaw-ca)))}
  C.sq+=(0-C.sq)*Math.min(1,dt*9);const air=C.hop?Math.sin(Math.min(1,C.hop.t)*PI):0,br=Math.sin(t*2.6)*.012;
  if(runner.group.visible)runner.pose(C.x,C.y+.02,C.z,C.yaw,C.ph,clamp(C.v/3.4,.35,1)*C.rk,C.tr,view(-wrap(C.yaw-ca)),bm.spin.b,cam.position);
  cs.scale.set(CH*cell.w/cell.h*(1+C.sq*.6-air*.05-br),CH*(1-C.sq*.6+air*.07+br),1);
  cat.position.set(C.x,C.y+.02,C.z);const hi=Math.max(0,C.y);sh.position.set(C.x,C.y>.7&&Math.hypot(C.x-1.3,C.z-3.95)<.3?.8:.03,C.z);sh.scale.setScalar(1/(1+hi*.7));sh.material.opacity=.42/(1+hi*1.2)};

 // ---------- camera
 let W=1,H=1,wide=true,sel=-1,az=0,el=0,daz=0,del=0,idle=0,dirty=true;const P=new T.Vector3(),L=new T.Vector3(),P0=new T.Vector3(),L0=new T.Vector3();let sx=0,sy=0,sx0=0,sy0=0,tw=1,twd=1.5;
 const size=()=>{W=host.clientWidth||1;H=host.clientHeight||1;wide=W/H>1.05;gl.setPixelRatio(Math.min(devicePixelRatio||1,W<700?1.75:1.5,Math.max(.8,Math.sqrt(2.4e6/(W*H))))*q);gl.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();dirty=true};
 const over=(p,l,sh)=>{const a=W/H,e=clamp((a>1.05?.47:.66)+del,.2,1.25),half=a>1.3?9.7:a>1.05?8.7:6.7,d=Math.max(half/Math.tan(15*PI/180)/a,a>1.05?25.5:24),t=daz+az;l.set(0,a>1.05?.25:-.4,.2);p.set(Math.sin(t)*Math.cos(e)*d,Math.sin(e)*d,Math.cos(t)*Math.cos(e)*d).add(l);sh[0]=0;sh[1]=a>1.05?-.07:-.1};
 const near=(i,p,l,sh)=>{const h=home[i],f=fwd[i],s=side[i],k=h.s||1,d=(wide?10.6:15.5)*(k<1?.74:1),t=az*.5+daz*.7+[-.5,-.24,.1,-.1,.24,.5,-.32][i];const dx=f.x*Math.cos(t)+s.x*Math.sin(t),dz=f.z*Math.cos(t)+s.z*Math.sin(t);l.set(h.x+f.x*.7+s.x*.25,k<1?(wide?1.25:1.5):1.72,h.z+f.z*.7+s.z*.25);p.set(l.x+dx*d,l.y+clamp(2.5+del*7,.5,8),l.z+dz*d);sh[0]=wide?-.2:0;sh[1]=wide?-.02:.245};
 const T1=new T.Vector3(),T2=new T.Vector3(),SH=[0,0];
 const aim=dt=>{idle+=dt;if(!still)az=Math.sin(idle*.16)*.16;if(sel<0)over(T1,T2,SH);else near(sel,T1,T2,SH);if(drop>=0)return;if(tw<1){tw=Math.min(1,tw+dt/twd);const e=ease(tw);P.lerpVectors(P0,T1,e);P.y+=Math.sin(e*PI)*1.1;L.lerpVectors(L0,T2,e);sx=mix(sx0,SH[0],e);sy=mix(sy0,SH[1],e)}else{P.copy(T1);L.copy(T2);[sx,sy]=SH;out=0}
  if(out){const e=ease(tw);if(cam.fov!==30||1){cam.fov=mix(68,30,e);cam.aspect=W/H;cam.near=mix(.06,.5,e)}if(e>=1){cam.fov=30;cam.near=.5;out=0;host.classList.remove('drop')}}else if(cam.fov!==30){cam.fov=30;cam.near=.5}
  cam.position.copy(P);cam.lookAt(L);cam.setViewOffset(W,H,sx*W,sy*H,W,H)};
 const fly=i=>{if(i===sel&&tw>=1&&!daz)return;P0.copy(P);L0.copy(L);sx0=sx;sy0=sy;sel=i;daz=del=0;tw=still?1:0;twd=1.6};

 // ---------- the first arrival, seen through her own eyes: falling through the clouds, two paws in front, then the parachute
 const paws=makePaws();paws.body.visible=false;scene.add(paws.body);
 const chute=new T.Group();{const g=new T.SphereGeometry(1.5,96,14,0,PI*2,0,1.25),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z)/1.5,f=(Math.atan2(z,x)/(PI*2)+1)%1*12%1,b=.09*Math.sin(f*PI)*r*r;p.setXYZ(i,x*(1+b),p.getY(i)*.8-r*r*r*.16*(1-Math.sin(f*PI)),z*(1+b))}g.computeVertexNormals();stripes(g,24,['#ee7f9f','#fff3ea','#8fcdb2','#fff3ea']);chute.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.6,side:T.DoubleSide,emissive:'#f2b7c6',emissiveIntensity:.06})));chute.visible=false;scene.add(chute)}
 const lines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(36),3)),new T.LineBasicMaterial({color:'#fff6ea',transparent:true}));lines.frustumCulled=false;lines.visible=false;scene.add(lines);
 // painted cloud, used many times
 const cp=document.createElement('canvas');cp.width=512;cp.height=384;{const c=cp.getContext('2d'),B=[[150,230,105],[250,170,130],[350,225,110],[205,265,95],[300,275,100],[90,265,62],[425,268,62],[250,250,120]];for(const[x,y,r]of B){const g=c.createRadialGradient(x-r*.2,y-r*.3,r*.1,x,y,r);g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#fffafaf2');g.addColorStop(.82,'#ffe6eca0');g.addColorStop(1,'#ffdfe800');c.fillStyle=g;c.fillRect(0,0,512,384)}c.globalCompositeOperation='source-atop';for(const[x,y,r,q]of[[180,300,120,'#f9c3d199'],[350,310,120,'#cfeadf99'],[270,330,140,'#f7c9d680'],[230,130,90,'#ffffff']]){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,q);g.addColorStop(1,q.slice(0,7)+'00');c.fillStyle=g;c.fillRect(0,0,512,384)}}
 const cpt=new T.CanvasTexture(cp);cpt.colorSpace=T.SRGBColorSpace;const puffy=(n,f)=>Array.from({length:n},(_,i)=>{const s=spr(cpt,1,.75);s.material=s.material.clone();s.material.depthWrite=false;s.material.alphaTest=0;const[x,y,z,k]=f(i);s.position.set(x,y,z);s.scale.set(k,k*.75,1);s.material.rotation=rnd(-.5,.5);s.visible=false;s.userData.k=k;scene.add(s);return s});
 const sky=puffy(54,i=>{const y=[56,44,33,23][i%4]+rnd(-3,3),a=i*2.4,r=i%4===0?rnd(.3,7):rnd(1.2,9.5);return[Math.cos(a)*r,y,2.4+Math.sin(a)*r,rnd(4.5,8.5)]}),sea=puffy(34,i=>{const a=i*2.4,r=9+i*.75;return[Math.cos(a)*r,rnd(-9,-6),Math.sin(a)*r,rnd(10,17)]});
 const fog=document.createElement('div');fog.className='fog';host.append(fog);
 const FALL=3.1,FLOAT=4.3,DROP=FALL+FLOAT;let drop=still?-1:0,pop=0,out=0,seat=0;host.classList.toggle('drop',drop>=0);
 const eye=new T.Vector3(),dir=new T.Vector3(),W0=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorld);
 const landed=()=>{drop=-1;paws.body.visible=chute.visible=lines.visible=false;fog.style.opacity=0;sky.concat(sea).forEach(s=>s.visible=false);C.x=0;C.z=2.45;C.y=0;C.yaw=PI;C.sq=.3;C.wait=.15;puff(0,0,2.45,9);
  cam.near=.5;P0.copy(cam.position);cam.getWorldDirection(dir);L0.copy(P0).addScaledVector(dir,6);sx0=sy0=0;tw=0;twd=2.1;out=1;seat=1;P.copy(P0);L.copy(L0);if(C.call<0){act('hello');say('Hello！')}};
 const dropStep=(dt,t)=>{if(drop<0)return false;cs.visible=runner.group.visible=false;sh.material.opacity=0;drop=Math.min(DROP,drop+dt);const u=drop,a=Math.min(1,u/FALL),b=clamp((u-FALL)/FLOAT,0,1);
  // height: faster and faster, then the parachute catches her
  const y=b?1.0+15*(1-b)**1.7+Math.exp(-b*16)*0:62-46*(a*.55+a*a*.45),sway=b*(1-b)*3;
  eye.set(Math.sin(u*.9)*.7*(1-b)+Math.sin(u*1.7)*.32*sway,y,2.45+(1-b)*1.3+Math.cos(u*1.3)*.25*sway);
  const e=ease(clamp((b-.12)/.8,0,1)),kick=b?Math.exp(-b*9)*Math.sin(b*46)*.1:0,pit=mix(-1.5+Math.sin(u*1.1)*.05*(1-a),-.1,e)+kick,yaw=mix(1.5*(1-ease(clamp(u/(FALL+1.2),0,1))),0,e),roll=Math.sin(u*2.1)*.07*(1-e)+Math.sin(u*1.7)*.09*sway;
  cam.fov=mix(66,70,a*(1-b));cam.near=.06;cam.aspect=W/H;cam.clearViewOffset();cam.position.copy(eye);if(!b){cam.position.x+=Math.sin(u*41)*.02*a;cam.position.y+=Math.sin(u*37)*.02*a}cam.rotation.set(pit,yaw,roll,'YXZ');cam.updateProjectionMatrix();cam.updateMatrixWorld();
  pop=b?Math.min(1,pop+dt*2.1):0;const g=ease(pop);paws.body.visible=true;paws.pose(cam,g,t,1-g*.85);
  // the parachute hangs just inside the top of the picture
  chute.visible=lines.visible=pop>0;const cy=mix(2.4,W/H>1?.86:1,1-(1-pop)**3)+Math.sin(u*1.7)*.02;chute.position.copy(W0(0,cy,-2.1));chute.quaternion.copy(cam.quaternion);chute.rotateX(.5);const cs3=mix(.25,1,pop)*(1+Math.sin(pop*PI)*.18);chute.scale.set(cs3*Math.max(.62,Math.min(1.2,W/H*.75)),cs3,cs3);
  {const q=lines.geometry.attributes.position,w=Math.min(1,W/H);let n=0;for(const s of[-1,1])for(const o of[.75,1.05,1.3]){const h=W0(s*(.78-.07)*w,.27,-1.05),v=W0(s*(o*.95+.1)*Math.max(.62,w),cy+.36,-2.1);q.setXYZ(n++,h.x,h.y,h.z);q.setXYZ(n++,v.x,v.y,v.z)}q.needsUpdate=true;lines.material.opacity=g}
  let white=Math.max(0,1-u/.7);for(const s of sky){const d=s.position.distanceTo(cam.position),up=s.position.y-y;s.visible=up<2.5;const n=clamp((d-1.2)/4,0,1);s.material.opacity=n*.97;if(d<5.2)white=Math.max(white,(1-d/5.2)*.85)}sea.forEach(s=>{s.visible=true;s.material.opacity=.9*(1-e*.8)});fog.style.opacity=white.toFixed(3);
  sh.position.set(eye.x,.03,eye.z);sh.scale.setScalar(b?2.4-b*1.2:.01);sh.material.opacity=.26*b;
  if(u>=DROP)landed();return true};

 // ---------- names over the houses, and pressing things
 const tags=names.map((n,i)=>{const b=document.createElement('button');b.className='tag off';b.textContent=n;b.onclick=()=>{if(!still){hpress(i);hlet(true)}choose(i)};host.append(b);return b});
 const talk=document.createElement('div');talk.className='ctalk';talk.setAttribute('aria-hidden','true');host.append(talk);let tT=0;const say=s=>{talk.textContent=s;talk.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>talk.classList.remove('on'),2300)};
 const talkStep=()=>{v.set(C.x,C.y+1.75,C.z).project(cam);const w=talk.offsetWidth/2+8;talk.style.transform=`translate(${clamp((v.x+1)/2*W,w,W-w).toFixed(1)}px,${Math.max(44,(1-v.y)/2*H).toFixed(1)}px) translate(-50%,-100%)`};
 const TOP=[3.55,3.6,4.9,4.4,3.75,3.6,2.75],v=new T.Vector3();
 // labels keep clear of the heading at the top
 const hdE=host.parentElement.querySelector('.ihead');let hdR=[0,0,0],hdN=0;const hdM=()=>{if(hdE&&hdN++%30===0){const a=host.getBoundingClientRect();let l=1e9,r=0,b=0;for(const c of hdE.children){const g=document.createRange();g.selectNodeContents(c);const q=g.getBoundingClientRect();l=Math.min(l,q.left-a.left);r=Math.max(r,q.right-a.left);b=Math.max(b,q.bottom-a.top)}hdR=[l,r,b]}},hdY=(x,b)=>x+b.offsetWidth/2>hdR[0]-6&&x-b.offsetWidth/2<hdR[1]+6?hdR[2]+b.offsetHeight+16:8;
 const tagStep=()=>(hdM(),tags).forEach((b,i)=>{const on=sel<0&&drop<0&&!out;b.classList.toggle('off',!on);if(!on)return;v.set(home[i].x,TOP[i],home[i].z).project(cam);const w=b.offsetWidth/2+8;const x=clamp((v.x+1)/2*W,w,W-w);b.style.transform=`translate(${x.toFixed(1)}px,${Math.max(hdY(x,b),(1-v.y)/2*H).toFixed(1)}px) translate(-50%,-100%)`});
 const choose=i=>{if(drop>=0){landed();C.act=null;C.then=null}fly(i);C.call=i;C.after=null;if(C.y>.5&&!C.hop){C.hop={x0:C.x,z0:C.z,x1:.45,z1:3.4,y0:C.y,y1:0,h:.5,d:.4,t:0};C.front=true;C.then=()=>come(i)}else if(C.hop){C.hop.y1=0;C.then=()=>{if(Math.hypot(C.x-1.3,C.z-3.95)<.5){C.x=.45;C.z=3.4;C.front=true}come(i)}}else come(i);onHouse(i)};
 const come=i=>visit(i,()=>{onHouse(i,true);act('hello',1,()=>{C.wait=rnd(.3,1);if(C.call>=0)act(pick(['cheer','dance']),1)})});
 const leave=()=>{fly(-1);C.call=-1;C.wait=.6};
 const ray=new T.Raycaster(),ndc=new T.Vector2(),hits=home.map((h,i)=>{const m=new T.Mesh(new T.CylinderGeometry(1.75*(h.s||1),1.9*(h.s||1),TOP[i]-.5,12),new T.MeshBasicMaterial());m.position.set(h.x,(TOP[i]-.5)/2,h.z);m.updateMatrixWorld();return m});
 const at=(x,y)=>{const r=canvas.getBoundingClientRect();ndc.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);ray.setFromCamera(ndc,cam);const cd=v.set(C.x,C.y+.8,C.z).project(cam),near=Math.hypot((cd.x-ndc.x)*W,(cd.y-ndc.y)*H)/2;if(near<Math.max(26,H*.8/ cam.position.distanceTo(cat.position)))return'cat';const h=ray.intersectObjects(hits)[0];return h?hits.indexOf(h.object):-1};
 const HP={i:-1,v:0,t:0,to:null};const hpress=i=>{HP.i=i;HP.t=1.05;HQ.uR.value=home[i].s||1;HQ.uH.value.x=home[i].x;HQ.uH.value.y=home[i].z},hlet=tap=>{if(!HP.t)return;HP.t=0;if(tap)HQ.uH.value.z=Math.max(HQ.uH.value.z,1.1)},hstep=dt=>{const u=HQ.uH.value;HP.v+=((HP.t-u.z)*(HP.t?330:240)-HP.v*(HP.t?17:3.3))*dt;u.z+=HP.v*dt;if(!HP.t&&Math.abs(u.z)+Math.abs(HP.v)*.05<.004){u.z=0;HP.v=0}};
 let dr=null;canvas.addEventListener('pointerdown',e=>{if(drop<0){const h=at(e.clientX,e.clientY);if(typeof h==='number'&&h>=0)hpress(h)}if(drop>=0)drop=Math.max(drop,DROP-.45);dr={x:e.clientX,y:e.clientY,a:daz,e:del,m:0};try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
 canvas.addEventListener('pointermove',e=>{if(!dr){if(e.pointerType==='mouse'){const h=at(e.clientX,e.clientY);canvas.style.cursor=h===-1?'grab':'pointer';tags.forEach((b,i)=>b.classList.toggle('hot',i===h))}return}const dx=e.clientX-dr.x,dy=e.clientY-dr.y;dr.m=Math.max(dr.m,Math.hypot(dx,dy));if(dr.m>6){hlet(false);const k=sel<0?1:.35;daz=dr.a-dx/W*3.4*k;del=clamp(dr.e+dy/H*1.4*k,-.25,.5);if(sel>=0)daz=clamp(daz,-.7,.7)}});
 const tapFn=n=>{C.after=null;if(C.hop||C.way.length){C.sq=.3}else act(n);onSay(n)};let tn=0;
 const up=e=>{hlet(dr&&dr.m<=6);if(dr&&dr.m<=6){const h=at(e.clientX,e.clientY);if(h==='cat')tapFn(['hello','cheer','spin','dance'][tn++%4]);else if(h>=0){if(h!==sel)choose(h)}}dr=null};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',()=>{hlet(false);dr=null});

 // ---------- frame
 let q=1,slow=0,lt=0,time=0;
 const step=now=>{const raw=lt?(now-lt)/1000:.016;lt=now;const dt=Math.min(.05,raw);if(host.clientWidth!==W||host.clientHeight!==H)size();
  // keep it smooth on weaker machines: draw fewer pixels
  if(raw>.034&&raw<.5)slow++;else slow=Math.max(0,slow-.5);if(slow>50&&q>.55){q=Math.max(.55,q*.8);slow=0;size()}
  hstep(dt);const go=still?0:dt;time+=go;const t=time;const rd=Math.min(.25,raw);if(!dropStep(Math.min(.12,raw),t))catStep(Math.min(.09,raw),t);aim(rd);if(out&&cam.position.distanceTo(cat.position)<2.3){cs.visible=runner.group.visible=false}
  sortStep(t);bars.forEach(b=>{const u=b.userData;u.x+=(u.to-u.x)*Math.min(1,go*9);u.up=(u.up||0)*(1-Math.min(1,go*5));b.position.copy(b0).addScaledVector(bdir,(u.x-3)*.225*.99);b.position.y=b0.y+u.up*.3});
  bubble.position.y=meta.at.bubble[1]+Math.sin(t*1.5)*.1;bubble.rotation.z=Math.sin(t*1.1)*.06;const pop=1+(sel===2?.12:0);bubble.scale.setScalar(mix(bubble.scale.x,pop*.93,.1));
  scope.rotation.y=home[3].ry+Math.sin(t*.35)*.12;scope.rotation.x=-.5+Math.sin(t*.27)*.12;scope.rotation.order='YXZ';quiz.rotation.y=home[4].ry+Math.sin(t*1.2)*.35;mic.rotation.y=home[1].ry+Math.sin(t*1.05+1)*.2;
  bv.a+=bv.v*dt;bv.v*=1-Math.min(1,dt*1.35);const bx=Math.sin(bv.a)*bv.r,bz=RC+Math.cos(bv.a)*bv.r;ball.position.set(bx,.2+Math.abs(Math.sin(bv.a*5))*Math.min(.3,Math.abs(bv.v)*.12),bz);ball.rotation.y=bv.a;ball.rotation.z-=bv.v*dt*7;
  flies.forEach((f,i)=>{const a=t*.42+f.o;f.g.position.set(Math.sin(a)*(3.4+i*.7),1.6+Math.sin(t*1.7+i)*.4+i*.25,1+Math.cos(a*1.3)*(3+i*.4));f.g.rotation.y=a+PI/2;const w=Math.sin(t*15+i)*.9;f.w[0].rotation.z=w;f.w[1].rotation.z=-w});
  isl.forEach(g=>{g.position.y=g.userData.y+Math.sin(t*.7+g.userData.o)*.22;g.rotation.y=Math.sin(t*.2+g.userData.o)*.3});
  clouds.forEach(g=>{g.position.x-=g.userData.v*go;if(g.position.x<-27)g.position.x=27});
  const ba=t*.075+2.2;balloon.position.set(Math.sin(ba)*9.2,3.5+Math.sin(t*.6)*.3,-6.2+Math.cos(ba)*2.6);
  for(let i=0;i<SP;i++){const s=spS[i];s.y+=s.v*go;if(s.y>7.5)s.y=.1;spA[i*3]=s.x+Math.sin(t*.6+s.o)*.3;spA[i*3+1]=s.y;spA[i*3+2]=s.z}sp.attributes.position.needsUpdate=true;
  steam.forEach(s=>{const u=(t*.22+s.userData.o)%1;s.position.set(Math.sin(u*6+s.userData.o*9)*.16,.95+u*1.5,.35);const k=.35+u*.75;s.scale.set(k,k,1);s.material.opacity=Math.sin(u*PI)*.4});
  puffs.forEach(s=>{if(!s.visible)return;const u=s.userData;u.l-=dt*2.4;if(u.l<=0){s.visible=false;return}s.position.x+=u.vx*dt;s.position.z+=u.vz*dt;s.position.y+=dt*.25;const k=.2+(1-u.l)*.45;s.scale.set(k,k,1);s.material.opacity=u.l*.75});
  world.position.y=still||drop>=0?0:Math.sin(t*.55)*.08;gl.render(scene,cam);seal();tagStep();talkStep()};
 size();over(P,L,SH);[sx,sy]=SH;try{await Promise.race([gl.compileAsync(scene,cam),new Promise(r=>setTimeout(r,3000))])}catch(_){};onReady&&onReady();
 return{step,nap(){W=0;gl.setPixelRatio(1);gl.setSize(2,2,false)},choose,leave,say,get sel(){return sel},set still(v){still=v},cat:C,cam,debug:{gl,scene,world,clouds,isl,balloon,spM,sh}};
}
