// The body she swims with: the diving suit from your drawing, built as small round shapes, with a fur tail and her own face inside a glass bubble.
import * as T from './three.module.min.js';
import {fur,HX} from './runcat.js';
const PI=Math.PI,{sin,cos,max,min}=Math;
export function makeDiver(cell,wet){
 const root=new T.Group(),m=(c,r=.38,o={})=>wet(new T.MeshPhysicalMaterial({color:c,roughness:r,clearcoat:.5,clearcoatRoughness:.3,...o}));
 const TEAL=m('#5fb7a4',.5),DARK=m('#2f8f80',.32),CREAM=m('#f6dcc3',.36),GOLD=m('#e2bd86',.28,{metalness:.45});
 const put=(p,g,mt,x=0,y=0,z=0,rx=0,ry=0,rz=0,s)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);if(s)o.scale.set(...s);o.frustumCulled=false;p.add(o);return o},bone=(p,x,y,z)=>{const b=new T.Object3D();b.position.set(x,y,z);p.add(b);return b};
 const S=(r,a=26,b=18)=>new T.SphereGeometry(r,a,b),CY=(a,b,h,n=26)=>new T.CylinderGeometry(a,b,h,n),TO=(r,t,n=40)=>new T.TorusGeometry(r,t,12,n),CA=(r,l)=>new T.CapsuleGeometry(r,l,10,24);
 const hip=bone(root,0,0,-.16),chest=bone(hip,0,.03,.2);
 put(hip,S(.225),TEAL,0,0,-.01,0,0,0,[1.02,.98,1.12]);put(hip,CA(.2,.2),TEAL,0,.02,.1,PI/2);put(chest,S(.215),TEAL,0,.0,.04,0,0,0,[1.05,1,1.05]);put(chest,S(.2),CREAM,0,-.05,.05,0,0,0,[.62,1,1.1]);put(hip,S(.2),CREAM,0,-.05,0,0,0,0,[.55,1,1.1]);
 put(hip,TO(.212,.018),DARK,0,.01,.1);for(const k of[-1,1])put(chest,TO(.075,.012,24),GOLD,k*.2,.03,.06,0,PI/2,0),put(chest,S(.075,18,12),CREAM,k*.192,.03,.06,0,0,0,[.4,1,1]);
 // collar, tilted towards the helmet
 const neck=bone(chest,0,.1,.16);neck.rotation.x=.62;put(neck,CY(.335,.3,.13,44),CREAM,0,.04,0);put(neck,TO(.338,.026,48),DARK,0,.105,0,PI/2);put(neck,TO(.3,.026,48),DARK,0,-.025,0,PI/2);for(let i=0;i<10;i++){const a=i/10*PI*2+.3;put(neck,S(.022,10,8),GOLD,sin(a)*.322,.04,cos(a)*.322)}put(neck,TO(.062,.018,24),GOLD,0,.04,.325,.12);put(neck,S(.058,18,12),DARK,0,.04,.322,0,0,0,[1,1,.6]);
 // tanks and hose
 for(const k of[-1,1]){const t=bone(chest,k*.085,.25,-.12);t.rotation.x=PI/2+.12;put(t,CA(.078,.17),CREAM);put(t,CY(.081,.081,.045),DARK,0,.0,0);put(t,CY(.08,.08,.03),DARK,0,-.12,0);put(t,CY(.03,.034,.05,14),GOLD,0,.185,0);put(t,S(.026,10,8),GOLD,0,.22,0)}
 {const c=new T.CatmullRomCurve3([[.05,.27,.1],[.13,.36,.13],[.2,.34,.08],[.22,.24,.06],[.24,.2,.1]].map(p=>new T.Vector3(...p)));put(chest,new T.TubeGeometry(c,24,.024,10),DARK)}
 const leg=(p,x,y,z,back)=>{const a=bone(p,x,y,z),b=bone(a,0,-.17,0),c=bone(b,0,-.13,0);put(a,CA(back?.098:.082,.1),TEAL,0,-.07,0);put(a,S(.07,18,12),CREAM,Math.sign(x)*.05,-.1,.02,0,0,0,[.75,1.1,1]);put(b,CY(.074,.064,.13),CREAM,0,-.05,0);put(b,S(.074,18,12),CREAM,0,0,0);put(b,TO(.066,.019,26),DARK,0,-.105,0,PI/2);put(c,S(.082,20,14),CREAM,0,-.015,.03,0,0,0,[.95,.8,1.25]);put(c,S(.075,20,14),DARK,0,-.022,.075,0,0,0,[1,.75,.95]);put(c,CY(.083,.086,.03),DARK,0,-.075,.035,0,0,0,[.98,1,1.3]);return[a,b,c]};
 const FL=leg(chest,.16,-.07,.08),FR=leg(chest,-.16,-.07,.08),BL=leg(hip,.13,-.06,-.1,1),BR=leg(hip,-.13,-.06,-.1,1);
 const tail=[bone(hip,0,.08,-.2)];for(let i=1;i<7;i++)tail.push(bone(tail[i-1],0,0,-.092));
 const f=fur(tail,lump=>[.055,.085,.112,.128,.122,.098,.062].forEach((r,i)=>lump(tail[i],r,[1,1,1.25],[0,0,-.05],.05+.08*sin((i+1)/7.6*PI))));
 // the glass bubble
 const R=.5,ball=new T.Mesh(S(R,56,36),new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec3 n,v,w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);w=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n,v,w;void main(){vec3 N=normalize(n);float f=1.-max(0.,dot(N,normalize(v)));float rim=pow(f,3.2)*.95,line=smoothstep(.80,.9,f)*.35;vec2 q=N.xy;float a=atan(q.y,q.x),r=length(q);float s1=smoothstep(.06,.0,abs(r-.80))*smoothstep(.5,.2,abs(a-2.55)),s2=smoothstep(.05,.0,abs(r-.84))*smoothstep(.42,.2,abs(a-1.35))*.8;float al=.07+rim+line+max(s1,s2)*.9;gl_FragColor=vec4(mix(vec3(.80,.97,.97),vec3(1.),clamp(rim+s1+s2,0.,1.)),min(al,.96));}'}));ball.renderOrder=6;ball.frustumCulled=false;
 const cv=document.createElement('canvas');cv.width=300;cv.height=276;const cx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
 const px=1.46/cell.h/.75,head=new T.Sprite(new T.SpriteMaterial({map:tex,toneMapped:false,transparent:true,alphaTest:.03}));head.scale.set(300*px,276*px,1);head.center.set(.5,.47);head.renderOrder=5;
 let shown=-1;const face=(i,b)=>{if(!b||i===shown)return;shown=i;const w=b.width/6,h=b.height/6,k=w/cell.w;cx.globalCompositeOperation='source-over';cx.clearRect(0,0,300,276);cx.drawImage(b,i%6*w+(HX[i]-200)*k,Math.floor(i/6)*h,400*k,368*k,0,0,300,276);cx.globalCompositeOperation='destination-in';const q=cx.createRadialGradient(150,112,0,150,112,142);q.addColorStop(0,'#000');q.addColorStop(.86,'#000');q.addColorStop(1,'#0000');cx.save();cx.translate(0,-14);cx.scale(1,1.06);cx.fillStyle=q;cx.fillRect(0,0,300,300);cx.restore();tex.needsUpdate=true};
 const group=new T.Group();group.add(root,f.body,head,ball);group.visible=false;
 const hp=new T.Vector3(),tc=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion();
 // ph: stroke (0..1), k: effort (0..1), turn: bank, pitch: nose down (+) or up (-)
 const pose=(x,y,z,yaw,pitch,ph,k,turn,view,bmp,cam)=>{const a=ph*PI*2;
  root.position.set(x,y+sin(a+.6)*.03,z);root.rotation.set(pitch+sin(a)*.05*k,yaw,-turn*.45,'YXZ');hip.rotation.x=sin(a-.6)*.09*k;chest.rotation.x=-.12+sin(a)*.07*k;
  const F=(l,p)=>{const s=sin(a+p),c=max(0,cos(a+p));l[0].rotation.x=-.75+s*.75*k;l[0].rotation.z=Math.sign(l[0].position.x)*(.15+.18*c*k);l[1].rotation.x=-.1-c*.95*k;l[2].rotation.x=.5},B=(l,p)=>{const s=sin(a*1.5+p);l[0].rotation.x=.95+s*.42*k;l[0].rotation.z=Math.sign(l[0].position.x)*.14;l[1].rotation.x=.32+max(0,-cos(a*1.5+p))*.5*k;l[2].rotation.x=.75+s*.3};
  F(FL,0);F(FR,PI);B(BL,0);B(BR,PI);tail.forEach((b,i)=>{b.rotation.x=(i?.13:.45)+sin(a-i*.55)*.12*k;b.rotation.y=sin(a*.5-i*.6)*.13-turn*.12});
  root.updateMatrixWorld(true);tail.forEach((b,i)=>f.mats[i].copy(b.matrixWorld));f.un.wind.value.set(-sin(yaw),.3,-cos(yaw)).multiplyScalar(.6*k);
  hp.set(0,.47,0).applyMatrix4(neck.matrixWorld);ball.position.copy(hp);ball.quaternion.copy(cam.quaternion);head.position.copy(hp);tc.copy(cam.position).sub(hp).normalize();head.position.addScaledVector(tc,.06);
  up.set(0,1,0).applyQuaternion(root.getWorldQuaternion(q)).applyQuaternion(q.copy(cam.quaternion).invert());head.material.rotation=Math.atan2(-up.x,Math.abs(up.y)+.55)*.9;face(view,bmp)};
 return{group,pose}}
