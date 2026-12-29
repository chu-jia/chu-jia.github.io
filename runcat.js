// The body she runs with. Her head stays your drawing (cut from the turning clip);
// below it is a small furry body with a spine, four legs and a tail that move by themselves.
import * as T from './three.module.min.js';
const PI=Math.PI,{sin,cos,max,min}=Math;
// centre of the head in each of the 36 turning frames, in pixels
export const HX=[218,220,221,222,225,229,232,227,225,218,218,219,219,221,226,231,232,234,235,236,238,239,243,245,247,237,229,220,219,220,220,218,217,216,216,216];

// ---- fur: soft lumps, each tied to one bone (or shared between two), drawn as thin shells one above the other
export function fur(bones,build){
 const P=[],N=[],B=[],W=[],L=[],I=[];
 const lump=(b,r,s,o,len,b2=b,mixZ=0)=>{const g=new T.SphereGeometry(r,22,16),p=g.attributes.position,n=g.attributes.normal,k=P.length/3;for(let i=0;i<p.count;i++){const x=p.getX(i)*s[0]+o[0],y=p.getY(i)*s[1]+o[1],z=p.getZ(i)*s[2]+o[2];P.push(x,y,z);const v=new T.Vector3(n.getX(i)/s[0],n.getY(i)/s[1],n.getZ(i)/s[2]).normalize();N.push(v.x,v.y,v.z);const w=b2===b?0:min(1,max(0,(z-mixZ)/.2+.5));B.push(bones.indexOf(b),bones.indexOf(b2));W.push(w);L.push(len)}for(const q of g.index.array)I.push(q+k)};
 build(lump);
 const SH=24,g=new T.InstancedBufferGeometry();g.instanceCount=SH;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('bn',new T.Float32BufferAttribute(B,2));g.setAttribute('bw',new T.Float32BufferAttribute(W,1));g.setAttribute('fl',new T.Float32BufferAttribute(L,1));g.setIndex(I);g.setAttribute('sh',new T.InstancedBufferAttribute(new Float32Array(SH).map((_,i)=>i/(SH-1)),1));
 const mats=bones.map(()=>new T.Matrix4()),un={M:{value:mats},wind:{value:new T.Vector3()},light:{value:new T.Vector3(-.45,.85,.5)},deep:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:un,vertexShader:`uniform mat4 M[${bones.length}];uniform vec3 wind;attribute vec2 bn;attribute float bw,fl,sh;varying vec3 vP,vN;varying float vS;
  void main(){mat4 m=M[int(bn.x)]*(1.-bw)+M[int(bn.y)]*bw;vec3 n=normalize(mat3(m)*normal);vec3 p=(m*vec4(position,1.)).xyz;p+=n*fl*sh+(wind+vec3(0.,-.4,0.))*fl*sh*sh*.8;vP=position*1.+vec3(bn.x*3.1);vN=n;vS=sh;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform float deep;uniform vec3 light;varying vec3 vP,vN;varying float vS;
  float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){float s=ns(vP*vec3(120.,120.,42.))*.62+ns(vP*vec3(48.,48.,20.))*.38;if(s<.08+vS*.66)discard;
   vec3 n=normalize(vN);float d=dot(n,normalize(light))*.5+.5;d=smoothstep(.02,.82,d);
   vec3 c=mix(mix(vec3(.80,.735,.775),vec3(.66,.56,.64),deep),vec3(1.,.985,.985),d);c*=mix(.94,1.015,pow(vS,.6));c+=(s-.5)*.03;gl_FragColor=vec4(min(c,vec3(1.)),1.);}`});
 const body=new T.Mesh(g,mat);body.frustumCulled=false;
 return{body,mats,un}}

// two front paws, held in front of the camera
export function makePaws(){
 const root=new T.Group(),arms=[-1,1].map(k=>{const a=new T.Object3D(),b=new T.Object3D();b.position.set(0,.34,0);a.add(b);root.add(a);return{k,a,b}}),bones=arms.flatMap(q=>[q.a,q.b]);
 const{body,mats,un}=fur(bones,lump=>arms.forEach(q=>{lump(q.a,.088,[1,4.2,.95],[0,-.06,0],.034);lump(q.a,.1,[1,4.6,.95],[0,-.42,0],.036);lump(q.b,.112,[1.14,1,.86],[0,.02,0],.02);[[-.098,.07,.036],[-.036,.112,.042],[.036,.112,.042],[.098,.07,.036]].forEach(([x,y,s])=>lump(q.b,s,[.95,1.35,1.05],[x,y,.012],.01))}));
 // g: 0 = stretched out in the fall, 1 = holding the lines
 const m=(a,b,t)=>a+(b-a)*t,pose=(cam,g,t,fall)=>{root.matrixAutoUpdate=false;root.matrix.copy(cam.matrixWorld);const w=min(1,cam.aspect);arms.forEach(({k,a,b})=>{a.scale.setScalar(.6+.4*w);const s=sin(t*9+k)*.012*fall;a.position.set(k*m(.48,.8,g)*(w<1?w*1.08:1)+s,m(-.60,-.16,g)+sin(t*2.3+k)*.012,m(-.98,-1.02,g));a.rotation.set(m(-.95,-.12,g)+s*2,m(k*.1,0,g),m(k*.36,k*.2,g)+sin(t*3.1+k*2)*.05*fall);b.rotation.set(m(-.12,.5,g)+sin(t*7+k)*.06*fall,0,0)});root.updateMatrixWorld(true);bones.forEach((b,i)=>mats[i].copy(b.matrixWorld));un.wind.value.set(0,.8*fall,0);un.deep.value=1;un.light.value.set(-.5,.75,.42).transformDirection(cam.matrixWorld)};
 return{body,pose}}

