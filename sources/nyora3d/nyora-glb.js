// Nyora 3D fidèle au dessin (modèle généré depuis l'illustration validée, lissé), animée comme un être vivant :
// vrais yeux 3D qui regardent autour et clignent, bouche qui bouge, nageoires et crinière qui ondulent,
// salouva qui flotte autour d'elle (noué à la taille), queue qui s'enroule, main qui salue.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
// instants fixes (vidéo identique à chaque rendu) : clignements parfois doubles, regards qui changent
const CLIGNE=[];{let t=1.3,k=0;while(t<900){CLIGNE.push(t);if(k%4===2)CLIGNE.push(t+.32);t+=2.1+((k*37)%23)/10;k++}}
function paupiere(t){let v=0;for(const c of CLIGNE){const d=t-c;if(d<-.01)break;if(d<.24)v=Math.max(v,d<.09?d/.09:1-(d-.09)/.15)}return Math.max(0,Math.min(1,v))}
const REGARDS=[[0,0],[.7,.1],[.5,-.2],[-.6,.15],[-.2,-.1],[.1,.35],[-.7,-.05],[.3,.05],[0,-.25],[.65,.3]];
function regard(t){const d=1.15,i=Math.floor(t/d),f=Math.min(1,(t-i*d)/.12),a=REGARDS[i%REGARDS.length],b=REGARDS[(i+1)%REGARDS.length],e=f*f*(3-2*f);return[a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e]}
function parole(t){// ouverture de la bouche : syllabes par moments, sinon sourire calme
  const p=Math.max(0,Math.sin(t*.45+.3));return p*Math.max(0,Math.sin(t*9.3)*.6+Math.sin(t*5.1+1)*.4)}
