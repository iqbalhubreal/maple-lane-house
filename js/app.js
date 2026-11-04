(function(){
"use strict";
const T=THREE, D=Math.PI/180;
const cv=document.getElementById('c');
const R=new T.WebGLRenderer({canvas:cv,antialias:true});
R.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap;
R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.0;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(48,1,0.15,800);
camera.position.set(4,7.5,37);
const controls=new T.OrbitControls(camera,cv);
controls.target.set(0,2.4,0); controls.enableDamping=true; controls.dampingFactor=.08;
controls.minDistance=0.3; controls.maxDistance=140; controls.maxPolarAngle=Math.PI*.985; controls.screenSpacePanning=true;

/* ---------- helpers ---------- */
const rnd=(a,b)=>a+Math.random()*(b-a);
let seed=7; const sr=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
function C(h){return new T.Color(h).convertSRGBToLinear();}
function M(col,rough=.8,metal=0,extra){return new T.MeshStandardMaterial(Object.assign({color:C(col),roughness:rough,metalness:metal},extra||{}));}
function MX(map,tile,rough=.85,metal=0,extra){const m=new T.MeshStandardMaterial(Object.assign({map,roughness:rough,metalness:metal},extra||{}));m.userData.tile=tile;return m;}
function mk(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');fn(g,w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.encoding=T.sRGBEncoding;return t;}
function speck(g,w,h,n,rgb,amax,sz=2){for(let i=0;i<n;i++){g.fillStyle='rgba('+rgb+','+(Math.random()*amax).toFixed(3)+')';g.fillRect(Math.random()*w,Math.random()*h,rnd(1,sz),rnd(1,sz));}}
function shade(hex,k){const c=new T.Color(hex);c.r=Math.min(1,c.r*k);c.g=Math.min(1,c.g*k);c.b=Math.min(1,c.b*k);return '#'+c.getHexString();}
const envMats=[];
let envTex=null;
function envify(m,k){m.userData.envK=k;envMats.push(m);return m;}

/* ---------- procedural textures ---------- */
const tx={};
tx.plasterExt=mk(256,256,(g,w,h)=>{g.fillStyle='#eee6d6';g.fillRect(0,0,w,h);speck(g,w,h,5000,'90,80,60',.10,3);speck(g,w,h,3000,'255,255,255',.12,3);});
tx.plasterInt=mk(256,256,(g,w,h)=>{g.fillStyle='#f2eee5';g.fillRect(0,0,w,h);speck(g,w,h,2500,'120,110,90',.06,2);speck(g,w,h,2000,'255,255,255',.1,2);});
tx.concrete=mk(256,256,(g,w,h)=>{g.fillStyle='#a8abab';g.fillRect(0,0,w,h);speck(g,w,h,9000,'40,40,40',.12,3);speck(g,w,h,5000,'255,255,255',.12,3);});
tx.concreteDark=mk(256,256,(g,w,h)=>{g.fillStyle='#6d7072';g.fillRect(0,0,w,h);speck(g,w,h,8000,'0,0,0',.16,3);speck(g,w,h,3000,'255,255,255',.07,2);});
function woodTex(base){return mk(512,512,(g,w,h)=>{const rows=16,ph=h/rows;for(let r=0;r<rows;r++){const k=rnd(.86,1.12);g.fillStyle=shade(base,k);g.fillRect(0,r*ph,w,ph);
  const j=Math.random()*w;g.fillStyle='rgba(30,15,5,.45)';g.fillRect(j,r*ph,2,ph);g.fillRect((j+w/2)%w,r*ph,2,ph);
  for(let i=0;i<14;i++){g.strokeStyle='rgba(60,30,10,'+rnd(.04,.14).toFixed(2)+')';g.beginPath();const y=r*ph+rnd(2,ph-2);g.moveTo(0,y);g.bezierCurveTo(w*.3,y+rnd(-2,2),w*.6,y+rnd(-2,2),w,y+rnd(-1,1));g.stroke();}
  g.fillStyle='rgba(20,10,0,.5)';g.fillRect(0,r*ph,w,1.5);}});}
tx.oak=woodTex('#b98a58'); tx.darkOak=woodTex('#6a4630'); tx.deck=woodTex('#9b7a56');
tx.furnWood=mk(256,256,(g,w,h)=>{g.fillStyle='#7a5035';g.fillRect(0,0,w,h);for(let i=0;i<60;i++){g.strokeStyle='rgba(30,12,0,'+rnd(.06,.2).toFixed(2)+')';g.beginPath();const x=rnd(0,w);g.moveTo(x,0);g.bezierCurveTo(x+rnd(-8,8),h*.3,x+rnd(-8,8),h*.6,x+rnd(-4,4),h);g.stroke();}});
tx.cladding=mk(256,256,(g,w,h)=>{const n=8,pw=w/n;for(let i=0;i<n;i++){g.fillStyle=shade('#a9794a',rnd(.88,1.1));g.fillRect(i*pw,0,pw,h);g.fillStyle='rgba(30,12,0,.5)';g.fillRect(i*pw,0,2,h);for(let k=0;k<10;k++){g.strokeStyle='rgba(50,20,0,.12)';g.beginPath();const x=i*pw+rnd(3,pw-3);g.moveTo(x,0);g.lineTo(x+rnd(-2,2),h);g.stroke();}}});
function tileTex(a,b,n){return mk(256,256,(g,w,h)=>{const s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.fillStyle=shade(a,rnd(.96,1.04));g.fillRect(i*s,j*s,s,s);}g.fillStyle=b;for(let i=0;i<=n;i++){g.fillRect(i*s-1,0,2,h);g.fillRect(0,i*s-1,w,2);}speck(g,w,h,800,'0,0,0',.04,2);});}
tx.tileLight=tileTex('#ebe8e2','#b5b2ab',2); tx.tileBath=tileTex('#d8e3e6','#a9b8bd',4); tx.tileKitchen=tileTex('#cfc9bf','#948f86',2);
tx.carpet=mk(128,128,(g,w,h)=>{g.fillStyle='#2e3240';g.fillRect(0,0,w,h);speck(g,w,h,4000,'255,255,255',.12,1.5);speck(g,w,h,4000,'0,0,0',.2,1.5);});
tx.rubber=mk(128,128,(g,w,h)=>{g.fillStyle='#262a2b';g.fillRect(0,0,w,h);speck(g,w,h,3000,'255,255,255',.08,1.5);});
tx.rug=mk(256,256,(g,w,h)=>{g.fillStyle='#c9b79c';g.fillRect(0,0,w,h);g.strokeStyle='#8a5a3c';g.lineWidth=10;g.strokeRect(14,14,w-28,h-28);g.strokeStyle='#4d6670';g.lineWidth=4;g.strokeRect(34,34,w-68,h-68);g.fillStyle='#8aa0a2';for(let i=0;i<9;i++){g.save();g.translate(w/2,h/2);g.rotate(i*Math.PI/9);g.fillRect(-60,-3,120,6);g.restore();}speck(g,w,h,4000,'0,0,0',.15,1.5);});
tx.roof=mk(256,256,(g,w,h)=>{const rows=8,rh=h/rows,cols=6,cw=w/cols;for(let r=0;r<rows;r++)for(let c=-1;c<=cols;c++){const x=c*cw+(r%2?cw/2:0);g.fillStyle=shade('#5c4b48',rnd(.8,1.2));g.fillRect(x,r*rh,cw-1.5,rh+rh*.35);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,r*rh+rh-2,cw-1.5,3);}speck(g,w,h,2500,'255,255,255',.07,2);});
tx.brick=mk(256,256,(g,w,h)=>{g.fillStyle='#8c8379';g.fillRect(0,0,w,h);const rows=12,rh=h/rows,bw=w/4;for(let r=0;r<rows;r++)for(let c=-1;c<4;c++){g.fillStyle=shade('#a2503a',rnd(.8,1.15));g.fillRect(c*bw+(r%2?bw/2:0)+1,r*rh+1,bw-2,rh-2);}});
tx.stone=mk(256,256,(g,w,h)=>{g.fillStyle='#6c6a65';g.fillRect(0,0,w,h);const rows=6,rh=h/rows;for(let r=0;r<rows;r++){let x=-rnd(0,40);while(x<w){const bw=rnd(50,110);g.fillStyle=shade('#a49f95',rnd(.75,1.15));g.fillRect(x+2,r*rh+2,bw-4,rh-4);x+=bw;}}speck(g,w,h,3000,'0,0,0',.15,2);});
tx.paving=mk(256,256,(g,w,h)=>{g.fillStyle='#7d7a75';g.fillRect(0,0,w,h);const n=4,s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.fillStyle=shade('#b9b3a7',rnd(.85,1.1));g.fillRect(i*s+2,j*s+2,s-4,s-4);}speck(g,w,h,3000,'0,0,0',.1,2);});
tx.asphalt=mk(256,256,(g,w,h)=>{g.fillStyle='#38393b';g.fillRect(0,0,w,h);speck(g,w,h,12000,'255,255,255',.13,2);speck(g,w,h,8000,'0,0,0',.25,2);});
tx.grass=mk(512,512,(g,w,h)=>{g.fillStyle='#4f7f3a';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const gr=Math.floor(rnd(80,150));g.strokeStyle='rgba('+Math.floor(gr*.55)+','+gr+','+Math.floor(gr*.3)+','+rnd(.25,.7).toFixed(2)+')';g.lineWidth=1;const x=Math.random()*w,y=Math.random()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd(-2,2),y-rnd(2,6));g.stroke();}
  for(let i=0;i<14;i++){g.fillStyle='rgba(30,60,20,.12)';g.beginPath();g.arc(Math.random()*w,Math.random()*h,rnd(20,60),0,6.3);g.fill();}});
tx.foliage=mk(256,256,(g,w,h)=>{g.fillStyle='#3f6f2c';g.fillRect(0,0,w,h);for(let i=0;i<2500;i++){const gr=Math.floor(rnd(70,150));g.fillStyle='rgba('+Math.floor(gr*.5)+','+gr+','+Math.floor(gr*.3)+','+rnd(.3,.8).toFixed(2)+')';g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,rnd(2,5),rnd(1,3),Math.random()*3,0,6.3);g.fill();}});
tx.bark=mk(128,128,(g,w,h)=>{g.fillStyle='#4e3b2c';g.fillRect(0,0,w,h);for(let i=0;i<40;i++){g.fillStyle='rgba(0,0,0,'+rnd(.1,.3).toFixed(2)+')';g.fillRect(rnd(0,w),0,rnd(1,3),h);}});
tx.water=mk(256,256,(g,w,h)=>{g.fillStyle='#4fb8d4';g.fillRect(0,0,w,h);for(let i=0;i<70;i++){g.strokeStyle='rgba(255,255,255,'+rnd(.08,.3).toFixed(2)+')';g.lineWidth=rnd(1,3);g.beginPath();const x=rnd(0,w),y=rnd(0,h);g.moveTo(x,y);g.bezierCurveTo(x+20,y-8,x+40,y+8,x+60,y);g.stroke();}});
tx.marble=mk(256,256,(g,w,h)=>{g.fillStyle='#ecebe8';g.fillRect(0,0,w,h);for(let i=0;i<12;i++){g.strokeStyle='rgba(110,115,125,'+rnd(.1,.3).toFixed(2)+')';g.lineWidth=rnd(.6,2);g.beginPath();let x=rnd(0,w),y=0;g.moveTo(x,y);for(let k=0;k<6;k++){x+=rnd(-30,30);y+=h/6;g.lineTo(x,y);}g.stroke();}});
function artTex(i){return mk(256,192,(g,w,h)=>{const pal=[['#e9d8b4','#c8553d','#2b4c5e','#f2a541'],['#dfe8e4','#3d7c75','#e0a458','#1f3b4d'],['#f1e3e0','#b2475a','#4a4e8c','#efc27a'],['#1f2f3a','#e8b04b','#d4623f','#8db3a3']][i%4];
  g.fillStyle=pal[0];g.fillRect(0,0,w,h);g.fillStyle=pal[1];g.beginPath();g.arc(w*.3,h*.55,52,0,6.3);g.fill();g.fillStyle=pal[2];g.fillRect(w*.5,h*.15,70,110);g.fillStyle=pal[3];g.beginPath();g.arc(w*.72,h*.7,30,0,6.3);g.fill();g.strokeStyle=pal[2];g.lineWidth=5;g.beginPath();g.moveTo(10,h-30);g.bezierCurveTo(80,h-90,150,h,w-10,h-50);g.stroke();});}
