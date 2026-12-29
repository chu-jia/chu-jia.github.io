// Two front paws in a suit, seen by their owner.
import * as T from './three.module.min.js';
const PI=Math.PI,{sin,cos,min}=Math;
export function makeMitts(paint,c){
 const m=(k,r=.42)=>paint(new T.MeshPhysicalMaterial({color:k,roughness:r,clearcoat:.5,clearcoatRoughness:.3})),A=m(c.arm,.5),B=m(c.band),G=m(c.glove),P=m(c.tip,.36),root=new T.Group();root.matrixAutoUpdate=false;root.visible=false;
 const arms=[-1,1].map(k=>{const a=new T.Group(),put=(g,mt,x,y,z,rx=0,s)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.rotation.x=rx;if(s)o.scale.set(...s);o.frustumCulled=false;o.renderOrder=1;a.add(o);return o};
  // the arm points along -z, the paw is at the origin
  put(new T.CylinderGeometry(.074,.092,.7,28),A,0,-.01,.46,PI/2);for(const z of[.30,.42,.54])put(new T.TorusGeometry(.078+z*.02,.014,10,32),A,0,-.01,z);put(new T.TorusGeometry(.088,.03,12,36),B,0,0,.13);put(new T.CylinderGeometry(.094,.094,.055,30),c.band2?m(c.band2):B,0,-.005,.205,PI/2);
  put(new T.SphereGeometry(.125,30,22),G,0,.005,0,0,[1.05,.86,1.12]);for(const[x,z]of[[-.075,-.095],[0,-.125],[.075,-.095]])put(new T.SphereGeometry(.052,20,14),G,x,-.002,z,0,[1,.95,1.15]);put(new T.SphereGeometry(.122,28,18),P,0,-.028,-.03,0,[1.08,.62,1.2]);root.add(a);return{k,a}});
 // where: function(k) gives [x,y,z,rx,ry,rz] in front of the eyes
 const pose=(cam,where)=>{root.visible=true;root.matrix.copy(cam.matrixWorld);root.matrixWorldNeedsUpdate=true;const w=min(1,.42+.6*cam.aspect);for(const{k,a}of arms){const[x,y,z,rx,ry,rz]=where(k);a.position.set(k*x*w,y,z);a.rotation.set(rx,k*ry,k*rz);a.scale.setScalar(w<1?w*.92:1)}root.updateMatrixWorld(true)};
 return{root,pose}}