export function makeRunner(cell){
 const root=new T.Group(),bones=[],bone=(p,x,y,z)=>{const b=new T.Object3D();b.position.set(x,y,z);p.add(b);bones.push(b);return b};
 const pelvis=bone(root,0,.47,-.2),chest=bone(pelvis,0,.02,.2);
 const leg=(p,x,z,u,l)=>{const a=bone(p,x,-.06,z),b=bone(a,0,-u,0),c=bone(b,0,-l,0);return[a,b,c]};
 const FL=leg(chest,.13,.13,.17,.17),FR=leg(chest,-.13,.13,.17,.17),BL=leg(pelvis,.14,-.1,.18,.17),BR=leg(pelvis,-.14,-.1,.18,.17);
 const tail=[bone(pelvis,0,.1,-.2)];for(let i=1;i<7;i++)tail.push(bone(tail[i-1],0,0,-.088));
 const{body,mats,un}=fur(bones,lump=>{
 lump(pelvis,.2,[1,1.02,1.1],[0,.01,-.04],.085,chest,.12);lump(pelvis,.185,[1,1,1.25],[0,.02,.1],.085,chest,.1);lump(chest,.2,[1.02,1.05,1],[0,.02,.06],.1);lump(chest,.15,[1.05,1.1,.9],[0,.02,.17],.11);
 for(const q of[FL,FR]){lump(q[0],.088,[1,1.45,1.1],[0,-.06,0],.05);lump(q[1],.068,[1,1.6,1],[0,-.07,0],.032);lump(q[2],.078,[1,.72,1.25],[0,-.005,.028],.02)}
 for(const q of[BL,BR]){lump(q[0],.115,[.85,1.3,1.2],[0,-.05,.01],.06);lump(q[1],.068,[1,1.55,1],[0,-.07,0],.034);lump(q[2],.08,[1,.7,1.35],[0,-.005,.032],.02)}
 [.06,.085,.108,.12,.115,.092,.06].forEach((r,i)=>lump(tail[i],r,[1,1,1.25],[0,0,-.05],.045+.075*sin((i+1)/7.6*PI)));
 });
 // ---- head: your drawing on a card that always faces the camera
 const K=.75,cv=document.createElement('canvas');cv.width=300;cv.height=276;const cx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
 const px=1.62/cell.h,head=new T.Sprite(new T.SpriteMaterial({map:tex,toneMapped:false,transparent:true,alphaTest:.03}));head.scale.set(300/K*px,276/K*px,1);head.center.set(.5,.2);
 let shown=-1;const face=(i,bmp)=>{if(!bmp||i===shown)return;shown=i;const w=bmp.width/6,h=bmp.height/6,k=w/cell.w;cx.globalCompositeOperation='source-over';cx.clearRect(0,0,300,276);cx.drawImage(bmp,i%6*w+(HX[i]-200)*k,Math.floor(i/6)*h+0*k,400*k,368*k,0,0,300,276);
  // soften the lower edge so that the ruff melts into the fur
  cx.globalCompositeOperation='destination-in';const q=cx.createRadialGradient(150,112,0,150,112,142);q.addColorStop(0,'#000');q.addColorStop(.83,'#000');q.addColorStop(1,'#0000');cx.save();cx.translate(0,-14);cx.scale(1,1.06);cx.fillStyle=q;cx.fillRect(0,0,300,300);cx.restore();tex.needsUpdate=true};
 const group=new T.Group();group.add(body,head);group.visible=false;
 const hp=new T.Vector3(),tc=new T.Vector3();
 // ph: where she is in her stride (0..1), k: how hard she runs (0..1), turn: how sharply she leans
 const pose=(x,y,z,yaw,ph,k,turn,view,bmp,cam)=>{
  const a=ph*PI*2,flex=sin(a),lift=max(0,sin(a+.5));
  root.position.set(x,y+.035*k+lift*.085*k,z);root.rotation.set(0,yaw,-turn*.22,'YXZ');
  pelvis.rotation.x=(-.10+.13*flex)*k;chest.rotation.x=(.04-.24*flex)*k;pelvis.position.y=.47-.02*k;
  // hind legs push together, front legs reach together, each a touch apart
  const L=(q,p,amp,off,fold)=>{const s=sin(a+p);q[0].rotation.x=-(s*amp+off)*k;q[1].rotation.x=(fold+max(0,cos(a+p))*1.25)*k;q[2].rotation.x=-(max(0,cos(a+p))*.35)*k};
  L(FL,0,.95,.08,.05);L(FR,-.55,.95,.08,.05);
  const H=(q,p)=>{const s=sin(a+p);q[0].rotation.x=-(s*.85-.12)*k-.12;q[1].rotation.x=.22+max(0,cos(a+p))*1.15*k;q[2].rotation.x=-.1-max(0,cos(a+p))*.4*k};H(BL,PI*.82);H(BR,PI*.62);
  tail.forEach((b,i)=>{b.rotation.x=(i?.17:.75)-(.12*k)+sin(a-i*.55)*.10*k;b.rotation.y=sin(a*.5-i*.5)*.09-turn*.10});
  root.updateMatrixWorld(true);bones.forEach((b,i)=>mats[i].copy(b.matrixWorld));un.wind.value.set(-sin(yaw),.1,-cos(yaw)).multiplyScalar(.75*k);
  hp.set(0,.13,.2).applyMatrix4(chest.matrixWorld);head.position.copy(hp);head.position.y+=sin(a+1.1)*.018*k;if(cam){tc.copy(cam).sub(head.position).normalize();const f=max(0,tc.x*sin(yaw)+tc.z*cos(yaw));head.position.addScaledVector(tc,.34*f);head.position.y+=.03*f}head.material.rotation=sin(a+.7)*.035*k;face(view,bmp)};
 return{group,pose};
}