tx.cinema=mk(512,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#1c2b55');gr.addColorStop(.55,'#e7894a');gr.addColorStop(1,'#2a1a22');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='#fbe3a8';g.beginPath();g.arc(w*.68,h*.52,34,0,6.3);g.fill();g.fillStyle='#14161f';g.beginPath();g.moveTo(0,h);g.lineTo(0,h*.72);g.lineTo(w*.2,h*.55);g.lineTo(w*.36,h*.74);g.lineTo(w*.55,h*.5);g.lineTo(w*.8,h*.76);g.lineTo(w,h*.62);g.lineTo(w,h);g.fill();});
tx.tv=mk(256,144,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#134e5e');gr.addColorStop(1,'#71b280');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,255,255,.85)';g.fillRect(14,14,90,10);g.fillStyle='rgba(255,255,255,.45)';g.fillRect(14,30,140,6);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,h-34,w,34);});
tx.monitor=mk(128,80,(g,w,h)=>{g.fillStyle='#0f1b2d';g.fillRect(0,0,w,h);const c=['#7aa2f7','#9ece6a','#e0af68','#bb9af7'];for(let i=0;i<9;i++){g.fillStyle=c[i%4];g.fillRect(8+(i%3)*8,6+i*7,rnd(20,80),3);}});

/* ---------- materials ---------- */
const mat={};
mat.ext=MX(tx.plasterExt,3,.92); mat.int=MX(tx.plasterInt,3,.95); mat.base=MX(tx.plasterInt,3,.95,0,{color:C('#a9b4be')});mat.ceil=MX(tx.plasterInt,1,.95);tx.plasterInt.repeat.set(1,1);
mat.slab=MX(tx.concrete,1,.9); tx.concrete.repeat.set(.4,.4);
mat.trim=M(0xf6f4ef,.5); mat.frame=M(0xf3f3f0,.45); mat.glass=new T.MeshStandardMaterial({color:C('#a9cfe0'),roughness:.04,metalness:.2,transparent:true,opacity:.24,emissive:C('#ffcf8a'),emissiveIntensity:0,depthWrite:false});
envify(mat.glass,1.2);
mat.door=M(0x7a4a2c,.55); mat.doorFront=M(0x1f4f4a,.45); mat.brass=M(0xc9a24a,.3,.8);
mat.oak=MX(tx.oak,2,.55); mat.darkOak=MX(tx.darkOak,2,.5); mat.deck=MX(tx.deck,2,.7);
mat.tileLight=MX(tx.tileLight,1.2,.3); mat.tileBath=MX(tx.tileBath,1.2,.25); mat.tileKit=MX(tx.tileKitchen,1.2,.45);
mat.conc=MX(tx.concrete,2.5,.85); mat.carpet=MX(tx.carpet,1.5,1); mat.rubber=MX(tx.rubber,1.5,.8);
mat.roof=MX(tx.roof,2.4,.75); mat.brick=MX(tx.brick,1.6,.9); mat.stone=MX(tx.stone,1.6,.9); mat.paving=MX(tx.paving,2,.9);
mat.asphalt=MX(tx.asphalt,4,.95); mat.foliage=MX(tx.foliage,1,.95); mat.cladding=MX(tx.cladding,1.4,.7);
mat.wood=MX(tx.furnWood,1.2,.55); mat.marble=MX(tx.marble,1.2,.25); mat.rug=MX(tx.rug,3,1);
mat.white=M(0xf2f2ef,.5); mat.black=M(0x16181a,.4,.3); mat.steel=M(0xc4c9ce,.4,.45); envify(mat.steel,.8);
mat.mirror=M(0xdfeaf0,.04,.5,{emissive:C('#9db8c6'),emissiveIntensity:.2}); envify(mat.mirror,1.2);
mat.lamp=M(0xfff0cc,.5,0,{emissive:C('#ffd9a0'),emissiveIntensity:.6});
mat.light=M(0xffffff,.4,0,{emissive:C('#fff1d0'),emissiveIntensity:.2});
mat.lightB=M(0xffffff,.4,0,{emissive:C('#fff1d0'),emissiveIntensity:1.0});
mat.tv=new T.MeshStandardMaterial({color:C('#111'),map:tx.tv,emissive:C('#ffffff'),emissiveMap:tx.tv,emissiveIntensity:.7,roughness:.3});
mat.screenCin=new T.MeshStandardMaterial({color:C('#111'),map:tx.cinema,emissive:C('#ffffff'),emissiveMap:tx.cinema,emissiveIntensity:.9,roughness:.5});
mat.monitor=new T.MeshStandardMaterial({color:C('#111'),map:tx.monitor,emissive:C('#ffffff'),emissiveMap:tx.monitor,emissiveIntensity:.8,roughness:.3});
mat.soil=M(0x4a3626,1); mat.leaf=M(0x3b7a35,.8); mat.pot=M(0xb6643f,.8);
mat.headlight=M(0xffffff,.3,0,{emissive:C('#fff4d6'),emissiveIntensity:0}); mat.taillight=M(0xaa1111,.4,0,{emissive:C('#ff2020'),emissiveIntensity:.15});
mat.tyre=M(0x151515,.9); mat.rim=M(0xc9ccd0,.25,.9); envify(mat.rim,.8);
mat.carGlass=M(0x0d141b,.05,.6); envify(mat.carGlass,1.2);
mat.bulb=M(0xfff2cc,.4,0,{emissive:C('#ffe3a0'),emissiveIntensity:0});
mat.water=new T.MeshStandardMaterial({map:tx.water,color:C('#9fe0f0'),roughness:.08,metalness:.1,transparent:true,opacity:.78}); tx.water.repeat.set(3,2); envify(mat.water,1.0);
mat.poolTile=M(0x6bc0d8,.4);
mat.mark=M('#f1f1f1',.6,0,{polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
mat.markI=M(0xffffff,.6,0,{polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
[mat.paving,mat.tileLight,mat.tileBath,mat.tileKit,mat.oak,mat.darkOak,mat.carpet,mat.rubber,mat.conc,mat.rug,mat.deck].forEach(m=>{m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2;});

/* ---------- geometry helpers ---------- */
const tileOf=m=>{const a=Array.isArray(m)?m[0]:m;return a&&a.userData&&a.userData.tile||0;};
function bx(g,w,h,d,x,y,z,m){const geo=new T.BoxGeometry(w,h,d);const t=tileOf(m);
  if(t){const uv=geo.attributes.uv,dm=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;uv.setXY(k,uv.getX(k)*dm[f][0]/t,uv.getY(k)*dm[f][1]/t);}}
  const me=new T.Mesh(geo,m);me.position.set(x,y+h/2,z);me.castShadow=true;me.receiveShadow=true;g.add(me);return me;}
function cy(g,rt,rb,h,x,y,z,m,seg=20){const me=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg),m);me.position.set(x,y+h/2,z);me.castShadow=true;me.receiveShadow=true;g.add(me);return me;}
function sp(g,r,x,y,z,m,sx=1,sy=1,sz=1){const me=new T.Mesh(new T.SphereGeometry(r,16,12),m);me.position.set(x,y,z);me.scale.set(sx,sy,sz);me.castShadow=true;me.receiveShadow=true;g.add(me);return me;}
function grp(p,x,y,z,r=0){const f=new T.Group();f.position.set(x,y,z);f.rotation.y=r;p.add(f);return f;}
function rotBox(g,w,h,d,x,y,z,m,rx=0,ry=0,rz=0){const me=bx(g,w,h,d,x,y,z,m);me.rotation.set(rx,ry,rz);return me;}

class Inst{constructor(par,geo,m,max){this.m=new T.InstancedMesh(geo,m,max);this.m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3);this.m.count=0;this.n=0;this.m.frustumCulled=false;this.m.castShadow=true;this.m.receiveShadow=true;par.add(this.m);this.o=new T.Object3D();this.v=new T.Vector3();}
  add(f,lx,ly,lz,sx,sy,sz,col,ry=0){if(this.n>=this.m.instanceMatrix.count)return;if(f){f.updateMatrixWorld(true);this.v.set(lx,ly,lz);f.localToWorld(this.v);this.o.position.copy(this.v);this.o.rotation.set(0,f.rotation.y+ry,0);}else{this.o.position.set(lx,ly,lz);this.o.rotation.set(0,ry,0);}
    this.o.scale.set(sx,sy,sz);this.o.updateMatrix();this.m.setMatrixAt(this.n,this.o.matrix);this.m.setColorAt(this.n,C(col));this.n++;this.m.count=this.n;this.m.instanceMatrix.needsUpdate=true;if(this.m.instanceColor)this.m.instanceColor.needsUpdate=true;}}
const unitBox=new T.BoxGeometry(1,1,1); unitBox.translate(0,.5,0);
const unitCyl=new T.CylinderGeometry(1,1,1,10); unitCyl.translate(0,.5,0);

/* ---------- scene graph ---------- */
const house=new T.Group(); scene.add(house);
const gB=new T.Group(),gG=new T.Group(),gU=new T.Group(),gR=new T.Group(); house.add(gB,gG,gU,gR);
const gOut=new T.Group(); scene.add(gOut);
const books={B:null,G:null,U:null};
books.G=new Inst(gG,unitBox,M(0xffffff,.8),500); books.U=new Inst(gU,unitBox,M(0xffffff,.8),500); books.B=new Inst(gB,unitBox,M(0xffffff,.8),300);
const bottles=new Inst(gB,unitCyl,M(0xffffff,.3,.1),260);
const bookCols=['#8e2f2f','#2f5d8e','#2f7a5a','#c9a23a','#5a3b7a','#d9d4c5','#2b2b2b','#b25a2e','#3d8c8c'];
function shelfBooks(f,I,x0,x1,y,z,maxH=.3){let x=x0;while(x<x1-.05){const w=rnd(.025,.06),h=rnd(.18,maxH);if(x+w>x1)break;I.add(f,x+w/2,y,z,w,h,rnd(.16,.22),bookCols[Math.floor(Math.random()*bookCols.length)]);x+=w+.004;}}

/* ---------- walls, windows, doors ---------- */
function bxa(g,ax,L,hh,Dp,al,pp,yy,m){return ax==='x'?bx(g,L,hh,Dp,al,yy,pp,m):bx(g,Dp,hh,L,pp,yy,al,m);}
function windowObj(g,ax,o,c,y0,t){const w=o.w,h=o.h,al=o.c,yy=y0+(o.sill||0);
  bxa(g,ax,w-.04,h-.04,.03,al,c,yy+.02,mat.glass);
  const f=.06,dp=t+.04;
  bxa(g,ax,w,f,dp,al,c,yy,mat.frame);bxa(g,ax,w,f,dp,al,c,yy+h-f,mat.frame);
  bxa(g,ax,f,h,dp,al-w/2+f/2,c,yy,mat.frame);bxa(g,ax,f,h,dp,al+w/2-f/2,c,yy,mat.frame);
  if(w>1.3)bxa(g,ax,.04,h,.07,al,c,yy,mat.frame);
  if(h>1.1)bxa(g,ax,w,.035,.07,al,c,yy+h*.68,mat.frame);
  bxa(g,ax,w+.2,.05,t+.14,al,c,yy-.05,mat.trim);}
function doorObj(g,ax,o,c,y0,t){const dm=o.m||mat.door,w=o.w-.07,hh=o.h-.04,al=o.c;
  bxa(g,ax,o.w,.06,t+.04,al,c,y0+o.h-.06,mat.frame);bxa(g,ax,.05,o.h,t+.04,al-o.w/2+.025,c,y0,mat.frame);bxa(g,ax,.05,o.h,t+.04,al+o.w/2-.025,c,y0,mat.frame);
  if(o.glass){bxa(g,ax,o.w-.1,o.h-.1,.03,al,c,y0+.02,mat.glass);bxa(g,ax,o.w-.1,.05,.06,al,c,y0+o.h*.5,mat.frame);bxa(g,ax,.05,o.h-.1,.06,al,c,y0+.02,mat.frame);return;}
  const open=o.open===undefined?1.15:o.open,hs=o.hinge===-1?-1:1;
  const hp=hs===1?al-o.w/2+.035:al+o.w/2-.035;
  const L=new T.Group();if(ax==='x')L.position.set(hp,y0+.01,c);else L.position.set(c,y0+.01,hp);
  L.rotation.y=(ax==='x'?0:-Math.PI/2)+open*(o.dir||1)*(hs===1?1:-1);
  bx(L,w,hh,.045,hs*w/2,0,0,dm);
  sp(L,.028,hs*(w-.1),hh*.5,.04,mat.brass);sp(L,.028,hs*(w-.1),hh*.5,-.04,mat.brass);
  if(o.panel){bx(L,w*.7,hh*.35,.06,hs*w/2,hh*.55,0,mat.glass);}
  g.add(L);}
function wall(g,ax,a,b,c,y0,h,t,ops,mm){ops=(ops||[]).slice().sort((p,q)=>p.c-q.c);
  const seg=(s,e,yy,hh)=>{if(e-s<1e-3||hh<1e-3)return;bxa(g,ax,e-s,hh,t,(s+e)/2,c,yy,mm);};
  let cur=a;
  for(const o of ops){const s=o.c-o.w/2,e=o.c+o.w/2;seg(cur,s,y0,h);const sill=o.sill||0;if(sill>0)seg(s,e,y0,sill);const top=sill+o.h;if(top<h)seg(s,e,y0+top,h-top);cur=e;
    if(o.t==='win')windowObj(g,ax,o,c,y0,t);else if(o.t==='door')doorObj(g,ax,o,c,y0,t);}
  seg(cur,b,y0,h);}
function extMat(inward,m){const a=[m,m,m,m,m,m];a[inward]=mat.int;return a;}
function slab(g,x1,z1,x2,z2,y,th,holes,m){const sh=new T.Shape();sh.moveTo(x1,-z1);sh.lineTo(x2,-z1);sh.lineTo(x2,-z2);sh.lineTo(x1,-z2);sh.closePath();
  for(const h of holes||[]){const p=new T.Path();p.moveTo(h[0],-h[1]);p.lineTo(h[0],-h[3]);p.lineTo(h[2],-h[3]);p.lineTo(h[2],-h[1]);p.closePath();sh.holes.push(p);}
  const geo=new T.ExtrudeGeometry(sh,{depth:th,bevelEnabled:false});geo.rotateX(-Math.PI/2);const me=new T.Mesh(geo,m);me.position.y=y;me.castShadow=true;me.receiveShadow=true;g.add(me);return me;}
function floorOv(g,x1,z1,x2,z2,y,m){return bx(g,x2-x1,.02,z2-z1,(x1+x2)/2,y,(z1+z2)/2,m);}

/* ---------- constants ---------- */
const WT=.3,IT=.15,GH=2.8;
const yB=-3.0,yG=0,yU=3.1,yC=5.9;

/* ================= SLABS ================= */
slab(gB,-6.15,-4.65,6.15,4.65,-3.3,.3,[],mat.slab);
slab(gG,-6.15,-4.65,6.15,4.65,-.3,.3,[[4.575,-4.3,5.85,0]],mat.slab);
slab(gU,-6.15,-4.65,6.15,4.65,2.8,.3,[[1.6,-4.4,4.4,.2]],mat.slab);
slab(gR,-6.15,-4.65,6.15,4.65,5.9,.3,[],mat.slab);
// white ceilings under each slab
slab(gG,-6.0,-4.5,6.0,4.5,-.32,.02,[[4.575,-4.3,5.85,0]],mat.ceil);slab(gU,-6.0,-4.5,6.0,4.5,2.78,.02,[[1.6,-4.4,4.4,.2]],mat.ceil);slab(gR,-6.0,-4.5,6.0,4.5,5.88,.02,[],mat.ceil);
// exterior trim bands
[[gG,2.82],[gU,5.92]].forEach(([g,y])=>{bx(g,12.5,.26,.12,0,y,4.7,mat.trim);bx(g,12.5,.26,.12,0,y,-4.7,mat.trim);bx(g,.12,.26,9.5,6.2,y,0,mat.trim);bx(g,.12,.26,9.5,-6.2,y,0,mat.trim);});

/* ================= GROUND FLOOR ================= */
const exG=mat.ext;
wall(gG,'x',-6.15,6.15,4.5,yG,GH,WT,[
  {t:'win',c:-4.2,w:2.4,h:1.5,sill:.9},{t:'win',c:-.9,w:1.6,h:1.5,sill:.9},
  {t:'door',c:3.0,w:1.1,h:2.2,m:mat.doorFront,open:.35,panel:true},{t:'win',c:5.3,w:.6,h:.8,sill:1.4}],extMat(5,exG));
wall(gG,'x',-6.15,6.15,-4.5,yG,GH,WT,[
  {t:'win',c:-4,w:1.8,h:1.2,sill:1.0},{t:'door',c:0,w:2.0,h:2.2,glass:true},{t:'win',c:3,w:.8,h:1.4,sill:.9}],extMat(4,exG));
wall(gG,'z',-4.35,4.35,6,yG,GH,WT,[{t:'win',c:3.2,w:.6,h:.8,sill:1.4}],extMat(1,exG));
wall(gG,'z',-4.35,4.35,-6,yG,GH,WT,[{t:'win',c:-2.5,w:1.2,h:1.2,sill:1.0}],extMat(0,exG));
wall(gG,'x',-6,1.5,-.5,yG,GH,IT,[{t:'arch',c:-2.5,w:3,h:2.3}],mat.int);
wall(gG,'z',-4.5,4.5,1.5,yG,GH,IT,[{t:'arch',c:2.5,w:2,h:2.3},{t:'door',c:-2.2,w:1,h:2.1,open:1.3}],mat.int);
wall(gG,'z',-4.5,4.5,4.5,yG,GH,IT,[{t:'door',c:.5,w:1,h:2.1,open:1.4,dir:-1},{t:'door',c:3.0,w:.9,h:2.1,open:1.0}],mat.int);
wall(gG,'x',4.5,6,1.5,yG,GH,IT,[],mat.int);
// floors
floorOv(gG,-5.85,-.43,1.43,4.43,0,mat.oak);
floorOv(gG,-5.85,-4.43,1.43,-.57,0,mat.tileKit);
floorOv(gG,1.58,.2,4.43,4.43,0,mat.tileLight);
floorOv(gG,1.58,-4.43,4.43,.2,0,mat.tileLight);
floorOv(gG,4.58,1.58,5.85,4.43,0,mat.tileBath);
floorOv(gG,4.58,0,5.85,1.42,0,mat.tileLight);
// porch
bx(gG,3,.06,1.8,3,0,5.55,mat.paving);bx(gG,1.6,.14,.4,3,0,6.6,mat.paving);bx(gG,1.9,.07,.4,3,0,6.3,mat.paving);
bx(gG,3.2,.14,1.9,3,2.74,5.55,mat.trim);cy(gG,.07,.07,2.75,1.7,0,6.35,mat.white);cy(gG,.07,.07,2.75,4.3,0,6.35,mat.white);
bx(gG,.75,2.8,.06,2.0,0,4.68,mat.stone);bx(gG,.75,2.8,.06,4.0,0,4.68,mat.stone);
bx(gG,.12,.3,.12,0,0,0,mat.trim).visible=false;
// plinth
bx(gG,3.6,.25,.08,-4.3,0,4.68,mat.stone);bx(gG,5.2,.25,.08,-1.1,0,4.68,mat.stone);

/* --- ground floor stairs --- */
const RS=.18235;
for(let i=0;i<8;i++){const top=(i+1)*RS;bx(gG,1.0,top,.28,2.2,0,.2-(i+.5)*.28,mat.darkOak);}
bx(gG,2.8,1.459,2.36,3.0,0,-3.22,mat.darkOak);
for(let j=0;j<8;j++){const top=1.459+(j+1)*RS;bx(gG,1.0,top,.28,3.9,0,-2.04+(j+.5)*.28,mat.darkOak);}
function rail(g,x,y,z,len,ang,m){const r=bx(g,.05,.05,len,x,y,z,m);r.rotation.x=ang;return r;}
rail(gG,2.7,1.65,-.92,2.7,33.1*D,mat.black);for(let i=0;i<8;i++)cy(gG,.012,.012,.85,2.7,(i+1)*RS,.2-(i+.5)*.28,mat.black,6);
rail(gG,3.4,3.1,-.92,2.7,-33.1*D,mat.black);for(let j=0;j<8;j++)cy(gG,.012,.012,.85,3.4,1.459+(j+1)*RS,-2.04+(j+.5)*.28,mat.black,6);
// basement stairs (descending toward -z)
for(let i=0;i<15;i++){const top=-(i+1)*.1875;bx(gG,1.2,top-yB,.27,5.22,yB,-(i+.5)*.27,mat.darkOak);}
rail(gG,4.68,-.15,-2.05,4.8,-34.8*D,mat.black);

/* --- ground floor ceiling lights --- */
function downlight(g,x,y,z){cy(g,.13,.13,.03,x,y-.03,z,mat.light,16);}
[[-3,2.8,2],[-2,2.8,3.6],[-4.3,2.8,3.6],[-3.2,2.8,-2.6],[-1,2.8,-2.6],[3,2.8,2.4],[3,2.8,-1],[5.2,2.8,3]].forEach(p=>downlight(gG,...p));

/* ================= FURNITURE HELPERS ================= */
function sofa(g,x,z,r,len,col,y=0,depth=.95){const f=grp(g,x,y,z,r);const m=M(col,.95),dk=M(shade(col,.9),.95);
  bx(f,len,.3,depth,0,.12,0,m);bx(f,len,.5,.22,0,.3,-depth/2+.11,m);
  const n=Math.max(1,Math.round((len-.45)/.8)),cw=(len-.44)/n;
  for(let i=0;i<n;i++){const cx=-len/2+.22+cw*(i+.5);bx(f,cw-.03,.16,depth-.32,cx,.42,.1,dk);bx(f,cw-.03,.38,.2,cx,.52,-depth/2+.3,dk);}
  bx(f,.22,.34,depth,-len/2+.11,.42,0,m);bx(f,.22,.34,depth,len/2-.11,.42,0,m);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>cy(f,.03,.025,.12,a*(len/2-.1),0,b*(depth/2-.1),mat.black,8));
  if(len>1.4){bx(f,.4,.4,.12,-len/2+.5,.5,.12,M('#d09a4a',.95)).rotation.y=.3;bx(f,.4,.4,.12,len/2-.5,.5,.12,M('#4f7d86',.95)).rotation.y=-.3;}
  return f;}
function chair(g,x,z,r,col='#7a5035',y=0){const f=grp(g,x,y,z,r);const m=M(col,.6);bx(f,.44,.05,.44,0,.44,0,m);bx(f,.44,.46,.04,0,.5,-.2,m);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>bx(f,.04,.44,.04,a*.19,0,b*.19,m));return f;}
function table(g,x,z,w,d,h,m,r=0,y=0){const f=grp(g,x,y,z,r);bx(f,w,.05,d,0,h-.05,0,m);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>bx(f,.06,h-.05,.06,a*(w/2-.06),0,b*(d/2-.06),m));return f;}
function plant(g,x,z,s=1,y=0){const f=grp(g,x,y,z);cy(f,.2*s,.15*s,.32*s,0,0,0,mat.pot);cy(f,.18*s,.18*s,.03,0,.31*s,0,mat.soil,12);
  for(let i=0;i<9;i++){const a=i*2.4,rr=.13*s;const l=sp(f,.17*s,Math.cos(a)*rr,(.55+i*.07)*s,Math.sin(a)*rr,mat.leaf,.55,1.3,.3);l.rotation.y=a;l.rotation.z=.4;}return f;}