export function chargerNyora(url,yeux,opt={}){return new Promise(ok=>{new GLTFLoader().load(url,g=>{
  const racine=g.scene;let mesh=null;racine.traverse(o=>{if(o.isMesh&&!mesh)mesh=o});
  mesh.geometry=toCreasedNormals(mesh.geometry,Math.PI*.6);// surface très lisse
  const geo=mesh.geometry;if(!geo.attributes._tissu)geo.setAttribute('_tissu',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count),1));
  geo.computeBoundingBox();const bb=geo.boundingBox,C=bb.getCenter(new THREE.Vector3()),K=1/(bb.max.y-bb.min.y);
  const U={uC:{value:C},uK:{value:K},uT:{value:0},uMainD:{value:0},uMainG:{value:0},uTete:{value:new THREE.Matrix3()},uQueue:{value:0},uBouche:{value:0},uDebug:{value:opt.debug?1:0}};
  const mat=mesh.material;mat.roughness=.55;mat.metalness=0;
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute float _tissu;uniform vec3 uC;uniform float uK,uT,uMainD,uMainG,uQueue,uBouche;uniform mat3 uTete;varying vec3 vQ;varying float vTissu;
      mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
      mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
      vec3 nage(vec3 q){float r=.25+abs(q.y)*.6;q.x+=.009*sin(uT*1.8-q.y*3.)*r;q.z+=.008*sin(uT*1.6-q.y*2.5)*r;
        float wv=exp(-pow((q.y+.02)/.12,2.));q.xz*=1.+.018*sin(uT*2.2)*wv;return q;}`)
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      {float wT0=smoothstep(.12,.3,(position.y-uC.y)*uK);objectNormal=normalize(mix(objectNormal,uTete*objectNormal,wT0));}`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 q=(transformed-uC)*uK;vQ=q;vTissu=_tissu;vec3 q0=q;
      // salouva : noué à la taille, le bas flotte et ondule dans l'eau
      float pend=clamp((.06-q.y)/.42,0.,1.);float an=atan(q.x,q.z+.01);
      vec2 dr=normalize(q.xz-vec2(0.,-.01)+1e-5);
      float flot=_tissu*pend*(.014+.016*pend+.012*sin(uT*2.3+an*3.+q.y*14.)*pend);
      q.xz+=dr*flot;q.x+=_tissu*pend*pend*.03*sin(uT*1.7+q.y*6.+an);q.z+=_tissu*pend*pend*.02*sin(uT*1.3+an*2.);
      q.y+=_tissu*pend*pend*.014*sin(uT*1.9+an*2.);
      // nageoires pectorales : battent vite, la gauche salue
      float bande=smoothstep(.0,.05,q.y)*(1.-smoothstep(.24,.3,q.y))*(1.-_tissu);
      float wD=smoothstep(.085,.125,q.x)*bande,wG=smoothstep(-.085,-.125,q.x)*bande;
      vec3 pD=vec3(.095,.06,q.z),pG=vec3(-.095,.06,q.z);
      q=pD+rotZ(uMainD*wD)*(q-pD);q=pG+rotZ(uMainG*wG)*(q-pG);
      // nageoire dorsale : vibre ; crinière (crête du dos de la tête et du cou) : ondule
      float wDo=smoothstep(-.13,-.19,q.z)*smoothstep(-.2,-.12,q.y)*(1.-smoothstep(.06,.12,q.y))*(1.-_tissu);
      q.x+=sin(uT*19.+q.y*45.)*.022*wDo;
      float wCr=smoothstep(-.12,-.2,q.z)*smoothstep(.05,.14,q.y)*(1.-_tissu);q.x+=sin(uT*5.+q.y*22.)*.016*wCr*(-q.z-.1)*8.;
      // bouche : la mâchoire du bas descend quand elle parle
      float wB=smoothstep(.1,.05,abs(q.x))*smoothstep(.05,.1,q.z)*smoothstep(.25,.2,q.z);
      float dy=q.y-.185;q.y-=uBouche*.03*wB*smoothstep(-.075,-.005,dy)*(1.-smoothstep(-.005,.0,dy));q.y+=uBouche*.008*wB*smoothstep(.04,.0,dy)*step(0.,dy);
      // queue qui s'enroule
      float wQ=smoothstep(-.27,-.47,q.y)*(1.-_tissu);vec3 pQ=vec3(0.,-.28,0.);q=pQ+rotX(uQueue*wQ)*(q-pQ);
      // tête : regarde autour (matrice partagée avec les yeux 3D)
      float wT=smoothstep(.12,.3,q0.y);vec3 pT=vec3(0.,.2,0.);q=mix(q,pT+uTete*(q-pT),wT);
      q=nage(q);transformed=q/uK+uC;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDebug;varying vec3 vQ;varying float vTissu;')
     .replace('#include <dithering_fragment>',`#include <dithering_fragment>
      if(uDebug>.5){gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,0.,1.),vTissu*.7);}`)};
  mesh.castShadow=true;
  const G=new THREE.Group();racine.position.copy(C).multiplyScalar(-1);const s=new THREE.Group();s.add(racine);s.scale.setScalar(3.2*K);G.add(s);
  const Q=new THREE.Group();Q.scale.setScalar(3.2);G.add(Q);// espace normalisé (hauteur 1), comme le shader
  // yeux 3D par-dessus les yeux peints : blanc, iris marron qui bouge, pupille, reflets, paupière avec cils
  const blancM=new THREE.MeshPhysicalMaterial({color:'#fbfbf7',roughness:.12,clearcoat:1});
  const irisM=new THREE.MeshPhysicalMaterial({color:'#5a2e0e',roughness:.2,clearcoat:1}),anneauM=new THREE.MeshStandardMaterial({color:'#9a5a22',roughness:.35});
  const pupM=new THREE.MeshPhysicalMaterial({color:'#0d0603',roughness:.1,clearcoat:1}),refM=new THREE.MeshBasicMaterial({color:'#ffffff'});
  const yeux3d=(yeux||[]).map((e,k)=>{const c=new THREE.Vector3(...e.c),n=new THREE.Vector3(...e.n).normalize(),R=e.r*1.06;
    const base=new THREE.Group();Q.add(base);
    const blanc=new THREE.Mesh(new THREE.SphereGeometry(R,48,32),blancM);blanc.scale.set(1,1.12,.3);base.add(blanc);
    const iris=new THREE.Group();base.add(iris);
    const ir=new THREE.Mesh(new THREE.SphereGeometry(R*.62,40,24),irisM);ir.scale.set(1,1.1,.2);ir.position.z=R*.2;iris.add(ir);
    const an=new THREE.Mesh(new THREE.SphereGeometry(R*.46,40,24),anneauM);an.scale.set(1,1.1,.2);an.position.z=R*.215;iris.add(an);
    const pu=new THREE.Mesh(new THREE.SphereGeometry(R*.3,32,20),pupM);pu.scale.set(1,1.1,.2);pu.position.z=R*.23;iris.add(pu);
    for(const [x,y,rr] of[[-.2,.28,.17],[.22,-.18,.08]]){const h=new THREE.Mesh(new THREE.SphereGeometry(R*rr,16,12),refM);h.scale.z=.3;h.position.set(R*x,R*y,R*.27);base.add(h)}
    const peau=new THREE.Color(e.peau).offsetHSL(0,.04,.07);
    const pivot=new THREE.Group();base.add(pivot);const RL=R*1.1;
    const lid=new THREE.Mesh(new THREE.SphereGeometry(RL,40,24),new THREE.MeshStandardMaterial({color:peau,roughness:.5}));lid.scale.set(1,1.05,.36);lid.position.y=-RL;pivot.add(lid);
    pivot.position.y=RL*1.05;return {c,n,R,base,iris,pivot}});
  const M=new THREE.Matrix4(),R3=new THREE.Matrix3(),eul=new THREE.Euler(),pT=new THREE.Vector3(0,.2,0),up=new THREE.Vector3(0,1,0);
  function nageJS(v,t){const r=.25+Math.abs(v.y)*.6;v.x+=.009*Math.sin(t*1.8-v.y*3)*r;v.z+=.008*Math.sin(t*1.6-v.y*2.5)*r;return v}
  function maj(t,o={}){U.uT.value=t;
    const salut=o.coucou??Math.pow(Math.max(0,Math.sin(t*.42-.9)),.6);
    U.uMainG.value=-(Math.sin(t*8)*.6+.3)*salut+Math.sin(t*15)*.3*(1-salut);U.uMainD.value=Math.sin(t*15+1)*.3;
    U.uQueue.value=Math.sin(t*.8)*.28+Math.sin(t*2.1)*.05;U.uBouche.value=o.bouche??parole(t);
    eul.set(Math.sin(t*1.5)*.025,0,Math.sin(t*.8+1)*.02,'YXZ');M.makeRotationFromEuler(eul);R3.setFromMatrix4(M);U.uTete.value.copy(R3);
    const ferme=o.paupiere??paupiere(t),[gx,gy]=o.regard??regard(t);
    yeux3d.forEach(y=>{const c=y.c.clone().sub(pT).applyMatrix3(R3).add(pT);const n=y.n.clone().applyMatrix3(R3).normalize();nageJS(c,t);
      y.base.position.copy(c).addScaledVector(n,.002);const x=new THREE.Vector3().crossVectors(up,n).normalize(),yy=new THREE.Vector3().crossVectors(n,x);
      M.makeBasis(x,yy,n);y.base.quaternion.setFromRotationMatrix(M);
      // le regard : même direction pour les deux yeux (x local est inversé d'un œil à l'autre)
      const sx=Math.sign(y.c.x)||1;y.iris.position.set(gx*y.R*.27*sx*(n.z>=0?1:-1),gy*y.R*.24,0);
      y.pivot.scale.y=.03+ferme*.97});}
  maj(0);ok({groupe:G,maj,mesh})},e=>{if(opt.progres&&e.total)opt.progres(Math.round(e.loaded/e.total*100))})})}

