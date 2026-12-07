// Nyora 3D fidèle au dessin (modèle généré depuis l'illustration validée puis lissé), animée comme un être vivant :
// nage (ondulation du corps), tête qui regarde autour, clignements des yeux (paupières), nageoires qui battent,
// main qui salue, queue qui s'enroule, respiration.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
// clignements : instants fixes (pour une vidéo identique à chaque rendu), parfois doubles, comme un vrai regard
const CLIGNE=[];{let t=1.3,k=0;while(t<600){CLIGNE.push(t);if(k%4===2)CLIGNE.push(t+.32);t+=2.1+((k*37)%23)/10;k++}}
function paupiere(t){let v=0;for(const c of CLIGNE){const d=t-c;if(d<-.01)break;if(d<.24)v=Math.max(v,d<.09?d/.09:1-(d-.09)/.15)}return Math.max(0,Math.min(1,v))}
export function chargerNyora(url,yeux,opt={}){return new Promise(ok=>{new GLTFLoader().load(url,g=>{
  const racine=g.scene;let mesh=null;racine.traverse(o=>{if(o.isMesh&&!mesh)mesh=o});
  // surface très lisse : normales adoucies sur tout le corps
  mesh.geometry=toCreasedNormals(mesh.geometry,Math.PI*.6);
  const geo=mesh.geometry;geo.computeBoundingBox();const bb=geo.boundingBox,C=bb.getCenter(new THREE.Vector3()),K=1/(bb.max.y-bb.min.y);
  const U={uC:{value:C},uK:{value:K},uT:{value:0},uMainD:{value:0},uMainG:{value:0},uTete:{value:new THREE.Matrix3()},uQueue:{value:0},uDebug:{value:opt.debug?1:0}};
  const mat=mesh.material;mat.roughness=.55;mat.metalness=0;
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      uniform vec3 uC;uniform float uK,uT,uMainD,uMainG,uQueue;uniform mat3 uTete;varying vec3 vQ;
      mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
      mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
      vec3 nage(vec3 q){// ondulation du corps (gauche-droite et avant-arrière) + respiration du ventre
        float r=.3+abs(q.y);q.x+=.022*sin(uT*2.2-q.y*5.)*r;q.z+=.016*sin(uT*1.6-q.y*3.5)*r;
        float wv=exp(-pow((q.y+.02)/.12,2.));q.xz*=1.+.025*sin(uT*2.4)*wv;return q;}`)
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      {float wT0=smoothstep(.16,.28,(position.y-uC.y)*uK);objectNormal=normalize(mix(objectNormal,uTete*objectNormal,wT0));}`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 q=(transformed-uC)*uK;vQ=q;vec3 q0=q;
      // nageoires pectorales : battent vite (comme un vrai hippocampe), la gauche salue
      float bande=smoothstep(.0,.05,q.y)*(1.-smoothstep(.24,.3,q.y));
      float wD=smoothstep(.085,.125,q.x)*bande,wG=smoothstep(-.085,-.125,q.x)*bande;
      vec3 pD=vec3(.095,.06,q.z),pG=vec3(-.095,.06,q.z);
      q=pD+rotZ(uMainD*wD)*(q-pD);q=pG+rotZ(uMainG*wG)*(q-pG);
      // nageoire dorsale : vibre
      float wDo=smoothstep(-.13,-.19,q.z)*smoothstep(-.2,-.12,q.y)*(1.-smoothstep(.06,.12,q.y));
      q.x+=sin(uT*17.+q.y*45.)*.012*wDo;
      // queue qui s'enroule
      float wQ=smoothstep(-.27,-.47,q.y);vec3 pQ=vec3(0.,-.28,0.);q=pQ+rotX(uQueue*wQ)*(q-pQ);
      // tête : regarde autour (matrice calculée en JS, partagée avec les paupières)
      float wT=smoothstep(.16,.28,q0.y);vec3 pT=vec3(0.,.2,0.);q=mix(q,pT+uTete*(q-pT),wT);
      q=nage(q);transformed=q/uK+uC;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDebug;varying vec3 vQ;')
     .replace('#include <dithering_fragment>',`#include <dithering_fragment>
      if(uDebug>.5){float wDo=smoothstep(-.13,-.19,vQ.z)*smoothstep(-.2,-.12,vQ.y)*(1.-smoothstep(.06,.12,vQ.y));gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,0.,1.),wDo);}`)};
  mesh.castShadow=true;
  const G=new THREE.Group();racine.position.copy(C).multiplyScalar(-1);const s=new THREE.Group();s.add(racine);s.scale.setScalar(3.2*K);G.add(s);
  // espace « normalisé » (hauteur 1) pour poser les paupières aux mêmes coordonnées que le shader
  const Q=new THREE.Group();Q.scale.setScalar(3.2);G.add(Q);
  const lids=(yeux||[]).map(e=>{const c=new THREE.Vector3(...e.c),n=new THREE.Vector3(...e.n).normalize(),R=e.r*1.12;
    const peau=new THREE.Color(e.peau).offsetHSL(0,.04,.07);
    const pivot=new THREE.Group();const base=new THREE.Group();Q.add(base);base.add(pivot);
    const lid=new THREE.Mesh(new THREE.SphereGeometry(R,40,24),new THREE.MeshStandardMaterial({color:peau,roughness:.5}));lid.scale.set(1,1,.32);lid.position.y=-R;pivot.add(lid);
    const cils=new THREE.Mesh(new THREE.TorusGeometry(R*.98,R*.07,8,32,Math.PI),new THREE.MeshStandardMaterial({color:'#3a1a08',roughness:.6}));cils.rotation.z=Math.PI;cils.position.set(0,-R*1.0,R*.3);cils.scale.set(1,.5,1);pivot.add(cils);
    pivot.position.y=R;return {c,n,R,base,pivot}});
  const M=new THREE.Matrix4(),R3=new THREE.Matrix3(),eul=new THREE.Euler(),pT=new THREE.Vector3(0,.2,0),tmp=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function nageJS(v,t){const r=.3+Math.abs(v.y);v.x+=.022*Math.sin(t*2.2-v.y*5)*r;v.z+=.016*Math.sin(t*1.6-v.y*3.5)*r;return v}
  function maj(t,o={}){U.uT.value=t;
    const salut=o.coucou??Math.max(0,Math.sin(t*.7-.6))**.5;
    U.uMainG.value=-(Math.sin(t*9)*.6+.3)*salut+Math.sin(t*14)*.12*(1-salut);U.uMainD.value=Math.sin(t*14+1)*.14;
    U.uQueue.value=Math.sin(t*1.3)*.32;
    // la tête regarde à gauche, à droite, hoche un peu (curiosité)
    eul.set(Math.sin(t*1.7)*.07,Math.sin(t*.55)*.38+Math.sin(t*1.9)*.05,Math.sin(t*.9+1)*.07,'YXZ');M.makeRotationFromEuler(eul);R3.setFromMatrix4(M);U.uTete.value.copy(R3);
    const ferme=o.paupiere??paupiere(t);
    lids.forEach(l=>{const c=l.c.clone().sub(pT).applyMatrix3(R3).add(pT);const n=l.n.clone().applyMatrix3(R3);nageJS(c,t);
      l.base.position.copy(c).addScaledVector(n,.004);tmp.copy(l.base.position).add(n);l.base.up.copy(up);l.base.lookAt(tmp.multiplyScalar(1));
      l.base.lookAt(l.base.localToWorld(new THREE.Vector3(0,0,1)).sub(G.position).length()?c.clone().add(n):c);
      l.pivot.scale.y=.04+ferme*.96;l.base.visible=true});
  }
  // lookAt dans l'espace Q (le groupe parent) : on oriente via une matrice
  const _maj=maj;function maj2(t,o){_maj(t,o);lids.forEach(l=>{const c=l.base.position,n=l.n.clone().applyMatrix3(R3).normalize();
      const x=new THREE.Vector3().crossVectors(up,n).normalize(),y=new THREE.Vector3().crossVectors(n,x);M.makeBasis(x,y,n);l.base.quaternion.setFromRotationMatrix(M)})}
  maj2(0);ok({groupe:G,maj:maj2,mesh,paupiere})},e=>{if(opt.progres&&e.total)opt.progres(Math.round(e.loaded/e.total*100))})})}