function floorLamp(g,x,z,y=0){const f=grp(g,x,y,z);cy(f,.12,.14,.03,0,0,0,mat.black,12);cy(f,.012,.012,1.5,0,0,0,mat.black,6);cy(f,.17,.22,.28,0,1.45,0,mat.lamp,16);return f;}
function tableLamp(g,x,y,z){cy(g,.05,.06,.12,x,y,z,mat.black,10);cy(g,.09,.13,.17,x,y+.12,z,mat.lamp,12);}
function picture(g,x,y,z,r,w,h,i){const f=grp(g,x,y,z,r);bx(f,w+.08,h+.08,.03,0,0,0,mat.black);const m=new T.MeshStandardMaterial({map:artTex(i),roughness:.6});const p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(0,h/2,.02);f.add(p);}
function bookshelf(g,I,x,z,r,w,h,d,y=0){const f=grp(g,x,y,z,r);const m=mat.wood;bx(f,.03,h,d,-w/2+.015,0,0,m);bx(f,.03,h,d,w/2-.015,0,0,m);bx(f,w,.03,d,0,0,0,m);bx(f,w,.03,d,0,h-.03,0,m);bx(f,w,h,.02,0,0,-d/2+.01,m);
  const n=Math.floor(h/.36);for(let i=1;i<=n;i++){const yy=i*(h/(n+1));bx(f,w-.04,.025,d-.03,0,yy,0,m);if(I)shelfBooks(f,I,-w/2+.04,w/2-.04,yy+.025,0,Math.min(.32,h/(n+1)-.06));}
  if(I)shelfBooks(f,I,-w/2+.04,w/2-.04,.03,0,.3);return f;}
function tvSet(g,x,y,z,r,w=1.3){const f=grp(g,x,y,z,r);bx(f,w+.04,w*.58+.04,.04,0,0,0,mat.black);const p=new T.Mesh(new T.PlaneGeometry(w,w*.5625),mat.tv);p.position.set(0,w*.28+.02,.025);f.add(p);return f;}
function bed(g,x,z,r,w,len,col,y=0,pill=2){const f=grp(g,x,y,z,r);const wood=M('#6a4630',.6);
  bx(f,w+.1,.28,len,0,.1,0,wood);bx(f,w+.1,.95,.08,0,.1,-len/2+.04,wood);
  bx(f,w,.22,len-.12,0,.38,.03,M('#f3f1ec',.9));bx(f,w+.02,.12,len*.62,0,.5,len*.17,M(col,.95));
  for(let i=0;i<pill;i++){const px=pill===1?0:-w/4+i*(w/2);bx(f,w/pill-.14,.12,.4,px,.5,-len/2+.35,M('#fbfaf7',.9));}
  bx(f,w-.1,.03,.3,0,.61,len*.1,M(shade(col,.7),.95));
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>bx(f,.07,.1,.07,a*(w/2),0,b*(len/2-.05),wood));return f;}
function wardrobe(g,x,z,r,w,h,d,y=0){const f=grp(g,x,y,z,r);bx(f,w,h,d,0,0,0,M('#e4ddd0',.6));const n=Math.round(w/.55);for(let i=0;i<n;i++){bx(f,.01,h-.1,.01,-w/2+(i+1)*(w/n),.05,d/2+.005,M('#9d9588',.6));bx(f,.02,.2,.02,-w/2+(i+1)*(w/n)-.05,h*.5,d/2+.02,mat.brass);}return f;}
function desk(g,x,z,r,w,d,y=0,screen=true){const f=grp(g,x,y,z,r);bx(f,w,.04,d,0,.72,0,mat.wood);bx(f,.04,.72,d,-w/2+.02,0,0,mat.wood);bx(f,.04,.72,d,w/2-.02,0,0,mat.wood);bx(f,w,.4,.02,0,.32,-d/2+.02,mat.wood);
  if(screen){bx(f,.5,.3,.02,0,.97,-d/2+.2,mat.black);const p=new T.Mesh(new T.PlaneGeometry(.47,.27),mat.monitor);p.position.set(0,1.12,-d/2+.215);f.add(p);cy(f,.02,.03,.18,0,.76,-d/2+.2,mat.black,8);bx(f,.4,.015,.14,0,.76,.1,mat.black);}
  return f;}
function officeChair(g,x,z,r,y=0){const f=grp(g,x,y,z,r);cy(f,.04,.04,.4,0,.05,0,mat.black,8);bx(f,.5,.07,.5,0,.46,0,mat.black);bx(f,.46,.5,.06,0,.52,-.23,mat.black);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;bx(f,.04,.03,.28,Math.sin(a)*.14,.04,Math.cos(a)*.14,mat.black).rotation.y=a;}return f;}
function recliner(g,x,z,r,y=0,col='#5d2333'){const f=grp(g,x,y,z,r);const m=M(col,.7);bx(f,.8,.3,.8,0,.2,0,m);bx(f,.8,.75,.2,0,.3,-.33,m);bx(f,.16,.5,.8,-.4,.2,0,m);bx(f,.16,.5,.8,.4,.2,0,m);bx(f,.68,.1,.35,0,.2,.52,m).rotation.x=.1;cy(f,.03,.03,.04,.4,.68,.1,mat.steel,8);return f;}
function cabinet(g,x,z,r,w,d,top,y=0,col='#d9d6cf'){const f=grp(g,x,y,z,r);bx(f,w,.86,d-.02,0,.04,-.01,M(col,.55));bx(f,w+.02,.04,d+.03,0,.9,.005,top);bx(f,w,.08,d-.02,0,0,-.01,mat.black);
  const n=Math.max(1,Math.round(w/.5));for(let i=0;i<n;i++){bx(f,.008,.74,.012,-w/2+(i+1)*(w/n),.1,d/2-.005,M('#9b978f',.6));bx(f,.18,.02,.02,-w/2+(i+.5)*(w/n),.78,d/2+.01,mat.steel);}return f;}
function upperCab(g,x,z,r,w,y=1.45,col='#d9d6cf'){const f=grp(g,x,0,z,r);bx(f,w,.7,.34,0,y,0,M(col,.55));const n=Math.max(1,Math.round(w/.5));for(let i=1;i<n;i++)bx(f,.008,.64,.012,-w/2+i*(w/n),y+.03,.17,M('#9b978f',.6));return f;}
function toilet(g,x,y,z,r){const f=grp(g,x,y,z,r);bx(f,.38,.14,.4,0,.08,.1,mat.white);cy(f,.19,.15,.3,0,.0,.1,mat.white,16);bx(f,.38,.34,.14,0,.38,-.18,mat.white);bx(f,.36,.04,.4,0,.44,.12,mat.white);cy(f,.025,.025,.03,0,.72,-.18,mat.steel,8);return f;}
function basin(g,x,y,z,r){const f=grp(g,x,y,z,r);cy(f,.06,.1,.7,0,0,0,mat.white,12);const b=cy(f,.27,.18,.14,0,.7,0,mat.white,20);cy(f,.014,.014,.14,0,.84,-.2,mat.steel,8);bx(f,.04,.015,.12,0,.97,-.18,mat.steel);return f;}
function appliance(g,x,z,r,w,h,d,col,y=0,door=true){const f=grp(g,x,y,z,r);bx(f,w,h,d,0,0,0,M(col,.35,.4));if(door){const c=cy(f,w*.33,w*.33,.04,0,h*.5,d/2+.01,mat.black,20);c.rotation.x=Math.PI/2;sp(f,.02,0,h-.1,d/2+.02,mat.steel);}return f;}
function pendant(g,x,y,z){cy(g,.006,.006,.7,x,y,z,mat.black,4);cy(g,.1,.22,.2,x,y-.2,z,mat.lamp,16);}