// Déplacement d'un vrai hippocampe : il dérive doucement, monte et descend, se tourne lentement vers où il va,
// se penche un peu en avant quand il avance. Pas de rotation « vitrine ».
export function mouvement(t){
  const x=.32*Math.sin(t*.33)+.06*Math.sin(t*.9),y=.16*Math.sin(t*.47)+.05*Math.sin(t*1.3)+.1,z=.18*Math.sin(t*.25);
  const vx=.32*.33*Math.cos(t*.33)+.06*.9*Math.cos(t*.9);// vitesse horizontale
  const vy=.16*.47*Math.cos(t*.47)+.05*1.3*Math.cos(t*1.3);
  const cap=-.5+Math.tanh(vx*7)*.55;// se tourne vers la direction où il nage (sans tourner le dos)
  return {x,y,z,rotY:cap,rotX:.06+Math.tanh(Math.abs(vx)*6)*.07-vy*.25,rotZ:-vx*.18};
}
// Décor vivant : herbiers qui ondulent et reflets du soleil (caustiques) sur le sable
export function decor(THREE,sc,sable){
  const U={t:{value:0}};
  sable.material.onBeforeCompile=s=>{s.uniforms.uTc=U.t;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform float uTc;varying vec3 vW;float cau(vec2 p){float c=0.;for(int i=0;i<3;i++){float fi=float(i);p+=vec2(sin(uTc*.6+fi*2.1+p.y*1.7),cos(uTc*.5+fi*1.3+p.x*1.5))*.35;c+=pow(abs(sin(p.x*2.3+fi)*sin(p.y*2.1-fi)),6.);}return c;}`)
     .replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb+=vec3(.55,.75,.7)*cau(vW.xz*1.6)*.35*smoothstep(9.,2.,length(vW.xz));')};
  const herbe=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{t:U.t},
    vertexShader:`attribute float aPh;varying float vY;uniform float t;void main(){vec3 p=position;vY=uv.y;float k=uv.y*uv.y;
      p.x+=sin(t*1.2+aPh)*.35*k+sin(t*2.3+aPh*2.)*.06*k;p.z+=cos(t*.9+aPh)*.2*k;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`varying float vY;void main(){gl_FragColor=vec4(mix(vec3(.08,.3,.16),vec3(.36,.7,.32),vY),1.);}`});
  const g=new THREE.PlaneGeometry(.09,1,1,10);g.translate(0,.5,0);const N=140;const ph=new Float32Array(N);
  const herbes=new THREE.InstancedMesh(g,herbe,N);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
  for(let i=0;i<N;i++){const a=(i*137.5)*Math.PI/180,r=2.2+((i*53)%40)/8;p.set(Math.cos(a)*r,-1.9,Math.sin(a)*r-1.5);if(p.z>1.2)p.z-=3;if(Math.abs(p.x)<1.9&&p.z>-2.2)p.z-=2.6;// rien devant Nyorae.set(0,(i*29)%6,((i*7)%10-5)/40);q.setFromEuler(e);
    s.set(1,.7+((i*31)%10)/7,1);m.compose(p,q,s);herbes.setMatrixAt(i,m);ph[i]=(i*1.37)%6.28}
  g.setAttribute('aPh',new THREE.InstancedBufferAttribute(ph,1));sc.add(herbes);
  return t=>{U.t.value=t};
}