/* ================= GROUND FLOOR FURNISHING ================= */
// Living room (x -6..1.5, z -0.5..4.5)
{const rug=bx(gG,3.3,.015,2.6,-3.6,.02,1.95,mat.rug);
 sofa(gG,-2.0,1.95,-Math.PI/2,2.5,'#6d7f86');
 sofa(gG,-3.9,4.0,Math.PI,1.9,'#a65f43');sofa(gG,-4.2,-0.1,0,1.0,'#6d7f86');
 const ct=table(gG,-3.9,1.95,1.1,.65,.38,mat.wood,Math.PI/2);bx(gG,.6,.02,.3,-3.9,.38,1.95,mat.marble);cy(gG,.08,.06,.14,-3.95,.4,2.1,M('#2c6e6a',.3),12);
 table(gG,-1.0,3.9,.5,.5,.5,mat.wood);tableLamp(gG,-1.0,.5,3.9);
 floorLamp(gG,-1.0,0.2);plant(gG,0.9,4.1,1.4);plant(gG,-5.6,4.1,1.2);
 // TV wall (west)
 bx(gG,.5,.5,2.4,-5.65,0,1.95,M('#2c2a28',.5));tvSet(gG,-5.8,1.1,1.95,Math.PI/2,1.5);
 bookshelf(gG,books.G,1.2,.6,-Math.PI/2,1.6,2.1,.34);
 picture(gG,-3.0,1.4,4.38,Math.PI,1.1,.8,0);picture(gG,-1.8,1.5,-.42,0,.8,.6,2);
 // fireplace-style console under picture on V1 wall
 table(gG,1.15,3.9,.35,.9,.8,mat.wood,0);}
// Kitchen (x -6..1.5, z -4.5..-0.5)
{const mar=mat.marble;
 appliance(gG,-5.5,-4.0,0,.75,1.85,.7,'#b9bec2',0,false);bx(gG,.02,1.0,.02,-5.2,.6,-3.64,mat.steel);bx(gG,.02,.6,.02,-5.2,1.2,-3.64,mat.steel);
 cabinet(gG,-4.0,-4.12,0,2.0,.7,mar,0,'#c9d3cf');
 {const f=grp(gG,-4.0,.93,-4.12);bx(f,.55,.015,.38,0,0,0,M('#7d848a',.3,.8));cy(f,.012,.012,.28,0,0,-.2,mat.steel,8);bx(f,.015,.015,.15,0,.26,-.14,mat.steel);}
 const st=grp(gG,-2.7,0,-4.12);bx(st,.7,.9,.68,0,0,0,M('#2b2e30',.4,.5));bx(st,.6,.02,.55,0,.9,0,mat.black);[[-.15,-.12],[.15,-.12],[-.15,.12],[.15,.12]].forEach(([a,b])=>cy(st,.07,.07,.015,a,.91,b,M('#555',.3,.8),14));
 cy(st,.0,.0,.0,0,0,0,mat.black).visible=false;
 bx(gG,.9,.3,.5,-2.7,1.65,-4.22,mat.steel);bx(gG,.3,.65,.28,-2.7,1.95,-4.28,mat.steel);
 cabinet(gG,-1.9,-4.12,0,1.0,.7,mar,0,'#c9d3cf');cabinet(gG,-1.15,-4.12,0,.5,.7,mar,0,'#c9d3cf');
 upperCab(gG,-5.58,-4.3,0,.7,1.7);upperCab(gG,-1.5,-4.3,0,1.4,1.5);
 // island
 cabinet(gG,-3.4,-2.4,Math.PI,2.4,.9,mar,0,'#2f4f57');
 for(let i=0;i<3;i++){const s=grp(gG,-4.0+i*.6,0,-1.55);cy(s,.17,.17,.05,0,.62,0,M('#2c2c2c',.5),14);cy(s,.025,.025,.6,0,0,0,mat.steel,6);cy(s,.17,.17,.02,0,0,0,mat.steel,12);}
 pendant(gG,-4.0,2.1,-2.4);pendant(gG,-3.4,2.1,-2.4);pendant(gG,-2.8,2.1,-2.4);
 // dining
 const dt=grp(gG,-.3,0,-2.35);cy(dt,.8,.8,.05,0,.72,0,mat.wood,28);cy(dt,.08,.12,.72,0,0,0,mat.wood,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;chair(gG,-.3+Math.sin(a)*1.0,-2.35+Math.cos(a)*1.0,a+Math.PI);}
 cy(gG,.08,.06,.2,-.3,.77,-2.35,M('#dbe6e2',.2),12);pendant(gG,-.3,2.0,-2.35);
 plant(gG,-5.6,-.9,1.1);picture(gG,-3.0,1.5,-.58,Math.PI,1.0,.7,1);}
// WC
toilet(gG,5.25,0,1.62,Math.PI);basin(gG,5.7,0,3.4,-Math.PI/2);{const m=new T.Mesh(new T.PlaneGeometry(.5,.7),mat.mirror);m.position.set(5.9,1.5,3.4);m.rotation.y=-Math.PI/2;gG.add(m);}
// Hall
bx(gG,1.6,.05,.45,3.0,.55,4.0,mat.wood).visible=false;
table(gG,2.0,4.25,1.1,.32,.8,mat.wood,0);plant(gG,4.1,4.15,1.3);picture(gG,2.0,1.5,4.38,Math.PI,.7,.9,3);
{const rg=bx(gG,1.6,.012,2.4,3.0,.02,2.4,M('#8a4d3b',.95));
 const sh=grp(gG,4.35,0,1.3);bx(sh,.3,.5,.9,0,0,0,mat.wood);for(let i=0;i<3;i++)bx(sh,.28,.02,.86,0,.12+i*.15,0,M('#c9c4b8',.6));
 bx(gG,.06,.2,.6,1.58,1.7,0.8,mat.wood);}

/* ================= UPPER FLOOR ================= */
const exU=mat.ext, UH=GH;
wall(gU,'x',-6.15,6.15,4.5,yU,UH,WT,[
  {t:'win',c:-4.0,w:1.8,h:1.5,sill:.9},{t:'door',c:-1.8,w:1.1,h:2.2,glass:true},{t:'win',c:1.2,w:1.6,h:1.5,sill:.9},{t:'win',c:4.5,w:1.6,h:1.5,sill:.9}],extMat(5,exU));
wall(gU,'x',-6.15,6.15,-4.5,yU,UH,WT,[
  {t:'win',c:-4,w:.9,h:.8,sill:1.4},{t:'win',c:-.3,w:1.4,h:1.3,sill:.9},{t:'win',c:3,w:.9,h:1.2,sill:.9},{t:'win',c:5.25,w:.8,h:.8,sill:1.4}],extMat(4,exU));
wall(gU,'z',-4.35,4.35,6,yU,UH,WT,[{t:'win',c:3.0,w:1.6,h:1.5,sill:.9},{t:'win',c:-2,w:.8,h:.8,sill:1.4}],extMat(1,exU));
wall(gU,'z',-4.35,4.35,-6,yU,UH,WT,[{t:'win',c:2.9,w:1.6,h:1.5,sill:.9},{t:'win',c:-2,w:.8,h:.8,sill:1.4}],extMat(0,exU));
wall(gU,'x',-6,6,1.6,yU,UH,IT,[{t:'door',c:-3,w:.95,h:2.1,open:1.2},{t:'door',c:1.2,w:.9,h:2.1,open:.9},{t:'door',c:4.5,w:.9,h:2.1,open:1.3,dir:-1}],mat.int);
wall(gU,'x',-6,1.5,.2,yU,UH,IT,[{t:'door',c:-4,w:.9,h:2.1,open:1.1},{t:'door',c:-.3,w:.9,h:2.1,open:.8}],mat.int);
wall(gU,'x',4.5,6,.2,yU,UH,IT,[{t:'door',c:5.25,w:.8,h:2.1,open:1.0}],mat.int);
wall(gU,'z',-4.5,.2,-2,yU,UH,IT,[],mat.int);wall(gU,'z',-4.5,.2,1.5,yU,UH,IT,[],mat.int);wall(gU,'z',-4.5,.2,4.5,yU,UH,IT,[],mat.int);
wall(gU,'z',1.6,4.5,-.5,yU,UH,IT,[],mat.int);wall(gU,'z',1.6,4.5,3.0,yU,UH,IT,[],mat.int);
floorOv(gU,-5.85,1.68,-.57,4.43,yU,mat.oak);floorOv(gU,-.43,1.68,2.93,4.43,yU,mat.oak);floorOv(gU,3.08,1.68,5.85,4.43,yU,mat.oak);
floorOv(gU,-5.85,.28,5.85,1.52,yU,mat.oak);
floorOv(gU,-5.85,-4.43,-2.08,.12,yU,mat.tileBath);floorOv(gU,-1.92,-4.43,1.43,.12,yU,mat.darkOak);floorOv(gU,4.58,-4.43,5.85,.12,yU,mat.tileKit);
// balcony
slab(gU,-5.5,4.65,-.8,6.3,2.9,.2,[],mat.slab);bx(gU,4.7,.02,1.65,-3.15,3.1,5.475,mat.deck);
[[-5.45,6.2],[-.85,6.2]].forEach(([x,z])=>cy(gU,.05,.05,1.0,x,3.1,z,mat.black,8));
bx(gU,4.7,.9,.03,-3.15,3.1,6.28,mat.glass);bx(gU,4.7,.04,.06,-3.15,4.0,6.28,mat.black);bx(gU,.03,.9,1.55,-5.48,3.1,5.5,mat.glass);bx(gU,.03,.9,1.55,-.82,3.1,5.5,mat.glass);bx(gU,.06,.04,1.6,-5.48,4.0,5.5,mat.black);bx(gU,.06,.04,1.6,-.82,4.0,5.5,mat.black);
cy(gU,.4,.3,.04,-4.2,3.1,5.4,mat.white,16).visible=false;
table(gU,-4.4,5.4,.7,.7,.7,M('#3a3a3a',.5,.5));chair(gU,-4.9,5.4,Math.PI/2,'#3a3a3a',3.1);chair(gU,-3.9,5.4,-Math.PI/2,'#3a3a3a',3.1);plant(gU,-1.3,5.9,1.2,3.1);
// upper stair rail
bx(gU,1.8,.05,.05,2.5,4.03,.2,mat.black);for(let i=0;i<=14;i++)cy(gU,.012,.012,.92,1.62+i*.12,3.1,.2,mat.black,6);
// ceiling lights
[[-3.2,5.9,3.0],[1.2,5.9,3.0],[4.5,5.9,3.0],[-4,5.9,-2],[-.3,5.9,-2],[0,5.9,.9],[-4,5.9,.9],[5.2,5.9,-2],[3,5.9,-2]].forEach(p=>downlight(gU,...p));
// master bedroom
bed(gU,-4.0,2.2,0,1.8,2.1,'#5f7d84',yU,2);
bx(gU,.45,.45,.4,-5.25,yU,1.85,M('#6a4630',.6));bx(gU,.45,.45,.4,-2.8,yU,1.85,M('#6a4630',.6));tableLamp(gU,-5.25,yU+.45,1.85);tableLamp(gU,-2.8,yU+.45,1.85);
wardrobe(gU,-5.6,3.2,Math.PI/2,1.9,2.2,.6,yU);bx(gU,1.2,.8,.5,-1.0,yU,2.9,M('#6a4630',.6));tvSet(gU,-.8,yU+.95,2.9,Math.PI/2,.7);
bx(gU,1.8,.012,1.4,-3.9,yU+.02,3.2,M('#b8b0a3',.95)).visible=false;
picture(gU,-4.0,yU+1.4,1.7,0,1.3,.8,3);plant(gU,-2.0,4.1,1.1,yU);
// bedroom 2
bed(gU,.1,2.7,0,1.0,2.0,'#c0734f',yU,1);bx(gU,.9,.03,.9,.1,yU+.02,3.3,M('#c8d6c9',.95)).visible=false;
desk(gU,1.6,4.2,Math.PI,1.4,.6,yU);officeChair(gU,1.6,3.6,Math.PI,yU);bookshelf(gU,books.U,2.75,3.0,-Math.PI/2,1.4,1.5,.3,yU);
{const toy=grp(gU,1.5,yU,2.6);bx(toy,.4,.4,.4,0,0,0,M('#d94f4f',.6));bx(toy,.3,.3,.3,.1,.4,0,M('#4f8bd9',.6));sp(toy,.12,-.1,.12,.4,M('#e8c13d',.5));}
bx(gU,1.6,.012,1.8,1.5,yU+.02,3.0,M('#7aa6a0',.95));
// study
desk(gU,4.6,4.2,Math.PI,1.8,.7,yU);officeChair(gU,4.6,3.55,Math.PI,yU);bookshelf(gU,books.U,5.65,2.9,-Math.PI/2,2.0,2.0,.32,yU);sofa(gU,3.9,2.2,Math.PI/2*0+0,1.2,'#6a7f56',yU,.85).visible=true;plant(gU,5.5,1.9,1.1,yU);picture(gU,4.5,yU+1.5,4.38,Math.PI,.9,.7,1);
// bathroom (x -6..-2, z -4.5..0.2)
{const t=grp(gU,-5.0,yU,-4.05);const tm=mat.white;bx(t,1.7,.1,.7,0,0,0,tm);bx(t,1.7,.55,.07,0,0,-.315,tm);bx(t,1.7,.55,.07,0,0,.315,tm);bx(t,.07,.55,.7,-.815,0,0,tm);bx(t,.07,.55,.7,.815,0,0,tm);bx(t,1.55,.012,.55,0,.1,0,M('#c9dfe6',.2));cy(t,.02,.02,.2,.6,.5,-.3,mat.steel,8);
 const sh=grp(gU,-5.35,yU,-2.9);bx(sh,1.0,.06,1.0,0,0,0,mat.white);bx(sh,.02,2.0,1.0,.5,0,0,mat.glass);bx(sh,1.0,2.0,.02,0,0,.5,mat.glass);bx(sh,.04,2.0,.04,.5,0,.5,mat.steel);cy(sh,.015,.015,1.2,-.45,1.1,-.45,mat.steel,6);cy(sh,.12,.12,.02,-.45,2.1,-.35,mat.steel,14);}
toilet(gU,-2.35,yU,-1.9,-Math.PI/2);cabinet(gU,-2.4,-3.1,-Math.PI/2,1.0,.5,mat.marble,yU,'#c9d3cf');basin(gU,-2.4,yU+.9,-3.1,-Math.PI/2).children.forEach(c=>{});
{const m=new T.Mesh(new T.PlaneGeometry(.8,1.0),mat.mirror);m.position.set(-2.09,yU+1.7,-3.1);m.rotation.y=Math.PI/2;gU.add(m);}
bx(gU,.02,.7,.5,-5.9,yU+1.3,-1.0,M('#d8d8d8',.3,.8));bx(gU,.9,.012,.6,-3.6,yU+.02,-1.0,M('#e7b9a6',.95));
// office
desk(gU,-.3,-3.95,0,1.6,.7,yU);officeChair(gU,-.3,-3.2,0,yU);bookshelf(gU,books.U,-1.7,-2.0,Math.PI/2,1.6,2.0,.32,yU);sofa(gU,1.0,-1.6,-Math.PI/2,1.5,'#8c6a4a',yU,.8);plant(gU,-1.4,-.3,1.1,yU);
// laundry
appliance(gU,4.95,-4.05,0,.6,.85,.6,'#e8e9ea',yU);appliance(gU,5.6,-4.05,0,.6,.85,.6,'#e8e9ea',yU);bx(gU,1.3,.04,.5,5.28,yU+.85,-4.15,mat.wood).visible=false;bx(gU,.5,.4,.4,5.4,yU,-2.2,M('#c9a977',.9));

/* ================= BASEMENT ================= */
const wB=mat.base;
wall(gB,'x',-6.15,6.15,4.5,yB,2.7,WT,[],wB);wall(gB,'x',-6.15,6.15,-4.5,yB,2.7,WT,[],wB);wall(gB,'z',-4.35,4.35,6,yB,2.7,WT,[],wB);wall(gB,'z',-4.35,4.35,-6,yB,2.7,WT,[],wB);
wall(gB,'z',-4.5,1.5,4.5,yB,2.7,IT,[{t:'door',c:-3.7,w:.9,h:2.1,open:1.3,m:M('#5b5f63',.5,.5)}],wB);
wall(gB,'z',-4.5,4.5,.5,yB,2.7,IT,[{t:'door',c:-2.0,w:.95,h:2.1,open:1.0,m:M('#5b5f63',.5,.5)},{t:'arch',c:3.0,w:1.0,h:2.1}],wB);
wall(gB,'x',-6,.5,1.0,yB,2.7,IT,[{t:'door',c:-3,w:1.0,h:2.1,open:1.2,m:M('#5b5f63',.5,.5)}],wB);
wall(gB,'x',.5,4.5,1.5,yB,2.7,IT,[{t:'door',c:2.5,w:.9,h:2.1,open:1.2,m:M('#5b5f63',.5,.5)}],wB);
floorOv(gB,-5.85,-4.35,.43,.93,yB,mat.carpet);floorOv(gB,-5.85,1.08,.43,4.35,yB,mat.rubber);floorOv(gB,.58,-4.35,4.43,1.43,yB,mat.conc);floorOv(gB,.58,1.58,4.43,4.35,yB,mat.darkOak);floorOv(gB,4.58,-4.35,5.85,1.43,yB,mat.conc);
// ceiling lights + LED strips
[[-4,-.33,-3],[-1.5,-.33,-3],[-4,-.33,0],[-1.5,-.33,0],[-3,-.33,2.7],[2.5,-.33,-1.5],[2.5,-.33,3],[5.2,-.33,-2]].forEach(p=>cy(gB,.13,.13,.03,p[0],p[1]-.0,p[2],mat.lightB,16));
bx(gB,.04,.04,5.2,-5.8,-.6,-1.8,mat.lightB);
// cinema
{bx(gB,.12,2.0,4.2,-5.82,-2.7+.2,-1.8,M('#111',.8));const s=new T.Mesh(new T.PlaneGeometry(4.0,1.9),mat.screenCin);s.rotation.y=Math.PI/2;s.position.set(-5.74,-1.45,-1.8);gB.add(s);
 bx(gB,3.0,.3,.1,-5.7,-3.0,-1.8,M('#1a1a1a',.4));bx(gB,.3,.9,.3,-5.55,-3.0,-3.9,M('#1c1c1c',.6));bx(gB,.3,.9,.3,-5.55,-3.0,.3,M('#1c1c1c',.6));
 bx(gB,3.6,.3,5.0,-1.0,-3.0,-1.8,M('#2c3040',1)).visible=false;
 bx(gB,1.9,.3,4.6,-0.4,-3.0,-1.8,mat.carpet);
 for(let i=0;i<4;i++){recliner(gB,-2.9,-3.5+i*1.1,Math.PI/2,-3.0);recliner(gB,-1.2,-3.5+i*1.1,Math.PI/2,-2.7);}
 bx(gB,.5,.12,.4,-1.5,-.9,-1.8,mat.black);cy(gB,.03,.03,.3,-1.5,-.8,-1.8,mat.black,6);
 sofa(gB,-.1,-1.8,Math.PI/2,0,'#222',-3.0).visible=false;
 const pm=grp(gB,.1,-3.0,-4.0);bx(pm,.6,1.4,.6,0,0,0,M('#a31b1b',.4));bx(pm,.5,.5,.5,0,1.4,0,M('#eadfae',.6));
 }
// gym
{const tr=grp(gB,-4.8,-3.0,3.3,Math.PI/2);bx(tr,.8,.15,1.7,0,0,0,mat.black);bx(tr,.6,.03,1.5,0,.15,0,M('#333',.8));bx(tr,.05,1.1,.05,-.35,.15,-.75,mat.steel);bx(tr,.05,1.1,.05,.35,.15,-.75,mat.steel);bx(tr,.7,.25,.12,0,1.0,-.75,mat.black);
 const bn=grp(gB,-2.2,-3.0,3.6);bx(bn,.4,.4,1.2,0,0,0,mat.black);bx(bn,.05,1.2,.05,-.4,0,-.4,mat.steel);bx(bn,.05,1.2,.05,.4,0,-.4,mat.steel);bx(bn,1.8,.04,.04,0,1.1,-.4,mat.steel);cy(bn,.22,.22,.06,-.85,.88,-.4,mat.black,16).rotation.z=Math.PI/2;cy(bn,.22,.22,.06,.85,.88,-.4,mat.black,16).rotation.z=Math.PI/2;
 const dr=grp(gB,-5.4,-3.0,2.0);bx(dr,.5,.8,1.4,0,0,0,mat.steel);for(let i=0;i<8;i++){const d=cy(dr,.06,.06,.18,0,.8,-.6+.17*i,mat.black,12);d.rotation.z=Math.PI/2;}
 bx(gB,.7,.01,1.8,-3.4,-2.98,2.2,M('#2f7a8c',.8));
 const mr=new T.Mesh(new T.PlaneGeometry(4.2,2.0),mat.mirror);mr.position.set(-2.8,-1.8,4.33);mr.rotation.y=Math.PI;gB.add(mr);
 sp(gB,.2,-1.0,-.9,1.9,M('#8a1f1f',.6),1,1.7,1);cy(gB,.01,.01,.5,-1.0,-.6,1.9,mat.black,4);}
// utility
{const wh=grp(gB,1.2,-3.0,-4.0);cy(wh,.3,.3,1.5,0,0,0,mat.steel,20);bx(wh,.5,.4,.5,1.0,0,0,M('#c33',.5,.3));
 for(let i=0;i<4;i++)cy(wh,.025,.025,2.1,-.1+i*.07,0,.35,M('#b87333',.4,.8),8);
 const wb=grp(gB,4.1,-3.0,-1.2);bx(wb,.6,2.0,2.6,0,0,0,M('#4b4f54',.6));for(let k=0;k<4;k++){bx(wb,.5,.03,2.5,-.02,.3+k*.5,0,mat.steel);for(let n=0;n<5;n++)bx(wb,.3,.3,.3,-.1,.33+k*.5,-1.0+n*.5,M(['#b78a5b','#7a8a96','#c15e4b'][n%3],.8));}
 bx(gB,1.8,.9,.7,2.2,-3.0,-.1,mat.wood);bx(gB,1.9,.05,.8,2.2,-2.1,-.1,mat.steel);
 appliance(gB,3.2,-4.0,0,.65,.9,.65,'#dfe2e4',yB);}
// wine cellar
{for(let s=0;s<2;s++){const wx=s===0?.75:4.25;const rk=grp(gB,wx,-3.0,3.2);bx(rk,.34,2.0,2.6,0,0,0,mat.wood);for(let r=0;r<6;r++)for(let c=0;c<9;c++){const o=bottles.add(rk,0,.14+r*.31,-1.1+c*.27,.045,.28,.045,'#1f3d2a');}}
 bx(gB,.5,.5,.5,2.5,-3.0,2.3,mat.wood).visible=false;const tb=grp(gB,2.5,-3.0,3.4);cy(tb,.4,.4,.05,0,.95,0,mat.wood,24);cy(tb,.35,.38,.95,0,0,0,M('#5a3a22',.7),20);cy(tb,.07,.06,.3,0,1.0,0,M('#1f3d2a',.3),10);
 for(let i=0;i<3;i++)sp(gB,.35,2.0+i*.5,-2.65,2.5+Math.sin(i)*.1,M('#6a4630',.6),1,1,1).visible=false;}

/* ================= ROOF ================= */
{const rise=2.4,eave=6.05,half=5.1,len=Math.sqrt(half*half+rise*rise),ang=Math.atan2(rise,half),L=13.5;
 for(const s of [1,-1]){const m=bx(gR,L,.18,len+.2,0,0,0,mat.roof);m.position.set(0,eave+rise/2+.02,s*half/2);m.rotation.x=s*ang;
   bx(gR,L+.1,.1,.12,0,eave-.13,s*(half+.05),mat.trim);}
 bx(gR,L+.1,.18,.4,0,eave+rise-.02,0,M('#3d3230',.8));
 const sh=new T.Shape();sh.moveTo(-4.65,0);sh.lineTo(4.65,0);sh.lineTo(0,2.12);sh.closePath();const gg=new T.ExtrudeGeometry(sh,{depth:.3,bevelEnabled:false});gg.rotateY(Math.PI/2);
 [5.85,-6.15].forEach(x=>{const me=new T.Mesh(gg,mat.ext);me.position.set(x,6.2,0);me.castShadow=true;me.receiveShadow=true;gR.add(me);});
 [[6.18,1],[-6.18,-1]].forEach(([x,s])=>{const w=cy(gR,.45,.45,.06,x,6.95,0,mat.frame,24);w.rotation.z=Math.PI/2;const gl=cy(gR,.38,.38,.07,x+.005*s,6.95,0,mat.glass,24);gl.rotation.z=Math.PI/2;});
 // solar panels on back slope
 for(let r=0;r<2;r++)for(let k=0;k<3;k++){const zc=1.5+r*2.1;const p=bx(gR,1.6,.05,2.0,0,0,0,M('#1b2a45',.3,.6));envify(p.material,.7);p.position.set(1.0+k*1.75,eave+rise*(1-zc/half)+.14,-zc);p.rotation.x=-ang;}
 // chimney
 bx(gR,.8,2.2,.8,-3.2,6.9,-1.8,mat.brick);bx(gR,1.0,.12,1.0,-3.2,9.05,-1.8,M('#555',.7));
 // gutters
 bx(gR,L,.08,.1,0,eave-.2,half+.12,M('#cfd2d4',.4,.6));bx(gR,L,.08,.1,0,eave-.2,-half-.12,M('#cfd2d4',.4,.6));
}

/* ================= HOUSE LIGHTS ================= */
const roomLights=[];
function plight(x,y,z,col,int,dist,kind){const l=new T.PointLight(C(col),int,dist,2);l.position.set(x,y,z);scene.add(l);roomLights.push({l,base:int,kind});return l;}
plight(-2.5,2.4,1.8,'#ffe2b8',1.0,8,'G');plight(-3,2.4,-2.4,'#ffecd0',.9,8,'G');plight(3,2.4,1.5,'#ffe6c4',.9,8,'G');
plight(-3.5,5.5,3.0,'#ffe2b8',.9,8,'U');plight(.6,5.5,1.0,'#ffe6c4',.9,8,'U');plight(-3.5,5.4,-2.2,'#ffecd0',.8,7,'U');
plight(-2.5,-1.2,-1.8,'#ffd7a6',.9,8,'B');plight(-3,-1.2,2.7,'#ffffff',.8,7,'B');plight(2.5,-1.2,-1.5,'#fff0d6',.8,7,'B');plight(2.7,-1.2,3,'#ffcf94',.6,6,'B');plight(5.2,-1.2,-2,'#fff0d6',.6,6,'B');

/* ================= TERRAIN, ROAD, GARDEN ================= */
{const sh=new T.Shape();const S=380;sh.moveTo(-S,-S);sh.lineTo(S,-S);sh.lineTo(S,S);sh.lineTo(-S,S);sh.closePath();
 const hp=new T.Path();hp.moveTo(-6.1,-4.6);hp.lineTo(-6.1,4.6);hp.lineTo(6.1,4.6);hp.lineTo(6.1,-4.6);hp.closePath();sh.holes.push(hp);
 const pp=new T.Path();pp.moveTo(9-4.5,-(-9.5-2.5));pp.lineTo(9-4.5,-(-9.5+2.5));pp.lineTo(9+4.5,-(-9.5+2.5));pp.lineTo(9+4.5,-(-9.5-2.5));pp.closePath();sh.holes.push(pp);
 const geo=new T.ExtrudeGeometry(sh,{depth:3.3,bevelEnabled:false});geo.rotateX(-Math.PI/2);
 tx.grass.repeat.set(1/6,1/6);const gm=new T.MeshStandardMaterial({map:tx.grass,roughness:1});
 const me=new T.Mesh(geo,[gm,M(0x4a3626,1)]);me.position.y=-3.3;me.receiveShadow=true;scene.add(me);}
// road (house side z 14.4..16 pavement, road 16..23, far pavement 23..24.6)
bx(gOut,400,.05,7,0,0,19.5,mat.asphalt);
bx(gOut,400,.09,1.6,0,0,15.2,mat.paving);bx(gOut,400,.09,1.6,0,0,23.8,mat.paving);
bx(gOut,400,.12,.15,0,0,16.0,M('#b4b4b0',.8));bx(gOut,400,.12,.15,0,0,23.0,M('#b4b4b0',.8));
{const ln=new Inst(gOut,unitBox,mat.markI,90);for(let x=-195;x<195;x+=6)ln.add(null,x,.05,19.5,2.6,.012,.14,'#f1eed8');
 bx(gOut,400,.012,.12,0,.05,16.55,mat.mark);bx(gOut,400,.012,.12,0,.05,22.45,mat.mark);
 for(let k=0;k<7;k++)bx(gOut,.5,.012,5.0,-12.2+k*.9,.05,19.5,mat.mark).visible=true;}
// plot ground details
bx(gOut,1.4,.04,9.5,3.0,0,10.5,mat.paving); // path to door
bx(gOut,3.8,.04,10.2,9.6,0,9.7,mat.paving); // driveway
bx(gOut,10.5,.05,4.2,-2.25,0,-7.0,mat.paving); // patio behind house
// pool (real hole in the terrain, tiled basin, water plane)
const POOL={x:9,z:-9.5,w:9,d:5};
{const px=POOL.x,pz=POOL.z,pw=POOL.w,pd=POOL.d;
 slab(gOut,px-pw/2-1.2,pz-pd/2-1.2,px+pw/2+1.2,pz+pd/2+1.2,0,.06,[[px-pw/2,pz-pd/2,px+pw/2,pz+pd/2]],mat.deck);
 bx(gOut,pw,.06,pd,px,-1.3,pz,mat.poolTile);
 bx(gOut,pw,1.3,.1,px,-1.3,pz-pd/2+.05,mat.poolTile);bx(gOut,pw,1.3,.1,px,-1.3,pz+pd/2-.05,mat.poolTile);bx(gOut,.1,1.3,pd,px-pw/2+.05,-1.3,pz,mat.poolTile);bx(gOut,.1,1.3,pd,px+pw/2-.05,-1.3,pz,mat.poolTile);
 bx(gOut,pw+.5,.08,.25,px,0,pz-pd/2-.12,mat.white);bx(gOut,pw+.5,.08,.25,px,0,pz+pd/2+.12,mat.white);bx(gOut,.25,.08,pd,px-pw/2-.12,0,pz,mat.white);bx(gOut,.25,.08,pd,px+pw/2+.12,0,pz,mat.white);
 const w=new T.Mesh(new T.PlaneGeometry(pw-.1,pd-.1),mat.water);w.rotation.x=-Math.PI/2;w.position.set(px,-.14,pz);w.receiveShadow=true;gOut.add(w);
 for(let i=0;i<3;i++){const l=grp(gOut,px-3+i*3,.06,pz+pd/2+1.7,Math.PI);bx(l,.7,.12,1.9,0,.12,0,M('#f0efe9',.7));bx(l,.7,.5,.12,0,.18,-.95,M('#f0efe9',.7)).rotation.x=-.9;}
 const um=grp(gOut,px-4.5,.06,pz-pd/2-1.4);cy(um,.03,.03,2.3,0,0,0,mat.white,8);const cone=new T.Mesh(new T.ConeGeometry(1.3,.5,16,1,true),M('#e0a23a',.8,0,{side:T.DoubleSide}));cone.position.y=2.35;cone.castShadow=true;um.add(cone);}
// terrace: pool hole is visual only since terrain is solid; raise deck so water sits visually inside
// patio furniture
{const f=grp(gOut,-2,.05,-7.2);cy(f,.9,.9,.05,0,.72,0,mat.wood,24);cy(f,.07,.1,.72,0,0,0,mat.wood,10);for(let i=0;i<6;i++){const a=i*Math.PI/3;chair(f,Math.sin(a)*1.25,Math.cos(a)*1.25,a+Math.PI,'#4a4f55');}
 const um2=grp(gOut,-2,.05,-7.2);cy(um2,.03,.03,2.3,0,0,0,mat.white,8);const c2=new T.Mesh(new T.ConeGeometry(1.7,.5,16,1,true),M('#2f7a8c',.8,0,{side:T.DoubleSide}));c2.position.y=2.35;c2.castShadow=true;um2.add(c2);
 const bb=grp(gOut,2.4,.05,-8.0);bx(bb,.9,.5,.55,0,.4,0,mat.black);cy(bb,.04,.04,.4,-.35,0,-.2,mat.black,6);cy(bb,.04,.04,.4,.35,0,-.2,mat.black,6);cy(bb,.04,.04,.4,-.35,0,.2,mat.black,6);cy(bb,.04,.04,.4,.35,0,.2,mat.black,6);bx(bb,.95,.1,.6,0,.9,0,mat.steel);}

/* --- fences, hedges, walls --- */
const wood=M('#d9d2c2',.7);
{const pk=new Inst(gOut,unitBox,M(0xffffff,.7),1400);
 const picketLine=(x1,z1,x2,z2)=>{const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz),n=Math.floor(L/.14),ry=-Math.atan2(dz,dx);for(let i=0;i<n;i++){const t=i/n;pk.add(null,x1+dx*t,0,z1+dz*t,Math.abs(dx)>Math.abs(dz)?.09:.02,1.15,Math.abs(dx)>Math.abs(dz)?.02:.09,'#e8e2d2');}
   for(const y of [.3,.8]){const m=new T.Mesh(new T.BoxGeometry(Math.abs(dx)>Math.abs(dz)?L:.05,.07,Math.abs(dx)>Math.abs(dz)?.05:L),wood);m.position.set((x1+x2)/2,y,(z1+z2)/2);m.castShadow=true;gOut.add(m);}};
 picketLine(-20,-17,20,-17);picketLine(-20,-17,-20,14);picketLine(20,-17,20,14);}
// front brick wall + hedge with gaps for path and driveway
function frontWall(x1,x2){bx(gOut,x2-x1,.7,.3,(x1+x2)/2,0,14,mat.brick);bx(gOut,x2-x1,.06,.4,(x1+x2)/2,.7,14,mat.trim);
  bx(gOut,x2-x1,1.0,.8,(x1+x2)/2,.7,13.4,mat.foliage);}
frontWall(-20,2.2);frontWall(3.8,7.7);frontWall(11.5,20);
[2.2,3.8,7.7,11.5].forEach(x=>{bx(gOut,.45,1.2,.45,x,0,14,mat.brick);bx(gOut,.55,.08,.55,x,1.2,14,mat.trim);});
{const mb=grp(gOut,4.6,0,14.9);bx(mb,.4,1.0,.4,0,0,0,mat.brick);bx(mb,.4,.25,.55,0,1.0,0,M('#a52a2a',.5));}
// garden bed along the house front
function bed2(x,z,w,d){bx(gOut,w,.25,d,x,0,z,mat.soil);bx(gOut,w+.2,.12,.1,x,.0,z-d/2-.05,mat.stone);bx(gOut,w+.2,.12,.1,x,0,z+d/2+.05,mat.stone);}
bed2(-3.2,5.5,6,1.2);bed2(-14,8,6,1.5);bed2(14,8,5,1.5);bed2(-9,-9,4,1.4);
const flowers=new Inst(gOut,new T.SphereGeometry(.09,7,5),M(0xffffff,.7),700);
const fcols=['#e3507a','#f4c542','#ffffff','#9b6fd6','#ff8a3d'];
function flowerBed(x,z,w,d,n){for(let i=0;i<n;i++){const fx=x+rnd(-w/2,w/2),fz=z+rnd(-d/2,d/2);flowers.add(null,fx,.34+rnd(0,.15),fz,1,1,1,fcols[Math.floor(Math.random()*fcols.length)]);}
  for(let i=0;i<n/5;i++)sp(gOut,rnd(.25,.4),x+rnd(-w/2,w/2),.35,z+rnd(-d/2,d/2),mat.foliage,1,.8,1);}
flowerBed(-3.2,5.5,6,1.2,150);flowerBed(-14,8,6,1.5,120);flowerBed(14,8,5,1.5,100);flowerBed(-9,-9,4,1.4,80);
// veg garden
for(let i=0;i<3;i++){bx(gOut,2.2,.35,.9,-14+i*0,0,-6.5-i*1.4,M('#8b6b4a',.8));bx(gOut,2.0,.1,.7,-14,.35,-6.5-i*1.4,mat.soil);for(let k=0;k<8;k++)sp(gOut,.12,-14.9+k*.25,.5,-6.5-i*1.4,mat.leaf,1,1.3,1);}
// shed
{const sd=grp(gOut,-15.5,0,-13);bx(sd,3,2.2,2.4,0,0,0,mat.cladding);const rf=bx(sd,3.4,.1,1.7,0,0,0,M('#3d3a38',.7));rf.position.set(0,2.45,.6);rf.rotation.x=.18;const rf2=bx(sd,3.4,.1,1.7,0,0,0,M('#3d3a38',.7));rf2.position.set(0,2.45,-.6);rf2.rotation.x=-.18;
 bx(sd,.9,1.8,.06,-.6,0,1.22,M('#33527a',.6));bx(sd,.8,.7,.06,.8,1.0,1.22,mat.glass);}
// swing / play area, bench
{const bn=grp(gOut,-10,0,-14.2);bx(bn,1.6,.06,.45,0,.45,0,mat.wood);bx(bn,1.6,.4,.05,0,.5,-.22,mat.wood);bx(bn,.06,.45,.45,-.7,0,0,mat.black);bx(bn,.06,.45,.45,.7,0,0,mat.black);}
// garden lights
function bollard(x,z){cy(gOut,.05,.06,.5,x,0,z,mat.black,8);cy(gOut,.08,.08,.12,x,.5,z,mat.bulb,10);}
[[1.9,6.5],[4.1,6.5],[1.9,11],[4.1,11],[1.9,13],[4.1,13]].forEach(p=>bollard(...p));

/* ---------- trees ---------- */
const crownGeo=new T.IcosahedronGeometry(1,3);
{const p=crownGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=1+.16*Math.sin(x*3.1+1)*Math.sin(y*3.7+2)*Math.sin(z*2.9+.5);p.setXYZ(i,x*k,y*k,z*k);}}
const crownN=[];{const p=crownGeo.attributes.position;const n=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const v=new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)).normalize();n[i*3]=v.x;n[i*3+1]=v.y;n[i*3+2]=v.z;}crownGeo.setAttribute('normal',new T.BufferAttribute(n,3));}
const treeSway=[];
function tree(x,z,s=1,kind=0){const g=new T.Group();g.position.set(x,0,z);scene.add(g);
  const trunkH=2.4*s;const tr=cy(g,.14*s,.22*s,trunkH,0,0,0,MX(tx.bark,1,.9),10);
  const cols=['#3f7a35','#4c8a3a','#2f6b3a','#6a9a3a','#8a9a3a'];
  const n=4+Math.floor(rnd(0,3));const cr=new T.Group();g.add(cr);
  for(let i=0;i<n;i++){const m=new T.MeshStandardMaterial({map:tx.foliage,color:C(cols[Math.floor(rnd(0,kind?5:3))]),roughness:.9});m.map.repeat.set(2,2);const c=new T.Mesh(crownGeo,m);const r=rnd(1.1,1.7)*s;c.scale.set(r,r*rnd(.8,1),r);c.position.set(rnd(-.9,.9)*s,trunkH+rnd(.2,1.6)*s,rnd(-.9,.9)*s);c.castShadow=true;c.receiveShadow=true;cr.add(c);}
  treeSway.push({o:cr,ph:Math.random()*6,a:.01+Math.random()*.01});return g;}
[[-14,-2],[16,-1],[-17,10],[-8,-12],[17,-13],[-18,-9],[12,-5],[-19,3],[19,10],[-5,10],[0,-13]].forEach(p=>tree(p[0],p[1],rnd(.9,1.35),Math.random()>.5?1:0));
// shrubs near house
for(let i=0;i<5;i++)sp(gOut,.5,-6.9+0,.45,-3+i*1.7,mat.foliage,1,.9,1).visible=false;
for(let i=0;i<6;i++)sp(gOut,rnd(.5,.8),6.9,.5,-2.5+i*1.5,mat.foliage,1,.9,1);
sp(gOut,.8,-7.4,.7,5.2,mat.foliage,1,.9,1);sp(gOut,.7,-7.0,.6,-6.0,mat.foliage,1,.9,1);
// street trees
for(let x=-80;x<=80;x+=16)if(Math.abs(x)>14)tree(x+rnd(-1,1),26.5,rnd(.9,1.15),1);
for(let x=-70;x<=70;x+=22)tree(x,14.9+.0,0.01,0).visible=false;

/* ---------- neighbourhood ---------- */
function nHouse(x,z,w,d,h,col,roofCol,rot=0,floors=2){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);
  bx(g,w,h,d,0,0,0,M(col,.85));
  const sh=new T.Shape();sh.moveTo(-d/2-.5,0);sh.lineTo(d/2+.5,0);sh.lineTo(0,2.2);sh.closePath();const geo=new T.ExtrudeGeometry(sh,{depth:w+.8,bevelEnabled:false});geo.rotateY(Math.PI/2);geo.translate(-(w+.8)/2,0,0);
  const r=new T.Mesh(geo,M(roofCol,.8));r.position.y=h;r.castShadow=true;r.receiveShadow=true;g.add(r);
  for(let f=0;f<floors;f++)for(let i=0;i<3;i++){const wm=new T.Mesh(new T.PlaneGeometry(1.1,1.3),mat.glass);wm.position.set(-w/2+(i+.5)*(w/3),f*(h/floors)+(h/floors)*.5+.1,d/2+.02);wm.material=mat.glass;g.add(wm);bx(g,1.2,1.4,.04,-w/2+(i+.5)*(w/3),f*(h/floors)+(h/floors)*.5-.6+.1,d/2+.01,mat.frame);}
  bx(g,1.1,2.1,.06,0,0,d/2+.02,mat.door);return g;}
nHouse(-34,2,9,8,6.4,'#d8c7a8','#6b4a3f');nHouse(34,0,10,8.5,6.4,'#cfd6d9','#4f5a63');nHouse(-56,-4,9,8,6.4,'#e1d6c0','#7a4b3b');nHouse(58,-2,9,8,6,'#c9b79a','#5a4440');
nHouse(-40,-30,10,8,6.4,'#d5cbb8','#5d4a45',0.3);nHouse(42,-32,10,8,6.4,'#d1d8d3','#5b6770',-.2);
// far side of road: terraced row facing the street
for(let i=0;i<5;i++)nHouse(-48+i*24,44,8,7,6.0,['#d8b79c','#c4d1c6','#e2d8c0','#c9c2d6','#e0c7bd'][i],'#59463f',Math.PI);
for(let i=0;i<6;i++)bx(gOut,6.5,1.1,.5,-60+i*24,0,30.0,mat.foliage);
// street lamps
const lampLights=[];
function lamp(x,z,rot){const g=grp(gOut,x,0,z,rot);cy(g,.06,.09,6.2,0,0,0,M('#40454a',.5,.6),8);bx(g,1.3,.07,.07,.55,6.1,0,M('#40454a',.5,.6));bx(g,.5,.12,.28,1.15,6.02,0,mat.bulb);}
for(let x=-90;x<=90;x+=22)lamp(x,15.5,0);
plight(-12,6,15.5,'#ffd9a0',0,26,'S');plight(10,6,15.5,'#ffd9a0',0,26,'S');
// distant hills
{const hm=M('#53734a',1);[[-160,-260,130,40],[40,-300,180,55],[200,-250,120,34],[-290,-120,150,50],[320,-60,150,45],[-60,330,170,38],[260,300,160,40],[-230,250,140,36]].forEach(([x,z,r,h])=>{const m=new T.Mesh(new T.SphereGeometry(1,24,12,0,6.3,0,1.57),hm);m.scale.set(r,h,r);m.position.set(x,-1,z);scene.add(m);});}
// bus stop
{const bs=grp(gOut,-26,0,14.8);bx(bs,2.8,.1,1.2,0,2.5,0,mat.steel);bx(bs,.05,2.5,1.2,-1.4,0,0,mat.glass);bx(bs,2.8,2.5,.05,0,0,-.58,mat.glass);bx(bs,1.8,.06,.4,0,.48,-.3,mat.wood);}

/* ================= SKY ================= */
const skyU={top:{value:new T.Color()},bot:{value:new T.Color()},mid:{value:new T.Color()}};
const skyMat=new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top;uniform vec3 bot;uniform vec3 mid;varying vec3 vP;void main(){float h=clamp(vP.y,-.2,1.);float a=smoothstep(-.05,.55,h);vec3 c=mix(bot,top,pow(a,.8));c=mix(c,mid,.25*(1.-smoothstep(0.,.35,abs(h))));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});
const sky=new T.Mesh(new T.SphereGeometry(700,32,16),skyMat);sky.renderOrder=-10;scene.add(sky);
function glowTex(c1,c2){return mk(128,128,(g,w,h)=>{const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,c1);gr.addColorStop(.25,c1);gr.addColorStop(1,c2);g.fillStyle=gr;g.fillRect(0,0,w,h);});}
const sunSp=new T.Sprite(new T.SpriteMaterial({map:glowTex('rgba(255,248,220,1)','rgba(255,200,120,0)'),fog:false,transparent:true,depthWrite:false,toneMapped:false}));sunSp.scale.set(120,120,1);scene.add(sunSp);
const moonSp=new T.Sprite(new T.SpriteMaterial({map:glowTex('rgba(225,235,255,1)','rgba(150,170,255,0)'),fog:false,transparent:true,depthWrite:false,toneMapped:false}));moonSp.scale.set(60,60,1);scene.add(moonSp);
const starGeo=new T.BufferGeometry();{const a=[];for(let i=0;i<900;i++){const u=Math.random(),v=Math.random()*.95+.05,th=u*6.283,ph=Math.acos(v);a.push(Math.sin(ph)*Math.cos(th)*650,Math.cos(ph)*650,Math.sin(ph)*Math.sin(th)*650);}starGeo.setAttribute('position',new T.Float32BufferAttribute(a,3));}
const stars=new T.Points(starGeo,new T.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars);
const cloudTex=mk(256,128,(g,w,h)=>{for(let i=0;i<26;i++){const x=rnd(50,206),y=rnd(40,90),r=rnd(18,42);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);}});
const clouds=[];for(let i=0;i<14;i++){const s=new T.Sprite(new T.SpriteMaterial({map:cloudTex,fog:false,transparent:true,depthWrite:false,opacity:.9,toneMapped:false}));const sc=rnd(120,220);s.scale.set(sc,sc*.5,1);s.position.set(rnd(-420,420),rnd(90,150),rnd(-420,150));scene.add(s);clouds.push(s);}
const sun=new T.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);const sc=sun.shadow.camera;sc.left=-42;sc.right=42;sc.top=42;sc.bottom=-42;sc.near=1;sc.far=240;sun.shadow.bias=-.0008;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
const hemi=new T.HemisphereLight(0xbcd8ff,0x5a6a4a,.5);scene.add(hemi);
scene.fog=new T.FogExp2(0xbcd7ee,.0026);
// environment for reflective materials
{const es=new T.Scene();const em=new T.Mesh(new T.SphereGeometry(50,16,8),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vP;void main(){float h=vP.y*.5+.5;vec3 c=mix(vec3(.35,.4,.35),vec3(.35,.6,1.1),smoothstep(.35,.9,h));c+=vec3(1.4,1.25,1.)*smoothstep(.92,1.,h)*1.5;gl_FragColor=vec4(c,1.);}'}));es.add(em);const pm=new T.PMREMGenerator(R);envTex=pm.fromScene(es,.04).texture;
 envMats.forEach(m=>{m.envMap=envTex;m.envMapIntensity=m.userData.envK;m.needsUpdate=true;});}

/* ================= CARS ================= */
const paintCols=['#c0392b','#e8e6df','#2c4f8f','#2a2d31','#d9a521','#3b8a5b','#a9afb5','#7a2f68'];
const prof={
 sedan:{b:[[-2.15,.3],[-2.2,.75],[-1.95,.92],[-1.1,.96],[-.6,1.42],[.65,1.42],[1.15,.98],[2.0,.86],[2.2,.62],[2.15,.3]],w:[[-.95,.98],[-.55,1.38],[.6,1.38],[1.05,.98]],wx:1.38},
 hatch:{b:[[-1.95,.3],[-2.0,.8],[-1.85,1.38],[.5,1.44],[1.0,1.0],[1.85,.86],[2.0,.6],[1.95,.3]],w:[[-1.78,1.0],[-1.72,1.36],[.45,1.4],[.92,1.0]],wx:1.35},
 suv:{b:[[-2.25,.35],[-2.3,1.0],[-2.2,1.75],[.6,1.8],[1.2,1.15],[2.15,1.02],[2.3,.7],[2.25,.35]],w:[[-2.1,1.18],[-2.1,1.72],[.5,1.74],[1.0,1.18]],wx:1.5}};
function mkShape(pts){const s=new T.Shape();s.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)s.lineTo(pts[i][0],pts[i][1]);s.closePath();return s;}
function makeCar(kind,col){const p=prof[kind];const g=new T.Group();
  const bg=new T.ExtrudeGeometry(mkShape(p.b),{depth:1.62,bevelEnabled:true,bevelThickness:.09,bevelSize:.07,bevelSegments:3,curveSegments:4});bg.translate(0,0,-.81);
  const paint=new T.MeshStandardMaterial({color:C(col),roughness:.3,metalness:.3});
  const body=new T.Mesh(bg,paint);body.castShadow=true;body.receiveShadow=true;g.add(body);
  const wg=new T.ExtrudeGeometry(mkShape(p.w),{depth:1.74,bevelEnabled:false});wg.translate(0,0,-.87);const gl=new T.Mesh(wg,mat.carGlass);gl.castShadow=true;g.add(gl);
  const roofY=p.wx;
  const wheels=[];[[1.38,.84],[1.38,-.84],[-1.34,.84],[-1.34,-.84]].forEach(([x,z])=>{const w=new T.Group();w.position.set(x,.34,z);const t=new T.Mesh(new T.CylinderGeometry(.34,.34,.24,20),mat.tyre);t.rotation.x=Math.PI/2;t.castShadow=true;w.add(t);const r=new T.Mesh(new T.CylinderGeometry(.21,.21,.26,12),mat.rim);r.rotation.x=Math.PI/2;w.add(r);g.add(w);wheels.push(w);});
  const fx=Math.max(...p.b.map(q=>q[0])),bx0=Math.min(...p.b.map(q=>q[0]));
  [-.58,.58].forEach(z=>{const h=new T.Mesh(new T.BoxGeometry(.08,.14,.34),mat.headlight);h.position.set(fx+.08,.72,z);g.add(h);const t=new T.Mesh(new T.BoxGeometry(.08,.12,.4),mat.taillight);t.position.set(bx0-.08,.82,z);g.add(t);});
  const bump=new T.Mesh(new T.BoxGeometry(.14,.18,1.7),M('#25282b',.6));bump.position.set(fx+.05,.4,0);g.add(bump);const bump2=bump.clone();bump2.position.x=bx0-.05;g.add(bump2);
  return {g,wheels};}
const traffic=[];
const lanes=[{z:17.8,dir:1,speed:9.5},{z:21.2,dir:-1,speed:8}];
const kinds=['sedan','hatch','suv','sedan','hatch','suv','sedan'];
{let ci=0;lanes.forEach((ln,li)=>{let x=-70+li*20;for(let i=0;i<4;i++){const c=makeCar(kinds[ci%kinds.length],paintCols[(ci*3+li)%paintCols.length]);c.g.scale.setScalar(1);c.g.position.set(x,0,ln.z);c.g.rotation.y=ln.dir===1?0:Math.PI;scene.add(c.g);traffic.push({c,x,z:ln.z,dir:ln.dir,v:ln.speed*(.97+.06*(i%2))});x+=rnd(34,52)*1;ci++;}});}
// parked car on driveway
{const pc=makeCar('suv','#2c4f8f');pc.g.position.set(9.6,0,8.5);pc.g.rotation.y=-Math.PI/2;scene.add(pc.g);}
{const pc2=makeCar('hatch','#e8e6df');pc2.g.position.set(-34,0,12.8);pc2.g.rotation.y=-Math.PI/2+0;pc2.g.position.set(-24,0,17.0);pc2.g.rotation.y=0;scene.add(pc2.g);}

/* ================= TIME OF DAY ================= */
const cDay={top:C('#2f6fcf'),bot:C('#c4def0'),mid:C('#e6f0f6')},cDusk={top:C('#33477e'),bot:C('#f2995a'),mid:C('#ffb27a')},cNight={top:C('#040916'),bot:C('#0e1a36'),mid:C('#16233f')};
const tmpA=new T.Color(),tmpB=new T.Color();
const sunDir=new T.Vector3();
let hour=15.5, nightK=0, dayK=1;
function sstep(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
function setTime(h){hour=h;const a=(h-6)/12*Math.PI;sunDir.set(-Math.cos(a),Math.sin(a),.42).normalize();
  const e=sunDir.y;dayK=sstep(-.12,.22,e);nightK=1-dayK;const dusk=Math.exp(-Math.pow(e/.2,2));
  ['top','bot','mid'].forEach(k=>{tmpA.copy(cNight[k]).lerp(cDay[k],dayK);tmpB.copy(cDusk[k]);tmpA.lerp(tmpB,Math.min(1,dusk*.85));skyU[k].value.copy(tmpA);});
  scene.fog.color.copy(skyU.bot.value);
  if(e>-.05){sun.position.copy(sunDir).multiplyScalar(110);sun.color.setRGB(1,.62+.38*sstep(0,.45,e),.35+.65*sstep(0,.6,e));sun.intensity=3.2*sstep(-.05,.18,e);}
  else{sun.position.set(-sunDir.x,-sunDir.y,.4).normalize().multiplyScalar(110);sun.color.set(0x8fa8ff);sun.intensity=.45*sstep(-.05,-.25,e);}
  sun.target.position.set(0,0,0);
  hemi.intensity=.12+.6*dayK;hemi.color.copy(skyU.top.value).lerp(new T.Color(1,1,1),.4);
  R.toneMappingExposure=1.0+.15*(1-dayK);
  sunSp.position.copy(sunDir).multiplyScalar(560);sunSp.visible=e>-.15;moonSp.position.set(-sunDir.x,-sunDir.y,-.3).normalize().multiplyScalar(560);moonSp.visible=-sunDir.y>-.1;
  moonSp.material.opacity=nightK;stars.material.opacity=Math.max(0,nightK-.1);
  clouds.forEach(c=>{c.material.color.setRGB(.55+.45*dayK,.5+.5*dayK,.6+.4*dayK);});
  mat.glass.emissiveIntensity=nightK*.55;mat.light.emissiveIntensity=.15+.9*nightK;mat.lamp.emissiveIntensity=.25+.9*nightK;mat.bulb.emissiveIntensity=nightK*2.2;mat.headlight.emissiveIntensity=nightK*2.5;mat.taillight.emissiveIntensity=.15+nightK*1.2;
  mat.tv.emissiveIntensity=.5+.4*nightK;
  envMats.forEach(m=>{m.envMapIntensity=(m.userData.envK||1)*(.12+.88*dayK);});
  roomLights.forEach(r=>{r.l.intensity=r.kind==='B'?r.base:r.kind==='S'?nightK*2.2:r.base*(.3+.9*nightK);});
  document.getElementById('tout').textContent=String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round((h%1)*60)).padStart(2,'0').replace('60','59');}

/* ================= VIEWS / UI ================= */
const views=[
 {n:'Front',fl:'Exterior',sub:'Front of the house',p:[4,7.5,37],t:[0,2.4,0]},
 {n:'Aerial',fl:'Exterior',sub:'Plot, street and neighbours',p:[-38,34,44],t:[0,0,0]},
 {n:'Street',fl:'Exterior',sub:'Across the road',p:[14,1.7,28.5],t:[-3,2.2,4]},
 {n:'Back garden',fl:'Exterior',sub:'Patio, pool and shed',p:[-26,3.4,-27],t:[2,1.6,-5]},
 {n:'Living room',fl:'Ground floor',sub:'Living room',p:[-.2,1.65,3.1],t:[-5,1.0,1.0]},
 {n:'Kitchen',fl:'Ground floor',sub:'Kitchen and dining',p:[1.0,1.7,-.95],t:[-5,.9,-3.4]},
 {n:'Hall and stairs',fl:'Ground floor',sub:'Entrance hall',p:[3.0,1.6,4.0],t:[3,1.5,-3]},
 {n:'Master bedroom',fl:'Upper floor',sub:'Master bedroom with balcony',p:[-.9,4.8,2.0],t:[-5,3.9,3.4]},
 {n:'Bathroom',fl:'Upper floor',sub:'Family bathroom',p:[-2.4,4.7,-.2],t:[-5.2,3.7,-3.3]},
 {n:'Study',fl:'Upper floor',sub:'Study',p:[3.2,4.8,1.9],t:[5.5,4.0,3.5]},
 {n:'Cinema room',fl:'Basement',sub:'Home cinema',p:[.1,-1.2,.2],t:[-5.5,-1.7,-1.8]},
 {n:'Gym',fl:'Basement',sub:'Gym',p:[.2,-1.3,4.1],t:[-5,-2,1.9]},
 {n:'Wine cellar',fl:'Basement',sub:'Wine cellar',p:[1.0,-1.3,4.1],t:[3.5,-2.1,2.3]},
 {n:'Dollhouse',fl:'Cutaway',sub:'Roof removed',hide:['roof'],p:[18,19,24],t:[0,1.5,0]},
 {n:'Basement cutaway',fl:'Cutaway',sub:'Basement from above',hide:['roof','upper','ground'],p:[11,15,14],t:[0,-2.2,0]}
];
const layers={roof:gR,upper:gU,ground:gG,base:gB};
const layerCbs={roof:document.getElementById('L-roof'),upper:document.getElementById('L-upper'),ground:document.getElementById('L-ground'),base:document.getElementById('L-base')};
function applyLayers(){Object.keys(layers).forEach(k=>{layers[k].visible=layerCbs[k].checked;});}
Object.values(layerCbs).forEach(cb=>cb.addEventListener('change',applyLayers));
const trafficCb=document.getElementById('L-traffic');trafficCb.addEventListener('change',()=>traffic.forEach(t=>t.c.g.visible=trafficCb.checked));
const orbitCb=document.getElementById('L-orbit');
let tween=null;
const whereEl=document.getElementById('where');
const vbox=document.getElementById('views');
views.forEach((v,i)=>{const b=document.createElement('button');b.className='chip';b.textContent=v.n;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>goView(i));vbox.appendChild(b);v.btn=b;});
function goView(i){const v=views[i];views.forEach(x=>x.btn.setAttribute('aria-pressed',x===v?'true':'false'));
  const hide=v.hide||[];Object.keys(layerCbs).forEach(k=>{layerCbs[k].checked=!hide.includes(k);});applyLayers();
  tween={t:0,p0:camera.position.clone(),t0:controls.target.clone(),p1:new T.Vector3(...v.p),t1:new T.Vector3(...v.t)};
  whereEl.innerHTML='<b></b><span></span>';whereEl.firstChild.textContent=v.fl;whereEl.lastChild.textContent=v.sub;
  orbitCb.checked=false;}
views[0].btn.setAttribute('aria-pressed','true');
/* ---- automatic tour ---- */
const tourBtn=document.getElementById('tour');
const order=[0,1,2,3,6,4,5,7,8,9,10,11,12,13,14,0];
let tour=null,tourSpeed=1;
function stopTour(){if(!tour)return;tour=null;tourBtn.textContent='Start tour';tourBtn.setAttribute('aria-pressed','false');orbitCb.checked=false;}
function tourGo(k){tour.k=k;tour.dwell=0;tour.base=null;const v=views[order[k]];goView(order[k]);tour.ext=(v.fl==='Exterior'||v.fl==='Cutaway');
  whereEl.lastChild.textContent=v.sub+'  ·  stop '+(k+1)+' of '+order.length;}
tourBtn.addEventListener('click',()=>{if(tour){stopTour();return;}tour={};tourBtn.textContent='Stop tour';tourBtn.setAttribute('aria-pressed','true');tourGo(0);});
function tourStep(dt){if(!tour||tween)return;
  if(!tour.base){tour.base=controls.target.clone().sub(camera.position);tour.cam=camera.position.clone();orbitCb.checked=tour.ext;}
  tour.dwell+=dt*tourSpeed;
  if(!tour.ext){const b=tour.base.clone();b.applyAxisAngle(new T.Vector3(0,1,0),Math.sin(tour.dwell*.75)*.55);controls.target.copy(tour.cam).add(b);}
  if(tour.dwell>(tour.ext?6.5:7)){if(tour.k+1>=order.length)stopTour();else tourGo(tour.k+1);}}
['pointerdown','wheel','keydown'].forEach(e=>cv.addEventListener(e,stopTour,{passive:true}));
const speedEl=document.getElementById('speed'),soutEl=document.getElementById('sout');
speedEl.addEventListener('input',()=>{tourSpeed=parseFloat(speedEl.value);soutEl.textContent=(Number.isInteger(tourSpeed)?tourSpeed:tourSpeed.toFixed(1))+'x';});
/* ---- screen recording of the 3D view during the tour ---- */
const recCb=document.getElementById('L-rec'),recEl=document.getElementById('rec'),recRes=document.getElementById('recres'),recVid=document.getElementById('recvid'),recSave=document.getElementById('recsave'),recDel=document.getElementById('recdel'),recNote=document.getElementById('recnote');
const canRec=!!(window.MediaRecorder&&cv.captureStream);
if(!canRec){recCb.disabled=true;recCb.parentElement.append(' (not supported here)');}
let mr=null,chunks=[],recUrl=null,recBlob=null,recExt='webm',recT0=0;
function pickMime(){const c=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];return c.find(m=>MediaRecorder.isTypeSupported(m))||'';}
function openSheet(){if(sheet.hidden){sheet.hidden=false;tg.setAttribute('aria-expanded','true');tg.textContent='Hide';}}
function clearRec(){if(recUrl)URL.revokeObjectURL(recUrl);recUrl=null;recBlob=null;recVid.removeAttribute('src');recVid.load();recRes.hidden=true;}
function startRec(){if(!canRec||!recCb.checked||mr)return;clearRec();
  try{const st=cv.captureStream(30);const withSound=!!(AC&&soundOn&&A.dest);if(withSound)A.dest.stream.getAudioTracks().forEach(t=>st.addTrack(t));
    const mime=pickMime();recExt=mime.indexOf('mp4')>=0?'mp4':'webm';
    const rec=new MediaRecorder(st,mime?{mimeType:mime,videoBitsPerSecond:6000000}:{videoBitsPerSecond:6000000});mr=rec;chunks=[];
    rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
    rec.onstop=()=>{if(mr===rec)mr=null;recEl.hidden=true;recCb.checked=false;if(!chunks.length)return;recBlob=new Blob(chunks,{type:rec.mimeType||'video/webm'});recUrl=URL.createObjectURL(recBlob);recVid.src=recUrl;recRes.hidden=false;
      recNote.textContent=(recBlob.size/1048576).toFixed(1)+' MB, '+recExt.toUpperCase()+(withSound?', with sound':', no sound. Turn on Sound before starting to include it.');openSheet();};
    rec.start(1000);recT0=performance.now();recEl.hidden=false;}catch(e){mr=null;recEl.hidden=true;recCb.checked=false;}}
function stopRec(){if(mr&&mr.state!=='inactive')mr.stop();}
recDel.addEventListener('click',clearRec);
recCb.addEventListener('change',()=>{if(recCb.checked)startRec();else stopRec();});
recEl.addEventListener('click',()=>{recCb.checked=false;stopRec();});
recSave.addEventListener('click',async()=>{if(!recBlob)return;
  try{const d=(window.claude&&window.claude.use)?await window.claude.use('downloads'):null;
    if(!d){recNote.textContent='Saving is not available in this view. Use the video player menu to download it.';return;}
    await d.save({filename:'maple-lane-house-tour.'+recExt,data:recBlob});recNote.textContent='Saved.';}
  catch(e){if(e&&e.code==='declined')return;recNote.textContent='Could not save the video ('+((e&&e.code)||'error')+').';}});
const timeEl=document.getElementById('time');timeEl.addEventListener('input',()=>setTime(parseFloat(timeEl.value)));
const sheet=document.getElementById('sheet'),tg=document.getElementById('toggle');
tg.addEventListener('click',()=>{const open=sheet.hidden;sheet.hidden=!open;tg.setAttribute('aria-expanded',String(open));tg.textContent=open?'Hide':'Controls';});
if(window.innerWidth<640){sheet.hidden=true;tg.setAttribute('aria-expanded','false');tg.textContent='Controls';}

function resize(){const w=window.innerWidth,h=window.innerHeight;R.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?62:48;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);resize();

/* ================= SOUND (synthesised with Web Audio) ================= */
const soundCb=document.getElementById('L-sound');
let AC=null,A={},soundOn=false;
function mkBuf(brown){const n=AC.sampleRate*3,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){l=(l+.02*w)/1.02;d[i]=l*3.5;}else d[i]=w;}return b;}
function nsrc(buf){const s=AC.createBufferSource();s.buffer=buf;s.loop=true;s.start(0,Math.random()*2);return s;}
function bq(type,f,q){const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;if(q)b.Q.value=q;return b;}
function gn(v){const g=AC.createGain();g.gain.value=v;return g;}
function pan(v){if(!AC.createStereoPanner)return null;const p=AC.createStereoPanner();p.pan.value=v;return p;}
function initAudio(){
  AC=new (window.AudioContext||window.webkitAudioContext)();
  const brown=mkBuf(true),white=mkBuf(false);
  const comp=AC.createDynamicsCompressor();A.master=gn(0);A.master.connect(comp);comp.connect(AC.destination);A.dest=AC.createMediaStreamDestination();comp.connect(A.dest);
  A.muff=bq('lowpass',16000,.7);A.out=gn(1);A.out.connect(A.muff);A.muff.connect(A.master);
  const w=nsrc(brown),wf=bq('bandpass',380,.5);A.wind=gn(.4);w.connect(wf);wf.connect(A.wind);A.wind.connect(A.out);
  const r=nsrc(white),rf=bq('highpass',4800);A.leaf=gn(0);r.connect(rf);rf.connect(A.leaf);A.leaf.connect(A.out);
  A.cri=gn(0);[4300,4390].forEach((f,i)=>{const o=AC.createOscillator();o.frequency.value=f;const am=gn(.5),l=AC.createOscillator();l.frequency.value=i?19:21;const lg=gn(.5);l.connect(lg);lg.connect(am.gain);o.connect(am);am.connect(A.cri);o.start();l.start();});A.cri.connect(A.out);
  const wt=nsrc(white),wb=bq('bandpass',1300,.8);A.water=gn(0);wt.connect(wb);wb.connect(A.water);A.water.connect(A.out);
  const rt=nsrc(brown),rl=bq('lowpass',170);A.room=gn(0);rt.connect(rl);rl.connect(A.room);A.room.connect(A.master);
  A.cars=traffic.map(t=>{const n=nsrc(brown),nf=bq('bandpass',560,.8),o=AC.createOscillator();o.type='sawtooth';const f0=62+Math.random()*28;o.frequency.value=f0;const of=bq('lowpass',300),g=gn(0),p=pan(0);n.connect(nf);nf.connect(g);o.connect(of);of.connect(g);o.start();if(p){g.connect(p);p.connect(A.out);}else g.connect(A.out);return{g,p,o,nf,f0};});
  chirpLoop();tickLoop();
}
function chirp(){const p=pan(rnd(-1,1)),dst=AC.createGain();dst.gain.value=1;dst.connect(p||A.out);if(p)p.connect(A.out);
  const t0=AC.currentTime+.02,base=rnd(2300,4200),n=2+Math.floor(Math.random()*4);let s=t0;
  for(let i=0;i<n;i++){const o=AC.createOscillator();o.type='sine';o.frequency.setValueAtTime(base*rnd(.9,1.08),s);o.frequency.exponentialRampToValueAtTime(base*rnd(1.2,1.5),s+.07);
    const e=gn(0);e.gain.setValueAtTime(0,s);e.gain.linearRampToValueAtTime(.09*dayK+.001,s+.015);e.gain.exponentialRampToValueAtTime(.0005,s+.09);o.connect(e);e.connect(dst);o.start(s);o.stop(s+.11);s+=rnd(.09,.15);}}
function chirpLoop(){setTimeout(()=>{if(AC&&soundOn&&dayK>.2)chirp();chirpLoop();},rnd(900,3800));}
function tick(hi){const t=AC.currentTime,o=AC.createOscillator();o.type='square';o.frequency.value=hi?1500:1250;const e=gn(0),f=bq('bandpass',hi?2200:1800,3);e.gain.setValueAtTime(.0001,t);e.gain.linearRampToValueAtTime(.018,t+.002);e.gain.exponentialRampToValueAtTime(.0001,t+.03);o.connect(f);f.connect(e);e.connect(A.master);o.start(t);o.stop(t+.04);}
let tk=0;function tickLoop(){setTimeout(()=>{if(AC&&soundOn&&A.inside&&!A.base){tick(tk++%2);}tickLoop();},1000);}
const fwd=new T.Vector3();
function audioUpdate(){if(!AC||!soundOn)return;const t=AC.currentTime,p=camera.position,tm=performance.now()/1000;
  const inside=Math.abs(p.x)<6&&Math.abs(p.z)<4.6&&p.y<5.9&&p.y>-3.2,base=inside&&p.y<-.3;A.inside=inside;A.base=base;
  A.muff.frequency.setTargetAtTime(inside?(base?320:620):16000,t,.25);A.out.gain.setTargetAtTime(inside?(base?.3:.55):1,t,.25);A.room.gain.setTargetAtTime(inside?(base?.55:.3):0,t,.4);
  A.wind.gain.setTargetAtTime(.22+.14*Math.sin(tm*.31)+.08*Math.sin(tm*.83),t,.5);
  A.leaf.gain.setTargetAtTime((.012+.03*Math.max(0,Math.sin(tm*.47+1)))*(.4+.6*dayK),t,.4);
  A.cri.gain.setTargetAtTime(.03*nightK,t,.8);
  const dp=Math.hypot(p.x-9,p.z+9.5);A.water.gain.setTargetAtTime(.05*Math.max(0,1-dp/20)*(1+.35*Math.sin(tm*2.3)),t,.3);
  camera.getWorldDirection(fwd);fwd.y=0;fwd.normalize();
  traffic.forEach((tr,i)=>{const a=A.cars[i],dx=tr.x-p.x,dz=tr.z-p.z,dy=-p.y,d=Math.sqrt(dx*dx+dz*dz+dy*dy)+.1;
    const lvl=trafficCb.checked?Math.min(.5,3.2/Math.pow(1+d/7,1.7)):0;a.g.gain.setTargetAtTime(lvl*.4,t,.08);
    const vr=-tr.dir*tr.v*dx/d;a.o.frequency.setTargetAtTime(a.f0*(1+vr/110),t,.1);a.nf.frequency.setTargetAtTime(560*(1+vr/70),t,.1);
    if(a.p)a.p.pan.setTargetAtTime(Math.max(-1,Math.min(1,(-dx*fwd.z+dz*fwd.x)/d*1.3)),t,.1);});}
soundCb.addEventListener('change',()=>{if(soundCb.checked){if(!AC)initAudio();AC.resume();soundOn=true;A.master.gain.setTargetAtTime(.85,AC.currentTime,.4);}
  else if(AC){soundOn=false;A.master.gain.setTargetAtTime(0,AC.currentTime,.2);setTimeout(()=>{if(!soundOn)AC.suspend();},700);}});
document.addEventListener('visibilitychange',()=>{if(!AC)return;if(document.hidden)AC.suspend();else if(soundOn)AC.resume();});

/* ================= LOOP ================= */
const clock=new T.Clock();let tAcc=0;
function frame(){const dt=Math.min(clock.getDelta(),.05);tAcc+=dt;
  if(mr&&!recEl.hidden){const sc2=Math.floor((performance.now()-recT0)/1000);recEl.textContent='● Recording '+Math.floor(sc2/60)+':'+String(sc2%60).padStart(2,'0')+' · click to stop';}
  if(trafficCb.checked)traffic.forEach(t=>{t.x+=t.dir*t.v*dt;if(t.x>160)t.x=-160;if(t.x<-160)t.x=160;t.c.g.scale.setScalar(.001+Math.min(1,Math.max(0,(160-Math.abs(t.x))/25)));t.c.g.position.x=t.x;t.c.wheels.forEach(w=>w.rotation.z-=t.dir*t.v*dt/.34);});
  treeSway.forEach(s=>{s.o.rotation.z=Math.sin(tAcc*.7+s.ph)*s.a;s.o.rotation.x=Math.cos(tAcc*.6+s.ph)*s.a;});
  clouds.forEach(c=>{c.position.x+=dt*1.2;if(c.position.x>450)c.position.x=-450;});
  tx.water.offset.x+=dt*.01;tx.water.offset.y+=dt*.006;
  if(tween){tween.t=Math.min(1,tween.t+dt*(tour?tourSpeed:1)/1.7);const k=tween.t<.5?4*tween.t*tween.t*tween.t:1-Math.pow(-2*tween.t+2,3)/2;camera.position.lerpVectors(tween.p0,tween.p1,k);controls.target.lerpVectors(tween.t0,tween.t1,k);if(tween.t>=1)tween=null;}
  tourStep(dt);controls.autoRotate=orbitCb.checked;controls.autoRotateSpeed=tour?1.1*tourSpeed:.8;
  controls.update();audioUpdate();
  const p=camera.position;if(p.y<.3&&(Math.abs(p.x)>6.4||Math.abs(p.z)>4.9))p.y=.3;if(p.y<-2.7)p.y=-2.7;
  R.render(scene,camera);requestAnimationFrame(frame);}
cv.addEventListener('pointerdown',()=>{tween=null;});
setTime(15.5);applyLayers();
requestAnimationFrame(()=>{frame();setTimeout(()=>document.getElementById('load').classList.add('done'),150);});
window.__ready=true;
})();
