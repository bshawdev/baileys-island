const LOWDEV=(()=>{try{const ua=navigator.userAgent;return /Android|Silk|KF[A-Z]{2,4}/.test(ua)&&(navigator.hardwareConcurrency||8)<=4&&((navigator.deviceMemory||4)<=2||Math.max(screen.width,screen.height)<=1100)}catch(e){return false}})();
/* Bailey's Island — game code (v3)
   Sections: engine · textures · world · city life · player forms · systems · gameplay · missions · shop/builder · render */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const errBox=$('err');
window.addEventListener('error',e=>{errBox.style.display='block';errBox.textContent='Error: '+e.message+' @'+e.lineno});
const cv=$('c');
const R3=!!window.THREE;let render3=null,r3Resize=null,R3S=null;const glCanvas=R3?document.createElement('canvas'):cv;if(R3)glCanvas.width=glCanvas.height=2;
let gl=null;
try{gl=glCanvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'})}catch(e){}
if(!gl){document.querySelector('#start .card').innerHTML='<h2>Oh no!</h2><p>This browser can’t show 3D graphics. Try another browser or device.</p>';return}
const DTX=gl.getExtension('WEBGL_depth_texture')||gl.getExtension('WEBKIT_WEBGL_depth_texture');const GRADX=!!(gl.getExtension('OES_standard_derivatives')&&gl.getExtension('EXT_shader_texture_lod'));

/* =====================================================================
   ENGINE
   ===================================================================== */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const gauss=(x,z,cx,cz,s)=>{const dx=x-cx,dz=z-cz;return Math.exp(-(dx*dx+dz*dz)/(2*s*s))};
const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const angLerp=(a,b,t)=>{let d=((b-a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a+d*t};
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R=rng(20261127);
function m4(){const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m}
const TMP=new Float32Array(16);
function mul(o,a,b){for(let c=0;c<4;c++)for(let r=0;r<4;r++)TMP[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];o.set(TMP);return o}
function compose(o,px,py,pz,rx,ry,rz,sx,sy,sz){
 const cx=Math.cos(rx),snx=Math.sin(rx),cy=Math.cos(ry),sny=Math.sin(ry),cz=Math.cos(rz),snz=Math.sin(rz);
 const r00=cy*cz+sny*snx*snz,r01=-cy*snz+sny*snx*cz,r02=sny*cx,r10=cx*snz,r11=cx*cz,r12=-snx,r20=-sny*cz+cy*snx*snz,r21=sny*snz+cy*snx*cz,r22=cy*cx;
 o[0]=r00*sx;o[1]=r10*sx;o[2]=r20*sx;o[3]=0;o[4]=r01*sy;o[5]=r11*sy;o[6]=r21*sy;o[7]=0;
 o[8]=r02*sz;o[9]=r12*sz;o[10]=r22*sz;o[11]=0;o[12]=px;o[13]=py;o[14]=pz;o[15]=1;return o}
function persp(o,fy,a,n,f){const t=1/Math.tan(fy/2);o.fill(0);o[0]=t/a;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function ortho(o,h,n,f){o.fill(0);o[0]=1/h;o[5]=1/h;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o}
function lookAt(o,e,t){let zx=e[0]-t[0],zy=e[1]-t[1],zz=e[2]-t[2];let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
 let xx=zz,xy=0,xz=-zx;l=Math.hypot(xx,xz)||1;xx/=l;xz/=l;
 const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
 o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]);o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]);o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]);o[15]=1;return o}
const col=(hex,glow)=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255,glow||0];

function pushT(p,n,v,nn){for(let i=0;i<3;i++){p.push(v[i][0],v[i][1],v[i][2]);n.push(nn[i][0],nn[i][1],nn[i][2])}}
function nrm(v){const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]}
function boxP(){const p=[],n=[];
 for(const f of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const[nx,ny,nz]=f;const u=ny?[1,0,0]:[0,1,0];
  const v=[ny*u[2]-nz*u[1],nz*u[0]-nx*u[2],nx*u[1]-ny*u[0]];
  const q=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([a,b])=>[nx*.5+u[0]*a+v[0]*b,ny*.5+u[1]*a+v[1]*b,nz*.5+u[2]*a+v[2]*b]);
  pushT(p,n,[q[0],q[1],q[2]],[f,f,f]);pushT(p,n,[q[0],q[2],q[3]],[f,f,f])}
 return{p,n}}
function cylP(rt,rb,seg){const p=[],n=[],hy=.5,sl=rb-rt,U=[0,1,0],D=[0,-1,0];
 for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
  const A=[rb*c0,-hy,rb*s0],B=[rb*c1,-hy,rb*s1],C=[rt*c1,hy,rt*s1],E=[rt*c0,hy,rt*s0];
  const n0=nrm([c0,sl,s0]),n1=nrm([c1,sl,s1]);
  pushT(p,n,[A,B,C],[n0,n1,n1]);if(rt>0)pushT(p,n,[A,C,E],[n0,n1,n0]);
  if(rt>0)pushT(p,n,[[0,hy,0],E,C],[U,U,U]);if(rb>0)pushT(p,n,[[0,-hy,0],B,A],[D,D,D])}
 return{p,n}}
function sphP(ws,hs){const p=[],n=[];const pt=(i,j)=>{const th=j/hs*Math.PI,ph=i/ws*Math.PI*2;return[Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)]};
 for(let j=0;j<hs;j++)for(let i=0;i<ws;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);pushT(p,n,[a,b,c],[a,b,c]);pushT(p,n,[a,c,d],[a,c,d])}
 return{p,n}}
function torP(r,seg,ts){const p=[],n=[];const pt=(i,j)=>{const u=i/seg*Math.PI*2,v=j/ts*Math.PI*2,cu=Math.cos(u),su=Math.sin(u),cv2=Math.cos(v);
  return{p:[(1+r*cv2)*cu,(1+r*cv2)*su,r*Math.sin(v)],n:[cv2*cu,cv2*su,Math.sin(v)]}};
 for(let i=0;i<seg;i++)for(let j=0;j<ts;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);pushT(p,n,[a.p,b.p,c.p],[a.n,b.n,c.n]);pushT(p,n,[a.p,c.p,d.p],[a.n,c.n,d.n])}
 return{p,n}}
const BOX=boxP(),CYL=cylP(1,1,14),CYL7=cylP(1,1,7),CYL20=cylP(1,1,20),CONE=cylP(0,1,10),CONE7=cylP(0,1,7),SPH=sphP(16,10),SPHL=sphP(8,5),SPHM=sphP(11,7),OCT=sphP(4,2),
 TOR=torP(.11,32,8),TORF=torP(.2,28,8),TORZ=torP(.06,40,6),TORT=torP(.022,96,6);
// rounded box (one-segment bevel, smooth normals) in absolute units
const RBC={};
function RB(w,h,d,r){const k=w+','+h+','+d+','+r;if(RBC[k])return RBC[k];const H3=[w/2,h/2,d/2];r=Math.min(r,H3[0]*.9,H3[1]*.9,H3[2]*.9);const p=[],n=[];
 const proj=v=>{const q=[0,1,2].map(i=>clamp(v[i],-H3[i]+r,H3[i]-r)),dd=[v[0]-q[0],v[1]-q[1],v[2]-q[2]],l=Math.hypot(dd[0],dd[1],dd[2])||1,nn=[dd[0]/l,dd[1]/l,dd[2]/l];return[[q[0]+nn[0]*r,q[1]+nn[1]*r,q[2]+nn[2]*r],nn]};
 for(let a=0;a<3;a++)for(const sg of [-1,1]){const b=(a+1)%3,c=(a+2)%3,gb=[-H3[b],-H3[b]+r,H3[b]-r,H3[b]],gc=[-H3[c],-H3[c]+r,H3[c]-r,H3[c]];
  const V=(i,j)=>{const v=[0,0,0];v[a]=sg*H3[a];v[b]=gb[i];v[c]=gc[j];return proj(v)};
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){const A=V(i,j),B=V(i+1,j),C=V(i+1,j+1),D=V(i,j+1);pushT(p,n,[A[0],B[0],C[0]],[A[1],B[1],C[1]]);pushT(p,n,[A[0],C[0],D[0]],[A[1],C[1],D[1]])}}
 return RBC[k]={p,n,half:H3}}
// tapered box: bottom wb x db, top wt x dt (top shifted by off along z)
function TBX(wb,wt,db,dt,h,off){const p=[],n=[],y0=-h/2,y1=h/2;const B=[[-wb/2,y0,-db/2],[wb/2,y0,-db/2],[wb/2,y0,db/2],[-wb/2,y0,db/2]],Tp=[[-wt/2,y1,off-dt/2],[wt/2,y1,off-dt/2],[wt/2,y1,off+dt/2],[-wt/2,y1,off+dt/2]];
 const quad=(a,b,c,d)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let nn=nrm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
  const cx=(a[0]+c[0])/2,cy=(a[1]+c[1])/2,cz=(a[2]+c[2])/2-off/2;if(nn[0]*cx+nn[1]*cy+nn[2]*cz<0)nn=[-nn[0],-nn[1],-nn[2]];pushT(p,n,[a,b,c],[nn,nn,nn]);pushT(p,n,[a,c,d],[nn,nn,nn])};
 quad(B[0],B[1],B[2],B[3]);quad(Tp[0],Tp[1],Tp[2],Tp[3]);for(let i=0;i<4;i++){const j=(i+1)%4;quad(B[i],B[j],Tp[j],Tp[i])}
 return{p,n,half:[wb/2,h/2,db/2]}}
// gable roof prism: width w (x), height h, length d (z)
function GBL(w,h,d,ov){ov=ov||0;const p=[],n=[],x=w/2+ov,z=d/2+ov;const A=[-x,0,-z],B=[x,0,-z],C=[x,0,z],D=[-x,0,z],E=[0,h,-z],Fp=[0,h,z];
 const sl=nrm([h,x,0]),sr=nrm([-h,x,0]);sr[0]=-sr[0];const nl=nrm([-h,x,0]),nr=nrm([h,x,0]);
 pushT(p,n,[A,D,Fp],[nl,nl,nl]);pushT(p,n,[A,Fp,E],[nl,nl,nl]);pushT(p,n,[B,E,Fp],[nr,nr,nr]);pushT(p,n,[B,Fp,C],[nr,nr,nr]);
 const f=[0,0,1],bk=[0,0,-1],dn=[0,-1,0];pushT(p,n,[D,C,Fp],[f,f,f]);pushT(p,n,[A,E,B],[bk,bk,bk]);pushT(p,n,[A,B,C],[dn,dn,dn]);pushT(p,n,[A,C,D],[dn,dn,dn]);
 return{p,n,half:[x,h/2,z]}}
const Z3=[0,0,0],O3=[1,1,1],NOO={};
const TM=new Float32Array(16);
const FL=12; // floats per vertex: pos3 nor3 col4(rgb + tile*2+glow) uv2
// texture tiles
const T={plain:0,plaster:1,brick:2,store:3,gravel:4,asphalt:5,walk:6,grass:7,wood:8,glass:9,tire:10,leaf:11,concrete:12,rooftile:13,metal:14,curtain:15,carside:16,carfront:17,carrear:18,siding:19,panel:21,dirt:23};
const PANEL={t:T.panel,r:.9};
class GB{constructor(dt){this.a=[];this.dt=dt||null;this.pieces=null;this.cur=null;this.stk=[]}
 rec(s0,x,z,r){const q={s:s0,e:this.a.length,x,z,r,g:this.cur,alive:true,c:null};this.pieces.push(q);if(this.cur)this.cur.pieces.push(q)}
 add(pr,c,pos,scl,rot,o){const s0=this.a.length;o=o||this.dt||NOO;if(this.oy&&pos)pos=[pos[0],pos[1]+this.oy,pos[2]];const p=pos||Z3,s=scl||O3,r=rot||Z3;compose(TM,p[0],p[1],p[2],r[0],r[1],r[2],s[0],s[1],s[2]);
  const glow=c?c[3]:0;let tile=o.t||0;if(glow>.5&&!o.keep)tile=0;const A=tile*2+Math.min(glow,1);
  let ru=1,rv=1;if(o.r){if(Array.isArray(o.r)){ru=o.r[0];rv=o.r[1]}else ru=rv=o.r}const ctr=!!o.ctr,cfn=o.f;
  const m=TM,P=pr.p,N=pr.n,a=this.a,i0=1/(s[0]*s[0]),i1=1/(s[1]*s[1]),i2=1/(s[2]*s[2]),hf=pr.half||[.5,.5,.5];
  for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2],lx=N[i],ly=N[i+1],lz=N[i+2],nx=lx*i0,ny=ly*i1,nz=lz*i2;
   const wx=m[0]*nx+m[4]*ny+m[8]*nz,wy=m[1]*nx+m[5]*ny+m[9]*nz,wz=m[2]*nx+m[6]*ny+m[10]*nz,l=Math.hypot(wx,wy,wz)||1;
   const ax=Math.abs(lx),ay=Math.abs(ly),az=Math.abs(lz);let u,v;
   if(ax>=ay&&ax>=az){u=z*s[2];v=y*s[1];if(!ctr){u+=s[2]*hf[2];v+=s[1]*hf[1]}}else if(ay>=az){u=x*s[0];v=z*s[2];if(!ctr){u+=s[0]*hf[0];v+=s[2]*hf[2]}}else{u=x*s[0];v=y*s[1];if(!ctr){u+=s[0]*hf[0];v+=s[1]*hf[1]}}
   if(ctr){u=u/ru+.5;v=v/rv+.5}else{u/=ru;v/=rv}
   const c2=cfn?cfn(x,y,z):c;
   let qx=wx/l,qy=wy/l,qz=wz/l;if(!(Math.abs(qx)+Math.abs(qy)+Math.abs(qz)>1e-6)||qx!==qx||qy!==qy||qz!==qz){qx=0;qy=1;qz=0}
   a.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14],qx,qy,qz,c2[0],c2[1],c2[2],cfn?c2[3]:A,u||0,v||0)}
  if(this.pieces){const hx=pr.half?pr.half[0]:(pr===BOX?.5:1),hz=pr.half?pr.half[2]:(pr===BOX?.5:1);this.rec(s0,p[0],p[2],Math.max(s[0]*hx,s[2]*hz))}
  return this}
 tri(A,B,C,c,uv,tile){const s0=this.a.length;this.tri0(A,B,C,c,uv,tile);if(this.pieces)this.rec(s0,(A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3,1.4)}
 tri0(A,B,C,c,uv,tile){let ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];
  let n=nrm([uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]);if(n[1]<0)n=[-n[0],-n[1],-n[2]];const al=(tile||0)*2+(c[3]||0);
  [A,B,C].forEach((V,i)=>this.a.push(V[0],V[1],V[2],n[0],n[1],n[2],c[0],c[1],c[2],al,uv?uv[i][0]:0,uv?uv[i][1]:0))}
}
/* ---------- Kenney models (CC0, kenney.nl): decoded once, baked into the same vertex format ---------- */
const KM=(()=>{const b=window.KM_BIN;if(!b)return null;try{const dv=new DataView(b);if(dv.getUint32(0,true)!==0x31304d4b)return null;const n=dv.getUint16(4,true),M={},td=new TextDecoder();let o=6;
 for(let k=0;k<n;k++){const ln=dv.getUint8(o);o++;const name=td.decode(new Uint8Array(b,o,ln));o+=ln;
  const nv=dv.getUint32(o,true),nt=dv.getUint32(o+4,true),ng=dv.getUint32(o+8,true),np=dv.getUint16(o+12,true),qs=dv.getFloat32(o+14,true);o+=18;
  const P=new Float32Array(nv*3),mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<nv*3;i++){const v=dv.getInt16(o+i*2,true)*qs;P[i]=v;const a=i%3;if(v<mn[a])mn[a]=v;if(v>mx[a])mx[a]=v}o+=nv*6;
  const pal=new Uint8Array(b.slice(o,o+np*3));o+=np*3;const ci=new Uint8Array(b.slice(o,o+nv));o+=nv;const tr=new Uint8Array(b.slice(o,o+nv));o+=nv;
  const UV=new Float32Array(ng*2);for(let i=0;i<ng*2;i++)UV[i]=dv.getInt16(o+i*2,true)/4000;o+=ng*4;
  const I=new Uint16Array(nt*3);for(let i=0;i<nt*3;i++)I[i]=dv.getUint16(o+i*2,true);o+=nt*6;
  const ref=[0,0,0,0];for(let i=0;i<nv;i++){const r=tr[i]>>5;if(r===1||r===3){const c=ci[i]*3,l=(pal[c]*.3+pal[c+1]*.59+pal[c+2]*.11)/255;ref[r]+=l;ref[r-1]++}}
  M[name]={P,pal,ci,tr,UV,I,nv,nt,g0:nv-ng,min:mn,max:mx,rl:ref[0]?ref[1]/ref[0]:1,pl:ref[2]?ref[3]/ref[2]:1}}
 return M}catch(e){console.warn('models off',e);return null}})();
const kon=k=>!!KM&&!(location.hash||'').includes('no'+k);
const hsh=(x,z)=>{const s=Math.sin(x*12.9898+z*78.233)*43758.5453;return s-Math.floor(s)};
const NULLGB={add(){return this},tri(){},tri0(){}};
// o: {tint:[r,g,b] walls, roof:[r,g,b], paint:[r,g,b], mir:bool, uo:number}
function addKM(g,name,x,y,z,yaw,s,o){const m=KM&&KM[name];if(!m)return false;o=o||NOO;if(g.oy)y+=g.oy;
 const c=Math.cos(yaw),sn=Math.sin(yaw),P=m.P,I=m.I,pal=m.pal,ci=m.ci,tr=m.tr,UV=m.UV,g0=m.g0,a=g.a,s0=a.length,mir=o.mir?-1:1,us=s/3.2,uo=o.uo||0;
 const tint=o.tint,roof=o.roof,paint=o.paint,W=[0,0,0,0,0,0,0,0,0];
 for(let t=0;t<m.nt;t++){let i0=I[t*3],i1=I[t*3+1],i2=I[t*3+2];if(mir<0){const q=i1;i1=i2;i2=q}const ids=[i0,i1,i2];
  for(let k=0;k<3;k++){const i=ids[k]*3,lx=P[i]*mir*s,ly=P[i+1]*s,lz=P[i+2]*s;W[k*3]=x+lx*c+lz*sn;W[k*3+1]=y+ly;W[k*3+2]=z-lx*sn+lz*c}
  const ux=W[3]-W[0],uy=W[4]-W[1],uz=W[5]-W[2],vx=W[6]-W[0],vy=W[7]-W[1],vz=W[8]-W[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  for(let k=0;k<3;k++){const v=ids[k],q=ci[v]*3,f=tr[v],tile=f&31,role=f>>5;let r=pal[q]/255,gg=pal[q+1]/255,bb=pal[q+2]/255;
   if(role===2&&tint){r*=tint[0];gg*=tint[1];bb*=tint[2]}
   else if(role===1&&roof){const L=(r*.3+gg*.59+bb*.11)/m.rl;r=roof[0]*L;gg=roof[1]*L;bb=roof[2]*L}
   else if(role===3&&paint){const L=(r*.3+gg*.59+bb*.11)/m.pl;r=Math.min(1,paint[0]*L);gg=Math.min(1,paint[1]*L);bb=Math.min(1,paint[2]*L)}
   let u=0,w=0;if(tile===24&&v>=g0){u=UV[(v-g0)*2]*us+uo;w=UV[(v-g0)*2+1]*us}
   a.push(W[k*3],W[k*3+1],W[k*3+2],nx,ny,nz,r,gg,bb,tile*2,u,w)}}
 if(g.pieces){const ex=Math.max(m.max[0]-m.min[0],m.max[2]-m.min[2])*s*.5;g.rec(s0,x,z,ex)}return true}
// fit a model into a w x d lot (world axes), front facing yaw; returns {s,top,bx}
function kPlace(g,name,cx,cz,y,w,d,yaw,o,fit){const m=KM[name],q=Math.round(yaw/(Math.PI/2))&1,ex=(q?m.max[2]-m.min[2]:m.max[0]-m.min[0]),ez=(q?m.max[0]-m.min[0]:m.max[2]-m.min[2]);
 const s=(fit||.94)*Math.min(w/ex,d/ez),mx=(m.min[0]+m.max[0])/2*s,mz=(m.min[2]+m.max[2])/2*s,c=Math.cos(yaw),sn=Math.sin(yaw);
 const x=cx-(mx*c+mz*sn),z=cz-(-mx*sn+mz*c);addKM(g,name,x,y,z,yaw,s,o);return{s,top:y+m.max[1]*s,w:ex*s,d:ez*s}}
const c3=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function prog(vs,fs,attrs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));
 attrs.forEach((a,i)=>{if(a)gl.bindAttribLocation(p,i,a)});gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const nm=gl.getActiveUniform(p,i).name;u[nm]=gl.getUniformLocation(p,nm)}return{p,u}}
const PREC='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const FOGF=`float fogf(float d){float f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.);return f*f*(3.-2.*f);}`;
const MORPHG=`uniform vec4 uMo;uniform vec4 uMc;varying float vMg;
vec3 mrY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
float morphW(inout vec3 w,inout vec3 n){if(abs(uMo.x)<.001)return 0.;
 vec3 d=w-uMc.xyz;float ca=cos(uMo.z),sa=sin(uMo.z);vec3 ax=vec3(ca,0.,sa),pp=vec3(-sa,0.,ca);
 float a=dot(d,ax),sd=dot(d,pp),h=d.y,th=uMo.x*uMo.w*clamp(sd/max(uMo.y,.2),-1.,1.)*1.25,c=cos(th),sn=sin(th);
 d=ax*a+pp*(sd*c-h*sn)+vec3(0.,sd*sn+h*c,0.);float ns=dot(n,pp),na=dot(n,ax),nh=n.y;n=ax*na+pp*(ns*c-nh*sn)+vec3(0.,ns*sn+nh*c,0.);
 w=uMc.xyz+d;return abs(uMo.x)*.55*exp(-sd*sd*6.);}`;
const MAIN=prog(`attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute vec2 aU;uniform mat4 uVP,uM,uL;uniform vec3 uCam;
varying vec3 vC;varying vec3 vN;varying float vD;varying vec2 vU;varying float vT;varying float vG;varying vec4 vS;varying vec3 vV;
${MORPHG}
void main(){vec4 w=uM*vec4(aP,1.);vec3 mw=w.xyz,mn=mat3(uM)*aN;vMg=morphW(mw,mn);w.xyz=mw;vN=mn;vC=aC.rgb;float t=floor(aC.a*.5+.001);vT=t;vG=aC.a-t*2.;vU=aU;vV=uCam-w.xyz;vD=length(vV);vS=uL*w;gl_Position=uVP*w;}`,
(GRADX?'#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n#define HASGRAD 1\n':'')+PREC+`varying vec3 vC;varying vec3 vN;varying float vD;varying vec2 vU;varying float vT;varying float vG;varying vec4 vS;varying vec3 vV;varying float vMg;
uniform sampler2D uAt,uAv,uSh;
vec4 atl(vec2 tl,vec2 uv){vec2 lc=vec2(fract(uv.x),1.-fract(uv.y))*.94+.03;
#ifdef HASGRAD
vec2 g=vec2(uv.x,-uv.y)*(.94/5.);vec2 dx=dFdx(g),dy=dFdy(g);float r=max(length(dx),length(dy))*1600.;float k=r>8.?8./r:1.;return texture2DGradEXT(uAt,(tl+lc)/5.,dx*k,dy*k);
#else
return texture2D(uAt,(tl+lc)/5.);
#endif
}
uniform vec3 uSun,uFog,uSunC,uAmbS,uAmbG,uCamF;uniform vec4 uPL;uniform vec2 uFogR;uniform float uAlpha,uShOn,uShPx,uNight;${FOGF}
float hs2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs2(i),hs2(i+vec2(1.,0.)),f.x),mix(hs2(i+vec2(0.,1.)),hs2(i+vec2(1.,1.)),f.x),f.y);}

float shad(float ndl){if(uShOn<.5)return 1.;vec3 p=vS.xyz/vS.w*.5+.5;if(p.x<.003||p.x>.997||p.y<.003||p.y>.997||p.z>.999)return 1.;
 float b=.0007+.0016*(1.-clamp(ndl,0.,1.)),s=0.;float o=uShPx*.8;
 s+=step(p.z-b,texture2D(uSh,p.xy+vec2(-o,-o)).r);s+=step(p.z-b,texture2D(uSh,p.xy+vec2(o,-o)).r);s+=step(p.z-b,texture2D(uSh,p.xy+vec2(-o,o)).r);s+=step(p.z-b,texture2D(uSh,p.xy+vec2(o,o)).r);
 float e=smoothstep(.8,1.,max(abs(p.x-.5),abs(p.y-.5))*2.);return mix(s*.25,1.,e);}
void main(){float t=floor(vT+.5);vec2 tl=vec2(mod(t,5.),floor(t/5.+.001));
 vec4 raw=atl(tl,vU);vec3 wp=uCamF-vV;
 float isGd=step(3.5,t)*step(t,7.5)+step(11.5,t)*step(t,12.5)+step(22.5,t)*step(t,23.5),isBl=isGd*(1.-step(5.5,t)*step(t,6.5));
 vec2 u2=vec2(-vU.y,vU.x)*.61+vec2(.37,.71);vec4 r2=atl(tl,u2);raw=mix(raw,r2,isBl*smoothstep(.3,.7,vnz(wp.xz*.08+3.1)));
 vec4 av=texture2D(uAv,(tl+.5)/5.);vec4 tx=mix(raw,av,smoothstep(70.,260.,vD));
 vec3 base=tx.rgb*mix(vec3(1.),vC,tx.a);float mn=vnz(wp.xz*.016)*.6+vnz(wp.xz*.07)*.4;base*=mix(vec3(1.),mix(vec3(.84,.87,.8),vec3(1.12,1.1,1.04),mn),isGd);vec3 n=normalize(vN);float ndl=dot(n,uSun);
 float sh=shad(ndl);float dif=smoothstep(-.02,.5,ndl)*sh;vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5);
 vec3 lit=base*(amb+uSunC*dif);if(uPL.w>.01){vec3 pl=uPL.xyz-wp;float pd=length(pl);lit+=base*vec3(.78,.88,1.)*uPL.w*(.35+.65*max(dot(n,pl/pd),0.))/(1.+pd*pd*.025)*(1.-smoothstep(14.,26.,pd));}
 vec3 v=normalize(vV);float fr=pow(1.-clamp(dot(n,v),0.,1.),4.);
 float isG=step(8.5,t)*step(t,9.5)+step(14.5,t)*step(t,15.5)*(1.-raw.a)+step(.5,t)*step(t,3.5)*(1.-raw.a)+step(19.5,t)*step(t,20.5)+step(23.5,t);
 float isC=step(15.5,t)*step(t,18.5)+step(20.5,t)*step(t,22.5)+step(13.5,t)*step(t,14.5);
 float k=mix(.05,.85,isG);k=mix(k,.5,isC);float shn=mix(14.,110.,isG);shn=mix(shn,60.,isC);
 lit+=uSunC*pow(max(dot(n,normalize(v+uSun)),0.),shn)*k*sh*step(0.,ndl)*(1.-uNight*.8);
 lit=mix(lit,uAmbS*1.25,fr*(isG*.55+isC*.3)*(1.-smoothstep(200.,600.,vD)));float em=vG*(vG<.5?(1.-uNight*.75):1.);vec3 c=mix(lit,base*1.04,em);
 float cur=step(14.5,t)*step(t,15.5),isF=step(.5,t)*step(t,3.5)+cur;
 vec2 cell=floor(vU*(1.+cur*2.));float hs=fract(sin(dot(cell+vec2(t*7.13,t*3.1),vec2(12.9898,78.233)))*43758.5453);
 float on=max(step(2.5,t)*step(t,3.5),step(.5,hs));c+=mix(vec3(1.,.8,.55),vec3(.55,.78,1.),step(.62,hs)*(1.-step(2.5,t)*step(t,3.5)))*uNight*(isF*(1.-raw.a)*on*.7+step(23.5,t)*step(.6,hs)*1.);
 c=mix(c,base*1.7,uNight*step(16.5,t)*step(t,18.5)*(1.-raw.a));
 gl_FragColor=vec4(mix(c,uFog,fogf(vD)),uAlpha);}`,['aP','aN','aC','aU']);
const SHP=prog(`attribute vec3 aP;uniform mat4 uL,uM;void main(){gl_Position=uL*uM*vec4(aP,1.);}`,`precision mediump float;void main(){gl_FragColor=vec4(1.);}`,['aP']);
const TEXP=prog(`attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;uniform mat4 uVP,uM;uniform vec3 uCam;varying vec2 vU;varying vec3 vN;varying float vD;
void main(){vec4 w=uM*vec4(aP,1.);vN=mat3(uM)*aN;vU=aU;vD=distance(w.xyz,uCam);gl_Position=uVP*w;}`,
`precision mediump float;varying vec2 vU;varying vec3 vN;varying float vD;uniform sampler2D uTex;uniform vec3 uSun,uFog;uniform vec2 uFogR;uniform float uNight;${FOGF}
void main(){vec4 t=texture2D(uTex,vU);if(t.a<.5)discard;float d=abs(dot(normalize(vN),uSun));gl_FragColor=vec4(mix(t.rgb*(.82+.28*d)*(1.-uNight*.5),uFog,fogf(vD)),1.);}`,['aP','aN',null,'aU']);
function waterNormalData(){if(waterNormalData.d)return waterNormalData.d;const N=256,d=new Uint8Array(N*N*4),W=[],F=[];let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
 for(let i=0;i<46;i++){let kx,ky;do{kx=Math.round((rnd()-.5)*36);ky=Math.round((rnd()-.5)*36)}while(kx*kx+ky*ky<4);const k=Math.hypot(kx,ky);W.push([kx,ky,.9/Math.pow(k,1.25),rnd()*6.283])}
 for(let i=0;i<22;i++){let kx,ky;do{kx=Math.round((rnd()-.5)*24);ky=Math.round((rnd()-.5)*24)}while(kx*kx+ky*ky<2);F.push([kx,ky,1/Math.hypot(kx,ky),rnd()*6.283])}
 const T=6.283185/N;let mn=9,mx=-9;const fv=new Float32Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let gx=0,gy=0,f=0;for(const[kx,ky,a,ph]of W){const c=Math.cos((kx*x+ky*y)*T+ph)*a;gx+=c*kx;gy+=c*ky}for(const[kx,ky,a,ph]of F)f+=Math.sin((kx*x+ky*y)*T+ph)*a;
  const sc=.055,nx=-gx*sc,ny=-gy*sc,l=Math.hypot(nx,ny,1),i=(y*N+x)*4;d[i]=(nx/l*.5+.5)*255;d[i+1]=(ny/l*.5+.5)*255;d[i+2]=(1/l*.5+.5)*255;fv[y*N+x]=f;if(f<mn)mn=f;if(f>mx)mx=f}
 for(let i=0;i<N*N;i++)d[i*4+3]=(fv[i]-mn)/(mx-mn)*255;return waterNormalData.d=d}
let wnGL=null;function wnTexGL(){if(wnGL)return wnGL;wnGL=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,wnGL);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,waterNormalData());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);return wnGL}
const WATERP=prog(`attribute vec3 aP;uniform mat4 uVP;varying vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1.);}`,
PREC+`varying vec3 vW;uniform vec3 uCam,uSun,uFog,uDeep,uSkyC,uSpecC,uTop,uHor;uniform vec2 uFogR;uniform float uT,uDay;uniform sampler2D uHm,uNm;${FOGF}
vec3 wnrm(vec2 p,float t,float fine){vec3 a=texture2D(uNm,p*.021+vec2(t*.011,t*.007)).xyz*2.-1.,b=texture2D(uNm,p*.057+vec2(-t*.019,t*.014)).xyz*2.-1.,c=texture2D(uNm,p*.0042+vec2(t*.0021,-t*.0016)).xyz*2.-1.,d=texture2D(uNm,p*.15+vec2(t*.031,t*.026)).xyz*2.-1.;
 vec2 g=a.xy*.55+b.xy*.38*mix(.35,1.,fine)+c.xy*.8+d.xy*.22*fine;return normalize(vec3(-g.x,1.25,-g.y));}
vec4 wshade(vec2 p,vec3 n,vec3 v,float dep,float vd,float fine){float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 rv=reflect(-v,n);vec3 skyR=mix(uHor,uTop,smoothstep(0.,.5,rv.y));
 float sp=pow(max(dot(rv,uSun),0.),380.)*3.2+pow(max(dot(rv,uSun),0.),34.)*.16;
 vec3 deep=uDeep*.85,shal=mix(uDeep*1.5,vec3(.07,.58,.6),uDay),mid=mix(uDeep*1.2,vec3(.03,.36,.48),uDay);vec3 wc=mix(shal,mid,smoothstep(.2,3.5,dep));wc=mix(wc,deep,smoothstep(3.,14.,dep));
 float crest=clamp(1.-n.y,0.,1.);wc+=vec3(.02,.2,.17)*pow(crest*6.,1.6)*uDay*.35;
 vec3 c=mix(wc,mix(uSkyC,skyR,.8),clamp(fr*1.05,0.,.92))+sp*uSpecC;
 float fn=texture2D(uNm,p*.034+vec2(uT*.006,-uT*.004)).a,fn2=texture2D(uNm,p*.11-vec2(uT*.01,uT*.012)).a;
 float band=.5+.5*sin(dep*4.2-uT*1.7+fn*5.);float foam=smoothstep(1.7,.05,dep+(fn-.5)*1.1)*mix(.55,1.,band)*smoothstep(.35,.62,fn2*.6+fn*.5);
 foam+=smoothstep(.83,.96,fn*.6+fn2*.55)*.25*fine*smoothstep(4.,12.,dep);c=mix(c,vec3(.95,.98,1.)*(uDay*.78+.22),clamp(foam,0.,1.)*.9);
 float al=mix(.42,.93,smoothstep(.2,5.5,dep))+fr*.12+sp*.15+foam*.55;return vec4(c,min(al,1.));}

void main(){vec2 p=vW.xz;float vd=distance(uCam,vW),fine=1.-smoothstep(30.,220.,vd);vec3 n=wnrm(p,uT,fine);vec3 v=normalize(uCam-vW);
float h=texture2D(uHm,(p+1000.)/2000.).r*32.-12.,dep=max(-h,0.);vec4 r=wshade(p,n,v,dep,vd,fine);
gl_FragColor=vec4(mix(r.rgb,uFog,fogf(vd)),r.a);}`,['aP']);
const SKY=prog(`attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,.9999,1.);}`,
PREC+`varying vec2 vP;uniform vec3 uTop,uHor,uR,uU,uF,uSunD,uSunC,uMoonD;uniform vec2 uTan;uniform float uNight,uSet;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
vec3 ors(vec3 d,vec3 sd,vec3 col){float q=length(d-sd);return col*(smoothstep(.0048,.0016,q)+exp(-q*q/.00016)*.32);}

void main(){vec3 d=normalize(uF+vP.x*uTan.x*uR+vP.y*uTan.y*uU);float y=d.y;
 vec3 c=mix(uHor,uTop,smoothstep(0.,.55,y));c=mix(c,uHor*.85,smoothstep(0.,-.25,y));
 float s=max(dot(d,uSunD),0.);c+=vec3(1.,.5,.22)*pow(s,5.)*.5*uSet;c+=vec3(1.,.95,.85)*(pow(s,300.)*1.1+smoothstep(.9992,.9995,s)*1.6)*(1.-uNight*.95);
 float m=max(dot(d,uMoonD),0.);c+=vec3(.92,.94,1.)*(smoothstep(.9989,.9992,m)*.95+pow(m,60.)*.1)*uNight;
 float st=step(.9963,hs(floor(d*240.)))*smoothstep(.02,.25,y)*uNight;c+=vec3(st)*(.28+.26*hs(floor(d*240.)+1.));
 c+=(ors(d,vec3(0.51358,0.49332,-0.70205),vec3(1.0,0.62,0.38)*0.832)+ors(d,vec3(0.70988,0.24182,-0.66151),vec3(0.74,0.84,1.0)*0.880)+ors(d,vec3(0.61708,0.47824,-0.62489),vec3(0.82,0.88,1.0)*0.650)+ors(d,vec3(0.60952,0.21764,-0.76231),vec3(0.82,0.88,1.0)*0.587)+ors(d,vec3(0.60678,0.34713,-0.71506),vec3(0.82,0.88,1.0)*0.631)+ors(d,vec3(0.61876,0.35928,-0.69860),vec3(0.84,0.9,1.0)*0.643)+ors(d,vec3(0.62856,0.37383,-0.68203),vec3(0.84,0.9,1.0)*0.561))*uNight*smoothstep(.0,.12,y);
 gl_FragColor=vec4(c,1.);}`,['aP']);
const POOL=prog(`attribute vec3 aP;attribute float aA;uniform mat4 uVP,uM;varying float vA;void main(){vA=aA;gl_Position=uVP*uM*vec4(aP,1.);}`,
`precision mediump float;varying float vA;uniform vec3 uCol;uniform float uI;void main(){gl_FragColor=vec4(uCol*vA*vA*uI,1.);}`,['aP','aA']);
const BLUR=prog(`attribute vec2 aP;varying vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`,
`precision mediump float;varying vec2 vU;uniform sampler2D uC;uniform vec2 uPx;uniform float uThr;
vec3 bp(vec2 o){vec3 c=texture2D(uC,vU+o*uPx).rgb;return max(c-uThr,0.);}
void main(){vec3 s=bp(vec2(0.))*.2;for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a));s+=bp(d*3.)*.06+bp(d*7.)*.04;}gl_FragColor=vec4(s*1.6,1.);}`,['aP']);
const PTS=prog(`attribute vec3 aP;attribute vec4 aC;attribute float aS;uniform mat4 uVP;uniform float uScale;varying vec4 vC;
void main(){gl_Position=uVP*vec4(aP,1.);gl_PointSize=clamp(aS*uScale/gl_Position.w,1.,72.);vC=aC;}`,
`precision mediump float;varying vec4 vC;void main(){vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;gl_FragColor=vC;}`,['aP',null,'aC','aS']);
const POST=prog(`attribute vec2 aP;varying vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`,
PREC+`varying vec2 vU;uniform sampler2D uC,uDp,uBl;uniform vec2 uPx,uNF;uniform float uInk,uBloom;
float lin(float d){float n=uNF.x,f=uNF.y;return 2.*n*f/(f+n-(2.*d-1.)*(f-n));}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 tx(vec2 o){return texture2D(uC,vU+o*uPx).rgb;}
void main(){vec3 cM=tx(vec2(0.)),cNW=tx(vec2(-1.,1.)),cNE=tx(vec2(1.,1.)),cSW=tx(vec2(-1.,-1.)),cSE=tx(vec2(1.,-1.));
 float lM=lum(cM),lNW=lum(cNW),lNE=lum(cNE),lSW=lum(cSW),lSE=lum(cSE);float mn=min(lM,min(min(lNW,lNE),min(lSW,lSE))),mx=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));float red=max((lNW+lNE+lSW+lSE)*.03125,.0078125);float rc=1./(min(abs(dir.x),abs(dir.y))+red);
 dir=clamp(dir*rc,-8.,8.);vec3 A=.5*(tx(dir*(-1./6.))+tx(dir*(1./6.)));vec3 B=A*.5+.25*(tx(dir*-.5)+tx(dir*.5));float lB=lum(B);
 vec3 c=(lB<mn||lB>mx)?A:B;
 c+=texture2D(uBl,vU).rgb*uBloom;
 vec3 e=c*1.18;vec3 ac=clamp((e*(2.51*e+.03))/(e*(2.43*e+.59)+.14),0.,1.);c=mix(c,ac,.65);
 float L=lum(c);c=mix(vec3(L),c,1.1)*vec3(1.02,1.,.98);
 vec2 q=vU-.5;c*=1.-dot(q,q)*.38;
 float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*.008;
 gl_FragColor=vec4(c,1.);}`,['aP']);
const BUFSRC=new WeakMap(),TEXCANVAS=new WeakMap();
function upload(arr){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);const f=arr instanceof Float32Array?arr:new Float32Array(arr);if(R3){BUFSRC.set(b,f);gl.bufferData(gl.ARRAY_BUFFER,4,gl.STATIC_DRAW)}else gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);return b}
let KEEPSRC=false;function meshOf(g){const f=new Float32Array(g.a);return{buf:upload(f),count:g.a.length/FL,src:KEEPSRC?f:null}}
function build(fn,dt){const g=new GB(dt);fn(g);return meshOf(g)}
function texOf(canvas,repeat){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 const w=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
const TEXS=[];
function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=texOf(c,repeat);TEXCANVAS.set(t,c);TEXS.push({t,c,draw});return t}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{for(const e of TEXS){const x=e.c.getContext('2d');x.clearRect(0,0,e.c.width,e.c.height);e.draw(x,e.c.width,e.c.height);
 gl.bindTexture(gl.TEXTURE_2D,e.t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,e.c);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}if(R3S)R3S.refreshTex()}).catch(()=>{});
function rrect(x,X,Y,W,H,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()}
const FONT="'Lilita One',Nunito,'Arial Black',sans-serif";
function signTex(lines,bg,fg,border){return canvasTex(512,256,(x,w,h)=>{x.fillStyle=border||'#fff';rrect(x,0,0,w,h,40);x.fill();x.fillStyle=bg;rrect(x,14,14,w-28,h-28,30);x.fill();
 x.fillStyle=fg||'#fff';x.textAlign='center';x.textBaseline='middle';const n=lines.length;
 lines.forEach((t,i)=>{let s=n===1?120:n===2?84:60;x.font=`${s}px ${FONT}`;while(x.measureText(t).width>w-70&&s>20){s-=4;x.font=`${s}px ${FONT}`}x.fillText(t,w/2,h/2+(i-(n-1)/2)*s*1.05+4)})})}
function texMesh(fn,tex){const a=[];fn(a);return{buf:upload(a),count:a.length/8,tex}}
function quadUV(a,w,h,y,z,ry){const c=Math.cos(ry||0),s=Math.sin(ry||0),hw=w/2,hh=h/2;const P=(x,yy)=>[x*c+z*s,yy+y,-x*s+z*c];const n=[s,0,c];
 const v=[[P(-hw,-hh),0,0],[P(hw,-hh),1,0],[P(hw,hh),1,1],[P(-hw,-hh),0,0],[P(hw,hh),1,1],[P(-hw,hh),0,1]];
 for(const[p,u,vv]of v)a.push(p[0],p[1],p[2],n[0],n[1],n[2],u,vv)}
function bandUV(a,r,h,seg,rep){for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,u0=i/seg*rep,u1=(i+1)/seg*rep;
 const P=(an,y)=>[Math.cos(an)*r,y,-Math.sin(an)*r],N=an=>[Math.cos(an),0,-Math.sin(an)];
 const q=[[P(a0,-h/2),N(a0),u0,0],[P(a1,-h/2),N(a1),u1,0],[P(a1,h/2),N(a1),u1,1],[P(a0,-h/2),N(a0),u0,0],[P(a1,h/2),N(a1),u1,1],[P(a0,h/2),N(a0),u0,1]];
 for(const[p,n,u,v]of q)a.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v)}}

function node(mesh){return{mesh:mesh||null,p:[0,0,0],r:[0,0,0],s:[1,1,1],kids:[],vis:true,alpha:1,bill:false,L:m4(),W:m4()}}
function kid(par,mesh,p,r){const n=node(mesh);if(p)n.p=p;if(r)n.r=r;par.kids.push(n);return n}
const ROOTS=[];
function addRoot(n){ROOTS.push(n);return n}
function removeRoot(n){const i=ROOTS.indexOf(n);if(i>=0)ROOTS.splice(i,1)}
function freeTree(n){if(n.mesh&&n.mesh.own){gl.deleteBuffer(n.mesh.buf);if(R3S)R3S.dispose(n.mesh)}if(R3S)R3S.forget(n);n.kids.forEach(freeTree)}
const IDENT=m4();
function walk(n,PW,op,tr,mo){if(!n.vis)return;compose(n.L,n.p[0],n.p[1],n.p[2],n.r[0],n.r[1],n.r[2],n.s[0],n.s[1],n.s[2]);mul(n.W,PW,n.L);
 if(n.morph){const m=n.morph;if(m.q){const W=n.W,q=m.q;m.c[0]=W[0]*q[0]+W[4]*q[1]+W[8]*q[2]+W[12];m.c[1]=W[1]*q[0]+W[5]*q[1]+W[9]*q[2]+W[13];m.c[2]=W[2]*q[0]+W[6]*q[1]+W[10]*q[2]+W[14]}mo=Math.abs(m.k)>.001?m:null}n.mo=mo||null;if(n.mesh)(n.alpha<1?tr:op).push(n);for(const k of n.kids)walk(k,n.W,op,tr,mo)}

/* =====================================================================
   HAND-PAINTED TEXTURE ATLAS (5x5 tiles, alpha = "take the paint colour" mask)
   ===================================================================== */
const AN=5,TS=320,AW=AN*TS;
const atlas=(()=>{const cC=document.createElement('canvas'),cM=document.createElement('canvas');cC.width=cC.height=cM.width=cM.height=AW;
 const cx=cC.getContext('2d'),mx=cM.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,AW,AW);mx.fillStyle='#fff';mx.fillRect(0,0,AW,AW);
 const jr0=j=>(Math.random()-.5)*j,jr=j=>0;
 const wl=(x,pts,j)=>{x.beginPath();pts.forEach(([a,b],i)=>{const px=a+jr(j),py=b+jr(j);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke()};
 const wline=(x,x0,y0,x1,y1,j)=>{const n=Math.max(2,Math.round(Math.hypot(x1-x0,y1-y0)/14)),p=[];for(let i=0;i<=n;i++){const t=i/n;p.push([x0+(x1-x0)*t,y0+(y1-y0)*t])}wl(x,p,j)};
 const wrect=(x,X,Y,W,H,j)=>{wline(x,X,Y,X+W,Y,j);wline(x,X+W,Y,X+W,Y+H,j);wline(x,X+W,Y+H,X,Y+H,j);wline(x,X,Y+H,X,Y,j)};
 const dots=(x,n,cols,a,sz)=>{for(let i=0;i<n;i++){x.globalAlpha=a*(.4+Math.random()*.6);x.fillStyle=cols[(Math.random()*cols.length)|0];const r=sz*(.4+Math.random());x.fillRect(Math.random()*TS,Math.random()*TS,r,r)}x.globalAlpha=1};
 const brush=(x,n,cols,len,w,a)=>{x.lineCap='round';for(let i=0;i<n;i++){const X=Math.random()*TS,Y=Math.random()*TS,an=Math.random()*Math.PI,l=len*(.5+Math.random());x.globalAlpha=a*.45*(.4+Math.random()*.6);
  x.strokeStyle=cols[(Math.random()*cols.length)|0];x.lineWidth=w*(.6+Math.random()*.8);x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+Math.cos(an)*l*.5+jr0(3),Y+Math.sin(an)*l*.5+jr(3),X+Math.cos(an)*l,Y+Math.sin(an)*l);x.stroke()}x.globalAlpha=1};
 const glass=(x,X,Y,W,H,c1,c2)=>{const g=x.createLinearGradient(X,Y,X,Y+H);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(X,Y,W,H);
  x.globalAlpha=.22;x.fillStyle='#fff';x.beginPath();x.moveTo(X+W*.12,Y+H);x.lineTo(X+W*.52,Y);x.lineTo(X+W*.72,Y);x.lineTo(X+W*.32,Y+H);x.fill();
  x.globalAlpha=.12;x.beginPath();x.moveTo(X+W*.48,Y+H);x.lineTo(X+W*.84,Y);x.lineTo(X+W*.92,Y);x.lineTo(X+W*.56,Y+H);x.fill();x.globalAlpha=1};
 const win=(c,m,X,Y,W,H)=>{c.fillStyle='#ddd6c9';c.fillRect(X-5,Y-5,W+10,H+10);glass(c,X,Y,W,H,'#27456a','#6f99c2');m.fillStyle='#000';m.fillRect(X,Y,W,H);
  c.fillStyle='rgba(255,220,150,.18)';c.fillRect(X+3,Y+H*.55,W-6,H*.45-3);
  c.strokeStyle='#7b7672';c.lineWidth=3;wrect(c,X,Y,W,H,2);c.lineWidth=2;wline(c,X+W/2,Y,X+W/2,Y+H,1.4);wline(c,X,Y+H*.42,X+W,Y+H*.42,1.4);
  c.fillStyle='#cfc7b9';c.fillRect(X-9,Y+H+4,W+18,7);c.strokeStyle='#a39a90';c.lineWidth=2;wline(c,X-9,Y+H+11,X+W+9,Y+H+11,1.4)};
 const P=[];
 P[0]=c=>{c.fillStyle='#fff';c.fillRect(0,0,TS,TS)};
 // real photo textures (Poly Haven, CC0): [mode, strength, repeats]. 'lum' keeps the game's colours and adds the photo's detail; 'col' also keeps some of the photo's own colour
 const TEXM={1:['lum',.85,1],2:['col',.5,1],4:['lum',1,2],5:['lum',1.1,1],6:['col',.3,1],7:['lum',.75,3],8:['lum',1,1],12:['lum',.95,1],13:['lum',1,1],23:['lum',1,2]};
 function photoTile(i,im,X,Y){const[mode,str,rep]=TEXM[i],o=cx.getImageData(X,Y,TS,TS),mk=mx.getImageData(X,Y,TS,TS),od=o.data,md=mk.data;
  const tc=document.createElement('canvas');tc.width=tc.height=TS;const t2=tc.getContext('2d');t2.imageSmoothingEnabled=true;t2.imageSmoothingQuality='high';const w=TS/rep;for(let a=0;a<rep;a++)for(let b=0;b<rep;b++)t2.drawImage(im,a*w,b*w,w,w);
  const ph=t2.getImageData(0,0,TS,TS).data;let x0=TS,y0=TS,x1=-1,y1=-1;
  if(i===1||i===2)for(let y=0;y<TS;y++)for(let x=0;x<TS;x++)if(md[(y*TS+x)*4]<128){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  x0-=12;y0-=12;x1+=14;y1+=24;const keep=(x,y)=>x1>0&&x>=x0&&x<=x1&&y>=y0&&y<=y1;
  let n=0,oR=0,oG=0,oB=0,pR=0,pG=0,pB=0;for(let y=0;y<TS;y++)for(let x=0;x<TS;x++){if(keep(x,y))continue;const q=(y*TS+x)*4;n++;oR+=od[q];oG+=od[q+1];oB+=od[q+2];pR+=ph[q];pG+=ph[q+1];pB+=ph[q+2]}
  oR/=n;oG/=n;oB/=n;pR/=n;pG/=n;pB/=n;const pL=pR*.3+pG*.59+pB*.11||1,oL=oR*.3+oG*.59+oB*.11,k=oL/pL;
  for(let y=0;y<TS;y++)for(let x=0;x<TS;x++){if(keep(x,y))continue;const q=(y*TS+x)*4,L=(ph[q]*.3+ph[q+1]*.59+ph[q+2]*.11)/pL,d=1+(L-1)*str;let r=oR*d,g=oG*d,b=oB*d;
   if(mode==='col'){r+=(ph[q]*k-r)*str;g+=(ph[q+1]*k-g)*str;b+=(ph[q+2]*k-b)*str}od[q]=Math.max(0,Math.min(255,r));od[q+1]=Math.max(0,Math.min(255,g));od[q+2]=Math.max(0,Math.min(255,b))}
  cx.putImageData(o,X,Y)}
 P[1]=(c,m,s)=>{c.fillStyle='#efe9df';c.fillRect(0,0,s,s);brush(c,160,['#e3dccf','#f8f4ee','#dbd3c5'],22,5,.5);c.fillStyle='rgba(110,90,70,.16)';c.fillRect(0,s-7,s,7);win(c,m,s*.27,s*.17,s*.46,s*.52)};
 P[2]=(c,m,s)=>{c.fillStyle='#e6ddd2';c.fillRect(0,0,s,s);const bh=s/13,bw=s/5;for(let r=0;r<14;r++)for(let k=-1;k<6;k++){c.fillStyle=['#c9b6a2','#bea891','#d3c2ae','#b39c86','#c4ae98'][(Math.random()*5)|0];c.fillRect(k*bw+(r%2?bw/2:0)+1.5,r*bh+1.5,bw-3,bh-3)}
  brush(c,60,['#a8927c','#ddd0c0'],10,2,.35);win(c,m,s*.3,s*.19,s*.4,s*.5)};
 P[3]=(c,m,s)=>{c.fillStyle='#ece6dc';c.fillRect(0,0,s,s);brush(c,80,['#e0d8ca','#f6f2ea'],18,4,.5);c.fillStyle='#fff';c.fillRect(0,s*.04,s,s*.17);c.strokeStyle='#8a837c';c.lineWidth=2.5;wline(c,0,s*.21,s,s*.21,1.4);wline(c,0,s*.04,s,s*.04,1.4);
  glass(c,s*.06,s*.29,s*.54,s*.56,'#2b4a6d','#7aa3c8');m.fillStyle='#000';m.fillRect(s*.06,s*.29,s*.54,s*.56);c.fillStyle='rgba(240,190,90,.28)';c.fillRect(s*.06,s*.6,s*.54,s*.25);
  c.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<3;i++)c.fillRect(s*(.1+i*.15),s*.66,s*.08,s*.12);
  c.strokeStyle='#5d5955';c.lineWidth=3;wrect(c,s*.06,s*.29,s*.54,s*.56,1.8);wline(c,s*.33,s*.29,s*.33,s*.85,1.4);
  c.fillStyle='#5a4130';c.fillRect(s*.68,s*.32,s*.24,s*.68);m.fillRect(s*.68,s*.32,s*.24,s*.68);glass(c,s*.71,s*.36,s*.18,s*.28,'#2b4a6d','#7aa3c8');
  c.strokeStyle='#5d5955';wrect(c,s*.68,s*.32,s*.24,s*.68,1.4);c.fillStyle='#d9b44a';c.fillRect(s*.715,s*.7,s*.03,s*.06);
  c.fillStyle='#6d645a';c.fillRect(s*.04,s*.85,s*.58,s*.15);m.fillRect(s*.04,s*.85,s*.58,s*.15)};
 P[4]=(c,m,s)=>{c.fillStyle='#bcb8b0';c.fillRect(0,0,s,s);dots(c,2200,['#9d998f','#cfcbc3','#87837b','#e0ddd6'],.8,3)};
 P[5]=(c,m,s)=>{c.fillStyle='#5a5d63';c.fillRect(0,0,s,s);dots(c,3000,['#4c4f55','#6a6d73','#73767b','#44474c'],.7,2.6);c.strokeStyle='#45474c';c.lineWidth=1.5;
  for(let i=0;i<3;i++){const x0=Math.random()*s,y0=Math.random()*s;wline(c,x0,y0,x0+jr(60),y0+jr(60),6)}m.fillStyle='#000';m.fillRect(0,0,s,s)};
 P[6]=(c,m,s)=>{c.fillStyle='#cdc9c1';c.fillRect(0,0,s,s);dots(c,900,['#bdb9b1','#dcd8d1'],.6,3);c.strokeStyle='#a39e95';c.lineWidth=2.5;for(const t of [1,s/2,s-1]){wline(c,t,0,t,s,1.4);wline(c,0,t,s,t,1.4)}m.fillStyle='#000';m.fillRect(0,0,s,s)};
 P[7]=(c,m,s)=>{c.fillStyle='#e2e2e2';c.fillRect(0,0,s,s);brush(c,800,['#cdcdcd','#f2f2f2','#bcbcbc','#fafafa'],12,2.4,.55)};
 P[8]=(c,m,s)=>{for(let r=0;r<6;r++){c.fillStyle=['#8a5a33','#7d5130','#966640','#81552f'][r%4];c.fillRect(0,r*s/6,s,s/6);c.strokeStyle='#5c3a1e';c.lineWidth=2;wline(c,0,r*s/6,s,r*s/6,1.4)}brush(c,120,['#6b4426','#a47450'],30,1.5,.5);m.fillStyle='#000';m.fillRect(0,0,s,s)};
 P[9]=(c,m,s)=>{glass(c,0,0,s,s,'#1a2737','#3f5d7c');m.fillStyle='#000';m.fillRect(0,0,s,s)};
 P[10]=(c,m,s)=>{c.fillStyle='#1d1f23';c.fillRect(0,0,s,s);const h=s/2;c.fillStyle='#2a2d32';c.beginPath();c.arc(h,h,s*.48,0,7);c.fill();
  const g=c.createRadialGradient(h-8,h-8,4,h,h,s*.3);g.addColorStop(0,'#f2f4f6');g.addColorStop(1,'#8d959e');c.fillStyle=g;c.beginPath();c.arc(h,h,s*.3,0,7);c.fill();
  c.fillStyle='#2a2d32';for(let i=0;i<5;i++){const a=i/5*Math.PI*2;c.beginPath();c.ellipse(h+Math.cos(a)*s*.17,h+Math.sin(a)*s*.17,s*.055,s*.09,a+Math.PI/2,0,7);c.fill()}
  c.fillStyle='#6b737c';c.beginPath();c.arc(h,h,s*.06,0,7);c.fill();c.strokeStyle='#111';c.lineWidth=2.5;c.beginPath();c.arc(h,h,s*.3,0,7);c.stroke();m.fillStyle='#000';m.fillRect(0,0,s,s)};
 P[11]=(c,m,s)=>{c.fillStyle='#cfd8c0';c.fillRect(0,0,s,s);for(let i=0;i<460;i++){const X=Math.random()*s,Y=Math.random()*s,r=4+Math.random()*9;c.globalAlpha=.55;c.fillStyle=['#eef3e2','#a8b694','#c2cdb0','#8a987a','#f7faef'][(Math.random()*5)|0];c.beginPath();c.ellipse(X,Y,r,r*.6,Math.random()*3,0,7);c.fill()}c.globalAlpha=1};
 P[12]=(c,m,s)=>{c.fillStyle='#dedbd4';c.fillRect(0,0,s,s);for(let i=0;i<14;i++){c.globalAlpha=.06;c.fillStyle='#6b665e';c.beginPath();c.ellipse(Math.random()*s,Math.random()*s,10+Math.random()*30,6+Math.random()*16,Math.random()*3,0,7);c.fill()}c.globalAlpha=1;dots(c,700,['#c9c5bd','#ebe8e2'],.6,2.5)};
 P[13]=(c,m,s)=>{c.fillStyle='#d9d9d9';c.fillRect(0,0,s,s);const rh=s/7,rw=s/6;for(let r=0;r<8;r++)for(let k=-1;k<7;k++){const x0=k*rw+(r%2?rw/2:0),y0=r*rh;const g=c.createLinearGradient(0,y0,0,y0+rh);g.addColorStop(0,'#f2f2f2');g.addColorStop(1,'#a6a6a6');c.fillStyle=g;
  c.beginPath();c.moveTo(x0,y0);c.lineTo(x0+rw,y0);c.lineTo(x0+rw,y0+rh*.7);c.quadraticCurveTo(x0+rw/2,y0+rh*1.15,x0,y0+rh*.7);c.closePath();c.fill();c.strokeStyle='#7a7a7a';c.lineWidth=1.5;c.stroke()}};
 P[14]=(c,m,s)=>{for(let i=0;i<12;i++){const g=c.createLinearGradient(i*s/12,0,(i+1)*s/12,0);g.addColorStop(0,'#c3c9ce');g.addColorStop(.5,'#eef1f3');g.addColorStop(1,'#b1b7bd');c.fillStyle=g;c.fillRect(i*s/12,0,s/12+1,s)}dots(c,300,['#9aa1a8'],.3,2)};
 P[15]=(c,m,s)=>{c.fillStyle='#dde2e6';c.fillRect(0,0,s,s);const n=3,gp=7;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const X=i*s/n+gp/2,Y=j*s/n+gp/2,W2=s/n-gp;glass(c,X,Y,W2,W2,'#4a7aa8','#a2c7e6');m.fillStyle='#000';m.fillRect(X,Y,W2,W2)}
  c.strokeStyle='#8f989f';c.lineWidth=1.5;for(let i=0;i<=n;i++){wline(c,i*s/n,0,i*s/n,s,1);wline(c,0,i*s/n,s,i*s/n,1)}};
 P[16]=(c,m,s)=>{const g=c.createLinearGradient(0,0,0,s);g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#f0f0f0');g.addColorStop(1,'#b9b9b9');c.fillStyle=g;c.fillRect(0,0,s,s);
  c.strokeStyle='#585c63';c.lineWidth=2.5;wline(c,s*.36,s*.02,s*.36,s*.95,.8);wline(c,s*.62,s*.02,s*.62,s*.95,.8);c.fillStyle='#8a8f96';c.fillRect(s*.41,s*.2,s*.08,s*.07);c.fillRect(s*.67,s*.2,s*.08,s*.07);
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=2;wline(c,0,s*.42,s,s*.42,.6);c.strokeStyle='rgba(0,0,0,.25)';wline(c,0,s*.47,s,s*.47,.6);
  c.fillStyle='rgba(0,0,0,.5)';for(const x0 of [s*.19,s*.81]){c.beginPath();c.arc(x0,s*1.05,s*.18,Math.PI,0);c.fill()}};
 P[17]=(c,m,s)=>{c.fillStyle='#f2f2f2';c.fillRect(0,0,s,s);c.fillStyle='#2b2f36';c.fillRect(s*.3,s*.45,s*.4,s*.32);m.fillStyle='#000';m.fillRect(s*.3,s*.45,s*.4,s*.32);c.strokeStyle='#5a616b';c.lineWidth=2;for(let i=1;i<4;i++)wline(c,s*.3,s*.45+i*s*.08,s*.7,s*.45+i*s*.08,.4);
  for(const X of [s*.04,s*.72]){const g=c.createRadialGradient(X+s*.12,s*.31,2,X+s*.12,s*.31,s*.14);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#eee2a8');c.fillStyle=g;c.fillRect(X,s*.18,s*.24,s*.26);m.fillRect(X,s*.18,s*.24,s*.26);c.strokeStyle='#333';wrect(c,X,s*.18,s*.24,s*.26,1)}
  c.fillStyle='#fafafa';c.fillRect(s*.38,s*.8,s*.24,s*.14);m.fillRect(s*.38,s*.8,s*.24,s*.14);c.strokeStyle='#333';wrect(c,s*.38,s*.8,s*.24,s*.14,.6)};
 P[18]=(c,m,s)=>{c.fillStyle='#f2f2f2';c.fillRect(0,0,s,s);for(const X of [s*.04,s*.72]){const g=c.createLinearGradient(X,0,X+s*.24,0);g.addColorStop(0,'#b81d1d');g.addColorStop(1,'#ff6b5e');c.fillStyle=g;c.fillRect(X,s*.18,s*.24,s*.24);m.fillStyle='#000';m.fillRect(X,s*.18,s*.24,s*.24);c.strokeStyle='#333';wrect(c,X,s*.18,s*.24,s*.24,1)}
  c.fillStyle='#fafafa';c.fillRect(s*.38,s*.55,s*.24,s*.14);m.fillRect(s*.38,s*.55,s*.24,s*.14);c.strokeStyle='#555';c.lineWidth=2;wline(c,s*.1,s*.5,s*.9,s*.5,.6)};
 P[19]=(c,m,s)=>{c.fillStyle='#f3efe8';c.fillRect(0,0,s,s);for(let i=0;i<10;i++){const y=i*s/10;c.fillStyle='rgba(0,0,0,.08)';c.fillRect(0,y+s/10-5,s,5);c.strokeStyle='#bdb5a8';c.lineWidth=1.5;wline(c,0,y,s,y,1)}};
 P[21]=(c,m,s)=>{const g=c.createLinearGradient(0,0,s,s);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#e0e0e0');c.fillStyle=g;c.fillRect(0,0,s,s);c.strokeStyle='#8a8a8a';c.lineWidth=2.2;wline(c,s*.5,0,s*.5,s,.5);wline(c,0,s*.5,s,s*.5,.5);
  c.fillStyle='#a6a6a6';for(const[x0,y0]of [[.1,.1],[.4,.1],[.6,.1],[.9,.1],[.1,.9],[.9,.9],[.4,.6],[.6,.6]]){c.beginPath();c.arc(x0*s,y0*s,3.2,0,7);c.fill()}
  c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=1.5;wline(c,s*.5+2,0,s*.5+2,s,.5)};
 P[23]=(c,m,s)=>{c.fillStyle='#b99d77';c.fillRect(0,0,s,s);dots(c,1600,['#a68a64','#cbb18c','#8f7552'],.7,3);m.fillStyle='#000';m.fillRect(0,0,s,s)};
 for(let i=0;i<AN*AN;i++){if(!P[i])continue;const X=(i%AN)*TS,Y=Math.floor(i/AN)*TS;for(const x of [cx,mx]){x.save();x.beginPath();x.rect(X,Y,TS,TS);x.clip();x.translate(X,Y)}
  mx.fillStyle='#fff';mx.fillRect(0,0,TS,TS);P[i](cx,mx,TS);cx.restore();mx.restore();const im=window.TEXI&&TEXI[i];if(im&&TEXM[i])try{photoTile(i,im,X,Y)}catch(e){console.warn('photo tile',i,e)}}
 const C=cx.getImageData(0,0,AW,AW).data,Mk=mx.getImageData(0,0,AW,AW).data,D=new Uint8Array(AW*AW*4),avg=new Uint8Array(AN*AN*4),acc=new Float64Array(AN*AN*4);
 for(let y=0;y<AW;y++)for(let x=0;x<AW;x++){const o=(y*AW+x)*4;D[o]=C[o];D[o+1]=C[o+1];D[o+2]=C[o+2];D[o+3]=Mk[o];const t=Math.floor(y/TS)*AN+Math.floor(x/TS);acc[t*4]+=C[o];acc[t*4+1]+=C[o+1];acc[t*4+2]+=C[o+2];acc[t*4+3]+=Mk[o]}
 for(let t=0;t<AN*AN;t++)for(let k=0;k<4;k++)avg[t*4+k]=Math.round(acc[t*4+k]/(TS*TS));
 const mk=(w,h,data,filter)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);return t};
 return{tex:mk(AW,AW,D,gl.LINEAR),avg:mk(AN,AN,avg,gl.NEAREST),D,avgD:avg}})();

/* =====================================================================
   WORLD: islands, terrain patches, roads, town, landmarks
   ===================================================================== */
const MOUNT=[-200,-200],HILL=[200,-120],LAKE=[-150,95],ISLET=[345,300],HQ=[-750,120],SHOP=[180,-800],ZC=[335,-335],BEAR=[-570,-440],TIGER=[-140,670];
const STAD=[-228,-62],VOLC=[-620,620],VSLOT=[0,45,90,135,180,225,270].map((a,i)=>({i,x:Math.round(VOLC[0]+185*Math.cos(a*Math.PI/180)),z:Math.round(VOLC[1]+185*Math.sin(a*Math.PI/180)),k:0}));
function volcH(x,z,d){const a=Math.atan2(z-VOLC[1],x-VOLC[0]),dd=Math.max(d,17);let h=SEA+88*Math.pow(Math.max(0,1-dd/118),1.15)*(1+.05*Math.sin(a*7+d*.06));h+=3.2*Math.exp(-((d-17)**2)/14);h-=22*(1-sstep(6,17,d));return h}
const PLOTS=[{id:'p1',x:700,z:-200,price:500},{id:'p2',x:720,z:280,price:800},{id:'p3',x:450,z:720,price:1200}];
const UNLOCK={hq:2,shop:2,plots:2};
const LEVELS=[0,700,1000,1300,1600,1900,2200,2500,2800,3100,3500,4000];
const SEA=-12,WORLD=980,GROUND=5,WALK=5.3,ROADY=5.08;
function mainH(x,z){
 const r=Math.hypot(x,z),ang=Math.atan2(z,x);
 const coast=330+25*Math.sin(ang*3+1)+15*Math.sin(ang*7+2);
 const land=1-sstep(coast-70,coast+10,r);
 let h=7+3.2*Math.sin(x*.021+.5)*Math.cos(z*.018)+2.2*Math.sin(x*.047+1.3)*Math.sin(z*.052+.7)+.9*Math.sin(x*.13)*Math.cos(z*.11);
 h+=30*gauss(x,z,HILL[0],HILL[1],38);h-=16*gauss(x,z,LAKE[0],LAKE[1],30);
 const town=(1-sstep(100,125,Math.abs(x)))*(1-sstep(100,125,Math.abs(z)));h+=(GROUND-h)*town;
 const rw=(1-sstep(108,126,Math.abs(x)))*(1-sstep(14,26,Math.abs(z-170)));h+=(GROUND-h)*rw;
 h+=6*Math.exp(-((x-172)**2)/(2*9*9))*Math.exp(-(z*z)/(2*15*15));
 h=h*land+SEA*(1-land);h+=150*gauss(x,z,MOUNT[0],MOUNT[1],52)*(1-town);{const q=Math.pow(((x-STAD[0])/44)**4+((z-STAD[1])/66)**4,.25),f=1-sstep(1,1.28,q);if(f>0)h+=(GROUND-h)*f}
 // zoo peninsula + land bridge to it
 const zr=Math.hypot(x-ZC[0],z-ZC[1]),zf=1-sstep(112,146,zr);
 const t=clamp(((x-150)*.7071-(z+150)*.7071)/260,0,1),bx=150+t*183.8,bz=-150-t*183.8,bd=Math.hypot(x-bx,z-bz),bf=(1-sstep(16,30,bd))*sstep(0,.05,t);
 const zl=Math.max(zf,bf);if(zl>0){const zh=6+.5*Math.sin(x*.05)*Math.cos(z*.04)*(1-zf);h=Math.max(h,h*(1-zl)+zh*zl);if(zf>.98)h=6}
 return h}
const hqQ=(x,z)=>{const dx=Math.abs(x-HQ[0]),dz=Math.abs(z-HQ[1]);return Math.pow(dx**4+dz**4,.25)};
function rawH(x,z){let h=SEA;
 if(Math.abs(x)<520&&Math.abs(z)<520)h=mainH(x,z);
 h=Math.max(h,SEA+26*gauss(x,z,ISLET[0],ISLET[1],32));
 h=Math.max(h,lerp(4,SEA,sstep(150,180,hqQ(x,z))));
 h=Math.max(h,lerp(4,SEA,sstep(112,142,dist2(x,z,SHOP[0],SHOP[1]))));
 for(const p of PLOTS)h=Math.max(h,lerp(3,SEA,sstep(48,74,dist2(x,z,p.x,p.z))));
 {const d=dist2(x,z,BEAR[0],BEAR[1]);if(d<110)h=Math.max(h,lerp(4,SEA,sstep(58,86,d))+9*gauss(x,z,BEAR[0]-22,BEAR[1]-18,16)+5*gauss(x,z,BEAR[0]+25,BEAR[1]+10,12)-5.5*gauss(x,z,BEAR[0]+8,BEAR[1]-6,9))}
 {const d=dist2(x,z,TIGER[0],TIGER[1]);if(d<110)h=Math.max(h,lerp(4,SEA,sstep(58,86,d))+6*gauss(x,z,TIGER[0]+20,TIGER[1]-20,14)-5*gauss(x,z,TIGER[0]-14,TIGER[1]+12,10))}
 {const d=dist2(x,z,VOLC[0],VOLC[1]);if(d<124)h=Math.max(h,volcH(x,z,d))}
 for(const v of VSLOT){if(v.k<=0)continue;const d=dist2(x,z,v.x,v.z);if(d<62)h=Math.max(h,SEA+(lerp(3.5,SEA,sstep(30,56,d))+.7*Math.sin(x*.21)*Math.cos(z*.17)*(1-sstep(18,40,d))-SEA)*v.k)}
 return h}
const PATCHES=[{x0:-500,z0:-500,size:1000,seg:200},{x0:-940,z0:-70,size:380,seg:76},{x0:20,z0:-960,size:320,seg:64},...PLOTS.map(p=>({x0:p.x-80,z0:p.z-80,size:160,seg:32})),{x0:BEAR[0]-110,z0:BEAR[1]-110,size:220,seg:55},{x0:TIGER[0]-110,z0:TIGER[1]-110,size:220,seg:55},{x0:VOLC[0]-128,z0:VOLC[1]-128,size:256,seg:80},...VSLOT.map(v=>({x0:v.x-64,z0:v.z-64,size:128,seg:32}))];
for(const pa of PATCHES){pa.cell=pa.size/pa.seg;pa.nv=pa.seg+1;pa.g=new Float32Array(pa.nv*pa.nv);
 for(let iz=0;iz<pa.nv;iz++)for(let ix=0;ix<pa.nv;ix++)pa.g[iz*pa.nv+ix]=rawH(pa.x0+ix*pa.cell,pa.z0+iz*pa.cell)}
function H(x,z){for(const pa of PATCHES){const gx=(x-pa.x0)/pa.cell,gz=(z-pa.z0)/pa.cell;if(gx<0||gz<0||gx>=pa.seg||gz>=pa.seg)continue;
  const ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz,nv=pa.nv,i=iz*nv+ix,G=pa.g,a=G[i],b=G[i+1],c=G[i+nv],d=G[i+nv+1];
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}
 return SEA}
const inTown=(x,z)=>Math.abs(x)<112&&Math.abs(z)<112;
function terrainColor(h,x,z,sl){
 const sand=[.92,.84,.63],wet=[.72,.67,.53],grass=[.46,.68,.32],dark=[.31,.54,.26],rock=[.56,.54,.52],snow=[.97,.98,1],pave=[.80,.78,.73];
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 if(inTown(x,z))return pave;if(hqQ(x,z)<149&&h>3.5)return[.50,.55,.61];if(dist2(x,z,SHOP[0],SHOP[1])<104&&h>3.5)return[.86,.78,.64];
 if(h>-3&&dist2(x,z,VOLC[0],VOLC[1])<122){const va=Math.atan2(z-VOLC[1],x-VOLC[0]),vd=dist2(x,z,VOLC[0],VOLC[1]),nz=clamp(.45+.3*Math.sin(va*13+Math.sin(vd*.07)*2.2)+.15*Math.sin(va*29-vd*.05),0,1),b=mix([.19,.17,.17],[.36,.33,.31],nz);return h>52?mix(b,[.45,.2,.12],sstep(52,62,h)*.55):b}
 let c=h<-1?wet:sand;c=mix(c,grass,sstep(1.4,2.8,h));c=mix(c,dark,sstep(20,34,h));c=mix(c,rock,Math.max(sstep(58,84,h),h>3?sstep(.7,1.1,sl)*.8:0));c=mix(c,snow,sstep(124,136,h));
 const v=.95+.05*Math.sin(x*.07+z*.05)*Math.cos(z*.06-x*.03);return[c[0]*v,c[1]*v,c[2]*v]}
function terrainVerts(pa){const nv=pa.nv,G=pa.g,d=new Float32Array(nv*nv*FL);
 for(let iz=0;iz<nv;iz++)for(let ix=0;ix<nv;ix++){const i=iz*nv+ix,x=pa.x0+ix*pa.cell,z=pa.z0+iz*pa.cell,h=G[i];
  const hl=G[iz*nv+Math.max(0,ix-1)],hr=G[iz*nv+Math.min(pa.seg,ix+1)],hd=G[Math.max(0,iz-1)*nv+ix],hu=G[Math.min(pa.seg,iz+1)*nv+ix];
  const n=nrm([hl-hr,2*pa.cell,hd-hu]);const dug=pa.g0?pa.g0[i]-h:0;let c=terrainColor(h,x,z,Math.hypot(hl-hr,hd-hu)/(2*pa.cell));let t=(inTown(x,z)||hqQ(x,z)<149&&h>3.5)?T.concrete:(h>-3&&dist2(x,z,VOLC[0],VOLC[1])<122||h>3&&h<122&&(h>72||Math.hypot(hl-hr,hd-hu)/(2*pa.cell)>.9))?T.gravel:h>=122?T.plain:T.grass;
  if(dug>.6){const k=Math.min(1,dug/2.5);c=mixv(c,mixv([.55,.38,.24],[.36,.24,.15],Math.min(1,dug/6)),k);if(k>.5)t=T.dirt}
  d.set([x,h,z,n[0],n[1],n[2],c[0],c[1],c[2],t*2,x/7,z/7],i*FL)}
 return d}
const terrains=PATCHES.map(pa=>{const nv=pa.nv;const d=terrainVerts(pa);
 const idx=new Uint16Array(pa.seg*pa.seg*6);let k=0;
 for(let iz=0;iz<pa.seg;iz++)for(let ix=0;ix<pa.seg;ix++){const i=iz*nv+ix;idx[k++]=i;idx[k++]=i+nv;idx[k++]=i+1;idx[k++]=i+1;idx[k++]=i+nv;idx[k++]=i+nv+1}
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 return{buf:upload(d),ibuf:ib,count:idx.length,pa,d,idx}});

/* ---------- roads ---------- */
const GRID=[-100,-50,0,50,100];
const ROADS=[];
for(const v of GRID){ROADS.push([[v,-112],[v,112]]);ROADS.push([[-112,v],[112,v]])}
ROADS.push([[0,-112],[0,-278]],[[112,0],[268,0]],[[-112,0],[-215,0]],[[0,112],[0,160]],[[112,-112],[175,-175],[245,-245]]);
const RUNWAY=[[-112,170],[112,170]],HQRUN=[[-880,245],[-630,245]];
function segDist(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
function nearRoad(x,z,d){for(const r of ROADS.concat([RUNWAY]))for(let i=0;i<r.length-1;i++)if(segDist(x,z,r[i],r[i+1])<d)return true;return false}
const nearGrid=v=>GRID.some(g=>Math.abs(v-g)<7);
function ribbon(g,pts,w,c,lift,dash,flatY){const S=[];
 for(let i=0;i<pts.length-1;i++){const[x0,z0]=pts[i],[x1,z1]=pts[i+1];const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/2.5));for(let k=0;k<n;k++){const t=k/n;S.push([x0+(x1-x0)*t,z0+(z1-z0)*t])}}
 S.push(pts[pts.length-1]);const hw=w/2;let acc=0;const AS=col(0xffffff);
 for(let i=0;i<S.length-1;i++){const[x0,z0]=S[i],[x1,z1]=S[i+1];let dx=x1-x0,dz=z1-z0;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
  const q=(x,z,o)=>{const X=x+(-dz)*o,Z=z+dx*o;return[X,flatY!=null?flatY:H(X,Z)+lift,Z]};const uv=p=>[p[0]/8,p[2]/8];
  const a=q(x0,z0,hw),b=q(x0,z0,-hw),e=q(x1,z1,-hw),f=q(x1,z1,hw);g.tri(a,b,e,c||AS,[uv(a),uv(b),uv(e)],c?0:T.asphalt);g.tri(a,e,f,c||AS,[uv(a),uv(e),uv(f)],c?0:T.asphalt);
  if(dash){acc+=L;const mx=(x0+x1)/2,mz=(z0+z1)/2,inter=inTown(mx,mz)&&(Math.abs(dx)>.5?nearGrid(mx):nearGrid(mz));
   if(!inter&&Math.floor(acc/7)%2===0){const A=q(x0,z0,dash),B=q(x0,z0,-dash),E=q(x1,z1,-dash),F=q(x1,z1,dash);for(const p of [A,B,E,F])p[1]+=.04;const dc=dash>.5?col(0xf4f4f4):col(0xf2c64a);g.tri(A,B,E,dc);g.tri(A,E,F,dc)}}}}
const RD=new GB();RD.pieces=[];(g=>{for(const r of ROADS){const town=inTown(r[0][0],r[0][1])&&inTown(r[1][0],r[1][1]);ribbon(g,r,9,null,town?.08:.24,.2,town?ROADY:null)}
 ribbon(g,RUNWAY,22,null,.16,.9);ribbon(g,HQRUN,22,null,.16,.9,4.06);
 for(const x of [-104,104])for(let k=-4;k<=4;k++)ribbon(g,[[x-4,170+k*2.1],[x+4,170+k*2.1]],.9,col(0xf4f4f4),.3,0);
 // zebra crossings
 const Wc=col(0xf4f4f4);for(const ix of GRID)for(const iz of GRID)for(const[dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const ex=ix+dx*7.6,ez=iz+dz*7.6;if(!inTown(ex+dx*5,ez+dz*5))continue;
  for(let k=-3;k<=3;k++){const ox=dz?k*1.25:0,oz=dx?k*1.25:0;g.add(BOX,Wc,[ex+ox,ROADY+.03,ez+oz],[dx?2.6:.6,.04,dz?2.6:.6])}}})(RD);

/* ---------- static world geometry ---------- */
const boxes=[],solids=[],buildings=[],trees=[];
const W=new GB();W.pieces=[];
function grp(x,z,r,kind){const g={x,z,r,kind:kind||'',pieces:[],bx:[],so:[],tr:[],dead:false};W.stk.push(W.cur);W.cur=g;return g}
function ungrp(){W.cur=W.stk.pop()||null}
function addSolid(o){solids.push(o);if(W.cur)W.cur.so.push(o);return o}
const PAL=[0xf2b880,0x9cc3e6,0xf2d06b,0xe8a0a6,0xb4d9a4,0xcdbde6,0xf7f3e8,0xa9dbd0,0xf6c6a8,0xd9c7b0];
function addBox(cx,cz,w,d,top,bot,step){const b={x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top,bot:bot==null?-5:bot,cx,cz,step:!!step};boxes.push(b);if(W.cur)W.cur.bx.push(b);return b}
function building(cx,cz,w,d,h,hex,base,style){const kb=kon('kb')&&style==null;grp(cx,cz,Math.max(w,d)/2,'building');base=base==null?WALK:base;const G=kb?NULLGB:W;const bot=base-.5,top=base+h,sf=Math.min(4.8,h*.4);
 const wall=col(hex),light=col(0xe8e2d6),tr=col(0xd6d0c4);
 G.add(BOX,wall,[cx,(bot+base+sf)/2,cz],[w,base+sf-bot,d],0,{t:T.store,r:[6,base+sf-bot]});
 const st=style||(R()<.5?T.plaster:T.brick),rep=st===T.curtain?6:4;
 G.add(BOX,wall,[cx,(base+sf+top)/2,cz],[w,top-base-sf,d],0,{t:st,r:rep});
 G.add(BOX,tr,[cx,base+sf+.15,cz],[w+.3,.32,d+.3],0,{t:T.concrete,r:4});
 G.add(BOX,light,[cx,top+.35,cz],[w+.8,.7,d+.8],0,{t:T.concrete,r:4});
 G.add(BOX,col(0x9d9a94),[cx,top+.76,cz],[w-.2,.1,d-.2],0,{t:T.gravel,r:5});
 const n=1+((R()*3)|0);for(let i=0;i<n;i++){const ax=cx+(R()-.5)*(w-5),az=cz+(R()-.5)*(d-5);G.add(BOX,col(0xd7dbde),[ax,top+1.5,az],[2.4,1.4,1.8],0,{t:T.metal,r:1.2});G.add(CYL7,col(0x707780),[ax,top+2.3,az],[.5,.25,.5])}
 if(R()<.35&&h>14){const tx=cx-w*.25,tz=cz+d*.2;for(const s of [-1,1])for(const q of [-1,1])G.add(BOX,col(0x5a4636),[tx+s*1.1,top+2.2,tz+q*1.1],[.18,2.8,.18]);
  G.add(CYL,col(0xa47450),[tx,top+4.8,tz],[1.7,2.8,1.7],0,{t:T.wood,r:1.5});G.add(CONE,col(0x6b4a2a),[tx,top+6.9,tz],[1.9,1.4,1.9])}
 if(kb)return kBuilding(cx,cz,w,d,h,hex,base,bot);
 const b={x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top:top+.8,bot,cx,cz};boxes.push(b);W.cur.bx.push(b);buildings.push(b);ungrp();return b}
const KSQ=['c-a','c-b','c-c','c-d','c-f','c-g','c-h','c-i','c-l','c-m','s-a','s-b','s-c','s-d','s-e'],KWIDE=['c-e','c-k'];
function kChoose(list,w,d,h,seed){const c=list.map(nm=>{const m=KM[nm],sc=.94*Math.min(w,d)/Math.max(m.max[0]-m.min[0],m.max[2]-m.min[2]);return[nm,Math.abs(m.max[1]*sc-h)]}).sort((p,q)=>p[1]-q[1]);
 return c[Math.min(c.length-1,(seed*4)|0)][0]}
function kBuilding(cx,cz,w,d,h,hex,base,bot){const tint=c3(hex).map(v=>.45+.55*v),uo=Math.floor(hsh(cx,cz)*900);
 const lots=[];if(w/d>1.6||d/w>1.6){const along=w>d,L=along?w:d,S=along?d:w;
  if(hsh(cx*1.7,cz)<.5){lots.push([cx,cz,w,d,KWIDE[(hsh(cz,cx)*2)|0],along])}
  else for(const k of [-1,1])lots.push([cx+(along?k*L/4:0),cz+(along?0:k*L/4),along?L/2:S,along?S:L/2,null,along])}
 else lots.push([cx,cz,w,d,null,false]);
 // face the nearest street: blocks are centred on multiples of 50 offset by 25
 const ox=cx-(Math.round((cx-25)/50)*50+25),oz=cz-(Math.round((cz-25)/50)*50+25);
 let top=0;for(const[lx,lz,lw,ld,nm0,along]of lots){const seed=hsh(lx*.37,lz*.91);let yaw;
  if(nm0)yaw=along?(oz>0?0:Math.PI):(ox>0?Math.PI/2:-Math.PI/2);
  else{const lox=lx-(cx-ox),loz=lz-(cz-oz);yaw=(Math.abs(lox)>Math.abs(loz)||(Math.abs(lox)===Math.abs(loz)&&seed<.5))?(lox>0?Math.PI/2:-Math.PI/2):(loz>0?0:Math.PI)}
  const nm=nm0||kChoose(KSQ,lw,ld,h,seed);const r=kPlace(W,nm,lx,lz,base,lw,ld,yaw,{tint,uo:uo+((seed*50)|0)*7});
  const b={x0:lx-r.w/2,x1:lx+r.w/2,z0:lz-r.d/2,z1:lz+r.d/2,top:r.top,bot,cx:lx,cz:lz};boxes.push(b);W.cur.bx.push(b);buildings.push(b);top=Math.max(top,r.top)}
 // a plain base slab hides any gap under the model edges
 W.add(BOX,col(0xb9b5ad),[cx,base+.06,cz],[w,.12,d],0,{t:T.concrete,r:4});
 ungrp();return{x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top,bot,cx,cz}}

// ---------- realistic procedural trees: lumpy leaf crowns with light/shade, tapered trunks, drooping pine skirts, curved palms ----------
const CROWN=[0,1,2,3].map(v=>{const b=sphP(v%2?7:8,5),p=b.p.slice(),n=b.n.slice();for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],k=1+.2*Math.sin(x*4.1+v*1.7)*Math.cos(z*3.7+v)+.12*Math.sin(y*5.3+v*2.3);p[i]=x*k;p[i+1]=y*k;p[i+2]=z*k}return{p,n,half:[1.25,1.25,1.25]}});
const SKIRT=[0,1,2].map(v=>{const b=cylP(0,1,8),p=b.p.slice();for(let i=0;i<p.length;i+=3){if(p[i+1]<0){const a=Math.atan2(p[i+2],p[i]);p[i+1]+=.18*Math.sin(a*6+v*2)-.1}}return{p,n:b.n,half:[1,.6,1]}});
const TAPER=cylP(.55,1,6);
const LEAFT=T.leaf*2;
function leafShade(base,k){return(x,y,z)=>{const t=clamp(.62+y*.32+.06*Math.sin(x*9+z*7),.3,1.12);return[base[0]*t*(1+k*.04),base[1]*t,base[2]*t*.95,LEAFT]}}
function realTree(g,x,y,z,s,kind,hv){const bark=col(0x6b4a2e),bk={t:T.wood,r:.6};const G=[[.27,.5,.2],[.33,.56,.22],[.24,.44,.18],[.36,.52,.2]][(hv*4)|0];
 if(kind===0){g.add(TAPER,bark,[x,y+1.4*s,z],[.22*s,2.8*s,.22*s],0,bk);const n=3;for(let i=0;i<n;i++){const t=i/n,r=(1.95-t*1.5)*s,h=(2.1-t*.6)*s,yy=y+(1.7+t*4.8)*s;
   g.add(SKIRT[(i+((hv*3)|0))%3],col(0),[x,yy,z],[r,h,r],[0,hv*6+i,0],{f:leafShade(G.map(v=>v*.85),i)})}g.add(CONE7,col(0),[x,y+6.6*s,z],[.3*s,1*s,.3*s],0,{f:leafShade(G,0)});return}
 if(kind===4){let px=x,py=y,pz=z;const lean=.35+hv*.3,dir=hv*6.283,sx=Math.sin(dir),sz=Math.cos(dir);for(let i=0;i<4;i++){const t=i/4,dx=sx*lean*t*t*1.4*s,dz=sz*lean*t*t*1.4*s;
    g.add(TAPER,col(0x8a6a4a),[x+dx,y+(.8+i*1.55)*s,z+dz],[.19*s*(1-t*.3),1.62*s,.19*s*(1-t*.3)],[sz*lean*t*.6,0,-sx*lean*t*.6],bk);px=x+dx;py=y+(.8+i*1.55)*s;pz=z+dz}
  const top=[px,py+.7*s,pz];for(let k=0;k<2;k++)g.add(OCT,col(0x5a4020),[top[0]+Math.cos(k*2.1)*.22*s,top[1]-.25*s,top[2]+Math.sin(k*2.1)*.22*s],[.16*s,.16*s,.16*s]);
  const fr=loftP([0,.35,.7,1].map(t=>[t*3.1,0,-t*t*1.3,.34*(1-t*.75)+.02,.02,2]),4,false);
  for(let k=0;k<6;k++)g.add(fr,col(0),top,[s,s,s],[-.35-(k%2)*.25,k/6*6.283+hv,0],{f:leafShade([.3,.55,.22],k)});return}
 // broadleaf: tapered trunk, two limbs, a lumpy crown of 2-3 shaded clusters
 const h=(kind===3?3.6:3.0)*s;g.add(TAPER,bark,[x,y+h/2,z],[.3*s,h,.3*s],0,bk);
 for(const a of [hv*6]){g.add(CYL7,bark,[x+Math.sin(a)*.5*s,y+h*.85,z+Math.cos(a)*.5*s],[.1*s,1.3*s,.1*s],[Math.cos(a)*.7,0,-Math.sin(a)*.7],bk)}
 const C=CROWN[(hv*4)|0],cy=y+h+1.5*s;g.add(C,col(0),[x,cy,z],[2.1*s,1.75*s,2.1*s],[0,hv*6,0],{f:leafShade(G,0)});
 if(hv>.5)g.add(CROWN[((hv*4)|0+1)%4],col(0),[x+Math.sin(hv*9)*1.1*s,cy-.5*s,z+Math.cos(hv*9)*1.1*s],[1.3*s,1.1*s,1.3*s],[0,hv*3,0],{f:leafShade(G.map(v=>v*.95),1)})}
const TPINE=['t-pineTallA','t-cone','t-pineSmallA','t-pineTallA'],TROUND=['t-default','t-fat','t-simple','t-oak','t-tall'],TPALM=['t-palmTall','t-palmShort','t-palmBend'];
function treeGeo(g,x,y,z,s,kind){if(g!==NULLGB&&!/kenneytrees|nort/.test(location.hash||'')){treeGeo0(NULLGB,x,y,z,s,kind);const s0=g.a.length;realTree(g,x,y,z,s,kind,hsh(x*.7,z*1.3));if(g.pieces)g.rec(s0,x,z,2.6*s);return}
 if(kon('kt')&&g!==NULLGB){treeGeo0(NULLGB,x,y,z,s,kind);const L=kind===4?TPALM:kind?TROUND:TPINE,nm=L[(hsh(x,z)*L.length)|0],m=KM[nm];
  if(m){addKM(g,nm,x,y-.05,z,hsh(z,x)*6.283,(kind===4?6.6:kind?6.2:7.2)*s/m.max[1]);return}}treeGeo0(g,x,y,z,s,kind)}
function treeGeo0(g,x,y,z,s,kind){const L={t:T.leaf,r:2.5},Wd={t:T.wood,r:1};
 if(kind===4){g.add(CYL7,col(0xb08860),[x,y+3*s,z],[.3*s,6*s,.3*s],[0,0,.08],Wd);for(let i=0;i<7;i++){const a=i/7*Math.PI*2;g.add(BOX,col(0x4fae4a),[x+Math.cos(a)*1.7*s,y+5.9*s,z+Math.sin(a)*1.7*s],[3.6*s,.22*s,1.1*s],[0,-a,-.38],L)}g.add(SPHL,col(0x6b4a2a),[x,y+5.9*s,z],[.5*s,.5*s,.5*s])}
 else if(kind){g.add(CYL7,col(0x9a6a43),[x,y+1.4*s,z],[.36*s,2.8*s,.36*s],0,Wd);const c=col([0x5cae48,0x6cbd52,0x4b9c40][kind%3]);
  g.add(SPHL,c,[x,y+4.1*s,z],[2.2*s,2.0*s,2.2*s],[0,R()*3,0],L);g.add(SPHL,c,[x+.9*s,y+5.0*s,z-.5*s],[1.5*s,1.4*s,1.5*s],[0,R()*3,0],L);g.add(SPHL,c,[x-.8*s,y+4.8*s,z+.6*s],[1.4*s,1.3*s,1.4*s],0,L)}
 else{g.add(CYL7,col(0x8a5a33),[x,y+1.1*s,z],[.33*s,2.2*s,.33*s],0,Wd);const c=col(R()<.5?0x3b8f46:0x47a04b);
  g.add(CONE7,c,[x,y+3.4*s,z],[2.4*s,3.0*s,2.4*s],0,L);g.add(CONE7,c,[x,y+5.0*s,z],[1.9*s,2.6*s,1.9*s],0,L);g.add(CONE7,c,[x,y+6.4*s,z],[1.3*s,2.2*s,1.3*s],0,L)}}
function tree(x,z,s,kind){grp(x,z,1.2*s,'tree');const y=H(x,z);treeGeo(W,x,y,z,s,kind);const t={x,z,r:.7*s,top:y+7*s};trees.push(t);W.cur.tr.push(t);ungrp()}
// --- town: sidewalks, buildings, park ---
let towerTop=0;
const BLOCKS=[];for(const bx of [-75,-25,25,75])for(const bz of [-75,-25,25,75])BLOCKS.push([bx,bz]);
for(const[bx,bz]of BLOCKS)for(let i=0;i<4;i++)for(let j=0;j<4;j++){const tx=bx-15.525+i*10.35,tz=bz-15.525+j*10.35;grp(tx,tz,5,'walk');W.add(BOX,col(0xffffff),[tx,GROUND+.15,tz],[10.25+(i===0||i===3?-.1:0),.32,10.25+(j===0||j===3?-.1:0)],0,{t:T.walk,r:2});W.add(BOX,col(0xb9b5ad),[tx,GROUND+.12,tz],[10.35,.24,10.35],0,{t:T.concrete,r:3});addBox(tx,tz,10.35,10.35,WALK,0,true);ungrp()}
for(const[bx,bz]of BLOCKS){
 if(bx===25&&bz===-25){W.add(BOX,col(0x63b34a),[bx,WALK+.04,bz],[34,.1,34],0,{t:T.grass,r:7});W.add(BOX,col(0xc9b38c),[bx,WALK+.07,bz],[34,.1,3],0,{t:T.dirt,r:3});W.add(BOX,col(0xc9b38c),[bx,WALK+.07,bz],[3,.1,34],0,{t:T.dirt,r:3});
  grp(bx,bz,6,'fountain');W.add(CYL20,col(0xd8dde2),[bx,WALK+.5,bz],[6,1,6],0,{t:T.concrete,r:3});W.add(CYL20,col(0x4fc3ff,.55),[bx,WALK+.95,bz],[5.3,.2,5.3]);W.add(CYL,col(0xd8dde2),[bx,WALK+2,bz],[.8,3,.8],0,{t:T.concrete,r:2});
  W.add(CYL,col(0xd8dde2),[bx,WALK+3.5,bz],[2.2,.4,2.2],0,{t:T.concrete,r:2});W.add(SPHL,col(0x8fe0ff,.7),[bx,WALK+4.2,bz],[1.1,.8,1.1]);addSolid({x:bx,z:bz,r:6.3,top:WALK+1.2,plane:false});ungrp();
  for(const[ox,oz]of [[-11,-11],[11,-11],[-11,11],[11,11],[-12,4],[12,-4]])tree(bx+ox,bz+oz,.9,1);
  for(const[ox,oz,yw]of [[-6,9,0],[6,-9,Math.PI],[9,6,Math.PI/2],[-9,-6,-Math.PI/2]]){W.add(BOX,col(0x8a5a33),[bx+ox,WALK+.55,bz+oz],[2.6,.14,.7],[0,yw,0],{t:T.wood,r:1});W.add(BOX,col(0x8a5a33),[bx+ox-Math.sin(yw)*.3,WALK+.95,bz+oz-Math.cos(yw)*.3],[2.6,.6,.1],[0,yw,0],{t:T.wood,r:1})}continue}
 if(bx===-25&&bz===25){const b=building(bx,bz,22,22,60,0xe9edf1,WALK,T.curtain);towerTop=b.top;W.add(CYL7,col(0xff8a1f),[bx,towerTop+3,bz],[.25,6,.25]);
  W.add(CYL,col(0xffd166,.4),[bx-6,towerTop+.05,bz+6],[4.5,.1,4.5]);continue}
 const pc=()=>PAL[(R()*PAL.length)|0];
 if(R()<.45){const alongX=R()<.5;for(const o of [-9,9]){const h=10+R()*22;alongX?building(bx+o,bz,16,35,h,pc()):building(bx,bz+o,35,16,h,pc())}}
 else for(const ox of [-9,9])for(const oz of [-9,9])building(bx+ox,bz+oz,15,15,8+R()*24,pc())}
// --- street furniture: lights, traffic lights, hydrants, bins ---
const LAMPS=[];
function streetLight(x,z,yaw){grp(x,z,1.5,'light');LAMPS.push([x+Math.sin(yaw)*2.1,z+Math.cos(yaw)*2.1]);W.add(CYL7,col(0x3d434a),[x,WALK+3.8,z],[.14,7.6,.14],0,{t:T.metal,r:1});W.add(CYL7,col(0x3d434a),[x,WALK+.3,z],[.3,.6,.3]);
 const ax=x+Math.sin(yaw)*1.1,az=z+Math.cos(yaw)*1.1;W.add(BOX,col(0x3d434a),[ax,WALK+7.5,az],[.16,.16,2.2],[0,yaw,0]);W.add(BOX,col(0x2b3036),[x+Math.sin(yaw)*2.1,WALK+7.35,z+Math.cos(yaw)*2.1],[.6,.25,1.0],[0,yaw,0]);
 W.add(BOX,col(0xfff3c0,.9),[x+Math.sin(yaw)*2.1,WALK+7.2,z+Math.cos(yaw)*2.1],[.45,.06,.8],[0,yaw,0]);ungrp()}
for(const v of GRID)for(let k=0;k<4;k++){const a=-100+k*50+15,b=a+20;for(const s of [-1,1]){
 if(Math.abs(v+s*4.9)<108){streetLight(v+s*4.9,a,s>0?-Math.PI/2:Math.PI/2);streetLight(a+20,v+s*4.9,s>0?Math.PI:0)}}}
function trafficLight(x,z,yaw){grp(x,z,1,'light');W.add(CYL7,col(0x2b3036),[x,WALK+2.6,z],[.13,5.2,.13]);for(const k of [0,1]){const y2=yaw+k*Math.PI/2;const hx=x+Math.sin(y2)*.35,hz=z+Math.cos(y2)*.35;
 W.add(BOX,col(0x2b3036),[hx,WALK+4.6,hz],[.55,1.5,.42],[0,y2,0]);[0xff3b30,0xffcc00,0x34c759].forEach((c,i)=>W.add(BOX,col(c,i===2-k*2?.95:.25),[hx+Math.sin(y2)*.22,WALK+5.05-i*.45,hz+Math.cos(y2)*.22],[.28,.28,.06],[0,y2,0]))}ungrp()}
for(const ix of GRID)for(const iz of GRID){if(Math.abs(ix)===100&&Math.abs(iz)===100)continue;trafficLight(ix+4.9,iz+4.9,Math.PI*.25);trafficLight(ix-4.9,iz-4.9,Math.PI*1.25)}
for(let i=0;i<40;i++){const[bx,bz]=BLOCKS[(R()*16)|0],side=(R()*4)|0,t=(R()-.5)*30,ox=side<2?(side?20:-20):t,oz=side<2?t:(side===2?20:-20),x=bx+ox,z=bz+oz,k=R();grp(x,z,.6,'prop');
 if(k<.33){W.add(CYL7,col(0xd62828),[x,WALK+.45,z],[.22,.9,.22]);W.add(SPHL,col(0xd62828),[x,WALK+.95,z],[.22,.18,.22])}
 else if(k<.66){W.add(CYL7,col(0x4b6b4f),[x,WALK+.55,z],[.35,1.1,.35],0,{t:T.metal,r:1})}
 else{W.add(BOX,col(0x1d4ed8),[x,WALK+.75,z],[.55,1.0,.5]);W.add(CYL7,col(0x1d4ed8),[x,WALK+1.25,z],[.27,.55,.27],[0,0,Math.PI/2])}ungrp()}
// --- windmills ---
const windmills=[];
for(const[ox,oz,yw]of [[-20,12,.4],[12,-16,.9],[24,18,.2]]){const x=HILL[0]+ox,z=HILL[1]+oz,y=H(x,z)-.5;grp(x,z,2,'mill');
 W.add(CYL,col(0xf4f6f8),[x,y+8,z],[1.1,16,1.1],0,{t:T.siding,r:2});W.add(CYL,col(0xd9d4cc),[x,y+.8,z],[2,1.6,2],0,{t:T.concrete,r:2});W.add(BOX,col(0xd9834a),[x,y+16.4,z],[1.8,1.6,2.6],[0,yw,0],{t:T.wood,r:1});
 windmills.push({x,y:y+16.4,z,yw,g:W.cur});addSolid({x,z,r:2,top:y+17,plane:true});ungrp()}
// --- lighthouse ---
const LH=(()=>{const x=ISLET[0],z=ISLET[1],y=H(x,z)-.5;grp(x,z,3,'lighthouse');
 for(let i=0;i<5;i++){const r0=3-i*.18;W.add(CYL20,col(i%2?0xffffff:0xe63946),[x,y+2+i*4,z],[r0,4,r0],0,{t:T.concrete,r:3})}
 W.add(CYL,col(0x2b3440),[x,y+20.4,z],[3.6,.8,3.6]);W.add(CYL,col(0xe63946),[x,y+25.4,z],[2.2,.6,2.2]);W.add(CONE,col(0xe63946),[x,y+27,z],[2.4,2.6,2.4]);
 addSolid({x,z,r:3.3,top:y+28,plane:true});addBox(x,z,4.4,4.4,y+20.8,y);const gg=W.cur;ungrp();return{x,y,z,g:gg}})();
for(let i=0;i<60;i++){const a=R()*Math.PI*2,d=10+R()*70,x=MOUNT[0]+Math.cos(a)*d,z=MOUNT[1]+Math.sin(a)*d,y=H(x,z);if(y<1)continue;
 const s=1+R()*2.5;W.add(SPHL,col(R()<.5?0x8c8a86:0x9e9b95),[x,y+s*.3,z],[s,s*.7,s*1.1],[0,R()*3,0],{t:T.concrete,r:3})}
function pier(x0,z0,x1,z1,w,top){top=top||3.7;const L=dist2(x0,z0,x1,z1),yaw=Math.atan2(x1-x0,z1-z0),cx=(x0+x1)/2,cz=(z0+z1)/2;
 W.add(BOX,col(0xb07a48),[cx,top-.3,cz],[w,.6,L],[0,yaw,0],{t:T.wood,r:2});for(let t=0;t<=1.001;t+=1/Math.max(1,Math.round(L/8)))for(const s of [-1,1]){const px=x0+(x1-x0)*t+Math.cos(yaw)*s*w*.45,pz=z0+(z1-z0)*t-Math.sin(yaw)*s*w*.45;W.add(CYL7,col(0x6b4a2a),[px,top-5.7,pz],[.35,11,.35],0,{t:T.wood,r:1})}
 return addBox(cx,cz,Math.abs(Math.sin(yaw))*L+Math.abs(Math.cos(yaw))*w,Math.abs(Math.cos(yaw))*L+Math.abs(Math.sin(yaw))*w,top,1.5)}
pier(0,318,0,352,6);pier(-300,0,-338,0,6);
// --- ROBOT HQ ---
(()=>{const x=HQ[0],z=HQ[1],M={t:T.metal,r:3},Cc={t:T.concrete,r:4};
 for(let k=-120;k<=120;k+=60){W.add(BOX,col(0xffd166),[x+k,4.03,z],[.8,.06,260]);W.add(BOX,col(0xffd166),[x,4.03,z+k],[260,.06,.8])}
 W.add(CYL20,col(0x1d4ed8),[x,4.05,z],[42,.1,42]);W.add(CYL20,col(0xc0c7cf),[x,4.08,z],[38,.1,38]);W.add(CYL20,col(0xd62828),[x,4.11,z],[34,.1,34]);
 W.add(BOX,col(0xb4bcc6),[x,9,z],[34,10,34],0,Cc);W.add(BOX,col(0x1d4ed8),[x,14.2,z],[35,.6,35]);addBox(x,z,34,34,14.5,0);
 for(const s of [-1,1])W.add(BOX,col(0x2b3440),[x+s*17.1,7,z],[.3,5,10]);W.add(BOX,col(0x2b3440),[x,7,z+17.1],[10,5,.3]);
 W.add(CYL20,col(0xd3d8de),[x,47,z],[6,66,6],0,M);for(let y=22;y<80;y+=10)W.add(CYL20,col(y%20?0xd62828:0x1d4ed8),[x,y,z],[6.3,1.4,6.3]);
 W.add(CYL20,col(0x9aa5b1),[x,81,z],[10,2,10],0,Cc);W.add(CYL20,col(0x67f0ff,.8),[x,82.1,z],[9,.2,9]);addSolid({x,z,r:7,top:82,plane:true});addBox(x,z,15,15,82,14);
 const HC=[0xd62828,0x1d4ed8,0xf2b705,0xc0c7cf,0x17b3a3];
 for(let i=0;i<5;i++){const hx=x-100+i*50,hz=z-95;W.add(BOX,col(0xe8edf1),[hx,13,hz],[40,18,30],0,M);W.add(CYL20,col(HC[i]),[hx,22,hz],[15,40.2,15],[0,0,Math.PI/2],M);
  W.add(BOX,col(0x2b3440),[hx,11,hz+15.05],[24,14,.4]);W.add(BOX,col(HC[i]),[hx,19,hz+15.2],[26,1.4,.4]);for(let k=0;k<3;k++)W.add(BOX,col(0xffd166,.9),[hx-8+k*8,4.2,hz+22],[2,.15,6]);addBox(hx,hz,40,30,37,0)}
 const px=x+105,pz=z+30;W.add(BOX,col(0xffffff),[px,11,pz],[26,14,30],0,Cc);[0xd62828,0xff8a1f,0xf2d06b,0x2fb36a,0x1d4ed8,0x8b5cf6].forEach((c,i)=>W.add(BOX,col(c),[px-13.1,6+i*1.6,pz],[.3,1.5,30]));
 W.add(BOX,col(0x2b3440),[px-13.15,9,pz],[.4,9,12]);addBox(px,pz,26,30,18,0);
 for(const[hx,hz]of [[x-60,z+85],[x-20,z+85],[x+20,z+85]]){W.add(CYL20,col(0x2b3440),[hx,4.08,hz],[9,.16,9]);W.add(CYL20,col(0xffd166),[hx,4.18,hz],[8,.04,8]);W.add(CYL20,col(0x2b3440),[hx,4.2,hz],[7.2,.04,7.2]);
  W.add(BOX,col(0xffffff),[hx-2.2,4.25,hz],[1.1,.04,6]);W.add(BOX,col(0xffffff),[hx+2.2,4.25,hz],[1.1,.04,6]);W.add(BOX,col(0xffffff),[hx,4.25,hz],[3.4,.04,1.1])}
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2,lx=x+Math.cos(a)*140,lz=z+Math.sin(a)*140;if(Math.abs(lz-245)<16)continue;W.add(CYL7,col(0x9aa5b1),[lx,9,lz],[.3,10,.3],0,M);W.add(SPHL,col(0xfff3a0,1),[lx,14.4,lz],[.7,.7,.7])}
 for(let i=0;i<20;i++){const a=i/20*Math.PI*2+.1,tx=x+Math.cos(a)*158,tz=z+Math.sin(a)*158;if(H(tx,tz)>1)tree(tx,tz,1.1,4)}
 pier(x+150,z+10,x+190,z+10,8)})();
// --- SHOP island ---
(()=>{const x=SHOP[0],z=SHOP[1];
 W.add(BOX,col(0xf4d9b0),[x,7.6,z-12],[70,7.2,30],0,{t:T.store,r:[7,7.2]});W.add(BOX,col(0xf4e7cf),[x,18.6,z-12],[70,14.8,30],0,{t:T.plaster,r:4.9});
 W.add(BOX,col(0xd62828),[x,26.4,z-12],[71,1.2,31],0,{t:T.concrete,r:4});
 for(let i=0;i<14;i++)W.add(BOX,col(i%2?0xffffff:0xd62828),[x-32.5+i*5,12.3,z+5.5],[5,.5,7],[-.25,0,0]);
 addBox(x,z-12,70,30,27,0);
 W.add(CYL20,col(0x2fb36a),[x,4.06,z+14],[9,.12,9]);for(let i=0;i<4;i++)W.add(CYL20,col(i%2?0xffffff:0xff8a1f),[x,4.01+i*.01,z+30],[44-i*9,.06,44-i*9]);
 for(let i=0;i<18;i++){const a=i/18*Math.PI*2,tx=x+Math.cos(a)*100,tz=z+Math.sin(a)*100;if(tz>z+70&&Math.abs(tx-x)<16)continue;tree(tx,tz,1,4)}
 for(const s of [-1,1]){W.add(CYL7,col(0xc0c7cf),[x+s*45,14,z+18],[.3,20,.3],0,{t:T.metal,r:1});W.add(BOX,col(s<0?0x1d4ed8:0xd62828),[x+s*45+s*2.5,21,z+18],[5,3,.15])}
 pier(x,z+100,x,z+140,8)})();
for(const p of PLOTS){for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.3;tree(p.x+Math.cos(a)*40,p.z+Math.sin(a)*40,.9,4)}}
// --- power core spots ---
const SPOTS=[];
function spot(x,y,z,need,hr){SPOTS.push({x,y,z,need:need||null,hr:hr||30})}
for(const[x,z]of [[-50,-75],[75,50],[0,-190],[-200,0],[90,170],[-90,170],[-10,250]])spot(x,H(x,z)+1.8,z);
spot(172,H(172,0)+4.8,0);
const tall=buildings.filter(b=>b.top<60).sort((a,b)=>b.top-a.top).slice(0,4);
for(const b of tall)spot(b.cx,b.top+1.8,b.cz,'high');
spot(-25,towerTop+1.8,25,'high');
spot(MOUNT[0],H(MOUNT[0],MOUNT[1])+1.8,MOUNT[1]);
spot(-165,H(-165,-235)+1.8,-235);
spot(HILL[0],H(HILL[0],HILL[1])+1.8,HILL[1]);
spot(LAKE[0],1.6,LAKE[1]);
spot(LH.x,LH.y+22.6,LH.z,'sea',150);
spot(325,Math.max(H(325,315),0)+1.8,315,'sea',150);
spot(0,Math.max(H(0,-300),0)+1.8,-300);
spot(130,H(130,-230)+1.8,-230);
spot(-90,H(-90,230)+1.8,230);

// --- suburbs: houses along the north road ---
const ROOFC=[0x8b3a2f,0x4a4f57,0x6b4a3a,0x2f4f6f,0x7a5a3a],WALLC=[0xf3e6cf,0xd9e8f0,0xf5d5c8,0xe0ecd2,0xf7f1e3,0xe9dff2];
const KHOUSE=['h-a','h-b','h-c','h-d','h-e','h-f','h-h','h-i','h-j','h-l','h-n','h-o','h-r','h-s','h-t','h-u'],KH={top:0};
function houseGeo(g,x,z,yaw,wall,roof){if(kon('kh')&&g===W){const y=H(x,z),c=Math.cos(yaw),sn=Math.sin(yaw);g.add(BOX,col(0xb8b2a6),[x,y-.8,z],[10,2.4,9],[0,yaw,0],{t:T.concrete,r:3});
  const nm=KHOUSE[(hsh(x*.3,z*.7)*KHOUSE.length)|0],q=Math.round(yaw/(Math.PI/2))&1,r=kPlace(g,nm,x,z,y+.4,q?9:10,q?10:9,yaw,{tint:c3(wall).map(v=>.35+.65*v),roof:c3(roof),uo:Math.floor(hsh(z,x)*500)},.98);KH.top=r.top;return y}
 return houseGeo0(g,x,z,yaw,wall,roof)}
function houseGeo0(g,x,z,yaw,wall,roof){const y=H(x,z),c=Math.cos(yaw),sn=Math.sin(yaw),Lw=(lx,ly,lz)=>[x+lx*c+lz*sn,y+ly,z-lx*sn+lz*c],WH=col(0xffffff);
 g.add(BOX,col(0xb8b2a6),Lw(0,-.8,0),[10,2.4,9],[0,yaw,0],{t:T.concrete,r:3});
 g.add(BOX,col(wall),Lw(0,2.5,0),[9,4.2,8],[0,yaw,0],{t:T.siding,r:3});
 g.add(GBL(8,3.1,9,.6),col(roof),Lw(0,4.6,0),O3,[0,yaw+Math.PI/2,0],{t:T.rooftile,r:2.4});
 g.add(BOX,col(0x9a5a3a),Lw(2.4,6.6,-1.2),[1,2.6,1],[0,yaw,0],{t:T.brick,r:2});
 g.add(BOX,col(0x7a4a2a),Lw(0,1.6,4.02),[1.3,2.4,.12],[0,yaw,0],{t:T.wood,r:1.3});g.add(BOX,col(0xd9b44a,.3),Lw(.45,1.6,4.1),[.12,.12,.08],[0,yaw,0]);
 g.add(BOX,col(0xbfbab0),Lw(0,.25,4.7),[2.4,.5,1.2],[0,yaw,0],{t:T.concrete,r:2});
 for(const[lx,lz,ry]of [[-2.8,4.02,0],[2.8,4.02,0],[4.52,0,Math.PI/2],[-4.52,0,Math.PI/2],[-2,-4.02,0],[2,-4.02,0]]){g.add(BOX,WH,Lw(lx,2.6,lz),[1.6,1.5,.12],[0,yaw+ry,0]);
  g.add(BOX,col(0xffffff),Lw(lx+(ry?0:0),2.6,lz+(ry?0:Math.sign(lz)*.03)),[1.25,1.15,.14],[0,yaw+ry,0],{t:T.glass,r:[1.25,1.15]})}
 return y}
const ZONES=[[-34,-282,34,-110],[112,48,222,182],[126,-48,166,-6]];
const inZone=(x,z,pad)=>ZONES.some(([a,b,c,d])=>x>a-(pad||0)&&x<c+(pad||0)&&z>b-(pad||0)&&z<d+(pad||0));
(()=>{let i=0;for(let zc=-134;zc>=-256;zc-=24)for(const sx of [-1,1]){i++;const x=sx*17,yaw=sx>0?-Math.PI/2:Math.PI/2;grp(x,zc,6,'house');const y=houseGeo(W,x,zc,yaw,WALLC[i%WALLC.length],ROOFC[i%ROOFC.length]);addBox(x,zc,8,9,kon('kh')?KH.top:y+7.5,y-2);
  const gy=Math.max(H(sx*9,zc+2.5),H(sx*13,zc+2.5));W.add(BOX,col(0xcfcac0),[sx*9,gy+.06,zc+2.6],[8.6,.18,3.2],0,{t:T.concrete,r:3});
  W.add(BOX,col(0x2b3440),[sx*5.6,H(sx*5.6,zc-3)+.7,zc-3],[.14,1.4,.14]);W.add(RB(.55,.45,.8,.12),col([0x1d4ed8,0xd62828,0x2b2f36][i%3]),[sx*5.6,H(sx*5.6,zc-3)+1.5,zc-3]);
  for(let fz=zc-11;fz<=zc+11;fz+=1.25){if(fz>zc+.8&&fz<zc+4.4)continue;const fy=H(sx*6.6,fz);W.add(BOX,col(0xffffff),[sx*6.6,fy+.55,fz],[.14,1.1,.14])}
  for(const[a,b]of [[zc-11,zc+.8],[zc+4.4,zc+11]])for(const ry of [.45,.85]){const mz=(a+b)/2;W.add(BOX,col(0xffffff),[sx*6.6,H(sx*6.6,mz)+ry,mz],[.08,.1,b-a])}
  ungrp();tree(sx*25,zc-6,.9+R()*.3,1+(i%3))}})();
// --- farm ---
const COWS=[];
(()=>{const bx=168,bz=100,by=H(bx,bz);grp(bx,bz,11,'barn');
 W.add(BOX,col(0x9aa0a6),[bx,by-.6,bz],[15,2,21],0,{t:T.concrete,r:3});W.add(BOX,col(0xc0392b),[bx,by+4.6,bz],[14,9,20],0,{t:T.siding,r:3});
 W.add(GBL(14,5.5,20,.7),col(0x5a5f66),[bx,by+9.1,bz],O3,0,{t:T.metal,r:2});
 for(const s of [-1,1]){W.add(BOX,col(0xffffff),[bx,by+4.6,bz+s*10.02],[14.2,.4,.1]);W.add(BOX,col(0xffffff),[bx+s*7.02,by+4.6,bz],[.1,.4,20.2])}
 W.add(BOX,col(0x7a2420),[bx,by+3,bz+10.08],[6,6,.12],0,{t:T.wood,r:2});W.add(BOX,col(0xffffff),[bx,by+3,bz+10.16],[6.2,.35,.08],[0,0,.8]);W.add(BOX,col(0xffffff),[bx,by+3,bz+10.16],[6.2,.35,.08],[0,0,-.8]);
 W.add(BOX,col(0xffffff),[bx,by+3,bz+10.16],[6.2,.3,.08]);W.add(BOX,col(0xffffff),[bx,by+6.2,bz+10.16],[6.4,.3,.08]);
 addBox(bx,bz,14,20,by+11,by-2);ungrp();
 const sx=184,sz=88,sy=H(sx,sz);grp(sx,sz,3,'silo');W.add(CYL20,col(0xc9ccd0),[sx,sy+7,sz],[3,14,3],0,{t:T.metal,r:2});W.add(SPHM,col(0xb3322a),[sx,sy+14,sz],[3.05,2.2,3.05]);
 for(let y=2;y<14;y+=3)W.add(CYL20,col(0x8f959b),[sx,sy+y,sz],[3.08,.2,3.08]);addSolid({x:sx,z:sz,r:3.2,top:sy+16,plane:true});ungrp();
 // fenced pasture
 const fx0=128,fx1=212,fz0=124,fz1=176;const post=(x,z)=>{const y=H(x,z);W.add(BOX,col(0x8a5a33),[x,y+.7,z],[.22,1.4,.22],0,{t:T.wood,r:1})};
 const rail=(x0,z0,x1,z1)=>{const L=dist2(x0,z0,x1,z1),n=Math.ceil(L/4);for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,ax=lerp(x0,x1,t0),az=lerp(z0,z1,t0),bx2=lerp(x0,x1,t1),bz2=lerp(z0,z1,t1),mx=(ax+bx2)/2,mz=(az+bz2)/2,yy=H(mx,mz);post(ax,az);
  for(const h of [.5,1.05])W.add(BOX,col(0xa0703c),[mx,yy+h,mz],[Math.abs(bx2-ax)+.1,.12,Math.abs(bz2-az)+.1],0,{t:T.wood,r:1})}};
 rail(fx0,fz0,fx1,fz0);rail(fx1,fz0,fx1,fz1);rail(fx1,fz1,fx0,fz1);rail(fx0,fz1,fx0,fz0);
 // crop field
 for(let r=0;r<10;r++){const z=56+r*3.4;for(let x=118;x<160;x+=6){const y=H(x+3,z);W.add(BOX,col(r%2?0x7cb342:0xc9a64a),[x+3,y+.45,z],[6.1,.9,1.6],0,{t:T.leaf,r:1.5})}
  W.add(BOX,col(0x8d6e4b),[139,H(139,z+1.7)+.1,z+1.7],[42,.2,1.8],0,{t:T.dirt,r:2})}
 for(const[x,z]of [[150,110],[154,113],[146,114],[196,106]]){const y=H(x,z);W.add(CYL20,col(0xe0c068),[x,y+.9,z],[1.1,1.6,1.1],[0,0,Math.PI/2],{t:T.leaf,r:1.2})}
 // cows
 const cowM=build(g=>{const Wt=col(0xf4f4f0),Bk=col(0x23262b);g.add(RB(1.3,1.1,2.3,.3),Wt,[0,1.45,0]);for(const[x,y,z,w,h,d]of [[.66,1.6,.3,.02,.6,.7],[-.66,1.4,-.4,.02,.5,.6],[0,2.01,-.2,.6,.02,.8],[.66,1.3,-.7,.02,.4,.5]])g.add(BOX,Bk,[x,y,z],[w,h,d]);
  g.add(RB(.75,.7,.85,.2),Wt,[0,1.75,1.45]);g.add(RB(.6,.38,.3,.1),col(0xf2b8b0),[0,1.55,1.88]);g.add(BOX,Bk,[.2,1.9,1.88],[.1,.1,.04]);g.add(BOX,Bk,[-.2,1.9,1.88],[.1,.1,.04]);
  for(const s of [-1,1]){g.add(BOX,col(0xe8e0c8),[s*.32,2.15,1.35],[.08,.25,.08]);g.add(BOX,Bk,[s*.45,1.95,1.25],[.3,.12,.2])}
  for(const[x,z]of [[.4,.8],[-.4,.8],[.4,-.8],[-.4,-.8]])g.add(BOX,Wt,[x,.45,z],[.24,.9,.24]);g.add(BOX,Bk,[0,1.4,-1.25],[.08,.8,.08])});
 for(let i=0;i<5;i++){const x=140+i*14,z=136+(i%2)*18,n=addRoot(node(cowM));COWS.push({x,z,tx:x,tz:z,yaw:R()*6,n,wait:R()*4,moo:0})}
 // gas station
 const gx=146,gz=-27,gy=H(gx,gz);grp(gx,gz,13,'station');W.add(BOX,col(0xcfcac0),[gx,gy-.4,gz],[30,1.2,26],0,{t:T.concrete,r:4});W.add(BOX,col(0x8f8b84),[gx-8,gy+.25,gz+13.5],[8,.2,3],0,{t:T.concrete,r:3});
 W.add(RB(16,.8,11,.25),col(0xf4f4f4),[gx-2,gy+6,gz+2]);W.add(BOX,col(0xd62828),[gx-2,gy+5.9,gz+2],[16.1,.4,11.1]);
 for(const[x,z]of [[-8,-2],[4,-2],[-8,6],[4,6]]){W.add(CYL20,col(0xd8dde2),[gx+x,gy+3,gz+z],[.3,6,.3],0,{t:T.metal,r:1});addSolid({x:gx+x,z:gz+z,r:.5,top:gy+6.2,plane:false})}
 for(const x of [-5,1]){W.add(BOX,col(0xbfbab0),[gx+x,gy+.4,gz+2],[1.6,.4,7],0,{t:T.concrete,r:2});for(const z of [-.5,4.5]){W.add(RB(.9,1.7,.7,.15),col(0xd62828),[gx+x,gy+1.4,gz+z]);W.add(BOX,col(0x2b2f36),[gx+x,gy+1.8,gz+z+.36],[.5,.35,.02]);
  addSolid({x:gx+x,z:gz+z,r:.7,top:gy+2.3,plane:false})}}
 building(gx+6,gz-9,14,7,5,0xf2d06b,gy,T.plaster);
 W.add(CYL7,col(0x6b7078),[gx-12,gy+5,gz+11],[.25,10,.25]);W.add(RB(4,2.6,.5,.2),col(0xffffff),[gx-12,gy+10,gz+11]);W.add(BOX,col(0xd62828,.4),[gx-12,gy+10,gz+11.27],[3.4,1.9,.04]);ungrp();
})();
// --- bushes and flowers along the roads ---
const FLW=[0xff5d8f,0xffd166,0xffffff,0x8b5cf6,0xff8a1f];
for(let i=0;i<340;i++){const r=ROADS[(R()*ROADS.length)|0],t=R(),x0=lerp(r[0][0],r[1][0],t),z0=lerp(r[0][1],r[1][1],t),dx=r[1][0]-r[0][0],dz=r[1][1]-r[0][1],L=Math.hypot(dx,dz)||1,side=R()<.5?-1:1,off=7+R()*12;
 const x=x0-dz/L*off*side,z=z0+dx/L*off*side,h=H(x,z);if(dist2(x,z,ZC[0],ZC[1])<140||h<2.4||h>40||inTown(x,z)||inZone(x,z,2)||Math.abs(z-170)<20&&Math.abs(x)<125)continue;
 if(R()<.55){const s=.7+R()*.7,c=col(R()<.5?0x3f8f3c:0x4f9e46);W.add(SPHL,c,[x,h+.6*s,z],[1.3*s,1*s,1.2*s],[0,R()*3,0],{t:T.leaf,r:1.5});W.add(SPHL,c,[x+.8*s,h+.5*s,z+.3],[.9*s,.8*s,.9*s],[0,R()*3,0],{t:T.leaf,r:1.5})}
 else{const fc=FLW[(R()*FLW.length)|0];W.add(CYL7,col(0x4f9e46),[x,h+.05,z],[1.2,.1,1.2],0,{t:T.leaf,r:1});for(let k=0;k<6;k++){const a=k*1.1,rr=.3+k*.12;W.add(SPHL,col(fc),[x+Math.cos(a)*rr,h+.3,z+Math.sin(a)*rr],[.22,.18,.22])}}}
for(const[bx,bz]of [[25,-25]])for(let k=0;k<10;k++){const a=k/10*Math.PI*2,x=bx+Math.cos(a)*15.5,z=bz+Math.sin(a)*15.5;if(Math.abs(Math.cos(a))<.15||Math.abs(Math.sin(a))<.15)continue;W.add(SPHL,col(0x3f8f3c),[x,WALK+.7,z],[1.2,.9,1.2],0,{t:T.leaf,r:1.5})}

const BEACONS={t1:[0,44],t2:[75,100],t3:[0,145],t4:[-70,185],t5:[0,360],f1:[50,25],k1:[-100,-62],m1:[75,-50],m2:[70,185],m3:[-700,120],m4:[-345,0],m5:[-205,8],m6:[100,40],m7:[25,2],m8:[-832,160],m9:[150,350],m10:[30,150],m11:[-20,185],m12:[-100,-30],m13:[0,262],m14:[-50,0],m15:[160,0],m16:[245,-245],m17:[290,250],m18:[330,215],m19:[100,185],m20:[-215,12]};
let tries=0;while(trees.length<380&&tries<14000){tries++;const x=(R()*2-1)*430,z=(R()*2-1)*430,h=H(x,z);
 if(h<2.4||h>50||Math.abs(x)<126&&Math.abs(z)<126)continue;if(Math.abs(z-170)<24&&Math.abs(x)<128)continue;if(nearRoad(x,z,8))continue;
 if(SPOTS.some(s=>dist2(s.x,s.z,x,z)<6))continue;if(windmills.some(w=>dist2(w.x,w.z,x,z)<9))continue;if(Object.values(BEACONS).some(b=>dist2(b[0],b[1],x,z)<10))continue;
if(dist2(x,z,-175,-225)<8||inZone(x,z,8)||dist2(x,z,ZC[0],ZC[1])<150||Math.abs(x-STAD[0])<54&&Math.abs(z-STAD[1])<78)continue;tree(x,z,.8+R()*.65,R()<.4?1+((R()*3)|0):0)}
// ===================== V6 WORLD: zoo, bear island, tiger island, base rooms =====================
const ENCL=[],ROOMS=[];
(()=>{const P6={t:T.walk,r:2},CON={t:T.concrete,r:3},WD={t:T.wood,r:1};
 const zy=6;
 // plaza + ring path + spokes
 W.add(CYL20,col(0xe8e2d6),[ZC[0],zy+.1,ZC[1]],[34,.2,34],0,CON);W.add(CYL20,col(0xd6cfc1),[ZC[0],zy+.16,ZC[1]],[26,.2,26],0,P6);
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2,a2=(i+1)/48*Math.PI*2,r=96,x=ZC[0]+Math.cos((a+a2)/2)*r,z=ZC[1]+Math.sin((a+a2)/2)*r;W.add(BOX,col(0xe8e2d6),[x,zy+.1,z],[2*r*Math.sin(Math.PI/48)+.4,.2,7],[0,-(a+a2)/2+Math.PI/2,0],P6)}
 const ENTR=3*Math.PI/4;// toward the town
 const KINDS=['lion','elephant','giraffe','zebra','penguin','monkey','hippo'];const NAMES={lion:'Lions',elephant:'Elephants',giraffe:'Giraffes',zebra:'Zebras',penguin:'Penguins',monkey:'Monkeys',hippo:'Hippos'};
 const SC={lion:0xd9a441,elephant:0x8a8f96,giraffe:0xe0a030,zebra:0x2b2f36,penguin:0x1d4ed8,monkey:0x8a5a33,hippo:0x8b5cf6};
 for(let k=0;k<7;k++){const a=ENTR+(k+1)*Math.PI*2/8,cx=ZC[0]+Math.cos(a)*62,cz=ZC[1]+Math.sin(a)*62,kind=KINDS[k],yaw=Math.atan2(ZC[0]-cx,ZC[1]-cz);
  // spoke path from plaza
  const sx=ZC[0]+Math.cos(a)*36,sz=ZC[1]+Math.sin(a)*36;W.add(BOX,col(0xe8e2d6),[(sx+ZC[0]+Math.cos(a)*40)/2,zy+.08,(sz+ZC[1]+Math.sin(a)*40)/2],[6,.14,8],[0,-a+Math.PI/2,0],P6);
  // fence (square, 34 wide) around the enclosure
  const hw=17,c=Math.cos(yaw),sn=Math.sin(yaw),L=(lx,lz)=>[cx+lx*c+lz*sn,cz-lx*sn+lz*c];
  const fenceC=kind==='penguin'?0xc8e8ff:0x7a5230;
  for(const[ax,az,bx,bz]of [[-hw,-hw,hw,-hw],[hw,-hw,hw,hw],[hw,hw,-hw,hw],[-hw,hw,-hw,-hw]]){const n=8;for(let i=0;i<=n;i++){const t=i/n,[px,pz]=L(ax+(bx-ax)*t,az+(bz-az)*t);W.add(BOX,col(fenceC),[px,zy+1.1,pz],[.35,2.2,.35],[0,yaw,0],WD)}
   const[m1,m2]=L((ax+bx)/2,(az+bz)/2),len=Math.hypot(bx-ax,bz-az),ry=yaw+(Math.abs(bx-ax)>1?0:Math.PI/2);for(const hy of [.8,1.8])W.add(BOX,col(fenceC),[m1,zy+hy,m2],[len,.18,.18],[0,ry,0],WD)}
  // habitat props
  const H0=zy;
  if(kind==='lion'){for(const[lx,lz,s]of [[-6,-6,4],[-3,-9,2.5],[6,4,2]])W.add(SPHM,col(0xb59a74),[...L(lx,lz).slice(0,1),H0+s*.4,L(lx,lz)[1]],[s*1.3,s*.8,s],[0,R()*3,0],CON);
   W.add(BOX,col(0xb59a74),[L(-7,-7)[0],H0+3.2,L(-7,-7)[1]],[6,.8,4],[0,yaw+.4,.1],CON);W.add(CYL20,col(0xd8c48a),[cx,H0+.1,cz],[15,.2,15],0,{t:T.dirt,r:3})}
  if(kind==='elephant'){W.add(CYL20,col(0x6b4a2a),[L(5,-5)[0],H0+.1,L(5,-5)[1]],[7,.2,7],0,{t:T.dirt,r:2});W.add(CYL20,col(0x4aa3df,.25),[L(5,-5)[0],H0+.22,L(5,-5)[1]],[5,.06,5])}
  if(kind==='giraffe'){for(const[lx,lz]of [[-8,-8],[8,-9],[-9,7]]){const[x,z]=L(lx,lz);W.add(CYL7,col(0x8a6a43),[x,H0+3,z],[.35,6,.35],0,WD);W.add(CYL20,col(0x5a9e3a),[x,H0+6.4,z],[3.2,.8,3.2],0,{t:T.leaf,r:2})}}
  if(kind==='zebra'){for(let i=0;i<6;i++){const[x,z]=L((R()-.5)*26,(R()-.5)*26);W.add(SPHL,col(0x8fbf5a),[x,H0+.3,z],[1,.5,1],0,{t:T.leaf,r:1})}}
  if(kind==='penguin'){W.add(BOX,col(0x4ab3e8,.35),[cx,H0+.14,cz],[22,.2,14],[0,yaw,0]);for(const[lx,lz,s]of [[-10,8,3],[9,8,2.5],[0,11,2]]){const[x,z]=L(lx,lz);W.add(SPHM,col(0xf4f8fb),[x,H0+s*.4,z],[s*1.4,s,s],[0,R()*3,0])}}
  if(kind==='monkey'){for(const[lx,lz]of [[-7,-6],[7,-7],[0,6]]){const[x,z]=L(lx,lz);treeGeo(W,x,H0,z,1.1,2)}const[x,z]=L(5,5);W.add(BOX,col(0x8a5a33),[x,H0+3,z],[.3,6,.3],0,WD);W.add(BOX,col(0x8a5a33),[x-2,H0+3,z],[.3,6,.3],0,WD);W.add(BOX,col(0x8a5a33),[x-1,H0+5.8,z],[2.6,.3,.3],0,WD);W.add(CYL7,col(0xd9c38e),[x-1,H0+4.6,z],[.06,2.2,.06])}
  if(kind==='hippo'){W.add(CYL20,col(0x6b4a2a),[cx,H0+.1,cz],[11,.2,11],0,{t:T.dirt,r:2});W.add(CYL20,col(0x6aa0a8,.2),[cx,H0+.22,cz],[9,.06,9])}
  ENCL.push({kind,name:NAMES[kind],cx,cz,yaw,r:12.5});
  sign([NAMES[kind]],'#'+SC[kind].toString(16).padStart(6,'0'),...L(0,-hw-1.5).slice(0,1),H0+3.2,L(0,-hw-1.5)[1],yaw+Math.PI,6,3)}
 // entrance gate toward the town
 {const gx=ZC[0]+Math.cos(ENTR)*104,gz=ZC[1]+Math.sin(ENTR)*104,yaw=Math.atan2(ZC[0]-gx,ZC[1]-gz),c=Math.cos(yaw),sn=Math.sin(yaw);
  for(const s of [-1,1]){W.add(BOX,col(0x2fb36a),[gx+s*7*c,zy+4,gz-s*7*sn],[1.6,8,1.6],[0,yaw,0]);W.add(SPHM,col(0xffd166),[gx+s*7*c,zy+8.6,gz-s*7*sn],[1.2,1.2,1.2])}
  W.add(BOX,col(0x2fb36a),[gx,zy+7.6,gz],[16,1.4,1.2],[0,yaw,0]);sign(["Bailey's Island Zoo"],'#15803d',gx,zy+10.2,gz,yaw,13,3.4)}
 // benches, lamps and planters around the ring
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2+.2,x=ZC[0]+Math.cos(a)*90,z=ZC[1]+Math.sin(a)*90;if(i%2){W.add(BOX,col(0x8a5a33),[x,zy+.6,z],[2.4,.2,.8],[0,-a,0],WD);W.add(BOX,col(0x3a3d42),[x,zy+.3,z],[2.2,.6,.6],[0,-a,0])}
  else treeGeo(W,ZC[0]+Math.cos(a)*103,zy,ZC[1]+Math.sin(a)*103,1,1+(i%3))}
 // pedestal for the Animal Core in the middle of the plaza
 W.add(CYL20,col(0xc0c7cf),[ZC[0],zy+.7,ZC[1]],[3.2,1.4,3.2],0,{t:T.metal,r:2});W.add(CYL20,col(0x7dff9a,1),[ZC[0],zy+1.45,ZC[1]],[2.6,.1,2.6]);
 solids.push({x:ZC[0],z:ZC[1],r:3.4,top:zy+1.4,plane:false});
 // ---- Bear island (Alaskan brown bears): pines, rocks, a salmon pond ----
 for(let i=0;i<46;i++){const a=R()*Math.PI*2,r=12+R()*46,x=BEAR[0]+Math.cos(a)*r,z=BEAR[1]+Math.sin(a)*r,h=H(x,z);if(h<1.5||dist2(x,z,BEAR[0]+8,BEAR[1]-6)<14)continue;tree(x,z,.8+R()*.6,0)}
 for(let i=0;i<14;i++){const a=R()*Math.PI*2,r=8+R()*50,x=BEAR[0]+Math.cos(a)*r,z=BEAR[1]+Math.sin(a)*r,h=H(x,z);if(h<.5)continue;const s=1+R()*2.2;W.add(SPHM,col([0x8a8f96,0x6f747a,0x9aa0a6][i%3]),[x,h+s*.3,z],[s*1.3,s*.8,s],[0,R()*3,0],CON)}
 sign(['Bear Island','Alaskan brown bears'],'#7c4a1e',BEAR[0]+52,H(BEAR[0]+52,BEAR[1]+30)+3,BEAR[1]+30,Math.PI*.35,7,3.5);
 // ---- Tiger island: jungle, rocks, a pool ----
 for(let i=0;i<50;i++){const a=R()*Math.PI*2,r=10+R()*48,x=TIGER[0]+Math.cos(a)*r,z=TIGER[1]+Math.sin(a)*r,h=H(x,z);if(h<1.5||dist2(x,z,TIGER[0]-14,TIGER[1]+12)<12)continue;tree(x,z,.9+R()*.6,R()<.45?4:1+((R()*3)|0))}
 for(let i=0;i<10;i++){const a=R()*Math.PI*2,r=8+R()*45,x=TIGER[0]+Math.cos(a)*r,z=TIGER[1]+Math.sin(a)*r,h=H(x,z);if(h<.5)continue;const s=1+R()*2;W.add(SPHM,col(0xa89b8a),[x,h+s*.3,z],[s*1.3,s*.8,s],[0,R()*3,0],CON)}
 sign(['Tiger Island'],'#c2410c',TIGER[0]+40,H(TIGER[0]+40,TIGER[1]-40)+3,TIGER[1]-40,Math.PI*.75,7,3);
 // ---- Robot HQ crew rooms (open fronts face the globe tower) ----
 const RD=[['garage','Frang’s Garage',0xff8a1f],['friends','Friends Hall',0x8b5cf6],['kitchen','Kitchen',0xffd166],['hospital','Hospital',0xff5d8f],['missions','Mission Room',0x2fb36a],['office','Slipstream’s Office',0x1d4ed8]];
 const ry=H(-760,193);
 RD.forEach(([id,name,cc],i)=>{const cx=-821+i*30,cz=194,w=28,d=22,h=9,fz=cz-d/2,bz=cz+d/2;const WL={t:T.panel,r:3};
  W.add(BOX,col(0xd9dde2),[cx,ry+.1,cz],[w,.2,d],0,{t:T.concrete,r:3});W.add(BOX,col(0xe8ecf0),[cx,ry+h/2,bz],[w,h,.6],0,WL);
  for(const s of [-1,1])W.add(BOX,col(0xe8ecf0),[cx+s*(w/2-.3),ry+h/2,cz],[.6,h,d],0,WL);
  W.add(BOX,col(0x3a3f47),[cx,ry+h+.3,cz],[w+.6,.6,d+.6],0,{t:T.metal,r:3});W.add(BOX,col(cc),[cx,ry+h-.4,fz],[w,1,.4]);
  W.add(BOX,col(0xffffff,1),[cx,ry+h-.1,cz],[w-4,.1,1]);
  const x0=cx,y0=ry;
  if(id==='garage'){W.add(BOX,col(0x6b7078),[x0-8,y0+1.1,bz-2],[8,2.2,2],0,{t:T.metal,r:2});for(let k=0;k<4;k++)W.add(CYL20,col(0xffffff),[x0+7,y0+.5+k*.9,bz-3],[.8,.4,.8],0,{t:T.tire,r:1.6,ctr:true});W.add(BOX,col(0xffd166),[x0,y0+.25,cz+2],[6,.5,9]);
   for(const s of [-1,1])W.add(BOX,col(0xd62828),[x0+s*2.6,y0+1.5,cz+2],[.4,3,.4])}
  if(id==='friends'){for(const s of [-1,1])W.add(RB(7,1.4,2.4,.4),col(0x8b5cf6),[x0+s*6,y0+.8,bz-3]);W.add(BOX,col(0x111418),[x0,y0+5,bz-.5],[10,4.5,.2]);W.add(BOX,col(0x5cc8ff,1),[x0,y0+5,bz-.6],[9.4,4,.1]);W.add(CYL20,col(0xffd166),[x0,y0+.5,cz+1],[2.4,1,2.4])}
  if(id==='kitchen'){W.add(BOX,col(0xf4f6f8),[x0,y0+1,bz-1.6],[w-3,2,2.2],0,{t:T.panel,r:2});W.add(BOX,col(0x2b2f36),[x0-5,y0+2.05,bz-1.6],[3,.1,1.6]);W.add(BOX,col(0xc0c7cf),[x0+10,y0+2.4,bz-1.8],[2.4,4.8,2],0,{t:T.metal,r:2});
   W.add(BOX,col(0x8a5a33),[x0,y0+1.2,cz],[8,.3,4],0,WD);for(const s of [-1,1])W.add(BOX,col(0x8a5a33),[x0+s*3.5,y0+.6,cz],[.3,1.2,3.6],0,WD)}
  if(id==='hospital'){for(const s of [-1,0,1]){W.add(BOX,col(0xf4f6f8),[x0+s*8,y0+1,bz-4],[3.2,.5,6]);W.add(BOX,col(0xc8e8ff),[x0+s*8,y0+1.35,bz-6.2],[3,.3,1.4]);W.add(BOX,col(0xc0c7cf),[x0+s*8,y0+.4,bz-4],[3,.8,5.6],0,{t:T.metal,r:2})}
   W.add(BOX,col(0xd62828,1),[x0,y0+6,bz-.4],[3,1,.1]);W.add(BOX,col(0xd62828,1),[x0,y0+6,bz-.4],[1,3,.1])}
  if(id==='missions'){W.add(BOX,col(0x2b2f36),[x0,y0+1.1,cz],[10,2.2,6]);W.add(BOX,col(0x2fb36a,1),[x0,y0+2.25,cz],[9.4,.06,5.4]);W.add(BOX,col(0x111418),[x0,y0+5,bz-.5],[14,5,.2]);W.add(BOX,col(0xfff3c0,1),[x0,y0+5,bz-.6],[13.4,4.4,.1])}
  if(id==='office'){W.add(BOX,col(0x6b4426),[x0,y0+1.2,cz+3],[8,.4,3.4],0,WD);W.add(BOX,col(0x3a3d42),[x0,y0+.6,cz+3],[7.4,1.2,3],0,WD);W.add(RB(2,3,2,.4),col(0x1d4ed8),[x0,y0+1.5,cz+6]);
   W.add(BOX,col(0x111418),[x0,y0+5.4,bz-.5],[12,4,.2]);W.add(BOX,col(0x67b7ff,1),[x0,y0+5.4,bz-.6],[11.4,3.4,.1]);W.add(CYL7,col(0xc0c7cf),[x0+11,y0+3.5,bz-2],[.12,7,.12]);W.add(BOX,col(0xd62828),[x0+12.2,y0+6.2,bz-2],[2.4,1.4,.05])}
  addBox(cx,bz,w,.6,ry+h,ry-1);for(const s of [-1,1])addBox(cx+s*(w/2-.3),cz,.6,d,ry+h,ry-1);
  const sg=sign([name],'#'+cc.toString(16).padStart(6,'0'),cx,ry+h+2.3,fz-.4,0,13,3.2);
  ROOMS.push({id,name,cx,cz,y:ry,fz,bz,w,d})});
 ROOMS.push({id:'pad',name:'Rocket Pad',cx:-850,cz:140,y:ry,fz:140,bz:140,w:10,d:10},{id:'yard',name:'Training Yard',cx:-700,cz:120,y:ry,fz:120,bz:120,w:16,d:16});
})();

// ===================== V12 WORLD: the football stadium at the foot of the mountain =====================
(function(){const[cx,cz]=STAD,y0=GROUND,GR={t:T.grass,r:4},CON={t:T.concrete,r:3},MET={t:T.metal,r:2};
 const L=(x,z)=>[cx+x,cz+z];
 grp(cx,cz,30,'field');
 W.add(BOX,col(0x5b6470),[cx,y0+.02,cz],[84,.08,128],0,CON);                     // concourse
 W.add(BOX,col(0x2f6b34),[cx,y0+.05,cz],[48,.08,92],0,GR);                        // apron
 for(let i=0;i<12;i++){const z=-40+i*6.667+3.333;W.add(BOX,col(i%2?0x3f8f3a:0x4aa045),[cx,y0+.09,cz+z],[36,.06,6.667],0,GR)}
 for(const s of [-1,1])W.add(BOX,col(0x0b2a6b),[cx,y0+.1,cz+s*36.667],[36,.06,6.667],0,GR); // end zones
 for(let k=0;k<=20;k++){const z=-33.333+k*3.333;W.add(BOX,col(0xffffff,.25),[cx,y0+.135,cz+z],[36,.02,.22])}
 for(const s of [-1,1]){W.add(BOX,col(0xffffff,.25),[cx+s*18,y0+.135,cz],[.3,.02,80]);W.add(BOX,col(0xffffff,.25),[cx,y0+.135,cz+s*40],[36,.02,.3])}
 for(let k=1;k<20;k++){const z=-33.333+k*3.333;for(const s of [-1,1])W.add(BOX,col(0xffffff,.25),[cx+s*3.2,y0+.135,cz+z],[.7,.02,.12])}
 ungrp();
 // goal posts (yellow)
 for(const s of [-1,1]){const z=cz+s*41.5;grp(cx,z,4,'post');const Y=col(0xffd400),o={t:T.metal,r:1};
  W.add(CYL7,Y,[cx,y0+1.6,z+s*1.2],[.22,3.2,.22],0,o);W.add(BOX,Y,[cx,y0+3.2,z+s*.6],[.3,.3,1.4],0,o);W.add(BOX,Y,[cx,y0+3.25,z],[4.2,.28,.28],0,o);
  for(const u of [-1,1])W.add(CYL7,Y,[cx+u*2.05,y0+6.2,z],[.13,6,.13],0,o);ungrp()}
 // stands: west + east sidelines (long), south end zone; tiers you can climb
 const tier=(x0,x1,z0,z1,axis,dir,name)=>{grp((x0+x1)/2+cx,(z0+z1)/2+cz,Math.max(x1-x0,z1-z0)/2,'stand');
  for(let k=0;k<6;k++){const f=k*2.6,top=y0+(k+1)*2.25;let a0=x0,a1=x1,b0=z0,b1=z1;
   if(axis==='x'){if(dir>0)a0=x0+f;else a1=x1-f}else{if(dir>0)b0=z0+f;else b1=z1-f}
   const w=a1-a0,d=b1-b0,mx=cx+(a0+a1)/2,mz=cz+(b0+b1)/2;W.add(BOX,col(0xb9bec6),[mx,top-1.125,mz],[w,2.25,d],0,CON);
   // seat row on the tread
   let sx,sz,sw,sd;if(axis==='x'){sw=2.2;sd=d-.6;sz=mz;sx=dir>0?cx+x0+f+1.3:cx+x1-f-1.3}else{sd=2.2;sw=w-.6;sx=mx;sz=dir>0?cz+z0+f+1.3:cz+z1-f-1.3}
   W.add(BOX,col(k%2?0x1f4fa8:0x16306b),[sx,top+.22,sz],[sw,.45,sd]);addBox(mx,mz,w,d,top,y0-1,true)}
  // top rim wall
  if(axis==='x'){const xx=dir>0?cx+x1-.3:cx+x0+.3;W.add(BOX,col(0xe8ecf0),[xx,y0+14.6,cz+(z0+z1)/2],[.6,2.2,z1-z0],0,CON)}
  else{const zz=dir>0?cz+z1-.3:cz+z0+.3;W.add(BOX,col(0xe8ecf0),[cx+(x0+x1)/2,y0+14.6,zz],[x1-x0,2.2,.6],0,CON)}
  ungrp()};
 tier(-40,-24,-50,62,'x',-1);tier(24,40,-50,62,'x',1);tier(-24,24,46,62,'z',1);
 // press box over the west stands
 grp(cx-37,cz,16,'press');W.add(BOX,col(0xe8ecf0),[cx-37,y0+19,cz],[6,9,52],0,{t:T.panel,r:3});W.add(BOX,col(0x9fc6e8),[cx-33.9,y0+19.5,cz],[.2,3.2,48],0,{t:20,r:3});
 W.add(BOX,col(0x16306b),[cx-37,y0+23.8,cz],[7,.6,54],0,MET);for(const z of [-20,0,20])W.add(BOX,col(0xc0c7cf),[cx-37,y0+11,cz+z],[1.2,8,1.2],0,MET);
 addBox(cx-37,cz,6,52,y0+24.1,y0+14.4);ungrp();
 // scoreboard on the open north end, facing the field (and the mountain behind it)
 grp(cx,cz-55,14,'board');for(const u of [-1,1])W.add(BOX,col(0x3a3f47),[cx+u*10,y0+7,cz-55],[1.4,14,1.4],0,MET);
 W.add(BOX,col(0x111827),[cx,y0+17,cz-55.4],[28,10,1.2],0,MET);addBox(cx,cz-55.4,28,1.2,y0+22,y0+12);ungrp();
 // light towers on the four corners
 for(const[u,v]of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=cx+u*44,z=cz+v*58;grp(x,z,4,'lights');W.add(CYL7,col(0x6b7078),[x,y0+20,z],[.6,40,.6],0,MET);
  W.add(BOX,col(0x2b2f36),[x,y0+41,z],[7,4,1.2],[0,Math.atan2(-u,-v),0],MET);W.add(BOX,col(0xfff8e0,1),[x-u*.35,y0+41,z-v*.35],[6.4,3.4,.5],[0,Math.atan2(-u,-v),0]);
  addSolid({x,z,r:.8,top:y0+43});ungrp()}
})();
{const[cx,cz]=STAD;
 for(const s of [-1,1]){const n=sign(['COUGARS'],'#0b2a6b',cx,GROUND+.17,cz+s*36.667,s>0?0:Math.PI,30,6.2,'#ffffff');n.r=[-Math.PI/2,s>0?Math.PI:0,0]}
 sign(['HOME OF THE COUGARS','HOME 0   GUEST 0'],'#0b2a6b',cx,GROUND+17,cz-54.6,0,27,9.4,'#ffffff')}

const CHK=160;
function chunkSet(gb){const A=new Float32Array(gb.a);gb.a=null;const P=gb.pieces,cs=new Map();
 P.forEach((p,i)=>{const kx=Math.floor(p.x/CHK),kz=Math.floor(p.z/CHK),k=kx+','+kz;let c=cs.get(k);if(!c){c={ids:[],mesh:null,dirty:true,cx:(kx+.5)*CHK,cz:(kz+.5)*CHK};cs.set(k,c)}c.ids.push(i);p.c=c});
 const set={A,P,cs:[...cs.values()]};rebuildChunks(set);return set}
function rebuildChunks(set){for(const c of set.cs){if(!c.dirty)continue;c.dirty=false;let n=0;for(const i of c.ids){const p=set.P[i];if(p.alive)n+=p.e-p.s}
 const d=new Float32Array(n);let o=0;for(const i of c.ids){const p=set.P[i];if(p.alive){d.set(set.A.subarray(p.s,p.e),o);o+=p.e-p.s}}
 if(c.mesh)gl.deleteBuffer(c.mesh.buf);c.mesh=n?{buf:upload(d),count:n/FL}:null}}
const worldSet=chunkSet(W);
const roadSet=chunkSet(RD);
// destruction (Hyper Laser): carve the ground and knock down whatever stands in the way
function killGroup(g){if(g.dead)return;g.dead=true;g.deadT=time;REGEN.g.push(g);g.bld=[];for(const p of g.pieces){p.alive=false;p.c.dirty=true}
 for(const b of g.bx){const i=boxes.indexOf(b);if(i>=0)boxes.splice(i,1);const j=buildings.indexOf(b);if(j>=0){buildings.splice(j,1);g.bld.push(b)}}
 for(const o of g.so){const i=solids.indexOf(o);if(i>=0)solids.splice(i,1)}for(const t of g.tr){const i=trees.indexOf(t);if(i>=0)trees.splice(i,1)}
 const y=H(g.x,g.z)+2;if(g.kind==='building'){emit(g.x,y+6,g.z,40,BOOM,18,1.4,1.2,4);emit(g.x,y+4,g.z,30,SMOKE,10,2,2,-2);emit(g.x,y+5,g.z,30,[[.6,.58,.55],[.45,.42,.4]],16,.9,1.6,20,8)}
 else emit(g.x,y,g.z,14,BOOM,8,.8,.7,4);if(g.kind==='mill')for(const m of mills)if(dist2(m.p[0],m.p[2],g.x,g.z)<4)m.vis=false;if(g.kind==='lighthouse')lantern.vis=false}
function destroyAt(x,z,rad){let n=0;for(const set of [worldSet,roadSet])for(const c of set.cs){if(Math.abs(c.cx-x)>CHK/2+rad+40||Math.abs(c.cz-z)>CHK/2+rad+40)continue;
  for(const i of c.ids){const p=set.P[i];if(!p.alive)continue;if(p.g){if(!p.g.dead&&dist2(p.g.x,p.g.z,x,z)<rad+p.g.r*.8){killGroup(p.g);n++}continue}
   if(dist2(p.x,p.z,x,z)<rad+Math.min(p.r,12)*.6){p.alive=false;c.dirty=true;p.deadT=time;REGEN.p.push([p,c])}}}return n}
function digAt(x,z,rad,depth){for(const t of terrains){const pa=t.pa;if(x+rad<pa.x0||x-rad>pa.x0+pa.size||z+rad<pa.z0||z-rad>pa.z0+pa.size)continue;if(!pa.g0)pa.g0=pa.g.slice();
 const i0=Math.max(0,Math.floor((x-rad-pa.x0)/pa.cell)),i1=Math.min(pa.seg,Math.ceil((x+rad-pa.x0)/pa.cell)),j0=Math.max(0,Math.floor((z-rad-pa.z0)/pa.cell)),j1=Math.min(pa.seg,Math.ceil((z+rad-pa.z0)/pa.cell));
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=dist2(pa.x0+i*pa.cell,pa.z0+j*pa.cell,x,z);if(d>rad)continue;const k=j*pa.nv+i,f=1-sstep(rad*.55,rad,d),v=Math.min(pa.g[k],pa.g0[k]-depth*f);if(v<pa.g[k]-.01){pa.g[k]=v;digMark(pa,k)}}t.dirty=true}}
function flushDestruction(){rebuildChunks(worldSet);rebuildChunks(roadSet);for(const t of terrains)if(t.dirty){t.dirty=false;t.d=terrainVerts(t.pa);if(!R3){gl.bindBuffer(gl.ARRAY_BUFFER,t.buf);gl.bufferData(gl.ARRAY_BUFFER,t.d,gl.STATIC_DRAW)}}}
const waterMesh={buf:upload([-3000,0,-3000,3000,0,-3000,3000,0,3000,-3000,0,-3000,3000,0,3000,-3000,0,3000]),count:6};
const floorMesh=build(g=>g.add(BOX,col(0x6f8f8c),[0,SEA-.6,0],[6000,1,6000]));
const CLD=sphP(14,9),clouds=addRoot(node(build(g=>{for(let i=0;i<46;i++){const a=R()*Math.PI*2,d=60+R()*900,x=Math.cos(a)*d,z=Math.sin(a)*d,y=100+R()*45,n=5+((R()*5)|0),W=10+R()*10;
 const sh=(cy)=>(px,py,pz)=>{const t=clamp(.5+py*.55,0,1);return[.74+.26*t,.78+.22*t,.86+.14*t,.5]};
 for(let k=0;k<n;k++){const s=5+R()*7,ox=(R()-.5)*W*2,oz=(R()-.5)*W,oy=R()*3+(1-Math.abs(ox)/(W*1.2))*5;g.add(CLD,col(0xffffff,.5),[x+ox,y+oy,z+oz],[s*1.25,s*.85,s*1.05],0,{f:sh()})}
 g.add(CLD,col(0xffffff,.5),[x,y-1.5,z],[W*1.35,2.2,W*.8],0,{f:(px,py,pz)=>[.76,.8,.88,.5]})}})));clouds.noShadow=true;

/* ---------- dynamic landmarks ---------- */
const bladeMesh=build(g=>{g.add(SPH,col(0x39424e),Z3,[.6,.6,.6]);for(let i=0;i<4;i++){const a=i*Math.PI/2;g.add(BOX,col(0xf4f6f8),[Math.sin(a)*3.8,Math.cos(a)*3.8,0],[.9,7,.15],[0,0,-a],{t:T.wood,r:1})}});
const mills=windmills.map(w=>{const n=addRoot(node(bladeMesh));n.p=[w.x+Math.sin(w.yw)*1.5,w.y,w.z+Math.cos(w.yw)*1.5];n.r=[0,w.yw,0];return n});
const lantern=addRoot(node(build(g=>g.add(SPH,col(0xfff3a0,1),Z3,[1.6,1.8,1.6]))));lantern.p=[LH.x,LH.y+23.2,LH.z];
const globe=addRoot(node(build(g=>g.add(SPH,null,Z3,[13,13,13],Z3,{f:(x,y,z)=>{const nz=Math.sin(x*3.1+1)*Math.sin(y*2.7)+Math.sin(z*3.7+2)*.8+Math.sin((x+z)*5)*.35;
 return Math.abs(y)>.9?col(0xf4f7fb):nz>.35?col(0x3fae4a):col(0x2a7fd4)}}))));globe.p=[HQ[0],96,HQ[1]];
const ringTex=canvasTex(2048,128,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#1d4ed8');gr.addColorStop(1,'#0f2f8f');x.fillStyle=gr;x.fillRect(0,0,w,h);
 x.fillStyle='#ffd166';x.fillRect(0,0,w,8);x.fillRect(0,h-8,w,8);x.fillStyle='#fff';x.font=`88px ${FONT}`;x.textBaseline='middle';x.textAlign='center';
 for(let i=0;i<2;i++){x.fillText('B.A.S Robotics',w*(i/2+.19),h/2+4);x.fillStyle='#ff4d4d';x.fillText('★',w*(i/2+.43),h/2+2);x.fillStyle='#fff'}},true);
const ringPivot=addRoot(node());ringPivot.p=[HQ[0],96,HQ[1]];ringPivot.r=[.32,0,.12];
const ringSpin=kid(ringPivot,texMesh(a=>bandUV(a,20,5.2,96,2),ringTex));
kid(ringPivot,build(g=>{g.add(TORT,col(0xffd166,.6),[0,2.65,0],[20.1,20.1,20.1],[Math.PI/2,0,0]);g.add(TORT,col(0xffd166,.6),[0,-2.65,0],[20.1,20.1,20.1],[Math.PI/2,0,0])}));
function sign(lines,bg,x,y,z,yaw,w,h,fg){const t=signTex(lines,bg,fg);const m=texMesh(a=>{quadUV(a,w,h,0,.06,0);quadUV(a,w,h,0,.06,Math.PI)},t);const n=addRoot(node(m));n.p=[x,y,z];n.r=[0,yaw||0,0];return n}
['ROBOTS','CARS','COPTERS','PLANES','BOATS'].forEach((t,i)=>sign([t],['#d62828','#1d4ed8','#e0a000','#6b7785','#0e8f82'][i],HQ[0]-100+i*50,32,HQ[1]-79.6,0,22,11));
sign(['PAINT SHOP'],'#8b5cf6',HQ[0]+91.6,16,HQ[1]+30,-Math.PI/2,20,10);
sign(['ROBOT HQ'],'#1d4ed8',HQ[0],18,HQ[1]+17.4,0,24,7);
sign(['UPGRADE','SHOP'],'#d62828',SHOP[0],22,SHOP[1]+3.4,0,30,15);
const plotSigns=PLOTS.map(p=>{const yaw=Math.atan2(-p.x,-p.z);return{p,x:p.x+Math.sin(yaw)*30,z:p.z+Math.cos(yaw)*30,yaw,n:null}});
const coinStatue=addRoot(node(build(g=>{g.add(CYL20,col(0xffc93c,.25),Z3,[5,1.2,5],[Math.PI/2,0,0]);g.add(CYL20,col(0xfff1b8,.4),[0,0,.62],[3,.05,3],[Math.PI/2,0,0]);g.add(CYL20,col(0xfff1b8,.4),[0,0,-.62],[3,.05,3],[Math.PI/2,0,0])})));
coinStatue.p=[SHOP[0]-40,13,SHOP[1]+40];
const pads=[];
function pad(x,z,y,r,kind,extra){const n=addRoot(node(build(g=>{g.add(TORF,col(kind==='shop'?0x2fb36a:kind==='paint'?0x8b5cf6:0xffc93c,.9),Z3,[r,r,r],[Math.PI/2,0,0])})));n.p=[x,y+.3,z];
 const p=Object.assign({x,z,y,r,kind,n,inside:false},extra||{});pads.push(p);return p}
pad(SHOP[0],SHOP[1]+14,4,8,'shop');pad(SHOP[0],SHOP[1]+146,0,8,'shop');pad(HQ[0]+84,HQ[1]+30,4,7,'paint');
const barrierMesh=build(g=>g.add(cylP(1,1,48),col(0x67f0ff,.85),Z3,O3));
const barriers=[{x:HQ[0],z:HQ[1],r:188,need:UNLOCK.hq,name:'Robot HQ'},{x:SHOP[0],z:SHOP[1],r:150,need:UNLOCK.shop,name:'Shop Island'},
 ...PLOTS.map(p=>({x:p.x,z:p.z,r:80,need:UNLOCK.plots,name:'the build islands'}))];
for(const b of barriers){b.n=addRoot(node(barrierMesh));b.n.p=[b.x,30,b.z];b.n.s=[b.r,90,b.r];b.n.alpha=.16}
const balloonMesh=(hex,hex2)=>build(g=>{g.add(SPH,col(hex),[0,0,0],[6,7,6]);g.add(CYL,col(hex2),[0,0,0],[6.05,2.4,6.05]);g.add(CYL,col(hex2),[0,-5.2,0],[3.8,1.2,3.8]);
 for(const[ox,oz]of [[1.2,1.2],[-1.2,1.2],[1.2,-1.2],[-1.2,-1.2]])g.add(BOX,col(0x6b5a48),[ox,-8.3,oz],[.1,4,.1]);g.add(BOX,col(0xa0703c),[0,-10.8,0],[3,1.8,3],0,{t:T.wood,r:1.5})});
const balloons=[{n:addRoot(node(balloonMesh(0xe63946,0xffd166))),cx:0,cz:0,rad:140,h:60,sp:.035,a:0},{n:addRoot(node(balloonMesh(0x4a7bd8,0xffffff))),cx:-110,cz:-60,rad:80,h:82,sp:-.045,a:2}];
const coreMesh=build(g=>{g.add(OCT,col(0xffc93c,.85),Z3,[.95,1.3,.95]);g.add(TOR,col(0xfff1b8,1),Z3,[1.5,1.5,1.5],[Math.PI/2,0,0])});
const cores=SPOTS.map((s,i)=>{const n=addRoot(node(coreMesh));n.p=[s.x,s.y,s.z];return Object.assign({id:i,n,got:false},s)});
balloons.forEach(b=>{const n=addRoot(node(coreMesh));cores.push({id:cores.length,n,got:false,x:0,y:0,z:0,need:'high',hr:40,balloon:b})});
const ringMesh=build(g=>g.add(TOR,col(0xff8a1f,.55),Z3,[5.6,5.6,5.6]));
const rings=[];for(let i=0;i<12;i++){const t=i/12*Math.PI*2,x=Math.cos(t)*205,z=Math.sin(t)*205,y=Math.max(48+14*Math.sin(2*t),H(x,z)+14);
 const n=addRoot(node(ringMesh));n.p=[x,y,z];n.r=[0,Math.atan2(-Math.sin(t),Math.cos(t)),0];rings.push({id:i,n,x,y,z,got:false,fade:0})}
const coinMesh=build(g=>{g.add(CYL20,col(0xffc93c,.35),Z3,[1.1,.25,1.1],[Math.PI/2,0,0]);g.add(CYL20,col(0xfff1b8,.5),Z3,[.6,.28,.6],[Math.PI/2,0,0])});
const coins=[];
function coinAt(x,z,y){const n=addRoot(node(coinMesh));const yy=y!=null?y:Math.max(H(x,z),0)+1.6;n.p=[x,yy,z];coins.push({x,y:yy,z,n,t:0})}
for(const r of ROADS.slice(10))for(let t=.15;t<1;t+=.18)coinAt(lerp(r[0][0],r[1][0],t),lerp(r[0][1],r[1][1],t));
for(const v of [-100,0,100])for(let t=-80;t<=80;t+=40){coinAt(v,t);if(v!==0)coinAt(t,v)}
for(let x=-80;x<=80;x+=40)coinAt(x,170);
for(let i=0;i<10;i++){const a=i/10*Math.PI*2;coinAt(HQ[0]+Math.cos(a)*60,HQ[1]+Math.sin(a)*60)}
for(let i=0;i<8;i++){const a=i/8*Math.PI*2;coinAt(SHOP[0]+Math.cos(a)*70,SHOP[1]+Math.sin(a)*70)}
for(let i=0;i<14;i++){const a=i/14*Math.PI*2;coinAt(Math.cos(a)*395,Math.sin(a)*395,1.4)}

/* =====================================================================
   CARS (shared by Bolt's car form and the town traffic)
   ===================================================================== */
const DK=0x2b3440,BLK=0x22282f;
// ---------- smooth lofted shapes for realistic bodies: secs = [z, cx, cy, halfWidth, halfHeight, roundness] ----------
function loftP(secs,N,cap){N=N||20;const R=secs.map(([z,cx,cy,w,h,e])=>{const r=[],ex=2/(e||2.5);for(let j=0;j<N;j++){const a=j/N*Math.PI*2,c=Math.cos(a),s=Math.sin(a);r.push([cx+Math.sign(c)*Math.pow(Math.abs(c),ex)*w,cy+Math.sign(s)*Math.pow(Math.abs(s),ex)*h,z])}return r});
 const L=R.length,nrm=(i,j)=>{const a=R[i][(j+1)%N],b=R[i][(j+N-1)%N],c=R[Math.min(L-1,i+1)][j],d=R[Math.max(0,i-1)][j],t1=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],t2=[c[0]-d[0],c[1]-d[1],c[2]-d[2]];
  let n=[t1[1]*t2[2]-t1[2]*t2[1],t1[2]*t2[0]-t1[0]*t2[2],t1[0]*t2[1]-t1[1]*t2[0]];const sc=secs[i],o=[R[i][j][0]-sc[1],R[i][j][1]-sc[2],0];if(n[0]*o[0]+n[1]*o[1]<0)n=n.map(v=>-v);const l=Math.hypot(...n)||1;return n.map(v=>v/l)};
 const p=[],n=[],V=(i,j)=>{p.push(...R[i][j]);n.push(...nrm(i,j))};
 for(let i=0;i+1<L;i++)for(let j=0;j<N;j++){const k=(j+1)%N;V(i,j);V(i+1,j);V(i+1,k);V(i,j);V(i+1,k);V(i,k)}
 if(cap!==false)for(const[i,sg]of [[0,-1],[L-1,1]]){const sc=secs[i],c=[sc[1],sc[2],sc[0]];for(let j=0;j<N;j++){const k=(j+1)%N;p.push(...c,...R[i][j],...R[i][k]);n.push(0,0,sg,0,0,sg,0,0,sg)}}
 let mx=[0,0,0];for(let q=0;q<p.length;q+=3)for(let t=0;t<3;t++)mx[t]=Math.max(mx[t],Math.abs(p[q+t]));return{p,n,half:mx}}
// a swept, tapered wing / fin: span along +x after rotation
function wingP(span,rc,tc,sweep,th,N){const S=[];for(let i=0;i<=6;i++){const t=i/6,c=rc+(tc-rc)*t;S.push([t*span,sweep*t,0,c/2,th*(1-t*.55)/2,2.2])}return loftP(S,N||10)}
function finP(span,rc,tc,sweep,th,lean){const S=[];for(let i=0;i<=5;i++){const t=i/5,c=rc+(tc-rc)*t;S.push([t*span,(lean||0)*t,sweep*t,th*(1-t*.5)/2,c/2,2.2])}return loftP(S,10)}
const PAINT={t:22,r:1},CHROME={t:14,r:.6},CGLASS={t:20,r:1},TIRE={t:T.tire,r:.84,ctr:true};

function carSpec(type){const L=type==='van'?4.9:type==='hatch'?3.9:4.4;return{L,wheels:[[.98,L/2-.85],[-.98,L/2-.85],[.98,-(L/2-.85)],[-.98,-(L/2-.85)]]}}
function carGeo(g,o){const B=o.body,TR=o.trim||0xc8ccd0,type=o.type||'sedan',L=carSpec(type).L,Wd=2.0,bodyC=col(B),z0={};
 g.add(BOX,col(0x23262b),[0,.42,0],[1.86,.3,L-.4],0,z0);
 g.add(RB(Wd,.66,L,.16),bodyC,[0,.85,0],O3,0,{t:T.carside,r:[L,.66]});
 g.add(BOX,bodyC,[0,.82,L/2+.005],[Wd-.34,.5,.04],0,{t:T.carfront,r:[Wd-.34,.5]});g.add(BOX,bodyC,[0,.82,-L/2-.005],[Wd-.34,.5,.04],0,{t:T.carrear,r:[Wd-.34,.5]});
 g.add(RB(Wd+.06,.22,.26,.08),col(TR),[0,.52,L/2],O3,0,z0);g.add(RB(Wd+.06,.22,.26,.08),col(TR),[0,.52,-L/2],O3,0,z0);
 for(const sx of [-1,1])for(const sz of [-1,1])g.add(CYL20,col(0x1c1e22),[sx*(Wd/2-.02),.5,sz*(L/2-.85)],[.54,.2,.54],[0,0,Math.PI/2],z0);
 const cab={sedan:[2.3,.6,-.1],hatch:[2.1,.62,-.3],sport:[1.9,.48,-.25],taxi:[2.3,.6,-.1],van:[L-1.15,1.08,-.5],pickup:[1.6,.66,.35]}[type]||[2.3,.6,-.1];
 const[cl,ch,cz]=cab,y0=1.17,front=cz+cl/2,back=cz-cl/2,van=type==='van';
 const tw=Wd-(van?.4:.62),tl=van?cl-.5:cl*.56,off=van?-.15:-cl*.08;
 g.add(TBX(Wd-.2,tw,cl,tl,ch,off),col(0xffffff),[0,y0+ch/2,cz],O3,0,{t:T.glass,r:[cl,ch]});
 g.add(RB(tw+.06,.1,tl+.06,.04),bodyC,[0,y0+ch+.03,cz+off],O3,0,z0);
 const slope=Math.atan(((Wd-.2)-tw)/2/ch);
 for(const sx of [-1,1]){g.add(BOX,bodyC,[sx*((Wd-.2)+tw)/4,y0+ch/2,cz+off*.5],[.07,ch*1.02,.16],[0,0,sx*slope],z0);
  g.add(RB(.26,.16,.12,.04),bodyC,[sx*(Wd/2+.1),1.22,front-.3],O3,0,z0);g.add(BOX,col(0x1c1e22),[sx*(Wd/2-.005),1.05,cz],[.04,.05,cl*.9],0,z0)}
 g.add(RB(Wd-.04,.1,L/2-front+.1,.05),bodyC,[0,y0,(front+L/2)/2],O3,0,z0);
 if(type!=='pickup')g.add(RB(Wd-.04,.1,back+L/2+.1,.05),bodyC,[0,y0,(back-L/2)/2],O3,0,z0);
 else{const bl=back+L/2;g.add(BOX,col(0x2b2f36),[0,y0-.08,(back-L/2)/2],[Wd-.2,.05,bl],0,z0);for(const sx of [-1,1])g.add(RB(.12,.42,bl,.04),bodyC,[sx*(Wd/2-.06),y0+.2,(back-L/2)/2],O3,0,z0);g.add(RB(Wd,.42,.12,.04),bodyC,[0,y0+.2,-L/2+.06],O3,0,z0)}
 if(type==='taxi'){g.add(RB(.8,.3,.4,.06),col(0xfff3a0,.8),[0,y0+ch+.24,cz+off]);g.add(BOX,col(0x1d1d1d),[0,y0-.3,0],[Wd+.01,.12,1.6],0,z0)}
 if(type==='sport'){g.add(BOX,col(o.stripe||0xffffff),[0,y0+.06,(front+L/2)/2],[.5,.03,L/2-front],0,z0);g.add(BOX,col(o.stripe||0xffffff),[0,y0+ch+.09,cz+off],[.46,.02,tl-.1],0,z0);
  g.add(RB(Wd-.1,.08,.5,.03),bodyC,[0,1.58,-L/2+.25],O3,0,z0);for(const sx of [-1,1])g.add(BOX,col(TR),[sx*.7,1.34,-L/2+.3],[.08,.42,.08],0,z0)}
 if(o.eyes){const ez=front+(cz+off+tl/2-front)*.45+.04,ws=Math.atan((front-(cz+off+tl/2))/ch);eyes(g,y0+ch*.45,ez,.38,1.05,[-ws,0,0])}
 return{L,front}}
const WHEELM=build(g=>{g.add(CYL20,col(0xffffff),Z3,[.42,.3,.42],[0,0,Math.PI/2],TIRE);g.add(TORZ,col(0x16181b),Z3,[.39,.39,1.7],[0,Math.PI/2,0]);
 for(const sx of [-1,1]){g.add(CYL20,col(0xc9ced6),[sx*.155,0,0],[.27,.02,.27],[0,0,Math.PI/2],CHROME);g.add(CYL20,col(0x6b7178),[sx*.15,0,0],[.2,.03,.2],[0,0,Math.PI/2],CHROME);
  for(let k=0;k<5;k++){const a=k/5*Math.PI*2;g.add(BOX,col(0xd7dbe1),[sx*.165,Math.cos(a)*.13,Math.sin(a)*.13],[.03,.2,.055],[a,0,0],CHROME)}g.add(CYL7,col(0x2b2f36),[sx*.17,0,0],[.06,.03,.06],[0,0,Math.PI/2])}});
function eyes(g,y,z,sep,s,rot){for(const sx of [-1,1]){g.add(RB(.36*s,.32*s,.05,.06*s),col(0xffffff,.9),[sx*sep,y,z],O3,rot);g.add(RB(.16*s,.2*s,.05,.05*s),col(0x14202a,.3),[sx*sep,y-.02*s,z+.03],O3,rot)}}

/* =====================================================================
   SAVE STATE + PLAYER FORMS
   ===================================================================== */
const DEF_COLORS={main:0xd62828,second:0x1d4ed8,trim:0xc0c7cf,eyes:0x67f0ff};
const S={coins:0,xp:0,cores:[],rings:[],mdone:{},own:{},gun:'blaster',colors:Object.assign({},DEF_COLORS),plots:{},pos:null,muted:false,won:false,gfx:LOWDEV?'low':window.BIAndroid?'fast':'fancy',gfxSet:false,tmode:'cycle',music:true,tod:.34,friends:['turbo'],buddy:'turbo',out:['turbo'],boatK:'smallBoat',animalCore:false,animal:'trex',seen:{},cannon:'basicCannon',wreck:false,spaceVisits:0};
let FR=null,WIPED=false;const OM={on:false,fx:0},SPACE={on:false,L:[0,1,0],look:null,fov:0};
function ownMesh(fn,dt){const m=build(fn,dt);m.own=true;return m}
function robotTree(c,style){const fem=style==='f',root=node(),M=c.main,S2=c.second,TR=c.trim,E=c.eyes,K=fem?.86:1;
 const MET=col(0x6d747d),DMET=col(0x2c3138),CH=col(0xb9c0c8),RUB=col(0x1b1d21),pt=PAINT,mt=CHROME;
 const joint=(g,p,r,ax)=>{g.add(SPHM,MET,p,[r,r,r],0,mt);if(ax)g.add(CYL20,DMET,p,[r*1.15,r*1.1,r*1.15],ax,mt)};
 const piston=(g,a,b,r)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d),m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],rx=Math.atan2(Math.hypot(d[0],d[2]),d[1]),ry=Math.atan2(d[0],d[2]);
  g.add(CYL7,DMET,[a[0]+d[0]*.3,a[1]+d[1]*.3,a[2]+d[2]*.3],[r*1.6,L*.55,r*1.6],[rx,ry,0],mt);g.add(CYL7,CH,[a[0]+d[0]*.72,a[1]+d[1]*.72,a[2]+d[2]*.72],[r,L*.5,r],[rx,ry,0],mt)};
 const plate=(g,w,h,d,p,colr,rot,bev)=>{g.add(RB(w,h,d,bev||Math.min(w,h,d)*.22),col(colr),p,O3,rot||Z3,pt);g.add(BOX,DMET,[p[0],p[1]-h*.18,p[2]+d/2+.004],[w*.7,.012,.006],rot||Z3)};
 // ---- legs (pivot at hip, extends to the ground) ----
 const legM=ownMesh(g=>{joint(g,[0,-.02,0],.2*K,[0,0,Math.PI/2]);
  g.add(TBX(.5*K,.44*K,.52*K,.46*K,.62,0),col(M),[0,-.36,0],O3,Z3,pt);plate(g,.34*K,.4,.08,[0,-.32,.27*K],S2);g.add(BOX,DMET,[0,-.46,.31*K],[.22*K,.04,.03]);
  for(const sx of [-1,1])g.add(BOX,DMET,[sx*.25*K,-.36,0],[.04,.48,.34*K]);
  joint(g,[0,-.72,0],.17*K,[0,0,Math.PI/2]);plate(g,.3*K,.24,.12,[0,-.72,.2*K],TR,[.12,0,0]);
  g.add(TBX(.42*K,.5*K,.44*K,.5*K,.5,.02),col(S2),[0,-.98,-.02],O3,Z3,pt);plate(g,.3*K,.42,.08,[0,-.98,.24*K],M,[-.06,0,0]);
  for(let i=0;i<3;i++)g.add(BOX,RUB,[0,-.86-i*.09,.29*K],[.2*K,.025,.02]);piston(g,[-.18*K,-.74,-.2*K],[-.18*K,-1.16,-.22*K],.035);piston(g,[.18*K,-.74,-.2*K],[.18*K,-1.16,-.22*K],.035);
  joint(g,[0,-1.2,0],.13*K);g.add(RB(.48*K,.2,.76*K,.07),col(TR),[0,-1.16,.1],O3,Z3,pt);g.add(RB(.5*K,.07,.8*K,.03),RUB,[0,-1.245,.1]);g.add(RB(.4*K,.13,.22,.05),col(M),[0,-1.1,.42*K],O3,[.25,0,0],pt)},PANEL);
 // ---- arms (pivot at the shoulder) with articulated hands ----
 const armM=ownMesh(g=>{joint(g,[0,0,0],.22*K,[0,0,Math.PI/2]);
  g.add(RB(.3*K,.46,.32*K,.08),col(M),[0,-.3,0],O3,Z3,pt);plate(g,.22*K,.3,.06,[0,-.28,.17*K],S2);piston(g,[0,-.08,-.17*K],[0,-.52,-.15*K],.03);
  joint(g,[0,-.6,0],.15*K,[0,0,Math.PI/2]);g.add(TBX(.32*K,.36*K,.32*K,.36*K,.46,0),col(TR),[0,-.86,0],O3,Z3,pt);plate(g,.3*K,.3,.06,[0,-.86,.18*K],M);
  for(let i=0;i<3;i++)g.add(BOX,RUB,[.19*K,-.78-i*.08,0],[.02,.03,.2*K]);
  joint(g,[0,-1.1,0],.1*K);g.add(RB(.26*K,.2,.3*K,.06),DMET,[0,-1.2,.02],O3,Z3,mt);
  for(let f=0;f<4;f++){const fx=(-.09+f*.06)*K;g.add(RB(.05*K,.16,.06,.02),MET,[fx,-1.36,.06],O3,[-.25,0,0],mt);g.add(RB(.045*K,.11,.055,.02),DMET,[fx,-1.48,.1],O3,[-.6,0,0],mt)}
  g.add(RB(.06,.15,.07,.02),MET,[-.16*K,-1.27,.11],O3,[-.3,0,.6],mt)},PANEL);
 const cannonM=ownMesh(g=>{joint(g,[0,0,0],.22,[0,0,Math.PI/2]);g.add(RB(.46,.6,.5,.08),col(M),[0,-.3,0],O3,Z3,pt);g.add(CYL20,col(TR),[0,-1.0,0],[.27,1.1,.27],0,mt);g.add(CYL20,DMET,[0,-1.55,0],[.33,.24,.33],0,mt);
  for(let i=0;i<4;i++)g.add(CYL20,DMET,[0,-.7-i*.18,0],[.3,.04,.3]);g.add(CYL20,col(0x7fd8ff,.95),[0,-1.68,0],[.2,.05,.2]);for(const s of [-1,1])g.add(RB(.1,.6,.24,.03),col(S2),[s*.27,-.78,0],O3,Z3,pt)},PANEL);
 const hx=(fem?.24:.3),ax=fem?.7:.88;
 const legL=kid(root,legM,[hx,1.25,0]),legR=kid(root,legM,[-hx,1.25,0]);
 // ---- torso: pelvis, armoured abs, chest with glowing core, shoulder pauldrons, back pack with exhausts ----
 kid(root,ownMesh(g=>{g.add(RB(.86*K,.3,.56*K,.08),DMET,[0,1.3,0],O3,Z3,mt);plate(g,.5*K,.26,.1,[0,1.28,.3*K],TR);for(const sx of [-1,1])plate(g,.26,.34,.5*K,[sx*.46*K,1.24,0],M,[0,0,sx*.12]);
  for(let i=0;i<3;i++)g.add(RB((.56-i*.0)*K,.13,.4*K,.04),i%2?DMET:MET,[0,1.48+i*.13,.02],O3,Z3,mt);
  g.add(TBX(.84*K,1.3*K,.54*K,.66*K,.72,.02),col(M),[0,2.0,0],O3,Z3,pt);
  for(const sx of [-1,1]){plate(g,.5*K,.42,.12,[sx*.28*K,2.06,.33*K],S2,[0,sx*.12,sx*.06]);g.add(BOX,DMET,[sx*.28*K,1.86,.37*K],[.34*K,.03,.04],[0,sx*.12,0])}
  g.add(CYL20,DMET,[0,2.02,.36*K],[.17,.08,.17],[Math.PI/2,0,0],mt);g.add(CYL20,col(E,.95),[0,2.02,.4*K],[.12,.04,.12],[Math.PI/2,0,0]);
  for(let i=0;i<4;i++)g.add(BOX,RUB,[0,1.74-i*0,.33*K+.001],[.06,.02,.02]);
  g.add(RB(.5*K,.18,.4*K,.06),DMET,[0,2.4,0],O3,Z3,mt);
  for(const sx of [-1,1]){g.add(RB(.5*K,.36,.64*K,.14),col(S2),[sx*.84*K,2.36,0],O3,[0,0,sx*.2],pt);g.add(RB(.42*K,.07,.56*K,.04),col(TR),[sx*.89*K,2.56,0],O3,[0,0,sx*.2],pt);
   g.add(BOX,DMET,[sx*1.1*K,2.24,0],[.05,.22,.5*K],[0,0,sx*.2])}
  g.add(RB(.7*K,.8,.32,.1),col(TR),[0,2.0,-.42*K],O3,Z3,pt);for(const sx of [-1,1]){g.add(CYL20,DMET,[sx*.2*K,1.72,-.56*K],[.11,.3,.11],0,mt);g.add(CYL20,col(0xff8a3c,.6),[sx*.2*K,1.56,-.56*K],[.08,.03,.08])}
  for(let i=0;i<4;i++)g.add(BOX,RUB,[0,2.25-i*.09,-.59*K],[.44*K,.025,.02])},PANEL));
 const armL=kid(root,armM,[ax,2.18,0]),armR=kid(root,armM,[-ax,2.18,0]);
 const cannon=kid(root,cannonM,[-ax,2.18,0]);cannon.vis=false;
 // ---- head: neck, helmet with crest, faceplate, visor eyes, audio receptors ----
 const head=kid(root,ownMesh(g=>{g.add(CYL7,DMET,[0,.02,0],[.14,.22,.14],0,mt);for(let i=0;i<3;i++)g.add(CYL7,MET,[0,-.04+i*.07,0],[.16,.02,.16],0,mt);
  g.add(RB(.5*K,.48,.52,.16),col(S2),[0,.36,-.03],O3,Z3,pt);g.add(RB(.4*K,.22,.12,.05),col(TR),[0,.22,.24],O3,Z3,pt);
  for(let i=0;i<4;i++)g.add(BOX,DMET,[0,.16+i*.035,.305],[.22*K,.012,.01]);
  g.add(RB(.44*K,.1,.08,.04),col(0x0d0f12),[0,.39,.25]);g.add(RB(.38*K,.05,.03,.02),col(E,.95),[0,.39,.29]);
  g.add(RB(fem?.08:.12,.12,.5,.05),col(M),[0,.62,-.02],O3,Z3,pt);if(fem)g.add(RB(.06,.1,.34,.03),col(M),[0,.58,-.3],O3,[.5,0,0],pt);
  for(const sx of [-1,1]){g.add(CYL20,DMET,[sx*.27*K,.36,0],[.11,.08,.11],[0,0,Math.PI/2],mt);g.add(CYL20,col(TR),[sx*.31*K,.36,0],[.07,.03,.07],[0,0,Math.PI/2]);
   g.add(RB(.06,.26,.3,.03),col(M),[sx*.24*K,.28,.12],O3,[0,sx*.2,0],pt)}},PANEL),[0,fem?2.42:2.47,0]);head.by=head.p[1];head.s=fem?[1.12,1.12,1.12]:[1.2,1.2,1.2];
 return{root,legL,legR,armL,armR,cannon,head}}
// ---------- vehicles (car mode for Bolt and his friends) ----------
// ---------- realistic lofted cars (Bolt's sports car and town traffic) ----------
const CARSTY={
 sport:{L:4.6,W:.98,body:[[-2.32,.6,.88,.24,3.5],[-2.18,.64,.97,.34,4],[-1.6,.66,1,.4,4.6],[-.4,.64,1,.4,4.6],[.7,.62,.99,.37,4.6],[1.6,.56,.97,.31,4],[2.15,.48,.9,.23,3.5],[2.36,.44,.78,.16,3]],
  cab:[[-1.55,.98,.72,.04,3],[-1.1,1.17,.78,.2,3],[-.3,1.26,.77,.24,3],[.45,1.16,.73,.19,3],[.95,.98,.69,.04,3]],wb:1.42,wr:.38,wz:[-1.42,1.42],spoiler:1},
 beast:{L:4.75,W:1.1,body:[[-2.36,.6,.98,.25,5],[-2.22,.66,1.08,.36,5.5],[-1.5,.7,1.12,.42,6],[-.65,.67,1.02,.4,6],[.45,.65,1.03,.38,6],[1.35,.62,1.1,.34,5.6],[2.02,.55,1.04,.26,5],[2.42,.45,.92,.16,4]],
  cab:[[-1.42,.98,.72,.04,3.6],[-1.02,1.13,.8,.17,3.6],[-.25,1.19,.78,.19,3.6],[.38,1.11,.74,.15,3.6],[.86,.96,.7,.04,3.6]],wb:1.47,wr:.45,wz:[-1.47,1.5]},
 sedan:{L:4.6,W:.95,body:[[-2.3,.62,.86,.26,3.5],[-2.15,.66,.94,.36,4],[-1.4,.68,.96,.4,4.6],[0,.68,.96,.4,4.6],[1.4,.66,.95,.38,4.4],[2.1,.6,.9,.3,3.6],[2.32,.56,.8,.2,3]],
  cab:[[-1.75,1.04,.8,.04,3.4],[-1.4,1.28,.84,.24,3.4],[-.2,1.38,.84,.3,3.4],[.75,1.3,.82,.24,3.4],[1.15,1.04,.78,.04,3.4]],wb:1.45,wr:.36,wz:[-1.45,1.45]},
 hatch:{L:4.0,W:.93,body:[[-1.98,.66,.88,.32,3.6],[-1.85,.7,.93,.4,4.4],[-1,.7,.94,.42,4.6],[.6,.68,.94,.4,4.6],[1.5,.62,.9,.32,4],[1.98,.56,.8,.22,3]],
  cab:[[-1.82,1.08,.8,.06,3.6],[-1.6,1.36,.82,.28,3.6],[-.3,1.44,.82,.32,3.6],[.55,1.32,.8,.24,3.6],[.95,1.06,.77,.05,3.6]],wb:1.3,wr:.35,wz:[-1.25,1.3]},
 suv:{L:4.8,W:1.02,body:[[-2.38,.78,.94,.36,4],[-2.25,.84,1.01,.48,5],[-1,.86,1.02,.5,5.4],[1.2,.84,1.02,.5,5.4],[2.05,.78,.98,.42,4.4],[2.4,.7,.88,.3,3.4]],
  cab:[[-2.15,1.4,.9,.06,4.2],[-1.95,1.72,.92,.34,4.2],[0,1.8,.92,.4,4.2],[1.05,1.7,.9,.32,4.2],[1.45,1.38,.86,.05,4.2]],wb:1.55,wr:.44,wz:[-1.5,1.5]},
 van:{L:5,W:1.02,body:[[-2.48,.9,.96,.5,5],[-2.35,1.15,1.02,.85,6],[1.2,1.18,1.02,.88,6],[1.9,1.0,1.0,.7,5],[2.48,.78,.9,.4,3.6]],
  cab:[[1.15,1.75,.95,.05,5],[1.45,1.85,.96,.35,5],[1.95,1.55,.92,.2,5],[2.15,1.3,.88,.04,5]],wb:1.7,wr:.42,wz:[-1.6,1.55]},
 pickup:{L:5.2,W:1.02,body:[[-2.55,.82,.95,.34,5],[-2.45,.88,1.02,.44,6],[0,.88,1.02,.46,6],[1.6,.86,1.0,.46,5.4],[2.3,.8,.96,.38,4.4],[2.6,.72,.86,.26,3.4]],
  cab:[[-.6,1.36,.92,.06,4.4],[-.4,1.7,.94,.34,4.4],[.6,1.76,.92,.38,4.4],[1.2,1.66,.9,.3,4.4],[1.6,1.34,.86,.05,4.4]],wb:1.75,wr:.45,wz:[-1.7,1.6],bed:1}};
function realCarGeo(g,sty,paint,o){o=o||{};const S=CARSTY[sty]||CARSTY.sedan,M=paint,TR=o.trim||0x2b2f36;const dk=col(0x15171a);
 g.add(loftP(S.body.map(([z,cy,w,h,e])=>[z,0,cy,w,h,e]),24),col(M),Z3,O3,Z3,PAINT);
 g.add(loftP(S.cab.map(([z,cy,w,h,e])=>[z,0,cy,w,h,e]),22),col(0x1b2430),Z3,O3,Z3,CGLASS);
 // roof skin over the glass, pillars, sills
 const cb=S.cab,mid=cb[2];g.add(loftP([[cb[1][0]+.12,0,cb[1][1]+cb[1][3]*.9,cb[1][2]*.86,.04,3],[mid[0],0,mid[1]+mid[3]*.97,mid[2]*.88,.05,3],[cb[3][0]-.1,0,cb[3][1]+cb[3][3]*.82,cb[3][2]*.84,.04,3]],16),col(o.roof||M),Z3,O3,Z3,PAINT);
 for(const sx of [-1,1]){g.add(BOX,col(M),[sx*mid[2]*.97,mid[1]-mid[3]*.1,mid[0]],[.07,mid[3]*1.75,.12],0,PAINT);
  g.add(BOX,dk,[sx*S.W*.985,S.body[2][1]-S.body[2][2]*.78,0],[.06,.14,S.L*.62]);
  g.add(RB(.08,.12,.24,.03),col(M),[sx*(S.W+.05),cb[0][1]+.1,cb[cb.length-1][0]-.1],O3,Z3,PAINT);g.add(BOX,col(0x88a0b8),[sx*(S.W+.09),cb[0][1]+.1,cb[cb.length-1][0]-.1],[.01,.09,.19],0,CGLASS);
  // wheel arches
  for(const wz of S.wz)g.add(CYL20,dk,[sx*S.W*.9,S.wr,wz],[S.wr*1.18,.32,S.wr*1.18],[0,0,Math.PI/2])}
 const zf=S.body[S.body.length-1][0],zr=S.body[0][0],yf=S.body[S.body.length-1][1],yr=S.body[0][1];
 if(!o.mean)for(const sx of [-1,1]){g.add(RB(.34,.12,.08,.04),col(0xfff6dc,.92),[sx*S.W*.62,yf+.1,zf-.02]);g.add(RB(.36,.1,.06,.03),col(0xff2a2a,.85),[sx*S.W*.66,yr+.12,zr+.02])}
 g.add(RB(S.W*.9,.16,.06,.03),dk,[0,yf-.02,zf+.01]);g.add(BOX,col(0xc9ced6),[0,yf+.02,zf+.035],[S.W*.6,.03,.01],0,CHROME);
 g.add(BOX,dk,[0,yr-.12,zr-.02],[S.W*1.5,.12,.08]);g.add(BOX,col(0xe8e8e0),[0,yr,zr-.05],[.42,.12,.01]);
 for(const sx of [-1,1])g.add(CYL7,col(0xb0b6be),[sx*.35,.32,zr-.05],[.06,.18,.06],[Math.PI/2,0,0],CHROME);
 if(S.spoiler){g.add(BOX,col(o.trim2||M),[0,S.body[1][1]+S.body[1][2]+.03,zr+.12],[1.6,.04,.26],[-.18,0,0],PAINT)}
 if(S.bed){g.add(BOX,col(0x23262b),[0,1.12,-1.2],[1.84,.08,2.4]);for(const sx of [-1,1])g.add(BOX,col(M),[sx*.96,1.3,-1.25],[.08,.36,2.5],0,PAINT);g.add(BOX,col(M),[0,1.3,-2.45],[1.9,.36,.08],0,PAINT)}
 if(o.stripe){g.add(loftP(S.body.slice(1,-1).map(([z,cy,w,h,e])=>[z,0,cy+h*.985,.16,.012,2]),8),col(o.stripe),Z3,O3,Z3,PAINT)}
 return{L:S.L,wheels:[[S.W*.86,S.wz[1],S.wr],[-S.W*.86,S.wz[1],S.wr],[S.W*.86,S.wz[0],S.wr],[-S.W*.86,S.wz[0],S.wr]]}}

const STD_W=w=>w.map(([x,z])=>[x,z,.42]);
function vehicleGeo(g,type,c){const B=c.main,S2=c.second,TR=c.trim,gl2={t:T.glass,r:1},dk=col(0x23262b);
 if(type==='sport'){const sp=realCarGeo(g,'beast',B,{trim:TR,stripe:S2,mean:1});const K=col(0x121316),MT={t:T.metal,r:1},C2=col(S2);
  // hood power bulge with twin scoops
  g.add(loftP([[.75,0,1.0,.38,.03,3],[1.35,0,1.02,.34,.08,3],[1.95,0,.95,.28,.04,3]],14),col(B),Z3,O3,Z3,PAINT);
  for(const sx of [-1,1]){g.add(RB(.2,.09,.4,.03),K,[sx*.2,1.1,1.3],O3,[.1,0,0]);for(let k=0;k<3;k++)g.add(BOX,col(0x2b2f36),[sx*.2,1.13,1.16+k*.12],[.16,.02,.03])}
  // splitter, canards, angry grille and slanted LED eyes
  g.add(BOX,K,[0,.31,2.38],[2.0,.05,.4]);for(const sx of [-1,1])g.add(BOX,K,[sx*.98,.42,2.26],[.24,.04,.2],[0,sx*.4,sx*.3]);
  g.add(RB(1.24,.24,.06,.04),K,[0,.47,2.43]);for(let i=-4;i<=4;i++)g.add(BOX,col(0x30343b),[i*.13,.47,2.46],[.02,.2,.02],0,MT);
  for(const sx of [-1,1]){g.add(RB(.5,.07,.08,.02),col(0xeaf4ff,.95),[sx*.66,.66,2.26],O3,[0,-sx*.22,sx*.2]);g.add(RB(.22,.04,.06,.02),col(0xffb020,.9),[sx*.82,.6,2.22],O3,[0,-sx*.3,sx*.25]);
   g.add(RB(.42,.18,.06,.03),K,[sx*.62,.62,2.24],O3,[0,-sx*.22,sx*.2])}
  // side intakes, fender vents, skirts, black mirrors
  for(const sx of [-1,1]){g.add(RB(.06,.24,.5,.04),K,[sx*1.09,.62,-1.05]);for(let k=0;k<3;k++)g.add(BOX,K,[sx*1.08,.74,.86+k*.15],[.05,.06,.1]);g.add(BOX,K,[sx*1.06,.3,0],[.08,.1,3.1])}
  // big rear wing on struts, diffuser, light bar, quad pipes
  for(const sx of [-1,1]){g.add(BOX,K,[sx*.62,1.2,-2.05],[.07,.36,.22],[-.2,0,0]);g.add(BOX,K,[sx*.98,1.42,-2.12],[.04,.24,.46])}
  g.add(BOX,col(B),[0,1.42,-2.12],[2.0,.06,.46],[-.12,0,0],PAINT);g.add(BOX,K,[0,1.47,-2.3],[1.98,.07,.07]);
  for(let i=-2;i<=2;i++)g.add(BOX,K,[i*.3,.33,-2.36],[.04,.18,.34]);g.add(RB(1.7,.07,.05,.02),col(0xff1f2e,.92),[0,.86,-2.39]);
  for(const sx of [-1,1])for(const dx of [.18,.34])g.add(CYL7,col(0xb0b6be),[sx*dx,.34,-2.42],[.075,.2,.075],[Math.PI/2,0,0],CHROME);
  g.add(RB(.34,.1,.4,.04),K,[0,1.24,-.15]);g.add(BOX,C2,[0,1.25,-.15],[.06,.02,.36]);
  return sp}
 if(['sedan','hatch','sport','taxi','van','pickup','police','icecream'].includes(type)){const base=type==='police'?'sedan':type==='icecream'?'van':type;
  carGeo(g,{body:B,trim:TR,type:base,stripe:S2});const sp=carSpec(base);
  if(type==='police'){g.add(RB(1.25,.2,.42,.06),col(0x2b2f36),[0,1.9,-.3]);g.add(RB(.5,.14,.34,.05),col(0xff2a2a,.95),[-.33,2.04,-.3]);g.add(RB(.5,.14,.34,.05),col(0x2a6bff,.95),[.33,2.04,-.3]);g.add(BOX,col(S2),[0,.9,0],[2.03,.26,2.2])}
  if(type==='icecream'){g.add(BOX,col(S2),[0,.62,0],[2.04,.22,sp.L-.2]);g.add(CONE,col(0xe0b070),[0,2.95,-.6],[.5,1.1,.5],[Math.PI,0,0]);g.add(SPHM,col(0xff9ec7),[0,3.65,-.6],[.62,.55,.62]);g.add(SPHM,col(0xfff1d6),[0,4.05,-.6],[.45,.4,.45]);
   g.add(BOX,col(S2),[1.05,2.0,-.8],[.08,.25,2.6],[0,0,-.4])}
  return{L:sp.L,wheels:STD_W(sp.wheels)}}
 if(type==='race'){g.add(TBX(1.5,1.1,4.6,4.0,.42,0),col(B),[0,.56,.1]);g.add(RB(1.9,.5,1.9,.16),col(B),[0,.6,-.7]);g.add(TBX(1.1,.5,1.6,1.2,.3,.3),col(B),[0,.92,1.4]);g.add(RB(.52,.12,.9,.05),col(0x15171a),[0,.84,.05]);g.add(RB(.6,.55,.7,.18),col(S2),[0,.98,-.6]);
  g.add(BOX,col(S2),[0,.3,2.35],[2.2,.08,.5]);g.add(BOX,col(S2),[0,1.38,-2.1],[1.9,.1,.6]);for(const s of [-1,1]){g.add(BOX,col(B),[s*.92,1.1,-2.1],[.06,.6,.66]);g.add(BOX,col(B),[s*1.05,.32,2.35],[.06,.3,.5])}
  g.add(BOX,col(S2),[0,.8,1.0],[.16,.02,2.2]);g.add(BOX,dk,[0,1.05,-1.6],[.12,.55,.12]);return{L:4.8,wheels:[[1.0,1.55,.46],[-1.0,1.55,.46],[1.02,-1.45,.52],[-1.02,-1.45,.52]]}}
 if(type==='monster'){g.oy=1.25;carGeo(g,{body:B,trim:TR,type:'pickup',stripe:S2});g.oy=0;g.add(BOX,dk,[0,1.2,0],[1.6,.4,3.2]);for(const s of [-1,1])for(const z of [-1.4,1.4])g.add(BOX,col(TR),[s*.75,1.0,z],[.14,1.1,.14],[0,0,s*.4]);
  g.add(RB(1.4,.16,.42,.06),col(0x2b2f36),[0,3.05,.6]);for(const s of [-1,1])g.add(RB(.26,.18,.2,.05),col(0xfff3c0,.9),[s*.45,3.18,.6]);return{L:4.4,wheels:[[1.3,1.45,.95],[-1.3,1.45,.95],[1.3,-1.45,.95],[-1.3,-1.45,.95]]}}
 if(type==='dump'){g.add(RB(2.2,.5,6.2,.1),dk,[0,.95,0]);g.add(RB(2.4,1.7,1.9,.14),col(B),[0,2.05,2.1]);g.add(BOX,col(0xffffff),[0,2.45,3.06],[2.1,.8,.06],0,{t:T.glass,r:[2.1,.8]});
  for(const s of [-1,1]){g.add(BOX,col(0xffffff),[s*1.21,2.45,2.2],[.06,.7,1.3],0,{t:T.glass,r:[1.3,.7]});g.add(CYL7,col(0x8a8f96),[s*1.0,3.3,1.15],[.09,1.4,.09])}
  g.add(BOX,col(B),[0,1.55,3.08],[2.3,.6,.06],0,{t:T.carfront,r:[2.3,.6]});g.add(RB(2.5,.3,.3,.08),col(TR),[0,1.05,3.15]);
  g.add(TBX(2.4,2.7,3.6,4.1,1.5,0),col(S2),[0,2.25,-1.0],O3,0,{t:T.metal,r:2});g.add(BOX,col(0x3a3d42),[0,2.98,-1.0],[2.4,.06,3.8]);g.add(BOX,col(S2),[0,3.1,.95],[2.6,.3,.5]);
  return{L:6.4,wheels:[[1.1,2.1,.62],[-1.1,2.1,.62],[1.1,-1.0,.62],[-1.1,-1.0,.62],[1.1,-2.4,.62],[-1.1,-2.4,.62]]}}
 if(type==='fire'){g.add(RB(2.3,.5,7.2,.1),dk,[0,.95,0]);g.add(RB(2.4,2.0,2.2,.16),col(B),[0,2.1,2.6]);g.add(BOX,col(0xffffff),[0,2.6,3.71],[2.1,.85,.06],0,{t:T.glass,r:[2.1,.85]});
  g.add(BOX,col(B),[0,1.5,3.72],[2.3,.6,.06],0,{t:T.carfront,r:[2.3,.6]});g.add(RB(2.5,.3,.3,.08),col(TR),[0,1.05,3.8]);g.add(RB(1.6,.2,.4,.06),col(0xff2a2a,.95),[0,3.2,2.9]);
  g.add(RB(2.4,2.1,4.9,.14),col(B),[0,2.15,-1.0]);for(const s of [-1,1]){g.add(BOX,col(S2),[s*1.22,1.7,-1.0],[.04,.25,4.8]);for(let z=-3;z<1;z+=1.3)g.add(RB(.04,1.1,1.1,.02),col(TR),[s*1.21,2.4,z+.1],O3,0,{t:T.metal,r:1})}
  for(const s of [-1,1])g.add(BOX,col(TR),[s*.55,3.38,-1.2],[.1,.12,5.4]);for(let z=-3.8;z<1.4;z+=.6)g.add(BOX,col(TR),[0,3.38,z],[1.1,.08,.08]);g.add(CYL20,col(TR),[0,3.3,1.5],[.5,.5,.5],[0,0,Math.PI/2]);
  return{L:7.6,wheels:[[1.12,2.6,.6],[-1.12,2.6,.6],[1.12,-1.6,.6],[-1.12,-1.6,.6],[1.12,-2.9,.6],[-1.12,-2.9,.6]]}}
 if(type==='bus'){g.add(RB(2.5,2.4,9.2,.3),col(B),[0,1.85,0]);for(const s of [-1,1]){g.add(BOX,col(0xffffff),[s*1.255,2.4,-.3],[.04,.85,7.6],0,{t:T.glass,r:[7.6/6,.85]});g.add(BOX,col(S2),[s*1.26,1.45,0],[.04,.22,9.0]);
   g.add(BOX,col(S2),[s*1.26,1.95,0],[.04,.12,9.0])}g.add(BOX,col(0xffffff),[0,2.45,4.62],[2.2,1.0,.06],0,{t:T.glass,r:[2.2,1.0]});g.add(BOX,col(B),[0,1.3,4.62],[2.2,.7,.06],0,{t:T.carfront,r:[2.2,.7]});
  g.add(BOX,col(B),[0,1.3,-4.62],[2.2,.7,.06],0,{t:T.carrear,r:[2.2,.7]});g.add(RB(2.6,.3,.3,.08),col(0x2b2f36),[0,.75,4.7]);g.add(RB(2.6,.3,.3,.08),col(0x2b2f36),[0,.75,-4.7]);
  g.add(BOX,col(0x2b2f36),[1.27,1.6,3.6],[.04,1.9,.9]);g.add(RB(1.8,.14,.4,.05),col(0xff9a3c,.7),[0,3.1,4.3]);return{L:9.2,wheels:[[1.15,3.1,.55],[-1.15,3.1,.55],[1.15,-2.8,.55],[-1.15,-2.8,.55]]}}
 if(type==='tow'){carGeo(g,{body:B,trim:TR,type:'pickup',stripe:S2});g.add(BOX,col(TR),[0,2.0,-1.3],[.3,.3,2.6],[.5,0,0]);g.add(BOX,col(TR),[0,2.55,-2.35],[.18,1.2,.18]);g.add(TOR,col(0x8a96a3),[0,1.85,-2.35],[.25,.25,.25]);
  g.add(RB(1.2,.18,.36,.05),col(0xff9a1a,.95),[0,1.97,.35]);return{L:4.4,wheels:STD_W(carSpec('pickup').wheels)}}
 if(type==='jeep'){g.add(RB(2.0,.85,3.9,.12),col(B),[0,1.05,0],O3,0,{t:T.carside,r:[3.9,.85]});g.add(BOX,col(B),[0,1.02,1.97],[1.7,.6,.06],0,{t:T.carfront,r:[1.7,.6]});g.add(RB(2.0,.1,1.2,.04),col(B),[0,1.5,1.3]);
  g.add(BOX,col(0xffffff),[0,1.95,.68],[1.8,.8,.06],[-.15,0,0],{t:T.glass,r:[1.8,.8]});for(const s of [-1,1]){g.add(BOX,col(TR),[s*.92,2.0,-.3],[.1,1.0,.1]);g.add(BOX,col(TR),[s*.92,2.5,-.85],[.1,.1,1.2])}
  g.add(BOX,col(TR),[0,2.5,-.3],[1.94,.1,.1]);g.add(RB(.6,.5,.6,.12),dk,[.45,1.65,-.4]);g.add(RB(.6,.5,.6,.12),dk,[-.45,1.65,-.4]);g.add(CYL20,col(0xffffff),[0,1.35,-2.15],[.5,.3,.5],[Math.PI/2,0,0],{t:T.tire,r:1,ctr:true});
  g.add(BOX,col(S2),[0,1.3,0],[2.02,.18,3.6]);return{L:3.9,wheels:[[1.05,1.3,.55],[-1.05,1.3,.55],[1.05,-1.25,.55],[-1.05,-1.25,.55]]}}
 return vehicleGeo(g,'sedan',c)}
// ---------- one full set of forms (robot, vehicle, helicopter, plane, boat/sub) ----------
const gunMesh=(n,len,rad)=>ownMesh(g=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=n>1?rad:0;g.add(CYL7,col(0x2b2f36),[Math.cos(a)*r,Math.sin(a)*r,len/2],[.055,len,.055],[Math.PI/2,0,0],{t:T.metal,r:.5})}
 g.add(CYL7,col(0x5b636e),[0,0,len*.15],[rad+.09,.16,rad+.09],[Math.PI/2,0,0],{t:T.metal,r:.5});g.add(CYL7,col(0x5b636e),[0,0,len*.85],[rad+.07,.1,rad+.07],[Math.PI/2,0,0],{t:T.metal,r:.5})},PANEL);
function makeFormSet(c,o){KEEPSRC=true;try{return makeFormSet0(c,o)}finally{KEEPSRC=false}}
function makeFormSet0(c,o){const R0=o.root||node(),Fs={root:R0},M=c.main,S2=c.second,TR=c.trim,E=c.eyes,own=o.own||{},GLS={t:T.glass,r:1};
 const rb=robotTree(c,o.style);R0.kids.push(rb.root);Object.assign(Fs,{robot:rb.root,legL:rb.legL,legR:rb.legR,armL:rb.armL,armR:rb.armR,cannon:rb.cannon,head:rb.head});
 const car=kid(R0);Fs.car=car;let spec;kid(car,ownMesh(g=>{spec=vehicleGeo(g,o.car||'sport',c)}));Fs.wheels=spec.wheels.map(([x,z,r])=>{const w=kid(car,WHEELM,[x,r,z]);w.s=[r/.42,r/.42,r/.42];w.wr=r;return w});Fs.vlen=spec.L;
 const heli=kid(R0);Fs.heli=heli;Fs.rotors=[];
 if(own.twinHeli){kid(heli,ownMesh(g=>{g.add(SPH,col(M),[0,2.0,0],[1.5,1.4,3.3]);g.add(BOX,col(S2),[0,1.5,0],[3.02,.4,5.2]);g.add(SPH,col(0xffffff),[0,2.2,2.4],[1.1,.85,1.0],0,GLS);
   g.add(BOX,col(S2),[0,2.9,-2.5],[1.0,1.5,1.4]);g.add(CYL7,col(DK),[0,3.4,2.0],[.15,.6,.15]);
   for(const sx of [-1,1]){g.add(BOX,col(TR),[sx*1.35,2.0,0],[.12,.5,4.4]);g.add(CYL7,col(TR),[sx*1.0,.1,0],[.1,4.2,.1],[Math.PI/2,0,0]);for(const sz of [-1.4,1.4])g.add(BOX,col(DK),[sx*.9,.6,sz],[.1,1,.1],[0,0,sx*.25])}},PANEL));
  const rm=ownMesh(g=>{g.add(SPHL,col(DK),Z3,[.3,.2,.3]);for(let i=0;i<3;i++){const a=i/3*Math.PI*2;g.add(BOX,col(0x39424e),[Math.cos(a)*2.8,0,Math.sin(a)*2.8],[5.6,.06,.4],[0,-a,0]);g.add(BOX,col(S2),[Math.cos(a)*5.4,.02,Math.sin(a)*5.4],[.6,.07,.42],[0,-a,0])}});
  kid(heli,ownMesh(g=>{g.add(CYL,col(M),[0,2.5,-5.3],[.5,4.2,.5],[Math.PI/2,0,0]);g.add(CYL,col(S2),[0,2.5,-5.3],[.52,.5,.52],[Math.PI/2,0,0]);g.add(BOX,col(S2),[0,3.5,-7.2],[.16,2,1.2],[-.25,0,0]);
   g.add(BOX,col(M),[0,2.5,-7],[2.6,.12,.8]);for(const s of [-1,1])g.add(BOX,col(S2),[s*1.3,2.75,-7],[.1,.6,.7])},PANEL));
  Fs.rotors.push(kid(heli,rm,[0,3.75,2.0]),kid(heli,rm,[0,3.75,-2.5]));kid(heli,ownMesh(g=>{g.add(SPHL,col(0x39424e),Z3,[.34,.3,.34]);g.add(BOX,col(0x39424e),[0,.22,0],[.3,.2,.5])},PANEL),[0,.88,2.75]);Fs.gunSpin=kid(heli,gunMesh(3,1.3,.1),[0,.78,2.85]);Fs.tailRotor=kid(heli,ownMesh(g=>{g.add(BOX,col(0x39424e),Z3,[.06,1.8,.2]);g.add(BOX,col(0x39424e),Z3,[.06,.2,1.8])}),[.25,3.6,-7.4])}
 else{kid(heli,ownMesh(g=>{const DM=col(0x2c3138),GLH={t:20,r:1};
   g.add(loftP([[-1.5,0,1.6,.5,.5,2.6],[-.8,0,1.62,.86,.86,2.8],[0,0,1.64,.96,.96,3],[1,0,1.56,.92,.88,2.8],[1.8,0,1.42,.74,.7,2.5],[2.4,0,1.3,.44,.44,2.2],[2.7,0,1.24,.08,.08,2]],22),col(M),Z3,O3,Z3,PAINT);
   g.add(loftP([[.5,0,1.95,.72,.45,2.4],[1.5,0,1.84,.76,.5,2.4],[2.3,0,1.56,.52,.36,2.2],[2.62,0,1.38,.12,.08,2]],18),col(0x1b2430),Z3,O3,Z3,GLH);
   for(const sx of [-1,1])g.add(BOX,col(0x1b2430),[sx*.95,1.75,-.2],[.04,.6,.9],0,GLH);g.add(BOX,col(S2),[0,1.15,0],[1.96,.12,3.4],0,PAINT);
   g.add(RB(.9,.5,2.0,.18),col(M),[0,2.55,-.5],O3,Z3,PAINT);for(const sx of [-1,1]){g.add(BOX,DM,[sx*.46,2.6,-.5],[.02,.25,1.2]);g.add(CYL7,DM,[sx*.3,2.62,-1.55],[.12,.4,.12],[Math.PI/2.4,0,0],CHROME)}
   g.add(loftP([[-1.2,0,1.9,.42,.38,2.4],[-3,0,2.02,.22,.2,2.2],[-5.7,0,2.15,.12,.12,2]],14),col(M),Z3,O3,Z3,PAINT);g.add(BOX,col(S2),[0,2.02,-3],[.46,.04,3.6],[-.05,0,0],PAINT);
   g.add(finP(1.4,1.1,.5,.8,.08),col(S2),[0,2.15,-5.2],O3,[-Math.PI/2,0,0],PAINT);g.add(wingP(.9,.6,.35,.2,.06),col(M),[.05,2.05,-4.6],O3,[0,Math.PI/2,0],PAINT);g.add(wingP(.9,.6,.35,.2,.06),col(M),[-.05,2.05,-4.6],[1,1,-1],[0,Math.PI/2,0],PAINT);
   g.add(CYL7,DM,[0,3.0,-.3],[.12,.6,.12],0,CHROME);
   for(const sx of [-1,1]){g.add(CYL7,col(0x9aa1aa),[sx*1.0,.12,.1],[.07,3.4,.07],[Math.PI/2,0,0],CHROME);g.add(CYL7,col(0x9aa1aa),[sx*1.0,.24,1.95],[.07,.5,.07],[Math.PI/2-.6,0,0],CHROME);
    for(const sz of [-.7,.9])g.add(CYL7,col(0x9aa1aa),[sx*.84,.62,sz],[.06,1.05,.06],[0,0,sx*.32],CHROME);g.add(RB(.14,.12,.24,.04),col(0xff2a2a,.8),[sx*.98,1.55,.4])}
   g.add(RB(.12,.08,.12,.03),col(0xffffff,.9),[0,.86,2.3])},PANEL));
  Fs.rotors.push(kid(heli,ownMesh(g=>{g.add(CYL20,col(0x2c3138),Z3,[.32,.22,.32],0,CHROME);for(let i=0;i<4;i++){const a=i/4*Math.PI*2;
    g.add(BOX,col(0x30353c),[Math.cos(a)*2.8,0,Math.sin(a)*2.8],[5.3,.05,.32],[0,-a,.04]);g.add(BOX,col(S2),[Math.cos(a)*5.3,.01,Math.sin(a)*5.3],[.35,.055,.33],[0,-a,0])}}),[0,3.3,-.3]));
  Fs.tailRotor=kid(heli,ownMesh(g=>{g.add(CYL7,col(0x2c3138),Z3,[.08,.1,.08],[0,0,Math.PI/2]);g.add(BOX,col(0x30353c),Z3,[.05,1.3,.16]);g.add(BOX,col(0x30353c),Z3,[.05,.16,1.3])}),[.2,2.4,-5.65]);
  kid(heli,ownMesh(g=>{g.add(SPHL,col(0x39424e),Z3,[.3,.26,.3]);g.add(BOX,col(0x39424e),[0,.2,0],[.26,.18,.42])},PANEL),[0,.92,1.9]);Fs.gunSpin=kid(heli,gunMesh(3,1.1,.09),[0,.84,2.0])}
 const plane=kid(R0);Fs.plane=plane;Fs.prop=null;Fs.flame=null;
 if(own.jet){kid(plane,ownMesh(g=>{const GL={t:20,r:1},DM=col(0x2c3138);
   g.add(loftP([[-4.1,0,1.25,.44,.4,2.4],[-3.5,0,1.3,.66,.5,3],[-2,0,1.36,.8,.58,3.2],[0,0,1.38,.76,.62,3],[1.6,0,1.36,.6,.56,2.6],[2.8,0,1.32,.42,.42,2.2],[3.8,0,1.28,.2,.22,2],[4.5,0,1.26,.03,.04,2]],24),col(M),Z3,O3,Z3,PAINT);
   g.add(loftP([[.3,0,1.84,.05,.03,2.2],[.9,0,1.98,.32,.22,2.4],[1.7,0,2.0,.34,.25,2.4],[2.4,0,1.86,.24,.15,2.2],[2.8,0,1.74,.04,.03,2]],18),col(0x6b5a2a),Z3,O3,Z3,GL);
   g.add(BOX,col(TR),[0,1.98,.32],[.5,.06,.08],0,PAINT);
   for(const sx of [-1,1]){g.add(loftP([[-1.2,sx*.84,1.12,.26,.32,3.4],[.6,sx*.86,1.14,.3,.34,3.4],[1.3,sx*.82,1.16,.28,.31,3.2]],14),col(M),Z3,O3,Z3,PAINT);g.add(RB(.44,.52,.04,.06),col(0x0d0f12),[sx*.82,1.16,1.33]);
    g.add(wingP(3.7,3.3,.8,1.9,.16),col(M),[sx*.55,1.12,-.9],[1,1,sx],[0,Math.PI/2,0],PAINT);g.add(BOX,col(S2),[sx*3.9,1.12,-2.65],[.5,.1,.65],[0,0,0],PAINT);
    g.add(wingP(1.7,1.4,.55,.9,.1),col(M),[sx*.45,1.3,-3.2],[1,1,sx],[0,Math.PI/2,0],PAINT);
    g.add(finP(1.6,1.6,.6,1.0,.1,sx*.5),col(S2),[sx*.42,1.7,-2.6],O3,[-Math.PI/2,0,0],PAINT);
    g.add(CYL20,DM,[sx*.36,1.26,-3.95],[.3,.6,.3],[Math.PI/2,0,0],CHROME);g.add(CYL20,col(0x111317),[sx*.36,1.26,-4.26],[.24,.05,.24],[Math.PI/2,0,0]);
    g.add(CYL,col(0xf4f6f8),[sx*2.1,.86,-.8],[.13,2,.13],[Math.PI/2,0,0]);g.add(CONE7,col(0xd62828),[sx*2.1,.86,.35],[.13,.35,.13],[Math.PI/2,0,0]);for(const fz of [-1.7,-1.55])g.add(BOX,col(0xf4f6f8),[sx*2.1,.86,fz],[.42,.02,.18]);
    g.add(CYL7,col(0x5b636e),[sx*1.0,.82,1.0],[.14,1.3,.14],[Math.PI/2,0,0],CHROME);g.add(CYL7,col(0x2b2f36),[sx*1.0,.82,1.85],[.06,.7,.06],[Math.PI/2,0,0]);
    g.add(CYL7,col(BLK),[sx*.8,.25,.2],[.2,.14,.2],[0,0,Math.PI/2]);g.add(CYL7,DM,[sx*.8,.7,.2],[.04,.8,.04],0,CHROME)}
   g.add(CYL7,col(BLK),[0,.25,2.6],[.16,.12,.16],[0,0,Math.PI/2]);g.add(CYL7,DM,[0,.75,2.6],[.04,.9,.04],0,CHROME);g.add(BOX,col(S2),[0,1.0,-.5],[.06,.02,5.5])},PANEL));
  Fs.flame=kid(plane,build(g=>{for(const sx of [-1,1])g.add(CONE7,col(0x6fb7ff,1),[sx*.36,0,-.7],[.24,1.4,.24],[-Math.PI/2,0,0])}),[0,1.26,-4.2])}
 else{kid(plane,ownMesh(g=>{g.add(CYL,col(M),[0,1.25,.4],[.75,3.0,.75],[Math.PI/2,0,0]);g.add(cylP(.25,.75,12),col(M),[0,1.3,-2.3],[1,2.4,1],[-Math.PI/2,0,0]);
   g.add(CONE,col(TR),[0,1.25,2.5],[.76,1.2,.76],[Math.PI/2,0,0]);g.add(SPH,col(0xffffff),[0,1.85,.8],[.55,.45,.95],0,GLS);
   g.add(BOX,col(S2),[0,1.12,.3],[7.6,.18,1.5]);for(const sx of [-1,1]){g.add(BOX,col(M),[sx*3.7,1.14,.3],[.4,.22,1.52]);g.add(CYL7,col(0x5b636e),[sx*1.8,.86,.9],[.17,1.5,.17],[Math.PI/2,0,0],{t:T.metal,r:.5});g.add(CONE7,col(0x5b636e),[sx*1.8,.86,-.05],[.17,.4,.17],[-Math.PI/2,0,0]);g.add(CYL7,col(0x2b2f36),[sx*1.8,.86,1.95],[.07,.8,.07],[Math.PI/2,0,0])}
   g.add(BOX,col(TR),[0,.62,.4],[.9,.18,3]);g.add(BOX,col(S2),[0,1.42,-3.0],[2.8,.12,.8]);g.add(BOX,col(M),[0,2.05,-3.1],[.14,1.3,1.0]);
   for(const sx of [-1,1]){g.add(BOX,col(DK),[sx*.9,.55,.8],[.08,.7,.08]);g.add(CYL7,col(BLK),[sx*.9,.25,.8],[.25,.18,.25],[0,0,Math.PI/2])}g.add(CYL7,col(BLK),[0,.45,-3.0],[.16,.12,.16],[0,0,Math.PI/2])},PANEL));
  Fs.prop=kid(plane,ownMesh(g=>{g.add(SPHL,col(DK),Z3,[.22,.22,.22]);g.add(BOX,col(0x39424e),Z3,[.2,2.8,.08]);g.add(BOX,col(S2),[0,1.3,0],[.22,.3,.09]);g.add(BOX,col(S2),[0,-1.3,0],[.22,.3,.09])}),[0,1.25,3.15])}
 const boat=kid(R0);Fs.boat=boat;const hull=kid(boat);Fs.hull=hull;
 const bk=own.boatK||(own.bigBoat?'bigBoat':'smallBoat');
 if(bk==='battleship'){kid(hull,ownMesh(g=>{const GR=0x7d8794,GD=0x5f6873;g.add(BOX,col(GD),[0,-1.4,0],[6,2.4,28]);g.add(BOX,col(GR),[0,.6,0],[6.6,2.2,29]);g.add(CONE,col(GR),[0,.4,16.2],[3.3,5,1.5],[Math.PI/2,0,0]);g.add(CONE,col(GD),[0,-1.4,15.4],[3,4,1.2],[Math.PI/2,0,0]);
   g.add(BOX,col(0x8a5a33),[0,1.75,0],[6.2,.12,28.6],0,{t:T.wood,r:3});g.add(BOX,col(M),[0,.2,0],[6.7,.4,29.1]);g.add(BOX,col(GR),[0,3.2,-2],[4.6,3,8],0,{t:T.metal,r:3});g.add(BOX,col(GR),[0,5.6,-1],[3.4,2,4.4],0,{t:T.metal,r:2});
   g.add(BOX,col(0xffffff),[0,6,1.25],[3,.7,.06],0,{t:T.glass,r:[3,.7]});g.add(BOX,col(GR),[0,7.3,-1.4],[2.4,1.4,2.6]);g.add(CYL7,col(GD),[0,10,-1.4],[.12,4,.12]);g.add(BOX,col(GD),[0,11.2,-1.4],[2.4,.12,.12]);
   g.add(CYL20,col(GR),[0,6,-5.2],[1.1,4,1.6]);g.add(CYL20,col(0x2b2f36),[0,8.1,-5.2],[1.15,.4,1.65]);g.add(BOX,col(S2),[0,4.9,-2],[4.7,.4,8.1]);
   for(const[tz,ty]of [[9,1.8],[4.5,3.4],[-9,1.8]]){g.add(CYL20,col(GD),[0,ty+.3,tz],[1.9,.6,1.9]);g.add(RB(3,1.4,3.2,.3),col(GR),[0,ty+1.2,tz]);for(const sx of [-.55,.55])g.add(CYL7,col(GD),[sx,ty+1.3,tz+(tz<0&&false?-3:3)],[.22,3.6,.22],[Math.PI/2,0,0])}
   if(true){g.add(BOX,col(GR),[0,3.4,4.5],[3.4,1.6,3.4])}
   for(const s of [-1,1]){g.add(BOX,col(TR),[s*3.35,2.1,0],[.08,.5,27]);for(let k=0;k<4;k++)g.add(CYL7,col(GD),[s*2.4,2.4,-8+k*3.2],[.14,1.6,.14],[0,0,s*.5])}
   g.add(CYL7,col(TR),[0,4.2,-13.5],[.06,5,.06]);g.add(BOX,col(M),[.8,6.2,-13.5],[1.6,1,.05])},PANEL))}
 else if(bk==='bigBoat'){kid(hull,ownMesh(g=>{g.add(BOX,col(TR),[0,-.55,-.4],[4.0,1.0,9.2]);g.add(BOX,col(M),[0,.55,-.4],[4.4,1.3,9.6]);g.add(CONE,col(M),[0,.4,5.0],[2.2,2.2,.9],[Math.PI/2,0,0]);
   g.add(BOX,col(0xf4f6f8),[0,1.26,-.4],[4.2,.12,9.4],0,{t:T.wood,r:2});g.add(BOX,col(S2),[0,2.3,-1.2],[3.4,2,4.4]);g.add(BOX,col(0xf4f6f8),[0,3.8,-1.6],[2.6,1.2,3]);
   g.add(BOX,col(0xffffff),[0,3.9,-.08],[2.3,.6,.06],0,GLS);g.add(CYL,col(S2),[0,5.0,-2.6],[.6,2,.6]);g.add(CYL,col(M),[0,5.6,-2.6],[.65,.4,.65]);
   for(const s of [-1,1]){g.add(TOR,col(0xff8a1f),[s*2.25,1.6,1.4],[.5,.5,.5],[0,Math.PI/2,0]);g.add(BOX,col(TR),[s*2.15,1.6,-.4],[.08,.5,9])}
   g.add(CYL7,col(TR),[0,6.2,-1.0],[.06,3,.06]);g.add(BOX,col(M),[.5,7.3,-1.0],[1,.6,.05]);g.add(CYL7,col(0x5b636e),[0,1.36,3.7],[0.42,.22,0.42],0,{t:T.metal,r:.5});g.add(BOX,col(0x5b636e),[0,1.69,3.7],[0.55,0.39,0.65],0,{t:T.metal,r:.5});for(const s of [-1,1])g.add(CYL7,col(0x2b2f36),[s*0.13,1.71,4.68],[.06,1.43,.06],[Math.PI/2,0,0]);},PANEL))}
 else{kid(hull,ownMesh(g=>{g.add(BOX,col(TR),[0,-.35,-.3],[2.2,.5,4.4]);g.add(BOX,col(M),[0,.25,-.3],[2.6,.8,4.8]);g.add(CONE,col(M),[0,.2,2.7],[1.3,1.6,.42],[Math.PI/2,0,0]);
   g.add(BOX,col(S2),[0,.68,-.3],[2.62,.12,4.82]);g.add(BOX,col(0xffffff),[0,1.15,.7],[2.0,.7,.06],[-.35,0,0],GLS);
   g.add(BOX,col(S2),[0,.8,-.9],[1.8,.4,1.2]);g.add(BOX,col(DK),[0,.7,-2.9],[.7,1.1,.6]);g.add(BOX,col(TR),[0,1.35,-2.9],[.8,.3,.7]);for(const s of [-1,1])g.add(BOX,col(TR),[s*1.25,.95,-.5],[.06,.3,3.6]);g.add(CYL7,col(0x5b636e),[0,0.84,1.75],[0.32,.22,0.32],0,{t:T.metal,r:.5});g.add(BOX,col(0x5b636e),[0,1.09,1.75],[0.42,0.30,0.50],0,{t:T.metal,r:.5});for(const s of [-1,1])g.add(CYL7,col(0x2b2f36),[s*0.10,1.11,2.50],[.06,1.10,.06],[Math.PI/2,0,0]);},PANEL))}
 Fs.sub=kid(boat,ownMesh(g=>{g.add(SPH,col(M),[0,.2,0],[1.4,1.3,4.2]);g.add(RB(1.0,1.2,2.0,.3),col(S2),[0,1.5,.3]);g.add(CYL7,col(TR),[0,2.5,.7],[.08,1.0,.08]);g.add(BOX,col(TR),[.18,2.95,.7],[.4,.1,.1]);
  for(const s of [-1,1]){g.add(BOX,col(S2),[s*1.3,.2,1.6],[1.2,.08,.6]);g.add(SPHL,col(E,.9),[s*1.25,.45,1.2],[.18,.18,.12],[0,s*1.2,0]);g.add(SPHL,col(E,.9),[s*1.25,.45,-.2],[.18,.18,.12],[0,s*1.2,0])}
  g.add(BOX,col(S2),[0,.2,-3.7],[.08,1.6,.8]);g.add(BOX,col(S2),[0,.2,-3.7],[1.8,.08,.8]);g.add(SPHL,col(E,.95),[0,.5,3.9],[.5,.4,.3])},PANEL));Fs.sub.vis=false;
 Fs.list=[Fs.robot,Fs.car,Fs.heli,Fs.plane,Fs.boat];for(const f of Fs.list)panelize(f,Fs);return Fs}
const player=addRoot(node());
const hookRope=addRoot(node(build(g=>g.add(BOX,col(0x39424e),[0,-.5,0],[.09,1,.09]))));
const hookEnd=addRoot(node(build(g=>{g.add(BOX,col(0xc0c7cf),[0,0,0],[.5,.4,.5],0,{t:T.metal,r:.5});g.add(TOR,col(0x8a96a3),[0,-.55,0],[.42,.42,.42])})));
let F={};
function buildForms(){for(const k of player.kids)freeTree(k);player.kids.length=0;F=makeFormSet(S.colors,{root:player,style:'m',car:'sport',own:Object.assign({},S.own,{boatK:S.boatK})});F.animal=kid(player);F.list.push(F.animal);try{buildAnimal()}catch(e){}rebuildStatues()}

const statues=[];
function makeStatue(x,z,yaw,sc,base){const t=robotTree(S.colors);const n=addRoot(t.root);n.p=[x,base,z];n.r=[0,yaw,0];n.s=[sc,sc,sc];t.armR.r[0]=-2.6;t.armL.r[0]=.2;return n}
function rebuildStatues(){for(const s of statues){if(s.n){removeRoot(s.n);freeTree(s.n)}s.n=makeStatue(s.x,s.z,s.yaw,s.sc,s.base)}}
// (the big HQ statue was removed)

/* =====================================================================
   CITY LIFE: traffic + pedestrians
   ===================================================================== */
const TN=[];for(const x of GRID)for(const z of GRID)TN.push({x,z,nb:[]});
for(const n of TN)for(const[dx,dz]of [[50,0],[-50,0],[0,50],[0,-50]]){const m=TN.find(k=>k.x===n.x+dx&&k.z===n.z+dz);if(m)n.nb.push(m)}
const CARCOLS=[0xf4f4f4,0xc9ced4,0x2b2f36,0x1f3a68,0xb0282b,0x6b7078,0xd8cdb4,0x2e5e3a,0x8aa9c9,0x7a2e2e];
const TTYPES=['sedan','hatch','van','taxi','pickup','sedan','sport','hatch','sedan','taxi','van','sedan'];
const traffic=[],dynSolids=[];
const KCARS=['sedan','hatchback-sports','van','taxi','truck','suv','sedan-sports','police','sedan','taxi','delivery','suv-luxury','ambulance','garbage-truck','firetruck','van'],KWM={},KCS=1.7;
const kWheel=(w,mir)=>KWM[w+mir]||(KWM[w+mir]=build(g=>addKM(g,w,0,0,0,0,KCS,{mir})));
(kon('kc')&&window.KM_CARS?KCARS:TTYPES).forEach((type,i)=>{const body=type==='taxi'?0xf2c40f:CARCOLS[i%CARCOLS.length];let root,wh,wr=.42;
 const ki=kon('kc')&&window.KM_CARS&&KM_CARS[type];
 const RM={sedan:'sedan','hatchback-sports':'hatch',van:'van',taxi:'sedan',truck:'pickup',suv:'suv','sedan-sports':'sport',police:'sedan','suv-luxury':'suv'},rs=RM[type];let rspec=null;
 if(rs){const paint=type==='taxi'?0xf2c40f:type==='police'?0xf4f6f8:CARCOLS[(i*3)%CARCOLS.length];
  root=addRoot(node(build(g=>{rspec=realCarGeo(g,rs,paint,{stripe:type==='police'?0x1e3a8a:null,roof:type==='police'?0x1e2a4a:null});
   if(type==='taxi'){g.add(RB(.6,.22,.3,.05),col(0xfff3b0,.6),[0,CARSTY.sedan.cab[2][1]+CARSTY.sedan.cab[2][2]+.15,-.2])}
   if(type==='police'){const y=CARSTY.sedan.cab[2][1]+CARSTY.sedan.cab[2][2]+.12;g.add(RB(1.2,.12,.32,.04),col(0x2b2f36),[0,y,-.2]);g.add(RB(.5,.12,.28,.04),col(0xff2a2a,.95),[-.32,y+.08,-.2]);g.add(RB(.5,.12,.28,.04),col(0x2a6bff,.95),[.32,y+.08,-.2])}})));
  wr=rspec.wheels[0][2];wh=rspec.wheels.map(([x,z,r])=>{const w=kid(root,WHEELM,[x,r,z]);w.s=[r/.42,r/.42,r/.42];return w})}
 else if(ki){root=addRoot(node(build(g=>addKM(g,'k-'+type,0,0,0,0,KCS,{paint:hsh(i,7)<.6?c3(CARCOLS[(i*3)%CARCOLS.length]):null}))));wr=.3*KCS;wh=[];
  for(const[x,y,z]of ki.pos)for(const sd of [1,-1])wh.push(kid(root,kWheel(ki.wheel,sd<0),[x*sd*KCS,y*KCS,z*KCS]))}
 else{const sp=carSpec(type);root=addRoot(node(build(g=>carGeo(g,{body,type}))));wh=sp.wheels.map(([x,z])=>kid(root,WHEELM,[x,.42,z]))}
 const a=TN[(i*7+3)%TN.length],b=a.nb[i%a.nb.length];const km=!rs&&ki&&KM['k-'+type],big=km?Math.max(2.1,(km.max[2]-km.min[2])*KCS*.42):2.1;const c={a,b,t:R()*.6,spd:0,max:9+R()*5,root,wh,wr,x:a.x,z:a.z,yaw:0,wait:0,honkT:0,sol:{x:0,z:0,r:big,top:ROADY+(km?km.max[1]*KCS:2.3),plane:false}};
 dynSolids.push(c.sol);traffic.push(c)});
function laneTarget(c){const dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;return[c.a.x+dx*c.t-uz*2.3,c.a.z+dz*c.t+ux*2.3,ux,uz]}
function stepTraffic(dt){for(const c of traffic){if(c.free)continue;let[tx,tz,ux,uz]=laneTarget(c);let tgt=c.max;if(c.t>.8||c.t<.12)tgt*=.55;
 const check=(ox,oz)=>{const rx=ox-c.x,rz=oz-c.z,al=rx*ux+rz*uz,lat=Math.abs(-rx*uz+rz*ux);return al>0&&al<9&&lat<2.6};
 let blockedByP=false;if(P.y<ROADY+12&&check(P.x,P.z)){tgt=0;blockedByP=true}
 for(const o of traffic)if(o!==c&&check(o.x,o.z))tgt=0;
 c.spd+=(tgt-c.spd)*Math.min(1,dt*(tgt<c.spd?4:1.5));c.t+=c.spd*dt/50;
 if(c.t>=1){c.t-=1;const opts=c.b.nb.filter(n=>n!==c.a);const nx=opts.length?opts[(Math.random()*opts.length)|0]:c.a;c.a=c.b;c.b=nx}
 [tx,tz,ux,uz]=laneTarget(c);const k=Math.min(1,dt*6);c.x+=(tx-c.x)*k;c.z+=(tz-c.z)*k;c.yaw=angLerp(c.yaw,Math.atan2(ux,uz),Math.min(1,dt*5));
 c.root.p=[c.x,ROADY,c.z];c.root.r[1]=c.yaw;for(const w of c.wh)w.r[0]+=c.spd*dt/(c.wr||.42);c.sol.x=c.x;c.sol.z=c.z;
 if(blockedByP){c.wait+=dt;if(c.wait>1.4&&c.honkT<=0&&dist2(c.x,c.z,P.x,P.z)<30){c.honkT=4;tone(420,420,.18,'square',.05);tone(420,420,.18,'square',.05,.25)}}else c.wait=0;c.honkT-=dt}}
const SKIN=[0xf1c7a3,0xd9a47c,0xb57d52,0x8d5a3b,0x5e3b25],HAIR=[0x2b1d14,0x5a3a22,0xd8b25a,0x1b1b1b,0x8a4b2a,0xbfbfbf],SHIRT=[0xe63946,0x457b9d,0xf4a261,0x2a9d8f,0x8338ec,0xffbe0b,0xf1faee,0x3a86ff,0xfb5607,0x6a994e],PANTS=[0x2f4b7c,0x3d3d3d,0xc2b280,0x5a5a5a,0x1d3557];

// ---------- realistic people: proportioned torso, neck, detailed head, jointed limbs ----------
const VERT=[-Math.PI/2,0,0];
function personParts(sk,hr,sh,pa,o){o=o||{};const S=col(sk),H=col(hr),SH=col(sh),PA=col(pa),SHOE=col(o.shoe||0x2b2b2b),fem=!!o.long;
 const body=build(g=>{g.add(loftP([[.9,0,0,.16,.1,3],[1.0,0,0,.165,.105,3],[1.12,0,0,fem?.14:.155,.1,3.2],[1.28,0,0,fem?.16:.175,.11,3.4],[1.42,0,0,fem?.17:.195,.115,3.4],[1.52,0,0,fem?.15:.18,.1,3],[1.57,0,0,.1,.07,2.4]].map(r=>[r[0],r[1],-.0,r[3],r[4],r[5]]),16),SH,Z3,O3,VERT);
  g.add(loftP([[.86,0,0,.16,.1,3],[.98,0,0,.165,.105,3]],14),PA,Z3,O3,VERT);g.add(BOX,col(0x2b2b2b),[0,.96,0],[.34,.04,.22]);
  for(const sx of [-1,1])g.add(SPHM,SH,[sx*(fem?.17:.19),1.5,0],[.075,.07,.075]);
  g.add(CYL20,S,[0,1.62,0],[.055,.12,.055]);
  g.add(SPHM,S,[0,1.75,.005],[.098,.118,.108]);g.add(SPHM,S,[0,1.69,.03],[.075,.06,.075]);
  for(const sx of [-1,1]){g.add(SPHM,S,[sx*.098,1.745,-.005],[.018,.03,.016]);g.add(SPHM,col(0xffffff),[sx*.036,1.765,.096],[.017,.012,.008]);g.add(SPHM,col(0x2a2220),[sx*.036,1.765,.102],[.009,.009,.004]);
   g.add(BOX,H,[sx*.037,1.79,.098],[.035,.007,.008],[0,0,sx*-.1])}
  g.add(SPHM,S,[0,1.735,.11],[.014,.022,.018]);g.add(BOX,col(0xb06a5a),[0,1.695,.1],[.035,.007,.006]);
  g.add(SPHM,H,[0,1.8,-.012],[.106,.085,.112]);g.add(SPHM,H,[0,1.765,-.04],[.104,.07,.09]);
  if(fem){g.add(loftP([[1.83,0,-.06,.11,.05,2.4],[1.62,0,-.08,.12,.05,2.4],[1.48,0,-.08,.1,.04,2.4]],12),H,Z3,O3,VERT)}
  if(o.extra)o.extra(g)});
 const leg=build(g=>{g.add(loftP([[0,0,0,.085,.085,2.2],[-.22,0,0,.075,.078,2.2],[-.44,0,0,.058,.06,2.2],[-.6,0,.01,.056,.058,2.2],[-.86,0,.0,.042,.045,2.2]],12),PA,Z3,O3,VERT);
  g.add(RB(.1,.08,.27,.035),SHOE,[0,-.9,.045]);g.add(RB(.105,.025,.28,.01),col(0xe8e4dc),[0,-.935,.045])});
 const arm=build(g=>{g.add(loftP([[0,0,0,.06,.06,2.2],[-.27,0,0,.05,.05,2.2]],10),SH,Z3,O3,VERT);g.add(loftP([[-.27,0,0,.042,.042,2.2],[-.52,0,0,.034,.036,2.2]],10),o.longSleeve?SH:S,Z3,O3,VERT);
  g.add(RB(.055,.1,.075,.02),S,[0,-.6,.01])});
 return{body,leg,arm}}
const peds=[];
for(let i=0;i<22;i++){const[cx,cz]=BLOCKS[(i*5+2)%16],pk=a=>a[(R()*a.length)|0];const sk=pk(SKIN),hr=pk(HAIR),sh=pk(SHIRT),pa=pk(PANTS),long=R()<.4;
 const pp=personParts(sk,hr,sh,pa,{long}),root=addRoot(node(pp.body)),legM=pp.leg,armM=pp.arm;
 const p={cx,cz,s:R()*152,dir:R()<.5?1:-1,spd:1.1+R()*.8,pause:0,vy:0,jy:0,off:0,cool:0,walk:R()*6,root,legL:kid(root,legM,[.09,.92,0]),legR:kid(root,legM,[-.09,.92,0]),armL:kid(root,armM,[.21,1.48,0]),armR:kid(root,armM,[-.21,1.48,0]),x:cx,z:cz};
 root.s=[1.05,1.05,1.05];peds.push(p)}
function pedPos(p){const h=19,per=8*h;const s=((p.s%per)+per)%per,seg=Math.floor(s/(2*h)),f=(s-seg*2*h)/(2*h);const C=[[-h,-h],[h,-h],[h,h],[-h,h]];const A=C[seg],B=C[(seg+1)%4];
 return[p.cx+A[0]+(B[0]-A[0])*f,p.cz+A[1]+(B[1]-A[1])*f,Math.atan2((B[0]-A[0])*p.dir,(B[1]-A[1])*p.dir)]}
// ambient life: sailboats on the sea, birds in the sky
const sails=[],flocks=[];
{const hullM=build(g=>{g.add(RB(1.6,.7,5,.3),col(0xf4f4f4),[0,.15,0]);g.add(RB(1.62,.18,5.02,.08),col(0x1d4ed8),[0,.35,0]);g.add(CYL7,col(0x8a8f96),[0,3.6,.3],[.08,6.2,.08]);
  g.add(TBX(.06,.06,2.6,.15,5.2,-.9),col(0xffffff),[0,3.7,-.6],O3,0,{});g.add(TBX(.06,.06,1.6,.12,4.2,.6),col(0xff8a1f),[0,3,1.4],O3,0,{})});
 for(let i=0;i<5;i++){const n=addRoot(node(hullM));sails.push({n,r:395+i*14,a:i*1.3,sp:(i%2?1:-1)*.012*(1+i*.1)})}
 const wingM=build(g=>g.add(BOX,col(0x2b2f36),[.45,0,0],[.9,.05,.3])),bodyM=build(g=>{g.add(RB(.22,.2,.6,.08),col(0xf4f4f4),Z3);g.add(BOX,col(0xff9a3c),[0,0,.36],[.06,.06,.14])});
 for(let f=0;f<3;f++){const fl={cx:[0,-120,150][f],cz:[0,80,-60][f],r:70+f*30,h:55+f*12,a:f*2,sp:.05+f*.015,b:[]};
  for(let i=0;i<6;i++){const root=addRoot(node(bodyM));root.noShadow=true;const L=kid(root,wingM),Rw=kid(root,wingM,null,[0,Math.PI,0]);fl.b.push({root,L,Rw,ox:(i%2?1:-1)*Math.ceil(i/2)*1.6,oz:-Math.ceil(i/2)*1.4,ph:i})}flocks.push(fl)}}
function stepLife(dt){for(const b of sails){b.a+=b.sp*dt;const x=Math.cos(b.a)*b.r,z=Math.sin(b.a)*b.r;b.n.p=[x,Math.sin(time*1.3+b.r)*.15,z];b.n.r=[Math.sin(time*.9+b.r)*.04,Math.atan2(-Math.sin(b.a),Math.cos(b.a))*(b.sp>0?1:-1)+(b.sp>0?0:Math.PI),Math.sin(time*.7+b.r)*.05]}
 for(const f of flocks){f.a+=f.sp*dt;const cx=f.cx+Math.cos(f.a)*f.r,cz=f.cz+Math.sin(f.a)*f.r,yaw=Math.atan2(-Math.sin(f.a),Math.cos(f.a));
  for(const b of f.b){const c=Math.cos(yaw),sn=Math.sin(yaw);b.root.p=[cx+b.ox*c+b.oz*sn,f.h+Math.sin(time*2+b.ph)*.5,cz-b.ox*sn+b.oz*c];b.root.r[1]=yaw;const fl2=Math.sin(time*10+b.ph)*.6;b.L.r[2]=fl2;b.Rw.r[2]=-fl2}}}
let pedVoice=0;
function stepCows(dt){for(const c of COWS){c.wait-=dt;if(c.wait<=0){c.tx=lerp(134,206,Math.random());c.tz=lerp(130,170,Math.random());c.wait=6+Math.random()*8}
 const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);if(d>1){c.yaw=angLerp(c.yaw,Math.atan2(dx,dz),Math.min(1,dt*2));c.x+=Math.sin(c.yaw)*dt*1.1;c.z+=Math.cos(c.yaw)*dt*1.1}
 c.n.p=[c.x,H(c.x,c.z),c.z];c.n.r[1]=c.yaw;c.n.r[0]=d>1?Math.sin(time*6+c.x)*.03:0;c.moo-=dt;
 if(c.moo<=0&&dist2(P.x,P.z,c.x,c.z)<14&&state==='play'){c.moo=8;tone(150,110,.7,'sawtooth',.05);tone(152,100,.7,'triangle',.06)}}}
function stepPeds(dt){pedVoice-=dt;for(const p of peds){p.cool-=dt;
 if(p.pause>0)p.pause-=dt;else{p.s+=p.dir*p.spd*dt;p.walk+=dt*p.spd*4;if(Math.random()<dt*.04)p.pause=1+Math.random()*2.5;if(Math.random()<dt*.01)p.dir*=-1}
 let[x,z,yaw]=pedPos(p);const ix=p.cx-x,iz=p.cz-z,il=Math.hypot(ix,iz)||1;
 const d=dist2(P.x,P.z,x,z);p.wave=d<9&&Math.abs(P.spd)<1&&P.y<WALK+8&&p.off<.2&&state==='play';if(p.wave){p.pause=Math.max(p.pause,.5)}
 if(d<7&&P.y<WALK+6&&Math.abs(P.spd)>3&&p.cool<=0){p.vy=5.5;p.off=2.4;p.cool=2.5;if(pedVoice<=0){pedVoice=1.5;tone(520,760,.12,'triangle',.08);tone(760,500,.14,'triangle',.07,.12)}}
 p.off=Math.max(0,p.off-dt*.7);p.jy+=p.vy*dt;p.vy-=20*dt;if(p.jy<=0){p.jy=0;p.vy=0}
 p.x=x+ix/il*p.off;p.z=z+iz/il*p.off;p.root.p=[p.x,WALK+p.jy,p.z];p.root.r[1]=(p.off>.3||p.wave)?angLerp(p.root.r[1],Math.atan2(P.x-p.x,P.z-p.z),.2):yaw;
 const sw=p.pause>0?0:Math.sin(p.walk)*.55;p.legL.r[0]=sw;p.legR.r[0]=-sw;p.armL.r[0]=-sw*.8;p.armR.r[0]=sw*.8;if(p.jy>0){p.armL.r[0]=p.armR.r[0]=-2.6}if(p.wave){p.armR.r[0]=-2.7;p.armR.r[2]=Math.sin(time*9+p.s)*.35}else p.armR.r[2]=0}}

/* =====================================================================
   PARTICLES
   ===================================================================== */
const MAXP=900,parts=[],pbuf=gl.createBuffer(),pdata=new Float32Array(MAXP*8);
gl.bindBuffer(gl.ARRAY_BUFFER,pbuf);gl.bufferData(gl.ARRAY_BUFFER,pdata.byteLength,gl.DYNAMIC_DRAW);
function emit(x,y,z,n,cols,spd,size,life,grav,up){if(S.gfx==='low')n=Math.ceil(n*.5);for(let i=0;i<n&&parts.length<MAXP;i++){const a=Math.random()*Math.PI*2,e=Math.random()*2-1,s=spd*(.4+Math.random()*.6),c=cols[(Math.random()*cols.length)|0];
 parts.push({x,y,z,vx:Math.cos(a)*Math.sqrt(1-e*e)*s,vy:e*s+(up||0),vz:Math.sin(a)*Math.sqrt(1-e*e)*s,life:life*(.6+Math.random()*.4),max:life,c,s:size*(.7+Math.random()*.6),g:grav})}}
function stepParts(dt){for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;if(p.life<=0){parts.splice(i,1);continue}p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=1-dt*1.5;p.vz*=1-dt*1.5}}
const GOLD=[[1,.82,.24],[1,.95,.6],[1,1,1]],SPARK=[[.4,.94,1],[.84,.16,.16],[1,1,1],[.11,.3,.85]],DUST=[[.85,.8,.68],[.75,.7,.6]],SPLASH=[[.8,.93,1],[1,1,1],[.55,.8,.97]],
 CONF=[[1,.3,.3],[1,.8,.2],[.3,.8,1],[.4,.9,.4],[1,.5,.9]],BOOM=[[1,.55,.1],[1,.85,.2],[1,1,.7],[.4,.4,.4]],SMOKE=[[.8,.8,.8],[.65,.65,.65]],FLAME=[[1,.6,.1],[1,.9,.3]];

/* =====================================================================
   SAVE / LOAD
   ===================================================================== */
const P={x:0,y:5,z:62,yaw:Math.PI,vy:0,spd:0,mode:0,prev:0,onG:true,pitch:0,bank:0,steer:0,tr:0,walk:0,wet:false,carPitch:0,bumpT:0,
 cannon:false,cannonT:0,fireCD:0,missCD:0,boostT:0,boostCD:0,carry:null,gunSide:1};
let state='title';
const SAVE=window.BI_UNLOCK?'baileysIsland.unlocked':'baileysIsland.v2';
function save(){if(WIPED)return;try{S.tod=ENV.tod;S.cores=cores.filter(c=>c.got).map(c=>c.id);S.rings=rings.filter(r=>r.got).map(r=>r.id);S.pos=SPACE.on?[-834,6,156,0,0]:[P.x,Math.max(P.y,0),P.z,P.yaw,P.sub?4:P.mode];localStorage.setItem(SAVE,JSON.stringify(S))}catch(e){}}
function load(){let d=null;try{d=JSON.parse(localStorage.getItem(SAVE)||'null')}catch(e){}
 if(!d&&!window.BI_UNLOCK){try{const o=JSON.parse(localStorage.getItem('boltIsland.v1')||'null');if(o){d={cores:o.c||[],rings:o.r||[],coins:(o.c||[]).length*25+(o.r||[]).length*15,xp:(o.c||[]).length*10+(o.r||[]).length*15,muted:!!o.muted}}}catch(e){}}
 if(!d)return;
 for(const k of ['coins','xp','gun','won','muted','gfx','gfxSet','tmode','music','tod','buddy','cannon','wreck','spaceVisits','boatK','animalCore','animal','ssGift','unlockInit'])if(d[k]!=null)S[k]=d[k];if(Array.isArray(d.out))S.out=d.out.filter(x=>typeof x==='string');if(d.seen&&typeof d.seen==='object')S.seen=d.seen;if(d.gen)S.gen=d.gen;if(!d.boatK&&S.own&&d.own&&d.own.bigBoat)S.boatK='bigBoat';if(Array.isArray(d.friends))S.friends=d.friends.filter(x=>typeof x==='string');if(!['cycle','day','night'].includes(S.tmode))S.tmode='cycle';
 for(const k of ['mdone','own','plots'])if(d[k]&&typeof d[k]==='object')S[k]=d[k];
 if(d.colors)for(const k in DEF_COLORS)if(Number.isFinite(d.colors[k]))S.colors[k]=d.colors[k];
 S.coins=Math.max(0,S.coins|0);S.xp=Math.max(0,S.xp|0);if(S.gfx!=='fast'&&S.gfx!=='low')S.gfx='fancy';
 for(const id of d.cores||[]){const c=cores[id];if(c){c.got=true;c.n.vis=false}}for(const id of d.rings||[]){const r=rings[id];if(r){r.got=true;r.n.vis=false}}
 if(d.pos&&d.pos.length===5&&d.pos.every(Number.isFinite)){P.x=d.pos[0];P.y=d.pos[1];P.z=d.pos[2];P.yaw=d.pos[3];P.mode=clamp(d.pos[4]|0,0,4);P.prev=P.mode}}
load();buildForms();

/* =====================================================================
   AUDIO
   ===================================================================== */
let AC=null,master,engOsc,engGain,lfoGain,noiseBuf;
function initAudio(){if(AC){AC.resume&&AC.resume();return}try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();master=AC.createGain();master.gain.value=S.muted?0:.55;master.connect(AC.destination);
 engOsc=AC.createOscillator();engOsc.type='sawtooth';const flt=AC.createBiquadFilter();flt.type='lowpass';flt.frequency.value=520;
 const amp=AC.createGain();engGain=AC.createGain();engGain.gain.value=0;const lfo=AC.createOscillator();lfo.frequency.value=11;lfoGain=AC.createGain();lfoGain.gain.value=0;
 lfo.connect(lfoGain);lfoGain.connect(amp.gain);engOsc.connect(flt);flt.connect(amp);amp.connect(engGain);engGain.connect(master);engOsc.start();lfo.start();
 noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(e){AC=null}}
function tone(f0,f1,d,type,v,delay){if(!AC)return;const t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';
 o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(v||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
 o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.05)}
function noise(d,f0,f1,v,delay){if(!AC)return;const t=AC.currentTime+(delay||0),s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseBuf;f.type='lowpass';
 f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+d+.05)}
const SFX={jump:()=>tone(300,620,.16,'square',.07),hop:()=>tone(220,480,.16,'square',.07),
 core:()=>{tone(880,880,.12,'sine',.22);tone(1318,1318,.28,'sine',.2,.09);tone(1760,1760,.3,'triangle',.1,.18)},
 coin:()=>{tone(1400,1400,.06,'square',.06);tone(2100,2100,.12,'square',.05,.05)},
 ring:()=>{tone(660,990,.22,'triangle',.2);tone(990,1320,.25,'triangle',.14,.1)},
 tf:()=>{// servo whine, ratchet clicks, hydraulic hiss, heavy locking clunks
  tone(420,160,.4,'sawtooth',.035);noise(.35,900,300,.06,.05);
  for(let i=0;i<9;i++)noise(.025,4200,2500,.07,.1+i*.045);
  for(const d of [.22,.36,.5]){tone(110,48,.1,'square',.08,d);noise(.06,1800,400,.12,d)}
  noise(.45,1400,6000,.05,.46);tone(160,520,.38,'sawtooth',.035,.55);
  for(let i=0;i<7;i++)noise(.025,4600,2800,.06,.62+i*.04);
  for(const d of [.9,1.0]){tone(95,42,.13,'square',.1,d);noise(.09,2200,350,.15,d)}},
 bump:()=>tone(150,60,.15,'square',.1),land:()=>tone(130,40,.3,'sine',.35),boing:()=>tone(320,110,.35,'triangle',.18),splash:()=>noise(.35,3000,400,.15),
 boom:()=>{noise(.7,1400,60,.5);tone(110,35,.5,'sine',.35)},cannon:()=>{noise(.3,2500,200,.3);tone(180,60,.25,'square',.12)},
 blaster:()=>tone(900,300,.08,'square',.045),laser:()=>tone(1800,500,.12,'sine',.09),bubble:()=>tone(500,1100,.12,'sine',.12),missile:()=>noise(.6,600,3000,.18),
 horn:()=>{const b=S.boatK!=='smallBoat'&&P.mode===4;tone(b?150:330,b?150:330,.45,'square',.06);tone(b?190:415,b?190:415,.45,'square',.05)},boost:()=>noise(.6,300,2400,.2),
 hook:()=>tone(700,1000,.08,'triangle',.12),drop:()=>tone(700,400,.1,'triangle',.12),buy:()=>{tone(988,988,.1,'square',.07);tone(1319,1319,.3,'square',.07,.1)},
 pop:()=>{noise(.15,4000,800,.25);tone(600,200,.1,'triangle',.1)},
 plasma:()=>{tone(1200,300,.2,'sawtooth',.06);tone(600,150,.25,'sine',.12)},beam:()=>{noise(1,3500,200,.3);tone(1600,90,.9,'sawtooth',.08);tone(80,40,.9,'sine',.3)},
 charge:()=>{tone(90,1400,1.8,'sawtooth',.07);tone(45,700,1.8,'square',.04)},omega:()=>{noise(3.5,4000,40,.6);tone(70,25,3.5,'sine',.5);tone(160,40,2.5,'sawtooth',.12)},
 rumble:()=>noise(2.5,120,500,.07),roar:()=>{noise(1.2,900,90,.5);tone(140,60,1.1,'sawtooth',.18);tone(95,45,1.2,'square',.08)},tick:()=>tone(988,988,.14,'triangle',.11),launch:()=>{noise(4,300,2600,.1);[523,659,784,1047].forEach((f,i)=>tone(f,f,.32,'triangle',.1,i*.16));for(const f of [523,659,784,1047])tone(f,f,1.3,'triangle',.05,.68);tone(196,392,3,'sine',.06,.2)},
 win:()=>[523,659,784,1046,1318].forEach((f,i)=>tone(f,f,.35,'triangle',.16,i*.12)),lvl:()=>[392,523,659,784,1046].forEach((f,i)=>tone(f,f,.3,'square',.07,i*.09)),
 fail:()=>{tone(400,300,.25,'triangle',.12);tone(300,200,.35,'triangle',.12,.22)}};
function engine(){if(!AC)return;const t=AC.currentTime;let f=50,g=0,l=0;
 if(state==='play'){if(P.mode===1){f=55+Math.abs(P.spd)*4;g=.06}else if(P.mode===2){f=72+Math.abs(P.vy)*2;g=.055;l=.9}else if(P.mode===3){f=(S.own.jet?140:100)+P.spd*2;g=.045}else if(P.mode===4){f=45+Math.abs(P.spd)*3;g=.05;l=.25}}
 engOsc.frequency.setTargetAtTime(f,t,.08);engGain.gain.setTargetAtTime(g,t,.12);lfoGain.gain.setTargetAtTime(l,t,.12)}
let ocean=null,oceanG=null,birdT=2,musicOn=true,mNext=0,mStep=0;
function ambient(dt){if(!AC)return;if(!ocean){try{ocean=AC.createBufferSource();ocean.buffer=noiseBuf;ocean.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=520;oceanG=AC.createGain();oceanG.gain.value=0;
  const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.14;lg.gain.value=.025;lfo.connect(lg);lg.connect(oceanG.gain);lfo.start();ocean.connect(f);f.connect(oceanG);oceanG.connect(master);ocean.start()}catch(e){ocean=null;return}}
 let w=0;for(const[a,b]of [[30,0],[-30,0],[0,30],[0,-30]])if(H(P.x+a,P.z+b)<-1)w++;const near=H(P.x,P.z)<0?1:w/4,alt=clamp(1-(P.y-5)/60,0,1);
 oceanG.gain.setTargetAtTime(.05*near*alt,AC.currentTime,.4);
 birdT-=dt;if(birdT<=0){birdT=2+Math.random()*5;const land=H(P.x,P.z)>2&&P.y<40;if(land&&ENV.day>.6){const f=2200+Math.random()*1400;for(let i=0;i<2+((Math.random()*3)|0);i++)tone(f,f*1.25,.07,'sine',.025,i*.11)}
  else if(land&&ENV.night>.6){for(let i=0;i<3;i++)tone(4300,4200,.04,'sine',.018,i*.07)}}}
const MEL=[0,2,4,7,4,2,4,9,7,4,2,0,2,4,2,-1],CH=[[0,4,7],[7,11,14],[9,12,16],[5,9,12]];
function music(){if(SPACE.on&&state!=='title'){jupiter();return}jOn=false;if(!AC||!musicOn||S.muted||state==='title')return;const now=AC.currentTime,sp=60/104/2;if(mNext<now)mNext=now+.05;
 while(mNext<now+.25){const st=mStep%32,bar=Math.floor(st/8)%4,root=48+[0,7,9,5][bar],mul=.6+.4*ENV.day;
  if(st%8===0)for(const n of CH[bar])tone(261.6*Math.pow(2,(n-12)/12),261.6*Math.pow(2,(n-12)/12),sp*7.5,'triangle',.016*mul,mNext-now);
  if(st%2===0)tone(65.4*Math.pow(2,(root-48)/12),65.4*Math.pow(2,(root-48)/12),sp*1.6,'sine',.05*mul,mNext-now);
  if(st%2===0||st%8===3){const n=MEL[(mStep>>1)%16]+[0,7,9,5][bar];const f=523.3*Math.pow(2,n/12);tone(f,f,sp*1.4,'square',.012*mul,mNext-now)}
  mNext+=sp;mStep++}}
function setMuted(m){S.muted=m;if(master)master.gain.value=m?0:.55;$('sound').textContent='Sound: '+(m?'off':'on');save()}

/* =====================================================================
   INPUT
   ===================================================================== */
const keys={};const inp={x:0,y:0,up:false,dn:false,a1:false,a1p:false,a2p:false};const stick={x:0,y:0,id:null};const btn={up:false,dn:false,a1:false,a2:false};let a1Edge=false,a2Edge=false;
addEventListener('keydown',e=>{if(e.repeat&&keys[e.code])return;keys[e.code]=true;
 if(state==='play'){if(SEL.kind&&e.code==='KeyX'){selClose(true);e.preventDefault();return}if(SEL.kind){const dd={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Digit6:5,Digit7:6,Digit8:7,Digit9:8,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3,Numpad5:4,Numpad6:5,Numpad7:6,Numpad8:7,Numpad9:8}[e.code];if(dd!==undefined){selPick(dd);e.preventDefault();return}}
  const d={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3,Numpad5:4}[e.code];if(d!==undefined)transform(d);if(e.code==='Digit6'||e.code==='Numpad6')openAnimals();
  if(e.code==='KeyT')transform((P.mode+1)%5);if(e.code==='KeyF')a1Edge=true;if(e.code==='KeyG')a2Edge=true;if(e.code==='KeyM')openMissions();
  if((e.code==='Enter'||e.code==='KeyE')&&nearM&&!act)goMission(nearM);else if((e.code==='Enter'||e.code==='KeyE')&&RG)rgoAct();
  if(e.code==='KeyX')toggleOmega();if(e.code==='KeyY')pressY();if(window.BI_DEBUG&&e.shiftKey&&e.altKey)dbgKey(e.code);if(e.code==='Escape'&&SPACE.look){stopLook();return}
  if(e.code==='Escape'||e.code==='KeyP')pause()}
 else if(state==='pause'&&(e.code==='Escape'||e.code==='KeyP'))resume();
 else if((state==='modal'||state==='panel')&&e.code==='Escape')closeTop();
 else if(state==='title'&&(e.code==='Enter'||e.code==='Space'))startGame();
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&state==='play')e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
function releaseAll(){for(const k in keys)keys[k]=false;btn.up=btn.dn=btn.a1=btn.a2=false;stick.x=stick.y=0;stick.id=null;knob.style.transform='';document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))}
addEventListener('blur',releaseAll);
function readInput(){const k=keys;
 inp.x=clamp(((k.KeyD||k.ArrowRight)?1:0)-((k.KeyA||k.ArrowLeft)?1:0)+stick.x+GP.x,-1,1);
 inp.y=clamp(((k.KeyW||k.ArrowUp)?1:0)-((k.KeyS||k.ArrowDown)?1:0)-stick.y-GP.y,-1,1);
 inp.up=!!(k.Space||btn.up||GP.up);inp.dn=!!(k.ShiftLeft||k.ShiftRight||k.KeyC||btn.dn||GP.dn);inp.a1=!!(k.KeyF||btn.a1||GP.a1);inp.a2=!!(k.KeyG||btn.a2||GP.a2);inp.boost=!!(k.KeyB||btn.boost||GP.boost);inp.a1p=a1Edge;inp.a2p=a2Edge;a1Edge=a2Edge=false}
const stickEl=$('stick'),knob=$('knob');
stickEl.addEventListener('pointerdown',e=>{e.preventDefault();stick.id=e.pointerId;try{stickEl.setPointerCapture(e.pointerId)}catch(_){}moveStick(e)});
stickEl.addEventListener('pointermove',e=>{if(e.pointerId===stick.id)moveStick(e)});
const endStick=e=>{if(e.pointerId!==stick.id)return;stick.id=null;stick.x=stick.y=0;knob.style.transform=''};
stickEl.addEventListener('pointerup',endStick);stickEl.addEventListener('pointercancel',endStick);
function moveStick(e){const r=stickEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,max=r.width*.36;
 let dx=e.clientX-cx,dy=e.clientY-cy;const l=Math.hypot(dx,dy);if(l>max){dx*=max/l;dy*=max/l}
 let nx=dx/max,ny=dy/max;nx=Math.abs(nx)<.12?0:nx;ny=Math.abs(ny)<.12?0:ny;stick.x=nx;stick.y=ny;knob.style.transform=`translate(${dx}px,${dy}px)`}
function holdBtn(el,on,off){const d=e=>{e.preventDefault();on();el.classList.add('held');try{el.setPointerCapture(e.pointerId)}catch(_){}};
 const u=()=>{off&&off();el.classList.remove('held')};el.addEventListener('pointerdown',d);el.addEventListener('pointerup',u);el.addEventListener('pointercancel',u);el.addEventListener('lostpointercapture',u)}
holdBtn($('bUp'),()=>btn.up=true,()=>btn.up=false);holdBtn($('bDn'),()=>btn.dn=true,()=>btn.dn=false);
holdBtn($('bA1'),()=>{btn.a1=true;a1Edge=true},()=>btn.a1=false);holdBtn($('bA2'),()=>{a2Edge=true;btn.a2=true},()=>btn.a2=false);
document.querySelectorAll('.fb').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();transform(+b.dataset.m)}));
function markTouch(){document.body.classList.add('touch')}
if(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)markTouch();
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')markTouch()},true);
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('gesturestart',e=>e.preventDefault());

/* =====================================================================
   UI: HUD, toasts, banners, modals
   ===================================================================== */
const toastEl=$('toast');let toastT=0;
function toast(msg,sec){if(bT>0)return;toastEl.textContent=msg;toastEl.classList.add('show');toastT=sec||3.2}
const bq=[];let bT=0;
function banner(t,sub,rew,sec){bq.push({t,sub,rew,sec:sec||4});if(bT<=0)nextBanner()}
function nextBanner(){const b=bq.shift(),el=$('banner');if(!b){el.classList.remove('show');bT=0;return}$('bnT').textContent=b.t;$('bnS').textContent=b.sub||'';$('bnR').innerHTML=b.rew||'';el.classList.add('show');bT=b.sec;toastEl.classList.remove('show');toastT=0}
const rewHTML=(xp,cn)=>`<span><svg><use href="#i-xp"/></svg>+${xp} XP</span><span><svg><use href="#i-coin"/></svg>+${cn}</span>`;
const level=()=>{let l=1;for(let i=1;i<LEVELS.length;i++)if(S.xp>=LEVELS[i])l=i+1;return mainOpen()?Math.max(2,l):1};
function hud(){$('coins').textContent=S.coins;$('coins').style.color=S.coins<0?'#ff4d4d':'';const L=level(),a=LEVELS[L-1],b=LEVELS[L]||a+1000;$('lvlT').textContent='Level '+L;$('xpBar').style.width=clamp((S.xp-a)/(b-a)*100,0,100)+'%';
 updMcount();for(const b of barriers)b.n.vis=level()<b.need}
const UNLOCK_TXT={2:'All the islands are open! Visit Robot HQ and Shop Island, and buy your own islands. 20 new adventures are waiting too.',12:'Top level! Ask Shauncie to send ALL your friends out with you.'};
function addCoins(n){S.coins+=n;hud()}
function addXP(n){const before=level();S.xp+=n;const after=level();hud();if(after>before){SFX.lvl();emit(P.x,P.y+4,P.z,70,CONF,14,.7,1.8,6,6);banner('Level '+after+'!',UNLOCK_TXT[after]||'Bolt is getting stronger!','',6);if(after>=10&&before<10&&!S.animalCore)setTimeout(()=>setGPS(ZC[0],ZC[1],'the Animal Core'),800)}}
const ACT_INFO=[{up:'Jump',kUp:'jump'},{up:'Hop',kUp:'hop'},{up:'Up',kUp:'fly up',dn:'Down'},{up:'Climb',kUp:'climb',dn:'Dive'},{up:'Hop',kUp:'hop',dn:'Dive'}];
function actUI(){const m=P.mode;let a1=null,a2=null;
 if(m===0){const hy=S.cannon==='hyper';a1=P.cannon?[P.omega?'OMEGA':S.cannon==='galaxy'?'Hold Fire':'Fire','i-fire']:['Cannon','i-cannon'];a2=P.cannon?(hy?[P.omega?'Normal':'Omega x100',P.omega?'i-cannon':'i-fire']:['Put away','i-robot']):null}
 if(m===1){a1=['Boost','i-boost'];a2=['Horn','i-horn']}if(m===2){a1=[P.carry?'Drop':'Hook','i-hook'];a2=['Fire','i-fire']}
 if(m===3){a1=['Fire','i-fire'];a2=S.own.jet?['Missile','i-missile']:null}if(m===5){const an=ANIM[S.animal]||ANIM.trex;a1=[an.a1,'i-fire'];a2=['Animals','i-paw']}
 if(m===4){a1=['Horn','i-horn'];a2=!P.sub?['Fire','i-fire']:null;$('upL').textContent=P.sub?'Rise':'Hop';$('dnL').textContent=P.sub?'Sink':'Dive'}
 $('a1L').textContent=a1?a1[0]:'';$('a1I').setAttribute('href','#'+(a1?a1[1]:'i-fire'));$('bA1').classList.toggle('inv',!a1);
 $('a2L').textContent=a2?a2[0]:'';$('a2I').setAttribute('href','#'+(a2?a2[1]:'i-horn'));$('bA2').classList.toggle('inv',!a2);
 $('kA1').textContent=a1?a1[0].toLowerCase():'—';$('kA2').textContent=a2?a2[0].toLowerCase():'—'}
function modeUI(){document.querySelectorAll('.fb').forEach(b=>b.classList.toggle('on',+b.dataset.m===P.mode));let i=ACT_INFO[P.mode];if(P.mode===5){const c=(ANIM[S.animal]||ANIM.trex).cat;i=c==='fly'?{up:'Fly up',kUp:'fly up',dn:'Down'}:c==='swim'?{up:'Swim up',kUp:'swim up',dn:'Dive'}:{up:'Jump',kUp:'jump'}}
 $('upL').textContent=i.up;$('kUp').textContent=i.kUp;$('dnL').textContent=i.dn||'';$('bDn').classList.toggle('inv',!i.dn);actUI()}
const mq=[];let modalOpen=false;
function queueModal(m){mq.push(m);if(!modalOpen&&state==='play')showNextModal()}
function showNextModal(){const m=mq.shift();if(!m)return;modalOpen=true;state='modal';releaseAll();showGo();
 $('modalC').innerHTML=`<h2>${m.title}</h2>${m.html||''}<div class="btns">${(m.buttons||[{label:'OK'}]).map((b,i)=>`<button class="big ${b.alt?'alt':''} ${b.cls||''}" data-i="${i}">${b.label}</button>`).join('')}</div>`;
 $('modal').classList.remove('hide');$('modalC').querySelectorAll('button[data-i]').forEach(el=>el.addEventListener('click',()=>{const b=(m.buttons||[{}])[+el.dataset.i];closeModal();b&&b.fn&&b.fn()}))}
function closeModal(){$('modal').classList.add('hide');modalOpen=false;if(state==='modal')state='play';showGo();if(mq.length)showNextModal()}
function closeTop(){if(!$('panel').classList.contains('hide'))closePanel();else if(modalOpen)closeModal()}
function startGame(){initAudio();state='play';$('start').classList.add('hide');['hud','forms'].forEach(i=>$(i).classList.remove('hide'));
 if(!touchUI())$('keys').classList.remove('hide');modeUI();hud();toast(GP.on?'Drive into a glowing beacon, then press '+BN(12)+' to start a mission!':'Drive into a glowing beacon, then tap the button to start a mission!',4.5);hintT=6;perf.t=0;perf.n=0;
 if(touchUI()&&innerHeight>innerWidth)setTimeout(()=>toast('Tip: turn your device sideways for a bigger view.',4),5000);setTimeout(tutPrompt,1600)}
function helpText(){const t=touchUI();
 $('helpTxt').innerHTML=(t?'<b>Joystick</b> to move. <b>Blue button</b> jumps or flies up. <b>Red button</b> is the action: cannon, boost, hook, fire or horn.':
 '<b>W A S D</b> to move, <b>Space</b> up, <b>Shift</b> down, <b>F</b> action, <b>G</b> second action, <b>1-6</b> transform, <b>B</b> boost, <b>Enter</b> start a mission, <b>M</b> map.')+
 '<br><b>Robot</b> has a cannon arm. <b>Car</b> has boost. <b>Helicopter</b> has a hook. <b>Plane</b> has guns. <b>Boat</b> sails on water.'}
function pause(){if(state!=='play')return;state='pause';helpText();gfxLabel();todLabel();$('menu').classList.remove('hide');releaseAll();showGo();save()}
function resume(){state='play';$('menu').classList.add('hide');initAudio();showGo()}
$('play').addEventListener('click',startGame);$('menuBtn').addEventListener('click',pause);$('resume').addEventListener('click',resume);
$('sound').addEventListener('click',()=>setMuted(!S.muted));
const TMODES={cycle:'Day and night',day:'Always day',night:'Always night'};
function todLabel(){$('tod').textContent='Time: '+TMODES[S.tmode];$('music').textContent='Music: '+(S.music?'on':'off')}
$('tod').addEventListener('click',()=>{S.tmode=S.tmode==='cycle'?'day':S.tmode==='day'?'night':'cycle';todLabel();save()});
$('music').addEventListener('click',()=>{S.music=!S.music;musicOn=S.music;todLabel();save()});
$('gfx').addEventListener('click',()=>{S.gfx=S.gfx==='fancy'?'low':S.gfx==='low'?'fast':'fancy';S.gfxSet=true;applyGfx();gfxLabel();save()});
function gfxLabel(){$('gfx').textContent='Graphics: '+(S.gfx==='fancy'?'Fancy':S.gfx==='low'?'Low (fastest)':'Fast')+(S.gfx==='fancy'&&!FX.ok&&!R3?' (not supported here)':'')}
$('mis2').addEventListener('click',()=>{$('menu').classList.add('hide');state='play';openMissions()});
$('misBtn').addEventListener('click',openMissions);$('map').addEventListener('click',openMissions);
$('full').addEventListener('click',()=>{const d=document.documentElement,no=()=>toast('Full screen is not available here.');
 try{if(document.fullscreenElement){document.exitFullscreen();return}const f=d.requestFullscreen||d.webkitRequestFullscreen;if(!f){no();return}const r=f.call(d);if(r&&r.catch)r.catch(no)}catch(e){no()}});
let resetArm=false;
$('reset').addEventListener('click',()=>{if(!resetArm){resetArm=true;$('reset').textContent='Tap again to erase everything';setTimeout(()=>{resetArm=false;$('reset').textContent='Start over'},3000);return}
 try{localStorage.removeItem(SAVE);localStorage.removeItem('boltIsland.v1')}catch(e){}location.reload()});
setMuted(S.muted);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(AC&&AC.suspend)AC.suspend()}});
$('objX').addEventListener('click',()=>{if(act){endMission(false,true);toast('Mission stopped. You can start it again at its beacon.',3)}});
const touchUI=()=>document.body.classList.contains('touch');

/* =====================================================================
   GAMEPLAY: physics per form
   ===================================================================== */
const NAMES=['Robot','Car','Helicopter','Plane','Boat','Animal'];
const RAD=()=>P.mode===5?(ANIM[S.animal]||ANIM.trex).r:[.7,1.4,S.own.twinHeli?3:2.4,2.2,S.boatK==='battleship'?6.5:S.boatK==='bigBoat'?3:1.8][P.mode];
const HGT=()=>P.mode===5?(ANIM[S.animal]||ANIM.trex).h:[3.2,1.9,3.3,2.2,S.boatK==='battleship'?8:2.4][P.mode];
const CTR=m=>{m=m==null?P.mode:m;return m===5?(ANIM[S.animal]||ANIM.trex).ctr:[1.6,1,1.7,1.3,S.boatK==='battleship'&&!P.sub?3:1][m]};
function groundAt(x,z,y){let g=H(x,z);for(const b of boxes)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y>=b.top-1.4&&b.top>g)g=b.top;return g}
function collide(r,h,isPlane){let hit=false;
 for(const b of boxes){if(b.step||P.y>=b.top-.05||P.y+h<b.bot)continue;const x0=b.x0-r,x1=b.x1+r,z0=b.z0-r,z1=b.z1+r;
  if(P.x>x0&&P.x<x1&&P.z>z0&&P.z<z1){const a=P.x-x0,bb=x1-P.x,c=P.z-z0,d=z1-P.z,m=Math.min(a,bb,c,d);
   if(m===a)P.x=x0;else if(m===bb)P.x=x1;else if(m===c)P.z=z0;else P.z=z1;hit=true}}
 const lists=isPlane?[solids]:[trees,solids,builtSolids,dynSolids];
 for(const list of lists)for(const t of list){if(P.y>t.top||(isPlane&&!t.plane))continue;const dx=P.x-t.x,dz=P.z-t.z,rr=t.r+r,d2=dx*dx+dz*dz;
  if(d2<rr*rr){const d=Math.sqrt(d2)||.001;P.x=t.x+dx/d*rr;P.z=t.z+dz/d*rr;hit=true}}
 for(const b of barriers){if(level()>=b.need)continue;const dx=P.x-b.x,dz=P.z-b.z,d=Math.hypot(dx,dz);
  if(d<b.r&&d>b.r-40){P.x=b.x+dx/d*b.r;P.z=b.z+dz/d*b.r;hit=true;if(hintT<=0){toast(`${b.name} unlocks at Level ${b.need}. Do missions to earn XP!`,4);hintT=6}}}
 return hit}
let hintT=0;const once={};
function move(d){P.x+=Math.sin(P.yaw)*d;P.z+=Math.cos(P.yaw)*d;
 if(Math.abs(P.x)>WORLD||Math.abs(P.z)>WORLD){P.x=clamp(P.x,-WORLD,WORLD);P.z=clamp(P.z,-WORLD,WORLD);if(hintT<=0){toast('That is the edge of the map. Turn around!');hintT=6}}
 if(collide(RAD(),HGT(),P.mode===3))onHit()}
function onHit(){if(P.bumpT>0)return;P.bumpT=.4;const m=P.mode;
 if(m===1||m===4){if(Math.abs(P.spd)>6)SFX.bump();P.spd*=-.25}
 else if(m===2){P.spd*=.2}
 else if(m===3){P.yaw+=Math.PI;P.spd*=.7;P.pitch=Math.max(P.pitch,.2);SFX.boing();emit(P.x,P.y+1.2,P.z,20,SPARK,10,.5,.6,4);toast('Boing! Bolt bounced off.',1.6)}}
const TFD=1.05,WELD=[[1,.78,.35],[1,.58,.18],[1,.92,.65],[.9,.9,.95]];
// cut a form into armour panels: big body meshes are split into chunks, everything else (wheels, rotors, limbs) becomes a hinged panel
function eulerYXZ(r,v){const cy=Math.cos(r[1]),sy=Math.sin(r[1]),cx=Math.cos(r[0]),sx=Math.sin(r[0]),cz=Math.cos(r[2]),sz=Math.sin(r[2]);
 let x=v[0]*cz-v[1]*sz,y=v[0]*sz+v[1]*cz,z=v[2];let y2=y*cx-z*sx,z2=y*sx+z*cx;return[x*cy+z2*sy,y2,-x*sy+z2*cy]}
function splitMesh(m,K){const f=m.src,nt=m.count/3,C=new Float32Array(nt*3);for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const o=t*3*FL;C[t*3+k]=(f[o+k]+f[o+FL+k]+f[o+2*FL+k])/3}
 const cen=[[C[0],C[1],C[2]]];while(cen.length<K){let bi=0,bd=-1;for(let t=0;t<nt;t+=Math.max(1,(nt/400)|0)){let md=1e9;for(const c of cen){const d=(C[t*3]-c[0])**2+(C[t*3+1]-c[1])**2+(C[t*3+2]-c[2])**2;if(d<md)md=d}if(md>bd){bd=md;bi=t}}cen.push([C[bi*3],C[bi*3+1],C[bi*3+2]])}
 const lab=new Uint8Array(nt);for(let it=0;it<6;it++){const acc=cen.map(()=>[0,0,0,0]);for(let t=0;t<nt;t++){let md=1e9,bk=0;for(let k=0;k<K;k++){const c=cen[k],d=(C[t*3]-c[0])**2+(C[t*3+1]-c[1])**2+(C[t*3+2]-c[2])**2;if(d<md){md=d;bk=k}}lab[t]=bk;const a=acc[bk];a[0]+=C[t*3];a[1]+=C[t*3+1];a[2]+=C[t*3+2];a[3]++}
  for(let k=0;k<K;k++)if(acc[k][3])cen[k]=[acc[k][0]/acc[k][3],acc[k][1]/acc[k][3],acc[k][2]/acc[k][3]]}
 const out=[];for(let k=0;k<K;k++){let n=0;for(let t=0;t<nt;t++)if(lab[t]===k)n++;if(!n)continue;const a=new Float32Array(n*3*FL);let o=0;let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(let t=0;t<nt;t++)if(lab[t]===k){a.set(f.subarray(t*3*FL,(t+1)*3*FL),o);for(let v=0;v<3;v++)for(let j=0;j<3;j++){const q=f[(t*3+v)*FL+j];if(q<mn[j])mn[j]=q;if(q>mx[j])mx[j]=q}o+=3*FL}
  out.push({mesh:{buf:upload(a),count:n*3,own:true},q:cen[k],ext:Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])})}return out}
function panelize(form,Fs){const refs=new Set();for(const v of Object.values(Fs)){if(v&&typeof v==='object'){if(Array.isArray(v))v.forEach(x=>refs.add(x));else refs.add(v)}}
 const P=[];const mk=(par,q,ext,kids,mesh)=>{const pn=node(mesh||null);if(kids)pn.kids.push(...kids);pn.q=q;pn.ext=ext||1;pn.par=par;pn.morph={k:0,c:[0,0,0],H:1,base:0,dir:1,seed:0,mat:null,q};par.kids.push(pn);P.push(pn);return pn};
 const doNode=(par,depth)=>{const kids=par.kids.slice();par.kids.length=0;
  if(par.mesh&&par.mesh.src&&par.mesh.count>90&&!refs.has(par)&&depth>0){for(const c of splitMesh(par.mesh,par.mesh.count>1800?8:5))mk(par,c.q,c.ext,null,c.mesh);if(par.mesh.own){gl.deleteBuffer(par.mesh.buf)}par.mesh=null}
  for(const k of kids){const big=k.mesh&&k.mesh.src&&k.mesh.count>240&&!k.kids.length&&!refs.has(k)&&!k.mesh.tex;
   if(big){for(const c of splitMesh(k.mesh,k.mesh.count>2400?9:k.mesh.count>900?6:4)){const pn=mk(par,c.q,c.ext,null,c.mesh);pn.p=k.p.slice();pn.q=[c.q[0],c.q[1],c.q[2]];pn.morph.q=pn.q;pn.base0=k.p.slice()}if(k.mesh.own)gl.deleteBuffer(k.mesh.buf)}
   else if(!k.mesh&&k.kids.length&&depth<1&&refs.has(k)){par.kids.push(k);doNode(k,depth+1)}
   else{mk(par,k.p.slice(),1,[k])}}};
 doNode(form,0);for(const pn of P){if(pn.mesh&&pn.mesh.src)pn.mesh.src=null}
 // stow order and hinges: outer panels fold first, each flips about the horizontal axis facing away from the core
 let cx=0,cy=0,cz=0;for(const pn of P){cx+=pn.q[0];cy+=pn.q[1];cz+=pn.q[2]}cx/=P.length||1;cy/=P.length||1;cz/=P.length||1;let md=.01;
 for(const pn of P){const dx=pn.q[0]-cx,dz=pn.q[2]-cz;pn.dist=Math.hypot(dx,pn.q[1]-cy,dz);md=Math.max(md,pn.dist);pn.ax=Math.abs(dx)>Math.abs(dz)?2:0;pn.sg=(pn.ax===2?-Math.sign(dx||1):Math.sign(dz||1));pn.hy=pn.ax===2?Math.PI/2:0;pn.core=[cx,cy,cz];pn.p0=pn.p.slice()}
 P.forEach((pn,i)=>{pn.ord=pn.dist/md;pn.flip=(1.6+((i*37)%10)/10*1.4)*pn.sg;pn.spin=((i*53)%7-3)*.25});form.panels=P}
const ease3=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2;
function animPanels(form,k,deploy,big){const P=form.panels;if(!P)return;for(const pn of P){
  const o=deploy?1-pn.ord:pn.ord,D=.6;let e=clamp((k*(1+D)-o*D),0,1);
  // servo motion: slide in, then flip; each step snaps with a small settle
  const sl=ease3(clamp(e/.55,0,1)),rt=ease3(clamp((e-.3)/.7,0,1)),sc=1-.24*sl;
  const r=pn.ax===2?[0,pn.spin*rt,pn.flip*rt]:[pn.flip*rt,pn.spin*rt,0];
  const tq=pn.q,off=[(pn.core[0]-tq[0])*.72*sl,(pn.core[1]-tq[1])*.72*sl,(pn.core[2]-tq[2])*.72*sl];const Rq=eulerYXZ(r,[tq[0]*sc,tq[1]*sc,tq[2]*sc]);
  const b0=pn.base0||[0,0,0];pn.p=[b0[0]+tq[0]+off[0]-Rq[0],b0[1]+tq[1]+off[1]-Rq[1],b0[2]+tq[2]+off[2]-Rq[2]];if(pn.base0){pn.p=[b0[0]+tq[0]+off[0]-Rq[0]-0,b0[1]+tq[1]+off[1]-Rq[1],b0[2]+tq[2]+off[2]-Rq[2]]}
  pn.r=r;pn.s=[sc,sc,sc];const m=pn.morph;m.k=0;m.H=Math.max(.4,pn.ext*.6);m.base=pn.hy;m.dir=pn.sg}}

function formH(i,boatK){return i===0?[0,3.3]:i===1?[0,2.1]:i===2?[0,4.1]:i===3?[.2,2.8]:i===4?(boatK==='battleship'?[-2.5,12]:boatK==='bigBoat'?[-1,7]:[-.8,3]):[0,3.4]}
// k: 0 = solid, 1 = fully stowed. Old form stows (outer panels first), new form deploys (inner panels first); they overlap in the middle.
function morphForms(list,mode,prev,tr,x,y,z,seed,boatK){const t=tr>0?1-tr/TFD:1;
 list.forEach((n,i)=>{let k=0,vis=false,dep=false;
  if(i===mode){if(t>=1)vis=true;else if(t>.38){vis=true;k=1-sstep(.38,1,t);dep=true}}
  else if(i===prev&&tr>0&&t<.6){vis=true;k=sstep(0,.58,t)}
  n.vis=vis;n.mk=k;n.morph=null;if(vis)animPanels(n,k,dep);n.s=[1,1,1];n.r[1]=0});return t}
// limbs fold in and wheels tuck under while the metal bends
function foldParts(st,list){const kr=list[0].mk||0,kc=list[1].mk||0;
 if(kr>0){const e=sstep(0,.7,kr);st.armL.r[0]+=(-2.5-st.armL.r[0])*e;st.armR.r[0]+=(-2.5-st.armR.r[0])*e;st.legL.r[0]+=(1.25-st.legL.r[0])*e;st.legR.r[0]+=(1.25-st.legR.r[0])*e;
  st.armL.r[2]=-.45*e;st.armR.r[2]=.45*e;st.head.p[1]=st.head.by-.8*e}else{st.armL.r[2]=0;st.armR.r[2]=0}
 if(st.wheels)for(const w of st.wheels)w.r[2]=(w.p[0]>0?1:-1)*1.45*sstep(0,.6,kc)}
// welding sparks where panels lock, a hiss of hydraulics, a hard landing at the end
function morphFX(list,mode,prev,t,t0,x,y,z,big){if(t>=1)return;if(t0<.97&&t>=.97&&big)CAMKICK=.12}
let CAMKICK=0;const PLIGHT=new Float32Array(4);
function transform(m,force){if(state==='play'&&m===0&&P.mode===0&&P.cannon){P.cannon=false;P.omega=false;actUI();return}
 if(state==='play'&&SPACE.on&&m!==0){toast('Bolt can only walk inside the space station.',2);return}
 if(state!=='play'||m===P.mode||(P.tr>TFD-.35&&!force))return;if(P.sub)P.sub=false;P.omega=false;
 const wasPlane=P.mode===3;P.prev=P.mode;P.mode=m;P.tr=TFD;P.mseed=Math.random()*6;
 if(wasPlane){P.vy=Math.sin(P.pitch)*P.spd;P.spd*=Math.cos(P.pitch)}
 if(P.carry&&m!==2)dropCarry();if(m!==0)P.cannon=false;
 if(m===0)P.spd=clamp(P.spd,-5,10);if(m===1)P.spd=clamp(P.spd,-12,34);if(m===4)P.spd=clamp(P.spd,-8,26);if(m===5)P.spd=clamp(P.spd,-6,14);
 if(m===2){P.spd=clamp(P.spd,-10,34);P.vy=clamp(P.vy,-6,8)}
 if(m===3){P.spd=Math.max(P.spd,22);P.pitch=P.onG?.12:0}
 if(m!==3)P.pitch=0;P.bank=0;SFX.tf();modeUI();save()}
function l2w(lx,ly,lz,pitch){const cp=Math.cos(pitch||0),sp=Math.sin(pitch||0);const y1=ly*cp+lz*sp,z1=-ly*sp+lz*cp;
 const c=Math.cos(P.yaw),s=Math.sin(P.yaw);return[P.x+lx*c+z1*s,P.y+y1,P.z-lx*s+z1*c]}
function fwd(pitch){const cp=Math.cos(pitch||0);return[Math.sin(P.yaw)*cp,Math.sin(pitch||0),Math.cos(P.yaw)*cp]}
function step(dt){const m=P.mode;readInput();const ix=inp.x,iy=inp.y;P.bumpT-=dt;P.fireCD-=dt;P.missCD-=dt;P.boostCD-=dt;P.boostT-=dt;
 const prevY=P.y;
 P.snackT=Math.max(0,(P.snackT||0)-dt);P.turCD=(P.turCD||0)-dt;const SNK=P.snackT>0?1.2:1;
 if(m===0){P.yaw-=ix*2.7*dt;const tgt=(iy>0?iy*10*SNK*(inp.boost?1.5:1):iy*5)*(P.wet?.55:1);P.spd+=(tgt-P.spd)*Math.min(1,dt*8);move(P.spd*dt);
  P.vy-=30*dt;if(inp.up&&(P.onG||P.wet)&&P.vy<=.5){P.vy=P.wet?9:(S.own.boots?19:13);P.onG=false;SFX.jump();if(S.own.boots)emit(P.x,P.y,P.z,14,FLAME,4,.5,.4,-2)}
  if(inp.a1p&&!P.cannon){P.cannon=true;P.cannonT=0;SFX.tf();actUI();selOpen('cannon');toast(touchUI()?'Pick a cannon on the bar, then tap Fire!':`Pick a cannon with 1-${SEL.items.length}, then F to fire. G puts it away.`,3.2)}
  else if(P.cannon&&inp.a1&&P.cannonT>.35&&P.fireCD<=0)fireCannon();
  if(inp.a2p&&P.cannon){if(S.cannon==='hyper')toggleOmega();else{P.cannon=false;actUI()}}if(P.cannon)P.cannonT+=dt}
 else if(m===1){const top=((S.own.turbo?44:34)+(P.boostT>0?16:0))*SNK*(inp.boost?1.45:1);
  if(iy>.1)P.spd=Math.min(top,P.spd+(P.boostT>0?50:26)*iy*dt);else if(iy<-.1)P.spd=Math.max(-12,P.spd+(P.spd>0?45:16)*iy*dt);else P.spd*=1-Math.min(1,dt*.9);
  if(P.boostT>0||inp.boost&&iy>.1)P.spd=Math.min(top,P.spd+30*dt);if(P.spd>top)P.spd+=(top-P.spd)*Math.min(1,dt*2);
  if(P.wet)P.spd=clamp(P.spd,-4,8);P.steer+=(ix-P.steer)*Math.min(1,dt*10);P.yaw-=P.steer*1.9*dt*clamp(P.spd/8,-1,1);move(P.spd*dt);
  P.vy-=30*dt;if(inp.up&&P.onG&&P.vy<=.5){P.vy=10;P.onG=false;SFX.hop()}
  if(inp.a1p){if(P.boostCD<=0){P.boostT=S.own.nitro?2.6:1.5;P.boostCD=S.own.nitro?3:5;SFX.boost()}else toast('Boost is charging...',1)}
  if(inp.a2p)SFX.horn();if(P.boostT>0&&Math.random()<dt*40){const b=l2w(0,.6,-2.3);emit(b[0],b[1],b[2],2,FLAME,3,.6,.3,0)}}
 else if(m===2){const tw=S.own.twinHeli,mx=(tw?46:34)*BOOSTK(),vs=(tw?21:17)*(inp.boost?1.3:1);P.yaw-=ix*2.1*dt;P.spd+=(iy*mx-P.spd)*Math.min(1,dt*2.5);const tv=inp.up?vs:inp.dn?-vs:0;P.vy+=(tv-P.vy)*Math.min(1,dt*4);move(P.spd*dt);
  if(inp.a1p)hookAction();if(inp.a2&&P.fireCD<=0)fireGuns()}
 else if(m===3){const jet=S.own.jet;P.yaw-=ix*(jet?1.6:1.3)*dt;P.bank+=(ix*.7-P.bank)*Math.min(1,dt*4);const pin=clamp(iy+(inp.up?1:0)-(inp.dn?1:0),-1,1);
  P.pitch+=(pin*.55-P.pitch)*Math.min(1,dt*2.5);const base=(jet?58:38)*BOOSTK();P.spd+=((base-P.pitch*16)-P.spd)*Math.min(1,dt*(inp.boost?1.8:.8));move(P.spd*Math.cos(P.pitch)*dt);P.vy=Math.sin(P.pitch)*P.spd;
  if(inp.a1&&P.fireCD<=0)fireGuns();if(inp.a2p){if(!jet)toast('Buy the Jet upgrade at the shop to get missiles!',3);else if(P.missCD<=0)fireMissile()}
  if(jet&&Math.random()<dt*20){const b=l2w(0,1.3,-3.6,P.pitch);emit(b[0],b[1],b[2],1,FLAME,2,.5,.25,0)}}
 else if(P.sub&&m===4){const g0=H(P.x,P.z);P.spd+=(iy*18*BOOSTK()-P.spd)*Math.min(1,dt*1.6);P.steer+=(ix-P.steer)*Math.min(1,dt*5);P.yaw-=P.steer*1.3*dt;move(P.spd*dt);
  const tv=inp.up?7:inp.dn?-7:0;P.vy+=(tv-P.vy)*Math.min(1,dt*3);if(g0>-3.2&&P.vy<.5)P.vy=Math.max(P.vy,4);if(inp.a1p)SFX.horn()}
 else if(m===5)stepAnimal(dt,ix,iy);
 else{const bk=S.boatK,big=bk!=='smallBoat',bat=bk==='battleship',mx=(bat?30:big?36:26)*BOOSTK(),g0=H(P.x,P.z),water=g0<-.6;if(inp.dn&&water)tryDive();if(bat&&inp.a2p)fireTurrets();else if(!bat&&!P.sub&&inp.a2&&P.fireCD<=0)fireGuns();
  if(iy>.1)P.spd=Math.min(water?mx:3,P.spd+(inp.boost?36:20)*iy*dt);else if(iy<-.1)P.spd=Math.max(-8,P.spd+30*iy*dt);else P.spd*=1-Math.min(1,dt*.6);
  if(!water){P.spd=clamp(P.spd,-3,3);if(!once.beach){once.beach=1;toast('Boats need water! Turn into the car or robot on land.',4)}}
  P.steer+=(ix-P.steer)*Math.min(1,dt*6);P.yaw-=P.steer*(bat?.75:big?1.15:1.55)*dt*clamp((Math.abs(P.spd)+4)/12,0,1)*(P.spd<-.5?-1:1);move(P.spd*dt);
  P.vy-=30*dt;if(inp.up&&P.onG&&P.vy<=.5){P.vy=9;P.onG=false;SFX.hop()}if(inp.a1p)SFX.horn();
  if(water&&Math.abs(P.spd)>4&&Math.random()<dt*40){const b=l2w((Math.random()-.5)*(bat?6:2),0,bat?-15:big?-5.4:-2.8);emit(b[0],.3,b[2],2,SPLASH,3,.7,.7,6,2.5)}}
 P.vy=Math.max(P.vy,-45);P.y+=P.vy*dt;
 const ceil=SPACE.on?1e9:m===3?260:230;if(P.y>ceil){P.y=ceil;if(P.vy>0)P.vy=0;if(m===3&&P.pitch>0)P.pitch*=.5}
 if(P.kbx||P.kbz){P.x+=P.kbx*dt;P.z+=P.kbz*dt;const f=Math.max(0,1-dt*3);P.kbx*=f;P.kbz*=f;if(Math.abs(P.kbx)+Math.abs(P.kbz)<.2)P.kbx=P.kbz=0}
 const g=groundAt(P.x,P.z,P.y);const acat=m===5?(ANIM[S.animal]||ANIM.trex).cat:'';const floor=m===0||acat==='walk'||acat==='hop'?Math.max(g,-1.9):m===1?Math.max(g,-.9):m===4&&P.sub?g+1.3:acat==='swim'?(H(P.x,P.z)<-.6?Math.min(g+1,-.6):g):Math.max(g,0);
 if(P.sub&&P.y>-1.4){if(inp.up&&P.vy>3)surface();else{P.y=-1.4;if(P.vy>0)P.vy=0}}
 P.wet=m<=1&&g<floor-.05;
 const hNow=H(P.x,P.z);
 if(P.y<=floor){if(m===1&&P.onG)P.vy=g>hNow+.05?0:clamp((hNow-(P.lastH==null?hNow:P.lastH))/dt,0,16);
  else{if(P.vy<-17&&(m<=1||m===4)){SFX.land();emit(P.x,floor+.3,P.z,30,(P.wet||m===4&&g<0)?SPLASH:DUST,9,.7,.8,8,2);if(P.wet||g<0)SFX.splash()}if(P.vy<0)P.vy=0}
  if(m===3&&P.pitch<0)P.pitch=0;P.y=floor;P.onG=true}
 else if((m<=1||m===4||acat==='walk')&&P.onG&&P.y-floor<(m===0||m===5?.6:.45)&&P.vy<=.5){P.y=floor;P.vy=0}else P.onG=false;
 P.lastH=hNow;
 if(m===1&&P.onG){const fx=Math.sin(P.yaw)*1.6,fz=Math.cos(P.yaw)*1.6;P.carPitch+=(Math.atan2(groundAt(P.x+fx,P.z+fz,P.y+1)-groundAt(P.x-fx,P.z-fz,P.y+1),3.2)-P.carPitch)*Math.min(1,dt*10)}
 else P.carPitch*=1-Math.min(1,dt*3);
 for(const b of built)if(b.def.bounce&&P.onG&&dist2(P.x,P.z,b.x,b.z)<3.2&&Math.abs(P.y-(b.y+.6))<1.2&&m!==2&&m!==3){P.vy=28;P.y+=.5;P.onG=false;SFX.boing();emit(P.x,P.y,P.z,20,CONF,8,.5,.6,6)}
 if(P.wet&&Math.abs(P.spd)>2&&Math.random()<dt*20)emit(P.x,.2,P.z,2,SPLASH,3,.5,.5,6,3);
 if(m===2&&P.y-g<8&&Math.random()<dt*30)emit(P.x+(Math.random()-.5)*6,Math.max(g,0)+.3,P.z+(Math.random()-.5)*6,1,g<0?SPLASH:DUST,6,.6,.6,0,.5);
 if(m===1&&P.onG&&Math.abs(P.spd)>20&&Math.random()<dt*14)emit(P.x-Math.sin(P.yaw)*2,P.y+.3,P.z-Math.cos(P.yaw)*2,1,DUST,2,.5,.5,1,1);
 if(P.tr>0&&!window.__trHold)P.tr=Math.max(0,P.tr-dt*(window.__trSlow||1));
 collect(dt);checkPads();checkBeacons();if(act)tickMission(dt)}

/* ---------- weapons ---------- */
const shots=[],targets=[];
const SHOTM={water:build(g=>{g.add(SPH,col(0x6ec6ff,.5),Z3,[.35,.35,.55]);g.add(SPHL,col(0xffffff,1),[.12,.14,.12],[.1,.1,.1])}),
 net:build(g=>{g.add(TOR,col(0xf4f6f8),Z3,[.9,.9,.9]);g.add(BOX,col(0xd9dde2),Z3,[1.4,.05,.05]);g.add(BOX,col(0xd9dde2),Z3,[.05,1.4,.05])}),
 pie:build(g=>{g.add(CYL20,col(0xd8a25e),Z3,[.55,.22,.55],[Math.PI/2,0,0]);g.add(SPHM,col(0xfffaf0),[0,0,.12],[.5,.5,.18])}),
 confetti:build(g=>{g.add(SPH,col(0xff5d8f),Z3,[.4,.4,.4]);g.add(SPHL,col(0xffd166,1),[0,.2,0],[.2,.2,.2])}),
ball:build(g=>{g.add(SPH,col(0x2b3440),Z3,[.55,.55,.55]);g.add(SPHL,col(0xff9a3c,.9),[0,0,-.3],[.3,.3,.3])}),
 blaster:build(g=>g.add(BOX,col(0xffe066,1),Z3,[.25,.25,1.6])),laser:build(g=>g.add(BOX,col(0x5cc8ff,1),Z3,[.18,.18,3.2])),
 bubble:build(g=>{g.add(SPH,col(0xbfe9ff,.6),Z3,[.9,.9,.9]);g.add(SPHL,col(0xffffff,1),[.3,.35,.3],[.2,.2,.2])}),
 missile:build(g=>{g.add(CYL,col(0xf4f6f8),Z3,[.22,1.6,.22],[Math.PI/2,0,0]);g.add(CONE7,col(0xd62828),[0,0,1],[.22,.5,.22],[Math.PI/2,0,0]);for(const a of [0,Math.PI/2])g.add(BOX,col(0xd62828),[0,0,-.6],[.8,.05,.3],[0,0,a])})};
function nearestTarget(x,y,z,dir,maxD,cone){let best=null,bd=1e9;for(const t of (SHARKS.some(k=>k.alive)?targets.concat(SHARKS.filter(k=>k.alive)):targets)){if(!t.alive)continue;const dx=t.x-x,dy=t.y-y,dz=t.z-z,d=Math.hypot(dx,dy,dz);if(d>maxD||d<1)continue;
 if((dx*dir[0]+dy*dir[1]+dz*dir[2])/d<Math.cos(cone))continue;if(d<bd){bd=d;best=t}}return best}
function fireCannon0(){const ck=S.cannon||'basicCannon';const tip=l2w(-.84,2.08,2.1);const f=fwd(0);
 if(fireSpecial(ck))return;
 if(ck==='galaxy'){P.fireCD=.05;return}
 if(ck==='hyper'){if(P.omega){P.fireCD=.5;omegaAsk();return}fireHyper(tip,f);return}
 if(ck==='plasma'){P.fireCD=.28;let d=f;const t=nearestTarget(tip[0],tip[1],tip[2],f,95,.45);if(t){const dx=t.x-tip[0],dy=t.y-tip[1],dz=t.z-tip[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}
  shots.push({k:'plasma',x:tip[0],y:tip[1],z:tip[2],vx:d[0]*95,vy:d[1]*95,vz:d[2]*95,life:2.2,r:1.4,g:0,blast:9});SFX.plasma();emit(tip[0],tip[1],tip[2],12,[[.5,1,.6],[1,1,1]],5,.5,.4,0);P.spd-=1.5;return}
 const mega=ck==='megaCannon';P.fireCD=mega?.35:.6;
 let v=[f[0]*55,8,f[2]*55];const t=nearestTarget(tip[0],tip[1],tip[2],f,75,.45);
 if(t){const dx=t.x-tip[0],dy=t.y-tip[1],dz=t.z-tip[2],d=Math.hypot(dx,dz),tt=d/55;v=[dx/tt,dy/tt+.5*20*tt,dz/tt]}
 shots.push({k:'ball',x:tip[0],y:tip[1],z:tip[2],vx:v[0],vy:v[1],vz:v[2],life:4,r:1,g:20,blast:mega?8:4.5});SFX.cannon();emit(tip[0],tip[1],tip[2],10,SMOKE,4,.7,.6,-1);P.spd-=2}
const GUNS={blaster:{rate:.12,spd:130,k:'blaster'},laser:{rate:.08,spd:200,k:'laser'},bubble:{rate:.22,spd:60,k:'bubble'}};
function fireGuns0(){const gd=GUNS[S.gun]||GUNS.blaster;P.fireCD=gd.rate;P.gunSide*=-1;const jet=S.own.jet,m=P.mode,tw=S.own.twinHeli,bb=S.boatK==='bigBoat';
 const o=m===2?l2w(P.gunSide*.12,tw?.78:.84,tw?3.7:3.05,0):m===4?l2w(P.gunSide*.14,bb?1.65:1.05,bb?4.7:2.6,0):l2w(P.gunSide*(jet?1.0:1.8),jet?.82:.86,jet?2.1:2.35,P.pitch);
 const f=m===2?nrm([Math.sin(P.yaw),-.12,Math.cos(P.yaw)]):fwd(P.pitch);let d=f;if(F.gunSpin)F.gunSpin.r[2]+=1.1;
 const t=nearestTarget(o[0],o[1],o[2],f,m===3?190:150,m===3?.2:.42);if(t){const dx=t.x-o[0],dy=t.y-o[1],dz=t.z-o[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}
 const sp=gd.spd+Math.abs(P.spd);shots.push({k:gd.k,x:o[0],y:o[1],z:o[2],vx:d[0]*sp,vy:d[1]*sp,vz:d[2]*sp,life:gd.k==='bubble'?3:1.6,r:gd.k==='bubble'?1.6:.9,g:0});SFX[gd.k]();emit(o[0],o[1],o[2],3,FLAME,2.5,.35,.08,0)}
function fireMissile0(){P.missCD=1.1;const side=P.gunSide*=-1,o=l2w(side*2.2,.82,.8,P.pitch),f=fwd(P.pitch);const t=nearestTarget(o[0],o[1],o[2],f,280,.8);
 shots.push({k:'missile',x:o[0],y:o[1],z:o[2],vx:f[0]*(P.spd+20),vy:f[1]*(P.spd+20),vz:f[2]*(P.spd+20),life:5,r:1.2,g:0,tgt:t,blast:6});SFX.missile()}
function explode(x,y,z,big){emit(x,y,z,big?45:25,BOOM,big?16:10,big?1.1:.8,.8,3);emit(x,y,z,big?20:10,SMOKE,5,1.2,1.4,-2);SFX.boom()}
function stepShots(dt){CURSHOT=null;for(let i=shots.length-1;i>=0;i--){const s=shots[i];CURSHOT=s;s.life-=dt;
 if(s.k==='missile'){if(s.tgt&&s.tgt.alive){const dx=s.tgt.x-s.x,dy=s.tgt.y-s.y,dz=s.tgt.z-s.z,l=Math.hypot(dx,dy,dz)||1,sp=Math.max(90,Math.hypot(s.vx,s.vy,s.vz));
   const k=Math.min(1,dt*4);s.vx+=(dx/l*sp-s.vx)*k;s.vy+=(dy/l*sp-s.vy)*k;s.vz+=(dz/l*sp-s.vz)*k}else{const sp=Math.hypot(s.vx,s.vy,s.vz)||1;const ns=Math.min(110,sp+60*dt);s.vx*=ns/sp;s.vy*=ns/sp;s.vz*=ns/sp}
  if(Math.random()<.8)emit(s.x,s.y,s.z,1,SMOKE,1,.7,.7,-1)}
 if(s.k==='bubble')s.vy+=Math.sin(s.life*9)*dt*6;if(s.k==='net'){s.spin=(s.spin||0)+dt*8}
 s.vy-=s.g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
 if((s.k==='water'||s.k==='flame')&&SPRAY.length&&sprayAt(s)){shots.splice(i,1);continue}
 if(s.k==='flame'&&Math.random()<.5)emit(s.x,s.y,s.z,1,FLAME,1,.7,.3,-2);
 let hit=null;for(const t of targets){if(!t.alive)continue;const dx=t.x-s.x,dy=t.y-s.y,dz=t.z-s.z;if(dx*dx+dy*dy+dz*dz<(t.r+s.r)**2){hit=t;break}}
 if(!hit){const sk=sharkHit(s.x,s.y,s.z,s.r+(s.blast||0)*.3);if(sk){scareShark(sk);s.life=0}}
 const gy=groundAt(s.x,s.z,s.y+2),under=s.y<Math.max(gy,0);
 if(hit||under||s.life<=0){if(s.blast){explode(s.x,s.y,s.z,s.k==='missile'||s.blast>5);for(const t of targets)if(t.alive&&Math.hypot(t.x-s.x,t.y-s.y,t.z-s.z)<t.r+s.blast)hitTarget(t)}
  else if(hit){hitTarget(hit);if(s.k==='confetti'){emit(s.x,s.y,s.z,26,CONF,7,.4,.9,6)}else if(s.k==='pie'){emit(s.x,s.y,s.z,20,[[1,1,.95],[.95,.85,.6]],5,.5,.6,6)}else if(s.k==='water'){emit(s.x,s.y,s.z,14,SPLASH,5,.4,.5,6)}else if(s.k==='bubble'){emit(s.x,s.y,s.z,16,SPLASH,6,.5,.5,2);SFX.pop()}else emit(s.x,s.y,s.z,8,BOOM,6,.5,.4,2)}
  else if(under&&s.y<.5&&gy<0)emit(s.x,.2,s.z,8,SPLASH,5,.6,.5,8,3);shots.splice(i,1)}}CURSHOT=null}
function hitTarget(t){if(t.boss){bossHitBy(t);return}if(!t.alive)return;t.hp=(t.hp||1)-1;if(t.hp>0){emit(t.x,t.y,t.z,6,SPARK,5,.5,.4,2);return}t.alive=false;t.die&&t.die();addCoins(5);SFX.coin()}

/* ---------- hook + liftables ---------- */
const lifts=[];
const liftCars=[];
function hookAction(){if(P.carry){dropCarry();return}P.hookT=1.4;const range=S.own.magnet?9:4.5;let best=null,bd=1e9;
 for(const l of lifts){if(l.done)continue;const d=dist2(l.x,l.z,P.x,P.z),dy=P.y-l.y;if(d<range&&dy>-1&&dy<16&&d<bd){bd=d;best=l}}
 if(!best)for(const c of traffic){if(c.lc&&!c.lc.ground)continue;const cy=c.lc?c.lc.y:ROADY,d=dist2(c.x,c.z,P.x,P.z),dy=P.y-cy;if(d<range+1.5&&dy>-1&&dy<18&&d<bd){bd=d;best=c}}
 if(best&&best.root){const c=best;c.free=true;c.sol.x=c.sol.z=1e5;const lc=c.lc||{car:c,x:c.x,y:ROADY,z:c.z,h:1.9,vy:0,ground:true,t:0};c.lc=lc;lc.carried=true;lc.ground=false;if(!liftCars.includes(lc))liftCars.push(lc);
  P.carry=lc;SFX.hook();if(!once.carhook){once.carhook=1;toast('Got a car! Press Drop to let it go.',3)}actUI();return}
 if(best){P.carry=best;best.carried=true;SFX.hook();toast('Got it! Fly it to the glowing target and press Drop.',3);actUI()}
 else{SFX.hook();if(!once.hookhint||Math.random()<.3){once.hookhint=1;toast(S.own.magnet?'Fly low over a crate or a car, then press Hook.':'Fly right over a crate or a car, close to it, then press Hook.',2.5)}}}
function dropCarry(){const l=P.carry;if(!l)return;l.carried=false;l.vy=P.vy*.5;P.carry=null;P.hookT=.5;SFX.drop();actUI()}
function stepLiftCars(dt){for(let i=liftCars.length-1;i>=0;i--){const l=liftCars[i],c=l.car;
  if(l.carried){const k=dist2(l.x,l.z,P.x,P.z)>12?1:Math.min(1,dt*6);l.x+=(P.x-l.x)*k;l.y+=(P.y-5.6-l.y)*k;l.z+=(P.z-l.z)*k;c.root.r[1]+=dt*.4;c.root.r[2]=Math.sin(time*2)*.06}
  else{const g=groundAt(l.x,l.z,l.y+.5),water=g<0&&H(l.x,l.z)<-.6;const fl=water?Math.max(g,-3):g;
   if(!l.ground){l.vy-=25*dt;l.y+=l.vy*dt;c.root.r[2]*=.9;if(l.y<=fl){l.y=fl;l.vy=0;l.ground=true;l.t=0;emit(l.x,Math.max(l.y,0),l.z,16,water?SPLASH:DUST,6,.7,.6,6,2);if(water)SFX.splash();else SFX.bump()}}
   else{l.t+=dt;if(water)l.y=Math.max(l.y-dt*.8,-6);
    if(l.t>(water?3:18)||dist2(l.x,l.z,P.x,P.z)>180){c.free=false;c.lc=null;const[tx,tz]=laneTarget(c);c.x=tx;c.z=tz;c.root.r[2]=0;liftCars.splice(i,1);continue}}
   c.sol.x=l.x;c.sol.z=l.z}
  c.x=l.x;c.z=l.z;c.root.p=[l.x,l.y,l.z]}}
function stepLifts(dt){for(const l of lifts){if(l.done)continue;
 if(l.carried){const k=dist2(l.x,l.z,P.x,P.z)>12?1:Math.min(1,dt*6);l.x+=(P.x-l.x)*k;l.y+=(P.y-5.2-l.y)*k;l.z+=(P.z-l.z)*k;l.ground=false}
 else{const g=Math.max(groundAt(l.x,l.z,l.y+.5),0);if(l.y>g+.01){l.vy-=25*dt;l.y+=l.vy*dt;if(l.y<=g){l.y=g;l.vy=0;l.ground=true;emit(l.x,l.y,l.z,10,g<=0?SPLASH:DUST,5,.6,.5,6,2)}}else{l.y=g;l.ground=true}}
 l.n.p=[l.x,l.y,l.z]}
 stepLiftCars(dt);P.hookT=Math.max(0,(P.hookT||0)-dt);const c=P.carry,showHook=P.mode===2&&P.tr<=0&&(!!c||P.hookT>0);hookRope.vis=hookEnd.vis=showHook;
 if(showHook){const ext=c?1:Math.min(1,Math.min(1.4-P.hookT,P.hookT)/.3),top=P.y+(S.own.twinHeli?.9:.6),bot=c?c.y+(c.h||2.2):P.y-.6-4.4*ext,len=Math.max(.4,top-bot);hookRope.p=[P.x,top,P.z];hookRope.s=[1,len,1];hookEnd.p=[c?c.x:P.x,bot,c?c.z:P.z]}}

/* ---------- pickups ---------- */
function collect(dt){const cy=P.y+CTR(),rr=P.mode>=2&&P.mode<4?4.4:3.3;
 for(const c of cores){if(c.got)continue;const dx=c.x-P.x,dy=c.y-cy,dz=c.z-P.z;if(dx*dx+dy*dy+dz*dz<rr*rr){c.got=true;c.n.vis=false;
  emit(c.x,c.y,c.z,40,GOLD,10,.6,.9,4);SFX.core();const n=cores.filter(k=>k.got).length;toast(n===cores.length?'You found every power core!':`Power core ${n} of ${cores.length}! +25 coins`,2);addCoins(25);addXP(10);save();checkAll()}}
 for(const r of rings){if(r.got)continue;const dx=r.x-P.x,dy=r.y-cy,dz=r.z-P.z;if(dx*dx+dy*dy+dz*dz<6.3*6.3){r.got=true;r.fade=.6;
  emit(r.x,r.y,r.z,50,SPARK,14,.6,.8,2);SFX.ring();const n=rings.filter(k=>k.got).length;toast(n===rings.length?'All sky rings done!':`Sky ring ${n} of ${rings.length}! +15 coins`,2);addCoins(15);addXP(15);save();checkAll()}}
 for(const c of coins){if(c.t>0){c.t-=dt;if(c.t<=0)c.n.vis=true;continue}const dx=c.x-P.x,dy=c.y-cy,dz=c.z-P.z;if(dx*dx+dy*dy+dz*dz<(rr+.6)**2){c.t=120;c.n.vis=false;addCoins(5);SFX.coin();emit(c.x,c.y,c.z,10,GOLD,5,.4,.5,3)}}
 hintT-=dt;if(hintT>0||act)return;
 if(P.mode<2)for(const c of cores){if(c.got||!c.need)continue;const d=dist2(c.x,c.z,P.x,P.z);
  if(d<c.hr&&c.y-P.y>6){toast(c.need==='sea'?'There’s a power core across the water. Try the boat, helicopter or plane!':'That power core is up high. Turn into the helicopter to reach it!',4.5);hintT=25;return}}
 if(!once.ring&&P.mode!==3&&rings.some(r=>!r.got&&dist2(r.x,r.z,P.x,P.z)<45)){once.ring=1;toast('Sky rings are easiest to catch as the plane!',4);hintT=15}}
function checkAll(){if(S.won)return;if(cores.every(c=>c.got)&&rings.every(r=>r.got)){S.won=true;addCoins(500);save();SFX.win();for(let i=0;i<6;i++)setTimeout(()=>emit(P.x,P.y+8,P.z,60,CONF,16,.7,2.2,6,8),i*300);
 banner('Treasure hunter!','Bolt found every power core and flew through every sky ring!','<span><svg><use href="#i-coin"/></svg>+500 coins</span>',6)}}

/* ---------- pads: shop, paint, buy islands ---------- */
let curPlot=null;
function checkPads(){for(const p of pads){const d=dist2(P.x,P.z,p.x,p.z),inside=d<p.r&&Math.abs(P.y-p.y)<9;
 if(inside&&!p.inside){p.inside=true;if(p.kind==='shop')openShop();else if(p.kind==='paint')openPanel('paint',['Paint']);else if(p.kind==='buy')buyPlot(p.plot);else if(p.kind==='vbuy')openVBuy(p.slot)}else if(!inside)p.inside=false}
 let on=null;for(const pl of PLOTS)if(S.plots[pl.id]&&dist2(P.x,P.z,pl.x,pl.z)<52&&P.y<40)on=pl;
 if(on!==curPlot){curPlot=on;$('ctx').classList.toggle('hide',!on||state==='title')}}
$('ctx').addEventListener('click',()=>{if(curPlot)openPanel('build',['Build'])});
for(const ps of plotSigns)ps.pad=pad(ps.x+Math.sin(ps.yaw)*-6,ps.z+Math.cos(ps.yaw)*-6,3,6,'buy',{plot:ps.p});
function plotSign(ps){if(ps.n)removeRoot(ps.n);const own=!!S.plots[ps.p.id];
 ps.n=sign(own?['MY ISLAND']:['FOR SALE',ps.p.price+' coins'],own?'#2fb36a':'#d62828',ps.x,8,ps.z,ps.yaw+Math.PI,14,7);
 kid(ps.n,build(g=>{g.add(BOX,col(0x6b4a2a),[-5,-3.8,0],[.4,6,.4],0,{t:T.wood,r:1});g.add(BOX,col(0x6b4a2a),[5,-3.8,0],[.4,6,.4],0,{t:T.wood,r:1})}))}
plotSigns.forEach(plotSign);
function buyPlot(p){if(S.plots[p.id]){toast('This is your island! Tap Build to add things.',3);return}
 if(level()<UNLOCK.plots){toast(`Build islands unlock at Level ${UNLOCK.plots}.`,3);return}
 if(S.coins<0){declined(p.price);return}
 if(S.coins<p.price){toast(`This island costs ${p.price} coins. You have ${S.coins}. Keep collecting!`,4);return}
 queueModal({title:'Buy this island?',html:`<p>It costs <b>${p.price} coins</b>. You have ${S.coins}.</p>`,buttons:[{label:'Buy it!',fn:()=>{
  if(S.coins<0||S.coins<p.price){declined(p.price);return}S.coins-=p.price;S.plots[p.id]={items:[]};SFX.buy();hud();plotSigns.forEach(plotSign);save();emit(P.x,P.y+5,P.z,60,CONF,14,.7,1.6,6,6);
  banner('It’s yours!','Tap the Build button while you are on your island to add trees, houses, towers and more.','',6)}},{label:'Not now',alt:true}]})}

/* ---------- island builder ---------- */
const BUILD=[
 {t:'palm',name:'Palm tree',price:20,desc:'A tall tropical tree.'},{t:'pine',name:'Pine tree',price:15,desc:'A pointy green tree.'},
 {t:'flowers',name:'Flowers',price:10,desc:'A colourful flower patch.'},{t:'house',name:'House',price:120,desc:'A little house with a red roof.'},
 {t:'tower',name:'Tower',price:250,desc:'A tall tower Bolt can land on.'},{t:'windmill',name:'Windmill',price:150,desc:'A windmill for your island.'},
 {t:'flag',name:'Flag',price:30,desc:'A flag in your robot’s colours.'},{t:'bounce',name:'Bounce pad',price:80,desc:'Jump on it for a super bounce!',bounce:true},
 {t:'statue',name:'Robot statue',price:300,desc:'A giant statue of Bolt.'},{t:'fountain',name:'Coin fountain',price:400,desc:'Makes 1 coin every 15 seconds.'}];
const BDEF={};BUILD.forEach(b=>BDEF[b.t]=b);
const built=[],builtSolids=[];const BMESH={};
function bmesh(t){if(BMESH[t])return BMESH[t];const c=S.colors;BMESH[t]=build(g=>{
 if(t==='palm')treeGeo(g,0,0,0,1.1,4);else if(t==='pine')treeGeo(g,0,0,0,1,0);
 else if(t==='flowers'){for(let i=0;i<9;i++){const a=i*2.4,r=.6+i*.2;g.add(SPHL,col([0xff5d8f,0xffd166,0xffffff,0x8b5cf6][i%4]),[Math.cos(a)*r,.4,Math.sin(a)*r],[.45,.35,.45])}g.add(CYL,col(0x5aa84a),[0,.08,0],[2.4,.16,2.4],0,{t:T.grass,r:2})}
 else if(t==='house'){g.add(BOX,col(0xf7f3e8),[0,2.5,0],[8,5,7],0,{t:T.siding,r:3});g.add(CONE,col(0xc0392b),[0,6.6,0],[6.4,3.2,5.8],[0,Math.PI/4,0],{t:T.rooftile,r:2.5});
  g.add(BOX,col(0x6b4a2a),[0,1.4,3.55],[1.6,2.8,.12],0,{t:T.wood,r:1});g.add(BOX,col(0xffffff),[-2.4,2.8,3.55],[1.4,1.2,.12],0,{t:T.glass,r:[1.4,1.2]});g.add(BOX,col(0xffffff),[2.4,2.8,3.55],[1.4,1.2,.12],0,{t:T.glass,r:[1.4,1.2]})}
 else if(t==='tower'){g.add(CYL20,col(0xc0c7cf),[0,10,0],[3,20,3],0,{t:T.panel,r:2});g.add(CYL20,col(c.main),[0,20.4,0],[4.2,.8,4.2]);for(let y=4;y<20;y+=5)g.add(CYL20,col(c.second),[0,y,0],[3.15,.8,3.15])}
 else if(t==='windmill'){g.add(CYL,col(0xf4f6f8),[0,7,0],[1,14,1],0,{t:T.siding,r:2});g.add(BOX,col(0xd9834a),[0,14.2,0],[1.6,1.4,2.4],0,{t:T.wood,r:1});g.add(SPH,col(DK),[0,14.2,1.4],[.5,.5,.5]);
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;g.add(BOX,col(0xf4f6f8),[Math.sin(a)*3.2,14.2+Math.cos(a)*3.2,1.5],[.8,6,.12],[0,0,-a],{t:T.wood,r:1})}}
 else if(t==='flag'){g.add(CYL7,col(0xc0c7cf),[0,5,0],[.15,10,.15]);g.add(BOX,col(c.main),[1.6,8.9,0],[3,1,.08]);g.add(BOX,col(c.second),[1.6,7.9,0],[3,1,.08])}
 else if(t==='bounce'){g.add(CYL20,col(0x2b3440),[0,.3,0],[3,.6,3]);g.add(CYL20,col(0xff8a1f,.4),[0,.62,0],[2.5,.06,2.5]);g.add(TOR,col(0xffd166,.6),[0,.66,0],[2.3,2.3,2.3],[Math.PI/2,0,0])}
 else if(t==='fountain'){g.add(CYL20,col(0xd8dde2),[0,.6,0],[3.5,1.2,3.5],0,{t:T.concrete,r:2});g.add(CYL20,col(0xffc93c,.6),[0,1.25,0],[3,.15,3]);g.add(CYL,col(0xd8dde2),[0,2.5,0],[.6,3,.6]);
  g.add(CYL20,col(0xffc93c,.35),[0,4.3,0],[1.2,.25,1.2],[Math.PI/2,0,0])}});return BMESH[t]}
function spawnBuilt(it){const def=BDEF[it.t];if(!def)return;const y=H(it.x,it.z);let n;
 if(it.t==='statue'){const st={x:it.x,z:it.z,yaw:it.yaw,sc:2.6,base:y+1.2};statues.push(st);st.n=makeStatue(st.x,st.z,st.yaw,st.sc,st.base);
  n=addRoot(node(build(g=>g.add(BOX,col(0x9aa5b1),[0,.6,0],[5,1.2,5],0,{t:T.concrete,r:2}))));n.p=[it.x,y,it.z];it.statue=st}
 else{n=addRoot(node(bmesh(it.t)));n.p=[it.x,y,it.z];n.r=[0,it.yaw,0]}
 const rec={it,def,n,x:it.x,z:it.z,y,box:null,sol:null};
 if(it.t==='house')rec.box=addBox(it.x,it.z,8,8,y+6.2,y-1);if(it.t==='tower')rec.box=addBox(it.x,it.z,6,6,y+20.8,y-1);if(it.t==='statue')rec.box=addBox(it.x,it.z,5,5,y+1.2,y-1);
 if(['palm','pine','windmill','flag'].includes(it.t)){rec.sol={x:it.x,z:it.z,r:it.t==='windmill'?1.4:.7,top:y+12,plane:it.t==='windmill'};builtSolids.push(rec.sol)}
 if(it.t==='fountain'){rec.sol={x:it.x,z:it.z,r:3.6,top:y+1.3,plane:false};builtSolids.push(rec.sol)}
 built.push(rec);return rec}
function unspawn(rec){removeRoot(rec.n);if(rec.it.statue){const st=rec.it.statue;removeRoot(st.n);statues.splice(statues.indexOf(st),1)}
 if(rec.box)boxes.splice(boxes.indexOf(rec.box),1);if(rec.sol)builtSolids.splice(builtSolids.indexOf(rec.sol),1);built.splice(built.indexOf(rec),1)}
for(const pid in S.plots){const pl=S.plots[pid];if(pl&&Array.isArray(pl.items))for(const it of pl.items)if(BDEF[it.t]&&Number.isFinite(it.x)&&Number.isFinite(it.z))spawnBuilt(it)}
function placeItem(t){const pl=curPlot;if(!pl)return;const def=BDEF[t];if(S.coins<0||S.coins<def.price){declined(def.price);return}
 const d=t==='house'||t==='tower'||t==='statue'?11:7,x=P.x+Math.sin(P.yaw)*d,z=P.z+Math.cos(P.yaw)*d;
 if(dist2(x,z,pl.x,pl.z)>46||H(x,z)<1.5){toast('Face toward the middle of your island to build there.',3);return}
 if(built.some(b=>dist2(b.x,b.z,x,z)<4)){toast('Something is already there. Move a little and try again.',3);return}
 const items=S.plots[pl.id].items;if(items.length>=60){toast('Your island is full!',3);return}
 const it={t,x:Math.round(x*10)/10,z:Math.round(z*10)/10,yaw:Math.round(P.yaw*100)/100};items.push(it);spawnBuilt(it);
 S.coins-=def.price;hud();save();SFX.buy();emit(x,H(x,z)+2,z,30,CONF,8,.6,.8,6,3);closePanel();toast(`${def.name} built!`,2)}
function undoItem(){const pl=curPlot;if(!pl)return;const items=S.plots[pl.id].items;const it=items.pop();if(!it)return;const rec=built.find(b=>b.it===it);if(rec)unspawn(rec);
 S.coins+=BDEF[it.t].price;hud();save();SFX.drop();renderPanel()}

/* ---------- shop + paint ---------- */
const SHOP_ITEMS=[
 {id:'basicCannon',tab:'Cannon',name:'Cannon',desc:'Bolt\'s first cannon. Shoots heavy cannon balls.',price:0,cannon:true},
 {id:'megaCannon',tab:'Cannon',name:'Mega Cannon',desc:'Bigger blasts and faster reloading.',price:250,cannon:true},
 {id:'plasma',tab:'Cannon',name:'Plasma Cannon',desc:'Shoots fast glowing energy balls with huge blasts.',price:450,cannon:true},
 {id:'galaxy',tab:'Cannon',name:'Galaxy Beam',desc:'A beautiful galaxy-blue beam that keeps going as long as you hold Fire. 10 times stronger than Omega: it wipes out everything in front of Bolt, but your game is safe.',price:10000,cannon:true},
 {id:'hyper',tab:'Cannon',name:'Hyper Laser',desc:'A huge laser blast that smashes buildings and digs a deep trench. With it ready, press X (or tap Omega) for something MUCH bigger...',price:1200,cannon:true},
 {id:'boots',tab:'Robot',name:'Rocket Boots',desc:'Bolt jumps way higher.',price:150},
 {id:'turbo',tab:'Car',name:'Turbo Engine',desc:'A much faster top speed.',price:200},
 {id:'nitro',tab:'Car',name:'Super Nitro',desc:'Boost lasts longer and recharges faster.',price:150},
 {id:'twinHeli',tab:'Helicopter',name:'Twin-Rotor Copter',desc:'A big helicopter with two rotors. Faster and stronger.',price:300},
 {id:'magnet',tab:'Helicopter',name:'Magnet Hook',desc:'Grab crates from much farther away.',price:150},
 {id:'jet',tab:'Plane',name:'Jet Upgrade',desc:'Turns the plane into a super-fast jet with a missile launcher.',price:500},
 {id:'smallBoat',tab:'Boat',name:'Speed Boat',desc:'Bolt\'s first boat. Small and zippy.',price:0,boat:true},
 {id:'bigBoat',tab:'Boat',name:'Big Boat',desc:'A bigger, faster boat with a deep horn.',price:400,boat:true},
 {id:'battleship',tab:'Boat',name:'Giant Battleship',desc:'A HUGE battleship with three gun turrets. Tap Fire to blast targets!',price:1500,boat:true},
 {id:'sub',tab:'Boat',name:'Submarine',desc:'The boat can dive under the water! Explore the sea floor and find the sunken treasure.',price:600},
 {id:'blaster',tab:'Guns',name:'Blaster',desc:'Yellow blaster shots. Bolt starts with these.',price:0,gun:true},
 {id:'laser',tab:'Guns',name:'Laser Guns',desc:'Super fast blue lasers.',price:250,gun:true},
 {id:'bubble',tab:'Guns',name:'Bubble Blaster',desc:'Shoots big wobbly bubbles. Pop!',price:100,gun:true}];
const COLORS=[['Red',0xd62828],['Blue',0x1d4ed8],['Silver',0xc0c7cf],['Yellow',0xf2c40f],['Orange',0xff8a1f],['Green',0x2fb36a],['Teal',0x17b3a3],['Purple',0x8b5cf6],['Pink',0xff5d8f],['Black',0x2b2f36],['White',0xf4f6f8],['Gold',0xd4a017],['Sky',0x67f0ff],['Lime',0x9be15d]];
const SLOTS=[['main','Main colour'],['second','Second colour'],['trim','Silver parts'],['eyes','Eyes and lights']];
let panelKind='',panelTabs=[],panelTab='';
function openShop(){openPanel('shop',['Robot','Cannon','Car','Helicopter','Plane','Boat','Guns','Paint'])}
function openPanel(kind,tabs){if(state!=='play')return;panelKind=kind;panelTabs=tabs;panelTab=tabs[0];state='panel';releaseAll();showGo();renderPanel();$('panel').classList.remove('hide');SFX.hook()}
function closePanel(){$('panel').classList.add('hide');if(state==='panel')state='play';showGo();if(mq.length&&!modalOpen)showNextModal()}
function hex6(n){return'#'+n.toString(16).padStart(6,'0')}
function renderPanel(){const title=panelKind==='shop'?'Upgrade Shop':panelKind==='paint'?'Paint Shop':panelKind==='vbuy'?'New island: pick a building':'Build your island';let body='';
 if(panelKind==='vbuy')body=vbuyHTML();
 else if(panelTab==='Paint'){body=SLOTS.map(([k,l])=>`<div class="slot">${l}</div><div class="sw">${COLORS.map(([n,h])=>`<button aria-label="${n}" title="${n}" data-paint="${k}:${h}" class="${S.colors[k]===h?'on':''}" style="background:${hex6(h)}"></button>`).join('')}</div>`).join('')+
  `<div class="btns"><button class="big alt" data-reset="1">Original colours</button></div>`}
 else if(panelTab==='Build'){body=`<div class="grid">${BUILD.map(b=>`<div class="item"><b>${b.name}</b><p>${b.desc}</p><button data-build="${b.t}" ${S.coins<0||S.coins<b.price?'disabled':''}>${S.coins<b.price?needTxt(b.price):'Build for '+b.price}</button></div>`).join('')}</div>
  <div class="btns" style="margin-top:12px"><button class="big alt" data-undo="1">Undo last</button></div><div class="tiny">Things get built right in front of Bolt. Undo gives your coins back.</div>`}
 else{body=`<div class="grid">${SHOP_ITEMS.filter(i=>i.tab===panelTab).map(i=>{const own=i.price===0||S.own[i.id];let b;
  if(i.gun||i.cannon||i.boat)b=own?((i.gun?S.gun:i.boat?S.boatK:S.cannon)===i.id?'<button class="own" disabled>Equipped</button>':`<button data-${i.gun?'equip':i.boat?'equipb':'equipc'}="${i.id}">Equip</button>`):(S.coins<0||S.coins<i.price?`<button disabled>${needTxt(i.price)}</button>`:`<button data-buy="${i.id}">Buy for ${i.price}</button>`);
  else b=own?'<button class="own" disabled>Owned</button>':(S.coins<0||S.coins<i.price?`<button disabled>${needTxt(i.price)}</button>`:`<button data-buy="${i.id}">Buy for ${i.price}</button>`);
  return`<div class="item"><span class="tag">${i.tab}</span><b>${i.name}</b><p>${i.desc}</p>${b}</div>`}).join('')}</div>`}
 $('panelC').innerHTML=`<div class="ph"><h2>${title}</h2><div class="pill"><svg><use href="#i-coin"/></svg>${S.coins}</div><button class="x" id="pX" aria-label="Close">✕</button></div>
  ${panelTabs.length>1?`<div class="tabs">${panelTabs.map(t=>`<button data-tab="${t}" class="${t===panelTab?'on':''}">${t}</button>`).join('')}</div>`:''}${body}`;
 const pc=$('panelC');$('pX').addEventListener('click',closePanel);
 pc.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{panelTab=b.dataset.tab;renderPanel()}));
 pc.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click',()=>buyItem(b.dataset.buy)));
 pc.querySelectorAll('[data-equip]').forEach(b=>b.addEventListener('click',()=>{S.gun=b.dataset.equip;SFX.hook();save();renderPanel()}));
 pc.querySelectorAll('[data-equipb]').forEach(b=>b.addEventListener('click',()=>{S.boatK=b.dataset.equipb;buildForms();modeUI();SFX.hook();save();renderPanel()}));
 pc.querySelectorAll('[data-equipc]').forEach(b=>b.addEventListener('click',()=>{S.cannon=b.dataset.equipc;P.omega=false;SFX.hook();actUI();save();renderPanel()}));
 pc.querySelectorAll('[data-paint]').forEach(b=>b.addEventListener('click',()=>{const[k,h]=b.dataset.paint.split(':');S.colors[k]=+h;repaint();renderPanel()}));
 pc.querySelectorAll('[data-reset]').forEach(b=>b.addEventListener('click',()=>{S.colors=Object.assign({},DEF_COLORS);repaint();renderPanel()}));
 pc.querySelectorAll('[data-build]').forEach(b=>b.addEventListener('click',()=>placeItem(b.dataset.build)));
 pc.querySelectorAll('[data-undo]').forEach(b=>b.addEventListener('click',undoItem));
 pc.querySelectorAll('[data-vbuy]').forEach(b=>b.addEventListener('click',()=>vBuy(b.dataset.vbuy)))}
function repaint(){buildForms();for(const k of ['tower','flag']){if(BMESH[k]){gl.deleteBuffer(BMESH[k].buf);delete BMESH[k]}}
 for(const b of built)if(b.it.t==='tower'||b.it.t==='flag')b.n.mesh=bmesh(b.it.t);SFX.hook();save()}
function buyItem(id){const i=SHOP_ITEMS.find(x=>x.id===id);if(!i||S.own[id])return;if(S.coins<0||S.coins<i.price){declined(i.price);return}S.coins-=i.price;S.own[id]=true;if(i.gun)S.gun=id;if(i.cannon){S.cannon=id;P.omega=false}if(i.boat)S.boatK=id;SFX.buy();hud();
 if(['twinHeli','jet','bigBoat','battleship'].includes(id))buildForms();modeUI();save();renderPanel();emit(P.x,P.y+4,P.z,40,CONF,10,.6,1.2,6,5);toast(`${i.name} unlocked!`,2.5)}

/* =====================================================================
   MISSIONS
   ===================================================================== */
const FORM_COL=['#d62828','#1d4ed8','#e0a000','#6b7785','#0e8f82','#8b5cf6'],FORM_ICON=['i-robot','i-car','i-heli','i-plane','i-boat','i-paw'];
const mk={
 board:()=>build(g=>{g.add(BOX,col(0x8a5a33),[0,1.6,0],[.3,3.2,.3],0,{t:T.wood,r:1});g.add(CYL20,col(0xffffff),[0,3.6,0],[1.8,.2,1.8],[Math.PI/2,0,0]);g.add(CYL20,col(0xd62828),[0,3.6,.03],[1.35,.2,1.35],[Math.PI/2,0,0]);
  g.add(CYL20,col(0xffffff),[0,3.6,.06],[.9,.2,.9],[Math.PI/2,0,0]);g.add(CYL20,col(0xd62828),[0,3.6,.09],[.45,.2,.45],[Math.PI/2,0,0])}),
 tballoon:()=>build(g=>{g.add(SPH,col(0xd62828),[0,0,0],[1.6,1.9,1.6]);g.add(CYL,col(0xffffff),[0,0,0],[1.62,.5,1.62]);g.add(BOX,col(0xdddddd),[0,-3,0],[.05,2.6,.05])}),
 crate:()=>build(g=>{g.add(BOX,col(0xc08a54),[0,1.1,0],[2.2,2.2,2.2],0,{t:T.wood,r:1.1});for(const s of [-1,1]){g.add(BOX,col(0x7a5230),[0,1.1,s*1.12],[2.3,.35,.05]);g.add(BOX,col(0x7a5230),[s*1.12,1.1,0],[.05,.35,2.3])}g.add(BOX,col(0x7a5230),[0,2.22,0],[2.3,.05,.35])}),
 puppy:()=>build(g=>{g.add(BOX,col(0xb07a44),[0,.5,0],[2.4,1,1.8],0,{t:T.wood,r:1});g.add(TOR,col(0x8a5a33),[0,1.0,0],[1,1,1]);g.add(SPH,col(0xf4e7d3),[0,1.4,0],[.65,.55,.8]);g.add(SPH,col(0xf4e7d3),[0,2.0,.55],[.5,.48,.5]);
  g.add(SPH,col(0x8a5a33),[.38,2.2,.5],[.16,.38,.12]);g.add(SPH,col(0x8a5a33),[-.38,2.2,.5],[.16,.38,.12]);g.add(SPH,col(0x14202a),[0,1.95,1.02],[.1,.08,.08]);
  g.add(SPH,col(0x14202a),[.17,2.12,.96],[.06,.06,.04]);g.add(SPH,col(0x14202a),[-.17,2.12,.96],[.06,.06,.04])}),
 flag:()=>build(g=>{g.add(CYL7,col(0xc0c7cf),[0,5,0],[.18,10,.18]);g.add(BOX,col(0xffc93c,.5),[1.7,8.9,0],[3.2,2,.1])}),
 star:()=>build(g=>{g.add(OCT,col(0xffe066,.95),Z3,[1.6,1.6,.5]);g.add(OCT,col(0xffe066,.95),Z3,[1.1,2.2,.5],[0,0,Math.PI/4])}),
 gate:hex=>build(g=>g.add(TOR,col(hex,.6),Z3,[7,7,7])),
 buoy:()=>build(g=>{g.add(CONE,col(0xd62828),[0,1.6,0],[1.4,3.2,1.4]);g.add(CYL,col(0xffffff),[0,1.4,0],[1.1,.6,1.1]);g.add(SPHL,col(0xffd166,1),[0,3.4,0],[.45,.45,.45])}),
 chest:()=>build(g=>{g.add(BOX,col(0x9b6b43),[0,.6,0],[2.4,1.2,1.6],0,{t:T.wood,r:1.2});g.add(CYL,col(0x9b6b43),[0,1.2,0],[.8,2.4,.8],[0,0,Math.PI/2],{t:T.wood,r:1.2});g.add(BOX,col(0xffc93c,.4),[0,.9,.82],[.4,.5,.06]);
  for(const s of [-1,1])g.add(BOX,col(0xffc93c,.3),[s*.9,.9,0],[.15,1.6,1.65])}),
 zone:hex=>build(g=>g.add(TORZ,col(hex,.9),Z3,O3,[Math.PI/2,0,0])),
 pillar:hex=>build(g=>g.add(cylP(1,1,16),col(hex,.9),Z3,O3))};
const MK={};function M(k,a){const key=k+(a||'');return MK[key]||(MK[key]=mk[k](a))}
function spawn(a,meshKey,arg,x,y,z,ry){const n=addRoot(node(M(meshKey,arg)));n.p=[x,y,z];n.r=[0,ry||0,0];a.nodes.push(n);return n}
function zone(a,x,y,z,r,hex){const n=spawn(a,'zone',hex||0xffd166,x,y+.4,z);n.s=[r,r,r];const pl=addRoot(node(M('pillar',hex||0xffd166)));pl.p=[x,y+20,z];pl.s=[r*.35,40,r*.35];pl.alpha=.22;a.nodes.push(pl);return n}
const MISSIONS=(()=>{
 // ---------- little helpers so every mission reads simply ----------
 const sm=(a,mesh,x,y,z,ry)=>{const n=addRoot(node(mesh));n.p=[x,y,z];n.r=[0,ry||0,0];a.nodes.push(n);return n};
 const FACT=(t)=>banner('Did you know?',t,'',8);
 const gnd=(x,z)=>Math.max(groundAt(x,z,999),0);
 const RINGM={};const ringM=(hex,r)=>RINGM[hex+'_'+r]||(RINGM[hex+'_'+r]=build(g=>{g.add(TOR,col(hex,.7),Z3,[r,r,r]);g.add(TOR,col(0xffffff,.9),Z3,[r*1.04,r*1.04,r*.5])}));
 const gatesStart=(a,pts,hex,r,from)=>{a.g=pts.map(([x,y,z],i)=>{const pr=i?pts[i-1]:from||[a.bx,y,a.bz];return{x,y,z,n:sm(a,ringM(hex,r||7),x,y,z,Math.atan2(x-pr[0],z-pr[2]))}});a.i=0;a.gr=(r||7)+1.5};
 const gatesTick=(a,form)=>{const g=a.g[a.i];if(!g)return'win';g.n.s=[1.12+.06*Math.sin(time*6),1.12+.06*Math.sin(time*6),1.12];for(let k=a.i+1;k<a.g.length;k++)a.g[k].n.s=[.8,.8,.8];
  if((form==null||P.mode===form)&&Math.hypot(P.x-g.x,P.y+1.3-g.y,P.z-g.z)<a.gr){g.n.vis=false;a.i++;SFX.ring();emit(g.x,g.y,g.z,30,SPARK,10,.6,.6,2);if(a.i>=a.g.length)return'win'}return null};
 const gatesGoal=a=>{const g=a.g[a.i];return g&&[g.x,g.y,g.z]},gatesStat=(a,w)=>`${w} ${Math.min(a.i+1,a.g.length)} of ${a.g.length}`;
 const itemsStart=(a,list)=>{a.it=list.map(o=>Object.assign({got:false,n:sm(a,o.mesh,o.x,o.y,o.z,o.ry||0)},o))};
 const itemsTick=(a,dt)=>{for(const o of a.it){if(o.got)continue;if(o.spin!==0)o.n.r[1]+=dt*(o.spin||1.6);if(o.bob)o.n.p[1]=o.y+Math.sin(time*2+o.x)*.35;
   const ok=o.form==null||(Array.isArray(o.form)?o.form.includes(P.mode):P.mode===o.form);
   if(ok&&Math.hypot(P.x-o.x,(P.y+1.2)-o.y,P.z-o.z)<(o.r||4.5)){o.got=true;o.n.vis=false;SFX.core();emit(o.x,o.y+1,o.z,30,GOLD,8,.6,.7,4);if(o.fact)FACT(o.fact);else if(o.msg)toast(o.msg,2.2);o.cb&&o.cb(o)}}
  return a.it.every(o=>o.got)?'win':null};
 const itemsGoal=a=>{let b=null,bd=1e9;for(const o of a.it)if(!o.got){const d=dist2(o.x,o.z,P.x,P.z);if(d<bd){bd=d;b=o}}return b&&[b.x,b.y+2,b.z]};
 const itemsStat=(a,w)=>`${w} ${a.it.filter(o=>o.got).length} of ${a.it.length}`;
 const sprayStart=(a,list,need)=>{a.sp=list.map(o=>{const q=Object.assign({prog:0,done:false,need,r:o.r||4.5,rate:o.rate||.03},o);SPRAY.push(q);a.spr=(a.spr||[]).concat([q]);return q})};
 const sprayStat=(a,w)=>`${w} ${a.sp.filter(q=>q.done).length} of ${a.sp.length}`;
 const sprayGoal=a=>{const q=a.sp.find(q=>!q.done);return q&&[q.x,q.y+3,q.z]};
 const equip=(ck,msg)=>{if(P.mode!==0)transform(0,true);P.cannon=true;P.cannonT=1;S.cannon=ck;actUI();selOpen('cannon');toast(msg,4.5)};
 const lift=(a,x,z,mesh,h)=>{const y=H(x,z)>0?groundAt(x,z,999):H(x,z);const l={x,y,z,vy:0,h:h||2.2,n:sm(a,mesh,x,y,z),carried:false,done:false};lifts.push(l);a.l.push(l);return l};
 const beachRing=(n,a0,a1)=>{const out=[];for(let i=0;i<n;i++){const ang=a0+(a1-a0)*i/Math.max(1,n-1);let last=null;for(let r=150;r<360;r+=2){const x=Math.sin(ang)*r,z=Math.cos(ang)*r,h=H(x,z);if(h>1.2&&h<5&&groundAt(x,z,99)<h+.3)last=[x,z];if(h<0)break}if(last)out.push(last)}return out};
 const waterPts=(pts)=>pts.map(([x,z])=>{let X=x,Z=z;for(let k=0;k<40&&H(X,Z)>-3;k++){const l=Math.hypot(X,Z)||1;X+=X/l*6;Z+=Z/l*6}return[X,Z]});
 // ---------- meshes made just for missions ----------
 const MM={
  crate:M('crate'),star:M('star'),flag:M('flag'),
  pizza:build(g=>{g.add(BOX,col(0xf4ead6),[0,.25,0],[2,.5,2],0,{t:T.panel,r:2});g.add(CYL20,col(0xd62828,.4),[0,.52,0],[.7,.04,.7]);g.add(BOX,col(0xd62828),[0,.53,-.55],[1.2,.03,.25])}),
  door:build(g=>{g.add(TORZ,col(0xffd166,.9),Z3,O3,[Math.PI/2,0,0])}),
  trash:build(g=>{g.add(SPHM,col(0x2b2f36),[0,.55,0],[1,.85,1],0,{r:.6});g.add(CONE7,col(0x2b2f36),[0,1.35,0],[.35,.45,.35]);g.add(TOR,col(0xffd166),[0,1.25,0],[.4,.4,.4],[Math.PI/2,0,0])}),
  gear:build(g=>{g.add(CYL20,col(0xc0c7cf),Z3,[1.1,.35,1.1],[Math.PI/2,0,0],{t:T.metal,r:1});for(let i=0;i<10;i++){const a=i/10*Math.PI*2;g.add(BOX,col(0xc0c7cf),[Math.cos(a)*1.2,Math.sin(a)*1.2,0],[.35,.35,.35],[0,0,a],{t:T.metal,r:1})}g.add(CYL20,col(0x6b7280),Z3,[.35,.4,.35],[Math.PI/2,0,0])}),
  piston:build(g=>{g.add(CYL20,col(0xd9dde2),[0,.4,0],[.8,.8,.8],0,{t:T.metal,r:1});for(const y of [.6,.75,.9])g.add(CYL20,col(0x6b7280),[0,y,0],[.82,.04,.82]);g.add(BOX,col(0x9aa3ad),[0,-.5,0],[.25,1.2,.25])}),
  tire:build(g=>{g.add(TOR,col(0x1b1d21),Z3,[1.1,1.1,1.6]);g.add(CYL20,col(0xc0c7cf),Z3,[.6,.3,.6],[Math.PI/2,0,0],{t:T.metal,r:1})}),
  battery:build(g=>{g.add(BOX,col(0x23262b),[0,.6,0],[1.6,1.2,1],0,{r:1});g.add(BOX,col(0xd62828),[-.45,1.3,0],[.3,.25,.3]);g.add(BOX,col(0x1d4ed8),[.45,1.3,0],[.3,.25,.3]);g.add(BOX,col(0xffd166),[0,.7,.51],[1,.4,.02])}),
  eye:build(g=>{g.add(SPHM,col(0x23262b),Z3,[1,1,1]);g.add(SPHM,col(0x67b7ff,1),[0,0,.75],[.55,.55,.35]);g.add(TOR,col(0xc0c7cf),[0,0,.7],[.75,.75,.5])}),
  motor:build(g=>{g.add(CYL20,col(0xb87333),Z3,[.9,1.6,.9],[0,0,Math.PI/2],{t:T.metal,r:1});g.add(CYL20,col(0x9aa3ad),[1.1,0,0],[.15,.8,.15],[0,0,Math.PI/2])}),
  flower:build(g=>{g.add(CYL20,col(0x6b4a2e),[0,.25,0],[1.6,.5,1.6],0,{t:T.dirt,r:2});g.add(CYL7,col(0x5a8f3a),[0,.9,0],[.06,1,.06])}),
  bloom:build(g=>{for(let i=0;i<7;i++){const a=i/7*Math.PI*2,c=[0xff5d8f,0xffd166,0xff7a1a,0xb47aff][i%4];g.add(CYL7,col(0x4f8f36),[Math.cos(a)*.8,.8,Math.sin(a)*.8],[.05,.9,.05]);g.add(SPHM,col(c),[Math.cos(a)*.8,1.35,Math.sin(a)*.8],[.32,.2,.32]);g.add(SPHL,col(0xffe066),[Math.cos(a)*.8,1.42,Math.sin(a)*.8],[.12,.1,.12])}}),
  torch:build(g=>{g.add(CYL7,col(0x7a5230),[0,1.6,0],[.14,3.2,.14],0,{t:T.wood,r:1});g.add(CONE7,col(0x9a6a3a),[0,3.35,0],[.42,.5,.42],[Math.PI,0,0],{t:T.wood,r:1})}),
  meteor:build(g=>{g.add(CROWN[2],col(0x5a4a44),Z3,[2.2,2,2.2],0,{t:T.concrete,r:2});g.add(SPHM,col(0xff7a1a,1),[0,-.6,0],[1.6,1.2,1.6])}),
  fact:build(g=>{g.add(OCT,col(0x67b7ff,1),Z3,[1.2,1.6,1.2]);g.add(TOR,col(0xffffff,.8),Z3,[1.8,1.8,1.8],[Math.PI/2,0,0])}),
  check:build(g=>{g.add(TORZ,col(0xffd166,.9),Z3,O3,[Math.PI/2,0,0])}),
  firework:build(g=>{g.add(CYL7,col(0xd62828),[0,.8,0],[.3,1.6,.3]);g.add(CONE7,col(0xffd166),[0,1.9,0],[.32,.6,.32])})};
 const carMesh=(paint)=>build(g=>{const r=realCarGeo(g,'sedan',paint);for(const[x,z,rr]of r.wheels){g.add(CYL20,col(0x16181b),[x,rr,z],[rr,.34,rr],[0,0,Math.PI/2]);g.add(CYL20,col(0xc0c7cf),[x*1.04,rr,z],[rr*.55,.36,rr*.55],[0,0,Math.PI/2],{t:T.metal,r:1})}});
 const RED_CAR=carMesh(0xc81e1e),BLUE_CAR=carMesh(0x2563eb);
 const fireFX=(q,x,y,z,k)=>{if(q.done||Math.random()>.85)return;const s=1-q.prog;emit(x+(Math.random()-.5)*2.4*k,y+.8,z+(Math.random()-.5)*3*k,2,FLAME,3*s+1,(.9+s)*k,.7,-4,4*s+1);if(Math.random()<.4)emit(x,y+2.5,z,1,SMOKE,2,1.6*k*s+.4,1.6,-3,3)};
 const DONE=id=>!!S.mdone[id];

 return [
 // ===== Tutorial: five quick ones =====
 {id:'t1',grp:'t',form:0,name:'Robot Moves',desc:'Walk to the two glowing circles, then jump up onto the crate.',xp:100,coins:50,
  start(a){a.s=0;a.z=[[0,38],[-24,50]].map(([x,z])=>[x,gnd(x,z),z]);a.zn=zone(a,a.z[0][0],a.z[0][1],a.z[0][2],3.5);const cx=-46,cz=50,cy=gnd(cx,cz);a.c=[cx,cy+2.2,cz];sm(a,MM.crate,cx,cy,cz);a.boxes=[addBox(cx,cz,2.2,2.2,cy+2.2,cy)];
   toast(touchUI()?'Use the joystick to walk. The blue button jumps!':'Walk with W A S D. Space jumps!',5)},
  tick(a){if(a.s<2){const z=a.z[a.s];if(dist2(P.x,P.z,z[0],z[2])<3.6){a.s++;SFX.ring();if(a.s<2){a.zn.p=[a.z[1][0],a.z[1][1]+.4,a.z[1][2]]}else{a.zn.vis=false;toast('Now jump up onto the crate!',3)}}}
   else if(dist2(P.x,P.z,a.c[0],a.c[2])<1.8&&P.y>a.c[1]-.4)return'win';return null},
  goal(a){return a.s<2?[a.z[a.s][0],a.z[a.s][1]+2,a.z[a.s][2]]:[a.c[0],a.c[1]+1,a.c[2]]},status(a){return a.s<2?`Circle ${a.s+1} of 2`:'Jump onto the crate'},
  learned:'You can walk and jump!'},
 {id:'t2',grp:'t',form:1,name:'First Drive',desc:'Turn into the car and drive through 5 green gates on the road.',xp:100,coins:50,
  start(a){gatesStart(a,[[50,ROADY+5,100],[0,ROADY+5,100],[-50,ROADY+5,100],[-100,ROADY+5,70],[-100,ROADY+5,20]],0x2fb36a,6.5);toast(touchUI()?'Push the joystick up to drive.':'W drives forward, A and D steer.',4)},
  tick(a){return gatesTick(a,1)},goal:gatesGoal,status(a){return gatesStat(a,'Gate')},learned:'You can drive!'},
 {id:'t3',grp:'t',form:2,name:'Helicopter Hop',desc:'Fly the helicopter up and land on the roof of the tallest tower.',xp:100,coins:60,
  start(a){a.z=[-31,towerTop,31];zone(a,a.z[0],a.z[1],a.z[2],6,0x2fb36a);toast(touchUI()?'Hold the blue button to fly up.':'Hold Space to fly up, Shift to go down.',4.5)},
  tick(a){return dist2(P.x,P.z,a.z[0],a.z[2])<6&&Math.abs(P.y-a.z[1])<1.6&&P.vy<=.5?'win':null},
  goal(a){return[a.z[0],a.z[1]+3,a.z[2]]},status(){return'Land on the tower roof'},learned:'You can fly the helicopter!'},
 {id:'t4',grp:'t',form:3,name:'Sky Rings',desc:'Take off in the plane and fly through all the air rings.',xp:100,coins:80,
  start(a){const r=rings.slice();let k=0,bd=1e9;r.forEach((q,i)=>{const d=dist2(q.x,q.z,a.bx,a.bz);if(d<bd){bd=d;k=i}});const ord=r.slice(k).concat(r.slice(0,k));
   gatesStart(a,ord.map(q=>[q.x,q.y,q.z]),0x3b82f6,7.5);a.gr=10;toast(touchUI()?'Push up to dive, pull back to climb.':'W dives, S climbs, A and D turn.',4.5)},
  tick(a){return gatesTick(a,3)},goal:gatesGoal,status(a){return gatesStat(a,'Ring')},learned:'You can fly the plane!'},
 {id:'t5',grp:'t',form:4,name:'Water Rings',desc:'Turn into the boat and sail through the rings floating on the water.',xp:100,coins:80,
  start(a){const pts=waterPts([[40,372],[110,394],[180,404],[240,430],[170,462],[90,448],[20,420]]);gatesStart(a,pts.map(([x,z])=>[x,1.2,z]),0x22d3ee,5.5);a.gr=8;
   for(const g of a.g){g.y=.6;g.n.p[1]=.6}},
  tick(a){return gatesTick(a,4)},goal:gatesGoal,status(a){return gatesStat(a,'Water ring')},learned:'You can sail the boat!'},
 // ===== First jobs =====
 {id:'f1',grp:'c',form:0,name:'Car on Fire!',desc:'A parked car is on fire. Spray it with your Water Cannon until the fire is out.',xp:100,coins:150,
  start(a){const x=50,z=-75,y=ROADY;a.c=[x,y,z];sm(a,RED_CAR,x,y,z,0);sprayStart(a,[{x,y:y+1.2,z,r:5,rate:.012}],'water');
   a.sp[0].onDone=()=>{SFX.win();emit(x,y+2,z,40,[[.95,.95,.98],[.8,.85,.9]],6,1.4,1.6,-3,6)};equip('water',touchUI()?'Your Water Cannon is ready! Hold Fire to spray.':'Your Water Cannon is ready! Hold F to spray.')},
  tick(a){const q=a.sp[0];fireFX(q,a.c[0],a.c[1],a.c[2],1.2);return q.done?'win':null},goal(a){return[a.c[0],a.c[1]+3,a.c[2]]},status(a){return`Fire out ${Math.round(a.sp[0].prog*100)}%`},
  fact:'Firefighters put out fires by cooling them down with water. If you ever see smoke or fire, tell a grown-up right away!'},
 {id:'k1',grp:'c',form:2,name:'Mountain Car Rescue',desc:'A car is stuck on top of the mountain! Hook it with the helicopter and bring it down to the green circle in town.',xp:100,coins:200,
  start(a){const x=MOUNT[0]+7,z=MOUNT[1]+5;a.car=lift(a,x,z,BLUE_CAR,1.8);a.z=[-75,ROADY,0];zone(a,-75,ROADY,0,10,0x2fb36a);toast(touchUI()?'Fly over the car and tap Hook!':'Fly over the car and press F to hook it.',4.5)},
  tick(a){const l=a.car;if(!l.carried&&l.ground&&dist2(l.x,l.z,a.z[0],a.z[2])<11&&l.y<12)return'win'},
  goal(a){return P.carry?[a.z[0],a.z[1]+3,a.z[2]]:[a.car.x,a.car.y+3,a.car.z]},status(){return P.carry?'Bring the car to town':'Find the car on the mountain'}},
 // ===== Twenty adventures =====
 {id:'m1',grp:'m',form:1,name:'Pizza Delivery',desc:'Pick up the hot pizzas, then drive them to the 3 houses with glowing doors.',xp:100,coins:150,
  start(a){a.s=0;a.pk=[90,ROADY,-50];a.pz=sm(a,MM.pizza,90,ROADY+.2,-50);a.d=[[-9,-158],[9,-182],[-9,-230]].map(([x,z])=>({x,z,y:ROADY,got:false,n:sm(a,MM.door,x,ROADY+.3,z)}));for(const d of a.d)d.n.s=[3.5,3.5,3.5]},
  tick(a){if(a.s===0){a.pz.r[1]+=.03;if(dist2(P.x,P.z,a.pk[0],a.pk[2])<5){a.s=1;a.pz.vis=false;SFX.core();toast('Pizzas loaded! Deliver them while they are hot.',3)}return null}
   for(const d of a.d)if(!d.got&&dist2(P.x,P.z,d.x,d.z)<5.5){d.got=true;d.n.vis=false;SFX.coin();addCoins(10);toast('Pizza delivered! +10 coins',2)}return a.d.every(d=>d.got)?'win':null},
  goal(a){if(a.s===0)return[a.pk[0],a.pk[1]+2,a.pk[2]];const d=a.d.find(d=>!d.got);return d&&[d.x,d.y+2,d.z]},status(a){return a.s===0?'Pick up the pizzas':`Houses ${a.d.filter(d=>d.got).length} of 3`}},
 {id:'m2',grp:'m',form:3,name:'Balloon Pop',desc:'Fly the plane and pop all 8 red balloons with your guns.',xp:100,coins:180,
  start(a){a.b=[];for(let i=0;i<8;i++){const ang=i/8*Math.PI*2,x=170+Math.cos(ang)*55,z=60+Math.sin(ang)*55,y=34+(i%3)*9;const n=sm(a,M('tballoon'),x,y,z);
   const t={x,y,z,r:2.8,alive:true,n,bob:i};t.die=()=>{n.vis=false;emit(x,y,z,30,[[1,.2,.2],[1,1,1]],10,.6,.6,6);SFX.pop()};targets.push(t);a.tg.push(t);a.b.push(t)}},
  tick(a){for(const t of a.b)if(t.alive)t.n.p[1]=t.y+Math.sin(time*1.5+t.bob)*.8;return a.b.every(t=>!t.alive)?'win':null},
  goal(a){const t=a.b.find(t=>t.alive);return t&&[t.x,t.y,t.z]},status(a){return`Balloons ${a.b.filter(t=>!t.alive).length} of 8`}},
 {id:'m3',grp:'m',form:0,name:'How Robots Work',desc:'Walk around Robot HQ and find the 3 glowing robot parts.',xp:100,coins:200,
  start(a){itemsStart(a,[{x:-805,z:172,mesh:MM.eye,fact:'Robots “see” with cameras and sensors, a bit like eyes. Some robots can even see in the dark!'},
   {x:-745,z:172,mesh:MM.motor,fact:'Motors turn electricity into movement. They spin wheels and move robot arms and legs.'},
   {x:-685,z:172,mesh:MM.battery,fact:'Batteries store energy, so robots can work without being plugged into the wall.'}].map(o=>Object.assign(o,{y:gnd(o.x,o.z)+1.6,form:0,bob:true})))},
  tick(a,dt){return itemsTick(a,dt)},goal:itemsGoal,status(a){return itemsStat(a,'Robot parts')},
  fact:'Real robots explore other planets! A robot rover called Perseverance has been driving around on Mars since 2021.'},
 {id:'m4',grp:'m',form:4,name:'Ocean Cleanup',desc:'Sail around and scoop up the 6 bags of trash floating in the sea.',xp:100,coins:200,
  start(a){const pts=waterPts([[-360,180],[-430,-60],[-400,-280],[-300,340],[-480,100],[-380,-160]]);const F=['Sea turtles can think plastic bags are jellyfish, which they like to eat. Keeping trash out of the ocean keeps them safe.',null,'The ocean covers about 71% of our whole planet!',null,null,'Trash that blows into rivers often ends up in the ocean, so even throwing trash away on land helps the sea.'];
   itemsStart(a,pts.map(([x,z],i)=>({x,y:.3,z,mesh:MM.trash,r:6,form:4,bob:true,spin:.4,fact:F[i],msg:F[i]?null:'Got it! Into the recycling.'})))},
  tick(a,dt){return itemsTick(a,dt)},goal:itemsGoal,status(a){return itemsStat(a,'Trash bags')}},
 {id:'m5',grp:'m',form:1,name:'Touchdown Run',desc:'Drive into the football stadium through the gates and score a touchdown!',xp:100,coins:180,time:90,
  start(a){gatesStart(a,[[-180,ROADY+5,-40],[-180,ROADY+5,-98],[-228,ROADY+5,-130],[-228,ROADY+5,-88],[-228,ROADY+5,-50],[-228,ROADY+5,-28]],0x1d4ed8,7)},
  tick(a){const r=gatesTick(a,1);if(r==='win'){for(let i=0;i<6;i++)setTimeout(()=>emit(STAD[0]+(Math.random()-.5)*40,30,STAD[1]+(Math.random()-.5)*60,60,CONF,16,.8,2,6,8),i*220)}return r},
  goal:gatesGoal,status(a){return gatesStat(a,'Gate')}},
 {id:'m6',grp:'m',form:1,name:'Engine Parts',desc:'Drive around town and pick up the 4 car parts.',xp:100,coins:200,
  start(a){itemsStart(a,[{x:100,z:-75,mesh:MM.tire,fact:'Tires grip the road, so a car can speed up, turn and stop safely.'},{x:-50,z:-100,mesh:MM.piston,fact:'Inside an engine, pistons zoom up and down thousands of times every minute to make the car go.'},
   {x:-100,z:25,mesh:MM.gear,fact:'Gears trade speed for strength. Small gears spin fast, and big gears push hard.'},{x:50,z:100,mesh:MM.battery,fact:'The car battery powers the starter that gets the engine running.'}].map(o=>Object.assign(o,{y:ROADY+1.6,form:1,r:5})))},
  tick(a,dt){return itemsTick(a,dt)},goal:itemsGoal,status(a){return itemsStat(a,'Parts')}},
 {id:'m7',grp:'m',form:0,name:'Water the Garden',desc:'The park plants are thirsty! Spray them with your Water Cannon until they bloom.',xp:100,coins:150,
  start(a){const pts=[[10,-10],[40,-10],[10,-40],[40,-40],[44,-25]];a.f=pts.map(([x,z])=>{const y=gnd(x,z);return{x,y,z,n:sm(a,MM.flower,x,y,z),b:null}});
   sprayStart(a,a.f.map(f=>({x:f.x,y:f.y+.6,z:f.z,r:3.6,rate:.05})),'water');a.sp.forEach((q,i)=>q.onDone=()=>{const f=a.f[i];f.b=sm(a,MM.bloom,f.x,f.y+.3,f.z);f.b.s=[.2,.2,.2];SFX.ring()});
   equip('water',touchUI()?'Water Cannon ready! Hold Fire to spray the plants.':'Water Cannon ready! Hold F to spray the plants.')},
  tick(a,dt){for(const f of a.f)if(f.b&&f.b.s[0]<1){const k=Math.min(1,f.b.s[0]+dt*1.5);f.b.s=[k,k,k]}return a.sp.every(q=>q.done)?'win':null},goal:sprayGoal,status(a){return sprayStat(a,'Plants')},
  fact:'Plants drink water through their roots and use sunlight to make their own food. Trees also make the oxygen we breathe!'},
 {id:'m8',grp:'m',form:0,name:'Rocket to Space',desc:'Go to the rocket pad at Robot HQ and blast off to the space station.',xp:100,coins:250,
  start(a){a.v=S.spaceVisits||0},tick(a){return(S.spaceVisits||0)>a.v||SPACE.on?'win':null},goal(){return[PAD[0],PAD[1]+4,PAD[2]]},status(){return SPACE.on?'You made it!':'Get to the rocket'},
  fact:'The real International Space Station zooms around the Earth about 16 times every day. Astronauts up there see about 16 sunrises a day!'},
 {id:'m9',grp:'m',form:4,name:'Shark Watch',desc:'Sail out and get close to 3 sharks so the scientists can count them. Don’t worry, the boat is safe!',xp:100,coins:180,
  start(a){a.seen=new Set()},
  tick(a){for(const k of SHARKS){if(!k.alive||a.seen.has(k))continue;if(dist2(P.x,P.z,k.x,k.z)<28){a.seen.add(k);SFX.ring();if(a.seen.size===1)FACT('Sharks have been swimming in the oceans for more than 400 million years. That’s older than the dinosaurs!');else if(a.seen.size===2)FACT('Sharks never run out of teeth. When one falls out, a new one moves up to take its place.');else toast('Shark counted!',2)}}
   return a.seen.size>=3?'win':null},
  goal(a){let b=null,bd=1e9;for(const k of SHARKS){if(!k.alive||a.seen.has(k))continue;const d=dist2(P.x,P.z,k.x,k.z);if(d<bd){bd=d;b=k}}return b&&[b.x,2,b.z]},status(a){return`Sharks counted ${a.seen.size} of 3`}},
 {id:'m10',grp:'m',form:2,name:'Sky Crates',desc:'Hook 3 crates from the airport and drop them on the pad on top of the tallest tower.',xp:100,coins:200,
  start(a){a.z=[-31,towerTop,31];zone(a,a.z[0],a.z[1],a.z[2],5.5);a.c=[[30,166],[42,176],[54,166]].map(([x,z])=>lift(a,x,z,MM.crate))},
  tick(a){for(const l of a.c)if(!l.done&&!l.carried&&l.ground&&dist2(l.x,l.z,a.z[0],a.z[2])<7&&Math.abs(l.y-a.z[1])<2){l.done=true;l.n.vis=false;SFX.core();emit(l.x,l.y+1,l.z,40,GOLD,8,.6,.8,4);toast('Crate delivered!',1.6)}
   return a.c.every(l=>l.done)?'win':null},
  goal(a){if(P.carry)return[a.z[0],a.z[1]+2,a.z[2]];const l=a.c.find(l=>!l.done);return l&&[l.x,l.y+3,l.z]},status(a){return`Crates ${a.c.filter(l=>l.done).length} of 3`}},
 {id:'m11',grp:'m',form:3,name:'Volcano Science',desc:'Fly the plane around the volcano through the 3 science rings.',xp:100,coins:220,
  start(a){const V=VOLC,y=VOL.rimY+30;gatesStart(a,[[V[0]+130,y,V[1]-70],[V[0]-20,y+10,V[1]-140],[V[0]-140,y,V[1]+20]],0xff7a1a,9);a.gr=12;a.fi=0},
  tick(a){const before=a.i,r=gatesTick(a,3);if(a.i>before){const F=['Lava can be hotter than 1,000 °C (that’s about 1,800 °F). That’s hot enough to melt rock!','Volcanoes can build brand-new land. The Hawaiian Islands were made by volcanoes!','Volcano ash is made of tiny bits of rock and glass, not soft ash like a campfire.'];FACT(F[before])}return r},
  goal:gatesGoal,status(a){return gatesStat(a,'Science ring')}},
 {id:'m12',grp:'m',form:2,name:'Puppy Rescue',desc:'A puppy is stuck on the mountain! Hook the basket and carry it to the park fountain.',xp:100,coins:220,
  start(a){a.p=lift(a,-175,-225,M('puppy'),2.4);a.z=[25,WALK,-25];zone(a,25,WALK,-25,9,0x2fb36a)},
  tick(a){const p=a.p;if(!p.carried&&p.ground&&dist2(p.x,p.z,a.z[0],a.z[2])<11&&p.y<9)return'win'},
  goal(a){return P.carry?[a.z[0],a.z[1]+3,a.z[2]]:[a.p.x,a.p.y+3,a.p.z]},status(){return P.carry?'Take the puppy to the park':'Find the puppy'}},
 {id:'m13',grp:'m',form:0,name:'Beach Party Torches',desc:'Light the 4 beach torches with your Fire Cannon for the big party.',xp:100,coins:180,
  start(a){let pts=beachRing(4,-.32,.32);if(pts.length<4)pts=[[-30,276],[-10,280],[10,280],[30,276]];a.t=pts.map(([x,z])=>{const y=gnd(x,z);return{x,y,z,n:sm(a,MM.torch,x,y,z),lit:false}});
   sprayStart(a,a.t.map(t=>({x:t.x,y:t.y+3.3,z:t.z,r:2.8,rate:.12})),'flame');a.sp.forEach((q,i)=>q.onDone=()=>{a.t[i].lit=true;SFX.ring()});
   equip('fire',touchUI()?'Fire Cannon ready! Aim at the torch tops and hold Fire.':'Fire Cannon ready! Aim at the torch tops and hold F.')},
  tick(a){for(const t of a.t)if(t.lit&&Math.random()<.7)emit(t.x,t.y+3.6,t.z,1,FLAME,2,.6,.5,-4,3);return a.t.every(t=>t.lit)?'win':null},goal:sprayGoal,status(a){return sprayStat(a,'Torches')},
  fact:'Real fire is only for grown-ups! Robots like Bolt are built to handle heat safely.'},
 {id:'m14',grp:'m',form:0,name:'Meteor Shower',desc:'Space rocks are falling! Blast 6 of them with your Missile Cannon before they land.',xp:100,coins:220,
  start(a){a.hit=0;a.mt=[];a.sp=0;a.fact=false;equip('missile',touchUI()?'Missile Cannon ready! Tap Fire, the missiles find the rocks.':'Missile Cannon ready! Press F, the missiles find the rocks.')},
  tick(a,dt){a.sp-=dt;if(a.sp<=0&&a.mt.filter(m=>m.alive).length<3&&a.hit+a.mt.filter(m=>m.alive).length<6){a.sp=2.2;const x=-50+(Math.random()-.5)*70,z=-25+(Math.random()-.5)*70,y=110;
    const n=sm(a,MM.meteor,x,y,z);const t={x,y,z,r:3.6,alive:true,hp:1,n,vy:-7};t.die=()=>{n.vis=false;emit(t.x,t.y,t.z,40,BOOM,14,1,1,3);a.hit++;if(!a.fact){a.fact=true;FACT('A shooting star is really a tiny space rock burning up high in the sky. Most are smaller than a grain of sand!')}};targets.push(t);a.tg.push(t);a.mt.push(t)}
   for(const t of a.mt){if(!t.alive)continue;t.y+=t.vy*dt;t.n.p=[t.x,t.y,t.z];t.n.r[0]+=dt;if(Math.random()<.6)emit(t.x,t.y+2,t.z,1,FLAME,2,1,.6,-2,2);
    const g=gnd(t.x,t.z);if(t.y<=g+1){t.alive=false;t.n.vis=false;explode(t.x,g+1,t.z,true);digAt(t.x,t.z,5,2);flushDestruction();toast('One landed! Keep going.',1.6)}}
   return a.hit>=6?'win':null},
  goal(a){const t=a.mt.find(t=>t.alive);return t?[t.x,t.y,t.z]:[-50,40,-25]},status(a){return`Meteors ${a.hit} of 6`}},
 {id:'m15',grp:'m',form:5,anim:'cheetah',name:'Cheetah Dash',desc:'Turn into the Robo-Cheetah and race through the 6 gates in the fields.',xp:100,coins:200,time:75,
  start(a){gatesStart(a,[[180,0,20],[240,0,20],[255,0,-40],[200,0,-70],[150,0,-35],[165,0,10]].map(([x,_,z])=>[x,gnd(x,z)+3,z]),0xf59e0b,6)},
  tick(a){const r=gatesTick(a,5);return r},goal:gatesGoal,status(a){return gatesStat(a,'Gate')},
  fact:'Real cheetahs are the fastest animals on land. They can run about 70 miles per hour (110 km/h), but only for short sprints!'},
 {id:'m16',grp:'m',form:1,name:'Zoo Tour',desc:'Drive around the zoo and visit 5 of the animal homes.',xp:100,coins:200,
  start(a){const F={lion:'A lion’s roar can be heard up to 5 miles (8 km) away!',elephant:'Elephants use their trunks like a hand, a nose and a straw, all in one.',giraffe:'A giraffe’s long neck has 7 bones, the same number as yours. Each one is just really big!',zebra:'No two zebras have the same stripes, just like no two people have the same fingerprints.',penguin:'Penguins can’t fly in the air, but they “fly” underwater with their flippers.'};
   itemsStart(a,ENCL.filter(e=>F[e.kind]).map(e=>{const x=ZC[0]+(e.cx-ZC[0])*.55,z=ZC[1]+(e.cz-ZC[1])*.55;return{x,y:gnd(x,z)+2,z,mesh:MM.fact,r:7,form:[0,1],fact:F[e.kind],spin:1}}))},
  tick(a,dt){return itemsTick(a,dt)},goal:itemsGoal,status(a){return itemsStat(a,'Animal homes')}},
 {id:'m17',grp:'m',form:4,name:'Lighthouse Keeper',desc:'Sail to the lighthouse island, turn into the robot and walk up to the lighthouse to switch on the light.',xp:100,coins:200,
  start(a){a.z=[ISLET[0],H(ISLET[0],ISLET[1]+12),ISLET[1]+12];zone(a,a.z[0],a.z[1],a.z[2],4,0xffd166)},
  tick(a){if(P.mode===0&&dist2(P.x,P.z,a.z[0],a.z[2])<5&&Math.abs(P.y-a.z[1])<4){lantern.s=[2,2,2];return'win'}return null},
  goal(a){return[a.z[0],a.z[1]+3,a.z[2]]},status(a){return dist2(P.x,P.z,a.z[0],a.z[2])<40?'Walk to the lighthouse door':'Sail to the lighthouse'},
  fact:'Lighthouses flash their own special light pattern so sailors at night can tell exactly where they are.'},
 {id:'m18',grp:'m',form:4,name:'Deep Sea Dive',desc:'Take the boat out, dive down like a submarine (Shift or the Down button) and find the sunken ship.',xp:100,coins:250,
  start(a){},tick(a){return P.sub&&Math.hypot(P.x-WRECK.x,P.y-WRECK.y,P.z-WRECK.z)<18?'win':null},goal(){return[WRECK.x,P.sub?WRECK.y+2:2,WRECK.z]},status(){return P.sub?'Find the sunken ship':'Sail out, then dive down'},
  fact:'The deepest spot in the ocean is the Mariana Trench. It’s almost 7 miles (11 km) deep. Mount Everest could fit inside it!'},
 {id:'m19',grp:'m',form:3,name:'Stunt Show',desc:'Fly the plane through 7 stunt rings over the stadium and the mountain.',xp:100,coins:220,
  start(a){const S0=STAD;gatesStart(a,[[S0[0]+80,70,S0[1]+60],[S0[0]+10,60,S0[1]+20],[S0[0]-30,75,S0[1]-60],[MOUNT[0]+60,150,MOUNT[1]+40],[MOUNT[0]-20,185,MOUNT[1]-30],[MOUNT[0]+40,140,MOUNT[1]-110],[MOUNT[0]+150,90,MOUNT[1]-60]],0xe11d48,9);a.gr=12},
  tick(a){return gatesTick(a,3)},goal:gatesGoal,status(a){return gatesStat(a,'Stunt ring')}},
 {id:'m20',grp:'m',form:1,name:'Victory Parade',desc:'The big finale! Visit 4 places, each in a different shape, then come to the stadium for the parade.',xp:150,coins:500,
  start(a){const Y=YF.c;a.st=[{x:25,y:ROADY,z:0,f:1,n:'Car at the town square'},{x:Y[0]+YF.dir[0]*30,y:Y[1]+25,z:Y[2]+YF.dir[2]*30,f:2,n:'Helicopter at the big Y'},{x:VOLC[0]+80,y:VOL.rimY+40,z:VOLC[1]-60,f:3,n:'Plane over the volcano'},{x:ISLET[0]-40,y:.5,z:ISLET[1]-40,f:4,n:'Boat by the lighthouse'},{x:STAD[0],y:gnd(STAD[0],STAD[1]),z:STAD[1],f:null,n:'Stadium parade'}];
   a.i=0;a.zn=sm(a,MM.check,0,0,0);a.zn.s=[6,6,6];const s=a.st[0];a.zn.p=[s.x,s.y+.4,s.z]},
  tick(a){const s=a.st[a.i];if(!s)return'win';a.zn.r[1]+=.02;const ok=s.f==null||P.mode===s.f;if(ok&&Math.hypot(P.x-s.x,(P.y+1.2)-s.y,P.z-s.z)<(s.f===3?14:8)){a.i++;SFX.ring();emit(s.x,s.y+2,s.z,40,CONF,10,.6,1,4);
    if(a.i>=a.st.length){for(let i=0;i<10;i++)setTimeout(()=>{const x=STAD[0]+(Math.random()-.5)*60,z=STAD[1]+(Math.random()-.5)*90;emit(x,45+Math.random()*20,z,80,[[1,.3,.3],[.3,.6,1],[1,.85,.3],[.6,1,.5]],18,.9,2.2,4,2);SFX.pop()},i*300);return'win'}
    const n=a.st[a.i];a.zn.p=[n.x,n.y+.4,n.z];toast('Next: '+n.n,3)}return null},
  goal(a){const s=a.st[a.i];return s&&[s.x,s.y+2,s.z]},status(a){const s=a.st[a.i];return s?`${a.i+1} of 5: ${s.n}`:'Parade!'}}]})();
const beaconTex={};
function beaconSign(m,done){const k=m.id+(done?'d':'');return beaconTex[k]||(beaconTex[k]=signTex(done?[NAMES[m.form].toUpperCase(),'✓ DONE']:[NAMES[m.form].toUpperCase(),'MISSION'],done?'#2fb36a':FORM_COL[m.form]))}
const bQuad=t=>texMesh(a=>quadUV(a,7,3.5,0,0,0),t);
for(const m of MISSIONS){const[x,z]=BEACONS[m.id];const y=Math.max(groundAt(x,z,99),0);const hex=parseInt(FORM_COL[m.form].slice(1),16);
 const ring=addRoot(node(M('zone',hex)));ring.p=[x,y+.4,z];ring.s=[5,5,5];const pl=addRoot(node(M('pillar',hex)));pl.p=[x,y+25,z];pl.s=[1.6,50,1.6];pl.alpha=.3;
 const sg=addRoot(node(bQuad(beaconSign(m,!!S.mdone[m.id]))));sg.p=[x,y+8,z];sg.bill=true;m.b={x,z,y,ring,pl,sg}}
function refreshBeacon(m){m.b.sg.mesh=bQuad(beaconSign(m,!!S.mdone[m.id]))}
let act=null,nearM=null;
function checkBeacons(){let best=null,bd=1e9;for(const m of MISSIONS){const b=m.b,vis=!act&&mShow(m);b.ring.vis=b.pl.vis=b.sg.vis=vis;if(!vis)continue;
 const d=dist2(P.x,P.z,b.x,b.z);if(d<10&&Math.abs(P.y-b.y)<14&&d<bd){bd=d;best=m}}
 if(best!==nearM){nearM=best;if(best)SFX.hook();showGo()}}
function showGo(){const el=$('mgo');if(!nearM||act||state!=='play'){el.classList.add('hide');return}const m=nearM;
 $('mgoT').textContent=(S.mdone[m.id]?'Play again: ':'')+m.name;$('mgoI').setAttribute('href','#'+FORM_ICON[m.form]);el.style.background=FORM_COL[m.form];el.classList.remove('hide')}
$('mgo').addEventListener('click',()=>{if(nearM&&!act&&state==='play')goMission(nearM)});
function goMission(m){if(m.anim){S.animal=m.anim;buildAnimal()}if(P.mode!==m.form)transform(m.form,true);else if(m.anim)modeUI();startMission(m)}
function startMission(m){clearGPS();REPLAY=null;act={m,t:0,nodes:[],tg:[],l:[],bx:m.b.x,bz:m.b.z};m.start(act);$('obj').classList.remove('hide');nearM=null;showGo();updObj();SFX.tf();banner(m.name,m.desc+' Follow the yellow arrow!','',4.5)}
function updObj(){if(!act)return;const m=act.m;let s=m.name+' • '+m.status(act);if(m.time)s+=' • '+Math.max(0,Math.ceil(m.time-act.t))+'s';$('objT').textContent=s}
function tickMission(dt){act.t+=dt;const r=act.m.tick(act,dt);if(r==='win')endMission(true);else if(r==='fail'||act&&act.m.time&&act.t>act.m.time)endMission(false);else updObj()}
function endMission(win,quiet){const a=act;if(!a)return;act=null;$('obj').classList.add('hide');
 for(const n of a.nodes)removeRoot(n);for(const t of a.tg){const i=targets.indexOf(t);if(i>=0)targets.splice(i,1)}
 for(const l of a.l){if(P.carry===l){P.carry=null;actUI()}const i=lifts.indexOf(l);if(i>=0)lifts.splice(i,1)}
 for(const b of a.boxes||[]){const i=boxes.indexOf(b);if(i>=0)boxes.splice(i,1)}for(const q of a.spr||[]){const i=SPRAY.indexOf(q);if(i>=0)SPRAY.splice(i,1)}
 nearM=null;if(quiet)return;const m=a.m;const wasOpen=mainOpen();
 if(win){const again=!!S.mdone[m.id];const xp=again?50:m.xp,cn=again?Math.round(m.coins/2):m.coins;S.mdone[m.id]=true;refreshBeacon(m);SFX.win();
  for(let i=0;i<4;i++)setTimeout(()=>emit(P.x,P.y+6,P.z,50,CONF,14,.7,1.8,6,7),i*250);
  const left=MISSIONS.filter(x=>!S.mdone[x.id]).length;banner('Mission complete!',m.name+(m.learned?' • '+m.learned:left?` • ${left} missions left`:' • every mission done!'),rewHTML(xp,cn),4.5);addCoins(cn);
  if(!wasOpen&&mainOpen()){S.xp=Math.max(S.xp+xp,LEVELS[1]);hud();SFX.lvl();banner('Level 2!',UNLOCK_TXT[2],'',7)}else addXP(xp);
  if(m.fact)banner('Did you know?',m.fact,'',8);if(m.grp==='t'&&!again&&tutDone())banner('Tutorial complete!',mainOpen()?'You know every shape now!':'Next: the Car on Fire and Mountain Car Rescue missions open Level 2.','',6);
  save();if(!again)unlockFriendFor(m.id)}
 else{SFX.fail();banner('So close!',(m.time&&a.t>m.time?'Time ran out.':'That didn’t work out.')+' Try again at the beacon.','',4)}}
const arrow=addRoot(node(build(g=>{g.add(BOX,col(0xffd166,.7),[0,0,-.4],[.5,.3,1.6]);g.add(CONE7,col(0xffd166,.7),[0,0,.9],[.9,1.2,.3],[Math.PI/2,0,0])})));arrow.noShadow=true;
function openMissions(){if(state!=='play')return;state='panel';panelKind='missions';releaseAll();showGo();
 $('panelC').innerHTML=`<div class="ph"><h2>Missions and map</h2><div class="pill"><svg><use href="#i-xp"/></svg>Level ${level()}</div><button class="x" id="pX" aria-label="Close">✕</button></div>
 <canvas id="bigmap" width="720" height="720"></canvas>
 ${missionListHTML()}
${friendsHTML()}
 <div class="tiny">Finish the tutorial plus the Car on Fire and Mountain Car Rescue missions to reach Level 2. That opens every island and lets you buy islands.</div>`;
 $('panel').classList.remove('hide');$('pX').addEventListener('click',closePanel);drawBigMap($('bigmap'));bindFriends();document.querySelectorAll('[data-gps]').forEach(b=>b.addEventListener('click',()=>{closePanel();const id=b.dataset.gps;if(S.mdone[id])REPLAY=id;gpsMission(id)}))}

/* =====================================================================
   ANIMATION
   ===================================================================== */
let time=0;
function animate(dt){time+=dt;
 clouds.r[1]+=dt*.004;for(const m of mills)m.r[2]-=dt*1.4;lantern.s[0]=lantern.s[2]=1+.15*Math.sin(time*4);
 globe.r[1]+=dt*.12;ringSpin.r[1]-=dt*.45;coinStatue.r[1]+=dt*.8;for(const p of pads)p.n.r[1]+=dt;
 for(const b of balloons){b.a+=b.sp*dt;b.n.p=[b.cx+Math.cos(b.a)*b.rad,b.h+2*Math.sin(time*.5+b.a*3),b.cz+Math.sin(b.a)*b.rad]}
 for(const c of cores){if(c.got)continue;if(c.balloon){const p=c.balloon.n.p;c.x=p[0];c.y=p[1]-7;c.z=p[2]}c.n.p=[c.x,c.y+Math.sin(time*2+c.id)*.35,c.z];c.n.r[1]=time*1.6+c.id}
 for(const c of coins)if(c.n.vis)c.n.r[1]=time*3+c.x;
 for(const r of rings){if(r.fade>0){r.fade-=dt;const s=Math.max(.01,r.fade/.6);r.n.s=[s*1.4,s*1.4,s*1.4];if(r.fade<=0)r.n.vis=false}else if(!r.got)r.n.r[2]=Math.sin(time+r.id)*.15}
 for(const b of barriers)if(b.n.vis)b.n.alpha=.12+.06*Math.sin(time*2+b.x);
 for(const b of built)if(b.it.t==='fountain')b.n.r[1]+=dt*.5;
 player.p=[P.x,P.y,P.z];player.r=[0,P.yaw,0];
 const t0=P.t0==null?1:P.t0,t=morphForms(F.list,P.mode,P.prev,P.tr,P.x,P.y,P.z,P.mseed||0,S.boatK);P.t0=t;
 const sp=Math.abs(P.spd);
 if(P.mode===0){P.walk+=sp*dt*1.5;const a=P.onG||P.wet?Math.sin(P.walk)*.75*Math.min(1,sp/4):.45;
  F.legL.r[0]=a;F.legR.r[0]=P.onG||P.wet?-a:-.3;F.armL.r[0]=P.wet?Math.sin(time*6)*1.3-1:-a*.8;F.armR.r[0]=P.wet?Math.sin(time*6+Math.PI)*1.3-1:a*.8;
  F.armR.vis=!P.cannon;F.cannon.vis=P.cannon;F.cannon.r[0]+=((P.cannon?-Math.PI/2:0)-F.cannon.r[0])*Math.min(1,dt*12);F.head.p[1]=F.head.by+(P.onG?Math.abs(Math.sin(P.walk))*.06*Math.min(1,sp/4):0)}
 // front wheels point the way the car is turning (steer>0 = turning right = toward -x in model space)
 if(P.mode===1){F.wheels.forEach((w,i)=>{w.r[0]+=P.spd*dt/w.wr;w.r[1]=i<2?-P.steer*.45:0});F.car.r[0]=-P.carPitch;F.car.r[2]=P.steer*Math.min(1,sp/30)*.05}
 if(P.mode===2){for(const r of F.rotors)r.r[1]+=dt*26;if(F.tailRotor)F.tailRotor.r[0]+=dt*30;F.heli.r[0]=clamp(P.spd/22,-1,1)*.22;F.heli.r[2]=inp.x*.18}
 if(P.mode===3){if(F.prop)F.prop.r[2]+=dt*(20+P.spd);if(F.flame){const f=.8+.3*Math.random();F.flame.s=[f,f,f*(1+P.spd/60)]}F.plane.r[0]=-P.pitch;F.plane.r[2]=P.bank}
 F.hull.vis=!P.sub;F.sub.vis=!!P.sub;foldParts(F,F.list);morphFX(F.list,P.mode,P.prev,t,t0,P.x,P.y,P.z,true);animFriends(dt);stepSpace(dt);if(P.mode===5)animAnimal(dt);
 if(P.mode===4&&P.sub){F.boat.p[1]=0;F.boat.r[0]=-clamp(P.vy/14,-.35,.35);F.boat.r[2]=P.steer*.12}
 else if(P.mode===4){const w=H(P.x,P.z)<-.6;F.boat.p[1]=w?Math.sin(time*2.2+P.x*.05)*.15:0;F.boat.r[0]=w?Math.sin(time*1.7)*.04-clamp(P.spd/40,0,.08):0;F.boat.r[2]=w?Math.sin(time*1.3)*.04+P.steer*.06:0}
 const g2=act&&act.m.goal(act);arrow.vis=!!g2&&state!=='title';
 if(g2){arrow.p=[P.x,P.y+HGT()+2.6+Math.sin(time*3)*.25,P.z];const dx=g2[0]-P.x,dz=g2[2]-P.z,dy=g2[1]-(P.y+2);arrow.r=[-Math.atan2(dy,Math.hypot(dx,dz))*.6,Math.atan2(dx,dz),0]}
 if(toastT>0){toastT-=dt;if(toastT<=0)toastEl.classList.remove('show')}
 if(bT>0){bT-=dt;if(bT<=0)nextBanner()}}

/* =====================================================================
   RENDER: shadows -> scene (offscreen) -> ink outline + grade
   ===================================================================== */
const PM=m4(),VM=m4(),VP=m4(),LV=m4(),LP=m4(),LVP=m4();const cam={x:0,y:30,z:110,d:9,h:4},eye=[0,0,0],tgt=[0,0,0];
const NEAR=.8,FAR=2600,FAR_LOW=820;
function camDist(m){return m===5?(ANIM[S.animal]||ANIM.trex).cd:[9,12,S.own.twinHeli?20:16,S.own.jet?24:21,P.sub?14:S.boatK==='battleship'?40:S.boatK==='bigBoat'?19:14][m]}
function camH(m){return m===5?(ANIM[S.animal]||ANIM.trex).ch:[4.2,4.6,S.own.twinHeli?8:6.5,6.2,P.sub?5.5:S.boatK==='battleship'?15:S.boatK==='bigBoat'?7.5:5.5][m]}
function inBox(x,y,z){for(const b of boxes)if(!b.step&&y<b.top&&y>b.bot&&x>b.x0-.6&&x<b.x1+.6&&z>b.z0-.6&&z<b.z1+.6)return true;return false}
let camOv=null;
function camera(dt){
 if(state==='title'){const a=time*.06;eye[0]=Math.cos(a)*190;eye[1]=85;eye[2]=Math.sin(a)*190;tgt[0]=0;tgt[1]=12;tgt[2]=0;cam.x=P.x;cam.y=P.y+20;cam.z=P.z+30;return}
 dragT-=dt;if(dragT<=0){const k2=1-Math.exp(-dt*(Math.abs(P.spd)>1.5||P.mode===3?1.8:.7));camYaw-=camYaw*k2;camPitch-=camPitch*k2}
 const m=P.mode,cy=P.yaw+camYaw,fx=Math.sin(cy),fz=Math.cos(cy),k=1-Math.exp(-dt*3);
 cam.d+=(camDist(m)-cam.d)*k;cam.h+=(camH(m)-cam.h)*k;const cp=Math.cos(camPitch),dd=cam.d*cp;
 const tx=P.x-fx*dd,tz=P.z-fz*dd,ty=P.y+cam.h+Math.sin(camPitch)*cam.d-(m===3?Math.sin(P.pitch)*5:0);const kk=1-Math.exp(-dt*(m===3?5:4.5));
 cam.x+=(tx-cam.x)*kk;cam.z+=(tz-cam.z)*kk;cam.y+=(ty-cam.y)*(1-Math.exp(-dt*3.5));
 const UWP=pUnder();const fl=SPACE.on?-1e9:UWP?H(cam.x,cam.z)+1.2:Math.max(H(cam.x,cam.z),0)+1.6;if(cam.y<fl)cam.y=fl;if(UWP&&cam.y>-.9)cam.y=-.9;
 tgt[0]=P.x+fx*3;tgt[1]=P.y+CTR(m)+.6;tgt[2]=P.z+fz*3;if(dragT>0||Math.abs(camYaw)>.05){cam.x=tx;cam.z=tz;cam.y=Math.max(ty,fl)}eye[0]=cam.x;eye[1]=cam.y;eye[2]=cam.z;
 if(inBox(eye[0],eye[1],eye[2])){for(let s=.9;s>=.15;s-=.075){const x=P.x+(cam.x-P.x)*s,y=P.y+CTR(m)+(cam.y-P.y-CTR(m))*s,z=P.z+(cam.z-P.z)*s;eye[0]=x;eye[1]=y;eye[2]=z;if(!inBox(x,y,z))break}}
 PLIGHT[0]=P.x;PLIGHT[1]=P.y+(P.mode===0?4.2:3.2);PLIGHT[2]=P.z;PLIGHT[3]=SPACE.on||state==='title'?0:ENV.night*1.15;
 if(CAMKICK>0){CAMKICK=Math.max(0,CAMKICK-dt);const k=CAMKICK*.5;eye[1]+=Math.sin(time*55)*k;eye[0]+=Math.sin(time*47)*k*.6}
 if(camOv){eye[0]=camOv[0];eye[1]=camOv[1];eye[2]=camOv[2];tgt[0]=camOv[3];tgt[1]=camOv[4];tgt[2]=camOv[5]}}
const SKYB=upload([-1,-1,3,-1,-1,3]);
let camYaw=0,camPitch=0,dragT=0;const drag={id:null,x:0,y:0};
cv.addEventListener('pointerdown',e=>{if(state!=='play'||drag.id!==null)return;drag.id=e.pointerId;drag.x=e.clientX;drag.y=e.clientY;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
 camYaw-=dx*.009;camPitch=clamp(camPitch+dy*.006,-.3,1.1);dragT=2.5});
const endDrag=e=>{if(e.pointerId===drag.id)drag.id=null};cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
// --- time of day ---
const mixv=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const ENV={tod:.34,L:[0,1,0],SH:[0,1,0],sunD:[0,1,0],moonD:[0,1,0],sunC:[1,1,1],ambS:[.5,.5,.5],ambG:[.4,.4,.4],top:[.3,.58,.9],hor:[.76,.86,.94],fog:[.76,.86,.94],night:0,set:0,day:1,deep:[.09,.4,.66],skyC:[.78,.9,.99],spec:[1,1,1]};
const DAYLEN=480;ENV.tod=Number.isFinite(S.tod)?S.tod:.34;musicOn=S.music!==false;
function envUpdate(dt){const m=S.tmode||'cycle';
 if(m==='cycle')ENV.tod=(ENV.tod+dt/DAYLEN*(ENV.night>.5?2.2:1))%1;else if(m!=='fixed'){const tg=m==='day'?.42:.02;let d=tg-ENV.tod;if(d>.5)d-=1;if(d<-.5)d+=1;ENV.tod=(ENV.tod+d*Math.min(1,dt*1.5)+1)%1}
 const ang=(ENV.tod-.25)*Math.PI*2,sd=nrm([-Math.cos(ang)*.8,Math.sin(ang),.35]);
 const day=sstep(-.1,.2,sd[1]),night=1-day,set=Math.exp(-(((sd[1]-.05)/.15)**2));
 ENV.sunD=sd;ENV.moonD=nrm([-sd[0],Math.max(-sd[1],.35),-sd[2]]);const Ld=sd[1]>0?sd:ENV.moonD;ENV.L=Ld;ENV.SH=nrm([Ld[0],Math.max(Ld[1],.32),Ld[2]]);
 const fade=sstep(0,.12,Math.abs(sd[1]));ENV.sunC=(sd[1]>0?mixv([.86,.47,.24],[.80,.74,.62],sstep(.05,.45,sd[1])):[.3,.37,.55]).map(v=>v*fade);
 ENV.ambS=mixv([.2,.26,.44],[.49,.56,.66],day).map((v,i)=>v+[.09,.03,0][i]*set);ENV.ambG=mixv([.1,.11,.18],[.385,.36,.344],day);
 ENV.top=mixv([.025,.05,.13],[.30,.58,.90],day);ENV.hor=mixv(mixv([.09,.12,.24],[.76,.86,.94],day),[.98,.6,.42],set*.75);ENV.fog=ENV.hor;
 ENV.night=night;ENV.set=set;ENV.day=day;ENV.deep=mixv([.03,.08,.17],[.09,.40,.66],day);ENV.skyC=mixv(mixv([.11,.14,.26],[.78,.90,.99],day),[1,.7,.5],set*.5);
 ENV.spec=sd[1]>0?mixv([1,.6,.3],[1,1,1],sstep(.05,.4,sd[1])):[.45,.5,.65];postEnv()}
// --- height map for the water (shallows + shore foam) ---
const hmTex=(()=>{const N=512,d=new Uint8Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const h=H(-1000+(i+.5)/N*2000,-1000+(j+.5)/N*2000),v=clamp(Math.round((h+12)/32*255),0,255),o=(j*N+i)*4;d[o]=d[o+1]=d[o+2]=v;d[o+3]=255}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);t.d=d;return t})();
// --- light pools under street lamps + car headlights ---
function fanData(list,r,a0){const d=[];for(const[x,y,z]of list)for(let i=0;i<18;i++){const t0=i/18*Math.PI*2,t1=(i+1)/18*Math.PI*2;d.push(x,y,z,a0,x+Math.cos(t0)*r,y,z+Math.sin(t0)*r,0,x+Math.cos(t1)*r,y,z+Math.sin(t1)*r,0)}return d}
const lampPool={buf:upload(fanData(LAMPS.map(l=>[l[0],WALK+.07,l[1]]),6.5,1)),count:LAMPS.length*54};
const headPool={buf:upload(fanData([[0,0,0]],1,1)),count:54};
// --- offscreen targets ---
function mkTex(w,h,fmt,type,filter){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt,w,h,0,fmt,type,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function mkFBO(w,h,colorTex,noDepth){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);let c=null,rb=null,d=null;
 if(colorTex){c=mkTex(w,h,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0)}
 else{rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA4,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb)}
 if(!noDepth){d=mkTex(w,h,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.NEAREST);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0)}
 const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return{f,c,d,rb,w,h,ok}}
function freeFBO(o){if(!o)return;gl.deleteFramebuffer(o.f);if(o.c)gl.deleteTexture(o.c);if(o.d)gl.deleteTexture(o.d);if(o.rb)gl.deleteRenderbuffer(o.rb)}
const FX={ok:false,post:null,bloom:null,shadow:null,on:false,size:touchUI()?1536:2048,half:115};
function initFX(){if(!DTX||R3){FX.ok=false;return}try{FX.shadow=mkFBO(FX.size,FX.size,false);FX.ok=FX.shadow.ok}catch(e){FX.ok=false}}
initFX();
let W_=1,H_=1,PXS=1;
function applyGfx(){FX.on=FX.ok&&S.gfx==='fancy';resize();if(R3&&r3Resize)r3Resize()}
function resize(){if(R3){if(r3Resize)r3Resize();return}const fancy=FX.on,cap=fancy?2.2e6:1.2e6,dmax=fancy?2:1.25;const dpr=Math.min(devicePixelRatio||1,dmax),w=innerWidth,h=innerHeight;let s=dpr;const px=w*h*s*s;if(px>cap)s*=Math.sqrt(cap/px);
 cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));W_=cv.width;H_=cv.height;PXS=Math.max(1,Math.round(s*.8));
 if(FX.on){freeFBO(FX.post);freeFBO(FX.bloom);FX.post=mkFBO(W_,H_,true);FX.bloom=mkFBO(Math.max(1,W_>>2),Math.max(1,H_>>2),true,true);if(!FX.post.ok){FX.on=false;FX.ok=false}if(!FX.bloom.ok)FX.bloom=null}}
addEventListener('resize',resize);applyGfx();
gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
let curProg=null;
function use(pr,attrs){if(curProg!==pr){gl.useProgram(pr.p);curProg=pr}for(let i=0;i<4;i++)attrs.includes(i)?gl.enableVertexAttribArray(i):gl.disableVertexAttribArray(i)}
function setCommon(pr){const u=pr.u;if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,VP);if(u.uCam)gl.uniform3fv(u.uCam,eye);if(u.uCamF)gl.uniform3fv(u.uCamF,eye);if(u.uPL)gl.uniform4fv(u.uPL,PLIGHT);if(u.uSun)gl.uniform3fv(u.uSun,ENV.L);if(u.uFog)gl.uniform3fv(u.uFog,FOGC);if(u.uFogR)gl.uniform2f(u.uFogR,FOGR[0],FOGR[1]);
 if(u.uSunC)gl.uniform3fv(u.uSunC,ENV.sunC);if(u.uAmbS)gl.uniform3fv(u.uAmbS,ENV.ambS);if(u.uAmbG)gl.uniform3fv(u.uAmbG,ENV.ambG);if(u.uNight)gl.uniform1f(u.uNight,ENV.night)}
function bindM(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,48,12);gl.vertexAttribPointer(2,4,gl.FLOAT,false,48,24);gl.vertexAttribPointer(3,2,gl.FLOAT,false,48,40)}
function drawCall(m){if(m.ibuf){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibuf);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)}else gl.drawArrays(gl.TRIANGLES,0,m.count)}
let curMo=1;function setMo(mo){if(mo===curMo)return;curMo=mo;const u=MAIN.u;if(!mo)gl.uniform4f(u.uMo,0,0,0,0);else{gl.uniform4f(u.uMo,mo.k,mo.H,mo.base,mo.dir);gl.uniform4f(u.uMc,mo.c[0],mo.c[1],mo.c[2],mo.seed)}}
function drawM(m,Wm,alpha,mo){const u=MAIN.u;setMo(mo||null);gl.uniformMatrix4fv(u.uM,false,Wm||IDENT);gl.uniform1f(u.uAlpha,alpha==null?1:alpha);bindM(m);drawCall(m)}
function drawS(m,Wm){gl.uniformMatrix4fv(SHP.u.uM,false,Wm||IDENT);gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);drawCall(m)}
function drawT(m,Wm){gl.uniformMatrix4fv(TEXP.u.uM,false,Wm);gl.bindTexture(gl.TEXTURE_2D,m.tex);gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);gl.drawArrays(gl.TRIANGLES,0,m.count)}
function drawPool(m,Wm){gl.uniformMatrix4fv(POOL.u.uM,false,Wm||IDENT);gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);gl.drawArrays(gl.TRIANGLES,0,m.count)}
function fsTri(){gl.bindBuffer(gl.ARRAY_BUFFER,SKYB);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3)}
const opq=[],trn=[],SHM=m4(),SM=m4(),PM2=m4();
const shadowM=build(g=>g.add(CYL,col(0),Z3,[1,.02,1]));
let FOVY=1,FOGC=[1,1,1],FOGR=[240,1100];const LV0=[0,0,0];const nearC=(c,r,p)=>Math.abs(c.cx-p[0])<r+CHK&&Math.abs(c.cz-p[2])<r+CHK;
function render(){
 const boostF=(P.mode===1&&P.boostT>0||inp.boost&&P.mode>0&&Math.abs(P.spd)>6)?.09:0;FOVY=SPACE.fov||clamp(1.25-W_/H_*.15,.82,1.15)+boostF;persp(PM,FOVY,W_/H_,NEAR,SPACE.on?42000:FAR);lookAt(VM,eye,tgt);mul(VP,PM,VM);
 for(const r of ROOTS)if(r.bill)r.r[1]=Math.atan2(eye[0]-r.p[0],eye[2]-r.p[2])+(r.billF?Math.PI:0);
 opq.length=0;trn.length=0;for(const r of ROOTS)if(!r.noWalk&&(SPACE.on?(r.space||r===player):!r.space))walk(r,IDENT,opq,trn);
 const UW=!SPACE.on&&eye[1]<-.3&&H(eye[0],eye[2])<eye[1];FOGC=SPACE.on?[0,0,0]:UW?[.03,.19,.28]:ENV.fog;FOGR=SPACE.on?[20000,40000]:UW?[3,80]:OM.on?[900,4200]:[240,1100];
 curProg=null;
 // 1) shadow map
 const shOn=FX.on&&!SPACE.on,SD=ENV.SH;
 if(shOn){const fx=state==='title'?0:P.x+Math.sin(P.yaw)*35,fz=state==='title'?0:P.z+Math.cos(P.yaw)*35,tex=2*FX.half/FX.size,sx=Math.round(fx/tex)*tex,sz=Math.round(fz/tex)*tex,fy=state==='title'?10:Math.max(0,Math.min(P.y,60));
  LV0[0]=sx;LV0[2]=sz;lookAt(LV,[sx+SD[0]*360,fy+SD[1]*360,sz+SD[2]*360],[sx,fy,sz]);ortho(LP,FX.half,30,800);mul(LVP,LP,LV);
  gl.bindFramebuffer(gl.FRAMEBUFFER,FX.shadow.f);gl.viewport(0,0,FX.size,FX.size);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);
  use(SHP,[0]);gl.uniformMatrix4fv(SHP.u.uL,false,LVP);terrains.forEach(t=>drawS(t));for(const c of worldSet.cs)if(c.mesh&&nearC(c,FX.half+200,LV0))drawS(c.mesh);
  for(const n of opq)if(!n.mesh.tex&&!n.noShadow&&!n.mo)drawS(n.mesh,n.W);for(const s of shots){const sp=Math.hypot(s.vx,s.vz);compose(SM,s.x,s.y,s.z,-Math.atan2(s.vy,sp),Math.atan2(s.vx,s.vz),0,1,1,1);drawS(SHOTM[s.k],SM)}
  gl.colorMask(true,true,true,true)}
 // 2) scene
 gl.bindFramebuffer(gl.FRAMEBUFFER,FX.on?FX.post.f:null);gl.viewport(0,0,W_,H_);
 gl.clearColor(FOGC[0],FOGC[1],FOGC[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);if(!UW){use(SKY,[0]);const su=SKY.u,ty=Math.tan(FOVY/2);
 gl.uniform3fv(su.uTop,ENV.top);gl.uniform3fv(su.uHor,ENV.hor);gl.uniform3f(su.uR,VM[0],VM[4],VM[8]);gl.uniform3f(su.uU,VM[1],VM[5],VM[9]);gl.uniform3f(su.uF,-VM[2],-VM[6],-VM[10]);
 gl.uniform2f(su.uTan,ty*W_/H_,ty);gl.uniform3fv(su.uSunD,ENV.sunD);gl.uniform3fv(su.uMoonD,ENV.moonD);gl.uniform1f(su.uNight,SPACE.on?1:ENV.night);gl.uniform1f(su.uSet,ENV.set);fsTri()}
 gl.enable(gl.DEPTH_TEST);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas.tex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,atlas.avg);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shOn?FX.shadow.d:atlas.avg);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,hmTex);gl.activeTexture(gl.TEXTURE3);
 use(MAIN,[0,1,2,3]);setCommon(MAIN);curMo=1;setMo(null);const u=MAIN.u;gl.uniform1i(u.uAt,0);gl.uniform1i(u.uAv,1);gl.uniform1i(u.uSh,2);gl.uniformMatrix4fv(u.uL,false,shOn?LVP:IDENT);
 gl.uniform1f(u.uShOn,shOn?1:0);gl.uniform1f(u.uShPx,1/FX.size);
 if(!SPACE.on){gl.uniform1f(u.uShOn,0);drawM(floorMesh);gl.uniform1f(u.uShOn,shOn?1:0);for(const t of terrains)drawM(t);for(const c of worldSet.cs)if(c.mesh&&nearC(c,1300,eye))drawM(c.mesh);
 gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);for(const c of roadSet.cs)if(c.mesh&&nearC(c,1300,eye))drawM(c.mesh);gl.disable(gl.POLYGON_OFFSET_FILL)}
 const texd=[];for(const n of opq){if(n.mesh.tex)texd.push(n);else drawM(n.mesh,n.W,1,n.mo)}setMo(null);
 for(const s of shots){const sp=Math.hypot(s.vx,s.vz);compose(SM,s.x,s.y,s.z,-Math.atan2(s.vy,sp),Math.atan2(s.vx,s.vz),0,1,1,1);drawM(SHOTM[s.k],SM)}
 if(texd.length){use(TEXP,[0,1,3]);setCommon(TEXP);gl.uniform1i(TEXP.u.uTex,3);for(const n of texd)drawT(n.mesh,n.W)}
 use(WATERP,[0]);setCommon(WATERP);const wu=WATERP.u;gl.uniform1f(wu.uT,time);gl.uniform1i(wu.uHm,6);gl.uniform1i(wu.uNm,7);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,wnTexGL());gl.activeTexture(gl.TEXTURE0);gl.uniform3fv(wu.uTop,ENV.top);gl.uniform3fv(wu.uHor,ENV.hor);gl.uniform3fv(wu.uDeep,ENV.deep);gl.uniform3fv(wu.uSkyC,ENV.skyC);gl.uniform3fv(wu.uSpecC,ENV.spec);gl.uniform1f(wu.uDay,ENV.day);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 if(!SPACE.on){gl.bindBuffer(gl.ARRAY_BUFFER,waterMesh.buf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.drawArrays(gl.TRIANGLES,0,6)}
 gl.depthMask(false);
 if(ENV.night>.05&&!SPACE.on){gl.blendFunc(gl.ONE,gl.ONE);use(POOL,[0,1]);gl.uniformMatrix4fv(POOL.u.uVP,false,VP);gl.uniform3f(POOL.u.uCol,1,.8,.5);gl.uniform1f(POOL.u.uI,ENV.night*1.05);drawPool(lampPool);
  gl.uniform3f(POOL.u.uCol,1,.95,.75);gl.uniform1f(POOL.u.uI,ENV.night*.6);
  const hp=(x,y,z,yaw)=>{compose(PM2,x+Math.sin(yaw)*5.2,y+.12,z+Math.cos(yaw)*5.2,0,yaw,0,2.4,1,5);drawPool(headPool,PM2)};
  for(const c of traffic)hp(c.x,ROADY,c.z,c.yaw);if(P.mode===1&&state!=='title')hp(P.x,P.y,P.z,P.yaw);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
 use(MAIN,[0,1,2,3]);setCommon(MAIN);curMo=1;setMo(null);
 for(const n of trn)drawM(n.mesh,n.W,n.alpha,n.mo);setMo(null);
 if(state!=='title'&&!shOn&&!SPACE.on&&!P.sub){const gy2=groundAt(P.x,P.z,P.y+.1),gh=Math.max(gy2,0),alt=P.y-gh,ss=RAD()*1.25*clamp(1-alt/60,.35,1);
  compose(SHM,P.x,gh+.12,P.z,0,P.yaw,0,ss,1,ss*(P.mode===0?1:1.6));drawM(shadowM,SHM,.28*clamp(1-alt/80,.15,1))}
 if(parts.length){let k=0;for(const p of parts){const a=clamp(p.life/p.max*1.4,0,1);pdata[k]=p.x;pdata[k+1]=p.y;pdata[k+2]=p.z;pdata[k+3]=p.c[0];pdata[k+4]=p.c[1];pdata[k+5]=p.c[2];pdata[k+6]=a;pdata[k+7]=p.s;k+=8}
  use(PTS,[0,2,3]);gl.bindBuffer(gl.ARRAY_BUFFER,pbuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,pdata.subarray(0,k));
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,12);gl.vertexAttribPointer(3,1,gl.FLOAT,false,32,28);
  gl.uniformMatrix4fv(PTS.u.uVP,false,VP);gl.uniform1f(PTS.u.uScale,H_*.9);gl.drawArrays(gl.POINTS,0,parts.length)}
 gl.depthMask(true);gl.disable(gl.BLEND);
 // 3) bloom + ink + grade
 if(FX.on){gl.disable(gl.DEPTH_TEST);
  if(FX.bloom){gl.bindFramebuffer(gl.FRAMEBUFFER,FX.bloom.f);gl.viewport(0,0,FX.bloom.w,FX.bloom.h);use(BLUR,[0]);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,FX.post.c);
   gl.uniform1i(BLUR.u.uC,4);gl.uniform2f(BLUR.u.uPx,1/W_*PXS*1.5,1/H_*PXS*1.5);gl.uniform1f(BLUR.u.uThr,lerp(.9,.5,ENV.night));fsTri()}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W_,H_);use(POST,[0]);
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,FX.post.c);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,FX.post.d);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,FX.bloom?FX.bloom.c:atlas.avg);gl.activeTexture(gl.TEXTURE3);
  gl.uniform1i(POST.u.uC,4);gl.uniform1i(POST.u.uDp,5);gl.uniform1i(POST.u.uBl,7);gl.uniform1f(POST.u.uBloom,FX.bloom?lerp(.45,1,ENV.night):0);
  gl.uniform2f(POST.u.uPx,1/W_,1/H_);gl.uniform2f(POST.u.uNF,NEAR,FAR);gl.uniform1f(POST.u.uInk,1-ENV.night*.45);fsTri();gl.enable(gl.DEPTH_TEST)}}

/* =====================================================================
   MAPS
   ===================================================================== */
const MAPW=1000,mapC=$('map'),mctx=mapC.getContext('2d'),MS=mapC.width;
const mapBase=(()=>{const N=500,c=document.createElement('canvas');c.width=c.height=N;const x2=c.getContext('2d'),img=x2.createImageData(N,N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const wx=-MAPW+(i+.5)/N*2*MAPW,wz=-MAPW+(j+.5)/N*2*MAPW,h=H(wx,wz);let c3;
  if(h<0)c3=h<-6?[38,130,196]:[70,165,215];else if(inTown(wx,wz))c3=[214,208,196];else if(hqQ(wx,wz)<150)c3=[170,180,192];else if(dist2(wx,wz,SHOP[0],SHOP[1])<106)c3=[240,224,196];
  else if(dist2(wx,wz,VOLC[0],VOLC[1])<122)c3=h<2?[90,84,80]:[78,72,70];else if(h<2)c3=[236,220,165];else if(h<36)c3=[110,185,80];else if(h<125)c3=[140,136,130];else c3=[245,247,250];
  const o=(j*N+i)*4;img.data[o]=c3[0];img.data[o+1]=c3[1];img.data[o+2]=c3[2];img.data[o+3]=255}
 x2.putImageData(img,0,0);x2.strokeStyle='rgba(70,75,85,.9)';x2.lineWidth=1.6;x2.beginPath();const tm=v=>(v+MAPW)/(2*MAPW)*N;
 for(const r of ROADS.concat([RUNWAY,HQRUN])){x2.moveTo(tm(r[0][0]),tm(r[0][1]));for(let i=1;i<r.length;i++)x2.lineTo(tm(r[i][0]),tm(r[i][1]))}x2.stroke();
 x2.fillStyle='rgba(60,70,80,.6)';for(const b of buildings)x2.fillRect(tm(b.x0),tm(b.z0),Math.max(1,tm(b.x1)-tm(b.x0)),Math.max(1,tm(b.z1)-tm(b.z0)));return c})();
const VIEW=320;
function drawMap(){if(state==='title')return;const c=mctx,N=mapBase.width,px=(P.x+MAPW)/(2*MAPW)*N,pz=(P.z+MAPW)/(2*MAPW)*N,vr=VIEW/(2*MAPW)*N;
 c.fillStyle='#2680c8';c.fillRect(0,0,MS,MS);c.drawImage(mapBase,px-vr,pz-vr,vr*2,vr*2,0,0,MS,MS);
 const tm=(x,z)=>[(x-P.x)/VIEW*MS/2+MS/2,(z-P.z)/VIEW*MS/2+MS/2];const inV=(x,z)=>Math.abs(x-P.x)<VIEW*1.05&&Math.abs(z-P.z)<VIEW*1.05;
 for(const r of rings){if(r.got||!inV(r.x,r.z))continue;const[a,b]=tm(r.x,r.z);c.strokeStyle='#ff8a1f';c.lineWidth=3;c.beginPath();c.arc(a,b,5,0,7);c.stroke()}
 const bl=.6+.4*Math.sin(time*5);
 for(const k of cores){if(k.got||!inV(k.x,k.z))continue;const[a,b]=tm(k.x,k.z);c.fillStyle=`rgba(255,201,60,${bl})`;c.strokeStyle='#a06000';c.lineWidth=1.5;c.beginPath();c.arc(a,b,4.5,0,7);c.fill();c.stroke()}
 if(!act)for(const m of MISSIONS){if(!inV(m.b.x,m.b.z)||!mShow(m))continue;const[a,b]=tm(m.b.x,m.b.z);c.fillStyle=S.mdone[m.id]?'#2fb36a':FORM_COL[m.form];c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.arc(a,b,7,0,7);c.fill();c.stroke()}
 if(GPS&&gpsPath.length>1){c.strokeStyle='#22d3ee';c.lineWidth=4;c.lineCap='round';c.beginPath();gpsPath.forEach(([x,z],i)=>{const[a,b]=tm(x,z);i?c.lineTo(a,b):c.moveTo(a,b)});c.stroke()}
 const pl=[[HQ[0],HQ[1],'#1d4ed8'],[SHOP[0],SHOP[1],'#d62828'],...PLOTS.map(p=>[p.x,p.z,'#2fb36a'])];
 for(const[x,z,cl]of pl){if(inV(x,z))continue;const ang=Math.atan2(z-P.z,x-P.x),a=MS/2+Math.cos(ang)*(MS/2-12),b=MS/2+Math.sin(ang)*(MS/2-12);c.fillStyle=cl;c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(a,b,6,0,7);c.fill();c.stroke()}
 const g=act&&act.m.goal(act);if(g){let[a,b]=tm(g[0],g[2]);a=clamp(a,10,MS-10);b=clamp(b,10,MS-10);c.fillStyle='#ffd166';c.strokeStyle='#1d2b36';c.lineWidth=2.5;c.beginPath();c.arc(a,b,8+bl*2,0,7);c.fill();c.stroke()}
 c.save();c.translate(MS/2,MS/2);c.rotate(Math.PI-P.yaw);c.fillStyle='#fff';c.strokeStyle='#d62828';c.lineWidth=3;
 c.beginPath();c.moveTo(0,-11);c.lineTo(8,8);c.lineTo(0,4);c.lineTo(-8,8);c.closePath();c.stroke();c.fill();c.restore()}
function drawBigMap(cvs){const c=cvs.getContext('2d'),S2=cvs.width,tm=v=>(v+MAPW)/(2*MAPW)*S2;c.drawImage(mapBase,0,0,S2,S2);
 const L=level();c.font=`bold 20px Nunito,sans-serif`;c.textAlign='center';c.lineJoin='round';
 const label=(x,z,t,lock)=>{const a=tm(x),b=tm(z);c.lineWidth=5;c.strokeStyle='rgba(255,255,255,.95)';c.fillStyle=lock?'#5b6b76':'#1d2b36';c.strokeText(t,a,b);c.fillText(t,a,b)};
 for(const m of MISSIONS){if(!mShow(m))continue;c.fillStyle=S.mdone[m.id]?'#2fb36a':FORM_COL[m.form];c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(tm(m.b.x),tm(m.b.z),8,0,7);c.fill();c.stroke()}
 label(0,-130,'Town');label(MOUNT[0],MOUNT[1]-60,'Mountain');label(ISLET[0],ISLET[1]+60,'Lighthouse');label(STAD[0],STAD[1]+90,'Stadium');label(VOLC[0],VOLC[1]-140,'Volcano');
 label(HQ[0],HQ[1]-195,L>=UNLOCK.hq?'Robot HQ':'Robot HQ (Level '+UNLOCK.hq+')',L<UNLOCK.hq);label(SHOP[0],SHOP[1]-150,L>=UNLOCK.shop?'Shop Island':'Shop Island (Level '+UNLOCK.shop+')',L<UNLOCK.shop);
 for(const p of PLOTS)label(p.x,p.z+100,S.plots[p.id]?'My island':L>=UNLOCK.plots?'For sale: '+p.price:'Level '+UNLOCK.plots,L<UNLOCK.plots);
 c.save();c.translate(tm(P.x),tm(P.z));c.rotate(Math.PI-P.yaw);c.fillStyle='#fff';c.strokeStyle='#d62828';c.lineWidth=4;c.beginPath();c.moveTo(0,-16);c.lineTo(11,11);c.lineTo(0,5);c.lineTo(-11,11);c.closePath();c.stroke();c.fill();c.restore()}

/* =====================================================================
   LOOP
   ===================================================================== */
let last=performance.now(),coinTick=0,saveT=0;const perf={t:0,n:0,done:false};
/* =====================================================================
   THREE.JS RENDERER (used when three.js loaded; the old renderer stays as a fallback)
   Game logic, scene graph and geometry builders are unchanged: every frame the
   node tree is mirrored into three.js meshes that share the same vertex arrays.
   ===================================================================== */
if(R3){(()=>{const TH=window.THREE,X=window.T3X||{};
 const renderer=new TH.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false});
 renderer.outputColorSpace=TH.SRGBColorSpace;renderer.toneMapping=TH.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=TH.PCFSoftShadowMap;
 const scene=new TH.Scene(),camera=new TH.PerspectiveCamera(60,1,NEAR,FAR);scene.add(camera);
 const worldG=new TH.Group();scene.add(worldG);
 // ---- lights ----
 const sun=new TH.DirectionalLight(0xffffff,3);sun.castShadow=true;const MOB=touchUI();sun.shadow.mapSize.set(MOB?1024:4096,MOB?1024:4096);
 const sc=sun.shadow.camera;sc.left=-120;sc.right=120;sc.top=120;sc.bottom=-120;sc.near=1;sc.far=900;sun.shadow.bias=-.0004;sun.shadow.normalBias=.5;sun.shadow.radius=3;
 scene.add(sun);scene.add(sun.target);
const heroL=new TH.PointLight(0xc6dcff,0,26,1.6);scene.add(heroL);
 const hemi=new TH.HemisphereLight(0xbfd8ff,0x8a7a66,1.2);scene.add(hemi);
 if(X.RoomEnvironment&&!/noenv/.test(location.hash||'')){const pm=new TH.PMREMGenerator(renderer);scene.environment=pm.fromScene(new X.RoomEnvironment(),.04).texture;if('environmentIntensity' in scene)scene.environmentIntensity=.5}
 // ---- textures ----
 const tAt=new TH.DataTexture(atlas.D,AW,AW,TH.RGBAFormat);tAt.colorSpace=TH.SRGBColorSpace;tAt.magFilter=TH.LinearFilter;tAt.minFilter=TH.LinearMipmapLinearFilter;tAt.generateMipmaps=true;tAt.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tAt.flipY=false;tAt.needsUpdate=true;
 const tAv=new TH.DataTexture(atlas.avgD,AN,AN,TH.RGBAFormat);tAv.colorSpace=TH.SRGBColorSpace;tAv.magFilter=tAv.minFilter=TH.NearestFilter;tAv.needsUpdate=true;
 const tHm=new TH.DataTexture(hmTex.d,512,512,TH.RGBAFormat);tHm.magFilter=tHm.minFilter=TH.LinearFilter;tHm.needsUpdate=true;
 const U={uAt:{value:tAt},uAv:{value:tAv},uNight:{value:0},uWT:{value:0},uDayW:{value:1}};
 // ---- the one material everything uses (PBR + the game's tile atlas) ----
 function mkMat(o,mo){const m=new TH.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:.85,metalness:0,envMapIntensity:.6},o||{}));if(mo){m.userData.uMo={value:new TH.Vector4()};m.userData.uMc={value:new TH.Vector4()}}
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);if(mo){sh.uniforms.uMo=m.userData.uMo;sh.uniforms.uMc=m.userData.uMc}
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aCol;attribute float aTG;attribute vec2 aUv;varying vec3 vCol;varying float vTile;varying float vGlow;varying vec2 vUv2;varying vec3 vWp;'+(mo?MORPHG:'varying float vMg;'))
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvCol=pow(max(aCol,vec3(0.)),vec3(2.2));float tt=floor(aTG*.5+.001);vTile=tt;vGlow=aTG-tt*2.;vUv2=aUv;'+(mo?'transformed=mP;':'vMg=0.;')+'vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
   if(mo)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec4 mW=modelMatrix*vec4(position,1.);vec3 mN=mat3(modelMatrix)*objectNormal;vec3 mw3=mW.xyz;vMg=morphW(mw3,mN);mW.xyz=mw3;mat4 mI=inverse(modelMatrix);vec3 mP=(mI*mW).xyz;objectNormal=normalize(mat3(mI)*mN);');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uAt;uniform sampler2D uAv;uniform float uNight;uniform float uWT;uniform float uDayW;\nvec4 atl(vec2 tl,vec2 uv){vec2 lc=vec2(fract(uv.x),1.-fract(uv.y))*.94+.03;vec2 g=vec2(uv.x,-uv.y)*(.94/5.);vec2 dx=dFdx(g),dy=dFdy(g);float r=max(length(dx),length(dy))*1600.;float k=r>8.?8./r:1.;return textureGrad(uAt,(tl+lc)/5.,dx*k,dy*k);}\nvec2 ch2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}\nfloat cau(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=ch2(i+g);o=.5+.42*sin(uWT*.8+6.2831*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return 1.-smoothstep(0.,.13,b-a);}varying vec3 vCol;varying float vTile;varying float vGlow;varying vec2 vUv2;varying float vMg;varying vec3 vWp;\nfloat hs2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vnz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs2(i),hs2(i+vec2(1.,0.)),f.x),mix(hs2(i+vec2(0.,1.)),hs2(i+vec2(1.,1.)),f.x),f.y);}\n')
    .replace('#include <map_fragment>',`float t=floor(vTile+.5);vec2 tl=vec2(mod(t,5.),floor(t/5.+.001));
     vec4 raw=atl(tl,vUv2);float isGd=step(3.5,t)*step(t,7.5)+step(11.5,t)*step(t,12.5)+step(22.5,t)*step(t,23.5),isBl=isGd*(1.-step(5.5,t)*step(t,6.5));
     vec2 u2=vec2(-vUv2.y,vUv2.x)*.61+vec2(.37,.71);vec4 r2=atl(tl,u2);raw=mix(raw,r2,isBl*smoothstep(.3,.7,vnz(vWp.xz*.08+3.1)));
     vec4 avg=texture2D(uAv,(tl+.5)/5.);float vdist=length(vViewPosition);vec4 tx=mix(raw,avg,smoothstep(70.,260.,vdist));
     vec3 base=tx.rgb*mix(vec3(1.),vCol,tx.a);float mn=vnz(vWp.xz*.016)*.6+vnz(vWp.xz*.07)*.4;base*=mix(vec3(1.),mix(vec3(.72,.76,.66),vec3(1.26,1.22,1.1),mn),isGd);float em=vGlow*(vGlow<.5?(1.-uNight*.75):1.);diffuseColor.rgb*=base*(1.-min(em,1.)*.85);
     if(vWp.y<-.15){float uw=clamp(-vWp.y/9.,0.,1.);float cs=(cau(vWp.xz*.16)*.65+cau(vWp.xz*.27+7.3)*.45)*(1.-uw*.7);diffuseColor.rgb=diffuseColor.rgb*mix(vec3(1.),vec3(.5,.78,.82),min(1.,-vWp.y/5.))+vec3(.75,.95,1.)*cs*.38*uDayW;}
     float isG=step(8.5,t)*step(t,9.5)+step(14.5,t)*step(t,15.5)*(1.-raw.a)+step(.5,t)*step(t,3.5)*(1.-raw.a)+step(19.5,t)*step(t,20.5)+step(23.5,t);
     float isC=step(15.5,t)*step(t,18.5)+step(20.5,t)*step(t,22.5)+step(13.5,t)*step(t,14.5);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(roughness,.1+.16*uNight,isG),.3+.2*uNight,isC);')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=1.-.5*uNight;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=isC*(.18+.12*step(13.5,t)*step(t,14.5))+isG*.05;')
    .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=base*em*1.3;
     float cur=step(14.5,t)*step(t,15.5),isF=step(.5,t)*step(t,3.5)+cur;vec2 cell=floor(vUv2*(1.+cur*2.));float hs=fract(sin(dot(cell+vec2(t*7.13,t*3.1),vec2(12.9898,78.233)))*43758.5453);
     float on=max(step(2.5,t)*step(t,3.5),step(.5,hs));totalEmissiveRadiance+=pow(mix(vec3(1.,.8,.55),vec3(.55,.78,1.),step(.62,hs)*(1.-step(2.5,t)*step(t,3.5))),vec3(2.2))*uNight*(isF*(1.-raw.a)*on*.8+step(23.5,t)*step(.6,hs)*1.15);
     totalEmissiveRadiance+=base*2.*uNight*step(16.5,t)*step(t,18.5)*(1.-raw.a);`)};
  m.customProgramCacheKey=()=>'bi16'+(o&&o.polygonOffset?'r':'')+(mo?'m':'');return m}
 const MAT=mkMat(),MATR=mkMat({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),MATA={};
 const matA=a=>{const k=Math.round(a*20);return MATA[k]||(MATA[k]=mkMat({transparent:true,opacity:k/20,depthWrite:false}))};
 // ---- geometry from the game's 12-float vertex arrays (shared, not copied) ----
 const GEO=new WeakMap();
 function fixWinding(f){const tmp=new Float32Array(12);for(let o=0;o+36<=f.length;o+=36){const ax=f[o],ay=f[o+1],az=f[o+2],ux=f[o+12]-ax,uy=f[o+13]-ay,uz=f[o+14]-az,vx=f[o+24]-ax,vy=f[o+25]-ay,vz=f[o+26]-az;
   const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,nx=f[o+3]+f[o+15]+f[o+27],ny=f[o+4]+f[o+16]+f[o+28],nz=f[o+5]+f[o+17]+f[o+29];
   if(cx*nx+cy*ny+cz*nz<0){tmp.set(f.subarray(o+12,o+24));f.copyWithin(o+12,o+24,o+36);f.set(tmp,o+24)}}}
 function geo12(f,idx){if(!idx&&!/nowind/.test(location.hash||''))fixWinding(f);const ib=new TH.InterleavedBuffer(f,12);const g=new TH.BufferGeometry();
  g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('normal',new TH.InterleavedBufferAttribute(ib,3,3));g.setAttribute('aCol',new TH.InterleavedBufferAttribute(ib,3,6));
  g.setAttribute('aTG',new TH.InterleavedBufferAttribute(ib,1,9));g.setAttribute('aUv',new TH.InterleavedBufferAttribute(ib,2,10));if(idx)g.setIndex(new TH.BufferAttribute(idx,1));g.computeBoundingSphere();return g}
 function geoOf(mesh){let g=GEO.get(mesh);if(g)return g;const f=BUFSRC.get(mesh.buf);if(!f)return null;
  if(mesh.tex){const ib=new TH.InterleavedBuffer(f,8);g=new TH.BufferGeometry();g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('normal',new TH.InterleavedBufferAttribute(ib,3,3));g.setAttribute('uv',new TH.InterleavedBufferAttribute(ib,2,6));g.computeBoundingSphere()}
  else g=geo12(f,mesh.idx||null);GEO.set(mesh,g);return g}
 const TEXM=new Map();function texMat(t){let m=TEXM.get(t);if(m)return m;const c=TEXCANVAS.get(t);const ct=new TH.CanvasTexture(c);ct.colorSpace=TH.SRGBColorSpace;ct.anisotropy=4;c.__ct=ct;
  m=new TH.MeshStandardMaterial({map:ct,alphaTest:.5,roughness:.7,side:TH.DoubleSide});TEXM.set(t,m);return m}
 R3S={dispose(mesh){const g=GEO.get(mesh);if(g){g.dispose();GEO.delete(mesh)}},refreshTex(){for(const[t,m]of TEXM)if(m.map)m.map.needsUpdate=true}};
 // ---- static world: chunks, roads, terrain ----
 function syncSet(set,mat){for(const c of set.cs){if(c.o3&&c.o3.userData.m===c.mesh)continue;if(c.o3){worldG.remove(c.o3);c.o3.geometry.dispose();c.o3=null}
   if(!c.mesh)continue;const f=BUFSRC.get(c.mesh.buf);const o=new TH.Mesh(geo12(f),mat);o.castShadow=mat===MAT;o.receiveShadow=true;o.userData.m=c.mesh;o.matrixAutoUpdate=false;c.o3=o;worldG.add(o)}}
 const TERR=terrains.map(t=>{const o=new TH.Mesh(geo12(t.d,t.idx),MAT);o.receiveShadow=true;o.castShadow=true;o.matrixAutoUpdate=false;worldG.add(o);return o});
 function syncTerrain(){terrains.forEach((t,i)=>{if(t.v3===t.d)return;t.v3=t.d;const o=TERR[i];o.geometry.dispose();o.geometry=geo12(t.d,t.idx)})}
 const floorO=new TH.Mesh(geoOf(floorMesh),MAT);floorO.matrixAutoUpdate=false;worldG.add(floorO);
 // ---- water (the game's own water shader, ported) ----
 const WU={uTop:{value:new TH.Vector3()},uHor:{value:new TH.Vector3()},uCam:{value:new TH.Vector3()},uSun:{value:new TH.Vector3()},uFog:{value:new TH.Vector3()},uFogR:{value:new TH.Vector2()},uT:{value:0},uDay:{value:1},uLow:{value:0},uDeep:{value:new TH.Vector3()},uSkyC:{value:new TH.Vector3()},uSpecC:{value:new TH.Vector3()},uHm:{value:tHm},uNm:{value:(()=>{const t=new TH.DataTexture(waterNormalData(),256,256,TH.RGBAFormat);t.wrapS=t.wrapT=TH.RepeatWrapping;t.magFilter=TH.LinearFilter;t.minFilter=TH.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t})()}};
 const waterMat=new TH.ShaderMaterial({uniforms:WU,transparent:true,depthWrite:false,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader:`varying vec3 vW;uniform vec3 uCam,uSun,uFog,uDeep,uSkyC,uSpecC,uTop,uHor;uniform vec2 uFogR;uniform float uT,uDay,uLow;uniform sampler2D uHm,uNm;
  float fogf(float d){float f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.);return f*f*(3.-2.*f);}
vec3 wnrm(vec2 p,float t,float fine){vec3 a=texture2D(uNm,p*.021+vec2(t*.011,t*.007)).xyz*2.-1.,b=texture2D(uNm,p*.057+vec2(-t*.019,t*.014)).xyz*2.-1.,c=texture2D(uNm,p*.0042+vec2(t*.0021,-t*.0016)).xyz*2.-1.,d=texture2D(uNm,p*.15+vec2(t*.031,t*.026)).xyz*2.-1.;
 vec2 g=a.xy*.55+b.xy*.38*mix(.35,1.,fine)+c.xy*.8+d.xy*.22*fine;return normalize(vec3(-g.x,1.25,-g.y));}
vec4 wshade(vec2 p,vec3 n,vec3 v,float dep,float vd,float fine){float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 rv=reflect(-v,n);vec3 skyR=mix(uHor,uTop,smoothstep(0.,.5,rv.y));
 float sp=pow(max(dot(rv,uSun),0.),380.)*3.2+pow(max(dot(rv,uSun),0.),34.)*.16;
 vec3 deep=uDeep*.85,shal=mix(uDeep*1.5,vec3(.07,.58,.6),uDay),mid=mix(uDeep*1.2,vec3(.03,.36,.48),uDay);vec3 wc=mix(shal,mid,smoothstep(.2,3.5,dep));wc=mix(wc,deep,smoothstep(3.,14.,dep));
 float crest=clamp(1.-n.y,0.,1.);wc+=vec3(.02,.2,.17)*pow(crest*6.,1.6)*uDay*.35;
 vec3 c=mix(wc,mix(uSkyC,skyR,.8),clamp(fr*1.05,0.,.92))+sp*uSpecC;
 float fn=texture2D(uNm,p*.034+vec2(uT*.006,-uT*.004)).a,fn2=texture2D(uNm,p*.11-vec2(uT*.01,uT*.012)).a;
 float band=.5+.5*sin(dep*4.2-uT*1.7+fn*5.);float foam=smoothstep(1.7,.05,dep+(fn-.5)*1.1)*mix(.55,1.,band)*smoothstep(.35,.62,fn2*.6+fn*.5);
 foam+=smoothstep(.83,.96,fn*.6+fn2*.55)*.25*fine*smoothstep(4.,12.,dep);c=mix(c,vec3(.95,.98,1.)*(uDay*.78+.22),clamp(foam,0.,1.)*.9);
 float al=mix(.42,.93,smoothstep(.2,5.5,dep))+fr*.12+sp*.15+foam*.55;return vec4(c,min(al,1.));}

  void main(){vec2 p=vW.xz;float vd=distance(uCam,vW),fine=(1.-smoothstep(30.,220.,vd))*(1.-uLow);vec3 n=wnrm(p,uT,fine);vec3 v=normalize(uCam-vW);
  float h=texture2D(uHm,(p+1000.)/2000.).r*32.-12.,dep=max(-h,0.);vec4 r=wshade(p,n,v,dep,vd,fine);
  vec3 o=mix(r.rgb,uFog,fogf(vd));gl_FragColor=vec4(pow(max(o,vec3(0.)),vec3(2.2)),r.a);}`});
 const waterO=new TH.Mesh(new TH.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),waterMat);waterO.renderOrder=2;waterO.frustumCulled=false;worldG.add(waterO);
 // ---- sky dome (the game's sky shader: sun, moon, stars) ----
 const SU={uTop:{value:new TH.Vector3()},uHor:{value:new TH.Vector3()},uSunD:{value:new TH.Vector3()},uMoonD:{value:new TH.Vector3()},uNight:{value:0},uSet:{value:0}};
 const skyMat=new TH.ShaderMaterial({uniforms:SU,side:TH.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 vD;uniform vec3 uTop,uHor,uSunD,uMoonD;uniform float uNight,uSet;
  float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
vec3 ors(vec3 d,vec3 sd,vec3 col){float q=length(d-sd);return col*(smoothstep(.0048,.0016,q)+exp(-q*q/.00016)*.32);}

  void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(uHor,uTop,smoothstep(0.,.55,y));c=mix(c,uHor*.85,smoothstep(0.,-.25,y));
  float s=max(dot(d,uSunD),0.);c+=vec3(1.,.5,.22)*pow(s,5.)*.5*uSet;c+=vec3(1.,.95,.85)*(pow(s,300.)*1.1+smoothstep(.9992,.9995,s)*3.)*(1.-uNight*.95);
  float m=max(dot(d,uMoonD),0.);c+=vec3(.92,.94,1.)*(smoothstep(.9989,.9992,m)*1.3+pow(m,60.)*.1)*uNight;
  float st=step(.9963,hs(floor(d*240.)))*smoothstep(.02,.25,y)*uNight;c+=vec3(st)*(.3+.3*hs(floor(d*240.)+1.));
  c+=(ors(d,vec3(0.51358,0.49332,-0.70205),vec3(1.0,0.62,0.38)*0.832)+ors(d,vec3(0.70988,0.24182,-0.66151),vec3(0.74,0.84,1.0)*0.880)+ors(d,vec3(0.61708,0.47824,-0.62489),vec3(0.82,0.88,1.0)*0.650)+ors(d,vec3(0.60952,0.21764,-0.76231),vec3(0.82,0.88,1.0)*0.587)+ors(d,vec3(0.60678,0.34713,-0.71506),vec3(0.82,0.88,1.0)*0.631)+ors(d,vec3(0.61876,0.35928,-0.69860),vec3(0.84,0.9,1.0)*0.643)+ors(d,vec3(0.62856,0.37383,-0.68203),vec3(0.84,0.9,1.0)*0.561))*uNight*smoothstep(.0,.12,y);
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}`});
 const skyO=new TH.Mesh(new TH.SphereGeometry(1,32,16),skyMat);skyO.frustumCulled=false;skyO.renderOrder=-1;scene.add(skyO);
 const envScene=new TH.Scene(),envSky=new TH.Mesh(new TH.SphereGeometry(1,32,16),skyMat),envGnd=new TH.Mesh(new TH.CircleGeometry(6,32).rotateX(-Math.PI/2),new TH.MeshBasicMaterial({color:0x2c5a4c}));
 envSky.frustumCulled=false;envGnd.position.y=-.3;const envVeil=new TH.Mesh(new TH.SphereGeometry(.8,24,12),new TH.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.38,side:TH.BackSide,depthWrite:false}));envVeil.renderOrder=1;envScene.add(envSky,envGnd,envVeil);const PMG=new TH.PMREMGenerator(renderer),roomEnv=scene.environment;let envRT=null,envKey='',envCD=0;
 function updEnv(dt){envCD-=dt;if(SPACE.on||/noenv|roomenv/.test(location.hash||'')){scene.environment=roomEnv;return}
  const key=[ENV.day,ENV.set,ENV.night,ENV.sunD[0],ENV.sunD[1]].map(v=>Math.round(v*25)).join(',');if(key===envKey&&envRT)return;if(envCD>0&&envRT)return;envCD=.6;envKey=key;
  envGnd.material.color.setRGB(.1+.34*ENV.day,.12+.38*ENV.day,.1+.3*ENV.day);envVeil.material.color.setRGB(.06+.8*ENV.day+.1*ENV.night,.06+.8*ENV.day+.13*ENV.night,.06+.8*ENV.day+.22*ENV.night);const rt=PMG.fromScene(envScene,.02,.05,20);if(envRT)envRT.dispose();envRT=rt;scene.environment=rt.texture}

 // ---- grass: thousands of little tufts that sway in the wind, placed around Bolt as he moves ----
 const GRS=(()=>{if(/nograss/.test(location.hash||''))return null;
  const xs=terrains.map(t=>t.pa.x0),x0=Math.min(...xs)-10,x1=Math.max(...terrains.map(t=>t.pa.x0+t.pa.size))+10,zs=terrains.map(t=>t.pa.z0),z0=Math.min(...zs)-10,z1=Math.max(...terrains.map(t=>t.pa.z0+t.pa.size))+10;
  const CS=2,MW=Math.ceil((x1-x0)/CS),MH=Math.ceil((z1-z0)/CS),mask=new Uint8Array(MW*MH);
  const mark=(ax,az,bx,bz,w)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.ceil(L/1)+1,r=Math.ceil(w/2/CS);for(let i=0;i<=n;i++){const t=i/n,cx=Math.floor((ax+(bx-ax)*t-x0)/CS),cz=Math.floor((az+(bz-az)*t-z0)/CS);
    for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){const X=cx+j,Z=cz+k;if(X>=0&&Z>=0&&X<MW&&Z<MH)mask[Z*MW+X]=1}}};
  for(const r of ROADS)for(let i=0;i+1<r.length;i++)mark(r[i][0],r[i][1],r[i+1][0],r[i+1][1],13);mark(RUNWAY[0][0],RUNWAY[0][1],RUNWAY[1][0],RUNWAY[1][1],28);mark(HQRUN[0][0],HQRUN[0][1],HQRUN[1][0],HQRUN[1][1],28);
  for(const b of boxes){for(let x=b.x0-1;x<=b.x1+1;x+=CS)for(let z=b.z0-1;z<=b.z1+1;z+=CS){const X=Math.floor((x-x0)/CS),Z=Math.floor((z-z0)/CS);if(X>=0&&Z>=0&&X<MW&&Z<MH)mask[Z*MW+X]=1}}
  const ok=(x,z)=>{const X=Math.floor((x-x0)/CS),Z=Math.floor((z-z0)/CS);if(X<0||Z<0||X>=MW||Z>=MH||mask[Z*MW+X])return false;if(inTown(x,z))return false;
   const h=H(x,z);if(h<1.1||h>34||(hqQ(x,z)<160&&h>3)||Math.abs(x-STAD[0])<52&&Math.abs(z-STAD[1])<72||dist2(x,z,VOLC[0],VOLC[1])<125||nearRoad(x,z,9))return false;
   {const tc=terrainColor(h,x,z,0);if(!(tc[1]>tc[0]*1.12&&tc[1]>tc[2]*1.18))return false}if(groundAt(x,z,h+60)>h+.25)return false;return Math.abs(H(x+1.5,z)-h)+Math.abs(H(x,z+1.5)-h)<1.3};
  // one tuft = 6 tapered blades
  const mkTuft=(nb,flw)=>{const pos=[],colr=[],nor=[],lin=v=>Math.pow(v,2.2),P3=(x,y,z,c)=>{pos.push(x,y,z);colr.push(lin(c[0]),lin(c[1]),lin(c[2]));nor.push(0,1,0)};
   for(let i=0;i<nb;i++){const a=i/nb*Math.PI+Math.random()*.5,ox=(Math.random()-.5)*.6,oz=(Math.random()-.5)*.6,h=.3+Math.random()*.38,w=.045+Math.random()*.03,lx=(Math.random()-.5)*.42,lz=(Math.random()-.5)*.42,ca=Math.cos(a),sa=Math.sin(a);
    const k=.8+Math.random()*.35,dry=Math.random()<.18,cB=[.13*k,.26*k,.08*k],cM=dry?[.42*k,.46*k,.2*k]:[.24*k,.44*k,.13*k],cT=dry?[.62*k,.6*k,.3*k]:[.42*k,.64*k,.22*k];
    const mx=ox+lx*.35,mz=oz+lz*.35,mh=h*.55,mw=w*.72;
    P3(ox-ca*w,0,oz-sa*w,cB);P3(ox+ca*w,0,oz+sa*w,cB);P3(mx+ca*mw,mh,mz+sa*mw,cM);P3(ox-ca*w,0,oz-sa*w,cB);P3(mx+ca*mw,mh,mz+sa*mw,cM);P3(mx-ca*mw,mh,mz-sa*mw,cM);
    P3(mx-ca*mw,mh,mz-sa*mw,cM);P3(mx+ca*mw,mh,mz+sa*mw,cM);P3(ox+lx,h,oz+lz,cT)}
   if(flw)for(let i=0;i<4;i++){const c=[[1,.92,.3],[1,.45,.62],[.98,.98,.95],[.72,.5,1]][(Math.random()*4)|0],x=(Math.random()-.5)*.7,z=(Math.random()-.5)*.7,y=.36+Math.random()*.2,r=.07;
    P3(x,0,z,[.15,.3,.1]);P3(x+.012,0,z,[.15,.3,.1]);P3(x,y,z,[.2,.4,.14]);for(let k=0;k<5;k++){const a0=k/5*6.283,a1=(k+1)/5*6.283;P3(x,y+.01,z,[1,.85,.25]);P3(x+Math.cos(a0)*r,y,z+Math.sin(a0)*r,c);P3(x+Math.cos(a1)*r,y,z+Math.sin(a1)*r,c)}}
   const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.Float32BufferAttribute(pos,3));geo.setAttribute('color',new TH.Float32BufferAttribute(colr,3));geo.setAttribute('normal',new TH.Float32BufferAttribute(nor,3));return geo};
  const geo=mkTuft(9,false),geoF=mkTuft(7,true);
  const gU={uT:{value:0}},mat=new TH.MeshStandardMaterial({vertexColors:true,side:TH.DoubleSide,roughness:.92,metalness:0,envMapIntensity:.3});
  mat.onBeforeCompile=sh=>{sh.uniforms.uT=gU.uT;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 gw=instanceMatrix*vec4(0.,0.,0.,1.);float sw=sin(uT*1.9+gw.x*.23+gw.z*.17)*.5+sin(uT*3.1+gw.x*.7)*.2;transformed.x+=sw*.16*position.y;transformed.z+=sw*.09*position.y;')};
  mat.customProgramCacheKey=()=>'grass1';
  const SP=MOB?1.9:1.25,RG=MOB?38:56,NC=Math.ceil(RG*2/SP),N=NC*NC,IM=new TH.InstancedMesh(geo,mat,N);IM.frustumCulled=false;IM.receiveShadow=true;IM.castShadow=false;IM.count=0;scene.add(IM);
  const IMF=new TH.InstancedMesh(geoF,mat,Math.ceil(N/6));IMF.frustumCulled=false;IMF.receiveShadow=true;IMF.count=0;scene.add(IMF);
  const m4t=new TH.Matrix4(),qt=new TH.Quaternion(),ve=new TH.Vector3(),sc=new TH.Vector3(),yA=new TH.Vector3(0,1,0);let lx=1e9,lz=1e9;
  const hs=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
  return{update(){gU.uT.value=time;const far=SPACE.on||state==='title'||eye[1]>H(eye[0],eye[2])+70;IM.visible=IMF.visible=!far;if(far)return;
   const cx=P.x+Math.sin(P.yaw)*RG*.35,cz=P.z+Math.cos(P.yaw)*RG*.35;if(Math.hypot(cx-lx,cz-lz)<3.5)return;lx=cx;lz=cz;
   let n=0,nf=0;const gx0=Math.floor((cx-RG)/SP),gz0=Math.floor((cz-RG)/SP);
   for(let i=0;i<NC;i++)for(let j=0;j<NC;j++){const gx=gx0+i,gz=gz0+j,x=(gx+hs(gx,gz))*SP,z=(gz+hs(gz,gx))*SP,dd=Math.hypot(x-cx,z-cz);if(dd>RG)continue;if(!ok(x,z))continue;
    const s=(.75+hs(gx*3,gz*7)*.7)*(1-sstep(RG*.75,RG,dd)*.6);qt.setFromAxisAngle(yA,hs(gz*5,gx*9)*6.283);ve.set(x,H(x,z)-.03,z);sc.set(s,s*(.8+hs(gx,gz*3)*.5),s);m4t.compose(ve,qt,sc);if(hs(gx*11,gz*13)<.07&&nf<IMF.instanceMatrix.count)IMF.setMatrixAt(nf++,m4t);else IM.setMatrixAt(n++,m4t)}
   IM.count=n;IM.instanceMatrix.needsUpdate=true;IMF.count=nf;IMF.instanceMatrix.needsUpdate=true}}})();
 // ---- lamp light pools at night ----
 const poolGeo=(()=>{const f=BUFSRC.get(lampPool.buf),ib=new TH.InterleavedBuffer(f,4),g=new TH.BufferGeometry();g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('aA',new TH.InterleavedBufferAttribute(ib,1,3));return g})();
 const poolMat=new TH.ShaderMaterial({uniforms:{uI:{value:0}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,
  vertexShader:`attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float vA;uniform float uI;void main(){gl_FragColor=vec4(vec3(1.,.78,.5)*vA*vA*uI,1.);}`});
 const poolO=new TH.Mesh(poolGeo,poolMat);poolO.frustumCulled=false;poolO.renderOrder=3;worldG.add(poolO);
 // ---- particles ----
 const pGeo=new TH.BufferGeometry(),pAttr=new TH.InterleavedBuffer(pdata,8);pAttr.setUsage(TH.DynamicDrawUsage);
 pGeo.setAttribute('position',new TH.InterleavedBufferAttribute(pAttr,3,0));pGeo.setAttribute('aC',new TH.InterleavedBufferAttribute(pAttr,4,3));pGeo.setAttribute('aS',new TH.InterleavedBufferAttribute(pAttr,1,7));
 const pMat=new TH.ShaderMaterial({uniforms:{uScale:{value:500}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 aC;attribute float aS;uniform float uScale;varying vec4 vC;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p;gl_PointSize=clamp(aS*uScale/p.w,1.,90.);vC=aC;}`,
  fragmentShader:`varying vec4 vC;void main(){vec2 c=gl_PointCoord-.5;float r=dot(c,c);if(r>.25)discard;gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*1.4,vC.a*smoothstep(.25,.12,r));}`});
 const pts=new TH.Points(pGeo,pMat);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
 // ---- post processing ----
 let comp=null,bloom=null,fxaa=null,grade=null;const PHONEFX=MOB||/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 let ssao=null;function mkComp(){if(!X.EffectComposer)return;comp=new X.EffectComposer(renderer);
  comp.addPass(new X.RenderPass(scene,camera));
  if(X.ShaderPass)comp.addPass(new X.ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);bool bad=isnan(c.r)||isnan(c.g)||isnan(c.b)||isinf(c.r)||isinf(c.g)||isinf(c.b)||!(abs(c.r)+abs(c.g)+abs(c.b)<1e5);if(bad)c=vec4(0.,0.,0.,1.);gl_FragColor=vec4(clamp(c.rgb,0.,40.),1.);}'}));
  const HF=location.hash||'';if(X.GTAOPass&&!MOB&&!/noao/.test(HF)){try{const ao=new X.GTAOPass(scene,camera,innerWidth,innerHeight);ao.updateGtaoMaterial({radius:2.2,distanceExponent:1.5,thickness:4,scale:1.1,samples:12,distanceFallOff:1});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,rings:2,samples:12});ao.blendIntensity=.9;const ov=ao.overrideVisibility.bind(ao);ao.overrideVisibility=function(){ov();for(const o of OBJS)if(o.userData.noAO)o.visible=false};comp.addPass(ao);R3S.ao=ao}catch(e){console.warn('AO off',e)}}
  grade=new X.ShaderPass({uniforms:{tDiffuse:{value:null},uSat:{value:1.12},uCon:{value:1.06}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D tDiffuse;uniform float uSat,uCon;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=max(mix(vec3(l),c.rgb,uSat),0.);c.rgb=pow(c.rgb,vec3(uCon));vec2 q=vUv-.5;c.rgb*=1.-dot(q,q)*.38;gl_FragColor=c;}'});
  bloom=new X.UnrealBloomPass(new TH.Vector2(256,256),.35,.55,.82);comp.addPass(bloom);if(!/nograde/.test(HF))comp.addPass(grade);
  if(X.ShaderPass&&X.FXAAShader){fxaa=new X.ShaderPass(X.FXAAShader);comp.addPass(fxaa)}comp.addPass(new X.OutputPass())}
 mkComp();
 r3Resize=()=>{const fancy=S.gfx==='fancy',dpr=S.gfx==='low'?Math.min(devicePixelRatio||1,1)*.7:Math.min(devicePixelRatio||1,fancy?(PHONEFX?1.75:1.5):1);const w=innerWidth,h=innerHeight;
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);W_=Math.round(w*dpr);H_=Math.round(h*dpr);if(comp){comp.setPixelRatio(dpr);comp.setSize(w,h)}if(R3S&&R3S.ao)R3S.ao.setSize(w*dpr,h*dpr);
  if(fxaa)fxaa.material.uniforms.resolution.value.set(1/(w*dpr),1/(h*dpr));renderer.shadowMap.enabled=fancy;sun.castShadow=fancy};
 r3Resize();
 // ---- per-node mirror ----
 const OBJS=[],SHOTO=[];let stamp=0;const tmpC=new TH.Color();
 const setC=(c,a)=>c.setRGB(a[0],a[1],a[2],TH.SRGBColorSpace);
 render3=function(){
  const boostF=(P.mode===1&&P.boostT>0||inp.boost&&P.mode>0&&Math.abs(P.spd)>6)?.09:0;FOVY=SPACE.fov||clamp(1.25-W_/H_*.15,.82,1.15)+boostF;
  for(const r of ROOTS)if(r.bill)r.r[1]=Math.atan2(eye[0]-r.p[0],eye[2]-r.p[2])+(r.billF?Math.PI:0);
  opq.length=0;trn.length=0;for(const r of ROOTS)if(!r.noWalk&&(SPACE.on?(r.space||r===player):!r.space))walk(r,IDENT,opq,trn);
  const UW=!SPACE.on&&eye[1]<-.3&&H(eye[0],eye[2])<eye[1];FOGC=SPACE.on?[0,0,0]:UW?[.03,.19,.28]:ENV.fog;FOGR=SPACE.on?[20000,40000]:UW?[3,80]:OM.on?[900,4200]:S.gfx==='low'?[170,760]:[320,1500];
  camera.fov=FOVY*180/Math.PI;camera.aspect=W_/H_;camera.near=NEAR;camera.far=SPACE.on?42000:OM.on?FAR:S.gfx==='low'?FAR_LOW:FAR;camera.position.set(eye[0],eye[1],eye[2]);camera.lookAt(tgt[0],tgt[1],tgt[2]);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // environment
  const fc=setC(tmpC,FOGC).clone();if(!scene.fog)scene.fog=new TH.Fog(fc,FOGR[0],FOGR[1]);scene.fog.color.copy(fc);scene.fog.near=FOGR[0];scene.fog.far=FOGR[1];scene.background=fc;
  setC(sun.color,ENV.sunC.map(v=>Math.min(1,v*1.25)));sun.intensity=SPACE.on?3.2:1.2+2.1*ENV.day+1.3*ENV.night;if('environmentIntensity' in scene)scene.environmentIntensity=SPACE.on?.5:.1+.38*ENV.day+.25*ENV.night;
  setC(hemi.color,ENV.ambS);setC(hemi.groundColor,ENV.ambG);hemi.intensity=SPACE.on?1.4:1+.8*ENV.day+2.6*ENV.night;
  const L=ENV.L,fx=state==='title'?0:P.x+Math.sin(P.yaw)*30,fz=state==='title'?0:P.z+Math.cos(P.yaw)*30,fy=state==='title'?10:clamp(P.y,0,60);
  sun.target.position.set(fx,fy,fz);sun.position.set(fx+L[0]*400,fy+L[1]*400,fz+L[2]*400);sun.target.updateMatrixWorld();
  U.uNight.value=ENV.night;U.uWT.value=time;U.uDayW.value=ENV.day;const ei=SPACE.on?.7:.15+.35*ENV.day;MAT.envMapIntensity=MATR.envMapIntensity=ei;for(const k in MATA)MATA[k].envMapIntensity=ei;
  // sky
  skyO.visible=!UW;skyO.position.copy(camera.position);skyO.scale.setScalar(camera.far*.9);SU.uTop.value.fromArray(ENV.top);SU.uHor.value.fromArray(ENV.hor);SU.uSunD.value.fromArray(ENV.sunD);SU.uMoonD.value.fromArray(ENV.moonD);
  heroL.position.set(PLIGHT[0],PLIGHT[1],PLIGHT[2]);heroL.intensity=PLIGHT[3]*38;heroL.visible=PLIGHT[3]>.01;
  SU.uNight.value=SPACE.on?1:ENV.night;SU.uSet.value=ENV.set;WU.uTop.value.fromArray(ENV.top);WU.uHor.value.fromArray(ENV.hor);updEnv(1/60);if(GRS)GRS.update();
  // world
  worldG.visible=!SPACE.on;if(!SPACE.on){syncSet(worldSet,MAT);syncSet(roadSet,MATR);syncTerrain();
   WU.uCam.value.set(eye[0],eye[1],eye[2]);WU.uSun.value.fromArray(ENV.L);WU.uFog.value.fromArray(FOGC);WU.uFogR.value.set(FOGR[0],FOGR[1]);WU.uT.value=time;WU.uDay.value=ENV.day;WU.uLow.value=S.gfx==='low'?1:0;
   WU.uDeep.value.fromArray(ENV.deep);WU.uSkyC.value.fromArray(ENV.skyC);WU.uSpecC.value.fromArray(ENV.spec);poolO.visible=ENV.night>.05;poolMat.uniforms.uI.value=ENV.night*1.3}
  // nodes
  stamp++;const put=(n,alpha)=>{let o=n.o3;if(!o||o.userData.m!==n.mesh){if(o){scene.remove(o)}const g=geoOf(n.mesh);if(!g)return;
    o=new TH.Mesh(g,n.mesh.tex?texMat(n.mesh.tex):MAT);o.matrixAutoUpdate=false;o.userData.m=n.mesh;n.o3=o;scene.add(o);OBJS.push(o);o.castShadow=!n.noShadow&&!n.mesh.tex;o.receiveShadow=true}
   o.matrix.fromArray(n.W);o.matrixWorldNeedsUpdate=true;o.visible=true;o.userData.st=stamp;const mo=n.mo;o.userData.noAO=!!mo;
   if(mo&&!n.mesh.tex){const mm=mo.mat||(mo.mat=mkMat(null,true));mm.userData.uMo.value.set(mo.k,mo.H,mo.base,mo.dir);mm.userData.uMc.value.set(mo.c[0],mo.c[1],mo.c[2],mo.seed);o.material=mm;o.castShadow=false}
   else{if(!n.mesh.tex)o.material=alpha<1?matA(alpha):MAT;o.castShadow=!n.noShadow&&!n.mesh.tex}};
  for(const n of opq)put(n,1);for(const n of trn)put(n,n.alpha);
  for(let i=OBJS.length-1;i>=0;i--){const o=OBJS[i];if(o.userData.st!==stamp){o.visible=false;if(o.userData.dead){scene.remove(o);OBJS.splice(i,1)}}}
  // shots
  shots.forEach((s,i)=>{let o=SHOTO[i];const g=geoOf(SHOTM[s.k]);if(!o){o=new TH.Mesh(g,MAT);o.matrixAutoUpdate=false;o.castShadow=true;scene.add(o);SHOTO[i]=o}o.geometry=g;
   const sp=Math.hypot(s.vx,s.vz);compose(SM,s.x,s.y,s.z,-Math.atan2(s.vy,sp),Math.atan2(s.vx,s.vz),0,1,1,1);o.matrix.fromArray(SM);o.matrixWorldNeedsUpdate=true;o.visible=true});
  for(let i=shots.length;i<SHOTO.length;i++)SHOTO[i].visible=false;
  // particles
  let k=0;for(const p of parts){const a=clamp(p.life/p.max*1.4,0,1);pdata[k]=p.x;pdata[k+1]=p.y;pdata[k+2]=p.z;pdata[k+3]=p.c[0];pdata[k+4]=p.c[1];pdata[k+5]=p.c[2];pdata[k+6]=a;pdata[k+7]=p.s;k+=8}
  pAttr.needsUpdate=true;pGeo.setDrawRange(0,parts.length);pMat.uniforms.uScale.value=H_*.9;
  // draw
  if(comp&&S.gfx==='fancy'&&!PHONEFX){bloom.strength=lerp(.3,.55,ENV.night)+(OM.on?.6:0);comp.render()}else renderer.render(scene,camera)};
 R3S.forget=n=>{if(n.o3){n.o3.userData.dead=true;n.o3.visible=false;n.o3=null}};
 window.__r3={renderer,scene,camera,sun,hemi,WU,skyO,heroL};
})()}


// ---- debug views for testing the new renderer: add #v1..#v6 to the address ----
if(window.BI_DEBUG&&/^#v\d/.test(location.hash||'')){const v=location.hash.slice(1,3);setTimeout(()=>{startGame();S.tmode='fixed';if(/fancy/.test(location.hash)){S.gfx='fancy';S.gfxSet=true;applyGfx()}if(/fast/.test(location.hash)){S.gfx='fast';S.gfxSet=true;applyGfx()}if(/slowtf/.test(location.hash))window.__trSlow=.12;
 const V={v1:[.36,0,[-150,120,180,0,0,0],2,[-60,60,120]],v2:[.36,0,[-744,8,68,-750,6,60],0,[-750,4.1,60]],v3:[.42,0,[-700,40,110,-760,6,195],0,[-750,4.2,170]],v4:[.4,0,[230,60,-220,335,6,-335],0,[250,6,-250]],v5:[.9,0,[-150,120,180,0,0,0],2,[-60,60,120]],v6:[.3,0,[3,10,72,0,6,0],1,[0,5.2,20]],v9:[.42,0,[2,9,-112,0,3,-190],1,[0,5.2,-140]],v7:[.4,0,null,0,[0,0,0]],v8:[.4,0,null,4,[0,0,0]]}[v];
 if(v==='v0'){ENV.tod=.4;transform(/heli/.test(location.hash)?2:4,true);P.x=108;P.z=279;P.y=/heli/.test(location.hash)?14:0;P.yaw=Math.PI*.5;setTimeout(()=>{const k=SHARKS[0];if(sharkSpawn(k)){k.x=P.x+16;k.z=P.z+8}},800);return}
 if(!V)return;ENV.tod=/night/.test(location.hash)?.98:V[0];if(v==='v7'){enterSpace();return}if(v==='v8'){S.own.sub=true;transform(4,true);P.x=WRECK.x+20;P.z=WRECK.z+20;P.y=0;P.yaw=Math.atan2(WRECK.x-P.x,WRECK.z-P.z);tryDive();P.y=-7;return}
 transform(V[3],true);P.x=V[4][0];P.y=V[4][1];P.z=V[4][2];P.yaw=Math.PI;camOv=V[2];if(/orion/.test(location.hash))camOv=[0,40,0,61.9,75.9,-69.9];if(/mid/.test(location.hash))camOv=[V[4][0]+7,V[4][1]+5,V[4][2]+9,V[4][0],V[4][1]+1.6,V[4][2]];else if(/close/.test(location.hash))camOv=[V[4][0]+2.6,V[4][1]+2.4,V[4][2]+3.6,V[4][0],V[4][1]+1.6,V[4][2]];toast('Debug view '+v,2)},600)}
function frame(now){if(S.gfx==='low'&&now-last<29){requestAnimationFrame(frame);return}const dt=Math.min(.05,Math.max(0,(now-last)/1000));const raw=(now-last)/1000;last=now;
 if(window.BI_DEBUG){const d=window.__dbgF||(window.__dbgF={n:0,t:0});d.n++;d.t+=raw;if(d.t>1){const el=document.getElementById('dbg');if(el)el.textContent=(R3?'3D+ ':'classic ')+Math.round(d.n/d.t)+' fps'+(R3&&window.__r3?' · '+window.__r3.renderer.info.render.calls+' draws':'')+' · P '+(P.x|0)+','+(P.y|0)+','+(P.z|0)+' m'+P.mode+' v'+player.vis+' tr'+P.tr.toFixed(2)+' s'+F.list[P.mode].s[0].toFixed(2)+' st '+state+(R3&&window.__r3?' obj'+window.__r3.scene.children.length:'')+(errBox.textContent?' · '+errBox.textContent.slice(0,120):'');d.n=0;d.t=0}}
 try{pollPad();coopFrame(dt);const live=state==='play';if(!live){if(GAL.on)galStop();YBTN.classList.add('hide');TUTS.classList.add('hide');tutKey=''}if(live){step(dt);stepV5(dt);stepV12(dt);stepV13(dt);stepShots(dt);stepLifts(dt);stepTraffic(dt);stepPeds(dt);stepCows(dt);ambient(dt);
   coinTick+=dt;if(coinTick>15){coinTick=0;const n=built.filter(b=>b.it.t==='fountain').length;if(n){addCoins(n);SFX.coin()}}
   saveT+=dt;if(saveT>10){saveT=0;save()}
   if(!perf.done&&!S.gfxSet&&(FX.on||R3&&S.gfx!=='low')){perf.t+=Math.min(raw,.5);perf.n++;if(perf.t>8){perf.done=true;if(perf.t/perf.n>1/24){const nx=S.gfx==='fancy'?'fast':'low';S.gfx=nx;applyGfx();if(nx==='fast'&&R3){perf.done=false;perf.t=perf.n=0}if(!window.BI_DEBUG)toast('Switched to '+(nx==='low'?'Low':'Fast')+' graphics so the game runs smoother. You can change it in the pause menu.',5)}}}}
  else if(state==='title'){stepTraffic(dt);stepPeds(dt);stepCows(dt)}
  else if(state==='cutscene'){stepCut(dt);stepBeams(dt);stepParts(dt)}
  music();
  if(live||state==='title')stepLife(dt);const cs=state==='cutscene';envUpdate(live||state==='title'||cs?dt:0);animate(live||state==='title'||cs?dt:0);if(live||state==='title')stepParts(dt);camera(live||state==='title'||cs?dt:0);if(R3&&render3)render3();else render();drawMap();if(AC)engine()}
 catch(e){errBox.style.display='block';errBox.textContent='Error: '+e.message+'\n'+(e.stack||'').split('\n').slice(0,3).join('\n');console.error(e)}
 requestAnimationFrame(frame)}
/* =====================================================================
   V5: friends, submarine + sea floor, cannon tiers, Hyper Laser, Omega,
       rocket launch and the space station
   ===================================================================== */
const VNAME={sport:'sports car',race:'race car',dump:'dump truck',icecream:'ice cream truck',monster:'monster truck',police:'police car',fire:'fire truck',bus:'school bus',tow:'tow truck',jeep:'jeep'};
const FRIENDS=[
 {id:'turbo',name:'Turbo',style:'m',car:'sport',c:{main:0xff7a1a,second:0xf4f6f8,trim:0x2b2f36,eyes:0x67f0ff},from:null},
 {id:'dash',name:'Dash',style:'f',car:'race',c:{main:0x8b5cf6,second:0xffd166,trim:0xe8ecf0,eyes:0xff9ec7},from:'t2'},
 {id:'boulder',name:'Boulder',style:'m',car:'dump',c:{main:0xe08a00,second:0x6b7785,trim:0x3a3d42,eyes:0xffd166},from:'t3'},
 {id:'sunny',name:'Sunny',style:'f',car:'icecream',c:{main:0xff9ec7,second:0x7fe0c4,trim:0xf4f6f8,eyes:0xff5d8f},from:'t4'},
 {id:'rumble',name:'Rumble',style:'m',car:'monster',c:{main:0x2fb36a,second:0x23262b,trim:0xc0c7cf,eyes:0x9be15d},from:'t5'},
 {id:'nova',name:'Nova',style:'f',car:'police',c:{main:0x1e2a4a,second:0xf4f6f8,trim:0xc0c7cf,eyes:0x67b7ff},from:'f1'},
 {id:'blaze',name:'Blaze',style:'m',car:'fire',c:{main:0xd62828,second:0xf4f6f8,trim:0xc0c7cf,eyes:0xffd166},from:'k1'},
 {id:'scoop',name:'Scoop',style:'f',car:'bus',c:{main:0xf2b70f,second:0x2b2f36,trim:0xc0c7cf,eyes:0xffe066},from:'m3'},
 {id:'winch',name:'Winch',style:'m',car:'tow',c:{main:0x17b3a3,second:0xffd166,trim:0x3a3d42,eyes:0x67f0ff},from:'m6'},
 {id:'skye',name:'Skye',style:'f',car:'jeep',c:{main:0x67b7ff,second:0xf4f6f8,trim:0x3a3d42,eyes:0xffffff},from:'m9'}];

// ---------- who the friends are: random car-game names, a personality each, a weapon to match, and their own vehicle ----------
const FN_M=['Axle','Piston','Torque','Nitro','Blitz','Drift','Rally','Clutch','Diesel','Rocket','Thunder','Gizmo','Sprocket','Throttle','Ace','Duke','Bandit','Scout','Ranger','Buzz','Rusty','Tank','Gears','Chrome','Apex','Hunter','Zoom','Boost','Comet','Flash','Storm','Skid','Revv','Dynamo','Crank','Sarge','Rivet','Moose','Gunner','Turbo'];
const FN_F=['Ruby','Nova','Luna','Pepper','Zara','Jade','Penny','Stella','Ivy','Skye','Daisy','Echo','Pixel','Sunny','Raven','Willow','Breeze','Juno','Zippy','Tess','Roxy','Lexi','Kit','Dottie','Goldie','Misty','Indy','Sadie','Trixie','Dash'];
const PERS={
 brave:{t:'Brave',d:'always first into the action',w:'rocket',rate:2.2,dist:.85,lines:['Leave it to me!','Charge!','Nothing scares me!']},
 speedy:{t:'Speedy',d:'loves going fast and racing',w:'rapid',rate:.35,dist:1,lines:['Race you there!','Too slow!','Zoom zoom!']},
 shy:{t:'Shy',d:'quiet, but always there for you',w:'bubble',rate:1.6,dist:1.45,lines:['Um... hi.','I will stay back here.','That was kind of fun.']},
 goofy:{t:'Goofy',d:'does silly tricks all the time',w:'confetti',rate:1.4,dist:1.1,lines:['Watch this trick!','Wheee!','Did I do it right?']},
 clever:{t:'Clever',d:'thinks first and spots things fast',w:'laser',rate:.9,dist:1.05,lines:['I have a plan.','Target spotted.','Smart move, Bolt.']},
 gentle:{t:'Gentle',d:'loves helping people',w:'water',rate:.5,dist:1.2,lines:['Everyone okay?','I can help with that.','Be kind today!']},
 grumpy:{t:'Grumpy but kind',d:'grumbles, then helps anyway',w:'cannon',rate:2.6,dist:1.15,lines:['Hmph. Fine, I will help.','Do not get used to it.','...that was nice of you.']},
 cheerful:{t:'Cheerful',d:'happy about everything',w:'firework',rate:1.2,dist:1,lines:['Best day ever!','Yay, teamwork!','You are awesome!']},
 protective:{t:'Protective',d:'keeps an eye on the team',w:'net',rate:1.5,dist:.9,lines:['I have your back.','Stay safe, Bolt.','All clear.']},
 jokester:{t:'Jokester',d:'tells jokes and pranks the bad guys',w:'pie',rate:1.3,dist:1.1,lines:['Why did the robot cross the road? Batteries!','Pie for everyone!','Ha! Got them!']}};
const FWEAP={rocket:'rocket launcher',rapid:'rapid blaster',bubble:'bubble gun',confetti:'confetti cannon',laser:'laser',water:'water cannon',cannon:'big cannon',firework:'firework launcher',net:'net launcher',pie:'pie flinger'};
// each friend: personality and own vehicle. air friends fly (jet, plane or helicopter); ground friends drive their car/truck/bus
const FDATA={turbo:['speedy','g','sport'],dash:['brave','a','jet'],boulder:['grumpy','g','dump'],sunny:['cheerful','g','icecream'],rumble:['goofy','g','monster'],
 nova:['clever','a','heli'],blaze:['protective','g','fire'],scoop:['gentle','g','bus'],winch:['jokester','a','plane'],skye:['shy','a','jet']};
const AVNAME={jet:'jet',plane:'propeller plane',heli:'helicopter'};
if(!S.fname||typeof S.fname!=='object')S.fname={};
(()=>{const used=new Set(Object.values(S.fname));for(const f of FRIENDS){if(!S.fname[f.id]){const pool=(f.style==='f'?FN_F:FN_M).filter(n=>!used.has(n));const n=pool[(Math.random()*pool.length)|0]||f.name;S.fname[f.id]=n;used.add(n)}
 const d=FDATA[f.id]||['cheerful','g',f.car];f.name=S.fname[f.id];f.pers=d[0];f.kind=d[1];f.air=d[1]==='a'?d[2]:null;if(!f.air)f.car=d[2];f.veh=f.air?AVNAME[f.air]:VNAME[f.car]}})();
const missionName=id=>{const m=MISSIONS.find(x=>x.id===id);return m?m.name:id};
if(!Array.isArray(S.friends))S.friends=[];if(!S.friends.includes('turbo'))S.friends.unshift('turbo');
for(const f of FRIENDS)if(f.from&&S.mdone[f.from]&&!S.friends.includes(f.id))S.friends.push(f.id);
if(!S.friends.includes(S.buddy))S.buddy='turbo';
if(!S.cannon||!(S.cannon==='basicCannon'||S.own[S.cannon]))S.cannon=S.own.megaCannon?'megaCannon':'basicCannon';

function unlockFriendFor(id){const f=FRIENDS.find(x=>x.from===id);if(!f||S.friends.includes(f.id))return;S.friends.push(f.id);const can=S.out.length<maxOut();if(can)S.out.push(f.id);spawnFriends();save();
 queueModal({title:`${f.name} joined the team!`,html:`<p><b>${f.name}</b> is a <b>${PERS[f.pers].t.toLowerCase()}</b> robot friend who turns into a <b>${f.veh}</b> and carries a <b>${FWEAP[PERS[f.pers].w]}</b>. ${can?f.name+' is coming exploring with you, and transforms when Bolt does!':'You already have '+maxOut()+' friends with you, so '+f.name+' will wait at Robot HQ. Talk to Shauncie there to switch friends.'}</p><p class="tiny">${S.friends.length} of 10 friends found</p>`})}
function friendsHTML(){const mo=maxOut();return `<h3 class="fh">Robot friends (${S.friends.length}/10) • ${S.out.length} of ${mo>9?'all':mo} out</h3><div class="flist">${FRIENDS.map(f=>{const has=S.friends.includes(f.id),on=S.out.includes(f.id);
 return `<div class="fi ${has?'':'lock'} ${on?'on':''}"><span class="fd" style="background:${hex6(f.c.main)};border-color:${hex6(f.c.second)}"></span><span class="fn"><b>${has?f.name:'???'}</b><small>${has?PERS[f.pers].t+' • '+f.veh+' • '+FWEAP[PERS[f.pers].w]:'Win: '+missionName(f.from)}</small></span>${has?`<button data-buddy="${f.id}" ${!on&&S.out.length>=mo?'disabled':''}>${on?'Send home':'Take along'}</button>`:''}</div>`}).join('')}</div><p class="tiny">Friends who stay home drive and fly around town helping people, or work at Robot HQ. Ask Shauncie where they are.</p>`}
function bindFriends(){document.querySelectorAll('[data-buddy]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.buddy;if(S.out.includes(id))S.out=S.out.filter(x=>x!==id);else if(S.out.length<maxOut())S.out.push(id);spawnFriends();save();SFX.hook();closePanel();openMissions()}))}

// ---------- submarine ----------
const BUB=[[.85,.95,1],[1,1,1],[.7,.9,1]];
function tryDive(){if(P.sub)return;if(!S.own.sub){if(hintT<=0){toast('Buy the Submarine at Shop Island (Boat tab) to dive under water!',3.5);hintT=4}return}
 if(H(P.x,P.z)>-5){if(hintT<=0){toast('Too shallow here. Find deeper water to dive.',2.5);hintT=3}return}
 P.sub=true;P.vy=-5;SFX.splash();emit(P.x,.3,P.z,30,SPLASH,7,.7,.8,8,3);modeUI();if(!once.dive){once.dive=1;toast('Diving! Hold Rise to go up. Look for the sunken ship!',4)}}
function surface(){P.sub=false;P.y=0;P.vy=2;SFX.splash();emit(P.x,.3,P.z,30,SPLASH,7,.7,.8,8,3);modeUI()}
// sea floor scenery
const FISH=[],WRECK={x:0,z:0,y:0,chest:null,lid:null};
(()=>{const coralC=[0xff6f61,0xffb347,0xff8fd1,0xb084ff,0x5ee0c8,0xffe066,0xff5d8f];const pk=a=>a[(R()*a.length)|0];let n=0;
 const g=new GB();
 for(let z=-700;z<=700&&n<900;z+=15)for(let x=-700;x<=700&&n<900;x+=15){const px=x+(R()-.5)*12,pz=z+(R()-.5)*12,h=H(px,pz);if(h>-4.5||h<-11.9)continue;if(R()>.45)continue;n++;
  const k=R();
  if(k<.42){const c1=pk(coralC),c2=pk(coralC);for(let i=0;i<3+(R()*3|0);i++){const ox=(R()-.5)*2.4,oz=(R()-.5)*2.4,s=.4+R()*.7,hh=H(px+ox,pz+oz);
    const t=R();if(t<.35)g.add(SPHM,col(c1),[px+ox,hh+s*.6,pz+oz],[s,s*.8,s]);else if(t<.7){for(let b=0;b<3;b++)g.add(CYL7,col(c2),[px+ox,hh+s*1.2,pz+oz],[.14*s+.06,s*2.4,.14*s+.06],[(R()-.5)*.9,R()*3,(R()-.5)*.9])}
    else g.add(CONE7,col(c1),[px+ox,hh+s,pz+oz],[s*.7,s*2,s*.7])}}
  else if(k<.78){const hh=H(px,pz);for(let i=0;i<2+(R()*3|0);i++){const ox=(R()-.5)*2,oz=(R()-.5)*2,L=Math.min(-hh-1.2,3+R()*6);if(L<1)continue;
    g.add(BOX,col(pk([0x2f8f4a,0x3aa655,0x5a9e3a,0x237a3e])),[px+ox,hh+L/2,pz+oz],[.35,L,.08],[(R()-.5)*.25,R()*3,(R()-.5)*.25],{t:T.leaf,r:1})}}
  else{const s=.8+R()*2,hh=H(px,pz);g.add(SPHM,col(pk([0x8a8f96,0x6f747a,0x9aa0a6])),[px,hh+s*.3,pz],[s,s*.6,s*.9],[0,R()*3,0],{t:T.concrete,r:1})}}
 // shipwreck in the deepest calm spot we can find
 let best=null;for(let a=0;a<64;a++){for(const rr of [420,470,520,560]){const x=Math.cos(a/64*Math.PI*2+.4)*rr,z=Math.sin(a/64*Math.PI*2+.4)*rr,h=H(x,z);if(h<-9&&h>-11.95&&Math.abs(H(x+8,z)-h)<1.5){best=[x,z,h];break}}if(best)break}
 if(!best)best=[0,560,-11];WRECK.x=best[0];WRECK.z=best[1];WRECK.y=best[2];const wx=best[0],wz=best[1],wy=best[2];
 const WD={t:T.wood,r:2};const hull=[0x6b4426,0x5c3a1e,0x7d5130];
 g.add(BOX,col(hull[0]),[wx,wy+1.4,wz],[5,2.6,15],[.05,.6,.28],WD);g.add(CONE,col(hull[1]),[wx+Math.sin(.6)*8.6,wy+1.6,wz+Math.cos(.6)*8.6],[2.5,3.4,1.3],[Math.PI/2,.6,.28],WD);
 g.add(BOX,col(hull[2]),[wx,wy+2.8,wz],[4.6,.25,14],[.05,.6,.28],WD);g.add(CYL7,col(hull[1]),[wx+Math.sin(.6)*1.5,wy+6,wz+Math.cos(.6)*1.5],[.25,7,.25],[.2,.6,.5]);
 g.add(CYL7,col(hull[1]),[wx-Math.sin(.6)*5,wy+2,wz-Math.cos(.6)*5],[.25,6,.25],[1.3,.6,.2]);g.add(BOX,col(0xd9d2c0,.0),[wx+Math.sin(.6)*1.8,wy+7.5,wz+Math.cos(.6)*1.8],[3,2.4,.05],[.2,.6,.5]);
 for(let i=0;i<6;i++)g.add(BOX,col(hull[i%3]),[wx+(R()-.5)*14,wy+.3,wz+(R()-.5)*14],[.6,.2,2.5+R()*2],[0,R()*3,0],WD);
 const wreckMesh=meshOf(g);const wn=addRoot(node(wreckMesh));wn.noShadow=true;
 const cx=wx+Math.sin(.6+1.57)*4.5,cz=wz+Math.cos(.6+1.57)*4.5,cy=H(cx,cz);
 const chest=addRoot(node(build(q=>{q.add(BOX,col(0x8a5a33),[0,.55,0],[1.8,1.1,1.2],0,{t:T.wood,r:1});q.add(BOX,col(0xd4a017),[0,.55,.61],[.3,.4,.04]);for(const s of [-1,1])q.add(BOX,col(0xd4a017),[s*.75,.55,0],[.1,1.12,1.22])})));
 chest.p=[cx,cy,cz];chest.r=[0,.6,0];const lid=kid(chest,build(q=>{q.add(BOX,col(0x7a5230),[0,.18,.6],[1.85,.36,1.25],0,{t:T.wood,r:1});q.add(SPHL,col(0xffd166,1),[0,-.05,.6],[.6,.2,.4])}),[0,1.1,-.6]);
 WRECK.chest=chest;WRECK.lid=lid;WRECK.cx=cx;WRECK.cz=cz;WRECK.cy=cy;if(S.wreck)lid.r[0]=-1.6;
 // fish schools
 const fishM=[0xffb347,0x67b7ff,0xff6f61,0xffe066].map(c=>build(q=>{q.add(SPHM,col(c),Z3,[.35,.45,.9]);q.add(BOX,col(c),[0,0,-.95],[.05,.6,.5]);q.add(SPHL,col(0x111111),[.22,.12,.45],[.08,.08,.08]);q.add(SPHL,col(0x111111),[-.22,.12,.45],[.08,.08,.08])}));
 for(let s=0;s<10;s++){let cxs=0,czs=0,hh=0,tries=0;do{const a=R()*Math.PI*2,rr=380+R()*240;cxs=Math.cos(a)*rr;czs=Math.sin(a)*rr;hh=H(cxs,czs);tries++}while(hh>-7&&tries<40);
  const mesh=fishM[s%4];for(let i=0;i<9;i++){const n=addRoot(node(mesh));n.noShadow=true;FISH.push({n,cx:cxs,cz:czs,y:hh*.55,r:5+R()*5,a:R()*6.3,sp:(.5+R()*.4)*(s%2?1:-1),dy:R()*6})}}})();
/* ---------- sharks: they cruise in, circle with their fin up, then lunge. Shoot them to scare them off ---------- */
const SHARKS=[];let sharkT=-8,sharkInfo=false;
function sharkMesh(){return build(g=>{const B=col(0x6d87a0),W=col(0xf1f4f6),D=col(0x2b3440);
 g.add(SPH,B,[0,0,0],[.95,.85,2.7]);g.add(SPH,W,[0,-.3,.35],[.8,.55,2.3]);g.add(SPH,B,[0,.05,2.35],[.62,.5,.85]);
 g.add(TBX(.16,.04,1.6,.34,1.35,-.55),B,[0,1.35,-.2]);for(const s of [-1,1]){g.add(TBX(.12,.04,.9,.3,1.3,-.3),B,[s*1.05,-.42,.75],O3,[0,0,s*1.25]);
  g.add(SPHL,col(0x111418),[s*.47,.3,1.95],[.15,.17,.15]);g.add(SPHL,col(0xffffff,.6),[s*.5,.36,2.02],[.05,.05,.05]);g.add(BOX,D,[s*.82,.05,1.35],[.04,.4,.06],[0,s*.2,0]);g.add(BOX,D,[s*.84,.05,1.15],[.04,.36,.06],[0,s*.2,0])}})}
const SHARKM=sharkMesh(),SHARKT=build(g=>{const B=col(0x6d87a0);g.add(TBX(.14,.04,.7,.28,1.6,-.55),B,[0,.6,-.55],O3,[-.25,0,0]);g.add(TBX(.12,.04,.55,.22,1.0,-.35),B,[0,-.42,-.45],O3,[Math.PI+.35,0,0]);g.add(SPH,B,[0,0,-.1],[.35,.4,.7])}),
 SHARKJ=build(g=>{g.add(SPH,col(0x8a2a2a),[0,.02,.35],[.45,.1,.55]);for(let i=0;i<7;i++){const a=(i/6-.5)*2.2;g.add(CONE7,col(0xffffff),[Math.sin(a)*.42,.14,.38+Math.cos(a)*.42],[.06,.16,.06],[Math.PI,0,0])}g.add(SPH,col(0xf1f4f6),[0,-.08,.35],[.5,.12,.6])});
for(let i=0;i<4;i++){const root=addRoot(node(SHARKM)),tail=kid(root,SHARKT,[0,0,-2.55]),jaw=kid(root,SHARKJ,[0,-.32,1.7]);root.vis=false;
 SHARKS.push({root,tail,jaw,x:0,y:-1.4,z:0,yaw:0,st:'away',t:0,a:0,sp:0,alive:false,id:i})}
function sharkWater(){if(state!=='play'||SPACE.on||CUT)return false;const deep=H(P.x,P.z)<-2.5;if(!deep)return false;
 if(P.mode===4)return true;if((P.mode===0||P.mode===1)&&P.wet)return true;if(P.mode===5&&(ANIM[S.animal]||{}).cat==='swim'&&P.y<1)return true;return false}
function sharkSpawn(k){for(let tries=0;tries<14;tries++){const a=Math.random()*6.283,d=70+Math.random()*25,x=P.x+Math.sin(a)*d,z=P.z+Math.cos(a)*d;if(H(x,z)<-5){k.x=x;k.z=z;k.y=P.sub?P.y-1:-1.45;k.yaw=Math.atan2(P.x-x,P.z-z);k.st='come';k.t=0;k.alive=true;k.root.vis=true;return true}}return false}
function scareShark(k){if(k.st==='flee'||k.st==='away')return;k.st='flee';k.t=0;k.alive=false;k.jump=1;emit(k.x,Math.max(k.y,0)+.6,k.z,26,SPLASH,7,.6,.8,7,3);emit(k.x,Math.max(k.y,0)+1.5,k.z,10,GOLD,5,.45,.7,-1,2);
 tone(700,300,.25,'square',.06);tone(400,180,.3,'triangle',.06,.08);addCoins(5);addXP(10);if(!once.sharkScare){once.sharkScare=1;toast('You scared the shark away! +5 coins',2.5)}}
function sharkHit(x,y,z,r){for(const k of SHARKS){if(!k.alive)continue;const dx=k.x-x,dz=k.z-z;if(dx*dx+dz*dz<(2.6+r)**2&&y<k.y+2.8&&y>k.y-1.8)return k}return null}
function stepSharks(dt){const inSea=sharkWater();
 if(inSea){sharkT+=dt;if(sharkT>0&&!SHARKS.some(k=>k.st!=='away')){const k=SHARKS.find(q=>q.st==='away');if(k&&sharkSpawn(k)){sharkT=-(22+Math.random()*14);if(!sharkInfo){sharkInfo=true;toast('Shark fin! It wants to chomp you. Shoot it, or zoom away!',3.2)}tone(82,80,.5,'sawtooth',.06);tone(87,86,.5,'sawtooth',.06,.55)}}}
 else sharkT=Math.min(sharkT,-6);
 for(const k of SHARKS){if(k.st==='away'){k.root.vis=false;continue}k.t+=dt;const dx=P.x-k.x,dz=P.z-k.z,d=Math.hypot(dx,dz)||1;let tx=P.x,tz=P.z,spd=9,ty=P.sub?P.y:-1.45,open=0;
  if(k.st==='come'){const a=Math.atan2(-dx,-dz)+.9;tx=P.x+Math.sin(a)*11;tz=P.z+Math.cos(a)*11;spd=Math.max(11,Math.abs(P.spd)*.9+3);if(d<15){k.st='circle';k.t=0;k.a=Math.atan2(-dx,-dz);tone(82,80,.35,'sawtooth',.05);tone(87,86,.35,'sawtooth',.05,.4)}if(!inSea&&k.t>3)k.st='leave'}
  else if(k.st==='circle'){k.a+=dt*.85;tx=P.x+Math.sin(k.a)*11;tz=P.z+Math.cos(k.a)*11;spd=Math.max(10,Math.abs(P.spd)+4);if(d>30)k.st='come';if(k.t>3.2+k.id*.4){k.st='lunge';k.t=0;tone(120,60,.3,'square',.05)}if(!inSea)k.st='leave'}
  else if(k.st==='lunge'){spd=Math.max(24,Math.abs(P.spd)+10);ty=P.sub?P.y:-.55;open=Math.min(1,k.t*3);
   if(d<2.4+RAD()&&Math.abs((P.sub?P.y:Math.min(P.y,0))-k.y)<3.5){sharkBite(k,dx/d,dz/d)}else if(k.t>2.6){k.st='circle';k.t=0}}
  else if(k.st==='leave'||k.st==='flee'){const a=Math.atan2(-dx,-dz);tx=k.x+Math.sin(a)*40;tz=k.z+Math.cos(a)*40;spd=k.st==='flee'?26:16;ty=-4;if(k.t>(k.st==='flee'?3:5)){k.st='away';k.alive=false;continue}}
  // swim: turn toward the target, keep to deep water
  const want=Math.atan2(tx-k.x,tz-k.z);let dy=want-k.yaw;while(dy>Math.PI)dy-=6.283;while(dy<-Math.PI)dy+=6.283;k.yaw+=clamp(dy,-dt*2.6,dt*2.6);
  k.sp+=(spd-k.sp)*Math.min(1,dt*2);let nx=k.x+Math.sin(k.yaw)*k.sp*dt,nz=k.z+Math.cos(k.yaw)*k.sp*dt;if(H(nx,nz)>-2.2&&k.st!=='lunge'){k.yaw+=dt*3;nx=k.x;nz=k.z}k.x=nx;k.z=nz;
  k.y+=(ty-k.y)*Math.min(1,dt*2.5);if(k.jump>0){k.jump-=dt*1.6;}
  const jy=k.jump>0?Math.sin((1-k.jump)*Math.PI)*3:0,roll=k.st==='flee'&&k.jump>0?(1-k.jump)*6.283:0;
  k.root.vis=true;k.root.p=[k.x,k.y+jy,k.z];k.root.r=[k.st==='flee'?-.4:0,k.yaw,Math.sin(time*2+k.id)*.06+roll];k.tail.r[1]=Math.sin(time*(k.st==='lunge'?16:8)+k.id)*.45;k.jaw.r[0]=open*.55;
  if(k.y>-1.8&&Math.random()<dt*(k.st==='lunge'?30:6))emit(k.x+Math.sin(k.yaw)*1.5,.15,k.z+Math.cos(k.yaw)*1.5,1,SPLASH,2,.35,.5,4,1)}}
function sharkBite(k,ux,uz){k.st='leave';k.t=0;const kb=P.mode===4?14:10;P.spd*=.3;P.x+=ux*1.5;P.z+=uz*1.5;P.kbx=ux*kb;P.kbz=uz*kb;if(!P.sub)P.vy=Math.max(P.vy,P.mode===4?4:6);CAMKICK=.45;
 emit(P.x,.4,P.z,34,SPLASH,9,.7,.9,8,3);tone(180,90,.12,'square',.11);noise(.12,3000,600,.16);tone(160,70,.14,'square',.1,.13);noise(.12,3000,600,.14,.13);
 if(!once.sharkBite){once.sharkBite=1;toast(touchUI()?'CHOMP! A shark bit you! Tap Fire to scare sharks away.':'CHOMP! A shark bit you! Press G (or F) to fire and scare sharks away.',3.5)}}
function stepSea(dt){for(const f of FISH){f.a+=f.sp*dt*.6;const x=f.cx+Math.cos(f.a)*f.r,z=f.cz+Math.sin(f.a)*f.r;f.n.p=[x,f.y+Math.sin(time*1.3+f.dy)*.8,z];f.n.r[1]=Math.atan2(-Math.sin(f.a)*f.sp,Math.cos(f.a)*f.sp)}
 if(P.sub&&Math.random()<dt*6){const b=l2w(0,.4,-3.8);emit(b[0],b[1],b[2],1,BUB,1.2,.35,1.6,-4)}
 if(P.sub&&!S.wreck&&Math.hypot(P.x-WRECK.cx,P.y-WRECK.cy,P.z-WRECK.cz)<8){S.wreck=true;WRECK.lid.r[0]=-1.6;SFX.win();emit(WRECK.cx,WRECK.cy+1.5,WRECK.cz,60,GOLD,8,.6,1.4,-2,4);
  banner('Sunken treasure!','You found the treasure chest in the old shipwreck!',rewHTML(60,300),5);addCoins(300);addXP(60);save()}}

// ---------- cannon tiers, Hyper Laser and the Omega blast ----------
SHOTM.plasma=build(g=>{g.add(SPH,col(0x7dff9a,1),Z3,[.7,.7,.7]);g.add(SPHL,col(0xffffff,1),Z3,[.35,.35,.35])});
const BEAMM=build(g=>{g.add(BOX,col(0xffffff,1),Z3,[.45,.45,1])}),BEAMO=build(g=>{g.add(BOX,col(0x5cc8ff,1),Z3,[1,1,1])});
const BEAMS=[];
function fireHyper(tip,f){P.fireCD=1.6;const n=addRoot(node(BEAMM)),o=kid(n,BEAMO);o.alpha=.45;n.noShadow=true;
 BEAMS.push({n,o,t:0,x0:tip[0],y0:tip[1],z0:tip[2],fx:f[0],fz:f[2],last:4,flushT:0,dirty:false,ix:tip[0],iy:tip[1],iz:tip[2]});SFX.beam();P.spd-=5;emit(tip[0],tip[1],tip[2],20,SPARK,8,.5,.5,0)}
function stepBeams(dt){for(let i=BEAMS.length-1;i>=0;i--){const b=BEAMS[i];b.t+=dt;b.flushT+=dt;const prog=Math.min(1,b.t/.6),dNow=4+136*prog;
  while(b.last<dNow){b.last+=2.5;const x=b.x0+b.fx*b.last,z=b.z0+b.fz*b.last;const before=H(x,z);digAt(x,z,4.6,4.7);if(destroyAt(x,z,4.2))SFX.boom();b.dirty=true;
   CURSHOT=b;for(const t of targets)if(t.alive&&dist2(t.x,t.z,x,z)<(t.boss?t.r:7)&&(!t.boss||Math.abs(t.y-b.y0)<t.r+4))hitTarget(t);CURSHOT=null;for(const p of peds)if(dist2(p.x,p.z,x,z)<9&&p.vy<=0)p.vy=7;
   if(Math.random()<.5)emit(x,before+.5,z,8,BOOM,9,.8,.6,4);if(Math.random()<.4)emit(x,before,z,6,DUST,6,1.2,1,6,4);b.ix=x;b.iz=z;b.iy=H(x,z)+.4}
  if(b.dirty&&(b.flushT>.12||prog>=1)){flushDestruction();b.dirty=false;b.flushT=0}
  const dx=b.ix-b.x0,dy=b.iy-b.y0,dz=b.iz-b.z0,L=Math.hypot(dx,dy,dz)||1,hz=Math.hypot(dx,dz);
  const w=b.t<.6?1:Math.max(0,1-(b.t-.6)/.35);b.n.p=[(b.x0+b.ix)/2,(b.y0+b.iy)/2,(b.z0+b.iz)/2];b.n.r=[-Math.atan2(dy,hz),Math.atan2(dx,dz),0];b.n.s=[w*(1+.2*Math.sin(time*60)),w,L];b.o.s=[2.2,2.2,1];
  if(b.t>.95){removeRoot(b.n);BEAMS.splice(i,1)}}}
function toggleOmega(){if(!(P.mode===0&&P.cannon&&S.cannon==='hyper'))return;P.omega=!P.omega;SFX.tf();actUI();
 toast(P.omega?'OMEGA MODE! 100 times stronger. Press F to fire... if you dare!':'Back to the normal Hyper Laser.',3)}
function omegaAsk(){releaseAll();queueModal({title:'⚠️ Omega Blast',html:`<p>This blast is <b>100 times stronger</b> than the Hyper Laser.</p><p><b>It will destroy EVERYTHING</b>: the whole island, your coins, levels, missions, friends and upgrades. The game starts over from the very beginning.</p><p>Are you sure?</p>`,
 buttons:[{label:'No, keep my game'},{label:'Yes, destroy everything',alt:true,cls:'danger',fn:omegaStart}]})}
const fadeEl=$('fade'),fadeT=$('fadeT');function fade(a,col,txt){fadeEl.style.background=col||'#fff';fadeEl.style.opacity=a;if(txt!=null){fadeT.textContent=txt;fadeT.style.color=col==='#fff'?'#1e293b':'#fff'}}
let CUT='';
function cine(on){document.body.classList.toggle('cine',on);if(on){releaseAll();showGo()}}
function wipeSave(){WIPED=true;try{const keep={gfx:S.gfx,gfxSet:S.gfxSet,muted:S.muted,music:S.music,tmode:S.tmode};localStorage.setItem(SAVE,JSON.stringify(keep));localStorage.removeItem('boltIsland.v1')}catch(e){}}
const OMC=[0,0];
function hiSphere(hex,seg){const c=col(hex,1),a=[],rs=seg/2;for(let j=0;j<rs;j++)for(let i=0;i<seg;i++){const V=(ii,jj)=>{const th=ii/seg*Math.PI*2,ph=jj/rs*Math.PI;return[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)]};
 const A=V(i,j),B=V(i+1,j),C=V(i+1,j+1),D=V(i,j+1);for(const q of [A,B,C,A,C,D])a.push(q[0],q[1],q[2],q[0],q[1],q[2],c[0],c[1],c[2],1,0,0)}return{buf:upload(a),count:a.length/FL}}
const OMS=hiSphere(0xffffff,48),OMS2=hiSphere(0xc49bff,48),OMS3=hiSphere(0x7fe8ff,40),OMR=build(g=>g.add(TOR,col(0xffe1ff,1),Z3,[1,1,1]));
function omegaStart(){if(state!=='play')return;wipeSave();state='cutscene';CUT='omega';cine(true);if(act)endMission(false,true);
 OM.on=true;OM.t=0;OM.r=0;OM.fx=0;OM.dT=0;OM.done=false;OM.yaw1=Math.atan2(OMC[0]-P.x,OMC[1]-P.z);P.cannon=true;P.spd=0;
 OM.core=addRoot(node(OMS));OM.shell=addRoot(node(OMS2));OM.shell.alpha=.5;OM.outer=addRoot(node(OMS3));OM.outer.alpha=.22;OM.ring=addRoot(node(OMR));OM.ring.alpha=.55;OM.ring2=addRoot(node(OMR));OM.ring2.alpha=.4;
 for(const n of [OM.core,OM.shell,OM.outer,OM.ring,OM.ring2]){n.vis=false;n.noShadow=true}OM.beam=addRoot(node(BEAMM));OM.beamO=kid(OM.beam,BEAMO);OM.beamO.alpha=.5;OM.beam.vis=false;OM.beam.noShadow=true;
 SFX.charge()}
function stepOmega(dt){OM.t+=dt;const t=OM.t,cy=GROUND;
 let dy=OM.yaw1-P.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;P.yaw+=dy*Math.min(1,dt*3);
 const tip=l2w(-.84,2.08,2.1),cfx=Math.cos(P.yaw),sfx=Math.sin(P.yaw);
 if(t<1.8){emit(tip[0]+(Math.random()-.5)*3,tip[1]+(Math.random()-.5)*3,tip[2]+(Math.random()-.5)*3,3,[[.75,.5,1],[1,1,1],[.4,.9,1]],2,.5,.35,0);OM.fx=Math.min(1,t/1.8)*.6}
 if(t>=1.8&&!OM.fired){OM.fired=true;SFX.omega();fade(.9,'#fff','');OM.beam.vis=true}
 if(OM.fired&&t<3.2){fade(Math.max(0,.9-(t-1.8)*2),'#fff');const ix=OMC[0],iz=OMC[1],iy=cy,dx=ix-tip[0],dyy=iy-tip[1],dz=iz-tip[2],L=Math.hypot(dx,dyy,dz),hz=Math.hypot(dx,dz);
  const w=t<2.9?4:Math.max(0,4*(1-(t-2.9)/.3));OM.beam.p=[(tip[0]+ix)/2,(tip[1]+iy)/2,(tip[2]+iz)/2];OM.beam.r=[-Math.atan2(dyy,hz),Math.atan2(dx,dz),0];OM.beam.s=[w,w,L];OM.beamO.s=[2.4,2.4,1];
  if(t>3.1)OM.beam.vis=false}
 if(t>=2.3){const rt=t-2.3;OM.r=rt<4.2?5+rt*rt*3.2+rt*9:5+4.2*4.2*3.2+4.2*9+(Math.exp((rt-4.2)*1.15)-1)*70;OM.fx=Math.min(1,.6+rt*.12);
  const r=OM.r,p=[OMC[0],cy,OMC[1]];for(const n of [OM.core,OM.shell,OM.outer,OM.ring,OM.ring2])n.vis=true;OM.outer.p=p;const ro=r*(1.18+.04*Math.sin(t*14));OM.outer.s=[ro,ro,ro];
  OM.core.p=p;OM.core.s=[r*.82,r*.82,r*.82];OM.shell.p=p;OM.shell.s=[r,r,r];OM.shell.alpha=.42+.08*Math.sin(t*20);
  const rr=r*(1.3+.3*Math.sin(rt*2)),rr2=r*1.7;OM.ring.p=p;OM.ring.r=[Math.PI/2,0,0];OM.ring.s=[rr,rr,rr*.06];OM.ring2.p=[p[0],p[1]+r*.1,p[2]];OM.ring2.r=[Math.PI/2+.25,t,0];OM.ring2.s=[rr2,rr2,rr2*.03];
  OM.dT+=dt;if(OM.dT>.25){OM.dT=0;destroyAt(p[0],p[2],r);digAt(p[0],p[2],r,Math.min(r*.5,60));flushDestruction();
   for(const c of traffic)if(dist2(c.x,c.z,p[0],p[2])<r)c.root.vis=false;for(const q of peds)if(dist2(q.x,q.z,p[0],p[2])<r)q.root.vis=false;for(const f of FRS)if(dist2(f.x,f.z,p[0],p[2])<r)f.root.vis=false;
   if(Math.random()<.6)SFX.boom()}
  if(dist2(P.x,P.z,p[0],p[2])<r)player.vis=false;
  const ce=Math.hypot(eye[0]-p[0],eye[1]-p[1],eye[2]-p[2]);const k=clamp((r-ce*.55)/(ce*.45),0,1);fade(k,'#fff');
  if(k>=1&&!OM.done){OM.done=true;OM.endT=t;fade(1,'#fff','Everything is gone... time for a brand-new adventure!')}
  if(OM.done&&t-OM.endT>3.2&&!OM.reload){OM.reload=true;location.reload()}}
 // camera
 const far=dist2(P.x,P.z,OMC[0],OMC[1]);
 if(t<2.3){const ex=P.x-cfx*5-sfx*7,ez=P.z+sfx*5-cfx*7;camOv=[ex,P.y+4,ez,(OMC[0]*.3+P.x*.7),P.y+2,(OMC[1]*.3+P.z*.7)]}
 else{const bx=P.x-sfx*Math.min(far*.5+60,260)+cfx*40,bz=P.z-cfx*Math.min(far*.5+60,260)-sfx*40;camOv=[bx,Math.max(GROUND+60,P.y+60)+Math.min(OM.r*.15,60),bz,OMC[0],GROUND+OM.r*.3,OMC[1]]}}

// ---------- rocket, launch and the space station ----------
const PAD=[-850,4,140];
(()=>{const y=H(PAD[0],PAD[2]);PAD[1]=y;})();
const padN=addRoot(node(build(g=>{const y=PAD[1];g.add(CYL20,col(0x8a9099),[0,y+.4,0],[11,.8,11],0,{t:T.concrete,r:4});g.add(CYL20,col(0x3a3d42),[0,y+.85,0],[6,.15,6]);
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;g.add(BOX,col(0xffd166),[Math.cos(a)*9.5,y+.85,Math.sin(a)*9.5],[2.4,.06,.5],[0,-a,0])}
 const gx=7.6;g.add(BOX,col(0xd62828),[gx,y+18,0],[2.2,36,2.2],0,{t:T.metal,r:4});for(let k=0;k<12;k++){g.add(BOX,col(0xb51f1f),[gx,y+2+k*3,0],[2.6,.25,2.6])}
 for(const hy of [10,22,31])g.add(BOX,col(0x8a9099),[gx-2.6,y+hy,0],[3.4,.4,1.4]);g.add(SPHL,col(0xff3b3b,1),[gx,y+36.6,0],[.5,.5,.5])})));
padN.p=[PAD[0],0,PAD[2]];
solids.push({x:PAD[0]+7.6,z:PAD[2],r:1.8,top:PAD[1]+36,plane:true});
const ROCKM=build(g=>{g.add(CYL20,col(0xf4f6f8),[0,13,0],[2.6,22,2.6],0,{t:T.metal,r:3});g.add(CONE,col(0xd62828),[0,27.5,0],[2.6,7,2.6]);g.add(CYL20,col(0x1d4ed8),[0,21,0],[2.65,1.4,2.65]);
 g.add(CYL20,col(0x1d4ed8),[0,5,0],[2.65,.9,2.65]);for(let i=0;i<3;i++)g.add(CYL20,col(0x9fd8ff,.25),[0,17-i*3.2,2.45],[.75,.3,.75],[Math.PI/2,0,0],{t:T.glass,r:1});
 for(let i=0;i<4;i++){const a=i/4*Math.PI*2+Math.PI/4;g.add(TBX(.3,.3,4.2,1.6,5,1.2),col(0xd62828),[Math.sin(a)*3.4,4,Math.cos(a)*3.4],O3,[0,a,0])}
 for(const s of [-1,1]){g.add(CYL20,col(0xe8ecf0),[s*3.4,7,0],[1.1,10,1.1]);g.add(CONE,col(0xd62828),[s*3.4,13.4,0],[1.1,2.8,1.1]);g.add(CYL20,col(0x3a3d42),[s*3.4,1.6,0],[.9,1.2,.9])}
 g.add(CONE,col(0x3a3d42),[0,1.2,0],[2,2.4,2],[Math.PI,0,0])});
const rocket=addRoot(node(ROCKM));rocket.p=[PAD[0],PAD[1]+1.1,PAD[2]];
solids.push({x:PAD[0],z:PAD[2],r:5,top:PAD[1]+30,plane:true});
const LAUNCH={t:0,v:0,y:0,fx:0};
function launchStart(){if(state!=='play'||SPACE.on)return;if(act)endMission(false,true);state='cutscene';CUT='launch';cine(true);LAUNCH.t=0;LAUNCH.v=0;LAUNCH.y=0;LAUNCH.fx=0;LAUNCH.said=0;
 P.x=PAD[0];P.z=PAD[2];P.spd=0;player.vis=false;FRS.forEach(f=>f.root.vis=false);SFX.rumble()}
function stepLaunch(dt){const L=LAUNCH;L.t+=dt;const t=L.t;const base=[PAD[0],PAD[1]+1.1,PAD[2]];
 const cd=t<3?3-Math.floor(t):0;if(cd!==L.said){L.said=cd;if(cd>0){fadeT.textContent=String(cd);SFX.tick()}}
 if(t>=3){if(L.said!==-1){L.said=-1;fadeT.textContent='Lift off!';SFX.launch()}if(t>4.2)fadeT.textContent='';L.v+=(6+(t-3)*9)*dt;L.y+=L.v*dt}
 if(t>1.6){const b=[base[0],base[1]+L.y,base[2]];emit(b[0],b[1],b[2],t<3?3:8,FLAME,t<3?3:9,1,.6,-6);emit(b[0]+(Math.random()-.5)*4,b[1]-1,b[2]+(Math.random()-.5)*4,t<3?2:5,SMOKE,5,2.2,2.2,-3,3)}
 rocket.p=[base[0],base[1]+L.y,base[2]];rocket.r=[0,t*.1,0];L.fx=clamp(L.y/650,0,1);
 const ry=base[1]+L.y+14;camOv=[base[0]+34-Math.min(L.y*.02,10),base[1]+6+L.y*.55,base[2]+34,base[0],ry,base[2]];
 if(L.y>500){const k=clamp((L.y-500)/250,0,1);fade(k,'#000');if(k>=1&&!L.done){L.done=true;setTimeout(enterSpace,350)}}}
const SP=[880,6000,880],SPW=30,SPD=20,SPHT=12;
SPACE.L=nrm([-.55,.28,-.78]);
const CONS=[SP[0]-16,SP[1],SP[2]-SPD+5];
const spaceNodes=[];
function spaceNode(mesh,p,s,r){const n=addRoot(node(mesh));n.p=p;if(s)n.s=s;if(r)n.r=r;n.space=true;n.noShadow=true;spaceNodes.push(n);return n}
function sphereUV(a,r,seg){const sg=seg||32,rs=sg/2;for(let j=0;j<rs;j++)for(let i=0;i<sg;i++){const P2=(ii,jj)=>{const u=ii/sg,v=jj/rs,th=u*Math.PI*2,ph=v*Math.PI;const n=[Math.sin(ph)*Math.cos(th),Math.cos(ph),-Math.sin(ph)*Math.sin(th)];return[n.map(q=>q*r),n,u,1-v]};
 const A=P2(i,j),B=P2(i+1,j),C=P2(i+1,j+1),D=P2(i,j+1);for(const q of [A,B,C,A,C,D])a.push(q[0][0],q[0][1],q[0][2],q[1][0],q[1][1],q[1][2],q[2],q[3])}}
function planetTex(kind){return canvasTex(512,256,(x,w,h)=>{const r=(a,b)=>a+Math.random()*(b-a);
 const fill=c=>{x.fillStyle=c;x.fillRect(0,0,w,h)};const blobs=(n,cols,s0,s1,al)=>{for(let i=0;i<n;i++){x.globalAlpha=al;x.fillStyle=cols[(Math.random()*cols.length)|0];x.beginPath();x.ellipse(r(0,w),r(h*.08,h*.92),r(s0,s1),r(s0,s1)*.6,r(0,3),0,7);x.fill()}x.globalAlpha=1};
 const bands=cols=>{let y=0;while(y<h){const bh=r(6,26);x.fillStyle=cols[(Math.random()*cols.length)|0];x.fillRect(0,y,w,bh+1);y+=bh}for(let i=0;i<260;i++){x.globalAlpha=.25;x.fillStyle=cols[(Math.random()*cols.length)|0];x.fillRect(r(0,w),r(0,h),r(20,90),r(2,5))}x.globalAlpha=1};
 if(kind==='earth'){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1d4f91');g.addColorStop(.5,'#2a74c4');g.addColorStop(1,'#1d4f91');x.fillStyle=g;x.fillRect(0,0,w,h);
  blobs(26,['#3f8f3a','#5a9e3a','#8a7a4a','#3a7d35'],18,60,1);blobs(40,['#4f9a40','#c9b27a'],6,18,.9);x.fillStyle='#f4f8fb';x.fillRect(0,0,w,h*.07);x.fillRect(0,h*.93,w,h*.07);
  for(let i=0;i<70;i++){x.globalAlpha=.55;x.fillStyle='#ffffff';x.beginPath();x.ellipse(r(0,w),r(h*.1,h*.9),r(14,50),r(3,8),r(-.3,.3),0,7);x.fill()}x.globalAlpha=1}
 else if(kind==='moon'||kind==='mercury'){fill(kind==='moon'?'#b8b8b4':'#9c958d');blobs(60,['#8e8e8a','#a6a6a2','#cfcfcb'],3,16,.7)}
 else if(kind==='venus'){fill('#e8cf8f');bands(['#e3c784','#f0dba4','#d9b874'])}
 else if(kind==='mars'){fill('#c4562c');blobs(50,['#a8461f','#d9743f','#8f3a1a'],6,30,.7);x.fillStyle='#f4f0ea';x.fillRect(0,0,w,h*.05)}
 else if(kind==='jupiter'){bands(['#d8b48a','#c49a6c','#efe0c8','#a8774f','#e3c9a5']);x.fillStyle='#b5552e';x.beginPath();x.ellipse(w*.62,h*.64,26,13,0,0,7);x.fill()}
 else if(kind==='saturn'){bands(['#e8d3a0','#d9bf86','#f2e4bd','#cdb07a'])}
 else if(kind==='uranus'){fill('#9fe3e6');bands(['#9fe3e6','#a9e8ea','#93dbe0'])}
 else if(kind==='neptune'){fill('#3e66d8');bands(['#3e66d8','#4a74e0','#3357c4']);x.fillStyle='#22398f';x.beginPath();x.ellipse(w*.4,h*.4,18,9,0,0,7);x.fill()}
 else fill('#888')})}
function texSphere(kind,r,seg){return texMesh(a=>sphereUV(a,r,seg||36),planetTex(kind))}
const BODIES=[
 {id:'sun',name:'The Sun',au:0,r:34,km:'',fact:'The Sun is a star! It is so big that about 109 Earths could line up across it. Its light takes about 8 minutes to reach Earth.'},
 {id:'mercury',name:'Mercury',au:.39,r:9,km:'58 million km',fact:'The smallest planet and the closest to the Sun. A year on Mercury is only 88 days.'},
 {id:'venus',name:'Venus',au:.72,r:13,km:'108 million km',fact:'The hottest planet, because its thick clouds trap the heat. It spins backwards compared to most planets.'},
 {id:'earth',name:'Earth',au:1,r:14,km:'150 million km',fact:'Our home! The only planet we know with life. The distance from the Sun to Earth is called 1 AU (astronomical unit).'},
 {id:'mars',name:'Mars',au:1.52,r:10,km:'228 million km',fact:'The red planet. It has the biggest volcano in the solar system, Olympus Mons.'},
 {id:'jupiter',name:'Jupiter',au:5.2,r:44,km:'778 million km',fact:'The biggest planet. Its Great Red Spot is a giant storm bigger than Earth.'},
 {id:'saturn',name:'Saturn',au:9.54,r:37,km:'1.4 billion km',fact:'Famous for its beautiful rings, made of ice and rock.'},
 {id:'uranus',name:'Uranus',au:19.2,r:25,km:'2.9 billion km',fact:'An icy planet that spins on its side, like a rolling ball.'},
 {id:'neptune',name:'Neptune',au:30.1,r:24,km:'4.5 billion km',fact:'The farthest planet from the Sun and the windiest one too.'},
 {id:'moon',name:'The Moon',au:null,r:0,km:'384,400 km from Earth',fact:'Earth’s Moon is about one quarter as wide as Earth. Astronauts first walked on it in 1969.'}];
const SSZ=SP[2]-3300,SSY=SP[1]+430,SSX0=SP[0]-2700,AUK=180;
(()=>{// room
 const y=SP[1],x0=SP[0],z0=SP[2],MT={t:T.metal,r:4},PN={t:T.panel,r:3};
 const room=build(g=>{g.add(BOX,col(0x9aa3ad),[x0,y-.25,z0],[SPW*2,.5,SPD*2],0,MT);g.add(BOX,col(0xe8ecf0),[x0,y+SPHT+.25,z0],[SPW*2,.5,SPD*2],0,PN);
  g.add(BOX,col(0xe8ecf0),[x0-SPW,y+SPHT/2,z0],[.5,SPH,SPD*2],0,PN);g.add(BOX,col(0xe8ecf0),[x0+SPW,y+SPHT/2,z0],[.5,SPH,SPD*2],0,PN);g.add(BOX,col(0xe8ecf0),[x0,y+SPHT/2,z0+SPD],[SPW*2,SPH,.5],0,PN);
  // window wall: frame around a big opening
  const wz=z0-SPD;g.add(BOX,col(0x2b2f36),[x0,y+.6,wz],[SPW*2,1.2,.8]);g.add(BOX,col(0x2b2f36),[x0,y+SPHT-.7,wz],[SPW*2,1.4,.8]);
  for(let i=-3;i<=3;i++)g.add(BOX,col(0x3a3f47),[x0+i*(SPW*2-2)/6,y+SPHT/2,wz],[i===-3||i===3?2:.5,SPH,.8]);
  for(let i=-2;i<=2;i++)g.add(BOX,col(0xffffff,1),[x0+i*10,y+SPHT-.05,z0],[1.2,.1,SPD*1.6]);
  g.add(BOX,col(0x5cc8ff,1),[x0,y+.05,z0-SPD+2.2],[SPW*2-4,.04,.2]);
  for(const s of [-1,1]){g.add(BOX,col(0xc0c7cf),[x0+s*(SPW-1.5),y+SPHT/2,z0+4],[2,SPH,2],0,MT);g.add(BOX,col(0x5cc8ff,1),[x0+s*(SPW-.3),y+6,z0+8],[.1,4,6])}
  // console
  const cz=CONS[2],x0c=CONS[0];g.add(TBX(10,10,2.2,1.4,2.2,.3),col(0x3a3f47),[x0c,y+1.1,cz]);g.add(BOX,col(0x2b2f36),[x0c,y+2.35,cz-.2],[10.4,.3,2.6],[-.35,0,0]);
  for(let i=-2;i<=2;i++){g.add(BOX,col(i%2?0x5cc8ff:0x7dff9a,1),[x0c+i*1.9,y+2.55,cz-.25],[1.5,.05,1.1],[-.35,0,0]);g.add(BOX,col(0x111418),[x0c+i*1.9,y+3.6,cz-1.1],[1.6,1.2,.15],[.15,0,0]);g.add(BOX,col([0x5cc8ff,0xffd166,0xff8fd1,0x7dff9a,0x5cc8ff][i+2],1),[x0c+i*1.9,y+3.6,cz-1.02],[1.4,1.0,.05],[.15,0,0])}
  for(let i=0;i<10;i++)g.add(CYL7,col([0xff3b3b,0xffd166,0x7dff9a,0x5cc8ff][i%4],1),[x0c-4.4+i*.98,y+2.62,cz+.75],[.18,.1,.18],[-.35,0,0])});
 spaceNode(room,[0,0,0]);
 const glass=spaceNode(build(g=>g.add(BOX,col(0x9fd8ff,1),[0,0,0],[SPW*2-2,SPHT-2.6,.1])),[x0,y+SPHT/2,z0-SPD]);glass.alpha=.06;
 // collision: floor and walls
 addBox(x0,z0,SPW*2,SPD*2,y,y-4);addBox(x0-SPW-1,z0,2,SPD*2,y+SPHT+2,y-1);addBox(x0+SPW+1,z0,2,SPD*2,y+SPHT+2,y-1);addBox(x0,z0+SPD+1,SPW*2,2,y+SPHT+2,y-1);addBox(x0,z0-SPD-1,SPW*2,2,y+SPHT+2,y-1);
 addBox(CONS[0],CONS[2],10.4,2.6,y+2.4,y-1);
 const lg=sign(['B.A.S Robotics','Space Station'],'#1d4ed8',x0,y+8,z0+SPD-.4,Math.PI,9,4.5);lg.space=true;spaceNodes.push(lg);
 // Earth below the window, the Moon, the Sun and the planets in a row at true relative distances
 const earth=spaceNode(texSphere('earth',2600,120),[x0,y-2480,z0-3000]);earth.spin=.006;SPACE.earth=earth;
 const atm=spaceNode(build(g=>g.add(SPHM,col(0x7fc8ff,1),Z3,[1,1,1])),[x0,y-2480,z0-3000],[2650,2650,2650]);atm.alpha=.1;
 const moon=spaceNode(texSphere('moon',90),[x0+1050,y+470,z0-2500]);BODIES.find(b=>b.id==='moon').pos=moon.p;BODIES.find(b=>b.id==='moon').rr=90;
 for(const b of BODIES){if(b.au==null)continue;const px=SSX0+b.au*AUK,p=[px,SSY,SSZ];b.pos=p;b.rr=b.r;
  if(b.id==='sun'){spaceNode(hiSphere(0xffe28a,40),p,[b.r,b.r,b.r]);const h=spaceNode(hiSphere(0xffb347,40),p,[b.r*1.6,b.r*1.6,b.r*1.6]);h.alpha=.25}
  else{const n=spaceNode(texSphere(b.id,b.r),p);n.spin=.05+Math.random()*.1;if(b.id==='saturn'){spaceNode(build(g=>{g.add(TOR,col(0xd9c38e),Z3,[1,1,.04]);g.add(TOR,col(0xbfa676),Z3,[.8,.8,.03])}),p,[b.r*2.1,b.r*2.1,b.r*2.1],[Math.PI/2-.35,0,.2])}
   if(b.id==='earth'){const ring=spaceNode(build(g=>g.add(TOR,col(0x7dff9a,1),Z3,[1,1,.06])),p,[b.r*1.8,b.r*1.8,b.r*1.8]);ring.bill=true;b.here=true}}
  const up=b.au>0&&b.au<2?[1,2.2,3.4,4.6][BODIES.indexOf(b)-1]:1;const ly=SSY+(b.r+100)*up;
  const txt=b.id==='sun'?['The Sun']:b.here?['Earth - you are here','1 AU from the Sun']:[b.name,b.au+' AU from the Sun'];
  const lb=sign(txt,b.here?'#15803d':'#1e293b',p[0],ly,SSZ,0,b.au>2?320:240,b.au>2?160:120);lb.space=true;lb.bill=true;lb.billF=true;spaceNodes.push(lb);
  if(Math.abs(ly-SSY)>b.r+10){const top=Math.max(ly,SSY),bot=Math.min(ly,SSY);spaceNode(build(g=>g.add(BOX,col(0x93c5fd,1),Z3,[1,1,1])),[p[0],(top+bot)/2+(ly>SSY?-20:20)*0,SSZ],[1.4,Math.max(1,top-bot-(b.r+45)),1.4]).alpha=.6}}
 const lbM=sign(['The Moon','384,400 km from Earth'],'#1e293b',x0+1050,y+640,z0-2500,0,230,115);lbM.space=true;lbM.bill=true;lbM.billF=true;spaceNodes.push(lbM);
 // distance ruler: one tick every 5 AU
 spaceNode(build(g=>g.add(BOX,col(0x93c5fd,1),Z3,[1,1,1])),[SSX0+15*AUK,SSY-150,SSZ],[30.1*AUK,2,2]).alpha=.7;
 for(let a=0;a<=30;a+=5){spaceNode(build(g=>g.add(BOX,col(0x93c5fd,1),Z3,[1,1,1])),[SSX0+a*AUK,SSY-150,SSZ],[3,40,3]).alpha=.8;const t=sign([a+' AU'],'#0f172a',SSX0+a*AUK,SSY-215,SSZ,0,130,65);t.space=true;t.bill=true;t.billF=true;spaceNodes.push(t)}
 for(const n of spaceNodes)n.vis=true})();
function stepSpace(dt){for(const n of spaceNodes)if(n.spin)n.r[1]+=n.spin*dt}
function enterSpace(){SPACE.on=true;state='play';CUT='';camOv=null;cine(false);P.mode=0;P.prev=0;P.tr=0;P.sub=false;P.cannon=false;P.omega=false;P.x=SP[0];P.y=SP[1];P.z=SP[2]+10;P.yaw=Math.PI;P.vy=0;P.spd=0;
 player.vis=true;rocket.p=[PAD[0],PAD[1]+1.1,PAD[2]];LAUNCH.fx=0;cam.x=P.x;cam.z=P.z+9;cam.y=P.y+4;camYaw=0;camPitch=0;modeUI();fade(1,'#000','');
 let k=1;const iv=setInterval(()=>{k-=.08;fade(Math.max(0,k),'#000');if(k<=0)clearInterval(iv)},40);
 banner('Space Station!','Walk to the glowing console to look at the planets.','',5);SFX.win();if(!S.spaceVisits)S.spaceVisits=0;S.spaceVisits++;if(S.spaceVisits===1){addXP(80);addCoins(100)}save()}
function exitSpace(){if(!SPACE.on)return;homeShown=null;fade(1,'#000','Flying home...');setTimeout(()=>{SPACE.on=false;SPACE.look=null;SPACE.fov=0;camOv=null;P.x=PAD[0]+16;P.z=PAD[2]+16;P.y=groundAt(P.x,P.z,PAD[1]+20);P.yaw=0;P.vy=0;
 cam.x=P.x;cam.z=P.z-9;cam.y=P.y+4;FRS.forEach(f=>{f.x=P.x-4;f.z=P.z-4;f.y=P.y;f.root.vis=true});modeUI();save();let k=1;const iv=setInterval(()=>{k-=.08;fade(Math.max(0,k),'#000','');if(k<=0)clearInterval(iv)},40)},500)}
function openConsole(){if(state!=='play')return;state='panel';panelKind='console';releaseAll();showGo();
 $('panelC').innerHTML=`<div class="ph"><h2>Space console</h2><button class="x" id="pX" aria-label="Close">✕</button></div>
 <p class="tiny" style="margin:0 0 10px">Planets are shown in a row at their real distances from the Sun (1 AU = 150 million km). They are drawn much bigger than real so you can see them.</p>
 <div class="clist">${BODIES.map(b=>`<div class="ci"><b>${b.name}</b><small>${b.au==null?b.km:b.au===0?'The center of the solar system':b.au+' AU • '+b.km+' from the Sun'}</small><p>${b.fact}</p><button data-look="${b.id}">Look</button></div>`).join('')}</div>
 <div class="btns" style="margin-top:12px"><button class="big" data-home="1">Fly back to Earth</button></div>`;
 $('panel').classList.remove('hide');$('pX').addEventListener('click',closePanel);
 $('panelC').querySelectorAll('[data-look]').forEach(b=>b.addEventListener('click',()=>{const bd=BODIES.find(x=>x.id===b.dataset.look);closePanel();lookAt3(bd)}));
 $('panelC').querySelector('[data-home]').addEventListener('click',()=>{closePanel();exitSpace()})}
function lookAt3(b){SPACE.look=b;const e=[SP[0],SP[1]+5,SP[2]-SPD+3],d=Math.hypot(b.pos[0]-e[0],b.pos[1]-e[1],b.pos[2]-e[2]);SPACE.fov=clamp(2*Math.atan(b.rr*3.2/d),.02,1);
 camOv=[e[0],e[1],e[2],b.pos[0],b.pos[1],b.pos[2]];$('obj').classList.remove('hide');$('objT').textContent=`${b.name}: ${b.au==null?b.km:b.au===0?'the star at the center':b.au+' AU from the Sun'}. Move or tap to look away.`;lookT=.6}
let lookT=0;
function stopLook(){if(!SPACE.look)return;SPACE.look=null;SPACE.fov=0;camOv=null;$('obj').classList.add('hide')}
// context button (rocket + console)
let RG=null;
function updRgo(){let a=null;if(state==='play'&&(!act||act.m.id==='m8')){if(SPACE.on){if(!SPACE.look&&dist2(P.x,P.z,CONS[0],CONS[2]+1.5)<6)a='console'}else if(dist2(P.x,P.z,PAD[0],PAD[2])<17&&P.mode<=1&&level()>=2)a='launch';else for(const c of CREW)if(dist2(P.x,P.z,c.x,c.z)<5.5&&Math.abs(P.y-c.root.p[1])<4){a='talk:'+c.id;break}}
 if(a!==RG){RG=a;$('rgo').classList.toggle('hide',!a);if(a)$('rgoT').textContent=a==='launch'?'Launch to the Space Station':a==='console'?'Use the space console':'Talk to '+CREW.find(c=>'talk:'+c.id===a).name}}
function rgoAct(){if(RG==='launch')launchStart();else if(RG==='console')openConsole();else if(RG&&RG.startsWith('talk:'))talkTo(RG.slice(5))}
$('rgo').addEventListener('click',rgoAct);
function stepCut(dt){if(CUT==='omega')stepOmega(dt);else if(CUT==='launch')stepLaunch(dt);else if(CUT==='cougar')stepCougarCut(dt);else if(CUT==='ko')stepKO(dt)}
function stepV5(dt){stepHome();stepFriends(dt);stepHelpers(dt);stepGPS(dt);stepBaseFriends(dt);stepCrew(dt);stepAnimals(dt);stepMissionaries(dt);stepSea(dt);stepSharks(dt);stepBeams(dt);updRgo();if(SPACE.look){lookT-=dt;if(lookT<0&&(Math.abs(inp.x)>.2||Math.abs(inp.y)>.2||inp.up))stopLook()}}
function postEnv(){if(SPACE.on){ENV.L=SPACE.L;ENV.SH=SPACE.L;ENV.sunD=SPACE.L;ENV.sunC=[1.05,1,.94];ENV.ambS=[.34,.37,.46];ENV.ambG=[.24,.24,.28];ENV.top=[0,0,0];ENV.hor=[0,0,.008];ENV.fog=[0,0,0];ENV.night=0;ENV.set=0;ENV.day=1;return}
 const k=Math.max(LAUNCH.fx,OM.fx);if(k>0){const sp=LAUNCH.fx>=OM.fx;ENV.top=mixv(ENV.top,sp?[0,0,0]:[.10,.02,.16],k);ENV.hor=mixv(ENV.hor,sp?[0,0,.02]:[.38,.14,.32],k);ENV.fog=ENV.hor;if(sp)ENV.night=Math.max(ENV.night,k*.9)}}
cv.addEventListener('pointerdown',()=>{if(SPACE.look&&lookT<0)stopLook()});

/* =====================================================================
   V6: more friends out at once, base crew, GPS, zoo animals, missionaries,
       battleship, robot animal forms, Jupiter in space, friends fire too
   ===================================================================== */
const roomOf=id=>ROOMS.find(r=>r.id===id);
// ---------------- GPS guide line ----------------
let GPS=null,gpsT=0,gpsNode=null,gpsPath=[];const gpsPillar=addRoot(node(build(g=>g.add(CYL20,col(0x22d3ee,1),[0,40,0],[1.6,80,1.6]))));gpsPillar.alpha=.3;gpsPillar.vis=false;gpsPillar.noShadow=true;
function setGPS(x,z,label){GPS={x,z,label};gpsT=0;SFX.hook();toast(`Follow the blue line to ${label}!`,3)}
function clearGPS(){GPS=null;gpsPath=[];if(gpsNode){removeRoot(gpsNode);gl.deleteBuffer(gpsNode.mesh.buf);gpsNode=null}gpsPillar.vis=false}
function roadPath(ax,az,bx,bz){if(!(Math.abs(ax)<140&&Math.abs(az)<140&&Math.abs(bx)<140&&Math.abs(bz)<140)||P.mode===2||P.mode===3)return[[ax,az],[bx,bz]];
 const near=(x,z)=>{let b=0,bd=1e9;TN.forEach((n,i)=>{const d=dist2(n.x,n.z,x,z);if(d<bd){bd=d;b=i}});return b};const s=near(ax,az),e=near(bx,bz);
 const dist=TN.map(()=>1e9),prev=TN.map(()=>-1),done=TN.map(()=>false);dist[s]=0;
 for(;;){let u=-1,ud=1e9;for(let i=0;i<TN.length;i++)if(!done[i]&&dist[i]<ud){ud=dist[i];u=i}if(u<0||u===e)break;done[u]=true;
  for(const nb of TN[u].nb){const v=TN.indexOf(nb),nd=dist[u]+dist2(TN[u].x,TN[u].z,nb.x,nb.z);if(nd<dist[v]){dist[v]=nd;prev[v]=u}}}
 const pts=[];for(let v=e;v>=0;v=prev[v])pts.unshift([TN[v].x,TN[v].z]);return[[ax,az],...pts,[bx,bz]]}
function stepGPS(dt){if(!GPS)return;if(act||SPACE.on){gpsPillar.vis=false;if(gpsNode)gpsNode.vis=false;return}
 if(dist2(P.x,P.z,GPS.x,GPS.z)<12){toast(`You made it to ${GPS.label}!`,2.5);SFX.ring();clearGPS();return}
 gpsPillar.vis=true;gpsPillar.p=[GPS.x,Math.max(H(GPS.x,GPS.z),0),GPS.z];gpsT-=dt;if(gpsT>0){if(gpsNode)gpsNode.vis=true;return}gpsT=.5;
 gpsPath=roadPath(P.x,P.z,GPS.x,GPS.z);const g=new GB();let acc=0;const c1=col(0x22d3ee,1),c2=col(0xffffff,1);
 for(let i=0;i<gpsPath.length-1;i++){const[x0,z0]=gpsPath[i],[x1,z1]=gpsPath[i+1],L=dist2(x0,z0,x1,z1),n=Math.max(1,Math.ceil(L/3)),yaw=Math.atan2(x1-x0,z1-z0);
  for(let k=0;k<n;k++){const t=(k+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;acc+=L/n;if(acc>420)break;const y=Math.max(groundAt(x,z,P.y+2),0)+.3;
   g.add(BOX,c1,[x,y,z],[1.5,.08,L/n+.05],[0,yaw,0]);if(k%2===0){const s=Math.sin(yaw),c=Math.cos(yaw);for(const sd of [-1,1])g.add(BOX,c2,[x+sd*.7*c-s*.3,y+.05,z-sd*.7*s-c*.3],[.3,.08,1.7],[0,yaw+sd*.6,0])}}}
 if(gpsNode){removeRoot(gpsNode);gl.deleteBuffer(gpsNode.mesh.buf)}gpsNode=addRoot(node(meshOf(g)));gpsNode.alpha=.85;gpsNode.noShadow=true}
function gpsMission(id){const m=MISSIONS.find(x=>x.id===id);if(!m)return;setGPS(m.b.x,m.b.z,m.name)}

// ---------------- friends: several out at once ----------------
const BSLOT=[[-1.7,-1.6],[1.7,-1.6],[-2.9,-2.6],[2.9,-2.6],[0,-3.6],[-4.1,-3.6],[4.1,-3.6],[-1.7,-4.6],[1.7,-4.6],[0,-5.6]];let anchorYaw=0;
const maxLevel=()=>level()>=LEVELS.length,maxOut=()=>maxLevel()?10:3;
if(!Array.isArray(S.out))S.out=[S.buddy||'turbo'];S.out=S.out.filter(id=>S.friends.includes(id)).slice(0,maxOut());
let FRS=[];
function fMode(){if(P.mode!==5)return P.mode;const a=ANIM[P.animal]||ANIM.trex;return a.cat==='fly'?2:a.cat==='swim'?4:0}
const pUnder=()=>P.sub||(P.mode===5&&(ANIM[P.animal]||{}).cat==='swim'&&P.y<-1.2);
// which form a friend uses: ground friends never fly, air friends never drive
function fForm(f){const pm=fMode(),d=f.d;if(pm===0)return 0;
 if(d.air){const am=d.air==='heli'?2:3;if(pm===4&&pUnder())return 4;return am}
 if(pm===4)return 4;if(pm===1)return 1;return H(f.x,f.z)<-1.5?4:1}
// where a friend wants to be: off to the side and a bit back, so they never block the view of Bolt
function slotSpot(f){const pm=fMode(),d=f.d,pe=PERS[d.pers]||PERS.cheerful,side=f.slot%2?1:-1,row=(f.slot>>1),c=Math.cos(anchorYaw),s=Math.sin(anchorYaw),m=f.mode;
 let lat,back,yo=0;const spd=Math.abs(P.spd);
 if(m===0){lat=(5+row*3.2)*pe.dist;back=(2+row*1.5)*pe.dist}
 else if(m===1||m===4){lat=(8+row*4)*pe.dist+(S.boatK==='battleship'&&m===4?10:0);back=(5+row*3+spd*.12)*pe.dist}
 else if(pm===2||pm===3){lat=(15+row*7)*pe.dist;back=(8+row*5)*pe.dist;yo=(row%2?-4:5)}
 else{// flying friend while Bolt is on the ground: circle overhead
  const jet=m===3,a=time*(jet?.42:.3)+f.slot*2.1,r=(jet?70:26)+row*8;return[P.x+Math.sin(a)*r,Math.max(P.y,H(P.x,P.z),0)+(jet?38:26)+row*6,P.z+Math.cos(a)*r]}
 const ox=lat*side,oz=-back;return[P.x+ox*c+oz*s,P.y+yo,P.z-ox*s+oz*c]}
function spawnFriends(){const want=S.out.slice(0,maxOut());
 for(const f of FRS.slice())if(!want.includes(f.d.id)){removeRoot(f.root);freeTree(f.root);FRS.splice(FRS.indexOf(f),1)}
 want.forEach((id,i)=>{let f=FRS.find(q=>q.d.id===id);if(!f){const d=FRIENDS.find(q=>q.id===id);if(!d)return;f=makeFriend(d,P.x,P.y,P.z);FRS.push(f);f.slot=i;f.mode=fForm(f);f.prev=f.mode;f.set.list.forEach((n,j)=>{n.vis=j===f.mode});const o=slotSpot(f);f.x=o[0];f.y=o[1];f.z=o[2];f.tx=o[0];f.ty=o[1];f.tz=o[2]}f.slot=i});
 refreshBaseFriends();refreshHelpers()}
function makeFriend(d,x,y,z){const root=addRoot(node());const set=makeFormSet(d.c,{root,style:d.style,car:d.car,own:{jet:d.air==='jet'}});
 return{d,root,set,x,y,z,tx:x,ty:y,tz:z,vx:0,vz:0,yaw:P.yaw,mode:0,prev:0,tr:0,spd:0,walk:0,tdel:0,bank:0,fireT:1+Math.random()*2,idleT:Math.random()*8,trick:0,slot:0}}
// smooth, calm movement toward a (smoothed) spot; no jitter, no crowding
function moveFriend(f,t,dt,maxS,free){const m=f.mode;f.tx+=(t[0]-f.tx)*Math.min(1,dt*1.6);f.ty+=(t[1]-f.ty)*Math.min(1,dt*1.6);f.tz+=(t[2]-f.tz)*Math.min(1,dt*1.6);
 const dx=f.tx-f.x,dz=f.tz-f.z,d=Math.hypot(dx,dz),dead=m===0?1.2:m>=2?3:2.2;let vx=0,vz=0;
 if(d>dead){const want=Math.min(maxS,(d-dead)*(m===0?1.8:1.3)+(free?6:Math.abs(P.spd)*.85));vx=dx/d*want;vz=dz/d*want}
 if(m===3){const sp=Math.hypot(vx,vz);let ux=Math.sin(f.yaw),uz=Math.cos(f.yaw);if(d>1){ux=dx/d;uz=dz/d}const v3=Math.max(26,sp);vx=ux*v3;vz=uz*v3}
 const acc=m===0?6:m===3?1.4:2.2;f.vx+=(vx-f.vx)*Math.min(1,dt*acc);f.vz+=(vz-f.vz)*Math.min(1,dt*acc);f.x+=f.vx*dt;f.z+=f.vz*dt;f.spd=Math.hypot(f.vx,f.vz);
 const ty=f.spd>1.2?Math.atan2(f.vx,f.vz):(f.face!=null?f.face:m===0?Math.atan2(P.x-f.x,P.z-f.z):f.yaw);let dy=ty-f.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
 const turn=dy*Math.min(1,dt*(m===0?5:m===3?1.6:2.6));f.yaw+=turn;f.bank+=(clamp(turn/Math.max(dt,.001)*.3,-.55,.55)-f.bank)*Math.min(1,dt*3);
 const g=groundAt(f.x,f.z,f.y+1.5);let fy;if(m===0)fy=Math.max(g,-1.9);else if(m===1)fy=Math.max(g,-.9);else if(m===4)fy=(!free&&pUnder())?Math.max(f.ty,g+1.3):Math.max(g,0);else fy=Math.max(f.ty,g+4);
 f.y+=(fy-f.y)*Math.min(1,dt*(m>=2?1.4:10));
 if(m<=1||m===4)for(const b of boxes){if(b.step||f.y>=b.top-.05||b.top-f.y>60)continue;const r=1.2;
  if(f.x>b.x0-r&&f.x<b.x1+r&&f.z>b.z0-r&&f.z<b.z1+r){const a=f.x-b.x0+r,bb=b.x1+r-f.x,c=f.z-b.z0+r,e=b.z1+r-f.z,mn=Math.min(a,bb,c,e);
   if(mn===a)f.x=b.x0-r;else if(mn===bb)f.x=b.x1+r;else if(mn===c)f.z=b.z0-r;else f.z=b.z1+r}}}
function setFriendMode(f,m){if(f.mode===m)return;f.prev=f.mode;f.mode=m;f.tr=TFD;f.tdel=0;f.mseed=Math.random()*6}
// friends pick their own targets and shoot on their own rhythm (never in sync with Bolt)
function friendTarget(f,R){let best=null,bd=R*R;const all=SHARKS.some(k=>k.alive)?targets.concat(SHARKS.filter(k=>k.alive)):targets;for(const t of all){if(!t.alive)continue;const d=(t.x-f.x)**2+(t.y-f.y)**2+(t.z-f.z)**2;if(d<bd){bd=d;best=t}}return best}
function friendShoot(f,t){const pe=PERS[f.d.pers]||PERS.cheerful,w=pe.w,o=[f.x,f.y+(f.mode===0?2:1.2),f.z],dx=t.x-o[0],dy=t.y-o[1],dz=t.z-o[2],l=Math.hypot(dx,dy,dz)||1,u=[dx/l,dy/l,dz/l];
 const P2=(k,sp,o2)=>shots.push(Object.assign({k,x:o[0]+u[0]*1.5,y:o[1]+u[1]*1.5,z:o[2]+u[2]*1.5,vx:u[0]*sp,vy:u[1]*sp,vz:u[2]*sp,life:2.2,r:1,g:0},o2||{}));
 if(w==='rocket')P2('missile',60,{tgt:t,blast:5,life:4});else if(w==='rapid'){P2('blaster',140);setTimeout(()=>P2('blaster',140),90)}else if(w==='bubble')P2('bubble',55,{r:1.6,life:3});
 else if(w==='confetti'){const tt=l/55;P2('confetti',0,{vx:dx/tt,vy:dy/tt+.5*14*tt,vz:dz/tt,g:14,life:4})}else if(w==='laser')P2('laser',200);else if(w==='water'){for(let i=0;i<4;i++)setTimeout(()=>P2('water',70),i*60)}
 else if(w==='cannon'){const tt=l/60;P2('ball',0,{vx:dx/tt,vy:dy/tt+.5*16*tt,vz:dz/tt,g:16,life:4,blast:4.5});emit(o[0],o[1],o[2],6,SMOKE,4,.6,.5,-1)}else if(w==='firework')P2('plasma',90,{r:1.4,blast:5});
 else if(w==='net')P2('net',70,{r:1.8});else if(w==='pie'){const tt=l/45;P2('pie',0,{vx:dx/tt,vy:dy/tt+.5*12*tt,vz:dz/tt,g:12,life:4})}
 const sk={rocket:'missile',rapid:'blaster',laser:'laser',bubble:'bubble'}[w];if(sk&&SFX[sk])SFX[sk]()}

// ---------- friends who are not out with Bolt drive and fly around town helping people ----------
const HELP=[];const isHelper=id=>HELP.some(h=>h.d.id===id);
function refreshHelpers(){const pool=S.friends.filter(id=>!S.out.includes(id)),want=pool.slice(0,3);
 for(const h of HELP.slice())if(!want.includes(h.d.id)){removeRoot(h.root);freeTree(h.root);HELP.splice(HELP.indexOf(h),1)}
 want.forEach((id,i)=>{if(HELP.some(h=>h.d.id===id))return;const d=FRIENDS.find(q=>q.id===id);if(!d)return;const x=GRID[(i*2+1)%5],z=GRID[(i*3)%5];
  const h=makeFriend(d,x,WALK,z);h.helper=true;h.job={st:'pick',t:Math.random()*3,path:[],ped:null};h.mode=d.air?(d.air==='heli'?2:3):1;h.prev=h.mode;h.set.list.forEach((n,j)=>{n.vis=j===h.mode});if(d.air)h.y=40;HELP.push(h)});
 if(typeof refreshBaseFriends==='function')refreshBaseFriends()}
function townPath(ax,az,bx,bz){const ni=(x,z)=>{let b=0,bd=1e9;TN.forEach((n,i)=>{const d=(n.x-x)**2+(n.z-z)**2;if(d<bd){bd=d;b=i}});return b};
 const a=ni(ax,az),b=ni(bx,bz),prev=new Array(TN.length).fill(-1),q=[a];prev[a]=a;while(q.length){const c=q.shift();if(c===b)break;for(const n of TN[c].nb){const j=typeof n==='number'?n:TN.indexOf(n);if(j>=0&&prev[j]<0){prev[j]=c;q.push(j)}}}
 const path=[];let c=b;while(c!==a&&c>=0){path.unshift([TN[c].x,TN[c].z]);c=prev[c]}return path}
function stepHelpers(dt){const near=!SPACE.on&&Math.hypot(P.x,P.z)<650;for(const h of HELP){h.root.vis=near;if(!near)continue;const j=h.job,air=!!h.d.air,am=air?(h.d.air==='heli'?2:3):1;
  if(h.tr>0)h.tr=Math.max(0,h.tr-dt);j.t-=dt;h.helping=false;h.face=null;
  if(j.st==='pick'){if(j.t>0){moveFriend(h,[h.x,air?40:h.y,h.z],dt,20,true);continue}const free=peds.filter(p=>!p.helpBy);const p=free[(Math.random()*free.length)|0];if(!p){j.t=3;continue}
   j.ped=p;p.helpBy=h;j.st='go';j.path=air?[]:townPath(h.x,h.z,p.x,p.z);const gx=GRID.reduce((a,v)=>Math.abs(v-p.x)<Math.abs(a-p.x)?v:a),gz=GRID.reduce((a,v)=>Math.abs(v-p.z)<Math.abs(a-p.z)?v:a);
   j.road=Math.abs(gx-p.x)<Math.abs(gz-p.z)?[gx,p.z]:[p.x,gz];j.t=40;if(h.mode!==am)setFriendMode(h,am)}
  else if(j.st==='go'){const p=j.ped;let tx=air?p.x:j.road[0],tz=air?p.z:j.road[1],ty=air?36:WALK;if(j.path.length){[tx,tz]=j.path[0];if(Math.hypot(tx-h.x,tz-h.z)<5)j.path.shift()}
   const dd=Math.hypot(p.x-h.x,p.z-h.z);if(air&&dd<40)ty=WALK+Math.max(0,dd-8)*.8;moveFriend(h,[tx,ty,tz],dt,air?(am===3?40:30):22,true);
   if((air?dd<10&&h.y<WALK+6:(!j.path.length&&Math.hypot(j.road[0]-h.x,j.road[1]-h.z)<4)||dd<10)||j.t<0){j.st='walk';setFriendMode(h,0);j.t=9}}
  else if(j.st==='walk'){const p=j.ped;if(h.tr>0){h.vx*=.9;h.vz*=.9;continue}p.pause=Math.max(p.pause,1);const a=Math.atan2(h.x-p.x,h.z-p.z);moveFriend(h,[p.x+Math.sin(a)*1.7,WALK,p.z+Math.cos(a)*1.7],dt,4,true);
   if(Math.hypot(p.x-h.x,p.z-h.z)<2.3||j.t<0){j.st='help';j.t=3.5;emit(p.x,WALK+2.4,p.z,14,CONF,3,.3,.9,-1)}}
  else if(j.st==='help'){const p=j.ped;p.pause=Math.max(p.pause,1);p.wave=true;h.helping=true;h.face=Math.atan2(p.x-h.x,p.z-h.z);moveFriend(h,[h.x,WALK,h.z],dt,1,true);
   if(j.t<0){j.st='pick';j.t=2+Math.random()*4;p.helpBy=null;setFriendMode(h,am)}}}}
let chatT=40;
function stepFriends(dt){const mov=Math.abs(P.spd)>1.5||P.mode===3||Math.abs(P.vy)>4;if(mov)anchorYaw=angLerp(anchorYaw,P.yaw,Math.min(1,dt*1.2));
 for(const f of FRS){f.root.vis=!SPACE.on;if(SPACE.on||f.hold)continue;const pe=PERS[f.d.pers]||PERS.cheerful;
  const want=fForm(f);if(f.mode!==want){f.tdel+=dt;if(f.tdel>.35+f.slot*.25)setFriendMode(f,want)}else f.tdel=0;
  if(f.tr>0)f.tr=Math.max(0,f.tr-dt*(window.__trSlow||1));
  const t=slotSpot(f),d=Math.hypot(t[0]-f.x,t[2]-f.z);
  if(d>(f.mode>=2?260:150)){f.x=t[0];f.z=t[2];f.y=t[1];f.tx=t[0];f.tz=t[2];f.ty=t[1];f.vx=f.vz=0;f.yaw=P.yaw;emit(f.x,f.y+1.5,f.z,10,DUST,5,.6,.5,2)}
  moveFriend(f,t,dt,[9,58,40,80,46][f.mode]);
  // personality: idle tricks and their own shooting rhythm
  f.idleT-=dt;if(f.mode===0&&f.spd<.5&&f.idleT<0){f.trick=1.2;f.idleT=6+Math.random()*10/(pe===PERS.goofy?3:1)}if(f.trick>0)f.trick-=dt;
  f.fireT-=dt;if(f.fireT<=0&&f.tr<=0){const tg=friendTarget(f,f.mode>=2?120:80);if(tg){friendShoot(f,tg);f.fireT=pe.rate*(.8+Math.random()*.7)}else f.fireT=.6}}
 chatT-=dt;if(chatT<0&&FRS.length&&state==='play'&&!act){chatT=45+Math.random()*40;const f=FRS[(Math.random()*FRS.length)|0],pe=PERS[f.d.pers];if(pe)toast(f.d.name+': '+pe.lines[(Math.random()*pe.lines.length)|0],2.6)}}
function animFriends(dt){for(const f of FRS.concat(HELP)){if(!f.root.vis)continue;const st=f.set;f.root.p=[f.x,f.y,f.z];f.root.r=[0,f.yaw,0];
 const t0=f.t0==null?1:f.t0,t=morphForms(st.list,f.mode,f.prev,f.tr,f.x,f.y,f.z,f.mseed||0,f.boatK||'');f.t0=t;
 const sp=f.spd,arm=P.mode===0&&P.cannon&&f.mode===0;st.cannon.vis=arm;st.armR.vis=!arm;st.cannon.r[0]+=((arm?-Math.PI/2:0)-st.cannon.r[0])*Math.min(1,dt*12);
 if(f.mode===0){f.walk+=sp*dt*1.5;const a=Math.sin(f.walk)*.7*Math.min(1,sp/4);st.legL.r[0]=a;st.legR.r[0]=-a;st.armL.r[0]=-a*.8;st.armR.r[0]=a*.8;
  if(f.helping){st.armR.r[0]=-2.4+Math.sin(time*9)*.45;st.armL.r[0]=-.6}
  if(f.trick>0&&sp<.5){const k=1-f.trick/1.2,pp=f.d.pers;if(pp==='goofy'||pp==='speedy'){f.root.p[1]=f.y+Math.sin(k*Math.PI)*1.6;f.root.r[1]=f.yaw+k*Math.PI*2}else if(pp==='cheerful'||pp==='gentle'){st.armR.r[0]=-2.6+Math.sin(k*20)*.4}else if(pp==='jokester'){st.armL.r[0]=-1.2+Math.sin(k*16)*.6;st.armR.r[0]=-1.2-Math.sin(k*16)*.6;f.root.r[1]=f.yaw+Math.sin(k*12)*.4}else if(pp==='brave'||pp==='protective'){st.armL.r[2]=-.6;st.armR.r[2]=.6}}}
 if(f.mode===1)st.wheels.forEach((w,i)=>{w.r[0]+=sp*dt/w.wr;w.r[1]=i<2?-clamp(f.bank,-.5,.5):0});
 if(f.mode===2){for(const r of st.rotors)r.r[1]+=dt*26;if(st.tailRotor)st.tailRotor.r[0]+=dt*30;st.heli.r[0]=clamp(sp/22,-1,1)*.18;st.heli.r[2]=-f.bank*.3}
 if(f.mode===3){if(st.prop)st.prop.r[2]+=dt*(20+sp);if(st.flame)st.flame.vis=false;st.plane.r[2]=-f.bank;st.plane.r[0]=0}
 if(f.mode===4){const u=pUnder();st.hull.vis=!u;st.sub.vis=u;st.boat.p[1]=u?0:Math.sin(time*2.2+f.x*.05)*.15}
 foldParts(st,st.list);morphFX(st.list,f.mode,f.prev,t,t0,f.x,f.y,f.z,false)}}
function fl2w(f,lx,ly,lz){const c=Math.cos(f.yaw),s=Math.sin(f.yaw);return[f.x+lx*c+lz*s,f.y+ly,f.z-lx*s+lz*c]}
// friends copy Bolt's weapon
function friendsFire(kind){for(const f of FRS){if(!f.root.vis||f.mode!==fMode()||f.tr>0)continue;const fw=[Math.sin(f.yaw),0,Math.cos(f.yaw)];
 if(kind==='cannon'){const ck=S.cannon||'basicCannon',tip=fl2w(f,-.84,2.08,2.1);
  if(ck==='hyper'){BEAMS.push({n:(()=>{const n=addRoot(node(BEAMM));n.noShadow=true;return n})(),t:-.15*(f.slot+1),x0:tip[0],y0:tip[1],z0:tip[2],fx:fw[0],fz:fw[2],last:4,flushT:0,dirty:false,ix:tip[0],iy:tip[1],iz:tip[2]});const b=BEAMS[BEAMS.length-1];b.o=kid(b.n,BEAMO);b.o.alpha=.45;continue}
  const t=nearestTarget(tip[0],tip[1],tip[2],fw,80,.5);let d=fw,sp=ck==='plasma'?95:55;if(t){const dx=t.x-tip[0],dy=t.y-tip[1],dz=t.z-tip[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}
  if(ck==='plasma')shots.push({k:'plasma',x:tip[0],y:tip[1],z:tip[2],vx:d[0]*95,vy:d[1]*95,vz:d[2]*95,life:2.2,r:1.4,g:0,blast:9});
  else shots.push({k:'ball',x:tip[0],y:tip[1],z:tip[2],vx:d[0]*sp,vy:d[1]*sp+8,vz:d[2]*sp,life:4,r:1,g:20,blast:ck==='megaCannon'?8:4.5});emit(tip[0],tip[1],tip[2],6,SMOKE,4,.6,.5,-1)}
 if(kind==='guns'){const gd=GUNS[S.gun]||GUNS.blaster,o=fl2w(f,(Math.random()<.5?-1:1)*1.6,1,1.7),t=nearestTarget(o[0],o[1],o[2],fw,190,.25);let d=fw;
  if(t){const dx=t.x-o[0],dy=t.y-o[1],dz=t.z-o[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}const sp=gd.spd+f.spd;shots.push({k:gd.k,x:o[0],y:o[1],z:o[2],vx:d[0]*sp,vy:d[1]*sp,vz:d[2]*sp,life:gd.k==='bubble'?3:1.6,r:gd.k==='bubble'?1.6:.9,g:0})}
 if(kind==='missile'){const o=fl2w(f,0,.8,1),t=nearestTarget(o[0],o[1],o[2],fw,280,.9);shots.push({k:'missile',x:o[0],y:o[1],z:o[2],vx:fw[0]*(f.spd+20),vy:0,vz:fw[2]*(f.spd+20),life:5,r:1.2,g:0,tgt:t,blast:6})}
 if(kind==='shell'){const o=fl2w(f,0,2,2);const t=nearestTarget(o[0],o[1],o[2],fw,200,.7);let v=[fw[0]*80,10,fw[2]*80];if(t){const dx=t.x-o[0],dz=t.z-o[2],dd=Math.hypot(dx,dz),tt=dd/80;v=[dx/tt,(t.y-o[1])/tt+.5*12*tt,dz/tt]}
  shots.push({k:'ball',x:o[0],y:o[1],z:o[2],vx:v[0],vy:v[1],vz:v[2],life:5,r:1.2,g:12,blast:8})}}}

// ---------------- friends staying at the base ----------------
const BASE_ROOMS=['garage','kitchen','hospital','missions','friends','office','pad','yard'];
const baseF={};
function friendRoom(id){const i=FRIENDS.findIndex(f=>f.id===id);return roomOf(BASE_ROOMS[(i*3+1)%BASE_ROOMS.length])}
function refreshBaseFriends(){for(const id in baseF)if(S.out.includes(id)||!S.friends.includes(id)||isHelper(id)){removeRoot(baseF[id].root);freeTree(baseF[id].root);delete baseF[id]}
 S.friends.forEach(id=>{if(S.out.includes(id)||baseF[id]||isHelper(id))return;const d=FRIENDS.find(f=>f.id===id);if(!d)return;const rm=friendRoom(id),k=FRIENDS.indexOf(d);
  const t=robotTree(d.c,d.style),root=addRoot(t.root);const x=rm.cx+((k%3)-1)*5,z=(rm.fz+rm.bz)/2+(rm.id==='pad'||rm.id==='yard'?6:1.5);root.p=[x,rm.y+.15,z];root.r=[0,Math.PI,0];
  baseF[id]={t,root,x0:x,z0:z,ph:k*1.7,room:rm}})}
function stepBaseFriends(dt){const near=dist2(P.x,P.z,HQ[0],HQ[1])<320&&!SPACE.on;for(const id in baseF){const b=baseF[id];b.root.vis=near;if(!near)continue;b.ph+=dt;
 const walk=Math.sin(b.ph*.35),x=b.x0+walk*3.5;b.root.p[0]=x;b.root.r[1]=Math.cos(b.ph*.35)>0?Math.PI/2:-Math.PI/2;if(Math.abs(Math.cos(b.ph*.35))<.25)b.root.r[1]=Math.PI;
 const mv=Math.abs(Math.cos(b.ph*.35))>.25,a=mv?Math.sin(b.ph*5)*.6:0;b.t.legL.r[0]=a;b.t.legR.r[0]=-a;b.t.armL.r[0]=mv?-a:Math.sin(b.ph*3)*.6-.8;b.t.armR.r[0]=mv?a:Math.sin(b.ph*3+1)*.6-.8;b.t.cannon.vis=false}}

// ---------------- the HQ crew ----------------
const CREW=[
 {id:'frang',name:'Frang',role:'Mechanic',room:'garage',style:'m',c:{main:0xff8a1f,second:0x6b7785,trim:0xc0c7cf,eyes:0x67f0ff},
  lines:['*yaaawn* Oh! Hey, Bolt! Long night fixing Turbo’s bumper. But I’m smiling! What can I fix up for you?','Every bolt tight, every gear greased, and a smile on top. What do you need today?','I’m a little sleepy... but never too tired to help a friend!','Shauncie asked me to tune up the friends’ wheels this morning. Happy to do it. She works so hard!','Coffee? Nope. I run on motor oil and good vibes. Let’s upgrade something!','*stretches* Okay, I’m awake! Paint job or new parts?']},
 {id:'shauncie',name:'Shauncie',role:'Friends Manager',room:'friends',style:'f',c:{main:0x8b5cf6,second:0x67f0ff,trim:0xf4f6f8,eyes:0xffd166},
  lines:['Hi, Bolt! I keep track of all our robot friends. Who’s coming exploring with you?','Frang fixed up everybody’s wheels this morning. Isn’t he the best?','Everyone who stays here helps around the base. Nobody sits around on my watch!','Looking for someone? Just ask me. I always know where everybody is!']},
 {id:'genfer',name:'Genfer',role:'Kitchen and Hospital',room:'kitchen',style:'f',c:{main:0xf4f6f8,second:0xff5d8f,trim:0xc0c7cf,eyes:0x67b7ff},
  lines:['Sit down. Eat something. Then you can go.','You’ve been flying all day. Water first, then missions.','No running in my kitchen, Bolt.','If something hurts, you come straight to my hospital. No arguing.','Sleep is not optional. Remind Frang of that too.']},
 {id:'jermole',name:'Jermole',role:'Mission Boss',room:'missions',style:'m',c:{main:0x2fb36a,second:0xffd166,trim:0x2b2f36,eyes:0xffffff},
  lines:['Welcome to the Mission Room! I keep the main story and the side stories in order.'],
  jokes:['Why did the robot go on vacation? It needed to recharge! ...I’ll be here all week.','What’s a robot’s favorite snack? Micro-chips!','Why was the plane sent to its room? Bad altitude!','Knock knock. Who’s there? Gear. Gear who? Gear we go, next mission!','Why did the helicopter do so well in school? It always had the right propeller answer!','What do you call a robot that takes the long way? R2-Detour! Ha!','Why don’t robots ever get scared? They have nerves of steel!','How does a boat say hello? It just waves!']},
 {id:'slipstream',name:'Slipstream',role:'CEO and Owner',room:'office',style:'m',scale:1.12,c:{main:0x1e2a4a,second:0xd4a017,trim:0xc0c7cf,eyes:0x67f0ff},
  lines:['Welcome to B.A.S Robotics, Bolt. Everyone here matters to me. My door is always open.','My job is simple: help everyone, and bring every one of you home safe. Whatever it takes.','Coins can be replaced. Robots can’t. Never take a risk you don’t need to.','I’d give up my own wings before I let anyone on this team get hurt.','Check in with Genfer after a tough mission. That’s an order. A kind one.']}];
for(const c of CREW){const rm=roomOf(c.room),t=robotTree(c.c,c.style),root=addRoot(t.root);c.t=t;c.root=root;c.x=rm.cx+(c.id==='genfer'?-6:0);c.z=rm.fz+5;root.p=[c.x,rm.y+.15,c.z];root.r=[0,Math.PI,0];if(c.scale)root.s=[c.scale,c.scale,c.scale];
 const acc=ownMesh(g=>{if(c.id==='frang'){g.add(RB(.7,.18,.7,.06),col(0x1d4ed8),[0,.62,.06]);g.add(BOX,col(0x1d4ed8),[0,.56,.42],[.6,.06,.34])}
  if(c.id==='genfer'){g.add(RB(.5,.22,.36,.06),col(0xffffff),[0,.64,0]);g.add(BOX,col(0xd62828,1),[0,.66,.19],[.16,.05,.02]);g.add(BOX,col(0xd62828,1),[0,.66,.19],[.05,.16,.02])}
  if(c.id==='jermole'){g.add(TOR,col(0x2b2f36),[0,.4,0],[.38,.38,.38],[0,0,Math.PI/2]);g.add(SPHL,col(0x2b2f36),[.38,.3,.12],[.08,.1,.08])}
  if(c.id==='shauncie'){g.add(BOX,col(0xffd166),[0,.65,-.1],[.1,.12,.4])}},PANEL);kid(t.head,acc);
 if(c.id==='frang')kid(t.armR,build(g=>{g.add(BOX,col(0xc0c7cf),[0,-1.25,.25],[.12,.12,.7]);g.add(TOR,col(0xc0c7cf),[0,-1.25,.62],[.14,.14,.14])}));
 if(c.id==='shauncie')kid(t.armL,build(g=>{g.add(BOX,col(0x8a5a33),[0,-1.1,.3],[.05,.6,.45]);g.add(BOX,col(0xffffff),[.03,-1.08,.3],[.02,.5,.38])}));
 if(c.id==='slipstream')kid(t.root,ownMesh(g=>{for(const s of [-1,1])g.add(BOX,col(0xd4a017),[s*.9,2.1,-.5],[1.4,.1,.6],[0,s*.4,s*.35])},PANEL));
 if(c.id==='genfer')kid(t.armL,build(g=>g.add(BOX,col(0xff9ec7),[0,-1.15,.2],[.3,.2,.3])));
 solids.push({x:c.x,z:c.z,r:.9,top:rm.y+3,plane:false})}
function stepCrew(dt){const near=dist2(P.x,P.z,HQ[0],HQ[1])<320&&!SPACE.on;for(const c of CREW){c.root.vis=near;if(!near)continue;const t=c.t,d=dist2(P.x,P.z,c.x,c.z);
 const face=d<14?Math.atan2(P.x-c.x,P.z-c.z):Math.PI;c.root.r[1]=angLerp(c.root.r[1],face,Math.min(1,dt*4));
 const ph=time+c.x;t.armL.r[0]=Math.sin(ph*1.3)*.15;t.armR.r[0]=Math.sin(ph*1.1)*.15;t.legL.r[0]=t.legR.r[0]=0;t.cannon.vis=false;t.head.r[0]=0;t.head.r[2]=0;
 if(c.id==='frang'&&(time%9)<1.6){t.head.r[0]=-.35;t.armR.r[0]=-2.4;t.armL.r[0]=-2.4}
 if(d<7&&c.talkT>0){t.armR.r[0]=-2.6;t.armR.r[2]=Math.sin(time*9)*.3}else t.armR.r[2]=0;c.talkT=(c.talkT||0)-dt;
 if(d<9&&!c.greeted){c.greeted=true;c.talkT=2}if(d>20)c.greeted=false}}
const pick=a=>a[(Math.random()*a.length)|0];
function crewPanel(c,line,body){state='panel';panelKind='crew';releaseAll();showGo();
 $('panelC').innerHTML=`<div class="ph"><h2>${c.name}<small class="role"> • ${c.role}</small></h2><button class="x" id="pX" aria-label="Close">✕</button></div>
 <div class="say"><span class="av" style="background:${hex6(c.c.main)};border-color:${hex6(c.c.second)}"></span><p>${line}</p></div>${body||''}`;
 $('panel').classList.remove('hide');$('pX').addEventListener('click',closePanel);SFX.hook()}
function talkTo(id){const c=CREW.find(x=>x.id===id);if(!c||state!=='play')return;c.talkT=2.5;
 if(id==='frang'){crewPanel(c,pick(c.lines),`<div class="btns"><button class="big" id="cUp">Upgrades</button><button class="big alt" id="cPaint">Paint Bolt</button></div>`);
  $('cUp').onclick=()=>{closePanel();openShop()};$('cPaint').onclick=()=>{closePanel();openPanel('shop',['Paint'])}}
 else if(id==='shauncie')shauncie(pick(c.lines));
 else if(id==='genfer')genfer(c);
 else if(id==='jermole')jermole(c);
 else if(id==='slipstream'){const first=!S.ssGift;let line=pick(c.lines);if(first){line='Welcome, Bolt. Here, take 200 coins for gear. Don’t argue. Spending it on my team is the best deal I ever make.';S.ssGift=true;addCoins(200);SFX.buy();save()}
  const seen=Object.keys(S.seen||{}).length;
  crewPanel(c,line,`<div class="rep"><b>Team report</b><span>Level ${level()} of ${LEVELS.length}</span><span>Missions ${MISSIONS.filter(m=>S.mdone[m.id]).length} of ${MISSIONS.length}</span><span>Friends found ${S.friends.length} of 10</span><span>Animals spotted ${seen} of ${ZOO_KINDS.length}</span><span>${S.wreck?'Sunken treasure found':'Sunken treasure still hidden'}</span><span>${S.animalCore?'Animal Core found':'Animal Core: not yet'}</span></div>`)}}
function shauncie(line){const c=CREW.find(x=>x.id==='shauncie');const mo=maxOut();
 const rows=FRIENDS.filter(f=>S.friends.includes(f.id)).map(f=>{const out=S.out.includes(f.id);return`<div class="fi ${out?'on':''}"><span class="fd" style="background:${hex6(f.c.main)};border-color:${hex6(f.c.second)}"></span><span class="fn"><b>${f.name}</b><small>${out?'Exploring with you':'At base: '+friendRoom(f.id).name}</small></span><button data-where="${f.id}" class="alt">Where?</button><button data-tog="${f.id}" ${!out&&S.out.length>=mo?'disabled':''}>${out?'Send home':'Take along'}</button></div>`}).join('');
 crewPanel(c,line,`<p class="tiny">${maxLevel()?'You reached the top level, so every friend can come along!':`Up to ${mo} friends can explore with you. At the top level (Level ${LEVELS.length}) everyone can come!`} (${S.out.length} out now)</p>
  ${maxLevel()?'<div class="btns"><button class="big" id="allOut">Bring everyone!</button></div>':''}<div class="flist wide">${rows}</div>${S.friends.length<10?`<p class="tiny">${10-S.friends.length} more friends to find. Win missions to meet them!</p>`:''}`);
 const pc=$('panelC');
 pc.querySelectorAll('[data-tog]').forEach(b=>b.onclick=()=>{const id=b.dataset.tog;if(S.out.includes(id))S.out=S.out.filter(x=>x!==id);else if(S.out.length<maxOut())S.out.push(id);spawnFriends();save();shauncie(S.out.includes(id)?'Great choice! They’re heading out with you.':'Okay! They’ll help out here at base.')});
 pc.querySelectorAll('[data-where]').forEach(b=>b.onclick=()=>{const f=FRIENDS.find(x=>x.id===b.dataset.where);if(S.out.includes(f.id)){shauncie(`${f.name} is out exploring with you right now! Look behind you.`);return}
  const rm=friendRoom(f.id);crewPanel(c,`${f.name} is in the <b>${rm.name}</b>${rm.id==='kitchen'?', helping Genfer cook':rm.id==='garage'?', handing Frang his tools':rm.id==='hospital'?', tidying up the beds':rm.id==='missions'?', listening to Jermole’s jokes':rm.id==='office'?', helping Slipstream with reports':rm.id==='pad'?', polishing the rocket':''}.`,`<div class="btns"><button class="big" id="wGo">Show me the way</button><button class="big alt" id="wBack">Back</button></div>`);
  $('wGo').onclick=()=>{closePanel();setGPS(rm.cx,(rm.fz+rm.bz)/2,f.name)};$('wBack').onclick=()=>shauncie(pick(c.lines))});
 const ao=$('allOut');if(ao)ao.onclick=()=>{S.out=S.friends.slice();spawnFriends();save();shauncie('Everybody out! Have fun, and stay together!')}}
function genfer(c){const st={m:MISSIONS.filter(m=>S.mdone[m.id]).length,f:S.friends.length,w:!!S.wreck,l:level(),a:Object.keys(S.seen||{}).length,c:!!S.animalCore,sp:S.spaceVisits||0};const pr=S.gen||st;let line=null;
 if(st.m>pr.m){const last=MISSIONS.filter(m=>S.mdone[m.id]).pop();line=`You finished ${st.m-pr.m>1?'more missions':'“'+last.name+'”'}. That was truly good work. Now sit and eat.`}
 else if(st.f>pr.f)line='You brought a new friend home safe. That is truly good. Make sure they eat too.';
 else if(st.w&&!pr.w)line='You found that old treasure without a scratch. That was truly well done.';
 else if(st.c&&!pr.c)line='The Animal Core. That took real patience. Truly good.';
 else if(st.l>pr.l)line=`Level ${st.l}. You earned it. Don’t let it go to your head.`;
 S.gen=st;save();crewPanel(c,line||pick(c.lines),`<div class="btns"><button class="big" id="gSnack">Have a snack</button><button class="big alt" id="gCheck">Check-up</button></div>`);
 $('gSnack').onclick=()=>{P.snackT=90;closePanel();toast('Genfer: “Eat slowly.” Bolt feels full of energy! (faster for 90 seconds)',4);SFX.coin()};
 $('gCheck').onclick=()=>{crewPanel(c,P.snackT>0?'All systems good. You already ate. Go on, then.':'All systems good. But you skipped your snack. Eat something.',`<div class="btns"><button class="big alt" id="gOk">Okay, Genfer</button></div>`);$('gOk').onclick=closePanel}}
const STORY=[{id:'t1'},{id:'t2'},{id:'t3'},{id:'t4'},{id:'t5'},{id:'f1'},{id:'k1'},{id:'space',name:'Blast off to the Space Station',done:()=>(S.spaceVisits||0)>0,go:()=>setGPS(PAD[0],PAD[2],'the rocket pad')},
 {id:'core',name:'Find the Animal Core (Level 10)',done:()=>!!S.animalCore,go:()=>setGPS(ZC[0],ZC[1],'the Zoo')}];
const SIDE=[{id:'r2'},{id:'c2'},{id:'h2'},{id:'p2'},{id:'b2'},{id:'wreck',name:'Find the sunken treasure (needs the Submarine)',done:()=>!!S.wreck,go:()=>setGPS(WRECK.x,WRECK.z,'the shipwreck')},
 {id:'zoo',name:'Spot every animal at the Zoo and the islands',done:()=>Object.keys(S.seen||{}).length>=ZOO_KINDS.length,go:()=>setGPS(ZC[0],ZC[1],'the Zoo')},{id:'allf',name:'Find all 10 robot friends',done:()=>S.friends.length>=10,go:null}];
function storyRow(s,i,next){const m=MISSIONS.find(x=>x.id===s.id);const name=m?m.name:s.name,done=m?!!S.mdone[m.id]:s.done();
 return`<div class="mi ${done?'done':''} ${next?'next':''}"><span class="num">${i}</span><span><b>${done?'✓ ':''}${name}</b><small>${done?'Done':next?'Up next!':m?NAMES[m.form]+' mission':''}</small></span>${(m||s.go)&&!done?`<button data-sgo="${s.id}">Guide me</button>`:''}</div>`}
function jermole(c){const nextI=STORY.findIndex(s=>{const m=MISSIONS.find(x=>x.id===s.id);return m?!S.mdone[m.id]:!s.done()});
 crewPanel(c,pick(c.lines)+' '+pick(c.jokes),`<h3 class="fh">Main story</h3><div class="mlist">${STORY.map((s,i)=>storyRow(s,i+1,i===nextI)).join('')}</div><h3 class="fh">Side stories</h3><div class="mlist">${SIDE.map((s,i)=>storyRow(s,i+1,false)).join('')}</div>
 <div class="btns"><button class="big alt" id="jJoke">Tell me another joke</button></div>`);
 $('panelC').querySelectorAll('[data-sgo]').forEach(b=>b.onclick=()=>{const id=b.dataset.sgo,s=STORY.concat(SIDE).find(x=>x.id===id);closePanel();if(MISSIONS.find(m=>m.id===id))gpsMission(id);else if(s.go)s.go()});
 $('jJoke').onclick=()=>{const p=$('panelC').querySelector('.say p');p.textContent=pick(c.jokes);SFX.boing()}}

// ---------------- zoo + island animals ----------------
const ZOO_KINDS=['lion','elephant','giraffe','zebra','penguin','monkey','hippo','bear','tiger'];
const ANAME={lion:'Lions',elephant:'Elephants',giraffe:'Giraffes',zebra:'Zebras',penguin:'Penguins',monkey:'Monkeys',hippo:'Hippos',bear:'Alaskan brown bears',tiger:'Tigers'};
// ---------- detailed zoo animals (lofted bodies, real proportions, painted patterns) ----------
const ZSEG={};function zseg(g,c,a,b,r0,r1,o){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz)||1e-3,k=(r1/r0).toFixed(2);const pr=ZSEG[k]||(ZSEG[k]=cylP(+k,1,12));
 g.add(pr,c,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r0,L,r0],[Math.acos(clamp(dy/L,-1,1)),Math.atan2(dx,dz),0],o)}
const ZH3=(x,y,z)=>{const f=v=>v-Math.floor(v);return[f(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453),f(Math.sin(x*269.5+y*183.3+z*246.1)*43758.5453),f(Math.sin(x*113.5+y*271.9+z*124.6)*43758.5453)]};
function zcell(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let f1=9,f2=9,id=0;
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const h=ZH3(ix+a,iy+b,iz+c),d=Math.hypot(ix+a+h[0]-x,iy+b+h[1]-y,iz+c+h[2]-z);if(d<f1){f2=f1;f1=d;id=h[0]}else if(d<f2)f2=d}return[f1,f2,id]}
function zloft(secs,M,N){const o=[];for(let i=0;i<M;i++){const t=i/(M-1)*(secs.length-1),k=Math.min(secs.length-2,Math.floor(t)),f=t-k,a=secs[k],b=secs[k+1];o.push(a.map((v,j)=>v+(b[j]-v)*f))}return loftP(o,N,true)}
const zmix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,0];
// patterns
const GIR=(sc)=>(x,y,z)=>{const c=zcell(x*sc,y*sc,z*sc),e=c[1]-c[0];if(e<.12)return[.95,.9,.78,0];return zmix([.66,.36,.13],[.5,.25,.09],c[2])};
const ZEB=(fq,belly)=>(x,y,z)=>{if(belly!=null&&y<belly)return[.96,.96,.94,0];const s=Math.sin(z*fq+Math.sin(y*4.2+z)*1.25+Math.sin(x*3)*.3);return s>.2?[.08,.08,.09,0]:[.97,.97,.95,0]};
const ZEBL=(x,y,z)=>{const s=Math.sin(y*15);return s>.15?[.08,.08,.09,0]:[.97,.97,.95,0]};
const TIG=(fq)=>(x,y,z)=>{if(y<-.25)return[.97,.95,.9,0];const s=Math.sin(z*fq+Math.sin(y*5)*1.4);return s>.55?[.07,.06,.05,0]:zmix([.93,.5,.12],[.98,.62,.22],Math.max(0,y)*.6)};
const FURC=(base,var1)=>(x,y,z)=>{const n=.5+.5*Math.sin(x*7.1+z*5.3)*Math.cos(y*6.7-z*3.1);return zmix(base,var1,n)};
// a leg in two parts with a knee, built hanging from its hip pivot
function zleg(L,r0,r1,o){o=o||{};return build(g=>{const kz=o.kz||.04,ky=-L*.5,hy=-L+.1;const cU=o.fu?{f:o.fu}:0,cL=o.fl?{f:o.fl}:0;
 g.add(cylP(1,r1/r0,14),col(o.c||0x999999),[0,ky/2,kz/2],[r0,Math.abs(ky),r0],0,cU||0);
 g.add(SPHM,col(o.c2||o.c||0x999999),[0,ky,kz],[r1*1.15,r1*1.15,r1*1.15],0,cL||cU||0);
 zseg(g,col(o.c2||o.c||0x999999),[0,ky,kz],[0,hy,0],r1,r1*.82,cL||cU||0);
 if(o.paw){g.add(SPHM,col(o.c2||o.c||0x999999),[0,-L+r1*.6,r1*.6],[r1*1.4,r1*.8,r1*1.7],0,cL||cU||0);for(let i=-1;i<=1;i++)g.add(SPHL,col(0xf2efe6),[i*r1*.6,-L+r1*.25,r1*2.1],[r1*.25,r1*.2,r1*.3])}
 else g.add(cylP(1.1,1,12),col(o.hoof||0x1b1714),[0,-L+.06,0],[r1*1.05,.12,r1*1.15])})}
// head helper: parts are given in head space (forward +z), then pitched and placed
function zhead(g,c,pitch){const cp=Math.cos(pitch),sp=Math.sin(pitch);return(pr,cc,p,s,o,rx)=>{const y=p[1]*cp-p[2]*sp,z=p[1]*sp+p[2]*cp;g.add(pr,cc,[c[0]+p[0],c[1]+y,c[2]+z],s,[(rx||0)+pitch,0,0],o||0)}}
function zooParts(kind){const q={};
 if(kind==='giraffe'){const gp={f:GIR(2.2)},dk=col(0x3b2414);
  q.body=build(g=>{g.add(zloft([[-1.15,0,2.92,.14,.16,2.2],[-1.0,0,2.96,.37,.43,2.3],[-.6,0,3.0,.5,.55,2.3],[0,0,3.08,.54,.6,2.3],[.55,0,3.2,.55,.63,2.3],[.95,0,3.32,.46,.55,2.3],[1.16,0,3.42,.22,.3,2.2]],18,28),col(0xc08040),Z3,O3,Z3,gp);
   const A=1.12,base=[0,3.35,.86],L=3.3;g.add(zloft([[0,0,0,.31,.36,2.2],[.6,0,0,.26,.31,2.2],[1.6,0,0,.2,.24,2.2],[2.6,0,0,.16,.19,2.2],[3.35,0,0,.14,.16,2.2]],16,20),col(0xc08040),base,O3,[-A,0,0],gp);
   const d=[0,Math.sin(A),Math.cos(A)],nb=[0,Math.cos(A),-Math.sin(A)];for(let i=0;i<13;i++){const t=.15+i*.24,r=.3-.012*i*1.1;g.add(CONE7,dk,[0,base[1]+d[1]*t+nb[1]*r,base[2]+d[2]*t+nb[2]*r],[.05,.14,.04],[-A+1.4,0,0])}
   const hc=[0,base[1]+d[1]*L+.12,base[2]+d[2]*L+.1],h=zhead(g,hc,.55);
   h(SPHM,col(0xc8904a),[0,0,0],[.2,.22,.3],{f:GIR(6)});h(zloft([[.05,0,-.04,.17,.17,2.2],[.35,0,-.06,.14,.14,2.2],[.62,0,-.08,.11,.12,2.2],[.72,0,-.09,.08,.08,2.2]],6,16),col(0xd8a86a),[0,0,0],O3);
   h(SPHL,col(0x2b1d14),[0,-.07,.74],[.06,.035,.03]);for(const s of [-1,1]){h(SPHL,col(0x2b1d14),[s*.05,-.06,.72],[.025,.02,.02]);h(SPHM,col(0x120c08),[s*.16,.07,.06],[.045,.055,.045]);h(SPHL,col(0xffffff,1),[s*.18,.085,.09],[.012,.012,.01]);
    h(CYL7,col(0xb0783a),[s*.08,.3,-.08],[.035,.24,.035]);h(SPHM,dk,[s*.08,.43,-.08],[.055,.055,.055]);h(SPHM,col(0xd8a86a),[s*.2,.16,-.15],[.13,.045,.06],0,0)}});
  q.leg=zleg(2.5,.16,.095,{c:0xc08040,c2:0xead7b0,fu:GIR(3.4)});q.legs=[[.3,2.62,.72],[-.3,2.62,.72],[.3,2.55,-.75],[-.3,2.55,-.75]];
  q.tailM=build(g=>{zseg(g,col(0xc08040),[0,0,0],[0,-1.2,-.25],.045,.03);g.add(SPHM,col(0x2b1d14),[0,-1.3,-.27],[.08,.16,.08])});q.tail=[0,2.98,-1.12]}
 if(kind==='zebra'){const zb={f:ZEB(10,1.2)};
  q.body=build(g=>{g.add(zloft([[-1.02,0,1.56,.1,.13,2.2],[-.86,0,1.58,.34,.4,2.4],[-.4,0,1.55,.42,.46,2.4],[.2,0,1.55,.42,.47,2.4],[.65,0,1.62,.36,.44,2.3],[.92,0,1.72,.2,.3,2.2]],22,30),col(0xeeeeee),Z3,O3,Z3,zb);
   const A=.85,base=[0,1.78,.74];g.add(zloft([[0,0,0,.18,.3,2.3],[.5,0,0,.14,.25,2.3],[1.08,0,0,.12,.19,2.3]],12,22),col(0xeeeeee),base,O3,[-A,0,0],{f:ZEB(12)});
   const d=[0,Math.sin(A),Math.cos(A)],nb=[0,Math.cos(A),-Math.sin(A)];for(let i=0;i<12;i++){const t=.05+i*.09;g.add(BOX,col(i%2?0x111111:0xf4f4f4),[0,base[1]+d[1]*t+nb[1]*.24,base[2]+d[2]*t+nb[2]*.24],[.05,.14,.08],[-A,0,0])}
   const hc=[0,base[1]+d[1]*1.1+.02,base[2]+d[2]*1.1+.05],h=zhead(g,hc,1.0);
   h(zloft([[-.15,0,0,.11,.15,2.3],[.12,0,0,.12,.16,2.3],[.45,0,-.02,.09,.11,2.3],[.7,0,-.03,.075,.085,2.3]],10,18),col(0xeeeeee),[0,0,0],O3,{f:ZEB(18)});
   h(SPHM,col(0x151515),[0,-.03,.72],[.085,.09,.08]);for(const s of [-1,1]){h(SPHL,col(0x050505),[s*.04,-.01,.79],[.02,.02,.015]);h(SPHM,col(0x0c0c0c),[s*.115,.05,.05],[.035,.04,.035]);h(SPHL,col(0xffffff,1),[s*.13,.06,.075],[.01,.01,.01]);
    h(CONE7,col(0xf2f2f2),[s*.08,.2,-.1],[.06,.18,.035],0,s*0+.0);h(CONE7,col(0x111111),[s*.08,.29,-.1],[.03,.06,.02])}});
  q.leg=zleg(1.32,.1,.065,{c:0xeeeeee,fu:ZEBL,fl:ZEBL,hoof:0x111111});q.legs=[[.2,1.34,.7],[-.2,1.34,.7],[.22,1.34,-.72],[-.22,1.34,-.72]];
  q.tailM=build(g=>{zseg(g,col(0xeeeeee),[0,0,0],[0,-.6,-.15],.03,.025);g.add(SPHM,col(0x111111),[0,-.7,-.17],[.06,.14,.06])});q.tail=[0,1.6,-1.0]}
 if(kind==='lion'||kind==='tiger'){const tg=kind==='tiger',bf=tg?{f:TIG(9)}:{f:FURC([.8,.57,.25],[.86,.64,.3])},mn=col(0x7a4422);
  q.body=build(g=>{g.add(zloft([[-1.25,0,1.3,.14,.16,2.3],[-1.05,0,1.35,.48,.48,2.4],[-.3,0,1.33,.5,.5,2.4],[.5,0,1.42,.56,.56,2.4],[1.0,0,1.5,.48,.52,2.3],[1.22,0,1.55,.25,.3,2.2]],18,26),col(0xc8923c),Z3,O3,Z3,bf);
   const h=zhead(g,[0,1.72,1.42],.05);if(!tg){h(SPHM,mn,[0,.02,-.12],[.62,.62,.5],{r:.8});for(let i=0;i<10;i++){const a=i/10*Math.PI*2;h(SPHM,col(i%2?0x6a3a1c:0x8a5028),[Math.cos(a)*.48,Math.sin(a)*.48,-.1],[.24,.24,.3])}}
   h(SPHM,col(tg?0xe8862a:0xc8923c),[0,0,.12],[.34,.33,.36],tg?{f:TIG(14)}:0);h(SPHM,col(0xf4e7d3),[0,-.1,.4],[.2,.15,.17]);h(SPHM,col(0x3b2420),[0,.0,.52],[.08,.055,.05]);
   for(const s of [-1,1]){h(SPHM,col(0xf4e7d3),[s*.1,-.1,.45],[.1,.09,.08]);h(SPHM,col(0x1a120a),[s*.13,.1,.39],[.05,.045,.03]);h(SPHL,col(0xffb020,.8),[s*.13,.1,.415],[.032,.032,.015]);h(SPHM,col(tg?0xe8862a:0xc8923c),[s*.22,.3,.0],[.09,.09,.04])}});
  q.leg=zleg(1.15,.2,.13,{c:tg?0xe8862a:0xc8923c,paw:1,fu:tg?TIG(12):null});q.legs=[[.36,1.18,.85],[-.36,1.18,.85],[.38,1.2,-.85],[-.38,1.2,-.85]];
  q.tailM=build(g=>{zseg(g,col(tg?0xe8862a:0xc8923c),[0,0,0],[0,-.5,-.6],.06,.045,tg?{f:TIG(20)}:0);zseg(g,col(tg?0xe8862a:0xc8923c),[0,-.5,-.6],[0,-.65,-1.1],.045,.04);g.add(SPHM,col(tg?0x111111:0x6a3a1c),[0,-.67,-1.15],[.09,.09,.12])});q.tail=[0,1.45,-1.22]}
 if(kind==='elephant'){const gr={f:FURC([.52,.53,.55],[.45,.46,.48])},GC=col(0x8a8f96);
  q.body=build(g=>{g.add(zloft([[-1.6,0,2.3,.4,.55,2.2],[-1.35,0,2.4,1.05,1.05,2.3],[-.3,0,2.5,1.22,1.18,2.3],[.8,0,2.55,1.2,1.15,2.3],[1.45,0,2.6,.9,.95,2.2],[1.75,0,2.75,.5,.6,2.1]],16,26),GC,Z3,O3,Z3,gr);
   const h=zhead(g,[0,3.05,1.95],0);h(SPHM,GC,[0,0,0],[.72,.78,.7],gr);h(SPHM,GC,[0,.38,.1],[.55,.34,.5],gr);
   for(const s of [-1,1]){h(SPHM,col(0x7d828a),[s*.78,.05,-.15],[.12,.85,.68],gr,0);h(SPHM,col(0xc9a6a6),[s*.72,.05,-.1],[.06,.68,.52]);h(SPHM,col(0x111111),[s*.42,.22,.5],[.06,.06,.04]);
    zseg(g,col(0xf4efe2),[s*.3,2.5,2.45],[s*.42,2.15,3.0],.09,.04)}
   const T=[[0,2.85,2.55],[0,2.4,2.85],[0,1.85,3.0],[0,1.35,3.0],[0,1.0,3.15],[0,.85,3.4]];for(let i=0;i<T.length-1;i++)zseg(g,GC,T[i],T[i+1],.32-i*.05,.28-i*.05,gr);
   for(let i=0;i<5;i++)g.add(TOR,col(0x7d828a),[0,2.6-i*.35,2.75+i*.05],[.3-i*.035,.3-i*.035,.08],[Math.PI/2,0,0])});
  q.leg=zleg(1.75,.42,.36,{c:0x8a8f96,hoof:0xd9d4c8,fu:FURC([.52,.53,.55],[.45,.46,.48])});q.legs=[[.68,1.78,1.05],[-.68,1.78,1.05],[.7,1.78,-1.1],[-.7,1.78,-1.1]];
  q.tailM=build(g=>{zseg(g,col(0x8a8f96),[0,0,0],[0,-.9,-.25],.05,.03);g.add(SPHM,col(0x222222),[0,-1,-.27],[.07,.14,.07])});q.tail=[0,2.4,-1.62]}
 return q}

// ---------- zoo animals made with Meshy (AI 3D), simplified and painted for the game ----------
const MZOO=(()=>{const D={"giraffe":{"d":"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JgA9ABsAPQAiABQAQAAZABMAIwAfABwASAAmABYAJAAjABwAHwBIABcAGgAhABgAIgAdACUAKwAoACUAKAApACUAKQAnACUAJwAqACUAKgArAB4AqgBAACcAMQA1ACcANQAqACgANwApACcAKQAxACkAQgAxACkANwBHACwALQAuACwAMAAtACwAOgAwAC0AMAA2ACwALgBBADAAOgA8ACsATAAoACsATwBMAC8AMgAzAC8APgA5AC8AOQAyADEAXwA1ACkARwBCADIAOAAzACsAKgBEAC8AMwA7ACMAJAB3ACMAegAfACwAQQBFACwARQBGAB4AHQA/ADUAVAAqADUAWgBUACAATQAaACwARgBLACwASwA6AC8AOwBDAC8AQwA+AC0AUwAuAC4ASgBBADIASQA4ABoATgAhACoAVABhADcAXgBgADUAXwBaACgATABeACgAXgA3ADEAcABfADEAQgBRAEEASgBcABoANABOADcAYABHADkAVgAyADkAPgBdADkAXQBWADMAZwA7AEMAOwBSAEMAUgBYAEMAWABmADwAUAAwADMAOABnAC0ANgBiAC0AYgBTADAAUABbADYAMABbAC4AaABKADsAVwBSAEMAVQA+AEMAZgBVACoAYQBEAEcAYwBCADgASQBZADIAVgBJACEAZQAkAC4AUwBoACsARABPADgAWQB0ADgAcQBnAEwATwBtACEATgBlABoAZAA0AD4AVQBdAEsAagA6AEwAdgBeADoAaQA8AB0AIgCMAB0AjAA/ADsAZwBXADwAaQBsADoAagBpADwAbABQADQAawBOADEAUQBwAEIAYwBuAEIAbgBRAD0AjAAiAGAAXgCCAEkAbwBZAEkAVgBvAEcAYACZAEcAmQBjADYAWwB1ADYAdQBiAF8AZwBaAFEAeQBwAFYAXQBzAB8AegC9AB8AvQBIAF0AVQB7AGQAcgA0AEwAbQB2AEoAfgBcAGQAGgB8ADgAdABxADQAcgBrAFkAkgB0AGEAVACDAGkAagCJAE4AawB9AGkAiQB/ACMAdwB6AFcAcABSAGYAWACNAE0AIACVAGkAfwBsAFEAjgB5AFEAbgCOAEgAtAAmABoATQCAABoAgAB8ABkAhwAgAG8AhgBZAFoAZwBUACQAZQCiAFkAhgCSAGYAeABVAGcAcQBUAF0AewCFAF0AhQBzAF8AcABnAGcAcABXAGgAUwCKAEsARgCEAEsAhABqAEQAYQCQAEQAkABPAEEAXACBAEEAgQBFAEoAaAB+AHMAiwBWAFgAUgCIAFgAiACNACYApgA9ACYAtACmAFYAiwBvAFIAjwCIAFUAkwB7AFUAeACTAF4AdgCWAF4AlgCoAGQAfAByAE4AfQCiAE4AogBlAE0AlQCAAFwAfgCkAFwApACBAHQAlwBxAGwAnQBQAFIAcAB5AGwAfwCdAG8AiwCbAG8AmwCGACAAhwCVAF4AqACCAGEAgwCUAFsAUACfAIIApQBgAHIAkQBrACQAogB3AH4AaACpAIkAagCvAFAAnQCYAGsAkQB9ABkAQACHAEgAvQC0AGgAigCuAGgArgCpAGAApQCcAGAAnACZAGIAqwBTAHEAlwBUAGYAoAB4AFsAoQB1AHMAhQCeAHMAngCLAEUAgQCnAGYAjQC8AGYAvACgAFMAqwCKAFAAmACfAHwAmgByAHIAmgCRAFIAeQCsAFIArACPAHsAkwCjAFQAlwCDAFsAnwChAHsAowCFAJIAuQB0AIkArQC3AEUApwBGAIkAtwB/AHgAugCTAHgAoAC6AHwAgACwAHwAsACaAJQAgwCyAIkArwCtAGoAhACvAIIAqADBAHkAjgCsAGEAlACQAIQAtgCvAEYApwCEAJsAuwCGAD8AjAC+AGMAmQCzAHUAoQCxAJ0AfwC4AGIAdQC/AGIAvwCrAGMAswBuAD0ApgCMAJgAhQCfAIEApAC1AHUAsQC/AJIAhgDAAJIAwAC5AEAAqgCHAI8ArADFAIUAmACeAKUAggDBAHQAuQCXAIUAowCfAG4AswDUAG4A1ACOAJEAmgDGAKMAoQCfAH0AkQDSAIEAtQCnAKsAvwD0AIYAuwDAAHcAogDZAK8AygCtAB4A3ACqAB4A3QDcAH0A0gCiAKkA2AB+AKAAvADMAKQAfgDDALUApADEAIwAwgC+AJsAywC7AH4A2ADDAJkAyACzAJkAnADIAJYA0QCoAJgAnQCeAJ0AuACeAJAAlADHAE8AkADJAE8AyQBtAJMA1wCjAJQAsgDaALEAzQC/AIMAlwCyAJMAugDXAKQAwwDEAKAAzADyALcArQDeAJcAuQCyAI0A5ADiAI8AxQDQAI8A0ACIAIsAngDLAIsAywCbAKkArgDmAKkA5gDYAH8AtwC4AG0AzgB2ALQA7QCmAIAAzwCwAI4A1ACsAKUAwQDWAKUA1gCcAIoAqwDfALEAoQDNAKwA4ADFAKMA1wChALAAzwCaAIcAqgDVAHYAzgCWAIoA3wCuAI0A4gC8ALsAywDnAG0AyQDbAG0A2wDOAJAAxwDTAJAA0wDJAIcA1QCVAMEAqAD1AB4APwDdAD8AvgDdAMgAnADhALgAywCeAIgA0AD2AIgA9gCNAMAAuwDrALwA9wDMALsA5wDjAKwA1ADgALsA4wDrAJwA8ADhAJwA1gDwAJoAzwDGAKoA3ADVAKEA1wDNALoA7gDXAHcA2QB6AK4AEQHmANgA7wDDAM4A6ACWAKsA9AANAdEA9QCoAJQA2gDlAJEAxgDSANAAxQADAcQAwwDpAKAA8gC6AK0AygDxAK0A8QDeAIAA1QDPAMMA7wDsAK8A6gDKAMUA4AADAb0AegAXAb0AFwHtAL0A7QC0ALcAAQG4AMEA9QATAcEAEwEPAcEADwHWAIAAlQDVAM0A1wAFAd8AEQGuALcA3gABAYwApgDCAOYA/gDYALMAyAD/ALMAAAHUALMA/wAAAY0A9gDkAMAA6wC5AJYA6ADRAL4AwgAKAcgA4QD/ALgA+ADLAMMA7ADpAJQA5QDHAOcAGQHjANgA/gDvAL8ABAH0ALwA4gAbAasADQHfAMkA0wD7AMkA+wDbAKIA0gDZAN4A8QABAcsA+ADnANcA7gAFAboA8gDuANwA3QDVAMYACQHSAHoA2QAXAc8ACQHGAPMA+gD8AMwAGAHyAMwATgEYAfQABAENAb8AzQAqAb8AKgEEAdsA+wACAdEA6AAWAfMA+QD6ANQAAAEfAdQAHwHgAPMA/QD5ANAAAwH2ALgAAQH4AOwAJQHpALkAHgGyAM4AEgHoANYAMgHwAOUADAHHAPkAEAH6AM8A1QAaAc8AGgH8AMcADAHTAOsAHgG5AM4A2wASAfMACAEGAdMADAEVAf0A8wAGAegAIgEWAecA+AAZAcoA6gAcAf4AQAHvAPwACAHzAOUAJAEMAcoAHAHxAOMAKwHrANsAAgESAQEB8QAgAQEBIAEoAeEA8AA9Ae8AJwHsAOgAEgEiAfwA+gAOAbwAGwH3ANYADwEyAfoAEAEOAaYA7QAuAaYALgHCAOIA5AAbAdMAFQH7AAcBCwEUAc0ABQEqAcwA9wBOAQMB4AA6AQsBBwEGAd8ADQFGAd8ARgERAfYARQHkAAYBBwH9AOwAJgElAfwADgHPAOMAGQErAQ8BEwFPAeAAHwE6Ae8AQAEnAeUA2gA8AeUAPAEkAfEAHAEgAREBRgFWAfkA/QAhAfkAIQEdARQBCwEjAeoAMAEcAc8ALwEJAQgBLQEGAfwAKQEIAfwAGgEpAQ4BLwHPAP0AUQEhAdEANQH1ANEAFgE1AewAJwEmAesAKwFfAesAXwE0Ab4AMQHdAL4ACgExAfkANgEQARsBUAH3AAMBNwH2APkAHQE2AdUA3QAxAdUAMQEaAdoAsgAsAeQATAEbAesANAEeAfUANQETAQQBKgFdAQsBMwFIAekAJQFVAeQARQFMASIBTQEWATIBSgHwABEBVgHmAAEBRwH4ALIAOAEsAdkA0gBEAfAASgE9AfgARwF6AfgAegEZAQIBQQESAbIAHgE4AfIAGAFUASgBRwEBAe4A8gAFARABXAEOARYBTQF4ARIBQwEiAQ0BBAF3Af0ABwFRAeEAPQFCATMBCwE7AQkBLwFJAdoALAE8ASEBOQEdAQ8BTwGFAQ8BhQEyAQsBSAEjATUBFgFlAQsBBgE7AeYAVgFjAeYAYwH+AOEAQgH/ABUBDAE/AdIAWgFEAdIACQFaARQBWwEHARQBIwFbAQkBSQFaAf4AgwFAARgBjwFUAQgBSwE+AQYBLQE7AUEBQwESASIBQwFNASgBWAFHAQcBWwFRARABNgFcATMBWQFIAQAB/wBhAQgBKQFLAQ4BYgEvAT4BUgEtATQBgAEeAcIALgEKAQgBPgEtARoBMQFeARoBXgEpAUsBKQFTAT4BSwFSARwBdgEgAUsBUwFXAfIAVAG0AfIAtAEFASABdgFzATsBUgEzATsBLQFSAQ0BdwFGASEBagE5AUsBYAFSAR4BgAE4AVYBkgFjASkBXgF1ASkBdQFTAUABgwEnASABZwEoASABcwFnAQABYQFmAToBaAEDAQwBJAFrATUBnAETAUQBWgFuARwBMAF2ARMBnAFPAUgBWQEjAQABZgEfAQQBXQF3AUMBeQFNAT8BDAFrARcBfwHtAC8BYgFJAdkARAEXATEBCgFeAT0BSgGYARkBegErAToBHwFoAUMBQQF5ASUBJgF+ASUBfgFVAV0BKgHSATkBdAEdAfYANwFxAQMBaAE3AV8BKwGrAQ4BXAFiAf8AQgGIAUsBVwFtAUsBbQFgATwBbAEkARYBeAFlAVcBUwGNATYBigFcAR8BZAFoAVIBYAFwAVIBcAEzAR8BZgFkAfYAcQFFATwBLAFsAVcBfQFtASwBOAF7ASwBewFsAf4AYwGDAUIBPQGfAT0BmAGfATIBhQGeASYBgQF+AScBgQEmAVYBRgGSATYBHQGKATUBZQGcAUoBMgGeAUoBngGYAf8AiAFhATQBXwGAASoBBQGVAQoBLgFeAWcBWAEoAWQBZgGCAWABbQGRAWABkQFwAWkBbwFyAQUBtAGVASEBUQFqATMBcAF8AScBgwGBAVMBdQGMAVMBjAGNAVcBjQF9ATMBfAFZAY8BGAFOAWkBcgGJAW8BaQGGATkBagF0AXEBlgFFAXIBbwGLAVoBSQFiAW8BhgGOAVEBWwFqAXQBswEdAU0BlwF4AXoBRwHPAWkBhAGGAVwBhwFiAe0AfwEuAWQBggFoAXYBtQFzATcBaAGQAYIBZgGUASoBlQHSASQBbAGgARsBzgFQAVABzgHvAWMBxQGDARcBRAFuAU0BpQGXAYIBkwFoAX4BpgFVAUUBlgHbAVkBmgEjAWkBmQGEAYkBcgGnAYABewE4AX0BrwFtAR0BswGKAS4BqgFeAYkBmQFpAY4BoQFvAW8BoQGLAWIBhwGxAU0BeQGlAUcBWAGwAWYBYQGjAW4BWgGtAZIB8AFjAYIBlAGTAWoBrAF0AWYBowGUAVwBigGHAUUB2wHNAWoBWwGyAW0BrwGRAXEBwwGWAY0BxAF9AV4BqgHcAV4B3AF1AUwBzgEbAUYB2AGSAXYBqAG1AYQBnQGGAYUBTwHUAYYBmwGOASMBmgFbAZgBDAKfAYYBnQGbAZABywE3AYMBrgGBAVkBfAGaAZABaAG2AXEBNwHDAUcBsAHPAWgBkwG2AXAB6AF8ARcBbgF/AfcAUAHVAUIB1gGIAUIBnwHWASsB6wGrAX0BxAGvAWEBiAHBAWcBsAFYAUYBdwHYAWcBcwG5AXwBvgGaASQBoAG3AXoBzwHrAXoB6wErAYEBrgG7AXUB3AGMAZABtgG9AWsBJAG3AYsBpwFyAYsBzAGnAZ0BhAG6AVoBYgGtAaMBYQHBAZwBZQHyAWcBuQGwAYkBwAGZAYkBpwHAAZQBowHGAS4BfwGqAVsByAGyAYsBvAHMAUUBzQFMAZoBwgFbAYQBmQG6AWoBsgGsAWIBsQGtAXQBrAGzAYoBvwGHAYsBoQG8ATcBywHDAX4BgQHsAX4B7AGmAZABvQHLAYwB3AHgAYwB4AGNAXkB0QGlAUwBzQHOAZgBngEIAl0B0gE7Al0BOwJ3AYMBxQHnAZEBrwHXAU8BnAHUAWMB8AHFAa8B3wHXAZEB8QFwAZEB1wEXApEBFwLxAbUBqAHuAYoBxwG/AZQBxgHaAXgB8gFlAXwB5gG+AXAB8QHoAbUB0AFzAbUB7gHQAZMBlAHJAY4B5AGhAbYB0wG9AbkBcwHQAaEB8wG8AWwBygGgAboB+QGdAaAB4wG3AXkBpAHRAX8BbgHeAYMB5wGuAZMByQG2AX8B3gGqAZQB2gHJAWwBewHhAWwB4QHKAcQB3wGvAcAB4gGZAYcBvwGxAV8BqwE3Al8BNwKAAcYBowH4AaABygHjAZoBvgHCAaMBwQH4AY0B4AEjAroBmQHdAZgBCAIMApkB4gHdAY4BmwH0AY4B9AHkAbwB6gHMAcsBvQHDAYoBswHHAY0BIwLEAXwB6AHmAYUBLgKeAXcBfwLYAXsBgAENAoEBuwH8AYEB/AHsAaUB0QH1AZcB9QF4AaUB9QGXAb4B/wHCAbYByQHlAbYB5QHTAdoBxgEAAsEBiAEOAsYB+AEAAq0BCwJuAVsBwgEGAlsBBgLIAagBogHuAXgB9QEPAqkBpgHsAVAB7wHVAdAB7gEZAm4BCwLeAcEBJwL4AZsBnQH+AboB3QH5AZsB/gH0AcwB6gH9AbcB4wECArEBvwEBAqEB5AHzAZ4BLgIIAoABbAINAngBDwLyAacBzAH3Ab0BFQLDAb0B0wEVAoUB1AFLAoUBSwIuAvABNALFAdIBlQGvAqcB9wHAAaoB3gEWAukB9gHtAdABGQISAskB2gEEAr4B5gH/AekB7QH6AcUBNALnAcMBMwKWAXsBDQLhAecBNQKuAZwBIQLUAbEBFAKtAekBBQL2AasBfAI3ApwB8gEhAtcB3wE4AsoBEwLjAcwB/QH3AckBAwLlAa0BFAILApYBMwLbAe0BJQL6AfoBCgLpAdoBAAIfAscBCQK/AewB/AEwAqIBJALuAdEBEAL1Ab8BCQIHAr8BBwIBAvQBKgLkAeYBIgL/AdEB+wEQAuwBGgKpAZ0BGwL+AekBCgIFAu0BLQIlAp0B+QEbAoABNwJsAq4BNQK7AaoBFgLcAYgB1gEOAtIBrwI7AvcB/QEHAsEBDgInAu4BJAIZAtwBFgLgAcoB4QETAuUBHALTAdMBHAIoAtMBKAIVAgcCCQL3AbEBAQIUAggCpAIMAt0BSgL5AQcC/QEdAgcCHQIBAt0B4gFKAsQBIwLfAd8BVgI4AqkBGgLZAQUCGAL2AbwB8wFaAqsB6wF8AtsBhQLNAZIB2AFpApIBaQLwAfIBDwKQAs4BYALvAfYBPQLtAbkBLwKwAckBBAImAskBIAIDAskBJgIgAs0BhQLOAcIB/wEGAu0BPQItAtABEgIvAtABLwK5Ac8BsAHBAscBSAIJAuUBAwI5AuUBOQIcAhECAgIeAhACEQIeArQBVAGVAeMBEwICAvQBUQIqAh0CQQIBAk4B9wDVAcMBFQIzAgkCSAI8AhACHgI6AuQBKgLzAeIBwAFKAgQCQwImAvcBCQI8AgUCCgIyAhACOgL1AQICEwI2AvUBOgJJAsABQAJKAv8BIgI/AvgBXAIAAuwBMAIaAiMC4AE+AtoBQwIEAtoBHwJDAgoC+gFoAgoCaAJ+Av8BPwIGAugBTQLmAeoBvAFZAikCLAIrAikCMQIsAvABaQJPAvgBhwJcAt4BCwIWAhsC+QFOAv4BGwJUAv4BVAL0AecBNAJ4AgICNgIeAhgCRAL2AfYBRAI9AvcBPAJAAsAB9wFAAikCQgIxAqwBsgF9AuABFgKEAvQBVAJRAvkBSgJOAikCKwJGAvgBJwKHAikCRwJCAgMCTAJSAisCRQJGArABLwLBAg8ChgKQAikCRgJHAv0B6gFZAv0BWQIdAgMCUgI5Ah4CUAI6AtkBGgJjAtkBYwK4AecBeAI1AvUBcwIPAgMCIAJMAh4CNgJQAjcC6AJsAs4BhQKfAhQCvAILAt8BIwJWAtcBOAK1AtcBtQKbAuYBTQJVAhkCWAISAuEBDQJqAuEBagITAgECQQIUArgBYwIkAs4BnwJgAisCLAJrAisCawJ7AvUBSQJzAqwBfQKzAdcBmwIXAusBzwG2AgACdQIfAj0CRAKjAjECQgJmAhUCKAKeAg4C1gGYArIByAF9AhwCiwIoAisCZAJFAisCewJkAkICbQJmAkMCHwJ2AkQCGAJwAgoCfgJeAusBtgJ8AhgCBQKJAgACXAJ1AkICRwJtAs8BwQK2AhkCJAJYAvABTwI0AhMCcgI2AugB8QGBAugBgQJNAkYCYgJHAjECZgJ0AuABZwI+ArMBigLHAVQBjwGVAbwBWgJZAiIC5gFVAscBigJIAjgCVgK1AiACJgJXAjECgAIsAhsCTgJUAicCDgKhAkACPAJuAhUCngIzAuABhAJnAioCUQKqAjwCWwJuAjwCSAJbAiICeQI/AlMCXwJlAioCpwLzARwCOQK3AhwCtwKLAh8CdQJ2AiYCdwJXAiACVwJdAlMCLQJfAgoCegIyAgoCggJ6AlMCZQJhAiICVQJ5AhcCrgLxAVMCYQJvAiYCQwJ3AlMCbwItAiACXQJMAj4CZwJxAkoCQAKNAkwCogJSAhYCCwL0AhYC9AL2Ai0CbwIlAhICnAIvAlICogI5AjIClAIFAj4CcQKDAj4CgwIjAmECmQJvAioCqgKnAmUCiAJhAiUCbwJVAgYC4ALIAdYBnwGYAncBOwJ/AjoCUAJJArsBNQLVArsB1QL8ARICWAKcAggCLgImAwgCJgOkAlUCbwJ5AjECdAKAAiMCgwJWAm0CRwKXAlgCkwKcAh0CsQJBAlwCqAJ1AmsCmgJ7AkYCRQKgAjYCcgJQAnUCqAJ2AmkC2AHGAmIClwJHAnYCpQJDAnYCxQKlAncCQwKlAlUCaAIlAkUCZALOAkUCzgKgAi0CPQJfArMBfQKKAocC3wJcAvMBpwJaAkoCjQJOAhcCmwLbAg8CcwK5Ag8CuQKGAiUCaAL6AZUB5QKvAkYCoAJiAoACdAKMAlwC3wKoAk4B1QGPAR0CWQKxAlACcgKWAkECwAIUAjsCrwIIA9sBEQOFAl0CjwJMAgUC4gIOAwUCDgOJAnwCGQM3AgYCPwLgAkQCcAKrAgwCpAKfAS4C4QMmA4ACawIsAg4CmAKhApUBjwHlAicCoQKHAkwCjwK9AgsC7wL0AjMCngLbAVUCTQJoAtQBSARLAvwB5wIwAkwCvQKiAnECkgKDAhMCvgJyAhMCagK+AjcCGQPoAnQCZgKMAl0CVwJ3AmcChAKwAmcCsAJxAiQCYwJYAo4CgAKMApQC4gIFAhoCMALPApECnQKpAo4ClQLHAjsCCAN/AocCAgPfAvIBRgMhAkECsQLpAkEC6QLAAncCywLCAmsCgAKmAkACbgK/AjICugKUAl0CdwKsAhQCwAK8Al0CrAKPAjQC3gJ4Am0CzAJmAo4CxwKyAo4CsgKAAmQCewLkAowCtAKOAhcC2wKuAnYCqAIFA1sC0QJuAvEBrgKBAnsCmgLkAnoCggLNAloCpwLDAmQC5ALOAncCpQLLAp4CKALxAoUCMgOfAl4C0gIKAnECrQKSAlAClgJJAgoC0gKCAocCoQICA2sCpgKzAmYC8wKMAkAC2AKNAqwCdwLCAjkCEgO3AhYCyAKEAvwB1QLnAogCZQK4AjQCTwLeAnECsAKtAmYCzALzAmECiALXAlYCgwLQAoACsgKmAg0C7gJqAmEC1wKZAmsCswLEAmUCygK4Ao8CrAKtAoMCkgLQApICrQK7AkACvwLYAp0CpgKyAtsBngIRAygCiwJCAygCQgPxAi4CSwLhA6wCuwKtArUCVgJLAxoCzwJjArYCPQN8AqMC1AI9Aq8C5QJKA/IBkAICBPIBAgRGA+8BYAJxA50CswKmAm8CmQIMA28CDAN5AjICegK6Ap0CkQKzAlgCYwKTArsCrALTApICyQLQAo8CrQK9AqICEgM5AqICDQMSA1kCWgLhAlkC4QKxAowC8wIvA3wCPQMZAy8CIwPBAp8BpAKYAr0C3QKiAq0CsAK9Aj0C1ALKAg0CbALuApcCYgL9ApMC9QKcAm4C8gK/AqECmALmAqwCwgLTAl8CPQJlAnkCDAM/ApMCYwL1AsQC/AJrAo4CtALwAj8CDAPgAloCwwLhAo4C8AILA44CCwOVArAChAIJA7oC4wKUAlQCTgIAA6cCBgPDAp8CQQNgAmUCPQLKAoQCyAIJA2sC/AIDA2sCAwOaAsgCFgIpA3MCSQK5Am4C0QLyArQCjAIvA5cC/QIaA6IC3QINA2ICoAL9Ak4CjQIEA04CBAMAA20ClwIWA8IC+wLTAnICvgLqAnIC6gKWAqUCxQLsArACCQMKAxYC9gIpA1QCAANRAjAC5wLPArsC0wL/ArsC/wKSApIC/wLJAsECIwNyA8ECcgO2AhgCiQIQAxgCEANwApUC/gLcApUCCwP+AqcCqgIGA8QC1gLZAlECAAMGA1ECBgOqApYC6gJJAogCuALXAqMCFAPUAr4CagLqAqgC3wIfA9gBUgPGAp8CMgMTA4oCfQIVA9gC+AIEA9gCBAONApwCIwMvAp0CsgKpAtkC+gLEArMC9wLEAqACzgL9ArACCgO9AtYC2gLZAtYC6wLaApoCAwPkApUC3AIBA5UCAQPHAnYCBQPFAmMCzwL1Ap4CVgORA54CkQMRA9kC6wL6AtkCBwPrAngC3gIkA+8BcQPVAcQC9wLWAp8CEwNBA6UC7ALLArMCkQL3ArQCLwPwAjUCeAIkAzUCJAPVAtkC2gIHA9YC+gLrArEC4QLtAmgCSQN+AqEC5gICA+gCGQMABEQCPwOjAsgB4AJ9AqMCPwMUA+oCagI7A5sCtQKGA5sChgPbAp4C8QJWA3ACNgOrAs8C5wIdA5ECHAP3ApECqQIcA/sCwgIzA5QC4wJMA5QCTAPiAm0CFgPMAtECMQPyAtgBfwJSA0kC6gIXA68CSgMIA6gCHwMFA8MCBgMPA9MCJwP/As8CHQP1AoECQwNNAoECrgJDA+UCeQNRA/kCBwPaAvkCKgMHA7EC7QLpAsMCDwP4Ao8BeQPlAsICywIzAwADBAMPA6kCsgLHAtYC9wL6AnoCHgO6AgQD+AIPA2gCTQJJA/8COQPJAtACyQIlA9oCLQP5AkkCFwO5AgkDOgMuA8oC1AJwAwkDLgMKA5wC9QJIA8kCOQMlAwkDyAI6A98CRAMfA90CvQI3A90CNwMNA9MC+wInA/kCLQMsA7oCIQPjAqkCxwIBA6kCAQMgAwoDNAO9AtQCFAM8A9QCPANwA8QC+gL8As4C5AJmA/ACLwNlA78CIgPYAoUCEQMyA70CNAM3A4kCDgNuA08CaQI1A/kCKAMYA/kCLAMoA8sC7AJbA8MC+ALhAkQCqwI/A0gCigKeA0gCngNbAmkCxgI4A2kCOAM1A+wCXAOfA48B1QFnA8UCBQOJA2ACQQNxA5cCGgMWA+wCxQJcA4sClwNCA2wC6AIABPkCGAMqAwADDwMGA3ACEAM2A3oCzQJaA3oCWgMeA4sCtwKXA78CTgMiA34CZANeAn4CWQNkA4IC0gI+A34CSQNZA8gCKQOBA8gCgQM6A98CAgOlA98CpQNEA7oCHgMwA7oCMAMhA4kCbgMQA1YC0AJLA9oC6wItAwsCvALvAtgCIgP4AtUCTwPnArgCygJ6A1sCRwPRAtICXgJAAyADGwOpAgUDYAOJAyEDMAMrA+UCUQNKA38CkANSA64C2wKqAykD9gKBA+YC1QMCAwUDHwNgA7kCFwOGAioDaQMHA38CCAOQAyMDNgRyA14CZANAA5kC1wIMA30C4AIVA/oC9wJQA+cCTwMdA+wCnwNbA8sCWwMzA8UCiQNcA8YCUgNzA8YCcwM4AzIDeAMTAzQDXgM3AwsDVwP+AvICTgO/ApwCSAMjA/8CdQM5A7UCSwOgA6sCNgOSA7UCoAOGA/cCHANQA/ACZQMLAwsDZQNXAxIDMwS3AhID1wMzBE0CQwNJA9UCJANPA+sCRQMtA08CNQNtA08CbQPeAhgDYQMqA6kCXwMcA/gCIgPhAhYDewPMAtsChgPDAyADVQMbA/8CJwN1A4ICPgPNAuoCOwMXAxsDXwOpAj8DqwKSA84CdgP9AmoC7gI7A9ACJQNLAyADUwNVA7YCcgM9AwgDlAOQAwED3AJqAxkDTAQABBIDDQPXA/sCMwOvA8wCewMGBM4CZgN2A0UDXQMtA48BZwN5A0UD6wJTAyADRQNTAyADAQNFA9wC/gJqA9ICQAM+AysDYgMhAwgDSgOUA5gCxQPOA/ECQgP4A/EC+ANWA7gCegPXApgCzgPmAiEDywPjAkUDAQNqA/MCIwQvA9sCwwOqA1QDWANNAxgDKAN3AxgDdwNhA2wCAATuAswCBgTzAkUDagNdA6QCxQOYAlgDVAOFA/ICMQNOA+MCywNMAy0DXQO7A1MD6wK2Ax8D/ANgA/oCUAP8AusCBwO2A64CqgNDA0ADZAPoAwcDaQO2A1EDeQOYAxsDVQPBA00DWAOVA14DNAO1AyEDYgOhAx0DTwMdBR0DHQX2AzQDCgO1Ay0DuwMsAwoDLgMkBMoCcAN6AycD+wJ1A+ICTAMOAywDqAMoA+YCzgPVA1gDhQOuA2oDyANdAyoDDARpAx0D/wP1AgoDJAS1AzcD7AMNAxwDfwNQA/UC/wNIAzkDvQMlAzgDjAM1A7wC9wPvAhMDeAPZAx0D9gP/AyUDvQNLA2gDgwOKAy4D4gMkBFgDrgOCA0MDDQRJA7cCMwSXAy4DOgPiA9UBcQNnAzkDdQPaA/wCUAPdA2sDkwNsA7wCwAL3AwMD/ALdAwwD9APgAhwDXwN/A8AC6QL3AzADtwMrAyEDoQMmBCEDJgTLA2YD5AJ4BNEC/QMxA3QDjQN8A3QDfAOAA+ECIgPtAmwDpgNrA1gDggOVAzUD2wNtAysDsANiAysDtwOwA2gDigOLAyMDSAM2BEsCSAThA54DRwNbAjoDgQPiA4QDbwN9A3wDqQOAA6QCJgO+BDUDjAPbA9QBIQJIBIcDmgN9A3wDnQOWA4oCFQOeAzgDcwOMA0EDYARxA28DYwPpA4UDrQOuA/MCBgQjBH4DjgNrA94CugQkA28DwgNjAxoDZwQWA3wDlgOpAzMDWwOvA1cD7wNeBBMD2QNBA1MDtgMRBFQDTQP1A1QD9QNjA1EDmANKAx8DRAP8A4sDpwPPA4gDmgOHA3QDvAONA5sDswOiA5sDuQOzA4MDwAPMA4sDigOnA1QDYwPEA/sCrwMbBFMDEQRVAygDqAN3A4MDaAPAAzADHgO3A3wDxgOdAwID1QNSBAIDUgSlAy8D8wPvA5kD0QOyA48D8gOkAwwD1wJRBKQDxgOPA10DKgS7A30DbwOHA6YDbAPtA00DlQPwA00D8AP1A48DmwPSA5UDggOyA2AD/AM5BKkD5wOAA38DXwPxA5QDSgNtBIAD+wMUBIADFAR0A1ADDgTdA4gDAQSDA3YDyQP9Ap0DpAPNA50DxgOkA/sCGwR1A2wDkwPWA5sDjwO5A2gDEwTAA7ED3wOrA6MDtAO/A6MD3AO0A4IDmQOyA7EDqwO6A6MDHQTcA2MDwgPEA80CLARaA3QDCgS8A4sDCQRoA+AC9AMVA+0CBwTpAoIDrgMeBLMDuQO/A5wDvgPKA4cDAQSIA2ADOQSJAxsDwQNfAywDuwOoA7MDvwO0A4QDfQNfBIQDXwRaBJwDygPTA1QDuAOFA2sDpgN+A48DDwS5A3QDFAQKBI4DfgPrA38D8QNQA1cDZQPvAzcDXgMwBIAD5wP7AzkD2gO9A2sDjgOTA10DyAMqBIgDNQSaA3oDOgTXApwD0wMiBJwDIgS+A8cDrQOFA2oD/gIpBFQDxAO4A40D+QN8A5EDVgP1A4MDzAOIA7oDrAOxAyoDYQMMBGoDKQTIAy8DIwTzA4wDcwPUA4wD1AP6A8AD7gPMA44DAQSTAzsD7gKHBGwD1gMnBGwDJwTtA4cDbwPpA4MDAQSKA40D1gP5A8YDDwSPA1kDSQMNBHkDZwOYAxcDOwNEBSQDWQVPAwwDUQT0A4gDzAMYBMkD0APqA24DHwQQA6sDCASjA9ADyQPkA7EDrAMVBJYDnQMcBJYDHAQZBIsDzwMJBIkDTQRcA5UDsgMEBMkDdgPkAxUDLgSeA3MDUgMQBNcDDQPsA6sD3wMLBIkDsARNBI4DigMBBI0DvAPWA9AD2APjA9AD5APYA44DpwOKA44D6wOnA+gDPgNAA+gDagQ+A9AD4wPqA8kD6gP9Ar4DFwTKAzcDMATsA9gD5gPjA9QD/gPeA9QD3gPgA9QD4AP6A94D5gPYA60DBQQrBK0DKwSuA9gD4APeA6YD7QMSBBUD9AMuBJED9QPwA9QDcwP+A94D/gPmA6sDCwQIBL4DIgQWBGYDeAQfBZUDBATwA3ID0gQ9A1cDXgQ8BDwDFAOzBNwDRQS0A1cDKQT+AiIDTgMHBCIDBwTtAn4DpgPrAz0D0gQZA74DFgTlA2YDHwV2AyYD4QO+BIcD6QM4BKEDAAUmBO8CFgT0AkMDqgOdBKMDvwNVBKMDVQSrA50DzQMcBBkD0gRuBRkDbgVMBK0DGgQFBK0DxwMaBF8DfATxA4cDOAQBBLcDHgNiBL4D5QMXBJQDbQSWBLID0QMDBL8DuQNDBO4CAASHBNECRwP9A9gD5AMxBLADPQRiA3EDnARnA3EDngScBNMDygMoBAEEOAQ/BKsDVQS6A3YDIQTkA2MD9QM0BGMDNATpAwIEkAJPBgIEKAZGAwIETwYoBr8DQwRGBOAD2AMvBK8DlwQbBBEDkQPwA3sDFgOtBDYDEAMfBIkDOQSwBEQDpQO1BKwDIgTTA6wDugMiBMYDfAP5A8YD+QMPBEMDnQQNBP4DLQTmA7IDAwQEBOADLwT6A68DWwOXBHMDZAT+AzsDhwS7BTsDuwVEBZQDlgSQAwkEEwRoA8cDhQOFBBAEZARzA9cCOgRRBAcEgATpApoDPgR9A9gDMQQvBKwDdgQVBKwD0wNKBFkDDQSVBFkDkwRkA1kDlQSTBOcDNwT7AwMD3QOCBAMDggTkAoQDWgRvA8ADEwSOBIgDGAQ1BF8DwQN8BKID+QSbA6IDswMHBdwDvQRFBJYDGQSQBJYDkASpA+0DYQQSBKcDmwTPA5kDggOEBLADtwM9BBQDPwOzBNYDvAM7BBEDBAQyA9EDmQONBLEDeQTfA6YDEgQ7BKYDOwQlBD4DagSoBPkD1gNUBBoExwNHBBoESwQFBHYDaAQhBAEEPwRCBLQDmQSzA7QDRQSZBLMDmQS8BPkDVAREBAgEmgSjAxEEjARVAwEEQgSTA6MDmgQdBPQCWQT2AtYDkwNUBBoD/QJnBOQCggR4BAUESwQrBIIDHgRJBXgDMgMEBDED/QPQBL8DRgRVBGUDLwPvA+UDFgQyBAoEVwS8Az4DqATNAtYDEgQnBNYDOwQSBKYDJQTrAwQEEQPwAxYDZwStBAMEeAMEBJ8DlwRbA7kDDwRDBOoDVgT9AigESgTTA+QDIQQxBIUDuAOiBGIDPQShA+oDIARWBG0D2wO2BJADxwRSA70D2gPGBOMDegRJBPwDRAO1BFYD+AM0BPgDQgM0BIEDRgTiAyIEugNVBFIDxwQQBPUDVgM0BO8CMgQWBGQDkwToA1wDTQSfA7UDJARBBBUETwSxA3UDGwS4BEIDlwM4BLsDKgTBBLMDZAUHBZcDMwQ4BOMDSQTqA+oDSQQgBOYDLQR6BJMDQgRUBLUDQQREBLEDTwR5BDED0ATqBDED6gROA0cDngNmBPoDlASMA/QCIgRZBP4DZAQtBOYDegTjAwgECwRPBOIDRgRDBJoDNQQ+BF4DtQNEBCUEOwRhBKkDmATnA/YCRgSBA/wDtQQ5BIwDlATbA+wDMARCBDYEDAVyAzAEXgNUBAME2QN4A+kDNAQ4BLYDaQP3BFcDPAQpBPQCFgQiBOwDUAQ/BOwDPwTXA8oDkQQoBHADPAN6A80CqASSBZ4DLgRmBOIDQwQkBLwDVwRjBO4DwANsBLwDYwQ7BMwD7gNxBNcDPwQzBCwEzQKSBSQEQwRBBOwDQgRQBBkEHARcBMsDJgQBBYUDogSxBD8EUARCBDUEQAQ+BEIDOAQ0BBIEYQQnBEoDmAMJBZsD+QTSAw8EQQRDBOsDWwSnA0gEyQThA94CbQP1Bd4C9QW6BAgETwR3BDMEPwQ4BHUDEAXaA3UDuAQQBaQCvgTFAzsEJwRhBB4DWgNiBGkDDAT3BEED4wRgBOsDJQRuBOsDbgRbBKcDWwSbBF8EfQP8BF4DRARUBD8D9ASzBJgDZwPYBEEEDwREBEAEWARrBLcDyAQ9BNoDEAXGBE4EUwRlBE4EZQRHBFMETgSKBHEDYASeBEIEMARUBO4DbARYBEcEZQQaBA8E+QNEBBUEjwRPBEwDwgUOAyEEaAQxBGIEyAS3A0oDCQVtBMADjgRsBOkCgAT3A/sDrgQUBNED8AQDBEAEgwQ+BFYE3AT9At0DDgSCBFgEQATuA+4DQARxBEAEawRwBEAEcAR9BEAEfQSDBF0EHQRzBE4D6gQHBJ8D1gSXBGkEbwR1BEAENQRxBD0E5wShA6ED5wQABRkEXASYBFsEbgTdBAgEdwSvBFwE5wOYBFwEdATnA28E6QR1BFAD8QPKBP0C3ARnBDIELQXlA2sEWASgBCAESQSyBBEEtgMDBXME5gQEBcwDcQQYBFcECgTkBHMEgQRdBHMEBAWBBFADzQQOBFADygTNBOcDdAR+BHoDPAPxBHoD8QQ6BDYDHwQIBfEDfATKBG4EzgTdBF0EgQSGBEcDZgTvBEcD7wT9A3YDHwVoBDcE6AT7Az8DkgP0BI8D0gPyA3sEiQSfBGMEfwQ7BJ8DTQTWBH4EdAThBGED+gQMBFgEIwWgBFMEigSLBDUE8wTVBFMEoQRlBDsE0QQnBCsEsQSuAysE8gT+BCsE/gSxBNEDjQTwBCgEkQRKBDsEfwSqBDsEqgTRBHUEpgRpBHUE6QSkBIMEqwQ+BPIDcgSkA3cETwSPBGEDdwP6BJsEEwXPA/oDLwS7BC8EMQS7BEcEowROBH0DPgT8BNwD5QS9BDUEGATzBFUD/wTBA2ME3gR/BJkDhASNBEsE9QQrBO0DJwQUBFUDfAT/BKQDcgTCBLMDvARkBXoELQS/BIUDsQSFBHcDqAPPBFUDjAR8BLYD9wQDBUcExwOjBIEEbwSGBIEErARvBIMEfQTaBGkEqQRvBHIDDAXSBNwDXQTEBNwDHQRdBNwDxATlBIgEkgTXBEsDvQPuBM0DpAOSBM0DkgSIBM0DiATCBM0DwgRyBEsEGgQFBSwEfgVaA3MEHQT2BHME9gTmBG4DDgPMBaQDwgSSBBkE+wSQBMcDhQSjBAoEwATkBOcDfgQ3BGMEVwTeBIsEpwRTBD0EyATfBEED2QMRBZwE2ARnA7oE1AUkA48EFQSlBIIDSQWEBDYDCAWSA6kDkAToBEsD7gSgA3UEiQSmBHUEpASJBAoEFATABDwECgUpBPoDuwSUBBsEFgW4BPYCWQRVBGEE7QPFBJADlgTHBEYE9gJVBFMEpwS3BMgDKQQqBCIEVQRZBIgEAgXCBG8EqQSGBIsEigTUBB0ExAT2BBME4ASOBG8ErATMBAME6wTZAyUEzgRuBDUE1QRxBHsEywS0BIsE1AT4BIkEewSmBIkEpAS0BI4E7ARsBDYESAN1BTYEdQUMBXsEtASmBHsEnwTLBBUEdgSlBL0DxgTuBIEEBAWsBPsD6ASuBFYEsgRoBCUEYQTbBCUE2wTOBH4E4QQ3BCAEsgRWBLsDwQSoA8QDGQW4A6kErASGBKkEzASsBOgDkwRDBawE4gSGBKYEtASkBJAChgLXBZAC1wVPBl0EhgTEBHcEjwTTBHcE0wTZBHAEawSgBHAEoAQSBc4DxQN0BbgDGQUiBVYEaATcBF4ECgU8BDEEaATDBKQE6QQYBZgD2AQJBRcD/AWGAokEDQWfBNUDdgVSBEYDKAYhAhQE/QTtA4YDawXDA08DWQUdBQ4DwgXMBScEwAQUBJwEngQ5BcUDvgR0BQAEpQWHBIYDoAM3BX8EFAWqBCYEAAV9BSYEfQUBBaUDQgW1BNIEcAVuBRoEZQQGBWgEsgTDBFgEbAQjBZIEwgTXBBAExwQwBVIEQgWlA3cE2QSvBNUDzgNABdUDQAV2BYYDNwVrBXAEEgV9BJgEqQPoBGwEDwUjBawEBAXiBKoEFAXRBDEEwwS7BHoEvwRJBLgDIgWiBKgDwQR6BagDegXPBBoEBgUlBfID0gOvBZYEYwXHBAsEMwVPBLkEjgTgBE8E2QTTBGEExQTbBKQEGAWmBMQEHQTlBKkEHgXMBIsE+ASnBIME2gSrBI8EpQQ4BY8EOAXTBC0EFwW/BGwE7AQPBSQD1AVZBZQEuwRIBQYEewO5BU8EMwXZBGQEFwUtBO8D8wMuBT4EqwRqBT0E3wTnBKkEaQQeBU8E0wR5BA0EeQWVBM8DVgUJBLIESQTDBDcEJgUVBZEEygMaBTcE4QQmBQsE3wMzBYIEDgTNBNsDlAQvBdsDLwW2BAMEJwXrBOUDLQVVBeUDVQUXBHEE1QQgBU4EowQkBe8C9wMrBe8CKwUOBYoETgQkBe8CDgUyBEgD/wN1BUEDEQXjBLEEogQbBS4EZwUqBT4EagX8BMoDFwRVBVwEUAV0BMsDAQVMA38E3gQUBS4E9ANnBUoEKAVKBd0EzgRGBUoEdgSsA+4ENwWgAxAEMAVkBN0ERgVbBOgENwSYBDkEnQWwBJMElQR7BVoDfgViBC4EKgVmBDoEMgVRBLkE7ASOBIoEJAXUBJsEPQUTBSsE9QTyBE0EsASrBWYEcwXvBLEEGwWuA5sERwU9BR4ErgMbBfQDUQQyBRwEzQP7BBwE+wQhBegDQwVqBA0EnQR5BRwEIQVcBJAEOgXoBHEEIAUYBJwEOQXYBB0EmgSLBR0EiwXlBCcE0QTABNID+QSCBYgE1wQCBWkEpgQeBVcE5ATeBPUESwRFBWQEMAUXBYwEHAV8BIwEVwUcBQME8AQnBYUEJQWjBDcEFQWYBJ8EDQXLBMQE4gT2BEoEkQQoBSoEKQQpBUkECwXDBK4EFQU8Ba4EPAUUBBQEPAXtBMsEDQW0BKcE+AS3BLEE/gSFBBkEmAT7BAgErwRfBQAETASlBQkEWwUTBGUEoQQGBYYE4gTEBL8ECwVJBFsERgWbBAMFKQURBCoEKQXBBHcDzwT6BLsEwwQLBW8EzATpBFMEtwShBBEEKQWMBM0DbwX7BJgETAUhBSECKAZ6BiECegZIBIYC/AXXBaMEJQUGBToElwUyBZ4EkwU5BX0EEgXaBEsEBQVFBZgEFQVMBRQE7QT9BO0D/QTFBMQDwgOoBcQDqAWhBe8DLgU+BWYEKgVzBW0EsgWWBDkEjAWdBZ4EYASTBSMErQXzA5UEeQV7Bc0DcgRvBUoESgV2BDIEDgUsBU0EqwXWBAwFdQXlBcYEiQXuBCkEPwUpBdEE7QTABNEE/QTtBF8E/ARaBHQEUAXhBJYEsgVjBdMEOAVtBaIE/gQbBcMDawXEBcMDxAWqA78EFwULBYIEigW4BZEEQQUoBZMEewVDBTkEtQSMBfcDgAQrBV4E7wOVBV4ElQUKBYkEtAQNBfQDtwVnBdgEswUJBdIEDAXlBYAEBwTbBQkFsgVtBPQDMgW3BdIDggWvBegEFQWuBEwDAQXCBWoEQwWoBM4DdAVABaYEGAUeBbkENAXsBJIDCAX0BOgETAUVBSAF1QRhBRcDRAX8Bf4E8gQbBcAE7QQ8BcAEPAXkBOsEXgURBesEEQXZAxoEJQUFBbsECwVIBZQESAUvBS4F8wOQBeAENAW5BPgE1AS3BAwE+gRoBZgEIQX7BA4FKwWGBeAEEwQ0BdQEJAWhBP0E0QSjBdQEoQS3BP4EogSfBXgEggS4BTEFLAU2BTEFYAUsBSIFnwWiBP4EnwWFBIcEpQW7BdMEbQV5BJsERgVHBcQDoQUZBRMEWwU0BTwDhAXxBDUFMQVLBTUFOwUxBegEOgVMBcIEAgXXBCEFUAVcBPYE4gTmBKUEdgQ4BaMEBgUkBYwEKQU/BUwEbgWlBTwDswS8BaoDgwWdBK8E2QQzBSwEkgXNBSwEzQV+BRsElwQWBcoDVQUaBY0EhATwBPoEzwRoBa8EMwVfBcUEfwXbBBgF6QQeBQsFFwVIBR4F6QTMBHIE8gO/BRgEIAWqBRgEqgXzBHwEHAWZBa0EuQV7A8EDVwV8BMEDsAVXBSwFQQVlBSIFGQWuBYwEPwVXBTEFOwVgBZEEGgWFBU0FTgVYBesEJwVeBSEFTAVQBbAEnQXuBU8FcQVSBeEETAUmBZEEhQVBBQgEXwWaBHkErAXfA1EFPgUuBdEEFAWABeEEUAVMBSwFdwVBBWIEfgXBBd8DpgVfBd8DXwUzBdoEEgWrBHwEmQXKBCMEBgStBSwFYAV3BeYE4gQEBTEFNgVLBSMFDwUgBSwFDgU2BSAFYQUjBXwEVwX/BAwEaAX3BN4EgAUUBSwFZQUyBKAEYQWrBAkEVgVbBecE3wSbBXkEbQWsBVQFTgVyBRIFoASrBLME9AS8BaEEJAUGBVwFXQVPBTUFWgU7BTUFSwVmBU8FlAVcBVEFLgVpBSMFYQWgBGAFpAV3Be8DPgWVBTIEZQUtBU4FgQVyBQMFwQQpBU4FTQWBBVgFTgV8BecEmwUABVwFWgU1BVQFYgW1BTUFZgVcBccE2QUwBVQFeAViBVQFcgV4BU8FUgWPBU8FjwWUBVIFoAWPBU8FXQVxBW8DWgSoBc4E2wRGBcUE/QR/BVMFoAVSBd4E5ASABasEYQVqBdUE8wRhBVIFcQVTBWAE4wSTBbUE9gWMBfUERQXyBAcE6gS6BVwFlAVaBaoDxAWDBUwFhwUmBdsEfwVGBVwFlgVdBVIEdgVCBVoFwAU7BeEDEwa+BO8E/QX9A1MFcQVsBVgFbAVNBUIF9gW1BFoFvQXABdIE5QVwBWwFWAVTBe4EiQXVBVEFaQWcBTsFwAWsBTsFrAVgBdAE/QMIBkEFhQVlBXQF4wVABVgFfAU9BVgFPQWiBQkFswXwBVoFlAWaBUEFdwUoBWIFpwW1BVwFZgWWBfMDrQXOBdYEqwXpBf0D/QUIBmgEHwXcBCkECgX/BCkE/wQ/BWwFngVNBWEF8wRqBf8DAQZ1BSYFhwUVBSAFDwWqBQUFJQVFBX0FAAXvBbgE2AUQBbgEFgXYBV0FDQZxBV4FiAURBVcFsAUcBWIFeAWRBXIF+gV4BZ0E7QV5BWcExgWtBGIFjgWnBWIFkQWOBTYFDgXxBcEEAwV6BX8FogVGBVgFogWxBVgFsQVTBQ8F0QWqBTcFHgZrBTwDvAWEBa0ExgW5BWwFcQUNBngF+gXyBYUEnwUlBU4FVAW1BU4FtQV8BdAEwwXqBIgFXgWNBf8EVwU/BWYF3gWWBRkFoQWuBV0FlgXfBV0F3wX4BV4FqQWNBYIEzQSKBQ8F7ATRBUYFogVHBUsF/wXeBfcEaAUDBToE8QSXBQYEuQWtBVMFgAWgBVMFsQWABXIFGgb6BWYFSwXeBQkF8AWyBS4FmAVpBTgFdgS2BZcEywUWBUsFNgX/BZcE1gTLBeQEPAWABZEFeAXHBYgFtAURBXgEuAUfBXIFgQUaBmkF2gWcBVoFmgW9BR4EGwVJBZkFHAXWBc0EygTIBS4FkAWYBewENAXRBYQEJwXwBJMF8wU5BZoEXwWLBZkERQS9BJkEvQS8BMIDbwOoBdEEgAWjBZ8FIgXyBHwF0QU9BS0FZQVVBTgFpAVtBTgFdwWkBTgFtgXFBTgFxQV3BU0FngWBBaIDBwX5BGUFhQVVBW0FpAXFBW0FtgXKBW0FxQW2BRwFsAXWBRUF0AU8BUUFJQWfBUUFnwXyBOUEiwW9BN8DrAWmBWgFegUDBfMDzgXaBX8FvgWiBcED/wSwBXsFeQX+BRsF8gRJBfIDrwW/BVsF5wU0BXYESgXKBY0FyQWOBQcEugXbBc8DEwVWBfEEhAXkBcgE0gXfBNgEOQWzBfMEqgXdBWIEwQXIBB8FuAXrBSgFdwVKBV4FJwWpBacF4AW1BY4FyQXqBc8EegVoBUcFogU9BT4FUQXoBY4FkQXPBYMF7QWdBOMEBwaTBe4E1QU3BcYEEAWJBeoEwwW6BXYEygW2BdYEDAbLBTAF2QUXBY0FzwWIBf0E4QV/BYAFPAXQBX8F4QW+BZQFbwW/BZQFvwWaBcoEmQXIBRcF4gVIBY4FzwWNBaQFYAWsBasFsATuBccEYwUJBscECQbZBXQFvgQgBr0FmgXcBScFhASpBY0FqQXJBWcE3ATGBWMFsgUUBmMFFAYJBskEfgYTBskEEwbhA9AE7AXDBYAFsQXTBR8E+QUIBY4F6gWuBY4FrgWnBdYE6QUMBqsF7gXpBXYFNgZCBZQFjwVvBQAFmwXvBbUF4AV8Be8EcwX9BcAFvQXcBRYFywUDBhYFAwbYBRoFVQWFBd8E0gWbBaQFrAXKBaQFygXFBcUFSgV3BRUFhwU6BRUFOgXQBUgEfgbJBG0FygWsBWoF8wTdBWoF3QX8BM0EyAWKBacFrgWhBacFoQWoBVEFnAXoBcUFygVKBdwEHwUCBkwFOgWHBYAF0AWgBT4F6AWVBSoFZwUbBmwFDQaeBcgEwQXSBdQFCgZZBfMD2gWQBZ0FjAXuBXAF5QVTBn0F7wUBBf8D9gMBBvsEbwWPBfsEjwWQBLYELwUABqUFbgVKBqUFSgbmBdUFEgY3BeMEEQUHBhEFtAUHBjQF5wXRBZEFxwUlBqcFqAXgBZEFJQbPBbEF4QXTBYAF0wWjBTcFEgYeBnsFDgZDBcwFwgVABoAE2wUrBYMFxAUFBqoF0QXdBakFhATJBbYEAAZtA6AFOgWPBXIEvwVvBXwF3QXRBV0F+AUNBt4F3wWWBdwFvQTABW4DzAUfBKwFwAWLBawFXwWmBawFiwVfBcAFvQSLBYkFBAbVBUAF4wV2BZoF+QTcBeUFdQVxBkkF8gT3BdwFvAS9BLsFpQUXBmkFmAWQBZoFvwX5BI8FOgWQBL8FrwX5BEgF4gUvBbEFogXhBfIEIgX3BdwFZAW8BDkF8wU0BpwF1gXoBZwF9AXWBf0EowXhBbkFCwatBbkFxgULBuAF3QV8BXgF8gXHBfQECAX5BfQE+QUqBsMF7AUcBnsF/gUOBskFhAT3BT0FVgUTBYEFngU7BoEFOwYaBn4FzQXBBZkF1gX0BbMFOQUnBgIGBgbcBPkEBwXcBWQF3AUHBTIFLQa3BZwF2gX0BaIFvgXhBcsFDAYZBq8FggX5BN0F4AX8BB8F6wUCBj0F0QXnBT0F5wVWBQoFlQX/BDkFNAYnBuoFyQWuBbgFGAbrBWkFkAXaBYoFGAa4BYQESQX3BUIFNgb2BaAF0AU6BZkF9AX7BfAFJgayBcgFmQX7BdYFsAXoBRAF2AWJBbQFiAWJBvQEKga8BckF9wWuBcYF3AQGBmcFtwUWBmcFFgYbBvUFXwa6BKgFWgTgBXQFIAbjBYoFyAUQBq0FIgbOBf8ElQXoBXkF7QVCBnkFQgb+Bf8E6AWwBUMFEQaoBGsFMQbEBVoE/ATgBdoFzgX0BaUF5gVdBjIFKQYtBrIFJgZaBrIFWgYUBq0FCwYiBoQFvAVBBs8FMAaIBYMFBQY+BvwFLwbXBXYF4wVgBqMF0wXhBcgF+wUQBv8FPwbeBVsFVgXnBdgFAwYhBoMFJAbtBbMFJwbwBYoFEAYYBsEFDwbSBZcF8QQfBgAG9QVtAy8F4gUABqgEEQaSBbQFiQZsBpsF0gUVBsMFLAa6BZ4FDQY7BiIFrgX3BSoFGwZzBYwF9gVJBroFLgbbBYMFPgYkBhcF2QU9BhcFPQbiBQgG7AXQBO8FmwUVBlkFCgYdBQsGxgUGBkQFOAb8BTIFlwUpBgIGIwYGBusFIwYCBgwG6QVSBrQFbAYHBvMFYwY0BpcFHwYpBu4FKwZSBu4FUgbpBc8FJQYwBkMFDgYRBg0GRAY7BnUFAQZxBtIFDwYVBowFSQbuBW4FcAVpBm4FaQZKBpIFUAbNBdUFHQYSBmsFHgYxBokF2AUEBr4EYgYgBjYF8QX/BXAFUwZpBgkGFAaWBs0FMwbBBeUFcQZTBssFGQYDBu0FJAZCBpMFWwbzBcMFHAYyBsMFMgYsBtkFCQY9BroFLAYuBt8F3gVMBoQFQQbkBR8EPAb5BeIF9QUABh8EzAU8BvsFRwYQBqUFXQYXBrwFOQZBBh0G1QVDBiIGCwZIBhcGVQa7BfEETQYfBvQFzgVHBgUGxAWEBvYDHQU3BpMFBwZbBgEF7wVGBgEFWQbCBQEFRgZZBvgFRAYNBvsF9AVHBvEE5AVNBuIFPQb1BQQGQwbVBfgF3wVEBt4FPwZOBuMFIAZcBiEGAwZLBgsGBgZIBtgFIQYEBsEFMwYPBrsFVQZEBd8FTAZEBt4FTgZMBggGWAbsBRgGEAbrBSgGTwbqBkQFVQZXBvwFOAYvBu4FSQYrBgMGGQZLBnYFYAY2Bv8F8QU/BusFEAYjBkQFVwY4BnMFGwb9BYgFMAaJBhoGfAb6BTEGhAbEBfYFdAZJBu8FFQYPBu8FDwZGBr4EEwZiBuYFhgZdBjUGOgYyBgwGUgZ1BpIFEQZQBh0FCgZWBh0FVgY3Bh4GEgaqBs4FIgZHBjUGRQY6BvoFoQbyBTYGeQb2BTUGMgZRBh8GgAYpBjoGRQZUBn4GSATnBv4FfwYOBuYFSgaGBvAFJwZlBs0FUAaCBhoGOwZ8BtcFLwZPBg4FhgXxBR0GZgYSBtsFbQYrBbwFKgY5BisGjgZSBvAFZQYmBjIGOgYsBvYFeQZ0BtsFLgZtBs0FggYzBgEGlwZxBkQGZwY7BhIGZgaqBiMGXgYGBgYGXgZIBgEG9gN9BjsGZwZ8BhsGzQb9BeQFQQZhBiwGOgZkBgQGIQZ2BloGJgbSBgwGdQYZBkwGTgZ4Bv4FQgazBksGcwYhBjoGewZkBjoGbwZ7BiIGSAZHBlEGMgZwBgQGdgZDBiEGcwZ2BkQGTAZyBkQGcgZuBlMG+gZpBlQGbwY6BiMGEAZeBkwGeAZyBkQGbgZnBhkGdQZLBswFQAY8BuMFXAZgBkgEegbnBroEXwbUBQ8GMwZGBvYDaAZ9BvYDNwZoBicGNAaIBlUGawZXBi4GgQZtBjcGagZoBi8GOAaPBjIGHAZwBicGiAZlBjcGhQZqBrcFLQagBrcFoAYWBmkG0QZKBjUGUQZFBjcGVgaFBigG6gbZBigG2QZ6BgcGbAZbBkcGSAZeBi4GLAaBBgoG1AVWBh8GhwaABlMGcQbPBkcGXgYQBiwGZAaBBscF8gXbBscF2wYlBhQGWgaWBvkFPAZ3BsIFWQZABmMG8wUQBzYGYAZ5Bl0GmAYXBh8GTQaHBiUGvAYwBgEGfQaXBhcGmAajBh0GQwaLBlQGRQaTBm8GVAaNBv0FWAYIBv4FswZ/BkoG0QaGBj8GnAZOBuwFWAafBlEGcAaUBjgGnQaPBjgGVwadBkMGdgaLBnYGcwaMBksGigZzBlwGIAa3BmcGbgaDBi8GjwZPBm4GcgaDBiAGyAa3Bi0GngayBhcGowZVBgUGhAY+BnUGigZLBkIGJAaaBisFbQbKBisFygbEBtQFXwaiBnwGZwamBmsGVQaQBuQFYQZNBisFvwaGBSsFxAa/Bg4GfwYRBk4GnAZ4BnYGjAaLBi0GKQaeBnEGlwbTBkEGOQaVBkEGlQZhBvkFdwYqBmIGyAYgBikGgAaeBhEGfwZQBmUG0gYmBlMGzwb6BisGSQasBhwG7AWfBlUGowaQBjAGvAaJBooGkQZzBmEGlQaZBvoFfAa7BnIGjAaDBnIGkgaMBkUGUQaTBlEGtgaTBmcGgwapBkYGMwZZBosGmwYdBh0GmwZmBoMGjAaRBhwGnwZwBhsGFgbkBnMGkQaMBtQFogbfBh4GqgYxBnsGsAZkBmcGqQamBmoGhQbCBvoFuwahBoYG9gZdBiQGPga5BiQGrgaaBiQGuQauBowGkgaLBvEF8QY/BkkGdAasBnIGeAalBnIGpQaSBgkGlgYuB/MFWwYQB28GxQZ7BooGpAaRBm0GgQa+BhYGoAa0BoMGkQapBooGqAakBmEGmQatBmAGXAbBBiUG1QbUBlQGkwavBlQGrwaNBisGrAaOBjEG8waEBnAGnwbYBpoGsQZCBnAG2AaUBlEGlAa2BlIGjga4Bj0GCQYKB30GaAa6BosGpwabBoAGvQaeBlcGzAadBnUGUga4BnUGuAaoBtQF3wZWBj4Gywa5BnwGpga7Bm8GjQbaBosGkgalBi0GsgagBoYFvwbxBXgGnAa1BgkGLgcKBz8G8QacBmsGkAbABosGpQanBnUGqAaKBmAGwQZ5BiUG2wbVBmEGrQZNBngGtQalBpMG4AavBpEGpAapBm8G2gbFBmgGxwa6BhsG5AbNBjQGYwZCBz0G+Ab1BfIFoQbbBjEGqgbzBpAGowbABlcGawbMBiUG1Aa8BmIGHQfIBn0GqwaXBlAGfwbGBpkGlQbiBoAGhwa9BlwGtwbBBmsGwAbDBmsGwwbMBm0G4wbKBm0GvgbjBo8G6gZPBv0F1gZYBn0GugarBlAGxgaCBocGzgbJBpoGyQaxBn4G5wYTBhYGtAbeBjwGQAZ3Bl8GEgeiBpsGDAdmBlgG1gafBnQGeQbsBoEGZAbdBoEG3Qa+BpoGrgbJBjkGKgbmBjkG5gaVBpMGtgbgBvUF+AZfBnsGxQbtBnsG7QawBssG6Aa5BqgGuAbXBmIGEwYdB6YGqQbQBocGyQa9BrkG6AauBmoG7wZoBqkGpAbQBnEG0wbPBkIGsQazBk0GrQaHBpwG4QbrBpwG6wa1BnQG+QasBr0GyQauBmQGsAbdBokGvAb7BoUGVgb0Bo8G7gbqBoIGxgYzBqMG5QbABmUGiAb+BmkG+gbRBocGrQbOBqgG0AakBhYGGAfkBoUG9AbCBioGdwbmBnQG7Ab5Bp8G6QbYBqcGpQabBhMG5wYcB2oGwgbwBmoG8AbvBjMGxgZZBpkG4gbOBj0GCgf4BqgG1wbQBqUGtQabBpkGzgatBq4G6Aa9Bv0FzQbWBogGNAZUB68G9waNBl0G9gbcBmwGiQYZB5wG8QbhBl0G3AaYBmgG8gbHBn8GswbGBoQGMQc+BlsGbAYQB54GvQb8BmgG7wbyBmUG/gZBB2UGQQfSBrsGAwehBkAG5gZ3Bo8GnQbuBsEGtwYPB2YGDAeqBhYG3gYYB54G/AayBqEGDgfbBqEGAwcOB8MG9QbMBlYG3wb0BpsGtQbrBuMGvgYEB7gGjgbXBtUGFwfUBr0G6Ab8BqwGAQeOBroGxwYIB80GAgfWBqwG+QYHB44GAQfXBs4G4gYAB6MGDQflBrcGyAYvB5QG2AYTB5QGEwe2BpcG/QbTBpUG5gbiBoQG8wYxB6sGugb9BnoG2QZKB58G1gbpBqwGBwcBB5gGDQejBtwGBQeYBhMGHAcdB4YG0Qb2BswG9QadBroGCAf9BlkGxgZABqYG0Aa7BqIGEgcwB8kGzgYABz4GMQczBz4GMwfLBtsGDgceB7IG/wagBqIGMAffBsMGwAYGB9sGHgfVBsEGDwd5BpsG6wYJB/EFvwYtB/EFLQfxBrsG0AYDB8AG5QYGB18G+AYSB3kGDwcqB3kGKgfsBpsGCQcMB94GtAZFB5cGqwb9BmwGGQcQB9UGHgcXB9MG/QYhB7YGEwcoB7YGKAfgBsMGCwf1Bp0GGgfuBrAGGwfdBrIGHwf/BsIG9AYlB+UGDQcgB+oGPAfZBvUGIgedBkAGxgYVB0AGFQfmBrIG/AYfB/QG3wYjB+UGIAcGB+MGBAcmB50GIgcnB7QGQAdFB8IGJQfwBvIGJAfHBucGegZWBwYHIAcRBwgHxwYkB+IG5gYVB9oGjQb3BtYGFAfpBuAGKAf3Bq8G4Ab3BmMGEAdCB80GLAcCB6AG/wZAB9AG1wYWB/0GCAc+BwEHFgfXBu0GxQY2B5YGTgcuB8kGAAexBtAGFgcDB7MGsQYVB7MGFQfGBrAG7QYbB+kGFAcpB9YGAgcUB9QGFwdDB88G0wYhB4kG+wYZB9EGWAf2BpYGWgZOB+0GNgcbB/oGzwZbB7cGOgcPB5gGBQcNBwQHAgcmB50GJwcaBzQGQgegBzQGoAdUB/gGRgcSBx0HHAdnBx4HDgcyB+gGywYzB+gGMwf8BgQHFAcCB78GNQctBwwHRAdTBwwHUweqBs0G5AYsB/kGOQcHBwcHNwcBB74GKQcEBwQHKQcUByEH/QY4BxsHPQfdBvkG7AY5B+MGJgfKBsUG2gZHB8UGRwc2B+wGKgc5BwIHLAc7Bw4HAwcyB/sGvAZDB6oGUwfzBvcGSAfaBs8GIQdbB6AGQAe0Bu4GTAfqBvAGJQc/BwkHRAcMB+IGFQcAB7cGLwc6B7EGAAcVBwcHOQc3B90GPQe+Bu4GGgdMB/0GPgc4B94GlQcYBwEHNwcWB/oGagfRBukGKQdRB+cGVgccBwIHOwcmB9EGagdYB9gG6QZRB9gGUQcTB3oGSgdWBxcHWgdDB74GPQcpB7wG1AZDB94GRQeVB9oGSAdHBygHEwddB8gGHQcrB/QGIwclBzcHSQcWB8QGygZLByYHOwfKBhcHHgdaB1oG0gZ6B1oGegdOB9kGPAdKB8QGSwe/Bh0HZwcrB+EG8QYtBwMHFgcyB+sG4QZtB+sGbQcJBykHTQdRB+oGYQc8Bw0HBQdfBw8HOgcqBygHWQf3BiUHTwdVB9wGXAcFB+oGTAdhB/YGdwfcBvYGWAd3Bx8HUAf/BiQHVwcIByUHIwdlByUHZQdPBxYHSQcyB/cGWQdIB8oGOwdeBysHdAd9BysHfQfIBg0HXwcgBx8HUgdQBx4HMgdsBx4HbAdaB/gGCgePB1YHSgeMBzEH8waBBzEHgQczB+QGYgcsBxkH+waKB8oGXgdLBx8HZgdSB/4GtwdBB/oGWwdqBzkHZAc3BxAHGQdCBx8HYAdmBz0HbwcpBzAHEgd4BwkHbQdzBwkHcwdEB/wGMwd7BwgHVwc+BzcHZAdjB0MHWgd2B9wGdwd/B/MGUwd8Bx8H/AZgBzsHawdeB+QGGAdiBzsHLAdrB8gGfQcvBzcHYwdJB/wGewdgBz4HVweFBzQHIAdfBzoHZAcqBywHYgdrBzgHPgdoBxsHcQc9B0wHGgd5BxwHVgeSBzIHSQdpBzIHaQdsBzQHXwdwByoHZAc5Bz0HcQdvB98GMAd4B78Gfgc1B78GSwd+BygHXQdZBxMHUQduBxMHbgddB0kHYwdpB2AHjQdmB0QHcwdTB/MGfAeBB1sHrwdqBxkHigeAB+EGLQdtB/gGjwdGBzYHcgcbBy8HfQemBxIHkQd4B0AH/wZ1BycHkAcaB0wHeQdhB9IGQQd6B9wGfwdcBxoHkAd5B18HBQeHB2cHHAeSB2oHtAdYB0cHgwc2B2UHiwdPBxsHcgdxBzUHkwctB0MHdgeZB/sGQweEB1wHhwcFB2QHOgeIB/8GUAd1B/sGhAeKBycHggeQBzYHgwdyB2IHGAejBysHZweqBysHqgd0B98GZQcjBzUHfgeTB04HegfGBzoHlgeIB2EHeQepB0YHjwenB4gGVAf+BlEHTQduB0gHWQeGByEHmAdbBykHbwdNB1kHXQeGB0cHSAeDBxIHRgenBxIHpweRB38HiQdcB0gHhgeDB04HxgcuB1sHmAevB1oHlAd2ByEHOAebByEHmweYB18HnQdwBz4HhQdoB2wHaQeUB2wHlAdaB1cHwAeFBy8Hlgc6By8HpgeWB1wHiQeHB2sHmgdeBy0HnwdtB14HjgdLBy0HkwefB0AHdQekB2QHiAdjB2AHewelB98GeAdlB10HnAeGBzMHgQd7B2IHowdrBy4HxgfRB10HbgecB3EHcgdvB00HbwduBzgHaAebB1IHlwdQB24HbwecB2UHqweLB3YHlAeeB48HCge+B3kHkAe2B14HmgeOB2gHxwebB1IHZgeXB5IHVgfLBwoHLge+B1gHtAd3B1YHjAe9B1YHvQfLBxgHlQezB5QHoQeeB2MHoQdpB4UHwAfHB4UHxwdoB1MHcweuB1MHrgd8B0EHuAd6B2MHiAehB3wHrgeBB0EH2Ae4B3gHkQetB2kHoQeUBy4H0Qe+B2AHpQesB0EHtwfYB0UHQAeVB2oHrwe0B5oHwQeOB4QHQweZB3IHgwecB28HcgecB3AHnQewB4YHnAeDB58HvAdtB44HuQdLB20HvAexB20HsQdzB3sHgQe1B5kHdgfJB3gHrQdlB2UHrQerB0oHPAfaB0oH2geMB0IH2QegB3sHtQelB4EHrge1B4IHqAeQB48HvgfUB48H1AenB1AHuwd1B3YHngfJB3kHtgepB0AHpAeVB6cH1AeRB1AHlwe7B0IHGQfZB40HYAesB3oH9gfGB5IHywdnB0sH0gd+B2EHqQc8B6YH5AeWB2sHsgeaBxkHgAfZB5YH0AeIB6MH4QfdB6MH3QdrB4gHxAehB5MHwgefB64HcwexB68HmAfiB58Hwge6B6EHxAeeB38HdwfzB38H7AeJB38H8wfsB3cHtAfzB18HhwedB4sH3AeiB44HwQe5BxgHswejB7IHawfdB6kH1gc8B2YHjQfOB2YHzgeXB4QH5geKB3QH+wd9B5oHsgfBB40HrAfOB58Hyge8B5AHqAe2B3oHuAf/B3oH/wf2B6UHwwesB54HxAfgB0sHuQfSB5MH1wfCB58HugfKB4kH7AfTB3QHqgf7B78HpQfFB78HwwelB54H4AfJB5UHpAfMB6UHtQfFB78HxQfIB4gH0AfEB78HzQfDB4cH5QedB/4GVAf6B7UHrgfFB60HkQfpB64HsQfFB7EHvAfFB78HyAfPB78HzwfNB5UHzAezB6oHZwf4B5sH9wfnB6MHswfhB8AH1QfHB5gHmwfnB7IH7gfBBzwH1gfaB/4G+ge3B4sHqwfcB2cHywf4B4kH5QeHB8UHvAfIB4oH5geAB5YH5AfQB8oHugfqB8AH9QfVB7AHnQftB6kHtgfWB68H4gcMCK8HAQi0B68HDAgBCLAH7QfeB4wH2ge9B7sH7wd1B5EH1AcPCKQHdQfvB6QH7wf0B6oH+Af7B7wH6wfIB7wH8AfrB88HyAfrB8oH6gfuB6wHwwfOB5sHxwf3B7oH8gfqB8QH0AfgB30H+wf9B5EHDwjpB5cH8Qe7B5gH5wf5B5gH+QfiB6YHfQf9B6YH/QfkB74H0QcFCL4HBQjUB6QH9AfMB+AHCwjJB9gHAgi4B50H5QcGCO4H4wfBB84HwweXB5MHfgcnCLwHygfwB80H8QfDB4AH5gcaCKgH2wf8B6gH/Ae2B+IH+QcMCKsHrQcKCKsHCgjcB7sH8QfvB8oH7gfwB+oHCAjuB5cHwwfxB8sHEQj4B9YHtgcJCJMHBAjXB7gHAggUCLgHFAj/B8sHvQcRCJMHDggECLMHzAfhB60H6QcKCMYHHQjRB7IH3QcACM0HzwfxB8cH1Qf3B7QHAQjzB50HBgjtB4kH0wflB9EHHQgFCJMHJwgOCH4H0gcmCH4HJgj+B94H7QcDCL0H2gcVCM8H9AfxB94HAwjoB9YHCQjaB+8H8Qf0B7kHwQcQCMwHDQjhB+MH7gcTCMYH9gcgCMYHIAgdCLYH/AcJCNAH5AckCLcH+gfYB/YH/wcgCMwH9AcNCM8H6wf0B+gHAwjfB+EHDQjdB9kHgAcaCOAH0AchCIQHmQclCIQHJQjmB90HDQgACLIH8AfuB9UH9QcjCPgHLwj7B7IHAAjwB9wHCggHCNMHGwjlB9sHFwj8B9kHGgigB+kHFggKCN8HAwgSCN8HEgjbB8EH4wcQCPQH6wcACOsH8AcACNsHEggXCOcHGQj5B+kHDwgWCOoHHAgwCNUHIwj3B+wHLQjTB/wHHggJCPcHKAgiCH4H/gcnCPkHQwgMCOMHEwg0COMHNAgQCA0I9AcACNQHBQgxCNQHMQgPCFQHoAf6B/MHLQjsB/sHLwj9B70HFQgRCJkHyQclCOoHGAgcCOoH8gcYCPcHIgjnB/cHIwgoCOoHMAgICOUHGwgGCLkHEAg9CLkHPQjSBwcICggsCPgHEQg2CPgHNggvCNAHJAghCPwHFwgeCNgH+gc3CNgHNwgCCOAHIQgLCAMI7QcqCAMIKggSCPUHHwgjCOcHIggZCA8IMQgWCO4HCAg1CBoI5gcuCOQH/QckCOYHJQguCAYIKgjtBx0IIAhMCO4HNQgTCMkHCwg6CMkHOgglCNoHCQgyCP8HSAggCNoHMggVCCAISAhMCPMHAQhPCAUIVQgxCP8HFAhICBkIIgg+CBcIEggzCCQIOAghCLoHwgc8CPIHugc8CPIHPAhiCBgI8gc7CAkIHggyCAgIMAhHCBMINQg0CPMHWggtCAwITwgBCB4IFwgzCNIHTggmCAYIGwhCCAYIQggqCNMHLQgbCMIH1wc8CBEIVAg2CP0HLwhNCPkHQAhDCP0HTQgkCNIHPQhOCAcILAgrCPkHGQhACC8INghXCCgIIwhbCDEIVQhkCCIIKAhbCBIIKghKCBIISggzCC8IVwhNCBgIOwg/CBgIPwgcCPMHTwhaCBEIFQhhCBEIYQhUCAIIQQhJCBkIPghGCKAHGghnCKAHZwj6BzoICwhQCBQIAghSCBQIUghICAgIRwg1CAsIIQhQCDEIZAgWCCEIOAhQCAUIHQhVCCoIQghKCBkIRghACA4IVggECPoHZwg3CAwIQwhPCPIHYwg7CPIHYghjCAoIFggsCCMIHwhTCAIISQhSCAIIWAhBCAIINwhYCEEISwhJCB8IRAhTCBUIMghhCP4HcwgnCCMIUwhbCAQIVgjXB0MIQAhrCDgIJAhcCCUIOgguCCIIWwh2CCIIdgg+CBAINAhvCBAIbwg9CDMISghdCD8IUQgcCDgIXAhgCDIIHghoCE0IeAgkCC0IZQgbCEEIWAhLCEUIXggpCDYIVAhXCDgIYAhQCE8IQwhtCE8IbQhuCEQIKQheCDwI1wdmCBYIbAgsCCYIcgj+Bz0IaQhOCEAIRghZCE8IbghaCBYIZAhsCNcHVghmCDIIaAhhCFMIRAh1CBoILghnCE0IVwh4CEsIWQhJCB4IMwhoCDcIZwhqCCsIRQg5CEYIXwhZCFkIXwhJCEkIeQhSCEAIWQh0CB0ITAh7CB0IewhVCEsIWAhxCEsIcQh0CEsIdAhZCCYITgiZCCYImQhyCFQIYQh9CC0IcAhlCEYIPgh/CEMIawhtCDcIaghYCD0IgAhpCGEIhgh9CEAIdAhrCD4Idgh/CEgIUgiWCEgIlghMCBsIZQhCCF8IfghJCEQIegh1CFAIYAh8CGEIaAiGCEoIkwhdCP4HcghzCD0IbwiACCcIcwiaCFwIgwhgCEYIfwhfCEQIXgh6CEIIkwhKCFwIJAiDCHgIiwgkCC0IgQhwCCsILAiCCCsIgghFCDUIdwg0CDsIogg/CFMIdQhbCCwIbAiCCFgIagiICC0IWgiBCC4IOgiKCE4IaQiZCFQIlQhXCFQIfQiVCEIIZQiTCDUIRwiECDUIhAh3CDQIdwhvCG4IkQhaCDMIjAhoCCQIiwiDCGgIjAiGCEwIlgihCA4ImAhWCDwIZghiCFcIlQh4CBwImwgwCGUIcAiPCFIIeQiWCDoIUAiKCF8Ifwh+CGAIhQh8CHAIgQiHCC4IighnCA4IJwiYCEUIggiSCEUIkgheCGwIZAiXCGwIlwiCCFsIdQiOCG4IbQiRCHYIlAh/CFsIjgiUCFsIlAh2CGQIVQiXCFgIiAhxCGcInQhqCGoInQiICFoIkQiBCGkIpQiZCEwIoQh7CEcIMAiECG0IawieCG0IngiRCFAIfAiKCHQInAieCHQInghrCGAIiQiFCGAIgwifCGAInwiJCF0IkwitCF0IrQgzCIUIkAh8CHUIegiOCFUIewiXCGcIigidCFEIPwipCIUIiQiNCHQIcQicCHAIhwisCHAIrAiPCIcIgQigCEkIfgh5CGkIgAilCHcIpAhvCFYIqAhmCJQIowh/CI0IiQinCBwIUQibCIcIhQiNCGUIjwiTCDsIYwiiCH8Iowh+CIUIoAiQCIMIiwifCIUIhwigCDAImwiECF4IkgirCF4Iqwh6CG8IpAiACJYIsgihCFEItgibCHEIiAimCHEIpgicCDMIrQiMCHgIlQiLCIgInQimCIcIjQisCIoIrgidCJEIngiqCHsIoQiwCHsIsAiXCJ0IrgimCD8Iogi4CIoIfAiuCFEIqQi2CHcItAikCHkIsgiWCHwIkAiuCIYIjAi1CIYItQh9CIAIpAi3CJQIjgivCI4IegivCJEIqgiBCJ4InAizCJ4IswiqCCcImgiYCJQIrwijCD8IuAipCI0IpwisCJcIsAiCCH4IowixCKAIgQiqCJkIpQi9CIIIsAirCIIIqwiSCHIImQi+CKMIrwixCH0ItQiVCHoIqwivCIsIuQifCKIIxQi4CIkInwinCIsIlQi5CHkIfgixCHkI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AC4AEAAfAC4AIQAbAEEAJQAYACAAOwAOACEALgAOACsAIQAYADsAKQAgAEAAOwAcACMAOAAUADIAKAAUADEAMgAgADAAQAApADsARwAvAEkAJAAkAD4AHwAkAEsAPgARACwALQAnABwAPAAvAC0ASQALAA0AVAAlADoAGQAxAD8ANwAnADwAOQAuAB8APgAcAE8APAAiACkANgAnADIAGgAZADQALAAZADoANAAaADIANwAiADYANQAnADkAMgAsAD0ALQA1ACwANAA1ADYALAAiADUAQgAyADEANwAlAEEARQAiAEIAIwAoADIARgA0ADoAQgA0AEIANQAyADkARgAoAEYAQwAQAC4AUgAQAFIAHgAaADcAMAAsADYAPQAcADgATwAlAEUAOgAuAD4AUgAhACsAGwAwAEoAQAAqAAwAWwAdACoAKwAjAEIAUQAkAEkASwAjAFEAOAA2AEgAPQAtAEwASQAeAFIAMwA2ACkASABCAE4AUQApAEcAWgA6AFMAQgAqAFsAXQA6AEUAVQBCAFMATgA9AEwALQAqAFgAKwAqAF0AWAA6AFUAUwA3AFAAMAAbACsAWAAbAFgAQQA8AE8AXAApAFoASABJAEwAZwAMACYAWwBPADgAVgBPAFYAZgAwAFAASgA4AFEAVgBHADsAZAA5ADwAXAA/AFAANwBHAGIAWgBGADkAWQBOAF8AUQBTAF8ATgBTAFUAXwANADMAVwAzAF4AVwAzAFIAXgBKAFAAZQA9AGEAaAA9AGgATAA+AEsAYAA9AEgAYQBIAFoAYQA5AFwAWQBGAFkAQwBHAGQAYgANAFcAVABJAGoASwBKAGsAQABKAGUAawBAAGsAZABDAFkARABLAGoAYABQAD8AYwBdAFsAeABPAGYAXABJAGcAagBVAEUAbQBFAEEAbQBMAGgAZwA7AEAAZAA+AGAAUgBNAFQAaQBNAGkAbgBRAF8AbABcAG8AWQBQAGMAcABUAFcAaQBbAHEAeABnAGgAgABBAH4AcwBXAF4AeQBXAHkAegBXAHoAaQBdAH4AWABbACYAcQBZAHcARABVAG0AdABVAGwAXwBVAHUAbABNAG4AcgBBAHMAbQBRAGwAdgBVAHQAdQBcAH0AbwBRAHYAVgBQAHAAZQBZAG8AdwBEAHcAfABBAFgAfgBNAHIAJgBSAHsAXgBqAIgAYABnAIAAagAmAHIAcQBtAIMAdABaAGIAhgBeAHsAlQBpAH8AbgBuAH8AcgBhAIEAhwBhAIcAaABhAFoAgQBkAIwAYgBWAHYAigBWAIoAZgBmAIoAXABtAHMAgwBSAGAAewBcAIIAfQBdAHgAfgBiAIQAhgBpAHoAfwBqAIAAiABlAI0AawB3AG8AiQBiAIwAhABxAHIAiwB/AI4AcgBwAJAAlgBwAJYAZQBaAIYAgQBkAGsAjAB1AJIAbACAAGgAhwBcAIoAggBwAIUAkACBAJEAhwBlAJYAlwBsAJIAdgB6AI4AfwB1AHQAjwB2AJIAmABlAJcAjQBeAJUAeQCKAJsAggB1AI8AkgB2AJgAmQB0AJoAjwBvAH0AiQB5AJUAkwB3AIkAfAB0AIMAmgB2AJkAigCAAKcAiACAAIcApwB7AKAAqAB7AGAAoABxAIsAeAB6AHkAjgBgAIgAoAByAI4AiwCDAHMAnwBrAI0AngB+AHgAqgBrAJ4AjACKAJkAmwB5AJMAjgB+AKEAcwCBAIYAkQB+AKoAoQCSAI8AnACJAH0ApACGAJ0AkQCGAIQAowCGAKMAnQCCAKUApACCAKQAfQCSAJ0AmAB4AKIAqgCHAJEAmgB8AIkAlACaAJwAjwCDAJ8ArwCSAJwAnQCRAJ0AnACHAKYApwCCAJsApQCHAJoApgCcAJoAkQCTALMAtACTALQAjgCdAKMAqQCdAKkAmACkAK4ArQB4AIsAogCXAKQAjQCNAKQApQCWAKwAlwCXAKwApACkAK0AqwCZAKkAmwBzAKEAtQCJAKQAqwCTAJUAtwBzALUAnwCMAJ4AsACWAJAArACZAJgAqQCEALAAowCQALIArACgALYAqACTALcAswB7AKgAlQCDAK8AmgCEAIwAsACOALQAiwClALEAjQCkAKwArgCjALAAqQClAJsAsQCLALgAogCeALEAsACeAI0AsQCnAKYAugCnALoAiACIALoAoACgALoAuQCJAKsAuwCpALAAsQCpALEAmwCgALkAtgCLALQAvwCfALUArwC5ALwAtgC1AL0ArwCsAL4ArgC6AL0AuQCmAJoAvQCVAKgAtwCmAL0AugCvAL0AmgC1ALwAuQChAMAAtQC1AMAAvACuAL4ArQC1ALkAvQCiALgAqgCtAMEAqwCzALcAwwCLAL8AwgCLAMIAuAChAMQAwAC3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7dmroFgev3UvoFge0Kt738CPoFge8uCyvG8o48maOCYc8uCy8uCy8d+xoFge0qx58uCy8uCy7NeooFgeOCYcOCYcOCYc8uCyoFge8uCyyp5q8uCy8d+x8uCyOCYcOCYcOCYcOCYcOCYcOCYcAAABAAIAAgADAAAAAAAEAAEABAAAAAUAAQAEAAYAAAADAAUAAQAGAAgAAgABAAoAAwAHAAUAAQAIAAoABAAFAAwABgAEAAkAAgAKAAMAAwAOAAcAAwAKAA4ABQAHAAsABQALAAwABAAMAAkABgAJABAABwAOABEABwARABIACgAWAA4ADwATABQADgAeABEAEQAeABIACAAGAB8ACgAIABYACQAsABAABgAQACIABgAiAB8ABwASAAsACQAMACwAFQAXABgAFgAgAA4AFQAZABcACAAfABYAFQAcABkADQAdABMAGAAWABUAFgAfABUAEwAmABQADgAgACoAHAAtABkAGAAgABYAHAAVACkAFwAkAC4AFwAuABgAGAAuACAAGQAkABcAHwApABUAIQAlACMAIwAnACEADgAqAB4AIQAoAC8AIQAnACgAIwAlADAAGQAtACQACwAxADIAHgA9ABIAJAA8AC4ACwAyAAwAFAA0ABsACwASAEYACwBGADEAJwAjADkAHwA+ACkAEAAsACIAIAAuADUAIQA4ADoAIQA6ACUALwA4ACEALwAoAD8AIwAwADkAFAAmADsAFAA7ADQAEwAdACYAIAA1ACoAJQBBADAAHQAaADMAJgAdAEAALQAcAEQAHQAzAEAAKAAnADcAIgBSAB8ALABRACIALQBEAEoAJgA3ADsAJgBAADcAHAApAEQADAAyAEMANAA2ABsAJQBCAEEAOABLADoAPwBNAC8AEgA9AEYANwBAACgAJwBPADcALgA8AFUAJwA5AE8AMABBAEwAJQBOAEIAJQA6AE4AKABAAD8AMABMADkANwBPADsALgBVADUANQBaACoADABDACwAMgAxAEgAHwBSAD4AKQA+AEQAJAAtAEoAJABKAEUALwBNADgAJABHADwAQgBJAEUAJABFAEkARgBTADEARQBKAFAAJABJAEcASABDADIAQgBFAFAAQgBOAEkASgBEAF4ANQBVAFgAUQAsAFQAGgArAGEAQgBQAEEALABDAFQAOwBcADQAQQBZAEwAMwAaAGEAQAAzAGEAQABhAD8APABlAFUASgBbAFAAOABNAGIASQBOAGAAUABZAEEAUABfAFkASQBgAEcANgA0AGMAOwBdAFwAUABbAF8ASAAxAFYAMQBXAFYAMQBTAFcATQBmAGIANQBYAFoAOABiAEsAHgBoAD0ATQA/AGYAOQBMAGQAPABHAGUAOwBPAF0ARgA9AFMAOgBLAE4AOQBkAG4AVQBlAGoAHgAqAGgAVQBqAFgAKgBaAGgAPwBhAGsAOQBuAE8ATgBtAGkANABcAGMAYABOAGkAYABpAEcAWwBeAF8AUwBnAFcARwBpAGUASABWAEMATgBLAG0ASgBeAFsATABZAGQAYgB6AEsAXQBzAFwAPwBrAGYASwB6AG0AVABvAFEAXgBEAHQARAA+AHQATwBzAF0AVwBsAFYAUwA9AGcAYwBcAHIATwBuAHMAXwBeAHYAXwB1AFkAXwB2AHUAQwBvAFQAQwBWAHAAQwBwAG8AZQB3AGoAZwBsAFcAYgBmAIIAPgBSAIQAYgCCAHoAIgCBAIAAIgCAAFIAKwBxAH0AYQArAH0AYQB9AHgAXABzAHwAXAB8AHIAYQB4AGsAWgBYAH4AdACDAF4AbABwAFYAUQCBACIAZQBpAHcAPQBoAH8AbAB7AHAAbwB5AIEAbwCBAFEAZwB7AGwAPQB/AGcAWgCOAGgAZACGAIkAZACJAG4AagB3AJEAcACNAJcAYwByAIUAZgBrAIIAWQB1AIYAWQCGAGQAbgCJAHMAPgCEAIwAPgCMAHQAdACMAIMAdgCHAHUAdgBeAIcAbQB6AIoAWACUAH4AagCRAFgAaQCLAHcAbQCLAGkAbQCKAIsAbwBwAJcAbwCXAHkAUgCAAIQAWgB+AJIAWgCSAI4AfwCQAGcAZwCQAHsAWACRAJQAcwCJAIgAhACeAIwAdQCZAIYAcwCIAHwAawB4AJsAgwCMAJYAhwBeAIMAdwCLAJUAigCTAIsAggCfAHoAfgCUAJIAaACOAH8AeQCgAIEAcgB8AJoAdQCHAJwAdQCcAJkAewCNAHAAfQCYAHgAhwCDAJwAfQCPAJ0AeACYAJsAgwCWAJwAiQCvAIgAewCQAI0AggBrALQAjAChAJYAhgCiAIkAfACIAJoAdwCVAK4AiQCiAK8AiwCTAJUAhgCZAKIAcgCaAIUAlwCrAHkAfQCdAJgAfwCOAJAAmACdAKcAdwCuAJEAhQCaAKYAmACnAKQAkwCKAKMAigCsAKMAnAClAKkAnACpAJkAjgCSAK0AjgCtALIAhACoAJ4AegCfAIoAmQCpAKIAjACeAKEAgACoAIQAgAC2AKgAjgCyALUAawCbALQAggC0AJ8AngCoALEAmgCkAKcAjgC3AJAAnACWAKUAiACkAJoAigCfAKwAlQCqAK4AjgC1ALcAlQCTAKoAgQCgAIAAmACkAJsAkwCjAKoAmgCnAKYAlACRAK4AlgCqAKUAowCpAKUAowClAKoAeQCrAKAApwCdALAAqgCWALMApgCnALAAowCsAKkAqACtALEArgCqALMAqAC2ALgAqAC4ALIAiACvAKQAngC8AKEAkgCUAK4AqACyAK0AngCxALwApAC5AJsAlgChALMAnwC0AKwAnQC6ALAAswChAL0AqQCsALsAgACgALYAsQCtAL4AmwC5ALQApACvALkArQCSAL4AogCpALsAjQCQAL8AsQC+ALwAtAC5AKwArgC+AJIAoQC8AL0AogC7AK8ArwC7ALkArAC5ALsAvgCuAL0AswC9AK4AvgC9ALwAjQC/AMAAjQDAAJcAkAC3AL8AtQCyAMIAtwC1AMIAsgC4AMQAtwDCAL8AuAC2AMMAtgDBAMMAlwDAAKsAoADBALYAuADDAMQAoACrAMEAsgDEAMIAqwDDAMEAwgDEAL8AqwDAAMMAvwDDAMAAvwDEAMMAZBEAANoAAACdAQAADlt9OCr5FAAXAzT6DfmP/AT6jPxa+oP5rvxNAHn6WgE0B4n6Cf1sBN36Xv81+IT7DfO4+8n7JvHa9m/8BgJNCl/7Q/bk90z9bftK9mr8T/hd9qb8vfL+/i/9n/o7Bm/8++io8lX8AOSb7eb8DOhg9YX90gEn9tj8WuT066f9Vdzt7kD9Ke+i8uD8p+LH6+j9OfNFAeb9zNpv8ZP9xORO6/v9mOqG71D/itmT7Rb+hP8cCm7+KdzF8w/+y+aI9/f9joO2A+T9aYT5Auz9iYOYAMr+H/wH9nD+CoRu/l3/iYfS/nb+quOx6of+Xtjl7mj/xu0p8Vz/zvXB9I//huKt6j7/Z88q82gAE4NIBrv/gMnW8QgAUIPXB+L/VwBD9rX/r+fu+ZH/etJq74r/mOWQ6w4AcPLuAab/ZN4k9gsB54QZCM8AYok8AzEAAINE/p3/4/wsCQUBWIPx/BYCuo3J/3YAaYV7/N4AkdLd7sAAMNsP7WAAl8ce8ZcAZ7xR9DYAnNGN9U4BD+Sf+KIB4/9WC1gBELff9vQAf+Tk65IBk/0I9wsBoLiu804B0vD28zwBHMHv9hwB3eqd8AMB+d3k9nkBfsok8OkBL/Uo9rABheEz7EEBnugD+60BmIpk/OsB5MSn9wsC6/k/B5YBwLfi8gIC77948WcBPpf/+J0BbJff9pwB8JvH+G0BWNiQ9gYCwpty9dABDamB9XkCpuSo7fgB6Z/H9z0D0oeu+1oC3ZIh/Q0CQpi++xQCYI6R/bICnsq095MC4tYR7/oCkYMhCr0CHvOpAZwCAaL3+UUCoaNs9VUC+pCl+6cCPakc9M8CSfrs99YCAuxS/MgC7N2m9ngD077b8X8DhwL397UCz5Zh9YoC5bIG+fICydhs9uwC+e6h9aIDipDJ+QgDsq8u8ysDfurP8x4DceWE+KwDDaB49IgDjqb8+mMDDYw5+7EDcpoI9F8DqoN9/XYDocva8GkDJpEgAN0DIcjr96MDXZz//IUDco2mAqsD4rXP+d0DILEL85ID2uOQ78UDUfLP+OsDRt3C8AYEDvvPBlYEewIFDNcDRug09AgEou+v++AD0unA+GgEn5bE9AUEXdMd9qcEupWw/7sEMoNl/z4FCZN491wEkPQUACIEh9/s9FoFgaKJ9MoFY/6o/NkECQAr+twESrUY+nIEN8sT8kcEStop8w8FmMxE9VYFxabq+xcFep2s/ZYEdOJ28kIFocK09+YEFfgp/IYG/ox6BE4Fysb5878FNK1r9K8F/IeI/GwFqo4MA6wFj417+oYFOfvlA30F27jj8/AFOfsv/14GAYPGCuQFlZkz9BsGSbSd+ZYFF4Wj/lsHh4NNC/AF8gEgCisG2LuH9SsH9/9zAo0G6reU9wgHfIMDBN4GQZZJACEH0J8c/eoG85W69UQHaYOc/98GSahF+1EH5IOx/msHNKW99m8IyYw4+0cHVZn49HQI3IpYBtoHtqhg+E8JqZFw+okHqan2+REJbZsM99MI74Ol/d0ININqBVsIAaFw+8IJdYRKC9kI45+j+GwJVo+yAkwJEptq/SAJ+5W990QJj5T5/+MJL4P7C0sKJ5s5+twKGIwX/eEK4IZHCYAL6IoXBasLBYPT/tgK+oQ3/W0K0JdQ+ZQKOZh9/EINQINKCtMKWZFh/fsKn5B5/4wL7o1JAekNKYTSCX0ProVNAv0M5IR0/nYNSIh6/wQPpYPaAOYOJIciBB4QVIPAA80P/YPeBrpwLLNnJLNnJPLgsrdqJbdqJceOUrNnJLNnJLdqJbNnJLNnJLNnJLNnJMKAP7NnJPLgsrNnJPLgsvLgsqJaHrNnJM+mct+7h6JaHvHfsb16OqJaHrx1MqJaHrNnJDgmHDgmHDgmHLNnJDgmHDgmHLFyOaJaHrNnJLNnJKJaHqJaHjgmHKVgJDgmHPLgssCBQqJaHuPHluzUpNCnczgmHDgmHDgmHNGeYzgmHPLgsjgmHKJaHqJaHqhjKPHfsKJaHvLgssuSVMORW6JaHrNnJMCMVbNnJPLgsuLBjrFzOqVeI7NnJKJaHtKkazgmHNy9jNmudsKPWPLgsvLgsvLgsvDdr6JaHvHdr+HEk6JaHvHesDgmHPLgsvLgsvLgsvLgsqJaHjgmHOfLmfLgsvLgsvLgsufOnrNnJLNpJqJaHvLgsvLgsvLgssyga6JaHrNnJPLgstKqd9ivePLgsu3XqOPHl/LgsvHfsDgmHKRdIfLgsvLgsvLgsvLgssaVX8+mcaJaHrNnJKJaHsKBQcWHSPLgsrNnJLNnJPLgsqJaHvLgsjgmHPLgsrl0M6JaHvLgsvLgsvLgsseXYqRdIqJaHqNcIOPHlvLgsqJaHs+ndbNnJPLgsvLgstezgDgmHPLgsvLgsvLgssCLVPLgsjgmHPLfscmbZTgmHDgmHNeqcfLgsvLgssSTXTgmHPLgsvLgsvLgsjgmHODCkTgmHO7ZqvLgsvLfsfLgsuDBkPLgst6+jfHerzgmHDgmHPLgsjgmHPLgsvLgsvLgsvLgsvLgsjgmHPLgsfLgsjgmHPLgsjgmHDgmHPLgsvLgsjgmHPLgsvLgsvLgsjgmHDgmHDgmHDgmHDgmHDgmHDgmHDgmHAMABQAAAAQAAAAFAAMAAQAHAAMABwAFAAEAAgAIAAEACAAHAAIABgAKAAIACgAIAAcADQAFAAYACwAMAAYADAAKAAUADQAOAAUADgAEAAYAEgALAAQADgAJAAgADwAHAA0AFwAOAAkADgAcAAoAFQAIAAoADAAVAAcADwARABAAEQAPABAAFAARABAAFgAUABEADQAHABEAFAAYAA8ACAAVAA8AEwAQABAAEwAWAA8AFQATABIAIgALABMAGQAWABUAGgATABMAGgAZABYAGwAUAA0AEQAeABEAGAAdABEAHQAeAAwACwAVABYAGQAlAA4ANwAcABcAMgAOAA0AHgAXABYAJQApABYAKQAbABQAGwAmABUACwAoAB8AIAAhACAAJAAhABIALgAiACEAJAAjABoAFQAnABUAKAAnABQAJgAYAA4AMgA3ACEAKwAfABgAKgAdACAAOQAkAB4ALwAXABcALwAyACAANAA1AB4AMwAvAB0AMwAeAAsAIgAoABgAJgAsABkAGgAxACYAGwAwABoAJwAxABkAMQAlACEAIwA2ACEANgArAB8ALQAgAB8AKwAtACAALQA0ABgALAAqACUAMQBDACUAQwApACYAMAAsACoAPwAdADMAQAAvACIARAAoABsAPAA7AB0APwAzABsAOwAwACkAPAAbACMAOAA2ACcAKABGACMAOgA4ACQATgAjACkATAA8ACkAQwBMACwAMAA9ACoAQgA/ADcAMgBQACwAPgAqACgARABLACIALgBEACcASAAxAD0AMABKAD8AQgBHAD8ARwBPAC8ATQAyACMATgA6ACoAPgBCADEASABDAC8AQABNADcAUABBADMASQBAAD8AVgAzAD4ALABFACwAPQBFADMAVgBJADAAOwBKACcARgBIACgASwBGAD8ATwBWACAANQA5ADwAYAA7ADIAYgBQACQAOQBeACQAXgBOAD0AUQBFAD0AUgBRADoAWwA4AEMAWQBMADIATQBiAC0AYQA0AC0AKwBhADYAOACLAD0ASgBSAEQAZwBLAE8AXwBWAFMAVQBUAFMAXQBVAFUAVwBUAFUAWgBXAEUAWABaAEUAWgA+AEUAUQBYAFMAXABdAE0AaABiAD4AWgBCAEgAWQBDAEgAcgBZAEcAbQBPADwATABgAE0AQABoACsApABhADsAYABKAEcAQgBtAEkAaQBAAFEAZgBYAFEAcQBmAEkAVgBpAEgARgBvAEgAbwByAFMAVABlAFMAZQBcAEoAagBSAFQAVwBsAFYAbgBpAFoAYwBCAFgAZgBkAFUAXQBjAEIAYwBtAFYAXwBuADUANAB9AFoAWABkAE4AWwA6AE4AdgBbAEYASwBvAFcAWgBkAFoAVQBjAF4AZQBOAFEAUgBxAFQAcABlAEEAUACEAEoAYAB5AEQAawBnAFQAbABwAF4AOQBcAF4AXABlAEAAaQBzAEAAcwBoAFcAdwBsAE8AbQB+ADUAfQA5AF0AfABjAEoAeQBqAGMAdQBtAGwAdwCIADgAWwB4AE4AZQB2ADgAeACLAFkAgABMAGUAcAB2AFkAcgCAAF8AewBuAFwAegBdAFcAZAB0AFcAdAB3AEwAggBgAGcAgQBLAG0AdQB+ADkAfQB6AF0AegB8AEwAgACCAFAAYgCDADkAegBcAFIAfwBxAEsAgQBvAE8AfgBfAGQAZgB0ADQAYQB9AGcAawCRACsANgCkAGwAjABwAGcAkACBAHsAiQBuAFAAgwCEAGYAcQCPAFIAagB/AGAAggB5AHIAhQCAAGMAfAB1AHoAigB8AG8AgQByAGIAaACNAGgAhgCNAGgAcwCGAHMAhwCGAHwAigCXAGEAmwB9AGIAjQCDAH4AkgB7AHkAggCTAF8AfgB7AGkAjgBzAHMAjgCHAGkAbgCOAGwAiACMAG4AiQCOAGYAjwB0ADYAiwCkAHIAgQCFAHUAlgB+AGEApACoAIIAgACYAIAAhQCYAGoAeQCiAH0AnwB6AIIAmACUAIUAgQCHAI4AiQCUAIcAgQCGAH8AagCdAIEAmgCGAHgAWwCeAHEAfwCPAIEAkACaAIkAlQCUAHkAkwCiAHoAnwCKAHwAlgB1AHwAlwCWAI0AoQCDAHQApQB3AHYAcACgAHYAoABbAGcAkQCQAH4AlgCSAIUAhwCYAGoAogCdAI4AlACYAGEAqACbAIIAlACcAIIAnACTAH0AmwCfAHsAmQCJAIkAmQCVAI4AmACHAJQAlQCcAIYAowCNAH8AnQCPAHgAngCnAJIApgB7AIYAmgCjAIQAgwCpAJcAigCuAHQAjwClAFsAoACeAJMAnACiAIsArQCkAHcApQCIAIMAoQCpAHgApwCLAHAAjACgAIgApQCwAHsApgCZAIwAiACwAKMAqwCNAKEAjQCrAIsApwCxAJkAqgCVAJIAlgCyAJUAqgCcAKcAswCxAJwAqgCiAJYAlwCvAJcArgCvAJkArACqAKUAjwC2AKUAtgCwAJ8ArgCKAJAAowCaAI8AtAC7AKYArACZAKAAjAC1AI8AnQC0AKIAqgCdAIwAuQC1AJIAsgCmAJsAqAC3AKoAtACdAJ4AoAC8AKcAngCzALIAugCmAJ8AmwCuAJYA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EwAOABYAEAAOABMAFgAUABMAFQAUABYAEwAUABUAGQAVABMAGgATABIAGgAWABQAGwAUABkAGwAVAB4AGQALAAYAHQALAB0AGAAaABIAHAAWABsAHwAWAB8AEAAbACMAHwAaABwAIgAbABkAIAAMABcADwAQAB8ADQAVABoAIgAXAA0AIQASABgAJgASACYAHAAGABEAHQARAC4AHQAbACAAIwAXACEADwAVACIAHgAgABkAJwAfACsADQAYACgAJgAdACoAGAAYACoAKAAiABwAMgAgAC8AIwAZAB4AJwARAA8AMQAeACIAKQANACsAIQAcACYANAApACIALAAhADAADwAeACkALQAeADgAJwAdAC4AOwAgACcALwAsACIANQAjADMAPgARADEALgAiADIANQAjAC8AMwAeAC0AOAAuADEAOwAfADwAKwAjAD4AHwAhACsAMAAmACgANAAPADAAMQApACwAOQApADkALQAfAD4APAAnADgALwAcADQAMgAqADYAKAA4AEEALwA5ACwAPwAdADYAKgAtAEAAOAA5AD8APQAkADcARAAsADUAPwA1ADIARgAvAFEAMwA0ACgATAAyADQARgArAEcAMAArAEkARwA4AEAASgA4AEoAQQAvAEEAUgAwAEcASwAwAEsAMQArADwAUAArAFAASQA6AE4ARQAlAEQAOgA5AEIALQA3AEMATQA5AD0ASABCAEAALQAoADYATwA0AEwARgBCADkASAA3AE0ARAAzAFcAPgA9AD8AVQBAAFYASgA2AB0AaABGAFQANQA/ADUAVQA2AGgATwBIAD0AUwA7AEsAoAA8AD4AYgA7ADEASwBNAEMAWQAvAFIAUQA1AFQAVQAzAFEAVwBMACgAZgBBAFwAUgA6AEQATgBEAFsATgBBAEoAXgA9AFUAUwBCAF8AQAA8AGIAUAAdADsAaABJAFAAcQAoAE8AZgBEAE0AWwA+AFcAbwBOAGsARQBNAFkAaQA+AG8AYgBAAF8AVgBKAFYAXgBSAFwAagBaAGAAXQBCAEgAXQBCAF0AXwBGAG4AVABdAGAAXwBNAGcAWwBBAF4AXABaAF0AYwBaAGMAYQBgAFoAcABaAGEAcABGAEwAbgBIAGQAXQBNAGkAZwBdAG0AYwBIAFMAZABiAHMAUABVAFQAdABhAHIAcAA7AKAAhQBdAGQAbQBTAH0AZABoAJoATwBSAGoAUQBUAG4AfgBHAEkAeQBHAHkASwBTAFUAfABVAHYAbAA7AIUAaABWAF8AeABZAIAAaQBnAGEAWwBWAHgAegBfAGAAeABhAGcAcgBQAIEAcQBqAFwAdQBMAGYAfwBhAGMAWwBZAFgAgABWAHoAXgBMAH8AbgBbAHcATgBgAIIAeABOAHcAawBnAGkAcgBVAHQAdgBQAHMAewBjAG0AdwBUAH4AdABjAHcAWwBQAHsAgQBFAIMAZQBgAHAAggBFAGsAgwBPAJEAZgBTAHwAfQBVAGwAfABRAGoAhgBXAFEAhgBpAJUAcgBpAIAAkABmAJQAiQBmAJEAlABcAIgAdQB4AIoAegBwAJ0AggB+AG4AiwB/AI0AbgBwAJIAnQBcAIwAiABeAIwAXABmAIkAfwByAJUAkgBwAHIAkgB/AIkAhwBXAJYAbwBeAHoAjABqAI8AhgBqAI4AjwCCAJgAeABJAHEAeQBkAH0AbQBiAG8AcwBqAHUAjgBrAJMAgwBvAJYAcwBXAIYAlgB/AIcAjQBrAHcAkwBsAHYAogB7AHMAhwBPAJoAkQB7AIcAgQCLAG4AmwCEAKkAgAB6AIoAmQBzAJcAhwCNAIcAlwB0AH4AngCFAKEAaAB+AIsAngBuAI0AmwCHAJwAgQCHAIkAnACOAHUAnwCGAI8AlgCLAI8AjgB6AJkAjACWAJcAcwB4AJgArgCLAJsAjwB0AJ4AdgBlAIMApQB1AIgAnwBpAJAAlQBLAHkAsABLALAAoAB9AKMAbQBtAKQAdwBtAKMApAB2AJ4AogCLAI4AnwCLAJ8AngCaAGgAoQCNAJcAmwCWAI8AlwCKAKsAmQCCAKwAmACdAKwAggCMAJkAqACPAJsAlwCSAK8AnQB4AK4AigBxALAAeQCDALEApQB3AKoAkwCDAJMAsQCeAJ8ApgB3AKQAqgB8ALMAfQCVAJAAsgB8AKIAswCTAKoAsQBsAKIAfACIAIwApwCRAK0AlACIAKcAnwCMAKgApwCAAKkAugCjAH0AtACBAJwAsACBALAAcQCJAJQAuQCJALkAnACnAKYAnwCjALQApACYAKwArgCAALoAkACdALcArACiAKYAtgCeAKYAogCKAK4AtQCKALUAqwB9ALMAtACdAK8AtwCSAJUAsgCSALIArwCRAJoArQCzAKIAtgCaAKEArQCZAKsAqACQALoAsgCkALsAvACkALwAqgCnAKgApgCoALgApgCsALcAwQCvALIAtwCrALgAqACsAMEArgCkALQAuwCuAMAAtQClALEAxwC4AL0ApgCFAKAAvwCFAL8AoQCcALkAsACzALYAvQC0ALMAxgC4AKsAvgCyAMIAtwC3AMIAwwCuAMEAwAC2AKYAvQCpAMgAugCyAMQAxQCyALoAxACyAMUAwgC4AL4AvQCqALwAsQC3AMMAwQC0AMYAuwChAL8ArQC1AMAAqwCwALkAoACUAK0AuQC8ALsAyQCxALwAxwDGALMAvQCrAMAAvgCtAL8AuQC7AMYAyQCgALkAvwC6ANEAxADGAL0AygDIANEAugDJAMYAzgC9AL4AzAC8ANIAxwC8AMkA0gC+AMsAzAC+AMAA0AC+ANAAywC9AMwAygDBAM0A0ADBANAAwADCAM0AwwDFAM8AwgDBAMMAzQDHANIA1QDCAM8AzQDFAMQA0wDFANMAzwDJAM4A0gDMAMsAygDOAMYA1gDNAM8A1ADGAMoA1gDPANMA1wDKAMsA1ADIANkA0QDNANQA0ADKANQA1gDQANQAywDEANEA0wDUANcA1gDUAM8A1wDVANIA2gDXANgA1gDXANMA2ADSAM4A2gDTANEA2QDOANwA2gDZANsA0wDOANYA3ADTANsA2ADYAN0A1gA=","piv":[[0.214,1.933,0.299],[-0.196,1.933,0.289],[0.237,1.933,-0.625],[-0.241,1.933,-0.629]],"eyes":[[0.254,5.44,0.77],[-0.254,5.44,0.77]],"cut":1.933},"zebra":{"d":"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XTf9//ILLjw6CwwMqzptDSwMujwgGkMMEy3KEgEM3jaoAh4MEUC16kQMJTySDvkL7DduBhAMWj1Q/EUMojbU528Msjij51IMIj++6SUMgTGK8kYM7D/UErsMCDf+D4QMDzC561oM5ztZBTYMsjok52IMVjmvA1kM+Dzj/4QMdTcUGFYMGj33A4IMKjpqDwINMTv3FmMMMT1U6AYN/zDfE3YM8Dnt/+sMHzFA7XIMiTAU8ckMgzOo8YYMzjqNASkN7jv+FAMNvTcx8dgMAj0i7sMMHD6Y7LsMjDqp8OUMLTPSEN0MrD086+0MSDyw6f8MTjlQFxkNvzUg8dAMrDqW6BQNPzFaEggNSzUx6kwNtzpREikNKzRcFUMNaTg4EWYNvzS972cNgzU4FVQNQjNn7j4NlDrp7mkNyjRH7GANnzS2EUcN7DZv6moNAjn26lkNJzvG7KUN9TRpE6YN1jee7aMNTDhqFKMN5Tbj7KQNPTj/EhISFBISFPX18BISFPX18PX18PX18PX18BISFPX18PX18PX18PX18PX18BISFNbW0fX18FVVVhISFPX18PX18PX18PX18PX18BISFBISFPX18PX18BISFPX18PHx7BkZG/X18PX18PX18BISFPX18PX18PX18BISFPX18PX18BISFPX18PX18PX18BYWGfX18PX18BISFPX18PX18PX18PX18PX18JqamBISFBISFBISFBISFCwsLfX18BISFPX18PX18BISFPX18PX18PX18BISFPX18BISFBISFJ+fndfX07a2sxISFPX18BISFDIyNPX18PX18BISFBISFLi4tfX18PX18PX18PX18PX18BISFH9/fhISFPX18PX18BISFBISFPX18PX18BISFBISFPX18BISFBISFPX18BISFDMzNfX18PHx7BISFD09PhISFPX18PX18JeXlfX18PX18BISFPX18PX18BISFBISFBISFBwcHvX18BISFBISFBISFBISFBISFBISFBISFPX18BISFPX18PX18BISFRISFPX18PX18BISFBISFPX18PX18PX18PX18BISFBISFPX18CIiJBISFPX18BISFPX18PX18PX18PX18BISFPX18PX18BISFPX18BISFBISFCgoKvX18BISFPX18BISFPX18BISFPX18PX18BISFBISFPX18PX18PX18PX18PX18OHh3PX18PX18PX18BISFBISFPX18D4+P2hoaPX18PX18BISFPX18PX18PX18PX18CsrLBISFBISFRISFPX18BISFBQUF/X17/X18BISFPX18PX18BISFBISFPX18FRUVBISFPX18BISFBISFPX18BISFBISFHZ2dfX18PX18E9PT/X18BISFEBAQRISFCEhI/X18BISFF5eXhISFPX18PX18BsbHfX18BISFPX18BISFPX18PX18PX18PX18BISFPX18PX18PX18EZGR/X18PX18BISFPX18BISFBISFBISFPX18BISFPX18PX18PX18PX18PX18PX18PX18PX18PX18Hl5ePX18PX18FZWVvX18N3d2BISFBISFPX18BUVGNXV0RISFDAwMvX18PX18BISFNHRzfX18BISFBISFBISFPX18PX18LOzsPX18F9fXxISFPX18BISFPX18JmZlxISFPX18PX18BISFBISFPX18BISFIuLihISFBISFBISFPX18PX18BISFPX18PX18BISFPX18BISFIeHhhISFBISFBISFFdXWBISFPX18PX18Lq6t/X18BISFBISFPX18BISFPX18BISFPLy7RISFPX18PX18PX18BISFPX18BISFPX18BMTFRISFPX18PX18BISFGdnZ7e3tO3t6BISFPX18BISFPX18FtbW9fX07y8uBISFPX18PX18PX18GFhYRISFPX18PX18BISFPX18BISFBISFPX18BISFCUlJxISFBISFBISFPX18C4uMBISFNjY1PX18PX18IaGhRISFPX18PX18BISFBISFLy8ufX18BISFPX18PX18PX18PX18BISFBISFBISFODg21BQUfX18BISFPX18BISFBISFPX18BISFPX18BISFBISFPX18PX18PX18PX18PX18PX18BISFPX18PX18BISFPX18BISFPX18PX18BISFPX18BISFPX18BISFF5eXvX18BISFBISFHp6efX18H5+ffX18BISFGFhYRISFPX18PX18PX18BISFPX18PX18PX18BISFPX18BISFPX18BISFPX18BISFPX18PX18BISFBISFBISFPPz7hISFBISFBISFPX18PX18BISFBISFPX18PX18B4eIBISFPX18PX18BISFBISFBISFBISFPX18PX18BISFBISFaioptnZ1fX18PX18KqqqBISFLCwrfX18MLCvxISFPX18PX18MbGw09PTxISFBISFBISFPX18BISFBISFBISFBISFPX18BISFBISFPX18PX18BISFExKSSooKCooKExKSb6+u/X18FFRURISFExKSRISFPX18D8/QBISFBISFPX18PX18PX18BISFPX18PX18BISFPX18PX18PX18BISFCooKC4uLxISFBISFBISFExKSfX18OLi3vX18CooKPX18BISFPX18BISFPX18ExKSfX18ExKSRISFBISFBISFPX18ExKSRISFBcXGfX18BISFBISFLS0sX9/fRISFBISFPX18ExKSRISFPX18JqamPX18PX18PX18PX18BISFBISFPX18PX18PX18BISFPX18BISFPX18CooKExKSUxKSSooKElHRvX18PX18BISFBISFBISFBISFPX18PX18PX18PX18CooKExKSezs5xISFPX18Dk3N0xKSfX18O3t6BISFBISFExKSfX18PX18BISFExKSRISFDk5OxISFL6+u0xKSRISFBISFPX18PX18PX18BISFCwqKhISFBMTFRISFBISFBISFBISFHl5ePX18BISFBISFHBwb/X18BISFCooKPX18PX18BISFBISFExKSSooKBISFBISFPX18ExKSRISFPX18BISFBISFExKSRISFCMjJfX18BISFfX18PX18ExKSSooKBISFPX18PX18PX18PX18Hh4dyooKExKSbGxrhISFPX18ElHRxISFPX18BISFBISFBISFBISFPX18PX18PX18PX18BISFPX18BISFPX18PX18PX18PX18BISFExKSfX18PX18BISFBISFExKSRISFPX18BISFBISFBISFPX18BISFEZEQ0xKSRISFPX18BISFBISFEpKS/X18ExKSRISFPX18BISFFpaWkxKSfX18PX18CooKExKSfX18CooKBISFPX18CooKPX18ExKSenp5UJCQ/X18ExKSSooKExKSSooKPX18CooKPX18ExKSSooKBoaHExKSfX18BISFODg2/X18PX18PX18CUlJ/X18CooKPX18BISFBISFPX18BISFPX18CooKBISFCooKPX18JubmRISFPX18PX18EpIR/X18PX18BISFPX18CooKBISFOrq5fX18PX18BISFExKSfX18EZEQ0xKSRISFBwcHvX18BISFBISFNzc1xISFExKSSooKPX18BISFExKSfX18CooKExKSRoaGvX18ExKSYCAfpGRkBoaGvX18PX18BoaGvX18PX18BISFPX18PX18ExKST89PS0rK/X18BoaGvX18EdFRUdFRBISFBoaGkxKSbi4tfX18CooKBISFBoaGvX18PX18PX18BISFBISFPX18BoaGhISFKampExKSRISFBISFCooKBoaGhISFBoaGhISFBISFExKSRISFEhGRRoaGpubmfX18PX18DU1N/X18PX18CooKPX18BISFCooKBISFPX18ExKSSooKLCwrRoaGhISFDc3OSooKBISFPX18PX18CooKDw6OiooKPX18PX18CooKExKSfX18BoaGvX18BISFBoaGvX18BISFPX18BoaGiooKExKSRISFBISFExKSUxKSRoaGkxKSRoaGvX18PX18BoaGvX18PX18ExKSRISFPX18BoaGkxKSfX18BoaGt/f2vX18CooKBoaGhoaGhISFBoaGhISFBoaGhoaGhISFPX18EpIRxISFPX18CooKPX18BoaGhoaGvX18BoaGkxKSRISFBISFBISFBISFBoaGhISFBoaGhISFCooKBoaGvX18BoaGhoaGhoaGhISFPX18PX18BISFExKSUxKSRISFPX18PX18ExKSUxKSRISFBISFNbW0hISFBISFBISFPX18BISFExKSUxKSfX18BISFBoaGhISFPX18PX18PX18BISFPX18BISFPX18BISFPX18BoaGvX18BISFBoaGo6OjPX18BISFBISFPX18BoaGvX18PX18BoaGvX18Dc3OPX18BISFJubmRISFBISFBISFPX18PX18BISFBISFExKSfX18PX18PX18BISFBISFCsoKRISFO/v6kxKSfX18PX18PX18BoaGiooKIODgUxKSRISFBISFBISFPX18BISFPX18BoaGhISFPX18PX18BISFBISFPX18BISFPX18BISFPX18PX18BISFB0dHxoaGvX18PX18PX18BoaGvX18PX18CooKBISFBISFBoaGhISFExKSRoaGhISFBYWGBISFPX18BoaGvX18CooKExKSRISFPX18BISFBISFBISFPX18O/v6hISFBISFBISFBoaGo6OjPX18BISFExKSRISFBISFPX18PX18PX18CooKPX18BoaGhoaGvX18BISFBISFJOTkvX18CooKBoaGhISFBoaGhoaGhISFExKSSooKPX18NnZ1RoaGvX18BoaGhoaGhoaGvX18Dg4OhISFPX18BoaGkFBQhISFPX18PX18PX18PX18PX18PX18PX18PX18BoaGhoaGhISFPX18BISFBISFPX18BISFPX18PX18BISFBISFPX18PX18PX18PX18PX18PX18NjY1NnZ1fX18PX18PX18PX18BoaGvX18EFBQoyMi0xKSRoaGhISFPX18EpIR/X18PX18ExKSUxKSfX18BoaGhISFBISFPX18BoaGhISFBoaGhISFPX18PX18BISFBISFBISFPX18PX18PX18CYmKExKSRoaGhISFPX18BISFBoaGvX18BoaGvX18PX18PX18PX18BoaGhoaGhoaGiAgIhoaGhoaGhISFExKSRoaGhoaGhoaGhoaGhoaGhISFEpHR0xKSSooKExKSfX18BoaGhoaGkxKSSooKPX18JeXlfX18PX18CooKPX18BoaGs/PyxISFBoaGhoaGkxKSRISFBoaGvX18BoaGkxKSfX18ExKSUxKSRISFExKSRISFBoaGhoaGkxKSRISFBISFPX18ExKSUxKSfX18BoaGhoaGhISFPX18PX18BoaGhoaGhoaGhoaGhoaGhISFBoaGvX18PX18ExKSfX18BoaGvX18BISFBoaGhoaGhISFBoaGhISFBoaGiooKPX18M/Py0xKSRoaGvX18BISFBISFPX18BoaGhISFBoaGhoaGvDw6xoaGhoaGhoaGvX18BoaGhISFBYWGBISFBISFBISFBISFBoaGvX18PX18BISFC0tLxoaGkxKSRoaGhoaGhoaGhoaGhoaGhoaGvX18BoaGhoaGvX18ExKSfX18PX18IiIh/X18BISFBISFBISFPX18BoaGhoaGhISFExKSRISFPX18BoaGvX18ExKSRISFBoaGhoaGhoaGhoaGvX18CooKPX18PX18BoaGkxKSfX18PX18CcnKfX18PX18PX18BoaGo6OjBoaGvX18BISFPX18PX18BISFExKSfX18BISFBISFExKSRoaGiooKPX18ExKSfX18CooKBoaGhISFBISFPX18CooKBoaGhoaGhoaGvX18PX18ExKSRoaGiooKCooKBoaGhoaGvX18EhGRfX18PX18PX18O3t6BISFExKSRISFBISFPX18PX18PX18OPj3hISFExKSfX18PX18BoaGvX18ExKSRISFPX18BoaGhISFExKSfX18PX18F9fX/X18PX18PX18BISFBISFPX18BoaGhISFBISFBISFBoaGhISFPX18PX18PX18PX18PX18PX18PX18BoaGhISFBISFBISFPX18PX18BISFPX18BISFPX18BISFPX18PX18PX18PX18BISFBoaGvX18PX18BISFBISFBISFBISFBISFBoaGiooKPX18BISFPX18BISFBISFPX18PX18D4+P5WVk0xKSfX18BISFPX18BISFBISFPX18BISFExKSfX18PX18PX18PX18PX18BMTFvX18KCgnkxKSRISFPX18GNjYxoaGhoaGhISFBISFExKSfX18PX18ExKSRISFBISFBISFBISFExKSSooKBoaGvX18BISFBoaGhoaGvX18PX18BISFPX18BISFBoaGiooKBoaGmdnZ+Pj3/X18PX18PX18BoaGhISFNPTzxISFExKSRISFPX18Obm4RISFPX18BISFBISFBoaGvX18PX18PX18PX18PX18Dc3OPX18PX18BISFPX18BoaGvX18PX18CooKBISFBISFBoaGhISFBISFBISFCooKPX18PX18ElJShISFPX18BISFBISFExKSRISFPX18BoaGvX18BoaGhISFPX18ExJSRoaGhISFExKSRISFPX18PX18PX18BISFBoaGhISFBISFPX18PX18BoaGqKin+3t6SooKEhFRRoaGhISFBISFBISFBISFBoaGvX18ExKSfX18BoaGhoaGhoaGhoaGtnZ1UxKSfX18PX18BoaGvHx7BoaGhoaGvX18BISFExKSUxKST8/QPX18PX18CooKPX18PX18BISFPX18BoaGkxKSfX18BISFBoaGhISFPX18BMTFUxKSfX18PX18BISFBISFBoaGvX18BISFBISFPX18BoaGvX18BoaGhISFBoaGvX18ExKSSooKExKSfX18CooKCwqKkxKSRoaGkxJSRoaGvX18CooKExKSRISFBoaGhISFBISFBoaGhISFBoaGiooKPX18BISFPX18ExKSfX18BISFPX18PX18PX18ExKSe7u6fX18CooKPX18BISFGBgYPX18CooKPX18BISFPX18PX18ExKSRISFCooKBISFBoaGhISFBISFDY0NBoaGhISFBISFPX18CooKBISFExKSSooKBISFCooKPX18PX18CooKPX18CooKEpIR/X18BISFBISFPX18BISFCooKBoaGsnJxvX18PX18BISFBoaGvX18BoaGiooKCooKPX18BoaGhoaGiooKCooKBISFPX18BISFBISFPX18BISFH5+fTEvLyooKExKSfX18PX18BISFBISFBISFBISFPX18BISFBISFExKSfX18BISFPX18PX18BISFPX18BISFPX18CwqKvT07/X18BISFPX18BISFBISFPX18EA+PRISFPX18CsoKS0qK/X18PX18ExKSUxKSSooKBISFCooKBISFBISFBISFM7OyiooKBISFPX18ExKSWhoZ/X18BISFPX18BISFBISFBUVGPX18BISFPX18BISFPX18PX18PX18PX18BISFBISFPX18PX18ExKSUxKSRISFPX18ExKSfX18BISFPX18PX18BISFCooKBISFPX18BISFBISFPX18PX18PX18K6uq/X18BISFBISFPX18CooKPX18CooKPX18BISFPX18PX18PX18ExKSfX18BISFBISFBISFCooKPT07/X18BISFBISFPPz7vX18IKCgfX18D07OhUVFxISFCooKCooKPX18ExKSfX18BISFPX18PX18PX18BISFExJSfX18PX18BISFBISFBISFBwcHxISFExKSUxKSfX18PX18BISFBISFPX18PX18ExKSVpaWvX18NfX0/X18BISFBISFExKSfX18PX18EVFRvX18ExKSRISFBISFBISFBISFBISFPX18BISFBISFPX18PX18BISFBISFPX18PX18BISFBISFPX18BISFCooKBISFPX18BISFPX18ExKSfX18BISFPX18BISFPX18PX18PX18BISFExKSfX18BISFPX18BISFBISFExKSaamo/X18BISFBISFPX18BISFBISFBISFBISFExKSRISFPX18BISFBISFPX18PX18BISFPX18ExKSfX18BISFPX18BISFBISFFZWVxISFPX18CooKPX18ExKSRISFBISFPX18BISFPX18BQUFvX18PX18PX18E5OTvX18BISFBISFBISFBISFPX18BISFPX18IuLivX18CooKBISFExKSfX18PX18BISFCooKBISFPX18BISFPX18ExKSfX18PX18BQUF/X18BISFBISFMfHw/X18PX18PX18BISFPX18BISFBwcH/X18PX18PX18BISFPX18PX18BISFPX18BISFPX18ExKSRISFN3d2CooKPX18BISFPX18BISFBISFPX18PX18Do6O+Pj3xISFPX18BISFBISFBISFPX18PX18PX18PX18PX18BISFPX18PX18BISFBISFJSUkhISFBISFBISFL6+uvX18BISFFZWVvX18PX18BISFBISFBISFHh4dxISFC0tLxISFCUlJ6mppxISFBISFExMTPX18PX18PX18CwsLbq6t/X18BISFBISFBISFPX18FdXV/X18BISFBISFPX18BISFPX18PX18PX18PX18PX18PX18BISFPX18BISFBISFPX18PX18IuLivX18PX18PX18PX18DIyM/X18BISFBISFL+/vBISFPX18PX18PPz7hISFPX18FFRUfX18PX18BISFPX18NfX0/X18PX18BISFBISFPX18PLy7fX18BISFPX18BISFBISFBISFPX18PX18MPDwPX18PX18BISFBISFBISFLCwrfX18BISFBISFPX18PX18BISFPX18BUVF/X18EJCQ/X18PX18PX18PX18BISFPX18JCQjhISFBISFPX18Le3tBISFIODgvX18BISFPX18PX18BISFBISFBISFPX18BMTFRISFPX18PX18PX18PX18PX18PX18BISFODg3PX18BISFBISFERERfX18PX18PX18PX18PX18DExMycnKRISFBISFBISFBISFBISFLOzsRISFPX18BISFJ+fnBISFBISFBYWGPX18BISFPX18BUVFxISFBISFImJhy8vMR4eIPX18BISFPX18PX18PX18PX18PX18PX18CkpK4CAfxISFPX18PX18BISFPX18BISFPX18PX18PX18BISFPX18PX18BISFPX18PX18BISFIyMihISFPX18PX18PX18BISFPX18PX18PX18BISFPX18PT07/X18BISFBISFPX18MjIxfX18PX18BISFBISFPX18BISFPX18BISFPX18BMTFvX18PX18PX18PX18BISFPX18PX18PX18BISFFdXWPX18BISFBISFBISFBISFPX18BISFC4uLxISFPX18PX18BISFPX18PX18PX18BISFBISFPX18BISFBUVGBISFBISFBISFPX18PX18BISFPX18PX18PX18BISFBISFPX18PX18PX18BISFBISFBISFBISFPX18PX18BISFPX18PX18PX18BISFBISFPX18BISFPX18BISFMPDwPX18BISFMrKxxISFPX18PX18BISFPX18BISFPX18PX18BISFBISFBISFPX18BISFPX18PX18BISFBISFPX18PX18PX18BISFBISFPX18PX18BISFBISFGtravX18BISFBISFPX18PX18BISFBISFBISFBISFNzc1/X18PX18BISFBISFBISFBISFBISFPX18BISFBISFPX18PX18BISFBISFBISFPX18PX18LW1svX18BISFJycmhISFPX18PX18PX18BISFBISFDQ0NvX18PX18PX18PX18PX18PX18PX18PX18PX18BISFPX18BISFBISFPX18PX18PX18PX18BISFPX18PX18PX18BISFPX18BISFEdHRxISFBISFBISFPX18PX18PX18PX18PX18PX18BISFBISFLe3tBISFNDQzPX18BISFPX18PX18PX18BISFBISFPX18PX18PX18BISFPX18BISFPX18BISFPX18K2tqvX18PX18PX18PX18PX18PX18PX18BISFPX18BISFAAAAwABAAAAAgAEAAAABAADAAAACAACAAcABQAGAAcABgALAAEADgAAAAUABwAKAAYABQANAAYADQAJAAQADAADAAcACwAPAAAADgAIAA4AAQASAAsABgAQAAoABwARAAQAAgATAAUACgAUAAcADwARAAYACQAQAAUAFAAVAAUAFQANAA4AGQAIAAkADQAWABIAGAAOAAIACAAXABMAAgAbAAgAHwAXAA8ACwAcAAgAGQAfAAwAGgAjAAIAFwAbAAoAHgAUAAoAEQAeAAQAHQAMAAsAEAAhAAwAHQAaAAEAAwAgAAEAIAASABEADwAnABUAIgANABUAJQAiAA0AIgAWAAkAKAAQAAkAKQAoABAAKAAhAAkAFgApAAMADAAgAA8AHAAqAAsAIQArAAsAKwAcABgAEgAsAA8AKgAnABEAJwAeABQAHgAmAAQAEwAkAAQAJAAtAAQALQAdABMAGwAkAAwANgAgABQAJgAvABUAQwAlABcAMwAbABIAIAAwAB4ALgA0AB4ANAAmACcAKgA+ABUAFAAvABwAMQAqABgANQAOAB0APAAaABYAIgAyABYAMgApABwAOwAxABoAPAAjAAwAIwA2ABUALwBDABwAKwA7ABgALAA9ACAASgAwABgAPQA1ACIAJQA/ADIAIgBUADMASwAbAB4AJwAuACsATgA7ABsAUQAkACAANgBKACEAKABFACIAPwBUABkADgBMACEARAArABsASwBRACYAVgAvABcAHwAzACEARQBEADcAOgA5ADcAOQA4AA4ANQBMABkASQAfADoANwBCADcAOABAABIAMAAsADkAQQA4ABkATABJADgASABAAEIANwBGACUAWQA/ADcAQABGADgAQQBIADkAOgBHAC8AYQBDADYAVQBKACkAMgBPACMAPABSACYANABWADEAYwAqACUAQwBZAC8AVgBhADoAQgBNACsARABOAC0AWwAdADoATQBTAEYAQABQAEcAOgBTAEIARgBXAB0AZAA8AC0AJABaAEEAXABIAEgAYABAAEcAWAA5AEAAYABlAEAAZQBQACwAMABfADwAZAB1ACQAUQBaAE4AegA7AEEAOQBcAB8ASQBdAEsAMwBsADIAVABvAEQAbgBOADwAdQBSAEcAUwBmADkAXgBcAEkATABeAEcAZgBYACMAUgBrAEIAVwBNADUAaABMAEYAZwBXACMAawA2AEMAcABZAGEAcABDACwAXwA9AF8AMABpAB8AXQAzADsAgQAxADkAWABeADEAgQBjAEYAUAByAFsAZAAdAC0AWgBbAGIARQAoAFAAdgBqAF4ATABcAFAAZQB2AF4AWABJAE8AMgB4AFYAcwBhAFMATQB7AD8AWQCJAFQAPwB9AFcAfABNAEkAWABdAFcAZwB/AEQARQBuADUAcQBoADIAbwB4AD0AXwBxAD0AcQA1AFQAfQBvAE0AfAB7AE4AbgB6AHIAZwBGAEoAVQCCAGAAfgBlAFIAdQCEACcAeQAuAFUANgBrADAASgBpACcAPgB5AFcAfwB8ADQAkgBWACgAKQB3AEwAaABcAEgAdABgAEgAXAB0AFAAagByAHEAXwCFAFoAiwBbAGsAUgCGAD4AKgCDAF0AhwAzAEsAjwBRACgAdwBiAD4AgAB5AFkAogCJACoAYwCDACkATwB3ADsAegCBAF0AWACIAF0AiACHAFMAewCWAFMAlgBmAGUAfgCUAFoAUQCLAC4AeQBtAC4AbQA0AD8AiQB9AFUAawCuAHsAfAClAHsApQCkAD4AgwCAAFwAkwB0AFgAZgCIAGkASgCOAGAAdACqAIUAowBxAHwApwClAFkAcAChADMAhwBsAHAAYQCbAGMAmACDAFwAaACTAEUAYgCfAEUAnwCaAIAAgwBnAGcAcgBqAFEAnACLAEUAlQBuAGcAagCAAGcAmAB/AGAApgB+AGEAcwCyAEUAmgCVAHsApACWAHAAmwChAHwAfwCnAIwAjQCKAHcATwCpAFkAoQCiAFsAngBkAEoAggCOAFUArgCCAIwAigCZAGcAgwCYAI0AkACKAGEAsgCbAHkAgACgAIoAkACXAGoAoACAAIwAmQCdAIoAlwCRAIkAxwB9AGAAqgCmAHEAowBoAG4AuAB6AGkArwBfAIkAogDXAF8ArwCFAGMAgQCYAJkAigCwAG8AuQB4AEsAbACPAH0AuQBvAFEAjwDDAJEAqwCKAE8AeACpAHQAkwCqAJcAkACsAFEAwwCcAG4AlQC8AFsAtACeAIoAqwCwAI0AqACtAI0ArQCQAGgAowC1AJYAiABmAI0AjACoAHYAZQCUAI4AggC3AI4AtwCzAG4AvAC4AFIAhADGAIwAnQC7AGIAdwDAAKoAyQCmAJEAsQCrAJEAlwCxAFsAiwC0AHcAyADAAJMAaAC1AJMAtQC9AHYAtgBqAHYAlAC2AHUAvwDFAIEAegDNAH8AmADEAKsAvgCwAKwAkADBAGoAtgCgAGIAwACfAFYA0ABzAIkA1wDHALEAlwC6AHUAxQCEAKUApwDOAGsAhgDWAHoAuADaAJAArQDMAGQA0gB1AFYAkgDQAIwAuwCoAFIA1QCGAJkAywCdAH8AxACnAIgAygCHAJsAsgDpAJ4A0gBkAKoAkwDJAI8A5ADCAIIA0QC3AFIAxgDVAI8AwgDDADQAbQCSAH4ApgCUAGkAjgDPAHcAqQDIAKQApQDYAKQA4QCWAJUA2wC8AIIArgDRAJkAsADLAJMAvQDJAI4AswDPAKkA1ADfAJcArAC6AH0A5wC5AIcAygBsAHUA0gC/AHoA2gDNAMcA4AB9AKwAwQDeAGkAzwCvAJ0A0wC7AHgA1ACpAHMA9ACyAKcA+wDOALUAowDZAK0AqAD9AMQAmADjAJQA3QC2AI8AbADkAJsA8wChAHkAoADiAH0A4ADnAHMA8QD0AJQApgDwAK8A3ACFAMkA7ACmAJQA8ADdAJ8A6ACaALkA5wD+ALoA8gCxAJUAmgDtAJUA7QDbAGsA7gCuAGsA1gDuAG0A+gCSAIEAzQDqAJYA9wCIALsA5gCoAJgAgQDjAMQA4wCnAKYA7ADwAJYA4QD3AJ0AywDTAKgA5gDlALIA9AAEAbIABAHpAIUA3ACjANEArgAaAaEA8wCiAMcA1wDgAKMA3ADZAMsA/ADTAJAAzADBAIgA9wDKANUAxgADAaAAtgAFAaAABQHiAL4AqwABAcgAqQDfALgAvAAKAW0AeQD6ANEA+AC3AKsAsQABAbUA7wC9AIQAxQAVAZoA6ADtAKUAzgDYAJwAwwD2AK4A7gAaAeEApADYAN0ABQG2APAAAgHdAMkADgHsAMEA6wDeAKwA+QC6AOEA2AAoAWwAygDkAKcA4wD7AIQAFQHGAIEA6gDjAHgAuQDUAIYA1QDWAKwA3gD5AJIA+gDQAL8AGQHFAM8AswAAAbgACgEWAbgAFgHaANsAIQG8AL4AIgGwALAAIgHLAKgA5QD9AMsAIgH8ALoABgHyALUA2QDvAMEACwHrANMADwG7AK0ADQHMAHMA0ADxAK0A/QANAeYAuwAPAb0ADgHJAOwAAgHwAMYAFQE8Ad8A1AAcAd0AAgH/AM0AFAHqALwAIQEKAZsA6QDzANwAFwHZAPMAMgGiAMIA5AD1ANkALAHvALkANgHUAL0A7wAnAb0AJwEOAQgBCQEHAQcBCQEMAboA+QAGAa8AzwAqAa8AKgEgAcwACwHBAK8AIAHcAAcBDAEQAc4A+wASAbkA/gA2AeIABQEuAcMAwgA0AcMANAH2AM4AEgErAc4AKwHYANcAogAyAd0A/wAFAeEAKAH3AAcBGwEIAewAPgECAQgBGwEdAQgBEwEJAQgBEQETAQcBEAEkAQcBJAEjAQkBGAEMAQkBEwEYAXkA4gA9AXkAPQH6AAgBHQERAe0ATwHbAN8AHAE1AQcBIwEbAZ4AHwHSAA0BNwHMABMBEQEpAQEBSgG+ANQAHgEcAdYATQHuAPMA6QBTAc0A2gBVAdEASAH4ABMBJgEYAdIAQwG/AOIALgE9AeAAOwHnAMIA9QBFAQwBMQEQAcwANwELARoBSAHRANIAHwFDAcYAPAEDAQYB+QBaAb8AQwEZAbcAPwGzANgAKwFtAdgAbQEoAeMA6gBEAdUAJQHWABgBMwEMAQQB9ABUAcgA3wA1AbcA+AAtAdsATwEhAesAQgHeAO4ATQEaASQBEAEvAfgASAFSAd4AOQH5AAABswA/AdkAQAEsARsBIwE4ARgBJgE6AfIABgFeAcUAGQFGAeQAygBXAdQANgEeAeYAMAHlANcAbwHgABMBKQEmARgBOgEzAc8AAAEqASkBEQFHASQBQQEjASQBLwFBAQ4BWAHsACEBWwEKARsBSwEdAeYADwEwAfgAUgEtAQMBPAFiAeMARAH7ANwAIAEXAc0AVQEUAf0AWQENATYB/gBJAREBHQFRAdcAMgFvAe8AZAEnAewAWAE+AQUB/wAuAQ4BJwFYAfEAagH0AAIBPgFwAcUARgEVAcoA9wBcAR0BVgFRAR0BSwFWARUBaAE8AdUAAwElAf0A5QCJAToBUAEzASIBjAH8ALEA8gABAbcALQE/ARABTAEvARsBOAFLAREBUQFHAS8BTAFOAeQAVwH1AAwBMwExAUIBYQHeAOcAOwGRARABMQFMASIBegGMAS8BZQFBAUcBZgEpAQoBWwEWASgBeQH3ACMBYwE4AeAAbwF9AdYAJQFpAS8BTgFlATYBeAEeASEBTwGGAUoBAQGcASMBQQFdASMBXQFjAdoAFgFVASIBvgBKASIBSgG2ASIBtgF6Ae8ALAFkAdkAFwFAAToBJgFfASkBZgFyASkBcgEmAcIARQE0ASYBbAFfAUcBUQFrAUcBawF/AfwAcwHTANYAaQFuAf0AiQFZATUBHAGQAecAkQH+AOkAggFTAfEAcQFqAcoAXAFXAdMAfAEPAfEA0ACAAfEAgAFxASYBcgFsAfcAeQFcAUEBZQGFARkBdAFGAScBZAGIAfsARAESAWYBRwF/AUUBiwE0AekABAGCAUEBhQFdASgBbQF5AeAAfQE7AfQAagFUAfIAZwEBAToBewFQAf8AgwEuAeoAFAFEAfMAUwGtAfMArQEyAUsBjQFWAUQBFAGYAS0BUgGUAQMBnwElAS4BgwE9AVEBVgFrAVYBdwFrAQABhAEqAeUAMAGjAVIBSAGnATgBYwF2ATgBdgGNATgBjQFLAf4AkQFJAQABPwGEATUBkAFgAU0BugEaAesACwFCATkB3gB1ARIBRAGgATcBfgELAdYAbgFNASEBhgFbATYBngF4AfUAVwFFATEBMwGHAWMBXQGPARUBRgFoAVABgQEzAWUBTgGZARwBeAGQATEBhwFMAT4BtQFwATYBSQGeAU4BTAGOAVkBkgENAQIBcAH/AA0BkgGVAT8BLQGhAUwBhwGOAWABkAGpAWMBjwGxAQ0BlQE3AScBiAFYATcBlQF+AT0BgwH6AFsBrwEWATMBlwGHAUMBdAEZAfoAgAHQABoBugFIAQsBfgGdARwBHgF4AVQBwgEEAWwBlgFfATIBrQG5AU8BmgGGARcBpAFAAQEBZwGcAToBXwF7AVYBjQF3AS0BlAGhAU4BjgGiAQYBWgFeAYEBUAGTAUABqgEsAU4BogGZAVABewGTASABKgEXAUYBvwFoATsBfQHIAYEBkwGKARIB0QErAYEBigGXAWUBsgGFASwBswFkAQQBwgGCAf8AcAGDARIBoAHRAUUBVwGwAQsBnQFCAaEBhAE/Ad4AYQF1AWQBswGIAYoBpgGXATMBgQGXAXcBtAFrAfIAXgFnAWwBcgGWAW0BKwG4AWMBsQF2AW0B1gF5AVsBhgHjAVsB4wGvAVgBygE+AV8BrgGsARQBVQG8AUoBnAG2ATQBiwGbAYcBxQGOAT4BygG1AYoBqwGoAYoBqAGmAVMBggGtATIBuQFvARcBKgGkAVwBtwFXAdMAcwF8AVIB3gGUAUkBwQGeAXQBzgG9AUABpAHGASsB0QG4AV8BrAF7ASUBnwFpAZMBewHAAZMBqwGKATsByAGRAWsBtAGlAY4B0wGiAVgBiAG+AfoAgwGAAV8BlgHZAXQBvQFGAYgBswHiAUIBnQFhAUMBzgF0AZcBzQGHAZABuwGpAXUBwwE5AVIBpwHeAYQBzAEqAWUBmQGyARYB5QFVARYBrwHlAZkBogHYAfwAjAFzAXcBjQHgAXYByQGNARQBvAGYAUgBEQKnAZMB1QGrAXEB9AFqAXgB6wGQAV0BhQGPAZcBpgHNATkBxwH5ACoBxAGkASwBqgHzASwB8wGzAWIBPAH/ASoBzAHEAfkAxwFaAUABxgHUAZMBwAHVAV8B2QHtAY8BywGxAXcB4AG0AZUB3wF+AeUAowGJAW0BuAHWAYMBcAGAAWsBpQF/ATkBwwHHAYABBAJxAaoBQAHUAYcB8AHFAY0B5gHgAZIB2gGVAaQBxAHPAY4BxQHTAZUB2gHfAY8B0AHLAbcBsAFXAZYBcgHbAY0ByQHmAY8BhQHQAckBdgHSAXABtQH1AaQBzwHGAW8BLgJ9AWoBCgJUAYsB5wGbAasB1wGoAboBDQJIAVgBvgHKATwBaAEbApQB3gH6AX0BLgLIAaIB0wH2AaIB9gHYAVwBeQEJAlwBCQK3AcwB3AHEAQMBYgGfAbEBywH5AXYBsQHSAbQBBQKlAYkBkgFZAUUB4QGLAaYBqAHoAVQBCgLCAdQB7gGqAXIBZgHbAasBEALXAYcBzQHwAX4B8QGdAawBrgHsAaEBlAH6AaYB6AHNAV8B7QGuAUYBvQG/AU0BbgEHAtABhQHqAYABcAEBAmEBnQEVAoABAQIEAsIB8gGCAdYBCQJ5AWEB7wF1AWoB9AEcAjwBGwL/AWoBHAIKAtAB3QHLAZkB2AH3Aa0BMgK5AcQB3AHpAYwBegErAsQB6QHdAUgBDQIRAtAB5AHdAXAB9QEAAt0B5AHEAWgBvwE4AkkBMALBAYIB8gEfAt0B+AHLAWYBfwH8AWYB/AHbAcQB5AHPAYUBsgHqAdAB6gHkAd0B6QH4AUkBkQEsAswBAgLcAQ8BfAEWAg8BFgIwAewBGgKsAUQBmAGgAUUBsAHhAcwBhAECAogB4gG+Ac4BHgK9AasBCwIQAr8BvQEmAtQBJwLuAawBGgIOAhUCFwJhAX4B3wHxAXABAAIBAqgBEwLoAcMBDwLHAdMBxQFzAc0B6AEgApoBIgKGAZAB6wG7AdsBKgKWAagB1wETAn8BpQEdAuwBrgEIArYBnAE3AsUB8AEWAoIBHwKtAawBDgJ7AcABewEOAssB+AH5AWkBUAJuAU0BBwK6AecBJAIMAs8B5AEYApkB9wEhAqsB1QELAs8BGALGAfsB/gH9AfsBAwL+AesBeAFEAnUB7wHDAXEBBAL0AWEBFwLvAfsB/QEUAqcBEQI6AnoBtgEtAtwBAgLpAYYBIgLjAbIBmQEhAsABEgLVAbQBOQIFAsABDgISAuQB6gEYAosB4QHnAf4BAwIZAm8BuQEuAp0B8QEVArQB4AE5At4BpwH6AQkCQAK3AcUBFgJzAYQBKAICAr0BHgIzAr0BMwImAn8BHQL8AaUBMQIdAtMBcwH2AcIBOwLyAbABtwEpAsYBJwLUAVUB5QG8AbEBNALSAQMC+wEjAqoB7gHzAaABmAFTAvkBNAKxATABBgKjAYQBoQEoAmcBXgFDAvgBPwL5AYwBKwJzAcYBGAInAp8BXQJpAW4BUAKCAm4BggIHAhMCPQLoAWgBOAI8Ap8BYgFhAq8B4wFoAscBDwIvAskBbALmAQMCJQIZAngBngFEAuoBsgEYAvsBFAIjAukBAgL4ATABFgIGAu8BNgLDAaMBPgKJAVoBawJeARkCJQI1AtkBXgLtAf4BSgL9AdgBQgL3AYkBPgKSAboBBwKHAqUBBQIxAt8BTwLxAdgB9gFCAnMBTQL2AZwBZwE3ArUBygFOAkkBewIwAs0BIALwAQ4CVAISAscBLwJaAeYBbgLgAQ4CGgJFAnoBLQIrArcBTAIpAvwBHQIUArIBIQJXAhkCSQL+ARkCSAJJAloBLwJrAmIB/wFhAgYCFgLwAfQBbwIcAgQCAQJnArcBQAJMAt8B2gFPAhQC/QH8AQQCcQL0AcIBCgJtAuUBrwFoAgoCHAJtAvUBjwKAAvABIAJmAuYBbAJuAmgBPAIbAhgCsgFLAgMCRgIlAmkBXQJQAgQCZwJxAiECdAJXArMBZQLiAQ4CRQJUAuEBUgLnAbYBNwItAtsB/AFVArkBMgKBArkBgQIuAmcBQwI3AsgBpgKRAdsBVQIqAuABbgI5AgECAAJnArMB8wGMAjMCHgJcAuEBsAEpAq0BHwIyAuIBYgK+AbIBVwJLAuIBZQJiAgsC1QFRAp4BagJEAv4BRwJKAvUBgAIAAh0CWgIUAuMBmwJoAqEB+gFyAicCGAJLAvcBdAIhAvoBpwGRAgMCIwJkAtUBEgJRArsB6wFBAqEBcgIoAgICWQL4AZIBPgLaAR0CMQJaAucBdQIkAvEBXwIVAnwBcwEWAiMCFAJWAvgBWQI/AhUCXwIXAiYCMwKGAgUCOQJ8AhQCWgJWAgACgAJnAgkC1gFAApYBWwLZAecBUgJ1Ar4BkwLKAfUBtQGPAkkCaQL+Af0BSgL8Ae8BWAI2AvMB7gGKAisCLQJ5AvwBSgJVAr8BJgI4AicCfwLuAdIBbALJATMCXAKGApEBpgIsAtYBuAHIAhMCiwI9AvABZgIGAhoCYwJFApgBvAFTAsEBagKeARkCcAJIAgMCZAJ+AqMBegI+AugBPQIgAu4BfwKKAvIBOwIfAggCrgFzAvYBTQKFAjQC+QE/AroBhwINAu8BFwJ2Au8BdgJYAqABkALRAWUCswGMAioCVQKEAhACmgLXAV4BawJDAiMCVgKIAhkCNQJwAgICKAJZAqMBBgJ6AhMCdwKLAiUCYAI1AuwBCAIaAvYBhQJCAgYCZgJ6AjYCfQLDAT8CWQKSAtoBPgKOAtoBjgJPAv4BaQJHAuMBIgKbAggCYwIaAiMCiAJkAjkCbgKrAvMBigKMAhMC1wF3AqABUwKQAusBoAJBAgUCtQIxAvEBTwJfAvcBogJ0AsIBbQI7Ag0CmQIRAmcCxQJxAp8BYQJdAsgBLgLGAkkBLAJ7AhcCXwJ2AkgCnAJJAiUCgwJgAvQBcQJvAkgCcAKVAjYCWAKJAtEBqAK4AcEBMAKeAgUCfAK1AsoBkwJOAkUCYwKyAsEBngJqAhECmQI6AioCWwKWAa4B7QFzArUBTgKPAsgBxgKmAj4CegKOAj0CpQIgAsMBfQIPAigCcgKkAiQCdQKYAjUCjQKUApECpwHVAiUCRgKDAicCSwJ/ArgBqALIAqcBOgLVAjYCiQJ9AnMBKwKWAlwCHgKXAi0CvAJ5AgMCfgJGAtIBowJsAi0CNwK8AtcBmgJ3AkgClQKcAm0CHAKtAg0ChwLsAtEBkAKoAg8CfQKfAvoBsQJyAjUClAJwAkQCoALrAfcBQgKiAj0CiwKlAj8CrwI0AnAClAKhAtYByAJAAjkCqwJ8AggCcwJjAmoCrgKzAmoCswJEAm0CtgI7AmkCnQJHAoUCvgJCAlMCvAHxAmACwgI1AjUCwgKNAokCrAJ9Aj8CkgKvAjsCtgLAAm4CqgKrAg8CnwIvAmsCLwK4AlkCKAKkAjECtQJaAnMBlgJNAkMCawK9AioChAJbAlkCpALKAvoBkQKxAlIC4QGpAk8CjgJ2AksCVwLEAkICvgKiAkQCswKgAkcCzgJKAkcCnQLOAlgCdgJmAnoCZgKOAokCWAKnAk0ClgKFAk8CdgJfAmgCmwLHAlwClwKGAjQCrwKjAmkCSQKdAjsCwAIfAo4CZgJ2AmYCIALNAmQCwQJ+AtIBNAKjAm4CbAKqAr4BYgKTAmsCuAK9AloC2QJWAloCtQLQAhACCwKwAhACsAKaAjcCwwK8Am8C3AIcAmYCpwJYAkUCsgJUAjgCJgLbApwClQLRAuEBKQK/AuEBvwKpAmoCngKuAlQCsgISAkECoAK7AiICeAKbAi8CnwK4AmMCtwKyAoAC7QJnAg0C7AKZAiACpQLhAmACgwK5AksCxALWAnECxQJvAlICqQJ1AnQCogLMAksC1gJ/AhICsgJRAnMC7QG6AhwC3AKtAnACoQKVAn8C1gLPAlcCdALMAjcCQwLDAkoCzgJVAh8C8gIyAoMClAK0AoMCRgKUAnMCugJjAgsCUQKwAkMCvQLDAk4CAgOPAl0C7gJQAogC0gJkAkYC1AKUAn0CrAKfAm0C/gK2AgcCggLvAgcC7wKHAoACjwLoAokCpwKsAnUC4wKYAoMCtAK5Am0CrQL+Ao0CwgLfAmAC3QLCApgC0wLLAnkClgIrAo0C1wKUAnICsQKkApQC1wK0AowCBQMUA3UCqQLjAiAC4QLNAkkCnALeAloC0ALZAlkCygKSAikCTAK/AoYClwLqAkYCfgLlApgC4wLTAngC6wKbAlcCzALEAsgC9AJAAssC0wLYAmMCugK3AiwCpgJOA2YCzQKnAmICLgOTArkC5wJgAn8CzwKKAmQC0gLBApEC1QIPA7UCfAKrAmUCjAIgA0kC4gKdArMC+wKgAiYChgLbAo0C3wLXAo8CJwPoApsC6wLmAmUCIANiAu0BXgK6ApsC5gLHAjoCmQIGA94C8AJJAp0CyQIVA6oCbAIjA5UCoQL/AosCCQOlAlECsgL8Ap8CrALpAmgCCAPlAYwCigIFA6AC+wK7AlUCzgKEAoAC6ALtApwC0QLgArwCwwL1AosCdwIJA0YC+QLUAhsCPAI8A6EClALkAuUBCAO8AVYCDQOIAncCmgILA1YC2QINA6cC8wKsAp0CFQPOAp0C4gL3ApQC1ALkAroCXgK3ArwC9QJ5AmwC+gIjA5oCAwMLA70C+ALDApcC2ALqAuQC/wKhAmEC/wEXA54CMAImA3sCLAJiA9MC/QLYAp8C6QK4AtkBWwJeAqwC8wLpAv8BGwLaAvICMwMyAswCogISA7gC6QL4AooCzwL2AsoCpAIRA04CkwI/A7gC+AK9Am8CxQJFA5oCsAIDA/8B2gIXA5ECDwMkA0kC8ALiAi4CgQJkAy4CZAPGAuECpQJSA9MC4wL9AlECDgOwAjoCBgPVAh8CwALyAuoC2AIAA90CYAIKA1MC8QKQAuoCAAOGArQC1wLUAqICvgIpA5ECJAOxAsgCOwOHAzICMwOBAtEClQIMA6QCsQIRA4wCFAMgA5UC/wIMA8YChgOmAswCEgPEAoUCEwO+AooC9gIFA4UClgITA3cCEAMJA4ICKAPvArwBCAPxAlAC7gI5A/cCBAOdAqcCzQLzArQC1AK5ArICtwL8ArsC+wI+A48CAgMnA+UC+QJGAp0CBAPJAtICNQPBApAC8QJcA5YCGAMTA4ICUAI5A4ICOQMoA0AC9AJMAtgC/QIAA5ACXAOoAmwCowL6Aq0C3AJWA7cCXgL8AjgC2wIHAzgCBwM8AqkCvwIaA4YCAAMHA4YCBwPbAqgCOwPIAu0C6AJfA4gCHwPSAmgCxwIeA2gCHgMIA04CWwMCA6kCGgPjAmAC5wIKA28CRQPcArkCHAPnAmcC7QJfA2cCXwNhA2cCYQPFAvgC6QLzApICIQOvAsMC+ALzAsMC8wL1AocC7wLsAsYCZAOGA34CMgPlApwC4ALeAtYCQAPPArsCPgMBAwwDKwPRArUCWAPQArUCqwJYA60CVgP+AncCCwMQA84CFQOEArkC1AIbA8kCBAMZA2ICIAMuA7kCGwMcA8ECMQN+AuICLAP3An4CMQMyA7ACDgMqA/kCFgPUApICygIhA6ICVAMSA6MCrwIwA8IC3QJNA/0C4wIAA2ECVQNdAogCDQMfA6gCXAOAA9wCRQNLAxsCPAPaAvECNwNcA8UCYQNFA10CVQPuApkC7AJqA9UCBgNxAywCTgNiA64CngI2A9cC3wJPA64CNgNJA/MCzQJGA9wCSwNWA0wC9AK/AscC5gJRA9ECKwPgAlEC/AIOA+QC1AItA9QC1wItA/UCQgN5AvUC8wJCA+MCGgMAA6gCgAM7Ax0DIgMlA+sCPQPmAk4CPwNbA6ICKQNUA74CEwMpA/MCRgNCA7MCrgI+A/ACLAPiAvsCswI+AzACewKMAzACjAMmA/8C5AJEA9QCFgMbA8gChwP0AiUDLwMdA7ACKgMDA9YCxAJZA+ECUgPNAuACOANHAyUDIgM6A68CIQMwA/wCXgIOAwADGgMHA/8CRAMMA8QCEgNZA7ECJAMRA8kCGQMVA8ICTQN+Ax0DNAMiA4QCbANbAsECbQMxA9UCcQMPAx0DLwNBAyUDOgNIA/ECCAM3AyUDUAMvA6MCZQP6AoQCFQNnA8cCQwMeA54CJgM2AwwDRAN7AyIDNANvA5kCagNxA5MCLgM/A88CbgP2AsECNQNtAx0DQQNKA9YCWQNAA5kCcQMGAxIDVAN0A8cCUQNDAxYDVwMbAy0D1wJPA4ECMwOjA64CSQM+Az0DUQPmAvcCOAMEAyIDbwNyAyIDcgM6AwsDawMQA2QDgQKwAzEDbQMyA/oCZQMjA/kCXgMWA+QCXQNEA/cCLANjA+wC7wK3AyADFAOnAxwDGwNoA+ACRwNaAw0DiQMfA8ACtgJMA6sClwNYA8ACTAPyAhkDBANpA98CugNPA/cCRwM4AycDjQPoAs8CQANuAx0DSgM0AyUDSANQA9kC0AINA+QCLQNdAwoDTQPdAjoDYANIA1kDkQNAA80CUgNGA2ECFwNVA1sCgwNeAhYDXgNXAxoDgQMHA0UDYQOpA0UDqQNLA1EDPQNwA0EDLwN2Az4DSQN6A/cCYwNHAxEDJAOyAwsDAwNrA2ADOgNyAz4DegN5AwMDKgNzAwQDOAObA1EDcAN1AwMDcwNrA+ACWgPeAgwDewMrAywD8AJjA6UCCQNSAxoDvwKBA+UCMgN8A+ACKwM4A0gDYAN/A0oDggM0AzwCBwPdAzwC3QM8A94CdwPwAvkCeANeA4QCZwNsAzIDtAN8A0EDiwNKAz4DeQMBA0IDRgOzAxwDhQPnAhwDaAOFAwcDgQOKAxMDGAOsAxQDBQOZA1sCbAODA94CWgN3A/kC5QJ8AxsDVwNoA0IDswN5AvQC3wO/AuwCtwNqAxEDogPKAgIDWwPAA1ADkAMvA0cDYwNaA8oCogMhAyYDmgM2A2ED0AOpAwEDeQNTA0MDUQN1A14CgwMOA1ADSAOSA1YDuAP+Aj0DZgNwA9ICHwM1A0oDiwOCA3EDvQMPAxIDdAOTA0ADkQNuA28DNAOmA1kDEgOTA14DeAOOAzIDbQOhA2ADcgOIA/YC1gMFA2ADiAOPA2YDUwOEA0EDqAOLA2ADjwN9A0EDdgOoA3kCswOkA4ECowOwA/ACdwNjA3kCpAOWAl8D6AKNAzMD8gKWA3cDWgNjA3kDpQNTA2ADfQOeA0gDlQOdA5YCpAPNAwQDmwNpA0kDNgOcA/kCfAN4A2ADngN/A7YCxQPOA1gDlwMTBEkDnAN6A7YC/gLFA2YDhANwA1ADkgOQA6YChgMYBC8DkAPSAykDzwNUA2kDuQMZAzIDoQO0Ay8D0gN2Ay0DTwOYAwIDwAMnA30DjwOUA3ADhAOfA6oCIwM4BKYCGAROAzQDggOtAxUDGQNnA0gDfwOVA3ADnwN1A5IDSAOdA4sD2wOCA48DiAOgA4ADXAMMBA4DuwMqA28DpgNyA0YDUgOzA5QDngN9AxEDtgOiA5YCzQMYA4ID2wOtA6MCMANlAy0DmANdA48DoAOeA7cD7wIRBCkDEwPRAy4DIwQ/A/QChwPfAzQDrwOmA3wDtQN4AysDewPDA9ACEwQNA9ACWAMTBGEDXwPQA3oDsQN5Aw4DgwO7AwkDwgPtA1MDpQOEAw8DvQMkA48DngOUA3kDsQOlAzYDmgOcAwcDigPdAzQDrQOvA+8CKAMRBDgDKwPrA14DjgNXAzsDXgSHA0MDwQMeA6sCqgI4BCQDvQM7BFkDvwORAxEDsgO2AxMDrAPRA2cDFwRsA18DjQMsBMICfgPfAjgD6wPxAzgD8QObA38DrgOVA38DngOgA4gDxwOrA6ADiAOrA1kDkwO/A6UDsQOEA+cCxAMKA9oCXQQXA6sCOASXA5YDvAMzA44DqgNXA3IDpgP4A2UDgwQjA2gDVwOqAzUDHwP0A4ADDAQ7A18DLATQA6IDDgQhAxAD5APCAxADwgMJA9oCPAMWBDAD8wNlA1IDCQPtA0wD5QPyAogDcgPHAysDwwPrAyADPgQuAzcDCANqBDUD9AMlBDUDJQRtA5YDyQO8A5YD8gLJA2wD+wODA7EDegOcA1QD/wN0Ax8DiQMcBBgDzQMyBBkDuQNDBCcDVQSNA1sDLwTAA78CQgSBAwUD1gOZA2kD+QO5AxQDmQMqBPYCJwTWAxQDKgSnA20DJQShA38DoAOrA38DqwOuAyADpwM+BCkD0QMNBG4DEgT2AoQDsQOfA3ID+APVA74DyAPTA8YDvgPcAzMDvAPjA74D4APIA3UDnwPnA5MDdAPvA3ID1QPHA5ADRATSA74D2gPcA4cDXgTfA74D6QPgA3YD0gOoA5gDTwOBBHUD5wNDA8oDzAPLAz8DfwRbAzADIQMOBCQDOwSyA5oDJgNSBJEDAwQzBL4D0wPaAxkDFwRnA2IDvAR7ApUDGgSdA8YD4gO+A0MD5wPBA8gD8gPTA1QDzwP/A8oDywPZA8wDygPqA50DRgSSA9gD1APXA5EDvwMDBJEDMwQ5BN8CfgO6A8wD5gPLA9kDywPsA9gD9QPUA2QDsAOGA8oD4QPqA9cD6APYA9QD+gPXA58DsQPnA3sDNATDA9QD7gP6A9cD+gMKBFYDSwOQBO4CVQN0BEwDtgLOAy4DPgQjBMgD4AMHBNQD9QP2A1wDdQQMBMoD2QPhA/YCEgQnBJEDOQRuA9oCFgRdBOID6QO+A3QDMQTvA44DeAMkBJADkgNRBKwDGAMyBKgDVgSLA+8DRQSTA+sDwwOFBDcDagRcA50D3gNGBHgDSQQkBB8DHAT0A+gDCwTYA9oD8AMBBPAD2gP8A9QD9gPuA/sDbAMXBFsDfwQvBBcDXQRVA5sDSgRpA3QD/wMxBPIC5QMeBNkD7AP6A9gDCwQbBIsDPATbA7EDCATnA2oDtwNxBPoD7gPZA7QDhAR8A/ICHgTJA50DMATeA9oD0wP8A/cDAAT+A+ED2QMJBJUDrgMaBPcD5gMABNUDAgQdBOgDDwQLBPcD/gP9A9oDAQTcA8EDCAMeA6sDxwMdBPcD/QMGBPcDBgQEBOoDIATMA/AD/APXA9kD7gMFBNkDBQQJBPMDMAMOBMIDNgTtA/cDBATmA9UDHQTHA/YDBQTuA78C3wNCBMYD3AMhBHsDRAM0BNcD/APoAykDDQTPA7wDHwTjA9cDCgTwA9MDGQT8A9gDGwT1A+YDzAMABEsDqQOTBK8DrQM9BJwDmgMIBJMDRQS/A7EDnAMIBA0DEwSJAxkDQwQXBIUDaAOzBOYDLQTLA44DOgSqA+kDQQTgAzMD4wOjAycDwANVBAwEoQQ7A8wDFQQABPoD7AM1BIoDgQPJBKIDnAQOBP4DKAQpBGkDSgT5A8wDIAQVBP4CuAPFA/4DAAQoBFYDkAS4AzwD3QMWBKIDtgPDBIMDcwS7AwIEIgQQBL0DcQORBOgD/AMrBO4CdAQ5A9MD8gM3BNUD+AMUBAcE8gPIA/4DKQT9A+gDKwQPBG4DWwQSBAEE8AM/BIwDewK8BNUDFAQiBOcDTgTBA7wDyQMfBPED6wN9BNUDIgQCBB4E5QNUBNwDAQQhBP0DJgQGBK4DqwNhBPwDQAQrBPwDGQRABOwDywMtBOoD4QNXBJgDsgRdAwIEEAQdBJ0DGgQwBB8EWQTjAxAEIgRPBBAETwRNBG4DOQRbBP0DKQQmBOADfAQHBI0DjwQsBCIEFARQBLMDUgNmBAkEBQRgBAgDwQNqBKQDswMuBIMD+wNzBAoEPwTwA9sDPQStAw0E0QNnBPoDNQQKBCYEKQRIBPYDZARgBAQEBgRLBOEDCQRvBAQESwTmA68DPQRHBBAEYgQdBPYDYAQFBOwDLQQ1BN8DXgSgBBkE0wNMBK4DYQQaBPYD9QNkBE8DugOBBNIDeQSoA0wDzgPlAwYEJgRYBAAEFQQoBCkEUwRIBKwDbQTRA5sD8QO0BMID5AM2BBUEIARsBNMDNwRMBJgDgQSyBOMDWQRfBBkETARABIUDswTnArIDvQS2AykEKARTBIsDVgQ8BCgDOQOqBOcDCAROBOIDxgMhBOIDIQQ2BKEDqwS0A+ID5APpAygDqgQRBDoEugSqAyUEuQShAysElgQPBOoDVwQgBOsDhQR9BCIEUARPBNIDRASdBEsDkwT2BK8DRwSmAywE+gTQA+IDNgTkA6sDHQRhBOEDlQRXBOUDzgNUBKcDKgTPBAgEmgNOBKkD0AP+BKkD/gSTBEgEUwRaBMMDtQSFBDsDoQReBAoDmARNAy0EdgQ1BGsD5AMQA/UDGwRkBEYEhwSSA6oDugRoA3wDhAS1AyQEOgSOAx8EyQNcBO0DNgQhBHMDKgPXBO8DMQRlBJoDowROBB8EegRZBP8DzwNyBN4DMARGBMkDHgR4BFMEcARaBHgDtQNJBC0E5gNLBC0ESwR3BI0DVQSPBAsEjgQbBGEEiwQaBLgDkATABB8EXAR6BFwDagR1BD8EIQQBBAkEYARvBCwEjwT6BNIDnQR5BOADQQR8BOMDXwSjA+EDbwSVBDIEzQOABEgEaQQmBCYEaQRYBAYEWARLBKwDMgRtBL8DawQDBAoEaAQ/BJADnwREBPIDYwQ3BJsDtARKBBUEbAQoBEgEWgRpBA0EZwTPAwMEawQzBKYDfgT4A7QDqwSEBCMDgwQ4BNYDewSZAzEEbgRlBDEE/wNuBO8DZQRFBB0EpASwBHMD1wRrAy0EdwR2BD8DIwR/BKYDRwR+BDUEdgQKBOkD5ANBBMkDggRcBFcElQTCBAoEdgRoBNEDbQRnBGQEGwT1BIEDQgTJBJoDUgSjBLgDwATFA3EDagORBMMDNATLBCgEmwRTBDkDdAQIBUsD9gSQBKQDLgTNA70DzAQ7BJIDhwRRBOQDlwRBBB0EsARhBMkDeASCBLsDcwTWBCUE9APOBLcDDgVxBLAD8ATtBLAD7QSGA1MEmwRwBHcESwRyBDMEawRYBIYD7QQYBGkEigRYBGsDsQTkA2kEiAR7BM8DZwRyBHcEcgRnBGkEWgSIBLIDOwS9BFgEawRLBCcEEgSKBD8EUgMhBHYEdwRtBGgEdgSABBAETQSlBCUEzgS5BGkEewSKBPkD0AS5A9YDJwR7BFgEigSMBFwEngR6BLADowPwBEUEZQRrBP8DcgRuBD8EaARSAxQE+AOtBHcEZwRtBJkDewSIBGgEzQMuBHIESwRuBB0EYgSkBGgELgRmBGgEgATNA3gEogSCBFwEiQSGBFwEggSJBCAEVwRsBFwEhgSeBL8DRQRrBDkEMwSMBEsEZQRuBDkEjARbBKEDuQSrBBIEWwSKBLMDZgQuBHYEbQSABEAETATdBCsEQASWBFUDXQTeBDIEgARtBCgEbASSBDMEWASMBCcEigR7BEcE0gR+BGsEZQRLBFsEjASKBLUDhATUBO0DIQRSA2gEZgRSA7kDzQRDBFYErgQ8BFoEmgSIBFAErwRPBI0EhgSJBFoEcASUBD0EyARHBGQE6gRgBHAEtgSUBA8ExwQLBFYEqAN5BAoDxgSYBBoEiwQwBLUD1ARJBJkDiAQqBH0E6QTxAxEEqgQFBb0DkQTMBBQErQRQBGsD1wSxBGoE7AR1BBAEpQRiBE8ErARNBLsD1gQqA8ADLwQMBVUD3gR0BI0EiQSmBKIDwwScBKcDzwQ+BPgDfgStBFoElASaBJADUQSfBJkEqASNBMMDywS1BMQD2AQKA+QDsQSXBI0EpwSGBE8ErwSsBI0EqASnBIgEmgQqBNsD3AQ9BN8DoARCBPkDSgS/BIYEuwSeBI0EpgSZBJsEKATRBAcEfAQhBU0DmAR+A5kEqQSoBIkEvgSmBAoD2ATGBCMEDwV/BNsDPATcBDcEYwT7BKgEuASnBIkEggS+BHgEHgSiBDkDCAWqBKkEmQTEBGwEVwQQBUkE2QQkBLkD0ATNBKMDXwTVBKgEqQTFBFYEqQS3BIkDHgUcBKkEeQTFBFYEeQSpBHAEmwS2BDwE4QTcBE4DEQViA4sEwQQwBA8ElgTHBB4EVATaBEAECgWWBGoDcQSRBCoEmgTPBFAErQSvBKkExAS3BCgEkgTRBIIEogS+BMEDTgRqBDsE/AS9BKgExQS4BE4DGARFBU4DRQURBVYEtwSuBMADDAVVBDcEbgVMBJMEBwX2BGIDEQW8BLYDvQTDBBcEQwT0BDsEzAT8BPQD9wTOBPkDvwTQBPED6QS0BEYEMASHBD0E3ATIBBsEjgT1BJkEpgTEBFIEbwWjBFQEzgPyBPQDHAT3BGUDXQWDBAcEIQULBaIE3wS+BGIEpQTkBCYDZwVSBBEEDgW3AxEEBQUOBaAEXgQ8BcEEygQwBMUE0wS4BGIE5ASkBK4EtwThBA4ECQXzA1EEhwTbBHoEngTnBGoE+QTsBDwErgThBBcE9AT7A5AEHwXABFQE8gTaBEQE/QSdBFkEegToBJoElATPBB4E2gSiBMEE5gTKBNAD+gT+BLAE4gRhBDAEygTxBKYEvgTlBGwEEAWSBIQEqwTUBLgE4wSnBE0E6wSlBBwEHgVRBVcEwgQjBYYEpwS7BBMELwWJAxMElwNGBbYELgWUBFcEIwUQBbYEmwQiBW8EYAQ/BcUDwAQdBYUEEwV9BPsD9ARzBHwEQQQhBQcECwXyA3QE3gQIBYcE/wTbBJME/gQHBWoETgRQBWoEUAX5BKQE4ASwBKAENwVCBN4EXQRmBZ8E/QREBFEE2wTuBEAE3QQKBWQE9QTqBKIE2gTfBIcEMATxBMoE4gTgBMoE4ATvBEcEyAQWBX4EKAWtBMEEiwQCBa8EBgWsBIcE8QT/BM4DxQMdBeAE4gSwBKcEAQW7BJwEVQUOBFkE6ARfBEcEFgXSBKQE5ATzBHoE5wToBH4EMgUoBaYE+ATEBJ8EUQTuBIoDyQShBWEEAgWLBJ4EuwTnBM4EKgW5BMQEBAW3BKYE5QT4BKcE4wQBBbIEXgVdA3kEAwXFBKQE8wTgBLgE0wTjBKwEAAVNBOAE8wTvBKwEBgUABWUD8wNdBU4EowQsBcoEFwXxBK0EKAUUBa0EFAWvBMQE+AQEBbcEBAXhBG8EPwWVBBwEUQX3BH4E0gQyBcoE5gTiBMUEAwXTBN0ETARuBUIENwXJBLYEIgUuBX0EEwXpBM8ElAQwBU0EAAXrBNEEIAWbBF0EFgRpBS8EfwRtBfQEQwQ2BYEEZQWyBPAEowPVBHEEQAWRBCYDjANnBXEEDgVABUoEtARYBd0DPgUWBEEEQgUhBQwEdQRSBQwEUgWhBBgE7QRqBfIDSwVjBIwDvATHBV0DXgVEA4oDoQXdA90DoQU+BUkE1AQ6BUkEOgVPBZAE9gQfBe4EHAWfBBgEagVFBSMEswUPBUEElwRCBTQERANJBb4E3wQaBeUEEgX4BO8EFwXKBEMEzQQ2BWEE4gQYBV8E6AQmBdMEAwUVBeEEBAUZBZEEPQXMBCQE2QQ6BOME0wQVBa8EFAUGBb4EGgXlBKUEJwXkBMEEAgXmBIUEtQQTBXkEnQQDBZgExgRNBWAE6gQ/BZ8EHAX9BGMESwVWBdAEvwStBe8E8wQNBRYEVwVpBZIETAXRBKAEPAVoBdwE4QRBBT4EswUjBMwEdwX8BEoEWAW/BL0E/ATDBM4DKwXyBNwEQQXIBMwEPQUkBXME9AREBTQESQXLBBYEPgVXBcQD5wLYBJIEEAVMBQ4EVQUJBZQELgVKBZQESgUwBY8ERwX6BI8EnwVHBeQEGwXzBPMEGwUNBfEEFwUzBasEawXUBM0E0AR9Be8EDQXiBLEE1wR0BbsEAQU1BSoDqAXXBKUE6wQnBe8E4gQXBQQF+AQZBeUEGgUpBeMEMQUBBeMEFQUxBbsENQXnBNoEOwXfBJsEIAUiBecEOAXoBKsEuQRrBeUEKQUSBZ0EOQUDBeIEGwUYBcgEQQUWBf8ENAUtBZ0E/QQ5BV0EaQVmBWEEGAUCBcAEHwUdBdsE/wQtBXUEXAVSBboEOgRTBQ0FGwXiBPIESAXaBLQEYQVYBX4DcwW6Ay8EbQUMBc8EMAUlBUkETwXZBP8E8QQ0BdsELQXuBDgERgWXAzgEAAZGBRcF4gTmBLQE6QRhBXUE7ARcBTcE+wRuBe0EqQVqBckENwXbBfIDCwVLBdIEFgV7Bd8EOwUaBVUEnwWPBLIEZQVeBb8EWAXZBesEAAVDBc4E9wQqBaoEzgUFBc8EJQU+BJYEmAXHBOcEZAU4BU4ELAVQBZEEQAU9BQsExwSIBQsEiAWOBBwF7gQtBd0EbgW0BRMERgUvBYwDxwVnBToE2QRTBWMEVgX7BF8EJgXVBF4FSQVEA/4E+gTVBV4EoQTDBV4EwwU8BQwFbQW1BRcF5gQzBYkDLwUeBbkEKgV4BegEOAUmBesEQwUnBdEEcgVxBdEEcQUgBdEETAVyBZcEsQRsBdIEewUyBdYEqAUqAwIFMwXmBP4E1QUHBSkFYgUSBRAFsQVMBaAEaAU3BfgEXwUZBeoEygU/BfkE4gXsBOcENQVkBQAFdgVDBc4DsAUrBRUFWQVOBcwEJAV3BRUFAwVZBVUEDAWfBR0FsAXOA/gEEgViBQAFBgV2BRkFWQXhBPgEYgVfBXMERAXWBBUFTgUxBdoESAU7BRQFKAVaBZwEwwTWBcIElQS2BZwE1gVVBQMFOQVZBTMFAgVbBcIEtgUjBTgEgwQjBucCswTIBecCyAXYBBwFLQXmBZcEbAVCBRkFVAVZBQYFFAV2BRkFXwVUBRsF5ARjBeEEWQWUBaMEpQUsBS0FhwXmBRgFGwVjBS4FIgVKBccEmAWIBbUEywS/BS0FNAWHBSAFcQUiBRwF3QX9BLUEvwUTBeEElAVBBU4FVAUxBVkFVAVOBc0EfQU2BRMFtwXpBOkEtwVhBdAErQV9Bd4EZgXuBd4E7gUIBRoFfgUpBTAFfAUlBTsFgQUaBaEEUgXDBUgFmgU7BU0F0AWYBJgE0AV+A5UEugW2BeQEJwVjBQEFfgU1BQwFtQWfBRYFpAV7Bb8E2QWtBQEFMQV+BTwFwwVoBfIEKwVIBSkFfgViBTUFfgVkBRoFgQV+Bf0E3QU5BbkEeAVrBcME/ATWBewE4gVcBZUEPwW6BTQFiwWHBSUF8wU+BF8FYgVUBfUEjgTjBe0E8ASpBXAFfwV1BX4D0AVzBTEFVAViBXAFdQWRBfcEIAYqBaMEbwWlBUwFvAVyBTAFSgV8BTsFmgWBBckEYgahBXAFeQV/BUwFsQW8BXAFhQV5BR8F9gQPBnAFngWFBQoFmAWWBFwFAgZSBaoECAXOBTEFYgV+BUQF9ATTBfoEDAbVBYAFiQWEBYAFmQWNBYIFgwWOBYIFhgWDBYAFhAWZBYMFhgWdBfEEiwU0BXUFfwWmBXUFpgV6BSYFOAXFBYQFiQWWBWgDugQNBmgDDQazBHEFcgW8BYIFkAWTBSgFzQVaBSgFMgXNBYIFjgWQBRQFzAV2BXAFkQWeBd0EtAUKBRQFWgXMBTYFfQXYBSwFxAVQBSUFfAV1BSUFdQWvBQIFGAVbBY8FkgWXBdQE8AU6BRAFuwWxBYAFjAWJBfsEVgXJBSMFuwUQBdkEYAVTBYUFuQV5BYoFlwWVBYoFnAWXBfsEyQVuBYoFpwWDBYIFogWGBSUFrwXzBY0FmwWABZsFjQWiBUMFdgWsBYIFoAWiBYQFlgWjBUoFrgV8BWsF8AXUBCwFpQXEBZsFogWgBYQFowWFBaAFggW4BXQF1wTrBYAFmwXABZcFqgXBBZcFwQWPBaAFuAWbBZ4FkQWEBXUFfAWRBYUFngWEBZcFkgWVBYMFnQWKBdkETwVgBYUFowW5BYYFogXUBTgFZAXRBYIFkwW4BYAFwAWMBfoERwUMBnUFegWvBYYFsgWdBZcFnAWqBY8FqwXGBUoFIgXLBUoFywWuBY0F1wWiBYYF1AWyBY8FvgWrBZsFuAW9BXwFrgWRBY0FmQXXBT4E8wWzBSIFcQXLBfEEMwWLBYEFZAV+BXEFvAXLBZsFvQXABfUE6AXqBPUE4wXoBT8FygXCBUgFKwWaBfkEUAVABqsFzwXGBVsF2gUzBTgEIwYABpgF3wWIBcsESQW/BTIFewXkBXoFpgWvBZwF0gWqBScFrAVjBboDcwUvBkIFbAXcBY8FwQW+BRgFYwXeBboEUwUNBjcFRQbbBZwFigWdBZwFnQXSBRwF5gXdBR0FHwVkBiEFQgX+BY8FxgWSBaYFfwUiBowFGwaJBSMFtgW7BRgF7AVbBQoFtAX2BboFPwXCBRYFQQWkBboF/QW2BbEEdAXtBbEE7QVsBX8FeQUkBr4FwQXgBYQF6QWZBY4EiAXjBWQFgQXRBeoE6AXKBUMFrAUnBTMF2gWLBVYFSwXJBbIF6gWdBTIF5AXNBYoFlQWnBZoF8QWBBVoFzQXMBZkF8gXXBaoF0gXnBcEFqgXnBdAFPgZzBXcFJAU/BpkF6QXyBasFvgVsBYQFkQXpBWwF7QWrBWoFMgZFBa4F4QWRBZEF4QXpBYMEfgYjBrwF7wXLBcsF4QWuBasF7QXPBWMFrAX4BW4FyQW0BbcFEwUVBmwFvgX0BQoF3wWYBQoF9gXfBVkFGAaUBbwEEQXHBR8FDwZXBlgFYQXlBfQENgXTBZ0F6gXSBVIEZwVvBT0FQAUlBisFJwYLBoEF8QXRBcsF7wXhBRgF3gXsBcoF+gXCBcIF/wW6BfYEBwUPBgUFOAYOBdQF6gWyBYwFwAUQBqQFCQZ7BZAFLAaTBSEF/gULBSYFEQbVBBMFvwUVBlkFHgYYBqMFlgUfBkIF3AX+BX8EDwVUBnkFuQUkBgsF/gVLBaMFHwa5BW8F9QWlBXsFCQbkBVMFYAUGBrgFGQa9BcAFvQUQBsYFzwUUBj0FJQYkBX8FJAYiBtYERAWoBWwF9AXcBcYFFAaSBWsFeAVZBisFCwaaBYcFOgbmBeEF9wXpBdQFEgb8BYgFCgbjBbwFsQXvBdQFogUSBqIF1wUSBocFiwU6BrsF+QWxBdEFxQU4BdcEqAXrBdkFWAXlBQUFzgU4BukF9wXyBe8F9wXhBdIF6gX7BV4FHQZJBXYF+AWsBVkFOQUeBr4F4AX0Bd4FYwUaBswFAwZ2BdUFDAZcBogF3wUIBskFBAa0BVEFHgVrBvkFuwUHBlAFxAUcBsYE2ARNBckE2wWTBskEkwZiBuIF+QRaBt8F9gUBBoMEXQV+Bs0FAwbMBbYFEwa7BfYFtAUBBsQFpQUFBkAFDgVQBjkF3QUeBtQF/AXqBTYF2AUuBs0F5AUrBsoF6AX6BckFFgYEBnYFAwb4BTcFaAVLBncFSgb8BLgFkwUZBgkFVQUtBgkFLQYpBsIF+gX/BbEFDgbvBYgFCAYKBrsFEwYHBtIF+wXnBR0FZAawBSQFJQY/BlUFYAYtBtEF8QXFBd8FAQYIBu8FDgb3BVwFbAYCBpAFjgUsBrEF+QUOBsQFBQYXBrQFBAYBBoEEugMvBskFSwUWBgkFKQbzA7YF/QUTBroF/wX9BWsFWQbwBdoFWwUmBsEFBAbgBbMEDQbIBaUF9QUFBo4FgwUxBtcFBwYSBlsF7AUmBpIFYQZmBpIFZgaVBVMFBgYNBokFGwaWBfkFBwbXBa8FpgVTBs0FKwYDBhsGHwaWBdcF8gUOBtcFDgb5BfIF9wUOBuoF/AX6BS8FSAYeBfsFCAbnBToFNwZPBfwESgbWBe4FZgVOBucFCAYBBrMFWwYPBcEFAQYEBjYFLgbTBcQFFwYqBvoFIQbqBRAGGwaMBVEFawb3BN4FNQbsBWoFqQUyBuMFCgboBecFAQbBBfkEQAZaBtoFOQaLBfoF6AUhBuoFIQb7BfgFGgZjBQ4FOAZQBvcEawaHBjcFSwZFBk8FBgZgBVwF4gVsBhAGTwYbBuAFBAYoBr8FdQYVBugFCgYhBksF/gUWBtMFaAZEBX8EVAZtBZoFNAbxBeAFKAb0BaQFQQU7BkAFUAYlBgQGFgYoBm8FPQb1BQcF1QWeBtwFMwb+BSAG9wSHBv4FMwYWBoMFpwWMBkcFnwWOBi8FRgVzBggFdgbOBf0F/wUTBvUFPQY2BvsFCgYIBs4FdgZWBngFKgVHBgcGEwYSBvwFEgb6BfUFNgYFBtwF9AUzBggF7gV2Bn0FbwbYBQkGcAbkBUEFlAU7BvsFIQYKBg8FWwZUBoEELwZlBX0FrQVvBgMGGgb4BR8FVwaCBvoFEgb/BfAFNwY6BQ0GBgZMBhMG/wUSBpQFXgY7Bh8FggZkBjAG7AU1BnQF6wWABrAFnwYrBfQFKAYzBgUGQgYXBpoFCwY0BrcFFQZ0Bh4GYwYYBrAFZAafBngFcQZZBt4FGgY1BkcFjgYMBlAFHAZABhgGXgaUBaQFOwYJBgMGQwYaBgMGKwZDBtoFJgY5BtUFXAaeBncFPwZKBsQFKgZNBtgEUgZNBWUFHQZeBXgFRwZxBioFIAZHBuwFMAYmBpUFZgadBpUFnQanBTEGLAaOBdUEEQZ5BsQFTQYcBvAFWQY3BosFOQY6BgUGNgZCBkIGSQYXBhYGMwYoBjwGMAZBBrkFHwYkBmYFaQWzBuYFOgZnBhgGYwZeBjAGNQZBBhcGSQYqBhkGmga9BcUF8QU0BjYGWAZdBqYFIgZTBi8FcwZIBjAGOQYmBjwGQQZEBt0F5gVRBiYFxQURBjYGXQZCBlUF1gVgBj4FYgZXBWkFVwWIBh0GaQZJBdUEeQbwBBoGQQY1BqgFRAWDBr0FmgYQBhsGTwaZBqEFYgY+Bd0FUQYeBgkGOwZwBuYFZwZRBrcFdAZhBRAGmgatBkkGQgZfBnQFkAbtBeQFdwYrBioGSQZNBjYGPQZ4BhoGQwZlBgsGJwY0BkQGQQZlBhEGxQU0BmEFdAblBbMFrwZbBsMFUgW8BtMFogZoBmgFwwWEBjYGeAZYBkYFAAaSBusFiQaABoMFjAYxBq8FsAbzBR4FSAZrBuIFWgZsBjkGcgY6Bm0FkQa1BeUFdAaKBtkF5QWKBgcFwwYPBgcFngbDBnAGdwbkBXUGdAYVBl0GWAZ/BmgFhAZLBtsFRQaFBh8GlQYkBmYFswZOBvAEeQapBRoGZQZBBkQGZQZVBtMFLgaoBkYGqAWDBjwGfAYwBrMF8wWvBjQGJwZ7BmoGbQZuBmoGbgZ9BkAGHAaNBh4GUQZjBikGXQXzA1IFAga8BusFpwaJBtkFigatBVUGZQZ6Bi0GYAa0BmUFLwYdBhsGmQYfBk0GSQaGBiIGrAZTBvMFrgavBjwGRAZ6BgYGjwZMBiwGtgaTBSAGhwZHBtgFbwbKBjkGMAZ8Bg0GTAaBBl8GQgaLBjwGegZ8BgwGjgZcBp8FtQaOBk8G0AaZBnMFPgYvBkkGXwaGBm0FVAaRBgYGTwWPBkQGVQZ6BusFqAWnBr8FSQWUBmkFiAazBkwGjwaBBjgGzgXaBkUFzgYRBUUFMgbOBnQFgAaQBjcGuwZPBToGcgZnBkYFkgZzBl0GfwakBmoGlgZtBlgGoQZ/BlgGeAahBiUG4wY/BnQGpQaKBg0GgQbIBW4GbQagBmoGfQalBmoGpQaWBp8FtQW1BjsGXga5BqgFRganBoYGqQZNBhAGrQZPBn0GbgabBh8GmQaVBmMGUQayBtYFSgbNBs4FVgbaBjQGewYRBkIGXQaXBnAGOwacBpMFtgYZBn8GuAakBn8GoQa4BjsGuQacBsMFvAaEBkMGmAZlBisGdwa9BhwGTQaNBgIG6ga8Bi8GqwYdBl8GpgaGBtgFygYuBm8FxwY9BisGvQZDBvMFsAauBk8FsQaPBmUGmAZ6Bu0F4gbPBXMG7QZIBg8GwwZXBnoGmAZ8BiIGJAasBrUFkQbbBr8FlAZ1BkYGgwbEBtMFqAaiBnAGnAZ3BmMGuQZeBmMGsga5Bm4GoAa6BkYGywanBq0FigZvBmYGxgadBm0Glga/Bm0GvwajBgIGbAbqBlEGZwa+BicGKwWfBm0GowagBk8FuwaxBkMGvQaYBncGnAa9Bm4GugabBkkFaQaUBi8GqgarBu0FkAbiBoYGwgapBpIFFAbMBlkGyAY3BsgFUgbYBHwGtwY5BnIGtwZnBjkGtwZyBnEGyAZZBoYGpgbCBqcFnQaMBnQGdQbABpIFzAZhBtsFhQbFBtsFxQaTBngGPQbBBpIG6wZzBooGfQabBkQFaAaDBnEGRwblBs8F/QYUBooGpQZ9BgAG/AaSBlMGsAavBV0FKQbfBj0GxwbBBlEGvgayBkYGxAbYBokGpwbRBmwGWgYAB3UGlAbJBnQGwAalBooG3QZvBk0G3gaNBi8GPgaqBs8F4gb9Bp4GXAbgBk0GqQbeBhEGNAd5BhEGewY0BxkGtgbPBoEG1AbIBYkG0QaABmEG1gZmBngGwQbTBqEGeAbTBkYG2AbLBpkG0AbmBk8GrQbQBnwGmAa3BqEG0wbZBqEG2Qa4BoAG0QaQBkUG1waFBqYG1QbCBsgF1AZSBnEG6AbIBrUFCge1BlwGjgbgBiUG0gbjBiwGMQa2BmYG1gbGBmcGtwa+BtYFzQb+BqwGJAbcBkoG5AbNBnMG6wb0BmEGzAbhBlAGOAYLB9oGCwc4BqUGwAaWBlMGrAb6BrIGvga5BloGQAYAB4UG1wbFBkoGPwbkBm8G3QbKBpgGvQa3BmIGMQdXBSQGlQbcBmwGHAfqBnUGyQbABpkG5gaVBi0GtAYCB4MGaAaiBoMGogbyBk0FUgbQBWAG1gX+BoQGGAdLBpYGwAa/BnEG5QboBpwGuQa9Bl0FFAd+Bi0GAgcpBmEG4QbWBrMGHQdOBqkFeQZFB2AG/gYTB6cGywbRBrUF2wYeB+4F/wZ2BroGoAb1Bh0G7AZpBq0GmgYOB74Gtwa5BnsGJwY0ByMGfgYUB6kGwgbeBjIGqQVFBzIGRQcvB0UG9wbXBrkGtwa9BlYGSQfaBocG5QZHBscFEQVMBz8G4wZLB8UG8QaTBlAGLAclBp0GxgbvBtQG+AZSBi4G6QaoBm8FZwXHBhQGFwfMBoEGjwbUBqMG8AagBnMG9AbtBjcGyAbuBjcG7ga7BlAGCwcsBy4GygbpBpIG/AbrBmQGEQefBu4FTgb/BtcG5wbFBiMGMgcABlMG+gawBrQGYAYTB8YG1gbzBmkG7AaUBpMG+QZiBpUG5gbcBlcGwwYkB+YG0AYVB8IG1QYEB1cFMQeIBlIG+AbQBRkGCQeaBoMG8gbEBhkGzwYJB50G7waMBpMG8Qb5BuEGCAfWBrwG6gZCBx0GqwbsBu8GxgYDB6sGEAfsBsMGngYkB8IGBAfeBrwGQgeEBq0GDgfQBrUFHgcKB+MG0gZLB8YG8wYBB6AG8Ab1BqoGsQarBp4G4AZKB6MGvwbwBrUGCgeOBo4GUwfgBpsGugaKBtQGjwYNB48GsQYNB2QGggZHB2QGRwcRB+QGNQfNBlcGJAeCBqoGDAexBooGugbdBsUG5wYFBxEFzgZMB0sGGAdeBz8GSwfkBsYGAQcDB8UGBgf2BpAG0QYpB+oGHAdYBzIGLwfOBsQGBwfYBvMGEgcBB7YGMQaMBu0GRgdIBsUGBQcGB7EGuwYWB1YGdgZJB8QG8gb7BrEGFgerBikGGwffBvsGBwfEBq8GrgZRB9MGLQfZBtkGIQe4BpAGKQfiBl0F3wYUByUGLAdQB9YGCAcaB0UGKAf3BqwG3AZXB6gG6QYwB8wGFwdwBykGAgcbB8UG9gYmBwAGMgf8BrgGIQcPB9MGwQYtB8EGxwYtB9cG9wYqB9cGKgfnBqgGMAeiBp4GYQckByUGUAfSBq4GNgdRB5EGVAZmB/YGBgcmB+wGIweUBgMHIgfvBmsGSAYrB2sGKweHBvgG1AYNB/sGGQcHB/sG8gYZB5EGZgfbBvMG1gYgB44GCgdTB5QGIwfJBtYGGgcgB6oGPgYMB4cGKwflBrEGDAcNB/MGIAcSBwcHHwfYBsoGPwfpBrYGUgfPBq4GsAZNByMGFAcyB7YGjAZSB8UGJgfxBucGOwcFB/EGJgdAB+8GIgeMBswGcAfhBgEHEgcnBwMHAQdDB8AGyQYlB/oGrAZXB+kGPwdWB78GwAbwBucGKgc7B5oGCQcOB9AGDgcVBxYHEAerBukGPQcwBwQHNwfeBk4GHQf/Bp4GSgdhB+YGFQdIB/IGLgcZB0AGWQcAByEHPgcPB2cFxwVgB9wG5gZIBwMHQwciB90GPwfKBnkGbQdFBxIHIAdBBxQG/QZ2B4QGQgcYB8kGIwc8B9kGLQchB0sGXgdFBhQGdgcXB1sGrwZ4B8sG2AY4BxYHuwY5B/gGTgfQBT4GTwcMB9wGSAdEB9gGHwc4B2cFYAfHBrQGEwcCB8gG6AbuBhoHCAc6B0UGXgcoB0AGjQZZB+EGVAczB0gGRgcrB64GTQc2B7sG7gY5B8AGJQfwBuEGMwcIBzUHcgfNBg0HTgf4BqIGMAdiB9wGRAdXBxkHVQcHB8kGPAclB7oG9QbdBu4GXQc5ByAHGgdcByEHbwc+B9EGywZfB9EGXwcpBycGlweFBxIHZQcnBz0H6QZWB+gGXQfuBuoGWAdCB1sGeAdUBgwHOQcNBzsHWgcFByIHQwdrByAHXAdBB90G9QY/B+wGEAcjB2wGAAccBxIHQQdlBycGhQc0B/4GzQZ8BxYHOQcMBxYHDAcQB40G3gZZBycGnwaXB1QGeAdmB9AFTgc+BhMH/gZ5BxQHgQcyBwEHJwd3BwEHdwdDB/AGJQf1Bv0G4gZ+BxoHOgdcBwQHaAc3B3kGNAdtB+AGUwdKB4IGJAdHB4wGWwdqB/4GfAd5BxkHLgd0BxkHdAdpB+QGSwePBwkHkAcOB80Gcgd8B+EGcAdUB+0G9AZGB0sH0gbTBzwHegclB1MHoQdKBy8HRQfDBxUHcwdIBwwHTweJBwwHiQcQBwgHMwc6B6IGxQfyBikHfgfiBp8GEQeXBwsHlQcsBycHhAd3B94GNweKBx8HbAc4Bz4GTgdPB/wGtwfrBjwHIwd6B2QHZwdxB2QHbgdnBysHRgecByEHhgdvB88GUgcJByUHdQf1BtoGSQerBxwHAAfEB9oGlQcLBygHewf3Bv0Gfgd2B0gHjgdEB7AG+gaeBzEHYga6B00HsAaeB/UGdQc/BzgHiwfLBvEGQAeCB2QHMwduB0gHcweOBwIHgAcbB2QHcQczByUHegd1BzMHVAeSB68GUQefBykHXwd9B9sGZgceByIHmQeMBt4GigdZBxMHeQcCB4wGagdSB3YG/wZJB4gGMQfOB1sHjQdqBw4HmgcVB0UHbQfZB9oGqweVBzoHMweMB8cGlgctB2sHsgciB2cHkQeIB2cHiAdxB2IG+Qa6B1wHOgeMB1cHtAf6Bt8GGwd/Bw0HkwdOB/QGpQdGB24HhwdnBzMHkgduB2UHqAcnB+QGjwc1B2cHhweRB/IGlAcuB/QG6waiBx4HuQcKBz8HdQeDB68Gnwd4BxUHmgdzBzcHaAeKB0MHdwdrB/EGqQf5Bg0HOQeTB00Htgc2BzIHrgf8BhAHiQcjBwcHVQeYB8sGiwdfB/cGpAcqB/oGtAeeBzMHcQeMBwoHmwdTBx8HBweYBz8HgwdWB/8GHQfPB24HuAeHBwkHUgfUB1AH0wfSBksHzAePB+gG5QacB+gGnAddB0EHXAegByQH3wdHBwIHvweABxcHdge9B4gGzgezBnEHiAezB1UHGQeqBxgHQgfJB2IHMAevBzUH2gdyB5MHpwdOB0QHjgejBzAHPQevB+UGKwecB/EGggepB/QGogelBzsHuwdaB1oHuwdjB0YHxwecB1MH1QehB0sH0wfMB4YHIQe1ByEHLQe1BywHlQfRBzsHKge7B8cGYAeWB4wGmQdbB5gHsAcfBwAHWQfWB3QHLgfcB+sGtweiB/cGewekBxwH2wdYByIHsgeZBwoHuQebB4EHFAfdB0AHyAeCB0IHywfJBzIHgQeuB4gHkQfKBxkHaQeqBzkHXQeTB/wGrge3Bz4HbwedBycHqAeEB0EHoAdlB2YH7QceB1YHvAc9BxQH3wZ/BxQHfwfdBxwHxAfbB1QH1wesB6IGYgfFB4cHzQeRBy8H/QfOBlcHRAfvB1QHrAexB1QHsQeSB0UH2QfDB3MH2AeOBxcHvQdwBw4HkAeaB1MHmwfVB1wHjAegBwAH1gfEB14HewcoB3EHsweMB3wHcgd5B0QHowfvB2IHrwfABz0HvAfCB3MHmgemBwkH1AeQB7MGzgcJCLMGCQgdB04Hpwe+B04HvgdPB1UHqgeYB4gHygezBwIHeQe/B0YHpQfHByMHiQe+ByMHvgd6Bx8HsAdsB5EHrQfKBxgHyQdeB1gH2wcECCkHfQd+B5IHwQduB24HwQe4BywH0QdQB2sH6geyB4wH0gegBy0Hlge1B3AHvQfXB5EHzQfQB4MHdQfgB/IGxQeUB1YHgwfgB3oH4Ad1BzEHugfOBzQHhQdtB4YHtQfwBzUHjwcICKYH2AdzB3AH1wdUBy8Hwwf9B4AH5AcbByoH5Qe7B2IHwAfFB/kGqQe6B3cHhAfzB3QH3AdpB44H2AfoB20H/wfZB4kHTwe+B70Hdgf+ByQHYQffB0kH9werB3oHvgfgB6IH4welB4cH5wfNB5EH0AetB0IHWAfLB0kH8Qf3ByoHpAflB1sHmQfsB2sHdwfqB0kH/wbxB2YHeAftB5IH3gfBB2kH6QeqB6wH4QexB2oH4gfhB4IH9QepB10H4AeTB10HnAfgBzgH5geLB2UHoAfSB4IHyAf1B64HgQcACFcH7we0B8cFTAdgB7QH7wcKCBsH5Ad/B2gH7geKB5gHqgfyB1EHNgefB0cH3wcRB3IH9Ad5B9cHvQf7B7wHpQfCB9EHlQc5CKUH4wfCB9UHmwcFCGoHjQcDCKgHLwiEB8cHpQfgB30HBwh+BxEHAQiXB78HeQf2B5sHuQcFCFIHDwjUB4cHuAfnB3YHfgf+B3IH+gf0B8oHrQf8B7cH+QeiBzUHCAjaB4UHIQhtB1AH0QfTBy4HlAfcB1YH4Ae8B5AHDQiaB4wHswfSB5AH1AcNCHIH2gf6B1IHagcPCKMHjgcCCDgHbAfmB4EH3QcACN8HYQcgCL0H/gf7B7sH5QfGB14HEwh7B30HXwcHCD0Hwgf4B44H6AcCCHkH9Af2B5YHYAcZCLUHGgjwB2kH3AfpB84G/QdMB8IH4wf4B5gH8gewBx0HCQjPB7cHEQj5B5wHxwfgB5MH4AenB5oHDQimB0oHoQcLCLYHTQcfCL4HpwfgB2UHLgioB48HzAcICKUHvAfgB1gHOgjLB00HngcfCHcH8wcbCIUHlwcWCMgHHQj1B2oHAwjiB1kHHAjrB9oHEAj6B8kHNwheB+oHMgiyB+UHpAcjCOYHXweLB0oHCwhhB6YHJwjYB7UHlgcaCOEHDwhqB+EHMQgPCLMHygcVCNgHDAjoB5cHAQgWCGEHCwggCOEHrAcxCN8HAQgRB4oH7gcSCKIH+QfjB8sHOghDCLYHIgg2Bz0H+AevB/QHDgj2B8oH/AcVCNgHJwgGCIoHUggcCIoHHAhZB14HSQgTCL8H9geAB64HAAi3B+8HowcKCHsHLAikB+EH4gexB3cHGwjqB5UHqwc+CGUH0gcuCFsH7AeNB7MHFQjSB14HNwhJCNgHBggMCIQHLwjzB60H0Af8B/8GzwcXCP8GFwjxB38H5AfdB6EH1Qc1CP4HKwj7B9UHBQg1CNoHCAgQCDYHIgifB/IHqgcmCKMHAggqCMYH5QckCHsHEwgsCB4H7Qe5B4AH9gcYCPQHFAgOCPoHFAj0B+gHDAgCCCIItgcfCFkH6wfWB2wHsAfmB9cHKQgxCNcHMQisB9QHDwgNCAAIEQi3B6oH6QcmCKgHLggvCJkHsgfsB54HtAcfCNcH+wcpCPIHLQiwB8sHQwjJB34HBwj+B/IHJggtCIAHKAjkB7kHPQgFCOkH3AcmCPUHMwipB3gHNgjtBxsIPwjqB98HUAgBCF8HOAgHCIUHTgghCIAHGAgoCIYH8AdKCN0HOwgACKEHNQgLCIYHQghvB4oHEghSCBEISwj5Bw0IMAimB5UHPgg5CJ8HNgh4B1gHBAg6CPYHDggYCA4IFAgMCAYIHggMCNkH/wd0CLoHqQdHCLoHRwhWCAwIHggOCG0HIQj/B8MH2Qd0COoHPwgyCGAHTAcZCKkHMwhHCAwIFAglCN8HIAhQCA4IHggYCMwH0wdICJQHxQdXCNAHzQdRCN0H5Ac7CAwIJQgCCM0H5wdFCBYITgiFBw0IDwgwCOYHOAhfBxQI+gc0CLgHwQfnB6MHKggKCOMH+QdECPsHQQgpCPwHWAgVCLAHLQjmB7IHTAjsBxoIlgcZCMkHQwg3CPwHXwhYCLQHCggfCMUHwAdGCAYIJwgeCAsINQhjCPgHTwivBwgITQgQCCwIIwikBxAIPAj6BxQINAhACBQIQAglCAIIJQhACP0HwwdrCB4IKAgYCOMHRAj4B9EHOQhzCNEHcwjTB40H7AcDCPUHHQgzCJ8HIghdCDEIKQhUCNsHcAgECDoIBAh9CMwHSAgICCMIYQjlB80HRQhRCDsIYAgACO0Hcgi5BzEIVAgPCPoHPAg0CNIHFQhZCCgIZgjkBzgIVQgHCAcIVQj+B4YHSghCCEwH/QcZCAIIUwgqCBAIXgg8CAQIcAh9CPkHSwhECDUIBQhcCPgHWwhPCAAIYAgRCEAIUwgCCOYHLQg4CLIHbAhMCDAIegimB7IHMghsCKYHeggnCPsHKwhBCEUI5weBCA8IaAgwCJIHsQdqCJIHagjeB9sHxAdtCCQI5QdhCA8IVAhoCLkHcgg9CNYHbQjEB9YHbwhtCMUHRghXCAgIfwhNCB4IWggoCLoHVghiCP8Hbgh0CMEHZwhxCBYIAQiHCNAHXwj8B9AHUQhfCMMHdAhrCOcHwQdxCP8HIQhuCEEIKwhVCAUIPQhcCP4HVQgrCNwHlAcmCK8HTwhpCEQIdgj4B7oHYgjOBxwIhQjrBzQIPAhACB4IJwhaCEYIwAdpCOQHZgg7CMAHrwdpCM4HYggJCDUIXAh1CC0IJghkCCkIQQh5CJ8HXQg2CBII7geGCCAICwhjCDgILQhVCMEH3gdnCFIIhQgcCCIIewhdCOcHcQiBCNsHbQhwCCoIfAgKCB8IewgiCCgIWghmCNYH6wd4CNYHeAhvCBAITQheCEoIighCCFwIPQh+CHoIhAgnCCkIeQiACBIIlghSCBIIhgiWCEAIPAiICB8ICgiDCKsH9wePCAgISAh/CNIHWQguCCEITgiyCDsIZghgCBoIGQiNCFQIKQiACOsHlwh4CC0IQQhVCB0IdwiYCKsHjwg+CEEILQh5CBoIjQiTCJQHVwgmCO0HlQhyCOsHhQiXCO0HNgiVCAEIUAiHCDAIaAh6CN4HaghnCBUIWAhZCD0IcgicCCwIEwiUCEMIOgijCFQIgAhoCPgHdghbCNMHcwhICBsImgg/CDwIkQiICFwIfgiSCDYIXQiLCB8Igwh7CB0ImAgzCM8HoggXCBoIkwjwBwkIogjPB/AHkwhKCFcIRgiQCGkITwhGCFAIIAipCEsIEQiOCEQISwibCEQImwh2CBEIYAiOCEkImQgTCBYIoAhOCPMHuAgbCC0IZAiMCC0IjAh5CGQIJgiJCD4Ijwg5CCoIUwh8CEUIpwhRCCYIVwiJCEwInQjsBxYIhwigCHQIsAhrCF8IUQilCDwIXgiRCOIHvQixB4UIUgiWCG4IIQiyCG4IsgjGCDcIrAirCGYIpghgCEkINwirCFEIpwilCOwHnQgDCDIItAhsCEAIiAhTCHkIoQiACCcIpAhaCCcIhAikCDoIfQijCE4IoAiyCGgIngh6CEsIjgibCF8IpQhYCAoIfAiDCCwIswgjCDIIPwi0CAMIzQjiB2AIpgiOCGQIiQiMCDMImAhHCJkIlAgTCEYInwiQCEkIqwiZCEoIqgiKCP0HjQgZCP0HawiNCEMIrAg3CEMIowisCOIHzQi9CCAIYwipCD0InAh+CHoIngiECGgIgAieCFcIkAiJCCwIlAizCEUIgQi7CGMINQjACCMIswhhCFwIkgjCCG4IsAh0CG4IxgiwCG0IrghwCIsIXQi1CEgIcwh/CIAIoQieCHwIUwi/CFwIrQh1CEUIuwinCFoIqAhmCFoIpAioCGYIqAimCIYIZQivCHkIjAihCE8InwhGCI4IpgibCE8IWwifCBsIuAiaCFAItwiHCPMHLwi4CIkIkAiMCJsItgh2CF0Iewi1CEoIkwiqCPcH1QiPCPEHxQj3BzYIiwiVCBcIzAjxB54IuQiECPEHzAjFCFwIwgitCGcIagjLCIoIqgjDCDkIyghzCGMIwAipCIEIcQi7CHYItgi8CGEIyAi+CPcHxQjVCHYIvAhbCKQIhAi6CKgIpAi6CFAI1gi3CJMI0AiqCIMI0Qh7CH4IwgiSCDkIjwjKCJsIpgi2CFsIvAifCEcImAhWCHIIlQicCIoIwwiCCIgIvwhTCHMIygh/CIQIuQi6CFAIqQjWCIMIfAjRCKYIqAjOCGEIswjICDUIdQjACLII4wjGCJ8IxwiQCKYIzgi2CJMIjQjQCLIIoAjZCJ0ITAjeCKgIugjOCAkIYgiiCJUIiwjlCIwIkAjHCLEHvQhqCIwIxwihCG0IbwjXCG0I1wiuCH4InAjbCKUIpwjaCLwIxwifCC8ILgi4CGoIvQjLCHcIsQiYCE0IfwjJCBcIogjMCH0IcAjwCJ4IoQi5CFYImAjkCF4ITQjfCLAIxgj7CF4I3QiRCK8I4QiGCH4I3AjCCH4I7gjcCJUI5QicCLYIzgi8CJYIhgjhCH0I8AijCLUI7AiLCLoIuQjOCKcIuwjaCKwI6QirCI8I9AjKCAMI4AjNCIsI7AjlCG8IeAjTCAMInQjgCGsI7QiNCKEI1Ai5CKMI6QisCKEIxwjUCLwIzgjUCG8I0wjXCJQI4gizCHsI0Qi1CJEI3QiICLwI1AjHCLII2QjjCD8I5wi0CM4IuQjUCGcIywhxCHwIvwjrCHwI6wjRCHgIlwjqCKsI5giZCF4I3wjdCGIIVgjkCGII5AjoCD8ImgjnCJgIsQj/CHgI6gjTCMUI7wjVCIUI9QiXCE0IyQjfCGII6AiiCFgI2ghZCGwItAj5CKUI2ghYCJkI8wjxCEwIbAjeCJQImQjxCH4I2wjuCK0IAgl1CJYI9QiFCI8I1Qj0CKoI0AjDCGsIsAjtCJQI8QjiCK8I2AjhCKAIhwjZCJwI/gjbCM0I8gi9CLAI+wjtCKMI8AjpCL8IBQn3CIgI3Qj8CNAIjQgACS4IWQi4CL8I9wjrCOUI/gicCNoIuwgQCb8IiAgFCXEIywgOCXEIDgm7CHUIAgnACMII+AgKCcIICgmtCLUI0QjrCOEIDAmWCKsIAQnmCK4I1wgNCX8IBgnJCHAIrgjwCMMICwnECNcI0wgECekIBwmrCLUI6wjsCM0I4AjyCH8IyggGCa4IDQnwCLgIAwmaCFkI/Qi4CJcI9QgRCY0I7QgACYcItwjZCOYI8wiZCIgI/AgFCZcIEQnqCLMI4gjICJgI/wjkCNoIHAlZCOUI7Aj+CMII3Aj4CFkIHAn9CKII6AjMCNMI6ggYCbsIDgkQCWwI+QjeCN4IEgmdCKsIBwkBCb0I8gjLCJYIDAn1CMUIzAjvCMMIEwkLCdsIGQnuCLEI+ggICZoIAwnnCLgI/QgDCdMIDwkECcMI0AgTCcQICwnPCMYILAn7CNUI7wgUCdUIFAn0CJ0IEgngCPkIEgneCNsI/ggZCcoI9AgGCbQIFQn5CN8IIAndCMgI4gjSCPAIJQnpCOwIIQn+CK0ICgkXCesIGwnsCPAIDQkeCbQI5wgVCfYICQkfCbEICAn/CPwI3QgWCbcI1ggzCeoIEQkYCRIJHQngCMwIJgnvCNAIAAkTCe4IGQkjCd0IIAkWCewIGwkaCeEI2AgqCREJ9QgxCdcIHgkNCewIGgkhCQYJJwnJCLcIMwnZCNcIBAkeCe4IIwncCAEJBwkkCe0I+wg5CQUJ/AgoCcsIIgkOCc8IKwnBCPAIHgklCcAILgmpCOcIAwkVCfII4AgdCRsJ6wgtCf8ICAk0CQcJ6QgyCdMIGAkPCfUIDAkxCc8ICwkrCekIJQkyCcwI6AgmCcsI8ggiCfsILAk5CakILgnWCMEIKgnYCMEIKwkqCeMI2Qg+CcYI4wgsCeYIKQnzCNYILgkzCeEIKgkMCfcIBQk3CeYIAQkpCf4IIQlDCa0IFwkCCckIJwnfCO0IPAkACfgI3AgwCQMJ/QgVCfgIQAkKCfcINwnrCCMJGQlECf4IQwkZCdwIIwkwCQsJEwlBCQ8JGAk7CeQINQnoCNoIEAkcCfMIRwnxCP0IHAkVCfwIFgkoCSUJHgkyCRAJIgkcCeIILwnSCA4JIgkQCfQIFAkGCdIILwkJCScJIAnfCPoIHwlGCfoIRgkICfkINgkSCfEIRwlOCfIIHQkiCeMIPgksCTAJPwn4CAYJFAknCfkIFQk2CQUJKAk3CSMJPQkwCRUJHAk2CRIJNgkdCQ8JOwk4CRsJQgkaCQ8JOAk6CQ8JOgkECfEITgniCBsJLQlCCR0JNgkiCesINwktCSsJRQkqCRwJIgk2CR4JBAlICe8IJgkUCQAJPAkTCegINQkmCfgIPwlACSAJSgkWCe0IOQk8CQsJQQkrCTEJDAlMCfMIKQlHCQEJJAlNCQcJMgkkCTgJPwk6CSMJRAk9CT4J2QgzCToJSAkECRQJJglVCRYJSgkoCTsJGAlQCT8JMAk6CQEJTQkpCRMJWQlBCSAJJwlJCTAJPQk6CRoJQglRCRQJYAknCTsJSwk4CTgJSwk/CSoJRQlPCSAJSQlKCeQI/wg1CRkJXAlECcAIAgljCcAIYwkuCRoJUQlSCRkJQwlcCR4JXQkyCTIJYgkkCQgJRgk0CScJYAlJCSwJaAk5CT8JSwlACQwJKglMCQkJLwlbCTIJXQliCSQJYgllCS4JaQkzCRQJVQlgCSwJPglvCTwJOQlnCUkJVAlKCS0JNwlWCSgJSglTCSQJWAlNCSgJUwk3CRoJUgkhCf8IVwk1CUMJIQlcCRMJPAlZCToJPQlaCeIITgkvCRgJEQlQCR4JSAldCSsJQQlFCSkJTQlfCUQJZgk9CR8JYQlGCS4JYwlpCSEJUglcCSQJZQlYCf8INAlXCUIJXglRCQkJWwlhCQkJYQkfCVwJZglECS0JZAlCCUIJZAleCTkJaAlnCREJMQlqCT0JZglaCVwJcQlmCSwJbwloCUEJWQltCSkJbAlHCTEJTAlqCTcJUwlrCSoJTwlMCTcJawlWCU0JXglfCU0JWAleCSYJcglVCUgJOglaCUoJVAlTCV4JbglRCT4JdglvCV4JZAlfCSkJdAlsCV4JWAluCS0JVglkCVgJZQlwCVcJcgk1CTMJdgk+CQoJQAl/CWoJewlQCWoJUAkRCUwJeglqCWIJXQlwCUkJdQlUCTsJUAlLCTMJaQl2CSYJNQlyCQoJfwkXCVEJbglzCVEJcwlSCTQJRglXCSkJXwl0CQIJFwmACUsJgQlACUwJTwl6CWIJcAllCVwJUglxCTwJZwlZCUAJgQl/CUEJbQl5CUEJeQlFCVQJawlTCUYJYQl3CUsJfgmBCUcJbAlOCV0JSAl4CUgJWgl4CVgJcAluCWMJgwlpCV0JeAlwCQIJgAljCUUJeQlPCVQJfQlrCUsJUAl+CVIJcwlxCVoJZgl4CUkJYAl1CU4JggkvCW8JdgmHCVcJRgl3CV8JZAl0CVAJewmGCS8JgglbCWYJcQl4CXsJagl6CWMJgAmDCXEJcwl8CXEJfAl4CRcJfwmACXMJbgl8CXAJfAluCXAJeAl8CVQJdQl9CVUJhQlgCWkJhAl2CVUJcgmFCVkJiQltCU4JbAmCCW8JhwloCWcJiQlZCWkJgwmECVYJawmKCVsJggmICXYJhAmHCWEJWwmICVcJiwlyCWAJhQl1CXIJjgmFCWQJVgmKCWQJjAl0CWQJigmMCVAJhgl+CWcJaAmJCU8JjQl6CYEJfgmQCYEJkAl/CXkJjwlPCXQJjAlsCXoJjQl7CWgJkwmJCWgJhwmUCWgJlAmTCVcJdwmLCYAJlQmDCU8JjwmNCYIJkgmICYAJfwmVCW0JkQl5CYcJhAmUCWEJiAl3CXIJiwmOCW0JiQmRCX8JkAmVCWwJkgmCCXsJjQmGCYkJkwmRCYMJlQmECWwJjAmSCWsJfQmKCYUJjgl1CYgJkgmWCYQJlQmUCX4JhgmXCX4JlwmQCYgJlgl3CXkJkQmPCYYJjQmXCZAJlwmVCYsJlgmOCY4JmAl1CYsJdwmWCZMJmQmRCY8JmQmNCX0JmgmKCZMJlAmZCYwJigmaCY8JkQmZCXUJmAl9CX0JmAmaCZUJlwmUCZIJmgmWCYwJmgmSCY0JmQmXCY4JlgmYCZQJlwmZCZYJmgmYCScYAAAtAQAAQQIAAI2t5ze67/GHnAYW8DKFKgs98K6J5wsv8LaHFgKs8DWEXAaE8J+MrwM08R2FIACO8PuFdA+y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FBQUFBQUFBQUFBQUFBT19fAUFBT19fD19fAUFBT19fAyMjQUFBQUFBT19fAUFBT19fAUFBT19fAUFBT19fD19fAUFBQUFBQSEhQUFBT19fASEhQSEhQSEhT19fASEhT19fD19fD19fAUFBQSEhQSEhT19fASEhT19fAUFBQUFBQSEhQSEhT19fASEhT19fD19fD19fASEhQSEhT19fAUFBT19fASEhT19fAUFBQUFBQSEhQSEhQSEhQSEhTz8+719fASEhT19fASEhT19fD19fDNzcn19fD19fD19fD19fD19fD19fASEhT19fD19fASEhQSEhT19fASEhQUFBT19fASEhQSEhT19fD19fASEhQSEhT19fASEhQSEhQUFBT19fD19fAUFBQSEhQUFBQSEhQSEhQSEhT19fASEhQUFBT19fD19fAUFBQSEhT19fD19fD19fAUFBT19fD19fD19fD19fAUFBQSEhQ/P0D19fASEhT19fASEhQSEhT19fASEhT19fAUFBT19fD19fASEhT19fD19fASEhT19fASEhQSEhT19fD19fD19fAaGhwUFBQUFBT19fAUFBQSEhQSEhT19fD19fD19fD19fD19fASEhQyMjP19fD19fAUFBQmJigSEhQUFBT19fASEhQrKy0SEhQUFBQSEhQSEhT19fD19fASEhT19fD19fD19fASEhT19fDz8+719fD19fASEhT19fASEhQUFBQSEhQUFBT19fASEhT19fAUFBQSEhQSEhT19fASEhQmJicSEhT19fD19fASEhT19fCXl5X19fASEhQSEhQSEhT19fD19fASEhQUFBT19fAUFBT19fD19fAUFBQUFBT19fASEhQSEhQSEhQSEhT19fASEhT09O/19fD19fAUFBT19fD19fBgYGAUFBRaWloSEhQUFBQSEhT19fD19fASEhQUFBT19fD19fASEhT19fD19fAUFBQUFBQSEhT19fD19fD19fD19fAUFBQUFBT19fAUFBQUFBQUFBT19fD19fD19fD19fAXFxkUFBT19fAUFBQSEhT19fD19fAUFBQSEhQUFBQUFBQUFBQUFBQSEhQSEhQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQAAAEAAgAAAAMAAQAAAAIABQAAAAUAAwABAAcAAgABAAMABgABAAYABAACAAgABQADAAUACgADAAoABgABAAQACQABAAsABwAFAAgADAACAAcADwACAA8ACAAFAAwADgAKAAUADQAFAA4ADQABAAkACwAHABAADwAKABEABgAGABIABAAQAAcACwALAAkAHwAKABQAEQAMAAgAFQAEABIACQAKAA0AFAALABcAEAALAB8AHQAPABkACAATABYADAAPABAAGQAJABIAIQAMABYADgANAA4AGgAGABEAEgARABQAGwATAAwAFQAUAA0AJAATADAAIwANABoAJAALAB0AFwAOABYAGgAWACIAHgAQABcAGQAWAB4AGgATACMAFgARACcAEgATABUAIAATACAAHAAJACEAHwAWACMAIgAIABkAFQAUACUAGwAgABUAKAATABwAMAAUACQAJQAZACgAFQAeAC0AGgAXADEAGQAeACIALQARABsANwARADcAJwAqACwAKwAkABoARwAcACAANgAqADMANAAqADQALAAYAC4ALwArACwAMgAXAB0AOAAlACQASAAsAD8AMgAdAEMAOAArADIAOQAgADsANgApAC8APgAXADgAMQAoABkARAA0AEIALAAaAC0ARwAoAEQAIAA1ADoAPAA1AD0AOgAqAEEAMwAZADEAUwArADkAKgA6AEAAPAAmAD4ATgAZAFMARAAzAEwANAAtAFEARwAwABwANgA0AFAAQgA6AD0ATQAtACIAUgAyAEsAOQAsAFYAPwAzAEEATAA1ADwASQA6AE8AQAAwADYAPQAqADkAQQBIACQARwBEADsAIAA6AEUATwA8AEAAWAAhAGIAHwA1AEkAPQA6AE0ARQAvAEYAPgAlAEgAGwA5AC8AQQAtAFIAUQA9ADYATQA5AEYALwA5AEsARgAvAC4AQQBLADIAXgBMAFAANAAyAFoAXgBKAFUALgA2AFcATQAiACMAWQA9AEkAMABBAFsATAAsAEIAVAA+AEYATgAyAD8AWgAdAB8AQwAsAFQAVgAuAFUAQQAxAGgAUwAbAEgANwBYAFwAPAASACcAeAASAHgAIQA2ADsAVwA8AFwAYQA8AGEASQAfAHAAQwAfAGIAcAA4AEMAbQAjAGMAWQAjADAAYwBMAGYAUABSACIAWQBBAFUAWwA/AFYAZwA/AGcAWgBLAF4ARgBFAE0AaQBGAF4ATgAwAEkAYwBJAGsAYwAxADgAaABMAHQAZgBUAEIAXwBIAHIANwBAAGAAWABCAGQAXwBCAFAAZABUAGUAVgBAAF0AYABfAGUAVABgAF8AWABIAIAAcgBFAGkAdwBFAHcATwBmAG4AUABfAGAAZQBAAE8AbwBJAGEAdQBJAHUAawBNAHMAaQBQAG4AZABdAEAAbwBWAGUAcQBIAEcAgABfAGQAagBgAF0AZQBfAGoAWABNAHYAcwBYAGoAXABPAHcAbwBNAFcAdgBDAHAAbQBoAIEAUwA3AHIAewBMAFsAdAA4AG0AhQBeAHwATgBlAF0AegBrAH0AYwBKAH8AVQBaAGcAigBVAH8AWwBkAG4AagBcAHkAYQBTAIEARABeAFoAfAA7AEQAggBdAG8AegBjAH4AWQBhAHkAdQBOAIQAbAA4AIUAaABcAGoAeQBjAH0AfgBmAIkAjQBmAI0AbgA3AHgAJwBEAIEAggBWAHEAjgBuAIYAagBmAHQAiQBOAHwAhABbAH8AgwBHAFEAkAB0AFsAiwB9AGsAhwBWAIgAZwBrAHUAhwBlAHoAcQBaAIoAkQB0AIsAiQCFAJ4AaABqAIYAeQBXAJIAdgBuAI8AhgB5AJMAdQBHAJAAgABaAJEAfABWAI4AiABnAIgAigBZAH4AUgBbAIMAiwBsAIQAlQBxAHoAlABXADsAkgB3AGkAmQBuAI0AmgCfAGIAIQBvAJwAegA7AIIAoABpAHMAlgCBAGgAngBRAFIAogBRAKIAkAB/AIwAgwB2AJYAcwB3AJkAbwB9AJcAfgCHAHUAnQB9AIcAnQB2AJIAlgBuAJoAjwBSAH4AmwBxAJQAjgB5AJgAkwB5AIYAmABtAHAAoQCEAKQAlQCDAKUAiwA7AKAAkgB7AK0ANwBtAKEAhQA3AK0AeACRAKMAfABvAJkAnAB8AKMApAB8AKQAhAB1AJMAnQCDAIwApQB9AJ0AqwB9AKsAlwCGAI8AqAB7AHIArQBpAJYAmQCeALUAgQB4AJ8AIQCcAKcAegCGAKYAmABSAJsAogB+AJcAmwCUAHoApwCUAKkAjgCWAJIArgCKALEAkQByAIAAsACGAKwApgCoAKwAhgCNAIkArwCOAKkAiACJAIsArwBwAGIA5ACZALQAnACVAKQAqgCRALEAowCAAJAAsACTAJgAtwCTALYAnQCaAKgAjwCjALoApACKAIgAsQCCALgAoACXALkAmwCLALIArwClAIwAuwCrAJ0AswCNAMAAmgCnAKkAlACBAMQAggCZAJYAtAClALIAiwByALAAyAByAMgArQCxAIgAvACTALcAtgCcAL0ApwCdALYAswCoAL4ArACaAL8AqACjALEAugCNAK8AwACeAIUAzACkALoAwQCYAKYAtwCFAKEAzABiAPcA5ABwAMYAoQCaAMAAvwCIAKkAvACcALQAxwCsAL4AwgCCAMQAuAC3AKYAxQCmAKwAxQCkAMEAzQCpAMMAvACvALIAwAC6AMoAwQCBALUAxACeAMwAtQCnAMkAqQCnAL0AyQCcAMcAvQCoAL8AzwCxALwAywCkAM0AqgCoAM8AvgCiAJsAzgC3AMUAtgCsAMIAxQCxAMsAugCWAK4AtACgANMAkgC4ANMAoACXAKsAuQCQAKIAzgCpAMkAwwCrALMA1AClALsAsgCuAJIA1gC+AM8A0ACyANIAwACwAJAA5QCbALkAzgC+ANAAwgCrANQAuQCSANMA1gC9AMcA0QC/AMAA1wCyALsA0gDAANIA1wCzALYA1QDBAMoA3ACQAN8A5QCQAM4A3wBwAOQAxgC/AOIAzwDFANoAtgDLALwA3QDCANgAxQCuAOcAtAC2ANoA2wC2ANsA1QDFANgA2gDJANkAwwDQANgAwgCtAMgA4QCtAOEAeAC/ANcA4gC9ANEAyQC6AMsA5gCfAPcAYgCzANUA1ADLAN0A5gDIALAA8AC7AOgA0gDMAPQAtQC7AO0A6AC8AMMA4AC8AOAA3QDDANkA4ACwAOUA8ADYANAA3gDHAOoA0QC0AOoAxwDKALoA6QC1APQAxADJANgA2QDaANgA7ADEAPIAuADZANgA3gDJANEA2AC6AOYA6QDQAM8A3gDYANEA7ADZAOsA4ADeAOsA2QDPAOsA3gDOALkA9QDaAOwA2wDVANsA7gDVAO4A1ADPAOIA6wC0AOcA6gDBANwAzQDIAPAA4QC5AOMA9QCuANYA5wC4APIA8QChAPwAzAC5ANQA4wChAMYA/ADOAPUA3wDEAPQA8gDXANIA6ADRAOoA7ADvAPMA6ADKAPYA3ADWAP0A5wDNANwABAHoAO0A7wDMAPwA9ADKAOkA9gDWANMAAAHiANcA+QDmAN0A/gDmAP4A6QDbAOwA+gDcAPYAAQHiAPkA6wDGAOQAAgHoAPMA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AAwACQAQAAUAAQAMAAcADQAFABUABAAPAAsACgAIABEABQAQABUACAAGABIACAASABEABwAXAA8ABgALABYABgAWABIACgARABMACgATAA4ABwAMABcADgATABkADQAUAAwACwAYABYACQAOABsACQAbABAADgAZABsACwAPACQAEwARACEADQAVACUAEAAbACMAEQASACYADwAXAC4ADwAuACQAGQATAB4ADQAlABQAEQAmACEAFQAQACMAFQAjACwAEgApACYAGwAZACIAHgATACAAEgAWACkACwAkABgAFwAMACgAFAAoAAwAHgAgACcAFQAsACUAHAAtAB0AHgAnAC8AGwAiACMAIAArACcAHgAvABkAFgAqACkAEwAhACAAFAAlADMAIwA0ACwAGgAwAC0AIAAhACsAIwAiADIAHQAxAB8AKQAqAD0AGgA4ADAAHQA1ADEAFAAzACgAHQAtADUAIQA2ACsAIgAZADoAFwAoADsANAAjADIALwA6ABkAKwA+ACcAMQA8AB8ALwAnADkAIgA6ADIAKgBBAD0AJgApAEYAIQAmADYAJQBJADMAJQAsAEsAJQBLAEkAJwBAADkAJgBGADYAKQA9AEYAKAAzAE8ALgAXAF8AFgBSACoAKwA2AEoANQBIADEAKgBSAEEAKwBKAD4AFgAYAFkAPwBCAEUAJwA+AEAAPwBDAEQAPwBEAEIALQAwADUAPwBFAEMAQgBEAEwAOQBAAEcAGAAkAFkANQAwAE0ANQBNAEUAMAA4AFMARwBOADkANQBFAEgALwBQADoALwA5AFQALwBUAFAAMABTAE0AQwBFAE0AQwBbAEQASABFAFEARQBCAFUARQBVAFEAFgBZAFIAMwBJAE8ARwBAAFYATwA7ACgAPgBKAGUALAA0AEsAOQBOAFoAQwBNAFcAQgBYAFUARABbAF4AQwBXAFsATgBdAFoAMgBiADQARwBcAE4AOQBaAFQARwBWAFwARABeAEwAVQBgAFEAMgA6AGIAQgBMAFgAOwCAABcAPQB3AEYAPQBBAHcASABRAGYAXgBbAHAAOABzAFMANABoAEsAMQBIAGQAWgBdAGwANABiAGgATABeAGMAVABaAGcAVABnAHEATQBTAFcAUQBgAGYAWABqAFUASQB5AE8ASABmAGQAUABuADoAJAAuAFkAOgBuAGsATgBcAF0AMQBkADwAWgBsAGcAOgBrAGIAPAB6ADcANgBGAHYASQBLAHkAVgBAAHUAVABxAFAAQAB0AHUAUwBzAHsAPABkAHoATABpAFgANwB6AGEAVgB1AFwAVQBqAGAAYwBeAHAAWwBXAHAAXABtAF0AWABpAHIAWAByAGoATABvAGkANgB2AEoAXQBvAGwATABjAG8AbABvAHgAbwBdAGkAPgBlAIEAYACCAGYAVwBTAHsAYwBwAHwAYwB4AG8AYwB8AHgAQAA+AIEAQACBAHQAeAB+AGwAXQBtAH8AaQB9AHIAYABqAIUAbAB+AGcAcABXAHsAQQBSAIcASwCJAHkAXAB1AG0AXQB/AGkAUgBZAIYAUgCGAIcAcAB7AIMAcgB9AIQAcACDAHwAaQB/AH0AdQCLAG0AZwCMAHEAOwBPAIAAcgCEAGoAZQBKAJkAggBgAJIAbQCIAH8ARgB3AHYAgwB7AJcAdQCUAIsAfgCKAGcAeACTAH4AZABmAHoAYACFAJIAZwCKAJAAfQB/AIgAfQCIAI4AcQCMAFAAbgCYAGsASwBoAIkAfQCOAIQAagCEAIUAfACWAHgAeACWAJMAUACNAJgAbgBQAJgAZQCZAJsAhQCgAJIAdACUAHUAZQCbAIEAfgCTAIoAawCYAKIAcwCaAHsAZwCQAIwATwB5AKEAQQCfAHcALgBfAFkASgB2AJ0ASgCdAJkAegCPAGEAUACMAJ4AQQCHAJ8AZgCCAHoAigCcAJAAUACeAI0AFwCAAN4AewCaAJEAhACOAKMAewCRAJcAbQCLAIgAWQC+AIYAWQBfAL8AWQC/AL4AcwCVAJoAgwCmAHwATwChAIAAdACBAKcAhwC4AJ8AlgB8AKYAjwCpAKQAkACoAIwAkACcAKgAlwCRAIMAYgC3AGgAdgC6AJ0AdgB3ALMAdgCzALoAjQCrAJgAawCiALcAegCpAI8AYgBrALcAegCCAKwAaADBAIkAhQCEAKMAhQCjALYAkwCWALEAggCuAKwAdACnALQAlgCmALAAiwCUALIAiwCyAKoAkQCaALUAjgCIAK8AiAClAK8AdwCfALMAowCOAK8AjACoAJ4AegCsAKkAiACLAKUAkwCxAK0AkwCtAIoAiwCqAKUAggCSAK4AigCtAJwAlQC5AJoAkQC1ALsAeQCJAMMAgwC9AKYAkQC7AL0AkQC9AIMAlgCwALEAkgCgAK4AnwC4ALwAaAC3AMEAdAC0AJQAeQDDAKEAngCoAMAAhQC2AKAAmgDCALUAiQDLAMMAhgC+AIcAmgC5AMIAgQCbAKcAqQDFAKQAmACrAKIAnACtAKgAngDHAI0AnwC8ALMAuQDKAMIApQDGAK8ArgCgAMkAmQCdANIAmQDSAJsAiQDBAMsAowDEALYAqwCNAMcAowCvAMQAFwDeAF8ApADFAM0AqQCsAMUArQDOAKgApgDIALAAoAC2AMkAvQDIAKYAhwC+ALgAngDAAMcAlAC0ALIAnQC6ANEAuwC1ANQAmwDTAKcAswC8AOMAqADOAMAArQDMAM4ArwDGAMQApQDQAMYArQCxAMwAqgDPAKUArACuAMkAsADIANkAsADZALEAvQC7AN0AvQDdAMgAuwDUAN0AtwCiAOgAtgDEANUAswDjALoAmwDSANMAzQDFANsAxwDaAKsApQDPANAAtgDVAMkAtACnANwApwDTANYAtADcALIAqgDYAM8AvwDXAL4AuQDhAMoArADJAOAAtwDoAMEArADgAMUAoQDDAOwAoQDsAIAAtQDCANQAsQDZAMwAsgDYAKoAnQDRANIAzgDMAOYAvgDXALgAugDjANEAyADdAOQAxgDQAOoAxADnANUAxADGAOcAzADlAOIAwwDLAOsApwDWAN8A2QDlAMwApwDfANwAxwDAAO8AzADiAOYAwwDrAOwAygDtAMIAwADOAO8AxQDgAPEA2gAAAasAxgDqAO4AzgDmAO8AxgDuAOcAyADwANkA6gDQAM8AygDyAO0AxwDvAPMA1ADCAPQAygDhAPIAyQDVAPgA1AD0AN0A2gDHAPMAogCrAAAByADkAPAAsgDcAPYA2wDFAPEAuADXAP4AuAD+ALwAyQD4AOAA2QDwAOUA3QD9AOQAwQDoAPcAsgD2ANgA0gD/ANMAXwACAb8A0wD/APUAzwDYAPYAogAAAegAywDBAPcAywD3AAEB5QDwAO4A0wD1ANYAgADsAAoB5gDiAO8A4AD8APEA3gCAABsB3QD0AP0AwgDtAPQA6wDLAAEB7gDqAOUA2wDxAOkAzwD2APsA5QDqAPkA1gD1AN8A7gD6AOcA7gDwAPoA5QD5AOIAvwACAdcAvAATAeMA5AD9AAUBvAD+AAgBzwD7AOoA8wADAdoA5AD6APAA5AAFAfoA6gD7APkA4wATAdEA5wAEAdUA3ADfAPYA1QAEAfgA2gADAQABgAAKARsB4gD5AO8A8QD8AAYB8gAGAe0A9QAQAQ4B0gDRAP8A7QAGAQcB8wANAQkB8gALAQYB3wD1AAMB7wD5AA0B5wD6AAQB8wAJAQMB7wANAfMA8QAGAQwB3wADAQ8BAwEUAQAB9QD/ABAB7QAHAfQA+QD7AA0B4AD4ABEB8gASAQsBvAAIARMB9QAOAQMBBgH8AAcBBgELAQwB+wD2AA8B9gDfAA8B4AARAfwAAwEJAQ8BAAEYAegA9AAFAf0ABwH8ABYB6AAYAfcADQH7AAkBXwDeACUBBwEWAfQA9AAWAQUB+wAPAQkB8QAMARUBAwEOARQB+gAXAQQB+AAEAREB0QATAR0BEwEIARwBBQEXAfoA1wACARkB/AARARYBBAEXAREB/gAZAQgB/wDRABoB1wAZAf4ABQEWARcBEQEXARYBEwEcAR0B0QAdARoB9wAYAR4BAQEfAesA/wAaARAB6wAfAewACgHsACAB3gAbASUB9wAfAQEB9wAeAR8BXwAlAQIBDgEQASQBGQEiAQgBGAEUAR4BCAEiARwBGgEhARABDgEkARQB7AAfASABAAEUARgBAgEjARkBGwEKASkBHQEcASgBJQEnAQIBHgEsAR8BHQEoARoBGQEjASIBIQEkARABAgEnASMBIAEpAQoBGwEpASUBHgEUASYBJAEhASYBHAEiASgBHgEmASwBJgEUASQBIQEqASYBGgErASEBIAEfAS0BIAEtASkBGgEoASsBHwEuAS0BIQErASoBHwEsAS4BJQEpAScBIgEjASgBLAEmASoBIwEvASgBLAEqAS4BJwEwASMBJwEpATEBJwExATABKAEvASsBIwEwAS8BKQEtATEBKgErATIBKwEvATIBKgEyAS4BLQEuATEBLgEyATEBMQEyATABLwEwATIBJRcAACEBAAAoAgAA41rlN0jzRwCFAJDz/gCuB7zzQgK9/Tr0Y/oKA0P08gVg+/j0Mv4DCk/1evQ7/yz3Ru64+Av4X+7u9OH1IvbwA9L2Ofo/98z2z/7jDZH2nob3Ceb2+oUcBfT2r4niBFP3y4R2Dm73+fJAA5n3te0M/Dj3sIlsDDb4IQJ29UH4G4fM/ob46I9/AgD55ot5/Rb45oQHASf5Quin8sr4yIf+E5r48ZDHBtv4to5NDVP554QGFhf5LfoIDJP51IMcAZD5terI+h75dYNUECL5MvOG8oH5V+9TATX7M4U3+5f5Yecs7av6nwPt88v6RZUhCGX5n+An6ef5NuOw5Pj5ppN3A6X6dttq56T7UgE3FJf6Gol0+lf6y+UV8nj6Huzg6uf6/9nM7Kr6dPga8uv6z47G+078cYbuGQz7EvJd7oD6TeaD5Hn8hpjM/bn7YpLNDzr9dIOOGLf72+Hv7g38guRn8jv7fuDw4q37wN4Z7tz7JuSd4S38ZPYTCmn8BuqU+1n85c187k77y6TD/eX7sqL9+d/97Pp18b37EagP+UT+5oRdG2n7N4lvF3r8hJYgC8X7UuvE5u/8keZm4Wj855tUAx38yJvMAOD8EIPhD2X8Paez/4QDJoP++if+Ru5yAWH+LQDP8jb9zYPK+4z+3wgxHMj8Za+5+l792szz81T8f6b79pr9dtFo6VH+sN574QH9kodH+BH94MDR9S7985pF+zf9MLUq9kn+cvPQ7BX99cDc88H9lo1N+Or9DeKD4M//j5RMEhz/wuC971X+JNHE82P+Y+O08W3+3Z6vBfD+IJdd+Rv+O7BH/Qv+18NY8KL9fbDQ9An+0uwE5sT/kYbXG5EA244BF9r+d+hB4X7+JbsI+r3+RZndC5z//s506Wz+vKJi9PkAS4X39in/qLOX8rb+EKeLAsf/9txp8GL/NJuC97MC1IPLG/7/YoqR9q3/P73g8AwATeUR4DMAi8Zl7WUACZcUDwsBV/YYCqQAD+h19w8Am8GR+ewA6M569UYAIbHC/uoAQ9Xi5fwBz5Zr97AA/6Hf8p4AG/FE6hwBLPD7AtUAZOq54ikB86yp8fcB6oNy+AgCwp/1BxoB/t4r4d4BYf8AE3MCQuTh8LYBsrtj8JkDt+GQ7v8DRbbC/awCB67+ABQDj+P44CADU5oa9gkFe4UhHfoCO/ce8IIDyecE4skDeoex9YkDaP448w0EE5SFFHQDSvD86toCIssl61kEn8pz9qgDaadX8coDloyNGY0DBJynDMkDNNhK8SUJAIOiAJYEnpd0EAQD2KLZ8VcDnepU5AUELcUT7qkEOrSV8VsEut1g438EqvN5BUYF67st8S8F84wn9lMFuL3y+o4FnJYG97oEn9C56S0FMe7q+5EFMYhDHMsFJuVi7VoFZ93L7QkG4/OC8R0GCqfd8dQGQK8LAOMGd6FvB4sF9Zre9ZsGeaEC878FwPu0DboFm+Gr41kFlvnn8noH7paKEecF6cw89NMFF+xm69IFuuf75JQFZOsO9RQIWYrb9R4GY8S67zsGHtAG7A4Gu+yh7uQHr4ySGSIIqaNqBTAIAYOnFokGse1L81YIUpydDKoJO4Tx99EH/YYL9oYHUP+i9QcH4+L15t0G+dQ07fcGgcyN8tgH+vcTCLMHzLSV8+sH371x8xYJ35pP9zELhfhNAtQInK+a/oYIQvqI9qII0vSL9/4HMcMr9IIMgIMYGmEJSaQI9LIIQYSxHFUJpPSO+4sJM7V3+owKs/mEBqYKfocKHD8KrgL7EL8JGrHh9fQJmpJj968LF6LzAywKZrNV+EMLyYxV98oJKpRIFG4KwqkS9dwLP5ePD3AMbpy5CrcLnqrQ/e0LP5x6+dMLIYj69q0MQ6mQ+o0Mu5Zw+SoNPpXFEaAN54Qe+Y0MbP4J/SQMTKZz9+AN5ooJGcMMbIX6G+wMNpKsFAgQaITTGVIOj4NV/DwOE4+O+coMH/1ABjENEaLDAJUNIv7cATENsKIX+2EO1p26/ssOS5uVCXEQI5suBtYPPJzBAq8OzQFvBc8PbpXE+6AQRJasC+APTYuH+UkRIIObBUQQbYYuGs8QH43sFXURoZbe/sgQlpA1/KkT7YP2FMERvYZT+98QcJLYEf8TUYMsEI4SxZP1DcgTGIXF/tkS0ZSMB0ESvpZnAecSt4y2/NAT14NpAW0TxYcmF8kSEpJhAKQV/4WVFHATk5O2BJQU/ovv/sYUJIttE0QWxo0WDdIVKofeALEVkI0EAmoW2oNqCykXEox0CD0XdIX2BWEXYYV5EF8X2IiZDxYY94e3CDEYIYZ8C/Hx7D8/QBISFPX18BISFPX18PX18BISFBISFPX18PX18PX18BQUFBQUFBQUFBQUFPX18BUVFxQUFBISFBQUFBISFBQUFBQUFBISFBQUFBISFBISFBQUFPX18BQUFLu7uBQUFPX18M3NyRQUFBISFBISFPX18Ofn4hISFPX18PX18IKCgRQUFCkpKxISFPX18PX18BISFBQUFPX18BISFPX18PX18BQUFBoaHfPz7vT07/X18BISFPX18PX18BISFBISFBISFPX18BISFBQUFBQUFPX18BISFBISFPX18PX18BQUFBISFBQUFPLy7fX18BQUFKamoxISFBISFBISFO3t6PX18BQUFObm4fX18PX18PX18NbW0hQUFBISFPX18MvLx6WlovT07/X18PX18BISFBISFBISFBISFBQUFBISFBISFPX18PX18BISFBISFBQUFPX18BISFPX18PX18BQUFBQUFPX18BISFBISFPX18PX18O/v6icnKRISFFVVVfX18PX18BQUF9zc1+7u6RISFBISFBQUFPX18PX18PX18IeHhvX18BISFPX18BISFBISFPX18BQUFPX18BISFBQUFPX18PX18BQUFxISFBISFBISFBQUFPX18PX18BQUFPX18BISFBISFBISFPX18PX18PX18PX18BQUFPX18PX18B0dH52dmxQUFBISFPX18PX18BISFBISFJGRj/X18I6OjfX18BISFPX18PX18BISFBISFBISFBISFBQUFBISFBISFBISFBQUFBISFBQUFBISFPX18BQUFBQUFPX18BISFPX18BISFPX18PX18PX18PX18PX18BISFPX18PX18BISFBQUFBISFBQUFPX18PX18PX18BQUFFdXWE5OT/X18BISFPX18BQUFPX18BISFPX18PX18BISFPX18BQUFBISFPX18PX18BQUFPX18BISFBQUFBQUFPX18BQUFBQUFBISFPX18BISFPX18BISFPX18PX18PX18PX18BISFPX18PX18BQUFBQUFBQUFBQUFPX18BISFBQUFBQUFPX18BQUFPX18BQUFPX18PX18BQUFBQUFBQUFPX18BQUFPX18BQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFAEAAAADAAMAAAAGAAEAAwAFAAIABAAIAAAAAgAHAAAABwAGAAQACgAIAAMACQAFAAMABgAJAAIACAAHAAUACQALAAkAEAALAAYAEQAJAAcAEQAGAAkAEQAQAAwADgANAAwADQAPAAwAEgAOAAwADwASAA4AEgAVAA0AFwAPAA0ADgAUAA4AFgAUABQAFwANAA4AFQAWABUAEgAaABIAGQAbABIADwAZAAcAGAARABIAGwAaAAsAEAAdAA8AIAAcABAAIgAdABEAHwAQABAAHwAiABkADwAcABcAIAAPAAgACgAhABMAJQAKABQAIwAXABUAGgApABgAHwARAAoAJQAhABoAGwAmABcAHgAgAAcACAAkABcAIwAeAAcAJAAYABsANgAmABQALAAjABkAHAAyABoAJgApABQAFgAsACUAMAAhABgALQAfABYAFQAxACcAJAAoABYAMQAsACEAMAAzACQACAAuACcAKAAqABUAKQAxACEAMwAuACEALgAIACQAJwAvAB4ATQAgACQALgAoAB8ALQA5ACgALgA0AB0AIgA9ACQALQAYACkANQAxACcAKgAvACUAQgAwABkAMgBFAC8AOwAkACIAHwA+ABwAIAA3ACQAOwA4AC0AJAA4ABkANgAbACgANAA8ACgAPAA6ACgAOgAqACIATgA9ACAATQBLACAASwA3ACMAUAAeAB0APQArACIAPgBOACkAJgBJACYANgBGABwARAAyABkARQA2ADoAVQAqADgAOQAtADQASAA8ABwANwBEAC8AKgA/AC4AMwBHADQALgBHADQARwBIADkAPgAfACUATwBCAEAAQwBBACkASQA1AEAASgBJACMALABXAEAASQBMAEEASgBAACwAMQBdACwAXQBXADoAPABeADoAVgBVAEkASgA1ACYARgBJADsALwBTAEAAUgBDAEAATABSAEMAVABBADMAWwBHADgAYgA5ADoAXgBWAEEAWQBKADgAOwBgADMAMABbAC8APwBTADYARQBfADEAZABdAEoAWQA1AD8AWABTAEgARwBrAFMAYAA7AEMAUgBaADIARABpAFMAYQBgADEANQBkAE0AHgBQAEMAZwBUAEkAYwBMAD4AOQBiAEEAVABZAFIATABlAD8AKgBVADwASABeAFsAaABHADgAYABiAD8AXABYAEUAMgBqADAAQgBbAEcAaABrAEMAWgBnAE4AewA9AEkARgBjAFwAPwBmADYAXwBGAFUAVgBuAFkAVABvAFoAUgBYAFgAXABaAGAAYQBzAFQAcQBvAEYAbQBjAGMAcgBMAFgAbABTAD8AVQBmAFgAUgBsAFQAZwBxAFIAZQBsAEUAagBfAFkAZAA1AF0AdgBXACMAVwBwAFkAdABkAFwAZgBaADcAdQBEAEwAcgBlAFkAbwB0AF4ASAB4AFcAdgBwAE4AhAB7AD4AfABOAGYAdwBaAGcAWgBxAFoAdwBxAGYAVQB5AEYAegBtACMAcABQAFUAbgB5AD0AewBRAGEAfgBzAGwAfQBTAEsATQCfAEgAawB4AGgAhQBrAGIAfAA+AF8AegBGAGYAeQB3AFsAgwBoAGwAZQB/AG4AVgCAAFMAfQBhAF4AiQBWAF4AeACJAHEAhgBvAHAAhwBQAG8AhgCCADIAaQBqAG0AiABjAGQAdACBAHIAfwBlAFYAiQCAAG8AggB0AHEAdwCGAE4AfACEAGIAiwB8AGIAYACLAFEAewCKAGEAfQB+AGgAgwCFAGwAfwB9AGQAgQBdAHIAjwB/AFAAhwBNAEQAkgBpAGAAcwCNAF0AgQB2AHoAXwCgAE8AkwBCAHQAggCRAGMAiAByAIkAeACQAG0AegCIAHcAjACGAEIAkwBbAGoAaQCcAF8AagCXAHAAdgCVAEQAdQCSAHgAawCUAHIAiACPAGsAhQCUAFsAkwCDAIAAiQCZAG4AgACZAHcAeQCMAH0AjgB+AHMAngCNAHQAkQCBAH0AfwCOAIIAhgChAHoAnQCIAIMAogCFAHgAlACQAIUAogCUAIkApQCZAH4AmgBzAHMAmgCeAE8AlgCTADcASwDEAG4AmQB5AHkAmQCjAHkAowCMAIwApACGAHYAgQCqAH8AjwCOAIIAoQCRAHYAqACVAIQAfACmAHwAiwCsAIMAmACiAIQApgB7AGAAjQCLAGoAnACXAIMAkwCYAF8AlwC5AJAApQCJAF8AuQCgAKMApwCMAIwApwCkAH4AjgCpAIYApACbAH4AqQCaAIYAmwChAIEAkQCqAJwAaQCtAGkAkgCtAHoAoACdAHYAqgCoAIoAewC2AKEAtQCRAI0AngCvAJYAuACTAJkApQCrAHsApgC2AKgAvgCVAEsAnwDEAJsApACxAI8AiACyAJkAqwCjAIgAnQCzAJgAkwCwAIsAjQCuAJsAsQChADcAxADWADcA1gB1AKUAkAC3AIcAcADHAJoAugCeAK0AwgCcAKcAowC/AJEAtQC0AKwAiwC9AJgAsAC7AI4AjwCyAJAAlAC8AIsArgC9AKIAmAC8AKIAvACUAJAAvAC3AJUAyABwAIgAswDDAJ0AoADGAJMAuACwAIcAxwBNAJUAvgDIAJ4AugCvAKYAfADNAIgAwwCyAI0ArwCuALAAwQC7AJgAuwC8AKsApQDAAJYAyQC4AKUAtwDAAJEAtACqAKsAwAC/AKMAqwC/AJ0AxgCzAHUA2ACSAHwArADNALYApgDNAKEAsQC1AKkAjgCyAL0ArgDBAL0AwQDFALoAzACvAK8AzADLAJwAwgCXAKQApwDOAK8AywCuALsAwQDKALcAygDAALgAyQDTAKkAsgDSAMEArgDKALQAtQDQALEApADXAKwAvQDRAHAAyADHALsAygC8AMAAygDLALcAvADKAK0AkgDcAKkA0gCaAKcAzwDOAKAAuQDGAJoA0gC6AL8AzwCnALgA0wCwAKQAzgDXAL8AwADPAK4AywDKAMEAsADUAMEA1ADFALoA0gDMALUAsQDXAKwA2wDNAKoA3wCoAL0AxQDZAL0A2QDRAM8AwADLAHUA1gDYALQA0ACqAMUA1ADZAMwA1QDLAMsA1QDPALAA0wDUAJcAwgDjAM0A3QC2ANIA2gDMAK0A3ADCAKwA0QDbAMcA9ABNAMgAvgDpALIAwwDgAKgA4gC+AKgA3wDiAMwA2gDVAJcA4wC5AM4AzwDeAJIA2ADcALkA4wDsALkA7ADlAE0A9ACfALUA1wDQALIA4ADSALMAxgDmAM0A2wDdAM8A4QDeAM8A1QDhAM4A3gDkANUA2gDhAKoA0ADrALMA5gDDANcAzgDkANAA1wDoAL4A4gDpANIA4ADnAKoA6wDfAMYAuQDlANMA7gDUANoA0gDnAMIA3ADwANgA8QDcANoA6gDhAMYA5QDmAMgA6QDHANoA5wDqAOMAwgDyANgA1gDzANcA5ADvANcA7wDoANQA7gDZAOQA3gDvAMIA8ADyAMMA5gDgAN8A6wD1AMcA6QDtAPQAAgGfANAA6ADrAN4A4QDvAOIA3wD1AN0A2wD2AMcA7QD0AOMA8gDsANkA+ADRAMQAnwACAdgA8wDxAOoA5wD3AOEA6gDvANkA7gD4ANEA9gDbANEA+AD2AOcA4AD3AO8A+QDoANwA8QADAdwAAwHwAOAA5gD7AOgA+QD6AO8A6gD5AOIA9QABAesA6AD/APgA/gD2AOoA+gD5AOYA5QAAAeoA9wD6AOAA/QD3AOAA/AD9AOAA+wD8AOYAAAH7AOIAAQHpAPcA/QD6AMQAAgEKAcQACgHWAO0A6QAIAf8A6AAFAeUA7AAAAegA+gAFAesA/wD1APIA8AAEAekAAQEIAfEA8wADAQcB8wDWAOwA8gAJAf8ABgH1ANYACgEHAfIABAEJAQAB7AALAewACQELAQEB9QAPAe0ADAH0APQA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Zfv9BWTycAQfBe6Rofu1BFukxf4iBWLfrux1BXWUxQiOBXPXZuvLBOSfAP7XBVLjmO1xBs2FsxZVBTTq1uUzBaDXAejuBfHlLvLbBSQEWRUHBjPpnvhiBu2SmP8oBrH+1fL5BSOSygwQBuGV9ANhBhXhhuMEBz/hDOaaBn6DxhHuBluSLAStB4SI9BKOBsXm/OV7B8/2yfLbBn/une4XCOGEyf7sB3eD3gcVB4GEvxT0BnXi1+nqBnmLEfvmBiDpDuxwB63owPEsCACQbwc+CA2P7gDmB7SOqgsrCHftkPziCHgE+xJeCCr2dQZRCHOIvf15CVeFSQ7NCK0AFPUHCQiEAgoWCvX0ffeYCabu3/giCXqITA7ACYLv9ftyCe6HMQLUCZuFLge3CcKJ5wawCaLx/P8VC6v5pQWWCi8DU/fPCxb3jPzcC0n30v8yDCEAEwmRDHMGV/sWDZD+XAJaDcADDP8UFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQSEhQUFBQUFBQUFBQUFBQUFBS/v7sUFBT19fD19fAUFBQUFBQSEhQUFBQUFBT19fD19fAUFBT19fASEhQUFBT19fD19fD19fAUFBQSEhQUFBT19fAUFBQUFBQSEhT19fAUFBT19fAUFBT19fD19fD19fD19fAUFBT19fDV1dH19fD19fAiIiQUFBT19fASEhT19fASEhQSEhT19fAUFBQSEhQSEhQSEhQSEhT19fAUFBQUFBT19fD19fASEhQUFBT19fD19fD19fASEhT19fD19fASEhR2dnX19fD19fD19fASEhT19fD19fBQUFH19fASEhT19fASEhQUFBT19fASEhQUFBQUFBQSEhSFhYQSEhQUFBQUFBT19fASEhT19fASEhSzs7ASEhQSEhT19fASEhT19fD19fD19fD19fASEhT19fD19fAUFBQSEhQSEhQSEhQSEhQSEhQSEhT19fASEhT19fASEhQSEhT19fD19fD19fD19fASEhT19fD19fASEhQUFBT19fASEhQ/P0D19fD19fD19fAUFBT19fD19fASEhT19fD19fDq6uUSEhQSEhT19fD19fAUFBT19fASEhT19fD19fASEhQSEhQSEhQSEhT19fCOjo319fAUFBT19fAUFBT19fD19fAUFBQSEhT19fD19fD19fAUFBT19fAUFBQSEhT19fASEhSqqqgSEhQSEhT19fDGxsMSEhQUFBQSEhQUFBQUFBT19fD19fDy8u319fD19fD19fASEhQSEhT19fAUFBQSEhT19fASEhQUFBQUFBQUFBT09O/19fD19fD19fAUFBQSEhQSEhT19fD19fASEhT19fD19fD19fD19fD19fASEhT19fBWVlb19fAUFBT19fASEhT19fASEhQSEhQSEhT19fDn5+ISEhT19fD19fD19fD19fAhISMUFBQSEhT19fCKiol4eHf09O/19fD19fD19fD19fBtbW0/P0AUFBT19fAUFBQSEhT19fASEhQUFBQUFBQUFBQSEhQUFBQSEhQSEhQSEhQSEhQUFBSgoJ0aGhz19fAUFBQUFBSbm5kUFBT19fASEhQUFBQSEhQUFBQUFBQUFBT19fD19fASEhT19fD19fD19fASEhT19fASEhQAAAMAAQAAAAQABgAAAAEABAAAAAYABQAAAAUAAgADAAgAAQAEAAEABwAAAAIAAwAFAAoAAgACAAoACQAEAAwABgAEAAcADQAEAA0ADAAFAAYACwAIAAMADwABAAgADgABAA4ABwAGAAwAEQACABAAAwAFAAsAEgAFABIACgACAAkAEAAGABEACwAIAA8AFQAIABUADgALABEAEwAMABQAEQADABAAFgANAAcAGAANABcADAATABoACwALABoAEgAMABcAHQAHAA4AGQAHABkAGAAJAAoAHAAMAB0AFAADABYADwARABQAGwANABgAFwAKABIAHAASABoAHgARABsAEwAVAA8AKAAZAA4AHwAcABIAHgAaABMAIQAaACEAIAAJABwAIwATACIAIQAaACAAHgAcACcAIwAQAAkAIwAPAC0AKAAUAB0AGwAWAC0ADwAeACAAJgAcAB4AKQATABsAIgAQACUAFgAjACUAEAAVAB8ADgAmACAAKgAhAC8AIAAeACYAKQAXADEAHQAXABgAKwAcACkAJwAiADAAIQAZADIAGAAhADAALwAiAC4AMAAiABsALgAdADMAGwAYADIAKwAXACsAMQAfADIAGQAgAC8AKgAvADAANAAbADMANQAjACcAJQAbADUALgAVAEUAHwAnACkAOAApACYAPAAdADEAMwAlAD8AFgApADwAOAAyAEYAKwAkACwAOwAkADsAOQAfAEUAMgA0ADoALwArAE4AMQAxAEwAMwAmAEQAPAAwAEAANAAvADoAPQAnADgASgAnAEoAJQA6ADQAQQAmACoARAA0AEAAQgAsADYARwA9AEMALwA2AEgARwBBADQAQgArAEYATgAxAE4ATQAsAEcAOwAwAC4AQABCAEAASQA6AEsAPQBBAEsAOgAuAE8AQAA2AD4ASAA8AEQAWgBDAFEALwAvAFEAKgA9AFAAQwAVAGYARQAzAEwANQAuADUATwBHAFkAOwA4AGcASgA7AFQAOQAVACgAZgA3ADkAWAA3AFgAUgA7AFkAVAA9AEsAVQA9AFUAUABRAFwAKgBDAFAAVgBDAFYAUQAxAE0ATAAqAFwARABAAE8AWwBBAEIAVwAyAGEARgA8AGIAOABIAD4AUwA5AFQAWAA8AFoAYgBCAEkAXwBCAF8AVwAlAEoAXgBBAFcASwAyAEUAYQBJAEAAWwBJAFsAXQAWAD8ALQBOAG8ATQBGAHgATgBLAGAAVQBEAFwAagBJAF0AXwBbAE8AZABGAGEAeABMAE8ANQAlAF4APwA4AGIAZwBRAFYAawBRAGsAegBYAFQAdABYAHQAhQBWAFAAawBLAFcAYwBLAGMAYABRAHoAXABMAHYATwBgAGgAVQBNAHYATABgAGUAaABEAGoAWgBKAGcAXgBYAIUAUgBTAGkAcwBbAGQAggBPAIYAZABIAG4ARwBOAHgAbwBIAFMAcwBSAIUAbABPAHYAhgBbAIIAXQBFAIwAYQBtAHAAcQBgAHIAZQBgAGMAcgBIAHMAdQBVAGgAUABaAIkAYgBHAG4AWQBtAHEAcgBtAHkAcAA/AJMALQBxAGUAcgByAHcAbQBIAHUAbgBlAH4AaAByAGMAfwBwAHkAgABtAHcAfQBXAIMAYwBxAHAAgQBlAHEAfgB5AG0AewBfAF0AhAByAH8AdwBoAHwAUABcAHoAagBxAIEAfgBtAH0AewBXAF8AgwB1AHkAewB1AHsAbgBNAG8AkQBuAHsAWQB+AHwAaABsAIUAlABdAIIAhABNAJEAdgBwAIgAgQBwAIAAiABzAIcAdQBZAHQAVAAtAK8AKAB1AIcAeQBfAIQAgwBzAGkAlQBQAI0AawBjAIMAfwCJAJ4AYgB6AGsAmgBrAI0AmgB+AIsAfABkAIYAogB3AH8AkACBAIoAfgB5AI4AgAB7AH0AjwBqAIkAWgBqAJgAiQCBAIgAigBqAJcAmABzAJUAhwB8AJIAUABvAHgAkQBZAHsAdABiAJ4AZwB+AIoAiwB9AJkAjwCIAJsAigCHAJUAoQB7AI8AdACIAIAAlgBmACgAtAB6AJcAagCQAKAAdwCNAFAAkgCFAHQAnACCAGQApACFAJwAlAB6AJoAlwA/AF4AkwB5AIcAjgBkAKIApABnAKoAXgB/AIMAnwB3AKAAfQB2AJEAqwB4AKwAkQBeAKoAkwB0AJkArQCKAJsApwCAAKMAlgCAAI4AowB9AKAAmQCQAH8AnwCEAKUAgwB8AIsApgB8AKYAkgCeAIkAtgCIAJYAmwBmALQAwABmAMAARQB2AKsAhgBnAJ4AqgB0AI8AmQCHAKEAjgCbALcApwB0AK0AnAB4AGEArACCAKQAhACDAKUAnwCEAKQAnQCEAJ0AqACEAKgApQCVAKkAoQCKAKcAiwCYALMAiQCiAIYAsgBFAMAAjAAtANMArwCWALsAmwCGAKsAsgCaALAAlwCRAMQAqwCNALEAmgCNAJIAuACNALgAsQCLAK4ApgCXALAAmACOALkAowCkALwAnQCLAKcArgCSAKYAuACjAL8AlgAoAK8AtACqAMMAkwCoAJ0AvQCwAJoAwQCMAMIAYQChALkAjgCfALUAkACfAKUAtQCgAJAAtQCgALUAmQCbALsAtwCWAL8AuwCeAM0AqgCqAM0AwwCYAMUAswCeALYAzQCsAGEAwgCiALIAyACkAKIAyACdALwAvQAtAJMA0wCaALEAwQC8AKQAzgCuAKcAyQCjALkAvwCcAMwAlACnALcAyQCVAL4AqQCRAKwAxACrAMQA1QCJANEAtgCTAMMA0gCUAMwAugC4AKYAygCJALMA0QCoAMsApQCuAMoApgCuAMcAygCYALAAxQCtAJkA1ACoAL0AywDJAMcArgCwAMEA0AC1AMYAmQCrAM8AsgCtANQAnACsANgAxACcANQAzACkAMgAzgClAMsAtQCTANIA0wCrANUAzwC5AN0AvwC/AN0AuwCZAMYA4ADHANkAygDEANgA1QChAN8AuQDHAMkA3gCpAN8AoQCxANoAwQDBANoA0AC9ANYA3ACzAMUA2wCZAOAA1ACzANsA0QCyAOIAyAC9ALwA1gCxALgA2gDLAL0A3ACwANAAxQC7AN0A6wC3ALsA6gC3AOoAyQDOAMgA5ACyAM8A4gC8AM4A1gCMAMAAwgC5AN8A3QDUAO4AzACsAMIA2ACpANcA3wDJAOoA3gDFAOgA2wC4AOEA2gC4AMoA4QDLANwA5gCpAL4A1wDFANAA5QDKANkA4QC7AOsA6gDDAM0A5wDHAN4A2QC2ANEAzQDaAOEA4wDDAOcA0gDPAPIA4gDNANEA5wDRANsA7wDLAOYAtQDFAOUA6ADGALUA9QDcANYA6QDhANkA6QDZAOwA6QDcAOkA5gDZAN4A7ADWAOEA6QDkAPAAzgDIAOIA5ADhANYA4wC+AP0A1wC1AOYA8QC0AAIBwADgAMYA+wDGAPUA+QCvANMACQG1APEA9QDtAOMA1gDCAPYA2ADfAPcA3QDWAM4A8ADoAOUA9ADsAPMA6QDkAPQA8ADaAOMA0ADVAP4AzwDsAN4A+ADdAPcA6wDUAOAA7gDGAPkA+wDsAPgA8wDlANAA4wD0AOQA6ACvAAkBtADbAOgA/ADbAPwA7wDPAP4A8gDWAPAA7QDCAMAA9gDkAOIA/wDTANIACAHYAAQB1QDpAPMA5gDkAP8A6ADiAPIA/wDqAOsAAAHqAAAB3gDwAPQA7QDlAOMA9ADjAO0A9ADoAP8A/AD4AAEB8wDSAOcACAHXAP0ABgHMAO4A+gDyAP4ADwHVAAQB/gDyAAMB/wD3AAcBBQECAQoBwADYAPYABAHRAO8ADAHRAAwB5wD3AN8ABwHmAPMA8QDeAAAB+ADrAPcABQHxAPMACwH1APEACwHXAAYB3wD2AMAACgG0AAkBAgHvABABDAH4AAABAQEFAQcBDQHvAPwAEAHfAAYBBwEFAQEB6wAAAesAAQH+ABEBDwHyAA8BAwH1AA4B+QD+AAQBEQHuABQB+gD/AAMB/AD7APkAEgH1AAsBDgHgAPsAEgHzAAEBCwENAQ4BCwENAQsBBQEFAQsBAQECARgBCgH6ABQBEwEDAQ8BEAH8AAMBEAHTAAgBCQENAQcBDgH2AAoBFgH2ABYBBAHgABIB7gAMARUB5wDnABUBCAH9ABcBBgEEARsBEQEMARABFQHuABIBFAEHAQYBGQEHARkBDgECAQkBGAEJAQgBGAH5ABwBEgEOARoB+QD5ABoBHAEEARYBGwEOARkBGgEGARcBIgEKARgBFgEUARIBIAEPAR8BEAEIARUBHQEQAR0BFQEGASIBGQEIAR4BGAEIAR0BHgEYAR4BFgERARsBDwESARwBIAEQAR8BHQEPARsBHwEUASABIQEUASEBEwEbARYBHwEdAR8BHgEfARYBHgEaARkBIwEgARwBIQEcARoBJAEaASMBJAEcASQBIQEiASYBGQEZASYBIwEhASQBJQEkASMBJwEkAScBJQEjASgBJwE=","piv":[[0.159,0.884,0.397],[-0.161,0.884,0.399],[0.14,0.884,-0.455],[-0.145,0.884,-0.448]],"eyes":[[0.175,2.21,0.85],[-0.175,2.21,0.85]],"cut":0.884}};const out={};try{for(const k in D){const s=atob(D[k].d),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);const dv=new DataView(u.buffer);let o=0;const parts=[];
  while(o<u.length){const len=dv.getUint32(o,true);o+=4;const nv=dv.getUint32(o,true),nf=dv.getUint32(o+4,true),qs=dv.getFloat32(o+8,true);let p=o+12;
   const P=new Float32Array(nv*3);for(let i=0;i<nv*3;i++)P[i]=dv.getInt16(p+i*2,true)*qs;p+=nv*6;const C=u.slice(p,p+nv*3);p+=nv*3;const I=new Uint16Array(nf*3);for(let i=0;i<nf*3;i++)I[i]=dv.getUint16(p+i*2,true);parts.push({P,C,I});o+=len}
  out[k]={parts,piv:D[k].piv,eyes:D[k].eyes}}}catch(e){console.warn('zoo models off',e)}return out})();
function mzAdd(g,pt){const{P,C,I}=pt,N=new Float32Array(P.length);for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const q of[a,b,c]){N[q]+=nx;N[q+1]+=ny;N[q+2]+=nz}}
 const p=new Float32Array(I.length*3),n=new Float32Array(I.length*3),cs=new Array(I.length);for(let k=0;k<I.length;k++){const v=I[k]*3;p[k*3]=P[v];p[k*3+1]=P[v+1];p[k*3+2]=P[v+2];const l=Math.hypot(N[v],N[v+1],N[v+2])||1;n[k*3]=N[v]/l;n[k*3+1]=N[v+1]/l;n[k*3+2]=N[v+2]/l;cs[k]=[C[v]/255,C[v+1]/255,C[v+2]/255,0]}
 let k=0;g.add({p,n},col(0xffffff),Z3,O3,Z3,{f:()=>cs[k++]||cs[0]})}
try{const sp=document.querySelector('#start .tiny span');if(sp&&!/Meshy/.test(sp.textContent))sp.textContent+=' · giraffe & zebra made with Meshy AI (CC BY 4.0)'}catch(e){}
function meshyParts(kind){const d=MZOO[kind];if(!d||d.parts.length<5)return null;const q={},er=kind==='giraffe'?.075:.06;
 q.body=build(g=>{mzAdd(g,d.parts[0]);for(const e of d.eyes){g.add(SPHM,col(0x14100c),e,[er,er*1.1,er]);g.add(SPHL,col(0xffffff,1),[e[0]*1.04,e[1]+er*.35,e[2]+er*.45],[er*.3,er*.3,er*.3])}});
 q.legM=d.parts.slice(1,5).map(pt=>build(g=>mzAdd(g,pt)));q.leg=q.legM[0];q.legs=d.piv;q.tailM=null;q.sw=.45;return q}
const AMESH={};
function animalParts(kind){if(AMESH[kind])return AMESH[kind];if(kind==='giraffe'||kind==='zebra'){const m=meshyParts(kind);if(m)return AMESH[kind]=m}if(['giraffe','zebra','lion','tiger','elephant'].includes(kind))return AMESH[kind]=zooParts(kind);const q={};
 const leg=(c,h,w)=>build(g=>{g.add(BOX,col(c),[0,-h/2,0],[w,h,w]);g.add(BOX,col(0x3a2f28),[0,-h+.08,.04],[w*1.1,.16,w*1.3])});
 if(kind==='lion'||kind==='tiger'){const c=kind==='lion'?0xd9a441:0xf08a24;q.body=build(g=>{g.add(SPHM,col(c),[0,1.35,0],[.75,.62,1.35]);g.add(SPHM,col(c),[0,1.65,1.35],[.48,.45,.52]);g.add(SPHM,col(0xf4e7d3),[0,1.5,1.82],[.25,.2,.2]);g.add(SPHL,col(0x2b2020),[0,1.58,1.98],[.08,.06,.05]);
   for(const s of [-1,1]){g.add(SPHL,col(c),[s*.3,2.05,1.25],[.13,.13,.08]);g.add(SPHL,col(0x111111),[s*.17,1.75,1.8],[.05,.05,.03])}g.add(CYL7,col(c),[0,1.5,-1.6],[.06,1.3,.06],[1,0,0]);
   if(kind==='lion'){g.add(SPHM,col(0x8a4b2a),[0,1.7,1.2],[.72,.72,.5]);g.add(SPHL,col(0x8a4b2a),[0,1.1,-2.1],[.14,.14,.14])}
   else{for(let i=0;i<7;i++){g.add(BOX,col(0x1a1410),[0,1.55,-1+i*.33],[1.42,.08,.09],[0,0,0]);}for(let i=0;i<3;i++)g.add(BOX,col(0x1a1410),[0,1.95-i*.08,1.15+i*.12],[.8,.05,.05])}});
  q.leg=leg(c,1.05,.24);q.legs=[[.42,1.05,.85],[-.42,1.05,.85],[.42,1.05,-.85],[-.42,1.05,-.85]]}
 if(kind==='bear'){const c=0x6b4226;q.body=build(g=>{g.add(SPHM,col(c),[0,1.7,0],[1.05,.95,1.6]);g.add(SPHM,col(c),[0,2.25,-.2],[.9,.6,.8]);g.add(SPHM,col(c),[0,2.1,1.6],[.62,.58,.62]);g.add(SPHM,col(0x8a6a4a),[0,1.95,2.12],[.3,.25,.28]);
   g.add(SPHL,col(0x111111),[0,2.05,2.38],[.1,.08,.06]);for(const s of [-1,1]){g.add(SPHL,col(c),[s*.4,2.62,1.5],[.16,.16,.1]);g.add(SPHL,col(0x111111),[s*.22,2.25,2.12],[.06,.06,.04])}});q.leg=leg(c,1.2,.42);q.legs=[[.55,1.2,1],[-.55,1.2,1],[.55,1.2,-1],[-.55,1.2,-1]]}
 if(kind==='zebra'){q.body=build(g=>{g.add(SPHM,col(0xf4f4f4),[0,1.5,0],[.55,.6,1.2]);g.add(BOX,col(0xf4f4f4),[0,2.1,1.05],[.32,1,.4],[-.6,0,0]);g.add(BOX,col(0xf4f4f4),[0,2.55,1.55],[.3,.32,.8],[.3,0,0]);g.add(BOX,col(0x111111),[0,2.45,1.95],[.26,.22,.12]);
   for(let i=0;i<8;i++)g.add(BOX,col(0x111111),[0,1.55,-1+i*.28],[1.14,1.1,.08]);g.add(BOX,col(0x111111),[0,2.35,.95],[.08,.9,.45],[-.6,0,0]);g.add(CYL7,col(0x111111),[0,1.4,-1.3],[.05,.9,.05],[.5,0,0])});q.leg=leg(0xf4f4f4,1.25,.18);q.legs=[[.3,1.25,.8],[-.3,1.25,.8],[.3,1.25,-.8],[-.3,1.25,-.8]]}
 if(kind==='giraffe'){const c=0xe8b04a;q.body=build(g=>{g.add(SPHM,col(c),[0,2.6,0],[.6,.6,1.1]);g.add(BOX,col(c),[0,4.1,.9],[.3,3.4,.34],[-.35,0,0]);g.add(BOX,col(c),[0,5.75,1.6],[.3,.36,.75],[.2,0,0]);
   for(const s of [-1,1]){g.add(CYL7,col(0x8a5a33),[s*.1,6.15,1.45],[.04,.35,.04]);g.add(SPHL,col(0x111111),[s*.16,5.85,1.75],[.05,.05,.03])}
   for(let i=0;i<14;i++)g.add(BOX,col(0x8a4b1a),[(R()<.5?-1:1)*.58,2.4+R()*.5,-.8+R()*1.6],[.05,.28,.28]);for(let i=0;i<8;i++)g.add(BOX,col(0x8a4b1a),[(R()<.5?-1:1)*.16,3.2+i*.3,.6+i*.1],[.02,.18,.18],[-.35,0,0])});
  q.leg=leg(c,2.2,.18);q.legs=[[.3,2.2,.7],[-.3,2.2,.7],[.3,2.2,-.7],[-.3,2.2,-.7]]}
 if(kind==='elephant'){const c=0x8a8f96;q.body=build(g=>{g.add(SPHM,col(c),[0,2.4,0],[1.3,1.2,1.9]);g.add(SPHM,col(c),[0,2.9,1.9],[.8,.8,.75]);g.add(CYL7,col(c),[0,1.9,2.55],[.22,1.6,.22],[.25,0,0]);
   for(const s of [-1,1]){g.add(BOX,col(0x7a7f86),[s*.85,2.9,1.6],[.1,1.3,1.1],[0,s*.4,0]);g.add(CONE7,col(0xf4f0e6),[s*.3,2.2,2.5],[.08,.7,.08],[2.2,0,0]);g.add(SPHL,col(0x111111),[s*.42,3.15,2.45],[.06,.06,.04])}g.add(CYL7,col(c),[0,2.2,-1.9],[.05,.8,.05],[.4,0,0])});
  q.leg=leg(c,1.5,.55);q.legs=[[.7,1.5,1],[-.7,1.5,1],[.7,1.5,-1],[-.7,1.5,-1]]}
 if(kind==='hippo'){const c=0x8a7a96;q.body=build(g=>{g.add(SPHM,col(c),[0,1.2,0],[1.1,.85,1.6]);g.add(SPHM,col(c),[0,1.3,1.6],[.75,.6,.7]);g.add(SPHM,col(0xc49ab0),[0,1.15,2.1],[.6,.38,.35]);
   for(const s of [-1,1]){g.add(SPHL,col(c),[s*.35,1.85,1.45],[.1,.1,.08]);g.add(SPHL,col(0x111111),[s*.3,1.68,1.75],[.07,.07,.05]);g.add(SPHL,col(0x5a3a4a),[s*.2,1.35,2.42],[.06,.05,.04])}});
  q.leg=leg(c,.6,.4);q.legs=[[.6,.6,.9],[-.6,.6,.9],[.6,.6,-.9],[-.6,.6,-.9]]}
 if(kind==='penguin'){q.body=build(g=>{g.add(SPHM,col(0x1b1f27),[0,.7,0],[.38,.62,.34]);g.add(SPHM,col(0xffffff),[0,.66,.12],[.3,.52,.25]);g.add(SPHM,col(0x1b1f27),[0,1.35,0],[.27,.26,.26]);g.add(CONE7,col(0xff9a1a),[0,1.32,.32],[.06,.2,.06],[Math.PI/2,0,0]);
   for(const s of [-1,1]){g.add(SPHL,col(0xffffff),[s*.12,1.42,.2],[.06,.06,.03]);g.add(BOX,col(0x1b1f27),[s*.38,.75,0],[.06,.5,.2],[0,0,s*.3]);g.add(BOX,col(0xff9a1a),[s*.12,.04,.08],[.14,.05,.25])}});q.leg=null;q.legs=[]}
 if(kind==='monkey'){const c=0x8a5a33;q.body=build(g=>{g.add(SPHM,col(c),[0,.9,0],[.32,.42,.3]);g.add(SPHM,col(c),[0,1.45,.05],[.28,.27,.27]);g.add(SPHM,col(0xe8c9a0),[0,1.42,.24],[.2,.17,.08]);
   for(const s of [-1,1]){g.add(SPHL,col(0xe8c9a0),[s*.3,1.5,0],[.1,.12,.06]);g.add(SPHL,col(0x111111),[s*.08,1.5,.3],[.04,.04,.02]);g.add(BOX,col(c),[s*.32,.95,.1],[.1,.55,.1],[.5,0,s*.2])}g.add(CYL7,col(c),[0,1,-.55],[.05,1,.05],[-.9,0,0])});
  q.leg=leg(c,.5,.13);q.legs=[[.15,.55,0],[-.15,.55,0]]}
 return AMESH[kind]=q}
const ANIMALS=[];
function addAnimal(kind,cx,cz,r){const q=animalParts(kind),n=addRoot(node(q.body));n.noShadow=false;const legs=q.legs.map(([x,y,z],i)=>kid(n,q.legM?q.legM[i]:q.leg,[x,y,z]));const tail=q.tailM?kid(n,q.tailM,q.tail):null;
 const a={kind,n,legs,tail,sw:q.sw||1,x:cx+(Math.random()-.5)*r,z:cz+(Math.random()-.5)*r,yaw:Math.random()*6,tx:cx,tz:cz,cx,cz,r,spd:0,wait:Math.random()*4,walk:0,pose:0,vy:0,jy:0};ANIMALS.push(a);return a}
for(const e of ENCL){const n={lion:3,elephant:2,giraffe:3,zebra:4,penguin:6,monkey:4,hippo:2}[e.kind]||2;for(let i=0;i<n;i++)addAnimal(e.kind,e.cx,e.cz,e.r)}
for(let i=0;i<5;i++)addAnimal('bear',BEAR[0]+(Math.random()-.5)*20,BEAR[1]+(Math.random()-.5)*20,44);
for(let i=0;i<5;i++)addAnimal('tiger',TIGER[0]+(Math.random()-.5)*20,TIGER[1]+(Math.random()-.5)*20,44);
const SALMON=[];{const m=build(g=>{g.add(SPHM,col(0xe0706a),Z3,[.18,.22,.6]);g.add(BOX,col(0xe0706a),[0,0,-.6],[.04,.35,.3])});for(let i=0;i<4;i++){const n=addRoot(node(m));n.noShadow=true;SALMON.push({n,t:Math.random()*3})}}
const ZOO_CORE=addRoot(node(build(g=>{g.add(OCT,col(0xff9a3c,1),Z3,[1.3,1.6,1.3]);g.add(TOR,col(0x7dff9a,1),Z3,[1.7,1.7,1.7],[Math.PI/2,0,0]);g.add(TOR,col(0x67f0ff,1),Z3,[2,2,2])})));ZOO_CORE.noShadow=true;
const ZOO_CASE=addRoot(node(build(g=>{g.add(CYL20,col(0xbfe9ff,.3),[0,2.2,0],[2.4,3.6,2.4])})));ZOO_CASE.alpha=.35;ZOO_CASE.p=[ZC[0],6,ZC[1]];
function stepAnimals(dt){const pnear=!SPACE.on;
 for(const a of ANIMALS){const far=dist2(a.x,a.z,eye[0],eye[2])>340;a.n.vis=pnear&&!far;if(!a.n.vis)continue;
  const dP=dist2(a.x,a.z,P.x,P.z);
  if(!S.seen)S.seen={};if(dP<34&&!S.seen[a.kind]&&state==='play'){S.seen[a.kind]=1;const n=Object.keys(S.seen).length;addXP(25);toast(`You spotted the ${ANAME[a.kind]}! +25 XP (${n} of ${ZOO_KINDS.length} animals)`,3.2);SFX.ring();save()}
  if(a.scare>0){a.scare-=dt;a.wait=0}
  if(a.wait>0){a.wait-=dt;a.spd+=(0-a.spd)*Math.min(1,dt*4)}
  else{const dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz);if(d<1){a.wait=2+Math.random()*6;const ang=Math.random()*6.283,rr=Math.random()*a.r;a.tx=a.cx+Math.cos(ang)*rr;a.tz=a.cz+Math.sin(ang)*rr;
    a.pose=(a.kind==='bear'&&Math.random()<.3)?1:(a.kind==='tiger'||a.kind==='lion')&&Math.random()<.35?2:0}
   else{a.pose=0;const want=(a.scare>0?2.4:1)*({penguin:1,monkey:2.2,giraffe:1.6,elephant:1.2,hippo:.9,zebra:2,lion:1.8,tiger:2,bear:1.6}[a.kind]||1.5);a.spd+=(want-a.spd)*Math.min(1,dt*2);
    const ty=Math.atan2(dx,dz);a.yaw=angLerp(a.yaw,ty,Math.min(1,dt*3));a.x+=Math.sin(a.yaw)*a.spd*dt;a.z+=Math.cos(a.yaw)*a.spd*dt}}
  a.walk+=a.spd*dt*3;const sw=Math.sin(a.walk)*.5*(a.sw||1)*Math.min(1,a.spd);a.legs.forEach((l,i)=>{l.r[0]=(i%2?-sw:sw)*(i<2?1:-1)});if(a.tail)a.tail.r=[.15*Math.sin(time*1.7+a.x),.35*Math.sin(time*2.3+a.z),0];
  if(a.kind==='monkey'&&a.spd>.5&&a.jy<=0&&Math.random()<dt*1.5)a.vy=4;a.jy+=a.vy*dt;a.vy-=14*dt;if(a.jy<0){a.jy=0;a.vy=0}
  const gy=Math.max(H(a.x,a.z),a.kind==='hippo'||a.kind==='penguin'?-.4:0);
  a.n.p=[a.x,gy+a.jy+(a.pose===2?-.45:0),a.z];a.n.r=[a.pose===1?-.9:0,a.yaw,a.kind==='penguin'?Math.sin(a.walk*1.4)*.12*Math.min(1,a.spd):0];
  if(a.pose===1){a.legs[0].r[0]=a.legs[1].r[0]=-1.2+Math.sin(time*2)*.2}if(a.pose===2)a.legs.forEach(l=>{l.r[0]=1.2*(l.p[2]>0?-1:1)})}
 for(const s of SALMON){s.t-=dt;const px=BEAR[0]+8,pz=BEAR[1]-6;if(s.t<0){s.t=2+Math.random()*3;s.x=px+(Math.random()-.5)*8;s.z=pz+(Math.random()-.5)*8;s.vy=6;s.y=0;s.yaw=Math.random()*6}
  s.vy-=14*dt;s.y=Math.max(-1,s.y+s.vy*dt);s.n.vis=s.y>-.5&&dist2(px,pz,P.x,P.z)<260;s.n.p=[s.x,s.y,s.z];s.n.r=[-s.vy*.12,s.yaw,0];if(s.y<=0&&s.vy<0&&s.vy>-7&&Math.random()<.1)emit(s.x,.2,s.z,4,SPLASH,3,.4,.4,6,2)}
 const L10=level()>=10;ZOO_CORE.vis=L10&&!S.animalCore&&!SPACE.on;ZOO_CASE.vis=!L10&&!SPACE.on&&dist2(P.x,P.z,ZC[0],ZC[1])<300;
 if(ZOO_CORE.vis){ZOO_CORE.p=[ZC[0],9.4+Math.sin(time*2)*.4,ZC[1]];ZOO_CORE.r[1]=time*1.4;if(state==='play'&&Math.hypot(P.x-ZC[0],P.y+1-9.4,P.z-ZC[1])<5.5)getAnimalCore()}
 if(!L10&&state==='play'&&dist2(P.x,P.z,ZC[0],ZC[1])<6&&hintT<=0){toast('This case holds the Animal Core. It opens at Level 10!',3);hintT=5}}
function getAnimalCore(){S.animalCore=true;SFX.win();emit(ZC[0],9,ZC[1],80,CONF,14,.7,1.8,6,7);banner('Animal Core!','Press 6 or tap the paw button to turn into robot animals!','',6);$('fb6').classList.remove('hide');save();clearGPS();if(!S.animal)S.animal='trex'}

// ---------------- missionaries ----------------
const MISS=[];
(()=>{const skins=[0xf1c7a3,0xd9a47c,0xb57d52,0x8d5a3b],hairs=[0x2b1d14,0x5a3a22,0xd8b25a,0x1b1b1b];
 const legM=build(g=>{g.add(BOX,col(0x23262b),[0,-.42,0],[.22,.86,.25]);g.add(BOX,col(0x111111),[0,-.9,.05],[.24,.14,.34])});
 const armM=build(g=>{g.add(BOX,col(0xffffff),[0,-.28,0],[.16,.58,.18]);g.add(BOX,col(0xf1c7a3),[0,-.64,0],[.14,.15,.15])});
 const bookM=build(g=>{g.add(BOX,col(0x1e40af),[0,0,0],[.16,.22,.06]);g.add(BOX,col(0xd4a017),[0,.02,.031],[.08,.03,.005])});
 const bikeM=build(g=>{for(const z of [-.55,.55])g.add(TOR,col(0x1b1b1b),[0,.36,z],[.36,.36,.36],[0,Math.PI/2,0]);g.add(BOX,col(0x1d4ed8),[0,.62,0],[.06,.06,1.05],[.15,0,0]);g.add(BOX,col(0x1d4ed8),[0,.55,-.2],[.06,.5,.06],[.4,0,0]);
  g.add(BOX,col(0x1d4ed8),[0,.6,.45],[.06,.55,.06],[-.3,0,0]);g.add(BOX,col(0x1b1b1b),[0,.92,-.32],[.16,.06,.28]);g.add(BOX,col(0x8a8f96),[0,.98,.55],[.6,.05,.05]);g.add(BOX,col(0x8a8f96),[0,.9,.7],[.3,.2,.2])});
 const kinds=['bike','ride','walk'];
 kinds.forEach((k,i)=>{const[cx,cz]=BLOCKS[(i*5+3)%16];const pair={k,cx,cz,s:i*24,dir:i%2?1:-1,spd:k==='ride'?4.2:1.3,people:[],bikes:[],wave:0,cool:0,walk:0};
  for(let j=0;j<2;j++){const sk=skins[(i+j)%4],hr=hairs[(i*2+j)%4],tie=[0x1e3a8a,0x7f1d1d,0x14532d][(i+j)%3];
   const pp=personParts(sk,hr,0xffffff,0x23262b,{shoe:0x111111,extra:g=>{g.add(BOX,col(tie),[0,1.36,.112],[.045,.3,.012]);g.add(BOX,col(tie),[0,1.5,.11],[.06,.05,.014]);
    g.add(BOX,col(0x111111),[.09,1.4,.118],[.11,.035,.006]);g.add(BOX,col(0xffffff),[.09,1.4,.122],[.075,.006,.002])}});const root=addRoot(node(pp.body)),legM=pp.leg,armM=pp.arm;
   const p={root,legL:kid(root,legM,[.09,.92,0]),legR:kid(root,legM,[-.09,.92,0]),armL:kid(root,armM,[.21,1.48,0]),armR:kid(root,armM,[-.21,1.48,0])};p.book=kid(p.armL,bookM,[0,-.6,.08]);
   p.helmet=kid(root,build(g=>g.add(SPHM,col(0xf4f6f8),[0,1.83,-.01],[.135,.1,.15])));p.helmet.vis=k==='ride';if(k==='ride')p.book.vis=false;pair.people.push(p);
   if(k!=='walk'){const b=addRoot(node(bikeM));pair.bikes.push(b)}}
  MISS.push(pair)})})();
function stepMissionaries(dt){for(const m of MISS){const vis=!SPACE.on&&dist2(m.cx,m.cz,eye[0],eye[2])<280;m.people.forEach(p=>p.root.vis=vis);m.bikes.forEach(b=>b.vis=vis);if(!vis)continue;
 m.cool-=dt;const c0=pedPos(m);const dP=dist2(P.x,P.z,c0[0],c0[1]);
 if(dP<16&&P.y<WALK+10&&m.cool<=0&&state==='play'){if(m.wave<=0&&!once['miss'+MISS.indexOf(m)]){once['miss'+MISS.indexOf(m)]=1;tone(660,880,.12,'triangle',.06);tone(880,660,.14,'triangle',.05,.15)}m.wave=Math.max(m.wave,.6)}
 if(m.wave>0){m.wave-=dt;if(m.wave<=0&&dP<16)m.wave=.3;if(dP>=16&&m.wave<=0)m.cool=6}
 else{m.s+=m.dir*m.spd*dt;m.walk+=dt*m.spd*(m.k==='ride'?2.2:4)}
 const[x,z,yaw]=pedPos(m);const ix=m.cx-x,iz=m.cz-z,il=Math.hypot(ix,iz)||1,px=-iz/il,pz=ix/il;
 m.people.forEach((p,j)=>{const o=(j?1:-1)*(m.k==='walk'?.55:.85),bx=x+px*o+ix/il*.6,bz=z+pz*o+iz/il*.6;const wv=m.wave>0;
  const face=wv?Math.atan2(P.x-bx,P.z-bz):yaw;p.root.r[1]=angLerp(p.root.r[1],face,Math.min(1,dt*6));
  const sw=wv?0:Math.sin(m.walk+j)*.55;
  if(m.k==='ride'){const b=m.bikes[j];b.p=[bx,WALK,bz];b.r=[0,wv?angLerp(b.r[1],yaw,1):yaw,0];p.root.p=[bx,WALK+(wv?.05:.35),bz];if(!wv)p.root.r[1]=yaw;
   p.legL.r[0]=wv?0:-.9+Math.sin(m.walk*2)*.5;p.legR.r[0]=wv?.2:-.9-Math.sin(m.walk*2)*.5;p.armL.r[0]=-1.1;p.armR.r[0]=wv?-2.7:-1.1}
  else{p.root.p=[bx,WALK,bz];p.legL.r[0]=sw;p.legR.r[0]=-sw;p.armL.r[0]=-.9;p.armR.r[0]=wv?-2.7:(m.k==='bike'?-.7:sw*.8);
   if(m.k==='bike'){const b=m.bikes[j],c=Math.cos(yaw),s=Math.sin(yaw);b.p=[bx-c*.6,WALK,bz+s*.6];b.r=[0,yaw,0]}}
  p.armR.r[2]=wv?Math.sin(time*9+j)*.35:0})}}

// ---------------- robot animal transformations ----------------
const ANIM={
 eagle:{name:'Robo-Eagle',cat:'fly',desc:'Soars through the sky. Fast and free.',a1:'Swoop',r:2,h:2,ctr:1.2,cd:15,ch:5.5},
 shark:{name:'Robo-Shark',cat:'swim',desc:'Swims deep in the ocean. No submarine needed!',a1:'Chomp',r:2,h:1.6,ctr:1,cd:14,ch:4.5},
 trex:{name:'Robo-T-Rex',cat:'walk',desc:'A giant dinosaur! Stomp around and ROAR.',a1:'Roar',spd:14,jump:11,r:2.2,h:5.5,ctr:3,cd:17,ch:7.5},
 cheetah:{name:'Robo-Cheetah',cat:'walk',desc:'The fastest runner on the island.',a1:'Dash',spd:30,jump:13,r:1.2,h:2.2,ctr:1.2,cd:11,ch:4.5},
 bear:{name:'Robo-Bear',cat:'walk',desc:'Big, strong and fluffy (but metal).',a1:'Swipe',spd:15,jump:12,r:1.6,h:3,ctr:1.6,cd:12,ch:5},
 kangaroo:{name:'Robo-Kangaroo',cat:'hop',desc:'Bounces super high with every hop.',a1:'Mega hop',spd:17,jump:22,r:1.2,h:3.4,ctr:1.8,cd:12,ch:5.5},
 elephant:{name:'Robo-Elephant',cat:'walk',desc:'Sprays water from its trunk!',a1:'Spray',spd:11,jump:9,r:2.6,h:5,ctr:2.6,cd:16,ch:7}};
const SEGP={};
function seg(g,c,a,b,r0,r1,o){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz)||1e-3,k=(r1/r0).toFixed(2);const pr=SEGP[k]||(SEGP[k]=cylP(+k,1,12));
 g.add(pr,c,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r0,L,r0],[Math.acos(clamp(dy/L,-1,1)),Math.atan2(dx,dz),0],o)}
function animalModel(id,c){const M=c.main,S2=c.second,TR=c.trim,E=c.eyes,root=node(),o={root,legs:[],wings:[],tail:null,jaw:null};
 const cM=col(M),cS=col(S2),cT=col(TR),cD=col(DK),cE=col(E,.95);
 const el=(g,cc,p,r,rot)=>g.add(SPH,cc,p,r,rot||0,PANEL);
 const joint=(g,p,r)=>g.add(CYL7,cD,p,[r,r*1.1,r],[0,0,Math.PI/2]);
 const eyes=(g,x,y,z,s,yaw)=>{for(const sx of [-1,1])g.add(RB(.05,s*.45,s,.03),cE,[sx*x,y,z],O3,[0,sx*(yaw||.35),0])};
 if(id==='eagle'){kid(root,ownMesh(g=>{el(g,cM,[0,1.35,0],[.55,.5,1.1]);el(g,cS,[0,1.2,.15],[.45,.38,.85]);el(g,col(0xf4f6f8),[0,1.78,.95],[.36,.36,.42]);
   g.add(CONE7,col(0xffc43d),[0,1.68,1.42],[.15,.42,.18],[1.75,0,0]);eyes(g,.25,1.86,1.15,.22,.6);
   g.add(BOX,cS,[0,1.35,-1.25],[.9,.06,.8],[.12,0,0],PANEL);g.add(BOX,cM,[0,1.36,-1.45],[.7,.05,.6],[.12,0,0]);
   for(const s of [-1,1]){seg(g,cT,[s*.22,1,.1],[s*.25,.35,.2],.08,.06);g.add(BOX,col(0xffc43d),[s*.25,.3,.32],[.22,.08,.36])}},PANEL));
  for(const s of [-1,1]){const w=kid(root,ownMesh(g=>{for(let i=0;i<5;i++)g.add(BOX,i%2?cM:cS,[s*(.55+i*.62),0,-i*.1],[.66,.07,1.05-i*.13],0,PANEL);g.add(BOX,cT,[s*1.3,.05,.42],[2.4,.1,.16]);for(let i=0;i<4;i++)g.add(BOX,cS,[s*(3.1+i*.22),0,-.25-i*.12],[.18,.05,.6])},PANEL),[s*.35,1.55,.1]);o.wings.push(w)}}
 if(id==='shark'){kid(root,ownMesh(g=>{el(g,cM,[0,1,0],[.8,.75,2.4]);el(g,col(0xf4f6f8),[0,.8,.4],[.7,.55,1.9]);g.add(TBX(.12,.04,1.3,.5,1.2,-.3),cS,[0,2.2,-.1]);
   for(const s of [-1,1]){g.add(BOX,cS,[s*.9,.7,.6],[1.1,.08,.6],[0,s*.4,s*-.3],PANEL);g.add(RB(.25,.12,.05,.03),cE,[s*.42,1.2,1.85],O3,[0,s*.6,0]);for(let k=0;k<3;k++)g.add(BOX,cD,[s*.75,1.05,1-k*.22],[.04,.35,.06])}
   for(let k=0;k<7;k++)g.add(CONE7,col(0xffffff),[-.36+k*.12,.72,2.1],[.05,.14,.05],[Math.PI,0,0])},PANEL));
  o.tail=kid(root,ownMesh(g=>{seg(g,cM,[0,0,0],[0,0,-.9],.42,.18);g.add(TBX(.1,.06,.7,.25,1.3,-.25),cS,[0,.55,-1.05],O3,[-.5,0,0]);g.add(TBX(.1,.06,.6,.25,.9,-.2),cS,[0,-.35,-1],O3,[Math.PI+.6,0,0])},PANEL),[0,1,-2.2])}
 if(id==='trex'){kid(root,ownMesh(g=>{el(g,cM,[0,3.7,0],[1.15,1.3,2.1],[.12,0,0]);el(g,cS,[0,3.25,.35],[.95,.95,1.7],[.12,0,0]);seg(g,cM,[0,4.1,1.5],[0,4.9,2.5],.8,.62);
   for(let i=0;i<6;i++)g.add(CONE7,cS,[0,4.95-i*.12,1.2-i*.6],[.18,.5,.25],[-.2,0,0]);
   for(const s of [-1,1]){seg(g,cM,[s*.75,3.6,1.6],[s*.85,3.1,2.1],.17,.13);seg(g,cT,[s*.85,3.1,2.1],[s*.85,2.95,2.5],.12,.06);joint(g,[s*.8,3.55,1.6],.18);for(const z of [-.08,.08])g.add(CONE7,cT,[s*.85+z,2.85,2.55],[.04,.18,.04],[2.6,0,0])}},PANEL));
  const head=kid(root,ownMesh(g=>{g.add(RB(1.15,.95,1.5,.3),cM,[0,.3,.4]);g.add(TBX(1.1,.8,1.3,1.2,.8,0),cM,[0,.25,1.5],O3,[Math.PI/2,0,0]);g.add(RB(1.2,.18,.6,.08),cS,[0,.8,.35]);
   eyes(g,.58,.55,.65,.28,.25);g.add(SPHL,cD,[.2,.45,2.15],[.06,.06,.04]);g.add(SPHL,cD,[-.2,.45,2.15],[.06,.06,.04]);for(let k=0;k<6;k++)for(const s of [-1,1])g.add(CONE7,col(0xffffff),[s*.42,-.18,.55+k*.26],[.06,.2,.06],[Math.PI,0,0])},PANEL),[0,5.1,2.6]);
  o.jaw=kid(head,ownMesh(g=>{g.add(RB(.95,.32,1.75,.12),cS,[0,-.12,.8]);for(let k=0;k<5;k++)for(const s of [-1,1])g.add(CONE7,col(0xffffff),[s*.36,.08,.45+k*.26],[.05,.16,.05])},PANEL),[0,-.15,.15]);o.head=head;
  o.tail=kid(root,ownMesh(g=>{seg(g,cM,[0,0,0],[0,.05,-2.2],.95,.6);seg(g,cM,[0,.05,-2.2],[0,-.35,-4.4],.6,.3);seg(g,cM,[0,-.35,-4.4],[0,-.75,-6.2],.3,.06);for(let i=0;i<6;i++)g.add(CONE7,cS,[0,.75-i*.17,-.6-i*.9],[.13,.4-i*.04,.2])},PANEL),[0,3.75,-1.8]);
  for(const s of [-1,1]){const l=kid(root,ownMesh(g=>{el(g,cS,[0,-.35,.1],[.55,1,.85]);joint(g,[0,-1.2,.2],.32);seg(g,cM,[0,-1.2,.2],[0,-2.6,-.45],.36,.26);joint(g,[0,-2.6,-.45],.22);seg(g,cT,[0,-2.6,-.45],[0,-3.1,-.2],.22,.2);
    g.add(RB(.8,.3,1.25,.1),cT,[0,-3.25,.25]);for(const x of [-.25,0,.25])g.add(CONE7,col(0xffffff),[x,-3.25,.95],[.07,.25,.07],[Math.PI/2,0,0])},PANEL),[s*.85,3.4,-.2]);o.legs.push(l)}}
 if(id==='cheetah'){kid(root,ownMesh(g=>{el(g,cM,[0,1.5,.55],[.48,.5,.85]);el(g,cM,[0,1.42,-.55],[.42,.42,.9]);el(g,cS,[0,1.25,0],[.38,.3,1.3]);seg(g,cM,[0,1.7,1.1],[0,1.9,1.45],.28,.24);
   el(g,cM,[0,1.95,1.6],[.3,.28,.36]);el(g,cS,[0,1.85,1.92],[.17,.13,.17]);g.add(SPHL,cD,[0,1.9,2.08],[.06,.05,.04]);eyes(g,.2,2.02,1.8,.16,.5);
   for(const s of [-1,1]){g.add(CONE7,cM,[s*.17,2.25,1.5],[.08,.18,.06]);g.add(BOX,cD,[s*.13,1.88,1.95],[.03,.18,.03],[-.3,0,0])}
   for(let i=0;i<22;i++){const a=(i*2.39)%6.28,zz=-1.2+(i*.53)%2.3,sx=Math.cos(a)>0?1:-1;const yy=1.45+Math.sin(a)*.3;g.add(CYL7,col(0x1b1b1b),[sx*.44,yy,zz],[.07,.03,.07],[0,0,Math.PI/2])}},PANEL));
  o.tail=kid(root,ownMesh(g=>{seg(g,cM,[0,0,0],[0,-.45,-.9],.11,.09);seg(g,cM,[0,-.45,-.9],[0,-.6,-1.8],.09,.08);seg(g,col(0x1b1b1b),[0,-.6,-1.8],[0,-.35,-2.3],.08,.05)},PANEL),[0,1.55,-1.35]);
  for(const[sx,sz]of [[1,1],[-1,1],[1,-1],[-1,-1]]){const l=kid(root,ownMesh(g=>{el(g,cM,[0,-.15,0],[.16,.35,.24]);joint(g,[0,-.55,0],.1);seg(g,cS,[0,-.55,0],[0,-1.15,sz>0?.05:-.08],.1,.08);g.add(RB(.22,.12,.3,.05),cT,[0,-1.2,.06])},PANEL),[sx*.27,1.3,sz*.85]);o.legs.push(l)}}
 if(id==='bear'){kid(root,ownMesh(g=>{el(g,cM,[0,1.75,-.1],[.95,.9,1.45]);el(g,cM,[0,2.2,.45],[.8,.55,.7]);el(g,cS,[0,1.35,0],[.8,.5,1.2]);seg(g,cM,[0,2.0,1],[0,2.1,1.4],.55,.5);
   el(g,cM,[0,2.15,1.65],[.55,.5,.55]);el(g,cS,[0,1.98,2.1],[.3,.24,.3]);g.add(SPHL,cD,[0,2.08,2.38],[.11,.08,.07]);eyes(g,.32,2.3,1.95,.18,.5);
   for(const s of [-1,1]){g.add(SPHM,cM,[s*.38,2.62,1.5],[.17,.17,.1],0,PANEL);g.add(SPHL,cS,[s*.38,2.62,1.56],[.1,.1,.05])}g.add(SPHL,cM,[0,1.95,-1.55],[.2,.2,.2])},PANEL));
  for(const[sx,sz]of [[1,1],[-1,1],[1,-1],[-1,-1]]){const l=kid(root,ownMesh(g=>{el(g,cM,[0,-.15,0],[.36,.5,.45]);joint(g,[0,-.6,0],.22);seg(g,cS,[0,-.6,0],[0,-1.05,.05],.28,.26);g.add(RB(.6,.22,.75,.08),cT,[0,-1.08,.15]);for(const x of [-.18,0,.18])g.add(CONE7,col(0xffffff),[x,-1.1,.55],[.04,.14,.04],[Math.PI/2,0,0])},PANEL),[sx*.55,1.15,sz*.8]);o.legs.push(l)}}
 if(id==='elephant'){kid(root,ownMesh(g=>{el(g,cM,[0,2.6,0],[1.25,1.2,1.75]);el(g,cS,[0,2.15,0],[1.05,.8,1.5]);el(g,cM,[0,3.05,1.75],[.8,.82,.75]);el(g,cS,[0,3.4,1.7],[.6,.35,.55]);eyes(g,.55,3.2,2.15,.2,.5);
   for(const s of [-1,1]){el(g,cS,[s*.95,3,1.45],[.12,.85,.7],[0,s*.35,0]);el(g,cM,[s*1.02,3,1.45],[.08,.7,.55],[0,s*.35,0]);seg(g,col(0xf4f0e6),[s*.32,2.55,2.2],[s*.38,2.25,2.9],.11,.05)}
   seg(g,cM,[0,2.4,-1.7],[0,1.6,-1.95],.06,.04)},PANEL));
  o.trunk=kid(root,ownMesh(g=>{seg(g,cM,[0,0,0],[0,-.8,.25],.3,.25);seg(g,cS,[0,-.8,.25],[0,-1.5,.3],.25,.19);seg(g,cM,[0,-1.5,.3],[0,-2.0,.55],.19,.14);g.add(CYL7,cD,[0,-2.05,.6],[.15,.1,.15])},PANEL),[0,2.75,2.3]);
  for(const[sx,sz]of [[1,1],[-1,1],[1,-1],[-1,-1]]){const l=kid(root,ownMesh(g=>{joint(g,[0,-.1,0],.36);seg(g,cM,[0,0,0],[0,-1.6,0],.42,.4);g.add(CYL20,cT,[0,-1.55,.02],[.48,.12,.48]);for(const a of [-.5,0,.5])g.add(SPHL,col(0xf4f0e6),[Math.sin(a)*.42,-1.5,Math.cos(a)*.42],[.1,.08,.06])},PANEL),[sx*.68,1.65,sz*1]);o.legs.push(l)}}
 if(id==='kangaroo'){kid(root,ownMesh(g=>{el(g,cM,[0,2.25,0],[.6,1,.68],[-.35,0,0]);el(g,cS,[0,2.1,.38],[.42,.75,.38],[-.35,0,0]);g.add(RB(.5,.35,.12,.08),cT,[0,1.75,.62],O3,[-.3,0,0]);seg(g,cM,[0,2.95,.45],[0,3.3,.6],.25,.22);
   el(g,cM,[0,3.45,.62],[.3,.32,.38]);el(g,cS,[0,3.35,.98],[.17,.15,.22]);g.add(SPHL,cD,[0,3.38,1.18],[.06,.05,.04]);eyes(g,.22,3.55,.85,.15,.5);
   for(const s of [-1,1]){el(g,cM,[s*.17,3.95,.45],[.09,.35,.14],[.2,0,s*.25]);el(g,cS,[s*.17,3.95,.5],[.05,.25,.08],[.2,0,s*.25]);seg(g,cM,[s*.42,2.7,.6],[s*.45,2.25,1],.1,.08);joint(g,[s*.42,2.7,.6],.1)}},PANEL));
  o.tail=kid(root,ownMesh(g=>{seg(g,cM,[0,0,0],[0,-.55,-1.1],.32,.22);seg(g,cM,[0,-.55,-1.1],[0,-1.05,-2.2],.22,.09)},PANEL),[0,1.45,-.45]);
  for(const s of [-1,1]){const l=kid(root,ownMesh(g=>{el(g,cM,[0,-.2,.15],[.28,.55,.6]);joint(g,[0,-.6,.35],.17);seg(g,cS,[0,-.6,.35],[0,-1.25,-.3],.18,.13);g.add(RB(.28,.16,1.15,.06),cT,[0,-1.38,.18])},PANEL),[s*.35,1.48,-.05]);o.legs.push(l)}}
 return o}
let ANI=null;
function buildAnimal(){if(!F.animal)return;for(const k of F.animal.kids)freeTree(k);F.animal.kids.length=0;ANI=animalModel(S.animal||'trex',S.colors);F.animal.kids.push(ANI.root)}
const ANIMG={"eagle": "data:image/jpeg;base64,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", "shark": "data:image/jpeg;base64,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", "trex": "data:image/jpeg;base64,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", "cheetah": "data:image/jpeg;base64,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", "bear": "data:image/jpeg;base64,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", "kangaroo": "data:image/jpeg;base64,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", "elephant": "data:image/jpeg;base64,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"};
function openAnimals(){if(state!=='play')return;if(!S.animalCore){toast(level()>=10?'Find the Animal Core at the Zoo first!':'Robot animals unlock at Level 10, with the Animal Core from the Zoo.',3.5);return}
 if(SPACE.on){toast('Bolt can only walk inside the space station.',2);return}
 state='panel';panelKind='animals';releaseAll();showGo();
 $('panelC').innerHTML=`<div class="ph"><h2>Robot animals</h2><button class="x" id="pX" aria-label="Close">✕</button></div><div class="anilist">${Object.entries(ANIM).map(([id,a])=>`<button class="ani ${P.mode===5&&S.animal===id?'on':''}" data-ani="${id}" aria-label="${a.name}" title="${a.name}"><img src="${ANIMG[id]}" alt="${a.name}"></button>`).join('')}</div>`;
 $('panel').classList.remove('hide');$('pX').addEventListener('click',closePanel);
 $('panelC').querySelectorAll('[data-ani]').forEach(b=>b.onclick=()=>{S.animal=b.dataset.ani;buildAnimal();closePanel();if(P.mode===5){emit(P.x,P.y+2,P.z,40,SPARK,9,.55,.7,3);SFX.tf();modeUI()}else transform(5,true);save()})}
function stepAnimal(dt,ix,iy){const a=ANIM[S.animal]||ANIM.trex;P.a1cd=(P.a1cd||0)-dt;
 const boost=(P.dashT>0?1.8:1)*(P.snackT>0?1.2:1)*(inp.boost?1.6:1);P.dashT=(P.dashT||0)-dt;
 if(a.cat==='walk'||a.cat==='hop'){P.yaw-=ix*2.6*dt;const tg=(iy>0?iy*a.spd:iy*a.spd*.45)*boost*(P.wet?.6:1);P.spd+=(tg-P.spd)*Math.min(1,dt*5);move(P.spd*dt);
  P.vy-=30*dt;if(a.cat==='hop'&&Math.abs(P.spd)>2&&P.onG&&P.vy<=.5){P.vy=9;P.onG=false}
  if(inp.up&&(P.onG||P.wet)&&P.vy<=.5){P.vy=a.jump*(S.own.boots?1.3:1);P.onG=false;SFX.jump()}}
 else if(a.cat==='fly'){P.yaw-=ix*2.2*dt;P.spd+=(iy*36*boost-P.spd)*Math.min(1,dt*2);const tv=inp.up?14:inp.dn?-14:(P.onG?0:-1.5);P.vy+=(tv-P.vy)*Math.min(1,dt*3);move(P.spd*dt);
  if(P.dashT>0){P.spd=Math.max(P.spd,50);P.vy=Math.min(P.vy,-8)}}
 else{const g0=H(P.x,P.z),water=g0<-.6;
  if(water&&P.y<=-.25){P.yaw-=ix*2*dt;P.spd+=(iy*26*boost-P.spd)*Math.min(1,dt*2);const tv=inp.up?9:inp.dn?-9:0;P.vy+=(tv-P.vy)*Math.min(1,dt*3);move(P.spd*dt);
   if(P.y>-.9&&inp.up&&P.vy>6){P.vy=11;P.y=-.2;emit(P.x,.2,P.z,20,SPLASH,6,.6,.6,6,2);SFX.splash()}
   if(Math.random()<dt*4&&P.y<-1)emit(P.x,P.y+1,P.z,1,BUB,1,.3,1.5,-4)}
  else if(water){P.yaw-=ix*2*dt;P.spd+=(iy*26*boost-P.spd)*Math.min(1,dt*2);move(P.spd*dt);P.vy-=30*dt;if(P.y<=-.25&&P.vy<0){P.vy*=.3;emit(P.x,.2,P.z,14,SPLASH,5,.6,.5,6,2)}}
  else{P.yaw-=ix*1.5*dt;P.spd+=(iy*3-P.spd)*Math.min(1,dt*3);move(P.spd*dt);P.vy-=30*dt;if(!once.sharkland){once.sharkland=1;toast('Sharks need water! Flop back into the sea.',3)}}}
 if(inp.a1p&&P.a1cd<=0)animalAction(a);if(inp.a2p)openAnimals()}
function animalAction(a){const f=fwd(0);P.a1cd=.8;
 if(a.a1==='Roar'){P.a1cd=2;SFX.roar();P.roarT=1;emit(P.x+f[0]*4,P.y+5,P.z+f[2]*4,30,DUST,10,1,1,2);for(const p of peds)if(dist2(p.x,p.z,P.x,P.z)<30){p.vy=6;p.off=2.4}for(const t of targets)if(t.alive&&dist2(t.x,t.z,P.x,P.z)<22)hitTarget(t);for(const q of ANIMALS)if(dist2(q.x,q.z,P.x,P.z)<40){q.scare=3;q.tx=q.cx;q.tz=q.cz}}
 else if(a.a1==='Dash'){P.dashT=2;P.a1cd=4;SFX.boost()}
 else if(a.a1==='Swoop'){P.dashT=1.2;P.a1cd=2.5;SFX.boost()}
 else if(a.a1==='Mega hop'){if(P.onG){P.vy=34;P.onG=false;SFX.jump();emit(P.x,P.y,P.z,20,DUST,6,.8,.6,6,2)}}
 else if(a.a1==='Spray'){P.a1cd=.15;const o=l2w(0,2.4,3.2);shots.push({k:'bubble',x:o[0],y:o[1],z:o[2],vx:f[0]*60,vy:4,vz:f[2]*60,life:1.4,r:1.6,g:6});emit(o[0],o[1],o[2],6,SPLASH,5,.5,.5,6)}
 else{SFX.bump();const hx=P.x+f[0]*3,hz=P.z+f[2]*3;emit(hx,P.y+1.5,hz,12,SPARK,6,.5,.4,2);for(const t of targets)if(t.alive&&Math.hypot(t.x-hx,t.y-P.y-1.5,t.z-hz)<5+t.r)hitTarget(t)}}
function animAnimal(dt){if(!ANI)return;const a=ANIM[S.animal]||ANIM.trex,sp=Math.abs(P.spd);P.walk+=sp*dt*(a.cat==='walk'?1.1:1.5);const sw=Math.sin(P.walk)*.6*Math.min(1,sp/4);
 ANI.legs.forEach((l,i)=>{l.r[0]=ANI.legs.length===2?(a.cat==='hop'?(P.onG?0:.6):(i?-sw:sw)):(i%2?-sw:sw)*(i<2?1:-1)});
 if(ANI.wings.length){const fl=P.onG?.2:Math.sin(time*(P.dashT>0?4:9))*.6;ANI.wings[0].r[2]=-fl;ANI.wings[1].r[2]=fl;F.animal.r[0]=P.onG?0:clamp(P.spd/40,-.3,.3)*(P.dashT>0?2:1)}
 if(ANI.tail)ANI.tail.r[1]=Math.sin(time*(a.cat==='swim'?6:2))*(a.cat==='swim'?.5:.15);if(a.cat==='swim'){F.animal.r[0]=-clamp(P.vy/12,-.4,.4);F.animal.r[2]=0}
 if(ANI.jaw){P.roarT=(P.roarT||0)-dt;ANI.jaw.r[0]=P.roarT>0?.5:.05;if(ANI.head)ANI.head.r[0]=P.roarT>0?-.3:Math.sin(P.walk*.5)*.05}
 if(ANI.trunk)ANI.trunk.r[0]=P.a1cd>0&&S.animal==='elephant'?-1.2:Math.sin(time*1.5)*.15}
$('fb6').addEventListener('pointerdown',e=>{e.preventDefault();openAnimals()});
if(S.animalCore)$('fb6').classList.remove('hide');

// ---------------- Holst's "Jupiter" in the space station (synth arrangement) ----------------
// melody in semitones from the tonic (Eb) with beat lengths, 3/4 time
const JL1=[[4,.5],[7,.5],[9,1.5],[9,.5],[12,1],[11,1.5],[7,.5],[12,1],[14,1],[12,1],[11,1],[9,1],[7,2]];
const JL2=[[4,.5],[7,.5],[9,1.5],[9,.5],[12,1],[11,1.5],[7,.5],[12,1],[14,1],[16,1],[16,1],[14,1],[12,2]];
const JL3=[[7,1],[16,1.5],[16,.5],[14,1],[12,1.5],[14,.5],[16,1],[12,1],[14,1],[16,1],[19,1.5],[16,.5],[14,2]];
const JMEL=[...JL1,...JL2,...JL3,...JL2];
const JCH=[[0,4,7],[5,9,12],[7,11,14],[7,11,14],[0,4,7],[5,9,12],[7,11,14],[0,4,7],[0,4,7],[9,12,16],[0,4,7],[7,11,14],[0,4,7],[5,9,12],[7,11,14],[0,4,7]];
let jNext=0,jI=0,jBeat=0,jOn=false;
function jVoice(f,t,d,v,kind){const o1=AC.createOscillator(),o2=AC.createOscillator(),fl=AC.createBiquadFilter(),g=AC.createGain();
 o1.type=o2.type='sawtooth';o1.frequency.value=f;o2.frequency.value=f*1.006;fl.type=kind==='choir'?'bandpass':'lowpass';fl.frequency.value=kind==='choir'?900:kind==='bass'?400:1500;fl.Q.value=kind==='choir'?.9:.5;
 const at=kind==='pad'?.35:.07;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.setValueAtTime(v,t+Math.max(at,d-.15));g.gain.linearRampToValueAtTime(0,t+d+.35);
 o1.connect(fl);o2.connect(fl);fl.connect(g);g.connect(master);o1.start(t);o2.start(t);o1.stop(t+d+.4);o2.stop(t+d+.4)}
function jTimp(t,v){const o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(70,t+.5);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.9);o.connect(g);g.connect(master);o.start(t);o.stop(t+1);noise(.25,600,120,v*.6)}
function jupiter(){if(!AC||!musicOn||S.muted)return;const now=AC.currentTime,beat=60/66,base=311.13*.5;if(!jOn||jNext<now){jOn=true;jNext=now+.1;jI=0;jBeat=-1}
 while(jNext<now+.4){const[n,d]=JMEL[jI%JMEL.length],f=base*2*Math.pow(2,n/12);jVoice(f,jNext,d*beat,.05,'choir');jVoice(f*.5,jNext,d*beat,.03,'choir');
  const b0=Math.floor(jBeat/3),b1=Math.floor((jBeat+d)/3);if(b1>b0||jI===0){const ch=JCH[((b1)%JCH.length+JCH.length)%JCH.length];for(const c of ch)jVoice(base*Math.pow(2,c/12),jNext,beat*3,.018,'pad');jVoice(base*.5*Math.pow(2,ch[0]/12),jNext,beat*3,.05,'bass');if(b1%4===0)jTimp(jNext,.25)}
  jBeat+=d;jNext+=d*beat;jI++;if(jI%JMEL.length===0){jBeat=-1;jNext+=beat}}}

// ---------------- teleport + back to Earth ----------------
const PLACES=()=>[
 {id:'town',name:'Town Square',desc:'The middle of the city',x:0,z:25},
 {id:'airport',name:'Airport',desc:'The runway, great for planes',x:-60,z:170},
 {id:'farm',name:'The Farm',desc:'Cows and the big red barn',x:140,z:120},
 {id:'mount',name:'Snowy Mountain',desc:'The top of the island',x:MOUNT[0]+8,z:MOUNT[1]+8},
 {id:'stadium',name:'Football Stadium',desc:'Home of the Cougars',x:STAD[0],z:STAD[1]+20,face:[STAD[0],STAD[1]-40]},
 {id:'volcano',name:'Volcano',desc:'Erupts once a week and makes new islands',x:VOLC[0]+80,z:VOLC[1]-12,face:VOLC},
 {id:'zoo',name:'The Zoo',desc:'Lions, elephants and more',x:248,z:-248,face:[ZC[0],ZC[1]]},
 {id:'light',name:'Lighthouse Island',desc:'The little lighthouse island',x:ISLET[0]-14,z:ISLET[1]-10},
 {id:'bear',name:'Bear Island',desc:'Alaskan brown bears',x:BEAR[0]+40,z:BEAR[1]+30,face:BEAR},
 {id:'tiger',name:'Tiger Island',desc:'Tigers in the jungle',x:TIGER[0]+36,z:TIGER[1]-32,face:TIGER},
 {id:'hq',name:'Robot HQ',desc:'Frang, Shauncie and the crew',x:-750,z:165,need:UNLOCK.hq,face:[-750,200]},
 {id:'pad',name:'Rocket Pad',desc:'Blast off to space',x:-832,z:160,need:UNLOCK.hq,face:[PAD[0],PAD[2]]},
 {id:'shop',name:'Shop Island',desc:'Upgrades and paint',x:SHOP[0],z:SHOP[1]+70,need:UNLOCK.shop,face:SHOP},
 ...PLOTS.map((p,i)=>({id:p.id,name:'Build Island '+(i+1),desc:S.plots&&S.plots[p.id]?'Your island!':'An island you can buy',x:p.x,z:p.z+24,need:UNLOCK.plots,face:[p.x,p.z]})),
 {id:'wreck',name:'Sunken Ship',desc:'In the boat, right above it',x:WRECK.x+6,z:WRECK.z+6,water:true},
 {id:'space',name:'Space Station',desc:(S.spaceVisits||0)>0?'Back up to the stars':'Launch the rocket once first',space:true}];
function safeSpot(x,z){for(let r=0;r<60;r+=3)for(let a=0;a<(r?10:1);a++){const px=x+Math.cos(a/10*6.283)*r,pz=z+Math.sin(a/10*6.283)*r,h=H(px,pz);if(h<.6)continue;
  let bad=false;for(const b of boxes)if(!b.step&&px>b.x0-1.5&&px<b.x1+1.5&&pz>b.z0-1.5&&pz<b.z1+1.5&&b.top>h+1.2){bad=true;break}
  if(!bad)for(const o of solids.concat(trees))if(dist2(o.x,o.z,px,pz)<o.r+1.5){bad=true;break}if(!bad)return[px,pz]}return[x,z]}
function openTeleport(){if(state!=='play')return;state='panel';panelKind='tp';releaseAll();showGo();const L=level();
 $('panelC').innerHTML=`<div class="ph"><h2>Teleport</h2><button class="x" id="pX" aria-label="Close">✕</button></div>${act?'<p class="tiny">Teleporting stops the mission you are on.</p>':''}
 <div class="tplist">${PLACES().map(p=>{const lock=p.need&&L<p.need,sp=p.space&&!(S.spaceVisits>0);return`<button class="tp" data-tp="${p.id}" ${lock||sp?'disabled':''}><b>${p.name}</b><small>${lock?'Unlocks at Level '+p.need:p.desc}</small></button>`}).join('')}</div>`;
 $('panel').classList.remove('hide');$('pX').addEventListener('click',closePanel);
 $('panelC').querySelectorAll('[data-tp]').forEach(b=>b.onclick=()=>{closePanel();teleportTo(b.dataset.tp)})}
function teleportTo(id){const p=PLACES().find(q=>q.id===id);if(!p||state!=='play')return;if(act)endMission(false,true);clearGPS();
 if(p.space){if(!SPACE.on)enterSpace();return}
 fade(1,'#fff','');SFX.tf();
 setTimeout(()=>{if(SPACE.on){SPACE.on=false;SPACE.look=null;SPACE.fov=0;camOv=null;$('obj').classList.add('hide')}
  let x=p.x,z=p.z;if(p.water){if(P.mode!==4)transform(4,true);P.sub=false;P.y=0}else{[x,z]=safeSpot(p.x,p.z);if(P.mode===4){P.sub=false;transform(0,true)}}
  P.x=x;P.z=z;P.vy=0;P.spd=0;if(p.face)P.yaw=Math.atan2(p.face[0]-x,p.face[1]-z);
  if(!p.water)P.y=groundAt(x,z,H(x,z)+3)+(P.mode===3?30:P.mode===2?6:.1);anchorYaw=P.yaw;
  cam.x=P.x-Math.sin(P.yaw)*9;cam.z=P.z-Math.cos(P.yaw)*9;cam.y=P.y+5;camYaw=0;camPitch=0;
  for(const f of FRS){const o=slotSpot(f);f.x=o[0];f.z=o[2];f.y=o[1];f.yaw=P.yaw;f.spd=0;f.go=false}
  player.vis=true;modeUI();save();let k=1;const iv=setInterval(()=>{k-=.1;fade(Math.max(0,k),'#fff','');if(k<=0)clearInterval(iv)},40);toast(`Welcome to ${p.name}!`,2.5)},250)}
$('tpBtn').addEventListener('click',()=>openTeleport());$('tp2').addEventListener('click',()=>{$('menu').classList.add('hide');state='play';openTeleport()});
$('homeBtn').addEventListener('click',()=>{if(SPACE.on&&state==='play'){stopLook();exitSpace()}});
let homeShown=false;function stepHome(){const sh=SPACE.on&&state==='play';if(sh!==homeShown){homeShown=sh;$('homeBtn').classList.toggle('hide',!sh)}}

// ---------------- glue ----------------
function fireTurrets(){if((P.turCD||0)>0)return;P.turCD=1.3;const f=fwd(0);for(const lz of [9,4.5,-9]){const o=l2w(0,lz>0?4.6:4.2,lz+2.6);const t=nearestTarget(o[0],o[1],o[2],f,230,.9);let v=[f[0]*85,9,f[2]*85];
  if(t){const dx=t.x-o[0],dz=t.z-o[2],dd=Math.hypot(dx,dz),tt=dd/85;v=[dx/tt,(t.y-o[1])/tt+.5*12*tt,dz/tt]}shots.push({k:'ball',x:o[0],y:o[1],z:o[2],vx:v[0],vy:v[1],vz:v[2],life:5,r:1.3,g:12,blast:9});emit(o[0],o[1],o[2],14,SMOKE,5,1,.8,-1);emit(o[0],o[1],o[2],8,BOOM,6,.7,.3,0)}
 SFX.cannon();SFX.boom()}
function fireCannon(){fireCannon0()}
function fireGuns(){fireGuns0()}
function fireMissile(){fireMissile0()}
if(window.BI_UNLOCK&&!S.unlockInit){S.unlockInit=true;S.coins=99999;S.xp=LEVELS[LEVELS.length-1];for(const i of SHOP_ITEMS)if(i.price>0)S.own[i.id]=true;S.friends=FRIENDS.map(f=>f.id);S.out=S.friends.slice(0,3);
 S.animalCore=true;S.animal='trex';S.boatK='battleship';S.cannon='hyper';S.gun='laser';buildForms();hud();save()}
if(S.animalCore)$('fb6').classList.remove('hide');
spawnFriends();try{buildAnimal()}catch(e){}

/* =====================================================================
   V12: Galaxy Beam, the Y + Mega Cougar battle, health + hospital,
        negative coins, weekly volcano that makes new islands
   ===================================================================== */
let CURSHOT=null,YBTN=null;const V12={t:0,lastTod:null,told:{},hintY:0,pv:[0,0,0],lp:null};
(()=>{const st=document.createElement('style');st.textContent=`
#hpb{position:fixed;left:50%;bottom:calc(var(--sab,0px) + 88px);transform:translateX(-50%);width:min(380px,46vw);z-index:30;pointer-events:none;font:800 12px Nunito,system-ui,sans-serif;display:flex;flex-direction:column-reverse;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.6)}
#hpb.hide{display:none!important}#hpb .row{display:flex;align-items:center;gap:8px;background:rgba(15,23,42,.62);border-radius:12px;padding:5px 10px;margin-top:5px}
#hpb .bar{flex:1;height:14px;border-radius:8px;background:rgba(255,255,255,.18);overflow:hidden}#hpb .bar i{display:block;height:100%;width:100%;border-radius:8px;background:linear-gradient(90deg,#16a34a,#86efac);transition:width .2s}
#hpb .boss .bar i{background:linear-gradient(90deg,#d97706,#fde68a)}#hpb b{min-width:30px;text-align:right}#hpb span{white-space:nowrap}
#hurt{position:fixed;inset:0;pointer-events:none;z-index:29;opacity:0;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 42%,rgba(210,20,20,.7));transition:opacity .25s}
#ybtn{position:fixed;right:calc(var(--sar,0px) + 26px);bottom:calc(var(--sab,0px) + 250px);z-index:31;width:86px;height:86px;border-radius:50%;border:4px solid #fff;background:radial-gradient(circle at 35% 30%,#8ab8ff,#1d4ed8);color:#fff;font:900 46px Nunito,system-ui,sans-serif;box-shadow:0 0 34px rgba(120,180,255,.95);cursor:pointer;animation:ypulse 1.2s ease-in-out infinite}
@keyframes ypulse{50%{box-shadow:0 0 54px rgba(160,210,255,1);transform:scale(1.07)}}
#ybtn.hide,body.cine #ybtn,body.cine #hpb{display:none!important}`;document.head.appendChild(st);
 const d=document.createElement('div');d.id='hpb';d.className='hide';d.innerHTML='<div class="row"><span>❤️ Health</span><div class="bar"><i id="hpF"></i></div><b id="hpN">100</b></div><div class="row boss" id="bossRow"><span>🐾 Mega Cougar</span><div class="bar"><i id="bhF"></i></div></div>';document.body.appendChild(d);
 const h=document.createElement('div');h.id='hurt';document.body.appendChild(h);
 const y=document.createElement('button');y.id='ybtn';y.className='hide';y.textContent='Y';y.setAttribute('aria-label','Press Y');document.body.appendChild(y);YBTN=y;y.addEventListener('click',e=>{e.preventDefault();pressY()})})();
Object.assign(SFX,{hurt:()=>{tone(330,140,.22,'square',.09);noise(.15,1800,300,.14)},ko:()=>{tone(420,60,1.3,'sawtooth',.08);noise(.9,900,80,.2)},
 roar:()=>{noise(2.2,800,90,.55);tone(120,52,2.1,'sawtooth',.17);tone(180,70,1.8,'square',.06,.12)},mew:()=>{tone(760,430,.28,'triangle',.05);tone(540,320,.22,'triangle',.04,.14)},
 stomp:()=>{noise(.8,320,40,.65);tone(62,26,.8,'sine',.55)},swipe:()=>noise(.35,4200,600,.28),toss:()=>noise(.45,1300,200,.22),
 rumble:()=>{noise(3,220,30,.5);tone(42,24,3,'sine',.45)},erupt:()=>{noise(4.5,1600,40,.75);tone(55,22,3.8,'sawtooth',.2)},
 heal:()=>{tone(520,1040,.25,'sine',.09);tone(780,1560,.25,'sine',.07,.1)},gal:()=>{tone(160,900,.45,'sawtooth',.07);tone(80,450,.45,'square',.05)}});

// ---------- coins: dying is the only way below zero, and nothing can be bought while below ----------
function needTxt(price){return S.coins<0?'Declined: coins below 0':'Need '+(price-S.coins)+' more'}
function declined(price){if(SFX.drop)SFX.drop();if(S.coins<0)toast(`Declined. You have ${S.coins} coins. Earn coins to get back above zero first.`,4.5);else toast(`Declined. That costs ${price} coins and you have ${S.coins}.`,3.5)}

// ---------- health: only in battles the player agreed to ----------
const HPS={on:false,hp:100,max:100,inv:0};let hpUiT=0;
function hpUI(){const b=$('hpb');b.classList.toggle('hide',!HPS.on||state==='title');$('hpF').style.width=Math.max(0,HPS.hp/HPS.max*100)+'%';$('hpN').textContent=Math.max(0,Math.ceil(HPS.hp));
 $('hpF').style.background=HPS.hp/HPS.max<.3?'linear-gradient(90deg,#dc2626,#fca5a5)':'';$('bossRow').style.display=BOSS.on?'':'none';if(BOSS.on)$('bhF').style.width=Math.max(0,BOSS.hp/BOSS.max*100)+'%'}
function hurt(dmg,src){if(!HPS.on||HPS.inv>0||state!=='play'||KO.on)return false;HPS.hp-=dmg;HPS.inv=1.2;CAMKICK=Math.max(CAMKICK,.5);
 const h=$('hurt');h.style.opacity=1;setTimeout(()=>{h.style.opacity=0},230);SFX.hurt();
 if(src){const dx=P.x-src[0],dz=P.z-src[1],l=Math.hypot(dx,dz)||1;V12.kb=[dx/l*28,dz/l*28]}
 hpUI();if(HPS.hp<=0)knockedOut();return true}
const KO={on:false,t:0,moved:false};
function knockedOut(){if(KO.on)return;KO.on=true;KO.t=0;KO.moved=false;galStop();state='cutscene';CUT='ko';cine(true);releaseAll();SFX.ko();if(BOSS.on)bossEnd('ko')}
function stepKO(dt){KO.t+=dt;const t=KO.t;
 if(t<1.3)fade(Math.min(1,t/1.1),'#000',t>.35?'Bolt got knocked out!':'');
 else if(!KO.moved){KO.moved=true;const r=ROOMS.find(q=>q.id==='hospital');const st=state;state='play';if(P.mode!==0){P.sub=false;transform(0,true)}if(P.cannon){P.cannon=false;actUI()}state=st;
  P.x=r.cx;P.z=r.bz-9;P.y=groundAt(P.x,P.z,r.y+3)+.05;P.vy=0;P.spd=0;P.yaw=Math.PI;anchorYaw=P.yaw;V12.kb=null;S.coins-=10;hud();HPS.on=false;HPS.hp=HPS.max;hpUI();save();
  camOv=[r.cx+6,r.y+6.5,r.bz-17,r.cx,r.y+1.5,r.bz-4];fade(1,'#000','Waking up in the hospital...')}
 else if(t>3.4){fade(Math.max(0,1-(t-3.4)/1),'#000');if(t>4.6){KO.on=false;CUT='';cine(false);camOv=null;state='play';fade(0,'#000','');
  banner('You woke up in the hospital','You kept all your stuff. The doctors charged 10 coins.','<span><svg><use href="#i-coin"/></svg>-10 coins</span>',6)}}}

// ---------- the Galaxy Beam: held fire, everything in front is gone, the game keeps going ----------
const GALC=[[.16,.34,1],[.3,.55,1],[.55,.32,1],[.8,.88,1],[1,1,1],[.95,.55,1],[.1,.2,.7]];
const GALM1=build(g=>g.add(CYL20,col(0xf4fbff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALM2=build(g=>g.add(CYL20,col(0x2b62ff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALM3=build(g=>g.add(CYL20,col(0x8a4dff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALF=build(g=>g.add(cylP(1,.12,20),col(0x3f74ff,1),Z3,[1,1,1],[Math.PI/2,0,0]));
const GAL={on:false,t:0,n:null,b:null,c:null,f:null,flushT:0,passT:0,lx:1e9,lz:1e9,lyaw:1e9,dirty:false};let galA=null;
function galSnd(on){if(!AC)return;try{if(on&&!galA){const o1=AC.createOscillator(),o2=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain();
  o1.type='sawtooth';o1.frequency.value=58;o2.type='triangle';o2.frequency.value=232;f.type='lowpass';f.frequency.value=900;l.frequency.value=7;lg.gain.value=420;l.connect(lg);lg.connect(f.frequency);
  o1.connect(f);o2.connect(f);f.connect(g);g.gain.setValueAtTime(0,AC.currentTime);g.gain.linearRampToValueAtTime(.11,AC.currentTime+.2);g.connect(master);o1.start();o2.start();l.start();galA={o:[o1,o2,l],g}}
 else if(!on&&galA){const a=galA;galA=null;a.g.gain.cancelScheduledValues(AC.currentTime);a.g.gain.setValueAtTime(a.g.gain.value,AC.currentTime);a.g.gain.linearRampToValueAtTime(0,AC.currentTime+.2);setTimeout(()=>{for(const o of a.o)try{o.stop()}catch(e){}},300)}}catch(e){}}
function galStart(){GAL.on=true;GAL.t=0;if(!GAL.n){GAL.n=addRoot(node(GALM1));GAL.b=addRoot(node(GALM2));GAL.b.alpha=.55;GAL.c=addRoot(node(GALM3));GAL.c.alpha=.22;GAL.f=addRoot(node(GALF));GAL.f.alpha=.5;for(const q of [GAL.n,GAL.b,GAL.c,GAL.f])q.noShadow=true}for(const q of [GAL.n,GAL.b,GAL.c,GAL.f])q.vis=true;GAL.passT=0;SFX.gal();galSnd(true)}
function galStop(){if(!GAL.on)return;GAL.on=false;if(GAL.n)for(const q of [GAL.n,GAL.b,GAL.c,GAL.f])q.vis=false;galSnd(false);if(GAL.dirty){GAL.dirty=false;flushDestruction()}}
function galCarve(x,z,R,yb){let ch=false;for(const t of terrains){const pa=t.pa;if(x+R<pa.x0||x-R>pa.x0+pa.size||z+R<pa.z0||z-R>pa.z0+pa.size)continue;
 const i0=Math.max(0,Math.floor((x-R-pa.x0)/pa.cell)),i1=Math.min(pa.seg,Math.ceil((x+R-pa.x0)/pa.cell)),j0=Math.max(0,Math.floor((z-R-pa.z0)/pa.cell)),j1=Math.min(pa.seg,Math.ceil((z+R-pa.z0)/pa.cell));
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=dist2(pa.x0+i*pa.cell,pa.z0+j*pa.cell,x,z);if(d>R)continue;const k=j*pa.nv+i;const g0=pa.g0?pa.g0[k]:pa.g[k];if(g0<-1)continue;
  const tg=Math.min(g0-2.5,yb-6),f=1-sstep(R*.5,R,d),v=g0+(tg-g0)*f;if(v<pa.g[k]-.05){if(!pa.g0)pa.g0=pa.g.slice();pa.g[k]=v;digMark(pa,k);t.dirty=true;ch=true}}}return ch}
function stepGalaxy(dt){const want=state==='play'&&P.mode===0&&P.cannon&&S.cannon==='galaxy'&&inp.a1&&P.cannonT>.35&&!SPACE.on&&!KO.on;
 if(want&&!GAL.on)galStart();else if(!want&&GAL.on)galStop();if(!GAL.on)return;
 GAL.t+=dt;const tip=l2w(-.84,2.08,2.1),f=fwd(0),Lb=2900,yb=tip[1],gr=Math.min(1,GAL.t/.3),w=(5+.6*Math.sin(time*41))*gr;
 const R0=[0,P.yaw,0],FL=34,mid=(a,L)=>[tip[0]+f[0]*(a+L/2),yb,tip[2]+f[2]*(a+L/2)];GAL.n.p=mid(0,Lb);GAL.n.r=R0;GAL.n.s=[w,w,Lb];
 const pb=(10+1.2*Math.sin(time*23))*gr,po=(16+2*Math.sin(time*9))*gr;GAL.b.p=mid(FL,Lb-FL);GAL.b.r=R0;GAL.b.s=[pb,pb,Lb-FL];GAL.c.p=mid(FL,Lb-FL);GAL.c.r=R0;GAL.c.s=[po,po*(1+.08*Math.cos(time*7)),Lb-FL];GAL.c.alpha=.17+.07*Math.sin(time*13);
 GAL.f.p=mid(0,FL);GAL.f.r=R0;GAL.f.s=[po*.8,po*.8,FL];
 const px=-f[2],pz=f[0];
 for(let i=0;i<22;i++){const s=20+Math.random()*320,a=time*7+s*.06+i*.52,r=7+Math.random()*9;emit(tip[0]+f[0]*s+px*Math.cos(a)*r,yb+Math.sin(a)*r,tip[2]+f[2]*s+pz*Math.cos(a)*r,1,GALC,2,.7,.5,0)}
 if(Math.random()<.5)emit(tip[0]+f[0]*2,yb,tip[2]+f[2]*2,2,GALC,3,.24,.2,0);CAMKICK=Math.max(CAMKICK,.14);
 GAL.passT-=dt;if(GAL.passT<=0){const moved=Math.hypot(tip[0]-GAL.lx,tip[2]-GAL.lz)>1.2||Math.abs(P.yaw-GAL.lyaw)>.006;GAL.passT=moved?.1:.5;GAL.lx=tip[0];GAL.lz=tip[2];GAL.lyaw=P.yaw;let n=0;
  for(let s=5;s<=Lb;s+=5){const x=tip[0]+f[0]*s,z=tip[2]+f[2]*s;if(Math.abs(x)>WORLD+40||Math.abs(z)>WORLD+40)break;n+=destroyAt(x,z,16);if(galCarve(x,z,17,yb))GAL.dirty=true}
  GAL.dirty=true;if(n&&Math.random()<.8)SFX.boom()}
 GAL.flushT+=dt;if(GAL.dirty&&GAL.flushT>.2){GAL.flushT=0;GAL.dirty=false;flushDestruction()}
 const inB=(x,z,r)=>{const dx=x-tip[0],dz=z-tip[2],s=dx*f[0]+dz*f[2];return s>-2&&s<Lb&&Math.abs(dx*px+dz*pz)<r};
 for(const t of targets.slice())if(t.alive&&!t.boss&&inB(t.x,t.z,18+(t.r||1))&&Math.abs(t.y-yb)<40)hitTarget(t);
 for(const k of SHARKS)if(k.alive&&inB(k.x,k.z,20))scareShark(k);
 for(const c of traffic){if(c.zap||c.lc||c.free||!c.root)continue;if(inB(c.x,c.z,18)){c.zap=20;c.free=true;c.root.vis=false;if(c.sol){c.sol.x=c.sol.z=1e5}emit(c.x,ROADY+1,c.z,22,BOOM,10,.9,.8,4);emit(c.x,ROADY+1,c.z,16,GALC,8,.5,.7,2)}}
 for(const q of peds)if(q.vy<=0&&inB(q.x,q.z,18))q.vy=13;
 if(BOSS.on&&BOSS.st!=='down'&&inB(BOSS.x,BOSS.z,2.2*BOSS.K+12)&&yb>BOSS.y-4&&yb<BOSS.y+9.5*BOSS.K){CURSHOT=null;bossDmg(520*dt,[BOSS.x,yb,BOSS.z])}}

// ---------- the Y on the mountain ----------
const YF=(()=>{const dir=nrm([.15,0,.989]),per=[dir[2],0,-dir[0]],M=MOUNT,Hr=r=>H(M[0]+dir[0]*r,M[1]+dir[2]*r);
 let r0=40;for(let r=6;r<160;r+=.5){if(Hr(r)<103){r0=r;break}}
 const S0=26,st=.5,N=S0*4,arr=new Float32Array(N+1);arr[S0*2]=r0;
 for(let i=S0*2+1;i<=N;i++){const r=arr[i-1],sl=Hr(r-.5)-Hr(r+.5);arr[i]=Math.max(0,r-st/Math.sqrt(1+sl*sl))}
 for(let i=S0*2-1;i>=0;i--){const r=arr[i+1],sl=Hr(r-.5)-Hr(r+.5);arr[i]=r+st/Math.sqrt(1+sl*sl)}
 const rAt=s=>{const f=clamp((s+S0)/st,0,N-1e-3),i=f|0,t=f-i;return arr[i]+(arr[i+1]-arr[i])*t};
 const pt=(a,s)=>{const r=rAt(s);return[M[0]+dir[0]*r+per[0]*a,M[1]+dir[2]*r+per[2]*a]};const c=pt(0,0);return{dir,per,pt,c:[c[0],H(c[0],c[1]),c[1]]}})();
function inY(a,s){if(s<-18||s>18)return false;const sd=(ax,as,bx,bs)=>{const vx=bx-ax,vs=bs-as,t=clamp(((a-ax)*vx+(s-as)*vs)/(vx*vx+vs*vs),0,1);return Math.hypot(a-ax-vx*t,s-as-vs*t)};
 return Math.min(sd(0,-18,0,-1),sd(0,-2.5,-11.5,18),sd(0,-2.5,11.5,18))<=3.5}
const YBASE=[],YGLOW=[];
(()=>{const cs=1.5;for(let a=-16;a<=16;a+=cs)for(let s=-18+cs/2;s<=18;s+=cs){if(!inY(a,s))continue;const[x,z]=YF.pt(a,s),y=H(x,z),n=nrm([H(x-1,z)-H(x+1,z),2,H(x,z-1)-H(x,z+1)]),r=[Math.acos(clamp(n[1],-1,1)),Math.atan2(n[0],n[2]),0];
  YBASE.push([x+n[0]*.15,y+n[1]*.15,z+n[2]*.15,r]);YGLOW.push([x+n[0]*.5,y+n[1]*.5,z+n[2]*.5,r])}})();
const YB=addRoot(node(build(g=>{for(const[x,y,z,r]of YBASE)g.add(BOX,col(0xf3f1ea),[x,y,z],[1.62,.6,1.62],r,{t:T.concrete,r:3})}))),
 YG=addRoot(node(build(g=>{for(const[x,y,z,r]of YGLOW)g.add(BOX,col(0xe4eeff,.72),[x,y,z],[1.66,.22,1.66],r)})));YG.vis=false;YG.noShadow=true;
const litNight=n=>n%3===0;
function yLitNow(){if(ENV.night<.42||SPACE.on)return false;const n=S.dayN||0;if(S.yWon===n)return false;return!!window.BI_UNLOCK||/ylit/.test(location.hash)||litNight(n)}
function nearY(){return Math.hypot(P.x-YF.c[0],P.y-YF.c[1],P.z-YF.c[2])<55}
function pressY(){if(state!=='play'||BOSS.on||KO.on)return;if(!nearY()){toast('Go to the big Y on the mountain first!',3);return}
 if(!yLitNow()){toast('The Y is dark right now. It lights up every third night. Come back when it glows!',5);return}
 if(act){toast('Finish your mission first, then come back!',3);return}releaseAll();
 queueModal({title:'🐾 Wake the cougars?',html:`<p>A whole pack of cougars sleeps on this mountain. Wake them up and they’ll jump on each other to make the <b>MEGA COUGAR</b>, taller than the skyscraper!</p><p>This is a real battle. You’ll get a <b>health bar</b>. If it runs out, you wake up in the hospital at the base and lose <b>10 coins</b>. You keep all your stuff.</p><p>Win and you get <b>5,000 coins</b>!</p>`,
  buttons:[{label:'Fight!',fn:cougarStart},{label:'Not now',alt:true}]})}

// ---------- cougars ----------
const CG={tan:0xbf9468,dk:0x8f6a46,cream:0xf0e2cc,tip:0x2e2219,nose:0x6b4036,claw:0xf6f1e4},FUR={r:.8};
const CUBM=build(g=>{g.add(SPH,col(CG.tan),[0,.95,-.15],[.42,.42,.85],0,FUR);g.add(SPH,col(CG.tan),[0,1.0,.45],[.42,.46,.45],0,FUR);g.add(SPHM,col(CG.cream),[0,.8,.12],[.3,.22,.6]);
 g.add(SPH,col(CG.tan),[0,1.3,.92],[.3,.27,.32]);g.add(SPHM,col(CG.cream),[0,1.21,1.15],[.17,.13,.16]);g.add(SPHL,col(CG.nose),[0,1.26,1.3],[.05,.04,.04]);
 for(const s of [-1,1]){g.add(CONE7,col(CG.tan),[s*.16,1.52,.86],[.08,.13,.06],[0,0,-s*.2]);g.add(CONE7,col(CG.tip),[s*.18,1.62,.86],[.04,.05,.03],[0,0,-s*.2]);g.add(SPHL,col(0x1e1712),[s*.11,1.36,1.205],[.06,.045,.03]);g.add(SPHL,col(0xffb020,.9),[s*.11,1.36,1.225],[.042,.034,.02])}});
const CLEGM=build(g=>{g.add(CYL7,col(CG.tan),[0,-.32,0],[.11,.64,.11]);g.add(SPHL,col(CG.cream),[0,-.66,.05],[.12,.07,.16])}),
 CTAILM=build(g=>{seg(g,col(CG.tan),[0,0,0],[0,-.15,-.5],.08,.07);seg(g,col(CG.tan),[0,-.15,-.5],[0,-.05,-.95],.07,.06);g.add(SPHL,col(CG.tip),[0,-.03,-1.0],[.07,.07,.1])});
const CUBS=[];
function makeCub(x,z){const n=addRoot(node(CUBM)),s=2.3;n.s=[s,s,s];const legs=[[.2,.55],[-.2,.55],[.2,-.5],[-.2,-.5]].map(([a,b])=>kid(n,CLEGM,[a,.72,b]));const tail=kid(n,CTAILM,[0,1.0,-.95]);
 const c={n,legs,tail,x,z,y:H(x,z),yaw:0,ph:Math.random()*6,st:'run',t:0};n.p=[x,c.y,z];CUBS.push(c);return c}
function cubPose(c,dt,run){c.ph+=dt*(run?14:0);const q=c.ph;c.legs.forEach((L,i)=>{L.r=[run?Math.sin(q+(i<2?0:Math.PI)+(i%2)*.5)*.95:c.st==='stack'?(i<2?-1.1:1.1):0,0,0]});c.tail.r=[.2*Math.sin(q*.5),.5*Math.sin(time*3+c.ph),0];c.n.p=[c.x,c.y,c.z];c.n.r=[run?-.08*Math.abs(Math.sin(q)):0,c.yaw,0]}
function runTo(c,tx,tz,sp,dt){const dx=tx-c.x,dz=tz-c.z,d=Math.hypot(dx,dz);if(d<1)return true;const m=Math.min(d,sp*dt);c.x+=dx/d*m;c.z+=dz/d*m;c.yaw=Math.atan2(dx,dz);c.y=H(c.x,c.z);return false}
function cubsHome(x,z,n){for(let i=0;i<n;i++){const c=makeCub(x+(Math.random()-.5)*30,z+(Math.random()-.5)*30);c.st='home';const t=YF.pt((Math.random()-.5)*24,(Math.random()-.5)*30);c.hx=t[0];c.hz=t[1];c.t=0}}
function stepCubsHome(dt){for(let i=CUBS.length-1;i>=0;i--){const c=CUBS[i];if(c.st!=='home')continue;c.t+=dt;const done=runTo(c,c.hx,c.hz,34,dt);cubPose(c,dt,true);if(done||c.t>16){removeRoot(c.n);CUBS.splice(i,1)}}}

// ---------- the Mega Cougar ----------
const MC_HIPS=build(g=>{g.add(SPH,col(CG.tan),[0,0,0],[1.25,.95,1.0],0,FUR);g.add(SPH,col(CG.cream),[0,-.15,.42],[.9,.7,.6])});
const MC_TORSO=build(g=>{g.add(SPH,col(CG.tan),[0,.9,0],[.95,1.3,.85],0,FUR);g.add(SPH,col(CG.tan),[0,2.25,.12],[1.28,1.38,1.08],0,FUR);g.add(SPH,col(CG.cream),[0,1.2,.4],[.7,1.25,.45]);
 g.add(SPH,col(CG.cream),[0,2.3,.72],[.8,.92,.45]);g.add(SPH,col(CG.dk),[0,2.35,-.48],[1.05,1.15,.66],0,FUR);for(const s of [-1,1])g.add(SPH,col(CG.tan),[s*1.12,2.8,0],[.6,.55,.55],0,FUR);
 seg(g,col(CG.tan),[0,3.0,.15],[0,3.95,.55],.56,.44);seg(g,col(CG.cream),[0,3.0,.5],[0,3.85,.82],.32,.26)});
const MC_HEAD=build(g=>{const W=col(0xf7f1e6),D=col(0x1e1712),T2=col(CG.tan),C=col(CG.cream),A=col(0xffb020,.85);
 g.add(SPH,T2,[0,.36,0],[.66,.56,.76],0,FUR);g.add(SPH,T2,[0,.58,.2],[.5,.24,.44],0,FUR);g.add(SPH,col(CG.dk),[0,.69,-.1],[.47,.23,.5]);
 g.add(SPH,T2,[0,.3,.62],[.18,.17,.32],0,FUR);g.add(SPHM,col(0xa86a5c),[0,.27,.93],[.13,.08,.07]);for(const s of [-1,1])g.add(SPHL,D,[s*.05,.25,.99],[.03,.02,.02]);
 g.add(SPH,W,[0,-.02,.6],[.22,.15,.22]);seg(g,D,[0,.2,.95],[0,.1,.92],.012,.012);
 for(const s of [-1,1]){g.add(SPH,T2,[s*.36,.18,.32],[.3,.28,.34],0,FUR);for(let k=0;k<3;k++)g.add(CONE7,C,[s*(.58+k*.03),.1-k*.07,.22-k*.04],[.07,.16,.05],[0,0,s*(1.5+k*.2)]);
  g.add(SPHM,D,[s*.25,.45,.665],[.165,.125,.06]);g.add(SPHM,W,[s*.25,.45,.69],[.145,.105,.05]);g.add(SPHM,A,[s*.25,.452,.715],[.1,.092,.04]);g.add(SPHL,D,[s*.25,.452,.75],[.038,.062,.02]);g.add(SPHL,col(0xffffff,1),[s*.22,.485,.762],[.018,.018,.01]);
  g.add(SPHM,T2,[s*.26,.565,.655],[.18,.05,.09]);seg(g,D,[s*.16,.41,.73],[s*.2,.2,.85],.022,.016);
  g.add(SPH,C,[s*.15,.13,.8],[.2,.16,.2]);g.add(SPHM,D,[s*.29,.1,.7],[.1,.12,.14]);for(let k=0;k<3;k++){g.add(SPHL,D,[s*(.12+k*.06),.11-k*.03,.95-k*.04],[.018,.018,.016]);seg(g,W,[s*(.2+k*.03),.13-k*.035,.9],[s*(.85+k*.05),.17-k*.09,.88],.007,.004)}
  g.add(SPH,T2,[s*.4,.86,-.12],[.19,.23,.08]);g.add(SPH,D,[s*.4,.87,-.16],[.18,.22,.05]);g.add(SPHM,C,[s*.4,.84,-.07],[.12,.15,.04]);g.add(CONE7,C,[s*.4,.78,-.05],[.05,.12,.03]);
  g.add(CONE7,W,[s*.12,.0,.83],[.035,.12,.035],[Math.PI,0,0])}});
const MC_JAW=build(g=>{g.add(SPH,col(0xf7f1e6),[0,-.09,.3],[.26,.11,.3]);g.add(SPHM,col(0x8a2d2d),[0,-.01,.28],[.2,.05,.24]);for(const s of [-1,1])g.add(CONE7,col(CG.claw),[s*.12,.04,.5],[.035,.11,.035])});
const MC_ARM=build(g=>{seg(g,col(CG.tan),[0,0,0],[0,-1.6,.25],.46,.36);g.add(SPH,col(CG.tan),[0,-1.6,.25],[.38,.38,.38],0,FUR)});
const MC_FORE=build(g=>{seg(g,col(CG.tan),[0,0,0],[0,-1.45,.35],.36,.29);g.add(SPH,col(CG.tan),[0,-1.7,.45],[.46,.36,.56],0,FUR);g.add(SPHM,col(CG.cream),[0,-1.82,.62],[.36,.2,.4]);for(let i=0;i<4;i++){g.add(CONE7,col(CG.claw),[(i-1.5)*.2,-1.86,.95],[.06,.32,.06],[Math.PI/2+.35,0,0]);g.add(SPHL,col(0x3a2a26),[(i-1.5)*.17,-1.98,.78],[.07,.04,.07])}g.add(SPHM,col(0x3a2a26),[0,-2.0,.55],[.2,.05,.16])});
const MC_THIGH=build(g=>{seg(g,col(CG.tan),[0,.25,0],[0,-2.0,.55],.82,.52);g.add(SPH,col(CG.tan),[0,-2.0,.55],[.5,.5,.5],0,FUR)});
const MC_SHIN=build(g=>{seg(g,col(CG.tan),[0,0,0],[0,-1.75,-.6],.46,.32);g.add(SPH,col(CG.tan),[0,-1.75,-.6],[.34,.34,.34])});
const MC_FOOT=build(g=>{seg(g,col(CG.tan),[0,0,0],[0,-.38,.6],.32,.3);g.add(SPH,col(CG.cream),[0,-.36,.75],[.48,.22,.62]);for(let i=0;i<4;i++)g.add(CONE7,col(CG.claw),[(i-1.5)*.2,-.4,1.32],[.05,.22,.05],[Math.PI/2,0,0])});
const MC_TAIL=build(g=>{const Q=[[0,0,0],[0,-1.0,-1.1],[0,-2.0,-2.1],[0,-2.6,-3.3],[0,-2.5,-4.6],[0,-1.8,-5.6],[0,-.9,-6.1]];for(let i=0;i<6;i++)seg(g,col(i<4?CG.tan:i<5?CG.dk:CG.tip),Q[i],Q[i+1],.36-i*.025,.34-i*.025);g.add(SPH,col(CG.tip),[0,-.85,-6.15],[.24,.28,.26])});
function makeMega(){const root=addRoot(node());const hips=kid(root,MC_HIPS,[0,4.35,0]);const torso=kid(hips,MC_TORSO,[0,.45,0]);const head=kid(torso,MC_HEAD,[0,3.98,.62]);const jaw=kid(head,MC_JAW,[0,-.02,.55]);
 const arms=[-1,1].map(s=>{const a=kid(torso,MC_ARM,[s*1.4,2.8,.1]);const f=kid(a,MC_FORE,[0,-1.6,.25]);return{a,f,s}});
 const legs=[-1,1].map(s=>{const t=kid(root,MC_THIGH,[s*.78,4.35,0]);const sh=kid(t,MC_SHIN,[0,-2.0,.55]);const ft=kid(sh,MC_FOOT,[0,-1.75,-.6]);return{t,sh,ft,s}});
 const tail=kid(hips,MC_TAIL,[0,.1,-.85]);return{root,hips,torso,head,jaw,arms,legs,tail}}
const BOSS={on:false,st:'',at:0,hp:900,max:900,K:10.4,sc:1,x:0,z:0,y:0,yaw:0,ph:0,spdNow:0,atkCD:2,side:1,m:null,parts:[],drops:0,rock:null,destT:0,did:false,roared:false};
const BPART=[[0,8.8,1.0,1.1],[0,7.0,.45,1.6],[0,5.2,.15,1.4],[.8,2.5,.25,1.0],[-.8,2.5,.25,1.0],[.8,.8,.2,.85],[-.8,.8,.2,.85]];
function bossPose(dt){const B=BOSS,m=B.m,K=B.K*B.sc;m.root.p=[B.x,B.y,B.z];m.root.r=[0,B.yaw,0];m.root.s=[K,K,K];
 const walk=B.st==='walk'?Math.min(1,B.spdNow/8):0;B.ph+=dt*B.spdNow*.1;const ph=B.ph,t=B.at;
 m.hips.p=[0,4.35+Math.abs(Math.sin(ph))*.18*walk,0];m.hips.r=[0,0,Math.sin(ph)*.05*walk];m.torso.r=[.12+.03*Math.sin(time*2),Math.sin(ph)*.12*walk,0];
 for(const L of m.legs){const q=ph+(L.s>0?0:Math.PI);L.t.r=[-Math.sin(q)*.5*walk,0,0];L.sh.r=[Math.max(0,Math.sin(q+.6))*.7*walk,0,0];L.ft.r=[-Math.max(0,Math.sin(q+.6))*.4*walk,0,0]}
 for(const A of m.arms){const q=ph+(A.s>0?Math.PI:0);A.a.r=[-1.1+Math.sin(q)*.35*walk+.05*Math.sin(time*2.3+A.s),0,A.s*.25];A.f.r=[-.9,0,0]}
 m.tail.r=[.15*Math.sin(time*1.3),.45*Math.sin(time*1.7),0];m.head.r=[.05*Math.sin(time*1.1),0,0];m.jaw.r=[.06,0,0];
 if(B.st==='swipe'){const A=m.arms[B.side>0?1:0],s=A.s;if(t<.55){const k=t/.55;A.a.r=[-1.1-1.6*k,0,s*(.25+.5*k)];A.f.r=[-.9+.5*k,0,0];m.torso.r[1]=-s*.35*k}
  else if(t<.8){const k=(t-.55)/.25;A.a.r=[-2.7+2.6*k,-s*.9*k,s*(.75-.9*k)];A.f.r=[-.4,0,0];m.torso.r[1]=s*(-.35+.8*k)}
  else{const k=Math.min(1,(t-.8)/.3);A.a.r=[-.1-1.0*k,-s*.9*(1-k),s*(-.15+.4*k)];m.torso.r[1]=s*.45*(1-k)}}
 else if(B.st==='stomp'){const L=m.legs[1];if(t<.6){const k=t/.6;L.t.r=[-1.15*k,0,0];L.sh.r=[1.15*k,0,0];m.hips.p[1]+=.25*k}else if(t<.72){const k=(t-.6)/.12;L.t.r=[-1.15*(1-k),0,0];L.sh.r=[1.15*(1-k),0,0]}
  for(const A of m.arms)A.a.r=[-.6,0,A.s*.95]}
 else if(B.st==='throw'){const A=m.arms[1];if(t<.4){const k=t/.4;A.a.r=[-1.1+1.0*k,0,.2];A.f.r=[-.9+.9*k,0,0];m.torso.r[0]=.12+.55*k}
  else if(t<.85){const k=(t-.4)/.45;A.a.r=[-.1-2.8*k,0,.2+.2*k];A.f.r=[-.7*k,0,0];m.torso.r[0]=.67-.75*k}else{const k=Math.min(1,(t-.85)/.25);A.a.r=[-2.9+2.0*k,0,.4];A.f.r=[-.7,0,0];m.torso.r[0]=-.08+.2*k}}
 else if(B.st==='roar'||B.st==='win'||B.st==='intro'){const t2=Math.max(0,t),k=Math.min(1,t2/.4)*(t2>1.8?Math.max(0,1-(t2-1.8)/.3):1);m.head.r=[-.5*k,0,0];m.jaw.r=[.06+.75*k,0,0];for(const A of m.arms){A.a.r=[-1.1-.7*k,0,A.s*(.25+1.0*k)];A.f.r=[-.9+.4*k,0,0]}}
 else if(B.st==='down'){const k=Math.min(1,t/1.1);m.hips.p[1]=4.35-2.2*k;for(const L of m.legs){L.t.r=[-1.4*k,0,0];L.sh.r=[1.9*k,0,0]}m.torso.r[0]=.12+.55*k;m.head.r=[.35*k,0,0];for(const A of m.arms)A.a.r=[-.3,0,A.s*.3]}
 const c=Math.cos(B.yaw),s=Math.sin(B.yaw);B.parts.forEach((p,i)=>{const[ox,oy,oz,r]=BPART[i];p.x=B.x+(ox*c+oz*s)*K;p.z=B.z+(-ox*s+oz*c)*K;p.y=B.y+oy*K;p.r=r*K})}
function bossLocal(lx,ly,lz){const B=BOSS,K=B.K*B.sc,c=Math.cos(B.yaw),s=Math.sin(B.yaw);return[B.x+(lx*c+lz*s)*K,B.y+ly*K,B.z+(-lx*s+lz*c)*K]}
function bossFight(){const B=BOSS;B.on=true;B.st='walk';B.at=0;B.atkCD=1.5;B.hp=B.max;B.drops=0;B.roared=false;B.spdNow=0;B.parts=BPART.map(()=>({boss:true,alive:true,hp:1e9,x:0,y:0,z:0,r:1}));for(const p of B.parts)targets.push(p);
 HPS.on=true;HPS.hp=HPS.max;HPS.inv=1.5;hpUI();toast(touchUI()?'FIGHT! Blast it with your cannon, guns or missiles. Fly or jump to dodge!':'FIGHT! Blast it with your cannon (F), guns or missiles. Jump or fly to dodge!',5)}
function bossClear(){const B=BOSS;for(const p of B.parts){const i=targets.indexOf(p);if(i>=0)targets.splice(i,1)}B.parts=[];for(const r of ROCKS.splice(0)){removeRoot(r.n);const i=targets.indexOf(r);if(i>=0)targets.splice(i,1)}
 for(const r of RINGS.splice(0))removeRoot(r.n);for(const h of HEARTS.splice(0))removeRoot(h.n)}
function bossPoof(){const B=BOSS;if(B.m)B.m.root.vis=false;const p=bossLocal(0,4,0);emit(p[0],p[1],p[2],60,DUST,22,3,1.6,4,8);emit(p[0],p[1]+20,p[2],50,[[1,1,1],[.95,.85,.6]],18,1.6,1.2,2,6);cubsHome(B.x,B.z,16);SFX.boom()}
function bossEnd(why){const B=BOSS;if(!B.on)return;B.on=false;bossClear();bossPoof();if(why!=='ko'){HPS.on=false;HPS.hp=HPS.max}hpUI();
 if(why==='leave')toast('The Mega Cougar ran back to its mountain.',4)}
const DMGK={flame:4,blaster:2.5,laser:3,bubble:3.5,plasma:18,missile:25,water:1.5,net:1,pie:1.5,confetti:1,hyper:110};
function bossHitBy(t){const s=CURSHOT;if(s){if(s._bh)return;s._bh=true}const k=s?(s.k||(s.ix!==undefined?'hyper':'')):'';bossDmg(DMGK[k]||(s&&s.blast?10+s.blast:2.5),[t.x,t.y,t.z])}
function bossDmg(a,at){const B=BOSS;if(!B.on||B.st==='down')return;B.hp-=a;if(at&&Math.random()<.6)emit(at[0],at[1],at[2],6,SPARK,6,.7,.4,2);const f=B.hp/B.max;
 if(B.hp>0&&B.drops<3&&f<.75-B.drops*.25){B.drops++;dropHeart()}if(!B.roared&&f<.5&&B.st==='walk'){B.roared=true;B.st='roar';B.at=0;B.did=false}
 if(B.hp<=0){B.hp=0;B.st='down';B.at=0;B.did=false;HPS.inv=99;for(const p of B.parts)p.alive=false;SFX.roar()}hpUiT=0}
function bossPick(d){const B=BOSS,K=B.K,air=P.y-groundAt(P.x,P.z,P.y+1)>5,r=Math.random();B.at=0;B.did=false;B.spdNow=0;
 if(d<5*K&&P.y-B.y<9*K&&r<.6){B.st='swipe';B.side=Math.random()<.5?-1:1}else if(!air&&d<12*K&&r<.75){B.st='stomp'}else{B.st='throw';newRock()}}
function bossIdle(){const B=BOSS;B.st='walk';B.at=0;B.atkCD=(1.9+Math.random()*1.5)*(.6+.4*B.hp/B.max)}
function stepBoss(dt){const B=BOSS;if(!B.on||!B.m)return;B.at+=dt;const dx=P.x-B.x,dz=P.z-B.z,d=Math.hypot(dx,dz)||1,K=B.K;
 if(SPACE.on||act||d>700){bossEnd('leave');return}
 if(B.st!=='down'){let dy=Math.atan2(dx,dz)-B.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;B.yaw+=clamp(dy,-1.3*dt,1.3*dt)*(B.st==='walk'?1:.45)}
 if(B.st==='walk'){const tg=d>4.3*K?16:0;B.spdNow+=(tg-B.spdNow)*Math.min(1,dt*2);const nx=B.x+Math.sin(B.yaw)*B.spdNow*dt,nz=B.z+Math.cos(B.yaw)*B.spdNow*dt;
  if(H(nx,nz)>-1.5){B.x=nx;B.z=nz}else B.spdNow*=.5;B.destT-=dt;
  if(B.destT<=0&&B.spdNow>3){B.destT=.4;for(const L of [-1,1])destroyAt(B.x+Math.cos(B.yaw)*L*.8*K,B.z-Math.sin(B.yaw)*L*.8*K,1.1*K);flushDestruction()}
  B.atkCD-=dt;if(B.atkCD<=0)bossPick(d)}
 else if(B.st==='swipe'){if(!B.did&&B.at>.62){B.did=true;SFX.swipe();const p=bossLocal(B.side*1.6,6,3.2);emit(p[0],p[1],p[2],14,[[1,1,1],[.9,.85,.7]],14,.8,.35,0);if(d<5.4*K&&P.y-B.y<9.8*K)hurt(9,[B.x,B.z])}if(B.at>1.1)bossIdle()}
 else if(B.st==='stomp'){if(!B.did&&B.at>.68){B.did=true;stompRing()}if(B.at>1.35)bossIdle()}
 else if(B.st==='throw'){const rk=B.rock;if(rk&&!rk.flying){const k=B.at<.4?B.at/.4:B.at<.85?(B.at-.4)/.45:1,p=B.at<.4?bossLocal(1.65,lerp(6,1.4,k),lerp(1.6,2.8,k)):bossLocal(1.75,lerp(1.4,10.2,k),lerp(2.8,-1.2,k));rk.x=p[0];rk.y=p[1];rk.z=p[2];rk.n.p=p}
  if(!B.did&&B.at>.85){B.did=true;throwRock()}if(B.at>1.2)bossIdle()}
 else if(B.st==='roar'){if(!B.did&&B.at>.4){B.did=true;SFX.roar();CAMKICK=Math.max(CAMKICK,.9);if(d<9*K&&HPS.on){V12.kb=[dx/d*30,dz/d*30]}}if(B.at>2.2)bossIdle()}
 else if(B.st==='down'){if(!B.did&&B.at>1.5){B.did=true;bossWin()}}
 B.y+=(Math.max(H(B.x,B.z),-1)-B.y)*Math.min(1,dt*6);bossPose(dt);
 if(B.on&&d<1.7*K&&P.y<B.y+8*K){P.x=B.x+dx/d*1.7*K;P.z=B.z+dz/d*1.7*K}
 hpUiT-=dt;if(hpUiT<=0){hpUiT=.1;hpUI()}}
function bossNow(x,z){const B=BOSS;if(!B.m)B.m=makeMega();B.m.root.vis=true;B.x=x==null?STAD[0]:x;B.z=z==null?STAD[1]:z;B.y=H(B.x,B.z);B.sc=1;B.yaw=Math.atan2(P.x-B.x,P.z-B.z);bossFight()}
function dbgKey(c){if(c==='KeyJ'){const y=YF.c;P.x=y[0]+YF.dir[0]*12;P.z=y[2]+YF.dir[2]*12;P.y=H(P.x,P.z)+.5;P.yaw=Math.atan2(-YF.dir[0],-YF.dir[2]);anchorYaw=P.yaw}
 if(c==='KeyK'){P.x=STAD[0];P.z=STAD[1]+30;P.y=H(P.x,P.z)+.5;P.yaw=Math.PI;anchorYaw=P.yaw;bossNow()}if(c==='KeyL')erupt();if(c==='KeyU'){S.own.galaxy=true;S.cannon='galaxy';actUI()}
 if(c==='KeyI'){HPS.inv=0;hurt(1000)}if(c==='KeyO'&&BOSS.on)bossDmg(BOSS.hp+1)}
function bossWin(){const B=BOSS;S.coins+=5000;S.yWon=S.dayN||0;S.cougarWins=(S.cougarWins||0)+1;hud();save();SFX.win();fade(.8,'#fff','');setTimeout(()=>fade(0,'#fff',''),350);
 bossEnd('win');for(let i=0;i<6;i++)setTimeout(()=>emit(P.x,P.y+8,P.z,60,CONF,16,.7,2.2,6,8),i*300);
 banner('You beat the Mega Cougar!','The cougars ran back home to their mountain.','<span><svg><use href="#i-coin"/></svg>+5,000 coins</span>',7)}
// boulders it throws (shoot them to smash them!)
const BOULDM=build(g=>g.add(CROWN[1],col(0x7d7a74),Z3,[1,1,1],0,{t:T.concrete,r:2})),ROCKS=[];
function newRock(){const p=bossLocal(1.65,6,1.6),n=addRoot(node(BOULDM));n.s=[4.2,3.6,4.2];n.p=p;const r={x:p[0],y:p[1],z:p[2],r:5,alive:true,hp:3,rock:true,n,flying:false,vx:0,vy:0,vz:0,t:0,
 die(){emit(r.x,r.y,r.z,26,[[.5,.48,.45],[.38,.36,.33]],12,1.4,1,20,6);SFX.boom();removeRoot(r.n);const i=ROCKS.indexOf(r);if(i>=0)ROCKS.splice(i,1);const j=targets.indexOf(r);if(j>=0)targets.splice(j,1)}};ROCKS.push(r);targets.push(r);BOSS.rock=r}
function throwRock(){const r=BOSS.rock;if(!r||!r.alive)return;SFX.toss();r.flying=true;const T2=clamp(Math.hypot(P.x-r.x,P.z-r.z)/85,1,2.2),g=30,tx=P.x+V12.pv[0]*T2*.8,tz=P.z+V12.pv[2]*T2*.8,ty=groundAt(tx,tz,P.y+2);
 r.vx=(tx-r.x)/T2;r.vz=(tz-r.z)/T2;r.vy=(Math.max(ty,P.y)-r.y)/T2+.5*g*T2;r.g=g}
function stepRocks(dt){for(let i=ROCKS.length-1;i>=0;i--){const r=ROCKS[i];if(!r.alive){const j=targets.indexOf(r);if(j>=0)targets.splice(j,1);continue}if(!r.flying)continue;r.t+=dt;r.vy-=r.g*dt;r.x+=r.vx*dt;r.y+=r.vy*dt;r.z+=r.vz*dt;r.n.p=[r.x,r.y,r.z];r.n.r=[r.t*3,r.t*2,0];
  if(Math.random()<.5)emit(r.x,r.y,r.z,1,DUST,1,1.2,.6,-1);const gy=Math.max(groundAt(r.x,r.z,r.y+1),0);
  if(Math.hypot(P.x-r.x,P.y+1.5-r.y,P.z-r.z)<6.5){hurt(7,[r.x,r.z]);r.y=gy}
  if(r.y<=gy||r.t>4){r.alive=false;explode(r.x,gy+1,r.z,true);emit(r.x,gy+1,r.z,30,DUST,12,2,1.2,6,6);if(Math.hypot(P.x-r.x,P.z-r.z)<10&&P.y-gy<6)hurt(7,[r.x,r.z]);
   removeRoot(r.n);ROCKS.splice(i,1);const j=targets.indexOf(r);if(j>=0)targets.splice(j,1)}}}
// stomp shockwave (jump or fly over it)
const RINGM=build(g=>g.add(TORF,col(0xffe2b0,.7),Z3,[1,1,1],[Math.PI/2,0,0])),RINGS=[];
function stompRing(){const B=BOSS,p=bossLocal(.78,0,.6);SFX.stomp();CAMKICK=Math.max(CAMKICK,1);emit(p[0],B.y+1,p[2],50,DUST,18,2.6,1.3,5,5);const n=addRoot(node(RINGM));n.noShadow=true;
 RINGS.push({x:p[0],z:p[2],y:B.y+.8,r:6,hit:false,n});destroyAt(p[0],p[2],14);flushDestruction()}
function stepRings(dt){for(let i=RINGS.length-1;i>=0;i--){const q=RINGS[i];q.r+=95*dt;q.n.p=[q.x,q.y,q.z];q.n.s=[q.r,q.r,3];q.n.alpha=Math.max(0,.75*(1-q.r/150));
  if(Math.random()<.8){const a=Math.random()*Math.PI*2;emit(q.x+Math.cos(a)*q.r,q.y+.5,q.z+Math.sin(a)*q.r,1,DUST,3,1.6,.6,2,2)}
  const d=Math.hypot(P.x-q.x,P.z-q.z);if(!q.hit&&Math.abs(d-q.r)<6&&P.y-groundAt(P.x,P.z,P.y+1)<2.5){q.hit=true;hurt(8,[q.x,q.z])}
  if(q.r>150){removeRoot(q.n);RINGS.splice(i,1)}}}
// hearts it drops as it gets weaker
const HEARTM=build(g=>{for(const s of [-1,1])g.add(SPHM,col(0xff3b5c,1),[s*.42,.3,0],[.55,.55,.38]);g.add(CONE7,col(0xff3b5c,1),[0,-.42,0],[.98,.95,.38],[Math.PI,0,0])}),HEARTS=[];
function dropHeart(){const B=BOSS,x=lerp(B.x,P.x,.5),z=lerp(B.z,P.z,.5),y=groundAt(x,z,P.y+3)+3;const n=addRoot(node(HEARTM));n.s=[2.4,2.4,2.4];n.noShadow=true;HEARTS.push({x,y,z,n,t:0});toast('A heart dropped! Grab it to heal.',3)}
function stepHearts(dt){for(let i=HEARTS.length-1;i>=0;i--){const h=HEARTS[i];h.t+=dt;h.n.p=[h.x,h.y+Math.sin(h.t*3)*.6,h.z];h.n.r=[0,h.t*2,0];
  if(Math.random()<.3)emit(h.x,h.y,h.z,1,[[1,.4,.5],[1,.8,.85]],2,.4,.6,-1);
  if(Math.hypot(P.x-h.x,P.y+1.5-h.y,P.z-h.z)<8){HPS.hp=Math.min(HPS.max,HPS.hp+35);SFX.heal();emit(h.x,h.y,h.z,24,[[1,.4,.5],[1,1,1]],6,.5,.7,0);removeRoot(h.n);HEARTS.splice(i,1);hpUI()}
  else if(h.t>40){removeRoot(h.n);HEARTS.splice(i,1)}}}

// ---------- the cutscene: cougars pour down the mountain, stack up in the stadium, become the Mega Cougar ----------
const CGT={t:0,G:null,gy:0,eye:null,look:null,merged:false};
function cougarStart(){if(state!=='play')return;galStop();releaseAll();state='cutscene';CUT='cougar';cine(true);CGT.t=0;CGT.merged=false;CGT.G=[STAD[0],STAD[1]];CGT.gy=H(STAD[0],STAD[1]);CGT.eye=null;
 for(const c of CUBS.splice(0))removeRoot(c.n);
 for(let i=0;i<16;i++){const[x,z]=YF.pt((Math.random()-.5)*20,(Math.random()-.5)*28),c=makeCub(x,z);c.st='run';c.delay=i*.11+Math.random()*.25;c.k=i;const a=i/16*Math.PI*2;c.rx=CGT.G[0]+Math.cos(a)*11;c.rz=CGT.G[1]+Math.sin(a)*11;c.leap=7.2+i*.27}
 SFX.roar();setTimeout(()=>SFX.mew(),500);setTimeout(()=>SFX.mew(),1100)}
function stepCougarCut(dt){CGT.t+=dt;const t=CGT.t,G=CGT.G,gy=CGT.gy;YG.vis=true;
 for(const c of CUBS){if(c.st==='run'){if(t<c.delay){cubPose(c,0,false);continue}if(runTo(c,c.rx,c.rz,32,dt))c.st='wait';cubPose(c,dt,true)}
  else if(c.st==='wait'){c.yaw=Math.atan2(G[0]-c.x,G[1]-c.z);cubPose(c,dt,false);if(t>=c.leap){c.st='leap';c.t=0;c.sx=c.x;c.sz=c.z;c.sy=c.y}}
  else if(c.st==='leap'){c.t+=dt;const k=Math.min(1,c.t/.45),ty=gy+c.k*2.3;c.x=lerp(c.sx,G[0],k);c.z=lerp(c.sz,G[1],k);c.y=lerp(c.sy,ty,k)+Math.sin(k*Math.PI)*5;cubPose(c,dt,true);if(k>=1){c.st='stack';c.yaw=c.k*1.9;SFX.hop()}}
  else if(c.st==='stack'){c.x=G[0]+Math.sin(time*3+c.k)*.15*c.k*.1;c.z=G[1];c.y=gy+c.k*2.3;cubPose(c,dt,false)}}
 if(!CGT.merged&&t>=12.2){CGT.merged=true;for(const c of CUBS.splice(0))removeRoot(c.n);fade(.95,'#fff','');setTimeout(()=>fade(0,'#fff',''),420);
  const B=BOSS;if(!B.m)B.m=makeMega();B.m.root.vis=true;B.x=G[0];B.z=G[1];B.y=gy;B.yaw=Math.atan2(P.x-G[0],P.z-G[1]);B.sc=.25;B.st='intro';B.at=-1.2;B.ph=0;B.spdNow=0;
  emit(G[0],gy+10,G[1],80,DUST,26,3.4,1.8,3,10);emit(G[0],gy+20,G[1],60,[[1,1,1],[1,.85,.5]],22,1.4,1.2,0,4);SFX.boom()}
 if(CGT.merged){const B=BOSS;B.at+=dt;B.sc=Math.min(1,B.sc+dt*.55);if(B.at>=0&&!B.did){B.did=true;SFX.roar();CAMKICK=1}bossPose(dt)}
 // camera
 const Y=YF.c,d=YF.dir;let e,l;
 if(t<2.4){e=[Y[0]+d[0]*80+YF.per[0]*20,Y[1]+30,Y[2]+d[2]*80+YF.per[2]*20];l=[Y[0],Y[1]+4,Y[2]]}
 else if(t<6.6){let cx=0,cz=0,cy=0,n=0;for(const c of CUBS){cx+=c.x;cz+=c.z;cy+=c.y;n++}n=n||1;cx/=n;cz/=n;cy/=n;e=[cx+d[0]*60+YF.per[0]*32,cy+28,cz+d[2]*60+YF.per[2]*32];l=[cx,cy+2,cz]}
 else if(!CGT.merged){e=[G[0]+20,gy+20,G[1]+66];l=[G[0],gy+15,G[1]]}
 else{const k=Math.min(1,(t-12.1)/2.4);e=[G[0]+lerp(30,70,k),gy+lerp(26,62,k),G[1]+lerp(80,200,k)];l=[G[0],gy+lerp(24,52,k),G[1]]}
 if(!CGT.eye){CGT.eye=e.slice();CGT.look=l.slice()}const kk=1-Math.exp(-dt*2.2);for(let i=0;i<3;i++){CGT.eye[i]+=(e[i]-CGT.eye[i])*kk;CGT.look[i]+=(l[i]-CGT.look[i])*kk}
 camOv=[CGT.eye[0],CGT.eye[1],CGT.eye[2],CGT.look[0],CGT.look[1],CGT.look[2]];
 if(t>16.4){CUT='';cine(false);camOv=null;state='play';BOSS.sc=1;bossFight()}}

// ---------- the volcano and the islands it makes ----------
const VOL={er:null,smT:0,rimY:H(VOLC[0]+17,VOLC[1]),floorY:H(VOLC[0],VOLC[1])};
VOL.lava=addRoot(node(build(g=>{g.add(CYL20,col(0xff5a14,1),Z3,[1,1,1]);g.add(CYL20,col(0xffb23a,1),[0,.12,0],[.5,1,.5])})));VOL.lava.p=[VOLC[0],VOL.floorY+1.4,VOLC[1]];VOL.lava.s=[10.5,.6,10.5];VOL.lava.noShadow=true;
const VBT=[{id:'pizza',name:'Pizza Shop',price:600,desc:'Hot pizza for the whole island.',km:'c-b',w:22,h:12,sign:'PIZZA',bg:'#d62828',tint:0xffb08a},
 {id:'icecream',name:'Ice Cream Shop',price:500,desc:'Cold treats on a hot beach.',km:'c-d',w:22,h:12,sign:'ICE CREAM',bg:'#ff5d8f',tint:0xffc4dc},
 {id:'toys',name:'Toy Store',price:700,desc:'Shelves full of robots and race cars.',km:'c-f',w:22,h:14,sign:'TOYS',bg:'#8b5cf6',tint:0xcdb8ff},
 {id:'fire',name:'Fire Station',price:900,desc:'Brave helpers ready to roll.',km:'c-h',w:24,h:14,sign:'FIRE STATION',bg:'#b91c1c',tint:0xff8a7a},
 {id:'police',name:'Police Station',price:900,desc:'Keeps the islands safe.',km:'c-i',w:24,h:14,sign:'POLICE',bg:'#1d4ed8',tint:0x9fbcff},
 {id:'house',name:'Beach House',price:400,desc:'A cozy house by the sea.',km:'h-r',w:20,h:9,sign:'BEACH HOUSE',bg:'#0e8f82'},
 {id:'hotel',name:'Hotel',price:1500,desc:'A tall hotel with an ocean view.',km:'s-b',w:24,h:40,sign:'HOTEL',bg:'#b8860b'},
 {id:'tower',name:'Skyscraper',price:2500,desc:'The tallest thing on the new islands!',km:'s-a',w:26,h:60,sign:'SKYSCRAPER',bg:'#334155'}];
function rePatch(v,noFlush){const x0=v.x-66,x1=v.x+66,z0=v.z-66,z1=v.z+66;for(const t of terrains){const pa=t.pa;if(x1<pa.x0||x0>pa.x0+pa.size||z1<pa.z0||z0>pa.z0+pa.size)continue;
 const i0=Math.max(0,Math.floor((x0-pa.x0)/pa.cell)),i1=Math.min(pa.seg,Math.ceil((x1-pa.x0)/pa.cell)),j0=Math.max(0,Math.floor((z0-pa.z0)/pa.cell)),j1=Math.min(pa.seg,Math.ceil((z1-pa.z0)/pa.cell));
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*pa.nv+i,h=rawH(pa.x0+i*pa.cell,pa.z0+j*pa.cell);if(pa.g0){const dug=Math.max(0,pa.g0[k]-pa.g[k]);pa.g0[k]=h;pa.g[k]=h-dug}else pa.g[k]=h}t.dirty=true}
 if(!noFlush)flushDestruction()}
function mapIsl(v){try{const c=mapBase.getContext('2d'),N=mapBase.width,tm=q=>(q+MAPW)/(2*MAPW)*N,r=56/(2*MAPW)*N;c.fillStyle='rgb(236,220,165)';c.beginPath();c.arc(tm(v.x),tm(v.z),r,0,7);c.fill();c.fillStyle='rgb(110,185,80)';c.beginPath();c.arc(tm(v.x),tm(v.z),r*.62,0,7);c.fill()}catch(e){}}
function makeVIsland(v){const isl=S.vol.isl[v.i];if(isl&&isl.b){spawnVB(v);return}const y=H(v.x,v.z);
 v.sign=sign(['NEW ISLAND','Buy a building!'],'#e85d04',v.x,y+8,v.z-16,0,13,6.5);kid(v.sign,build(g=>{for(const s of [-1,1])g.add(BOX,col(0x6b4a2a),[s*4.6,-4.6,0],[.4,6,.4],0,{t:T.wood,r:1})}));
 v.pad=pad(v.x,v.z,y,6,'vbuy',{slot:v.i})}
function spawnVB(v){const b=VBT.find(q=>q.id===S.vol.isl[v.i].b);if(!b)return;if(v.pad){const i=pads.indexOf(v.pad);if(i>=0)pads.splice(i,1);removeRoot(v.pad.n);v.pad=null}if(v.sign){removeRoot(v.sign);v.sign=null}
 const y=H(v.x,v.z),yq=Math.round(Math.atan2(VOLC[0]-v.x,VOLC[1]-v.z)/(Math.PI/2))*(Math.PI/2);let top=y+b.h,w=b.w*.8,d=b.w*.8;
 const m=build(g=>{g.add(BOX,col(0xc9c4ba),[v.x,y+.08,v.z],[34,.16,34],0,{t:T.concrete,r:4});
  if(KM&&KM[b.km]){const r=kPlace(g,b.km,v.x,v.z,y+.1,b.w,b.w,yq,b.tint?{tint:c3(b.tint).map(q=>.5+.5*q),uo:v.i*37}:{uo:v.i*37});top=r.top;w=r.w;d=r.d}
  else g.add(BOX,col(b.tint||0xd9d4ca),[v.x,y+b.h/2,v.z],[w,b.h,d],0,{t:T.panel,r:4})});
 v.bn=addRoot(node(m));v.bsign=sign([b.sign],b.bg,v.x,top+3.4,v.z,yq,Math.max(10,b.sign.length*1.5),4.2);v.box=addBox(v.x,v.z,w,d,top,y-1)}
let vbSlot=null;
function openVBuy(slot){const isl=S.vol.isl[slot];if(!isl||isl.b)return;vbSlot=slot;openPanel('vbuy',['Buildings'])}
function vbuyHTML(){return`<div class="tiny" style="margin:0 0 10px">The volcano made this island. Pick one building for it!</div><div class="grid">${VBT.map(b=>`<div class="item"><span class="tag">Building</span><b>${b.name}</b><p>${b.desc}</p>${S.coins<0||S.coins<b.price?`<button disabled>${needTxt(b.price)}</button>`:`<button data-vbuy="${b.id}">Buy for ${b.price}</button>`}</div>`).join('')}</div>`}
function vBuy(id){const b=VBT.find(q=>q.id===id),isl=vbSlot!=null&&S.vol.isl[vbSlot];if(!b||!isl||isl.b){closePanel();return}if(S.coins<0||S.coins<b.price){declined(b.price);return}
 S.coins-=b.price;isl.b=id;hud();spawnVB(VSLOT[vbSlot]);save();SFX.buy();closePanel();emit(P.x,P.y+5,P.z,50,CONF,12,.7,1.4,6,6);banner(`${b.name} built!`,'Your volcano island has its very own building now.','',5)}
function erupt(){if(VOL.er)return;const slot=VSLOT.find(v=>!S.vol.isl[v.i])||null;VOL.er={t:0,slot,fl:0,bombT:0,done:false,boom:false};SFX.rumble();
 toast(dist2(P.x,P.z,VOLC[0],VOLC[1])<700?'The ground is shaking... the volcano is erupting!':'BOOM! The volcano is erupting! A new island is coming...',5)}
const LAVAM=build(g=>{g.add(SPHM,col(0xff6a1a,1),Z3,[1,1,1]);g.add(SPHL,col(0xffd27a,1),Z3,[.55,.55,.55])}),BOMBS=[],STEAM=[[.96,.96,.98],[.86,.88,.92]];
function lavaBomb(){if(BOMBS.length>40)return;const a=Math.random()*Math.PI*2,sp=18+Math.random()*30,n=addRoot(node(LAVAM));const s=1.2+Math.random()*1.8;n.s=[s,s,s];n.noShadow=true;
 BOMBS.push({x:VOLC[0],y:VOL.rimY+2,z:VOLC[1],vx:Math.cos(a)*sp,vy:45+Math.random()*35,vz:Math.sin(a)*sp,n})}
function stepBombs(dt){for(let i=BOMBS.length-1;i>=0;i--){const b=BOMBS[i];b.vy-=30*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.n.p=[b.x,b.y,b.z];if(Math.random()<.6)emit(b.x,b.y,b.z,1,SMOKE,1,1.2,.8,-1);
  const gy=H(b.x,b.z);if(b.y<Math.max(gy,0)){if(gy<0)emit(b.x,.3,b.z,10,STEAM,5,1.6,1.4,-2,5);else emit(b.x,gy+.5,b.z,10,FLAME,5,1,.7,6,3);
   if(Math.hypot(P.x-b.x,P.z-b.z)<5&&Math.abs(P.y-b.y)<5&&P.mode!==4)V12.kb=[(P.x-b.x)*3,(P.z-b.z)*3];removeRoot(b.n);BOMBS.splice(i,1)}}}
function stepErupt(dt){const E=VOL.er;stepBombs(dt);if(!E)return;E.t+=dt;const t=E.t,cy=VOL.rimY,dd=dist2(P.x,P.z,VOLC[0],VOLC[1]);
 if(dd<900)CAMKICK=Math.max(CAMKICK,(t<2?.25:t<10?.55:.15)*Math.max(0,1-dd/900));if(t>2&&!E.boom){E.boom=true;SFX.erupt()}
 if(t>1.5&&t<11){E.bombT-=dt;if(E.bombT<=0){E.bombT=.12;lavaBomb()}emit(VOLC[0]+(Math.random()-.5)*12,cy+3,VOLC[1]+(Math.random()-.5)*12,3,SMOKE,8,5.5,5,-3,16);if(Math.random()<.8)emit(VOLC[0],cy+2,VOLC[1],5,FLAME,11,1.5,1,8,18)}
 VOL.lava.s=[10.5,.6+(t<11?3*Math.min(1,t/2):0),10.5];
 const v=E.slot;if(v){const k=t>10.5?1:sstep(3.5,10.5,t);if(k>v.k+.015||k===1&&v.k<1){v.k=k;E.fl-=dt;if(E.fl<=0||k===1){E.fl=.25;rePatch(v)}}
  if(t>3.5&&t<11&&Math.random()<.9){const a=Math.random()*Math.PI*2,r=40+Math.random()*18;emit(v.x+Math.cos(a)*r,.5,v.z+Math.sin(a)*r,2,STEAM,4,3,2.2,-2,6)}}
 if(t>11.5&&!E.done){E.done=true;S.vNext=(S.dayN||0)+(window.BI_UNLOCK?1:7);
  if(v){S.vol.isl[v.i]={b:null};S.vol.n=(S.vol.n||0)+1;makeVIsland(v);mapIsl(v);banner('The volcano made a new island!','Go there by boat, helicopter or plane and buy a building for it.','',7)}
  else banner('The volcano erupted!','There’s no more room for new islands around it, but what a show!','',5);save()}
 if(t>15)VOL.er=null}

// ---------- days, the weekly volcano, the Y nights ----------
function newDay(){S.dayN=(S.dayN||0)+1;const n=S.dayN,left=(S.vNext||7)-n;let msg=`Good morning! Day ${n+1}.`;
 if(left<=0)msg+=' The volcano is rumbling. It will erupt today!';else if(left===1)msg+=' The volcano will erupt tomorrow!';if(litNight(n))msg+=' Tonight the Y on the mountain lights up!';toast(msg,6);save()}
function stepDays(){const a=V12.lastTod,b=ENV.tod;if(S.tmode==='cycle'&&a!=null&&a<.25&&b>=.25&&b-a<.2)newDay();V12.lastTod=b;
 if(!VOL.er&&(S.dayN||0)>=(S.vNext||7)&&ENV.tod>.36&&ENV.tod<.72)erupt()}

// ---------- the per-frame bits ----------
function stepV12(dt){V12.t+=dt;if(V12.lp){const k=Math.min(1,dt*4);for(let i=0;i<3;i++)V12.pv[i]+=(([P.x,P.y,P.z][i]-V12.lp[i])/Math.max(dt,1e-3)-V12.pv[i])*k}V12.lp=[P.x,P.y,P.z];
 HPS.inv=Math.max(0,HPS.inv-dt);if(V12.kb){P.x+=V12.kb[0]*dt;P.z+=V12.kb[1]*dt;const f=Math.max(0,1-dt*3);V12.kb[0]*=f;V12.kb[1]*=f;if(Math.abs(V12.kb[0])+Math.abs(V12.kb[1])<.3)V12.kb=null}
 stepGalaxy(dt);stepBoss(dt);stepRocks(dt);stepRings(dt);stepHearts(dt);stepCubsHome(dt);stepErupt(dt);stepDays();
 for(const c of traffic)if(c.zap>0){c.zap-=dt;if(c.zap<=0){c.zap=0;c.free=false;c.root.vis=true;const q=laneTarget(c);c.x=q[0];c.z=q[1]}}
 const lit=yLitNow();YG.vis=lit;const n=S.dayN||0;
 if(lit&&!V12.told[n]&&!BOSS.on){V12.told[n]=1;toast('The Y on the mountain is glowing tonight! Go up to it and press Y...',6)}
 const showY=lit&&nearY()&&!BOSS.on&&!act;YBTN.classList.toggle('hide',!showY);if(showY&&V12.hintY<=0&&!touchUI()){V12.hintY=20;toast('Press Y to wake the cougars!',3)}V12.hintY-=dt;
 VOL.smT-=dt;if(VOL.smT<=0&&!VOL.er){VOL.smT=.3;if(dist2(P.x,P.z,VOLC[0],VOLC[1])<1100)emit(VOLC[0]+(Math.random()-.5)*8,VOL.rimY+2,VOLC[1]+(Math.random()-.5)*8,1,SMOKE,1.5,4,5,-1.5,3)}
 VOL.lava.p[1]=VOL.floorY+1.4+.15*Math.sin(time*2)}

// ---------- start-up: saved volcano islands, unlocked build gets everything ----------
if(!S.vol)S.vol={n:0,isl:{}};if(!S.vol.isl)S.vol.isl={};if(S.dayN==null)S.dayN=0;if(S.vNext==null)S.vNext=window.BI_UNLOCK?1:7;if(window.BI_UNLOCK)S.own.galaxy=true;
{let any=false;for(const v of VSLOT)if(S.vol.isl[v.i]){v.k=1;rePatch(v,true);any=true}if(any)flushDestruction();for(const v of VSLOT)if(S.vol.isl[v.i]){makeVIsland(v);mapIsl(v)}}
if(/volc/.test(location.hash))setTimeout(()=>erupt(),2500);
if(window.BI_DEBUG){const hsh0=location.hash||'';const wp=fn=>{const iv=setInterval(()=>{if(state==='play'){clearInterval(iv);setTimeout(fn,1500)}},300)};
 if(/galaxy/.test(hsh0)){S.own.galaxy=true;S.cannon='galaxy'}
 if(/cougar/.test(hsh0))wp(()=>{S.tmode='fixed';ENV.tod=.98;const c=YF.c;P.x=c[0]+YF.dir[0]*12;P.z=c[2]+YF.dir[2]*12;P.y=H(P.x,P.z)+.5;P.yaw=Math.atan2(-YF.dir[0],-YF.dir[2]);camOv=null;setTimeout(cougarStart,1500)});
 if(/bossnow/.test(hsh0))wp(()=>{S.tmode='fixed';camOv=null;P.x=STAD[0];P.z=STAD[1]+30;P.y=H(P.x,P.z)+.5;P.yaw=Math.PI;bossNow()});}

if(P.y<H(P.x,P.z))P.y=groundAt(P.x,P.z,P.y+50);
modeUI();hud();requestAnimationFrame(frame);
/* =====================================================================
   V13: regrow, boost, controller, selectors
   ===================================================================== */
// ---------- everything that gets destroyed grows back 20 seconds later ----------
const REGEN={g:[],p:[],t:0,DELAY:20};
function digMark(pa,k){if(!pa.dugT)pa.dugT=new Float32Array(pa.g.length);pa.dugT[k]=time;pa.dug=true}
function stepRegen(dt){REGEN.t-=dt;if(REGEN.t>0)return;REGEN.t=.5;let ch=false;const now=time,D=REGEN.DELAY;
 for(let i=REGEN.g.length-1;i>=0;i--){const g=REGEN.g[i];if(!g.dead){REGEN.g.splice(i,1);continue}if(now-g.deadT<D)continue;
  if(dist2(P.x,P.z,g.x,g.z)<g.r+4&&P.y<H(g.x,g.z)+60){g.deadT=now-D+2;continue}
  g.dead=false;for(const p of g.pieces){p.alive=true;p.c.dirty=true}for(const b of g.bx)if(!boxes.includes(b))boxes.push(b);for(const b of g.bld||[])if(!buildings.includes(b))buildings.push(b);
  for(const o of g.so)if(!solids.includes(o))solids.push(o);for(const t of g.tr)if(!trees.includes(t))trees.push(t);
  if(g.kind==='mill')for(const m of mills)if(dist2(m.p[0],m.p[2],g.x,g.z)<4)m.vis=true;if(g.kind==='lighthouse')lantern.vis=true;
  if(dist2(P.x,P.z,g.x,g.z)<260)emit(g.x,H(g.x,g.z)+3,g.z,g.kind==='building'?26:10,[[.85,.9,1],[1,1,1],[.7,.85,1]],6,.7,.8,-1,4);REGEN.g.splice(i,1);ch=true}
 for(let i=REGEN.p.length-1;i>=0;i--){const[p,c]=REGEN.p[i];if(p.alive){REGEN.p.splice(i,1);continue}if(now-p.deadT<D)continue;p.alive=true;c.dirty=true;REGEN.p.splice(i,1);ch=true}
 for(const t of terrains){const pa=t.pa;if(!pa.dug||!pa.g0||!pa.dugT)continue;let left=false,did=false;
  for(let k=0;k<pa.g.length;k++){if(pa.g[k]<pa.g0[k]-.01){if(now-pa.dugT[k]>=D){pa.g[k]=pa.g0[k];did=true}else left=true}}if(did){t.dirty=true;ch=true}if(!left)pa.dug=false}
 if(ch)flushDestruction()}
// ---------- boost: every vehicle goes faster while it's held ----------
function BOOSTK(){return inp.boost?1.75:1}
// ---------- UI pieces: selector bar, boost button, icons, controller focus ----------
const SELB=document.createElement('div');SELB.id='selbar';SELB.className='hide';document.body.appendChild(SELB);
const BOOSTB=document.createElement('button');BOOSTB.id='bBoost';BOOSTB.className='ab sm';BOOSTB.innerHTML='<span><svg><use href="#i-boost"/></svg><span>Boost</span></span>';document.body.appendChild(BOOSTB);
(()=>{const st=document.createElement('style');st.textContent=`
#selbar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab,0px) + 14px);display:flex;gap:8px;padding:7px;border-radius:999px;background:rgba(255,255,255,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 6px 18px rgba(0,40,60,.18);z-index:21;max-width:96vw;overflow-x:auto;overflow-y:hidden;padding-top:24px;border-radius:30px}
#selbar.hide,#forms.selhide{display:none!important}#selbar .fb{flex:0 0 auto}#selbar .fb img{width:46px;height:46px;border-radius:50%;object-fit:cover}#selbar .fb i{position:absolute;top:-16px;left:50%;transform:translateX(-50%);font:800 10px Nunito,system-ui;color:#0f172a;background:#fff;border-radius:8px;padding:1px 6px;white-space:nowrap;font-style:normal;box-shadow:0 2px 6px rgba(0,0,0,.15)}
#selbar .fb.x{background:#e2e8f0}#selbar .fb.x svg{width:24px;height:24px}
.touch #selbar{bottom:auto;top:calc(var(--sat,0px) + 116px)}
#bBoost{position:fixed;right:calc(var(--sar,0px) + 214px);bottom:calc(var(--sab,0px) + 22px);display:none;z-index:20;background:#ff9a1a;color:#fff;box-shadow:0 5px 0 #b35f00,0 8px 18px rgba(0,0,0,.2)}
.touch #bBoost{display:block}@media (orientation:landscape) and (max-height:560px){.touch #bBoost{right:auto;left:calc(var(--sal,0px) + 150px);bottom:calc(var(--sab,0px) + 112px)}}#bBoost.held{transform:translateY(4px)}body.cine #bBoost,body.cine #selbar{display:none!important}
.padf{outline:4px solid #ffd166!important;outline-offset:3px;box-shadow:0 0 0 8px rgba(255,209,102,.35)!important}
#goals svg{color:#1d4ed8}`;document.head.appendChild(st);
 const sp=document.querySelector('svg symbol')&&document.querySelector('svg symbol').parentNode;if(sp){const NS='http://www.w3.org/2000/svg',add=(id,d)=>{const s=document.createElementNS(NS,'symbol');s.id=id;s.setAttribute('viewBox','0 0 24 24');s.innerHTML=d;sp.appendChild(s)};
  add('i-water','<path fill="currentColor" d="M12 2.5c-.4 0-.7.2-.9.5C8.6 6.6 5.5 10.9 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.6-3.1-7.9-5.6-11.5-.2-.3-.5-.5-.9-.5zm-2.8 12.2c.6 0 1 .4 1 1 0 1 .8 1.8 1.8 1.8.6 0 1 .4 1 1s-.4 1-1 1a3.8 3.8 0 0 1-3.8-3.8c0-.6.4-1 1-1z"/>');
  add('i-flame','<path fill="currentColor" d="M12.6 2.2c.3 2.7-.9 4.4-2.3 6C8.8 9.9 7 11.8 7 14.9a5 5 0 0 0 10 0c0-1.7-.6-3.2-1.5-4.4-.2 1.1-.8 2-1.7 2.5.4-3.2-.4-6.7-1.2-10.8zM12 21.5a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.2-2.7 2.1-3.8.3 1 .9 1.6 1.6 2 .5-.4.8-1 .9-1.6.4.6.6 1.4.6 2.2a2.6 2.6 0 0 1-2.6 3.8z"/>');}
 const gl=$('goals');if(gl)gl.innerHTML='<svg><use href="#i-flag"/></svg><span id="mcount">0</span><small>/<span id="mtot">0</span></small>'})();
const bHold=(el,k)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();btn[k]=true;el.classList.add('held')});for(const ev of ['pointerup','pointercancel','pointerleave'])el.addEventListener(ev,()=>{btn[k]=false;el.classList.remove('held')})};bHold(BOOSTB,'boost');

// ---------- cannon + animal selectors (they take over the number bar) ----------
const CANS=[{id:'basicCannon',name:'Cannon',ic:'i-cannon',bg:'#fff'},{id:'water',name:'Water',ic:'i-water',bg:'#d7f0ff',free:true},{id:'fire',name:'Fire',ic:'i-flame',bg:'#ffe1c7',free:true},{id:'missile',name:'Missile',ic:'i-missile',bg:'#eef2f6',free:true},
 {id:'megaCannon',name:'Mega',ic:'i-cannon',bg:'#ffd8d8'},{id:'plasma',name:'Plasma',ic:'i-cannon',bg:'#e5dcff'},{id:'galaxy',name:'Galaxy',ic:'i-cannon',bg:'#c9d6ff'},{id:'hyper',name:'Hyper',ic:'i-cannon',bg:'#c8f7ff'}];
const canOwned=c=>c.free||c.id==='basicCannon'||!!S.own[c.id];
const SEL={kind:null,items:[],i:0};
function selRender(){SELB.innerHTML=SEL.items.map((it,i)=>`<button class="fb ${it.on?'on':''} ${i===SEL.i&&GP.on?'padf':''}" data-si="${i}" aria-label="${it.name}" style="${it.on?'':'background:'+(it.bg||'#fff')}"><i>${it.name}</i>${it.img?`<img src="${it.img}" alt="">`:`<svg><use href="#${it.ic}"/></svg>`}<b>${i+1}</b></button>`).join('')+`<button class="fb x" data-sx="1" aria-label="Back"><svg><use href="#i-x"/></svg></button>`;
 SELB.querySelectorAll('[data-si]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();selPick(+b.dataset.si)}));SELB.querySelector('[data-sx]').addEventListener('pointerdown',e=>{e.preventDefault();selClose(true)})}
function selItems(){if(SEL.kind==='cannon')return CANS.filter(canOwned).map(c=>({id:c.id,name:c.name,ic:c.ic,bg:c.bg,on:(S.cannon||'basicCannon')===c.id}));
 return Object.entries(ANIM).map(([id,a])=>({id,name:a.name.replace('Robo-',''),img:ANIMG[id],on:P.mode===5&&S.animal===id}))}
function selOpen(kind){SEL.kind=kind;SEL.items=selItems();const on=SEL.items.findIndex(x=>x.on);SEL.i=on<0?0:on;selRender();SELB.classList.remove('hide');$('forms').classList.add('selhide')}
function selClose(user){const k=SEL.kind;SEL.kind=null;SELB.classList.add('hide');$('forms').classList.remove('selhide');if(user&&k==='cannon'&&P.cannon){P.cannon=false;P.omega=false;galStop();actUI()}}
function selPick(i){const it=SEL.items[i];if(!it)return;SEL.i=i;
 if(SEL.kind==='cannon'){S.cannon=it.id;P.omega=false;actUI();SFX.tf();toast(`${it.name} cannon! ${it.id==='galaxy'||it.id==='water'||it.id==='fire'?(touchUI()?'Hold Fire.':'Hold F.'):(touchUI()?'Tap Fire.':'Press F to fire.')}`,1.8);SEL.items=selItems();selRender();save()}
 else{S.animal=it.id;buildAnimal();selClose();if(P.mode===5){SFX.tf();modeUI()}else transform(5,true);save()}}
function openAnimals(){if(state!=='play')return;if(SPACE.on){toast('Bolt can only walk inside the space station.',2);return}if(SEL.kind==='animal'){selClose();return}if(SEL.kind==='cannon'){selClose(true)}selOpen('animal');toast(touchUI()?'Tap an animal!':'Press a number to pick an animal.',2)}

// ---------- the new cannons: water, fire, missile ----------
SHOTM.flame=build(g=>{g.add(SPHM,col(0xff6a1a,1),Z3,[.5,.5,.7]);g.add(SPHL,col(0xffd27a,1),Z3,[.28,.28,.4])});
const SPRAY=[];// things you can spray: {x,y,z,r,need:'water'|'flame',prog,onDone,done}
function sprayAt(s){for(const q of SPRAY){if(q.done||q.need!==(s.k==='water'?'water':'flame'))continue;if(Math.hypot(q.x-s.x,q.y-s.y,q.z-s.z)<q.r){q.prog=Math.min(1,q.prog+(q.rate||.035));if(s.k==='water')emit(s.x,s.y,s.z,3,[[.95,.95,.98],[.8,.85,.9]],3,.9,.8,-2,3);else emit(s.x,s.y,s.z,3,FLAME,3,.6,.5,-3,3);
  if(q.prog>=1&&!q.done){q.done=true;q.onDone&&q.onDone(q)}return true}}return false}
function fireSpecial(ck){const tip=l2w(-.84,2.08,2.1),f=fwd(0);
 if(ck==='water'){P.fireCD=.06;for(let i=0;i<2;i++){const sp=46+Math.random()*6,j=(Math.random()-.5)*.06;shots.push({k:'water',x:tip[0],y:tip[1],z:tip[2],vx:(f[0]+j)*sp,vy:6+Math.random()*2,vz:(f[2]-j)*sp,life:1.4,r:.8,g:12})}
  emit(tip[0],tip[1],tip[2],2,SPLASH,4,.35,.4,4);if(Math.random()<.35)noise(.18,2400,900,.05);return true}
 if(ck==='fire'){P.fireCD=.06;for(let i=0;i<2;i++){const sp=34+Math.random()*6,j=(Math.random()-.5)*.08;shots.push({k:'flame',x:tip[0],y:tip[1],z:tip[2],vx:(f[0]+j)*sp,vy:1.5,vz:(f[2]-j)*sp,life:.7,r:1,g:-2})}
  emit(tip[0],tip[1],tip[2],3,FLAME,4,.5,.35,-3,2);if(Math.random()<.35)noise(.2,700,200,.07);return true}
 if(ck==='missile'){P.fireCD=.85;const t=nearestTarget(tip[0],tip[1],tip[2],f,240,.75);shots.push({k:'missile',x:tip[0],y:tip[1]+.3,z:tip[2],vx:f[0]*45,vy:6,vz:f[2]*45,life:5,r:1.2,g:0,tgt:t,blast:6});SFX.missile();return true}
 return false}

// ---------- Bluetooth / USB controllers (standard layout) ----------
const GP={on:false,x:0,y:0,rx:0,ry:0,up:false,dn:false,a1:false,a2:false,boost:false,prev:[],fi:0,sy:0,told:false};
addEventListener('gamepadconnected',()=>{if(!GP.told){GP.told=true;toast('Controller connected! Left stick moves, A jumps, X fires, RT boosts.',4)}});
function pollPad(){let g=null;try{const gs=navigator.getGamepads?navigator.getGamepads():[];for(const q of gs)if(q&&q.connected&&q.buttons&&q.buttons.length>=10&&!(SPL.on&&q.index===SPL.pad)){g=q;break}}catch(e){}
 if(!g){if(GP.on){GP.on=false;GP.x=GP.y=GP.rx=GP.ry=0;GP.up=GP.dn=GP.a1=GP.a2=GP.boost=false}return}GP.on=true;
 const dz=v=>Math.abs(v)<.2?0:(v-Math.sign(v)*.2)/.8,b=i=>!!(g.buttons[i]&&(g.buttons[i].pressed||g.buttons[i].value>.45));
 GP.x=dz(g.axes[0]||0);GP.y=dz(g.axes[1]||0);GP.rx=dz(g.axes[2]||0);GP.ry=dz(g.axes[3]||0);
 const cur=[];for(let i=0;i<17;i++)cur[i]=b(i);const pr=GP.prev,ed=i=>cur[i]&&!pr[i];GP.prev=cur;
 const sy=GP.y>.6?1:GP.y<-.6?-1:0,sEd=sy!==GP.sy?sy:0;GP.sy=sy;
 if(state==='play'){GP.up=cur[0];GP.dn=cur[1];GP.a1=cur[2];GP.a2=cur[3];GP.boost=cur[7]||cur[6];
  if(ed(2))a1Edge=true;if(ed(3))a2Edge=true;
  const nx=ed(5)||ed(15),pv=ed(4)||ed(14);
  if(SEL.kind){if(nx||pv){const n=SEL.items.length;SEL.i=(SEL.i+(nx?1:n-1))%n;if(SEL.kind==='cannon')selPick(SEL.i);else selRender()}if(SEL.kind==='animal'&&ed(0))selPick(SEL.i);if(ed(1))selClose(true)}
  else if(nx||pv){const m=P.mode>4?0:P.mode;transform((m+(nx?1:4))%5)}
  if(ed(11))openAnimals();if(ed(12)){if(nearM&&!act)goMission(nearM);else if(RG)rgoAct()}if(ed(13))pressY();if(ed(9))pause();if(ed(8))openMissions();
  if(GP.rx||GP.ry){camYaw-=GP.rx*2.4*(1/60);camPitch=clamp(camPitch+GP.ry*1.4*(1/60),-.3,1.1);dragT=1.2}}
 else{GP.up=GP.dn=GP.a1=GP.a2=GP.boost=false;const root=state==='title'?$('start'):state==='pause'?$('menu'):state==='modal'?$('modal'):state==='panel'?$('panel'):null;if(!root)return;
  const bs=[...root.querySelectorAll('button:not([disabled])')].filter(x=>x.offsetParent!==null&&!x.classList.contains('x'));if(!bs.length)return;if(GP.fi>=bs.length)GP.fi=0;
  if(ed(13)||ed(15)||sEd>0)GP.fi=(GP.fi+1)%bs.length;if(ed(12)||ed(14)||sEd<0)GP.fi=(GP.fi-1+bs.length)%bs.length;
  document.querySelectorAll('.padf').forEach(x=>{if(!bs.includes(x))x.classList.remove('padf')});bs.forEach((x,i)=>x.classList.toggle('padf',i===GP.fi));if(bs[GP.fi].scrollIntoView&&(ed(12)||ed(13)||sEd))bs[GP.fi].scrollIntoView({block:'nearest'});
  if(ed(0)){const t=bs[GP.fi];GP.fi=0;t.click()}if(ed(1)||ed(9)){GP.fi=0;if(state==='pause')resume();else if(state==='modal'||state==='panel')closeTop()}}}
// ---------- Flash drive mode + controller-first screens ----------
const DRIVE=!!window.BI_DRIVE||/[?&]drive\b/.test(location.search),DAPP=/[?&]app\b/.test(location.search);
const PADK={t:'x',key:''};
function padType(){try{for(const q of navigator.getGamepads?navigator.getGamepads():[]){if(!q||!q.connected)continue;const id=q.id||'';
 if(/054c|playstation|dualsense|dualshock/i.test(id))return'ps';if(/057e|nintendo|pro controller|joy-con/i.test(id))return'nin';return'x'}}catch(e){}return'x'}
function BN(i){const t=PADK.t,F={x:['A','B','X','Y'],ps:['✕','○','□','△'],nin:['B','A','Y','X']}[t];
 if(i<4)return F[i];return{4:t==='ps'?'L1':t==='nin'?'L':'LB',5:t==='ps'?'R1':t==='nin'?'R':'RB',7:t==='ps'?'R2':t==='nin'?'ZR':'RT',8:t==='ps'?'Share':t==='nin'?'−':'⧉',9:t==='ps'?'Options':t==='nin'?'+':'☰',12:'D-pad ↑',13:'D-pad ↓'}[i]||''}
function padHelp(){const k=s=>'<b>'+s+'</b>';
 return k('Left stick')+' to move, '+k('right stick')+' to look. '+k(BN(0))+' jumps or flies up, '+k(BN(1))+' goes down, '+k(BN(2))+' is the action, '+k(BN(3))+' is the second action. '+
  k(BN(4)+' / '+BN(5))+' transform, '+k(BN(7))+' boost, '+k(BN(12))+' starts a mission, '+k(BN(8))+' opens the map, '+k(BN(9))+' pauses.'+
  '<br><b>Robot</b> has a cannon arm. <b>Car</b> has boost. <b>Helicopter</b> has a hook. <b>Plane</b> has guns. <b>Boat</b> sails on water.'}
(()=>{const st=document.createElement('style');st.textContent=`body.padmode,body.padmode *{cursor:none!important}
#keys .hide{display:none}#padHint{margin:12px 0 2px;font:900 17px Nunito,system-ui,sans-serif;color:#1d4ed8}#padHint.hide{display:none}#padHint kbd{display:inline-block;min-width:26px;padding:1px 8px;border-radius:8px;background:#1d4ed8;color:#fff;font:inherit}`;document.head.appendChild(st);
 const K=$('keys');if(K){const kb=document.createElement('div');kb.className='kb';while(K.firstChild)kb.appendChild(K.firstChild);K.appendChild(kb);const pd=document.createElement('div');pd.className='pd hide';K.appendChild(pd)}
 const pl=$('play');if(pl){const h=document.createElement('div');h.id='padHint';h.className='hide';pl.insertAdjacentElement('afterend',h)}
 const gs=document.querySelector('#start .goals span');if(gs&&typeof MISSIONS!=='undefined'&&gs.lastChild&&gs.lastChild.nodeType===3)gs.lastChild.textContent=MISSIONS.length+' missions';
 const tn=document.querySelector('#start .tiny');if(tn&&DRIVE)tn.innerHTML=tn.innerHTML.replace('Works on phone, tablet and computer. Progress is saved on this device.',DAPP?'Plays from your flash drive. Progress is saved on the drive.':'Plays from your flash drive. Progress is saved in this browser.');
 if(DRIVE||window.BIAndroid){const row=document.querySelector('#menu .row'),rs=$('reset');if(row){const q=document.createElement('button');q.className='mbtn';q.id='quitG';q.textContent='Quit game';row.insertBefore(q,rs||null);
  q.addEventListener('click',()=>{save();if(window.BIAndroid){try{BIAndroid.quit()}catch(e){}return}try{window.close()}catch(e){}setTimeout(()=>toast(/Mac/.test(navigator.platform)?'Press Cmd + Q to quit.':'Press Alt + F4 to quit.',4),400)})}
  if(pl&&DRIVE)pl.addEventListener('click',()=>{if(document.fullscreenElement||innerHeight>=screen.height-2)return;try{const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;if(f){const r=f.call(d);if(r&&r.catch)r.catch(()=>{})}}catch(e){}})}
 addEventListener('mousemove',e=>{if(Math.abs(e.movementX||0)+Math.abs(e.movementY||0)>3)document.body.classList.remove('padmode')});
 addEventListener('gamepadconnected',()=>{PADK.t=padType();PADK.key=''});
})();
function padUI(){const K=$('keys');
 if(GP.on&&(GP.prev.some(Boolean)||GP.x||GP.y||GP.rx||GP.ry))document.body.classList.add('padmode');
 const h=$('padHint');if(h){const show=state==='title'&&(GP.on||DRIVE);h.classList.toggle('hide',!show);if(show){const s=(GP.on?'🎮 Press <kbd>'+BN(0)+'</kbd> to play':'🎮 Turn on your controller and press any button')+(splPads().length>=2?'<div style="font-size:14px;margin-top:6px">Player 2: after you start, press <kbd>'+BN(9)+'</kbd> on the other controller to join</div>':'');if(h.innerHTML!==s)h.innerHTML=s}}
 if(!K)return;const u=$('kUp'),a1=$('kA1'),a2=$('kA2');
 const key=GP.on+'|'+PADK.t+'|'+(u?u.textContent:'')+'|'+(a1?a1.textContent:'')+'|'+(a2?a2.textContent:'');if(key===PADK.key)return;PADK.key=key;
 const kb=K.querySelector('.kb'),pd=K.querySelector('.pd');if(!kb||!pd)return;kb.classList.toggle('hide',GP.on);pd.classList.toggle('hide',!GP.on);
 if(GP.on){const b=i=>'<kbd>'+BN(i)+'</kbd>';pd.innerHTML='<div><kbd>L</kbd> move &nbsp;<kbd>R</kbd> look &nbsp;'+b(4)+b(5)+' transform &nbsp;'+b(7)+' boost</div><div>'+b(0)+' '+(u?u.textContent:'jump')+' &nbsp;'+b(1)+' down &nbsp;'+b(2)+' '+(a1?a1.textContent:'action')+' &nbsp;'+b(3)+' '+(a2?a2.textContent:'—')+'</div><div>'+b(12)+' mission &nbsp;'+b(8)+' map &nbsp;'+b(9)+' pause</div>'}}
{const _pp=pollPad;pollPad=function(){_pp();try{if(GP.on&&!PADK.seen){PADK.seen=true;PADK.t=padType()}padUI()}catch(e){}}}
{const _ht=helpText;helpText=function(){_ht();if(GP.on)$('helpTxt').innerHTML=padHelp()}}
{const _sg=showGo;showGo=function(){_sg();if(GP.on&&nearM&&!act&&state==='play'){const t=$('mgoT');if(t&&!/D-pad/.test(t.textContent))t.textContent+='  ·  '+BN(12)}}}
// ---------- Split-screen 2 players (two controllers, one computer) ----------
const SPL={on:false,pad:-1,wait:false,waitT:0,P:null,inp:{x:0,y:0,up:false,dn:false,a1:false,a2:false,boost:false,a1p:false,a2p:false},
 cs:null,eye:[0,0,0],tgt:[0,0,0],rp:null,pp:{},sv:null,lostT:0,wasSpace:false,lbl:'',told:false};
const SPL_NOOP=()=>{};
function splPads(){const r=[];try{for(const q of navigator.getGamepads?navigator.getGamepads():[])if(q&&q.connected&&q.buttons&&q.buttons.length>=10)r.push(q)}catch(e){}return r}
function splP1Index(){for(const q of splPads())if(q.index!==SPL.pad)return q.index;return -1}
function splRead(){Object.assign(inp,SPL.inp);SPL.inp.a1p=SPL.inp.a2p=false}
// run game code as Player 2: swap Player 2 into P and turn off the things only Player 1 should trigger
function splCtx(fn){const sv={P:Object.assign({},P),inp:Object.assign({},inp),cannon:S.cannon,
  f:{modeUI,actUI,toast,save,selOpen,hookAction,toggleOmega,omegaAsk,checkPads,checkBeacons,tickMission,readInput,dropCarry}};
 for(const k in P)P[k]=undefined;Object.assign(P,SPL.P);
 modeUI=actUI=toast=save=selOpen=hookAction=toggleOmega=omegaAsk=checkPads=checkBeacons=tickMission=dropCarry=SPL_NOOP;readInput=splRead;
 if(S.cannon==='galaxy'||S.cannon==='hyper')S.cannon='megaCannon';
 try{fn()}finally{
  SPL.P=Object.assign({},P);for(const k in P)P[k]=undefined;Object.assign(P,sv.P);Object.assign(inp,sv.inp);S.cannon=sv.cannon;
  ({modeUI,actUI,toast,save,selOpen,hookAction,toggleOmega,omegaAsk,checkPads,checkBeacons,tickMission,readInput,dropCarry}=sv.f)}}
function splSpawn(near){const m=P.mode>4?0:P.mode,c=Math.cos(P.yaw),s=Math.sin(P.yaw),side=near?-6:4;
 const p=Object.assign({},P,{x:P.x+(near?-Math.sin(P.yaw)*6:c*side),z:P.z+(near?-Math.cos(P.yaw)*6:-s*side),mode:m,prev:m,tr:0,cannon:false,cannonT:0,omega:false,carry:null,hookT:0,kbx:0,kbz:0,fireCD:0,missCD:0,boostT:0,boostCD:0,a1cd:0,turCD:0,lastH:null});
 if(m!==3&&m!==2){p.y=Math.max(groundAt(p.x,p.z,P.y+2),P.mode===4?0:-1.9);p.vy=0}
 SPL.P=p;SPL.cs={yaw:0,pitch:0,drag:0,cam:{x:p.x-Math.sin(p.yaw)*9,y:p.y+5,z:p.z-Math.cos(p.yaw)*9,d:cam.d,h:cam.h}};
 SPL.eye=[SPL.cs.cam.x,SPL.cs.cam.y,SPL.cs.cam.z];SPL.tgt=[p.x,p.y+1,p.z]}
function splJoin(idx){if(SPL.on)return;if(!R3||!window.__r3){toast('2 players needs the 3D graphics. Open the game from the flash drive or turn on internet.',4);SPL.wait=false;return}
 SPL.pad=idx;SPL.on=true;SPL.wait=false;splSpawn(false);
 const rp={pr:{c:[COOP_ALT.main,COOP_ALT.second,COOP_ALT.trim,COOP_ALT.eyes],o:[!!S.own.jet,!!S.own.twinHeli,S.boatK||'']},x:SPL.P.x,y:SPL.P.y,z:SPL.P.z,yaw:SPL.P.yaw,mode:SPL.P.mode,prev:SPL.P.mode,tr:0,spd:0,walk:0,bank:0,pitch:0,steer:0,vx:0,vy:0,vz:0,tx:SPL.P.x,ty:SPL.P.y,tz:SPL.P.z,tyaw:SPL.P.yaw,last:performance.now(),ts:0,space:false};
 coopBuild(rp);SPL.rp=rp;document.body.classList.add('split');splUI();SFX.tf();emit(SPL.P.x,SPL.P.y+1,SPL.P.z,30,CONF,8,.6,.7,6);
 toast('Player 2 joined! Player 2 is the green one.',4.5)}
function splLeave(){if(!SPL.on)return;SPL.on=false;SPL.pad=-1;if(SPL.rp&&SPL.rp.root){removeRoot(SPL.rp.root);freeTree(SPL.rp.root)}SPL.rp=null;SPL.P=null;
 document.body.classList.remove('split');splUI();toast('Player 2 left. Back to one player.',3)}
function splGoToP1(){if(!SPL.on)return;splSpawn(true);SFX.tf();emit(SPL.P.x,SPL.P.y+1,SPL.P.z,24,CONF,7,.6,.6,6)}
function splTransform(m){if(!SPL.on||state!=='play'||SPACE.on)return;splCtx(()=>transform(m))}
// controller reading: joining, and Player 2's buttons
function splPoll(){const pads=splPads(),now=performance.now();
 for(const q of pads){const cur=[];for(let i=0;i<17;i++)cur[i]=!!(q.buttons[i]&&(q.buttons[i].pressed||q.buttons[i].value>.45));
  const pr=SPL.pp[q.index]||[];SPL.pp[q.index]=cur;q._ed=i=>cur[i]&&!pr[i];q._cur=cur}
 if(!SPL.on){
  if(SPL.wait&&now-SPL.waitT>20000){SPL.wait=false;toast('Nobody joined. Pick 2 Players in the pause menu to try again.',3)}
  if(state!=='play')return;const p1=splP1Index();
  for(const q of pads){const own=q.index===p1;
   if(SPL.wait&&now-SPL.waitT>500&&(!own||pads.length===1)&&(q._ed(0)||q._ed(9))){splJoin(q.index);return}
   if(!SPL.wait&&!own&&q._ed(9)){splJoin(q.index);return}}
  if(pads.length>=2&&!SPL.told){SPL.told=true;toast('Two controllers! Player 2: press '+BN(9)+' on your controller to join.',5)}
  return}
 const g=pads.find(q=>q.index===SPL.pad),I=SPL.inp;
 if(!g){I.x=I.y=0;I.up=I.dn=I.a1=I.a2=I.boost=false;if(now-SPL.lostT>6000){SPL.lostT=now;toast("Player 2's controller turned off. Turn it back on to keep playing.",4)}return}
 const dz=v=>Math.abs(v)<.2?0:(v-Math.sign(v)*.2)/.8,cur=g._cur,ed=g._ed;
 if(ed(9)){if(state==='play')pause();else if(state==='pause')resume()}
 if(state!=='play'){I.x=I.y=0;I.up=I.dn=I.a1=I.a2=I.boost=false;return}
 I.x=clamp(dz(g.axes[0]||0),-1,1);I.y=clamp(-dz(g.axes[1]||0),-1,1);I.up=cur[0];I.dn=cur[1];I.a1=cur[2];I.a2=cur[3];I.boost=cur[6]||cur[7];
 if(ed(2))I.a1p=true;if(ed(3))I.a2p=true;
 const nx=ed(5)||ed(15),pv=ed(4)||ed(14);if(nx||pv){const m=SPL.P.mode>4?0:SPL.P.mode;splTransform((m+(nx?1:4))%5)}
 if(ed(12))splGoToP1();
 const rx=dz(g.axes[2]||0),ry=dz(g.axes[3]||0);if(rx||ry){const c=SPL.cs;c.yaw-=rx*2.4*(1/60);c.pitch=clamp(c.pitch+ry*1.4*(1/60),-.3,1.1);c.drag=1.2}}
function splView(){return SPL.on&&!!SPL.P&&!SPACE.on&&!CUT&&state!=='cutscene'&&state!=='title'}
function splStep(dt){if(!SPL.on||!SPL.P)return;
 if(SPACE.on){SPL.wasSpace=true;return}if(SPL.wasSpace){SPL.wasSpace=false;splSpawn(true)}
 if(CUT||KO.on)return;
 splCtx(()=>stepOrig(dt));
 const p=SPL.P;if(!(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z))||p.y<-200)splSpawn(true)}
let stepOrig=null;
function splCam(dt){const c=SPL.cs,sv={eye:eye.slice(),tgt:tgt.slice(),pl:Array.from(PLIGHT),kick:CAMKICK,yaw:camYaw,pitch:camPitch,drag:dragT,cam:Object.assign({},cam)};
 camYaw=c.yaw;camPitch=c.pitch;dragT=c.drag;Object.assign(cam,c.cam);
 splCtx(()=>{camOrig(dt)});
 SPL.eye=[eye[0],eye[1],eye[2]];SPL.tgt=[tgt[0],tgt[1],tgt[2]];c.yaw=camYaw;c.pitch=camPitch;c.drag=dragT;c.cam=Object.assign({},cam);
 eye[0]=sv.eye[0];eye[1]=sv.eye[1];eye[2]=sv.eye[2];tgt[0]=sv.tgt[0];tgt[1]=sv.tgt[1];tgt[2]=sv.tgt[2];PLIGHT.set(sv.pl);CAMKICK=sv.kick;
 camYaw=sv.yaw;camPitch=sv.pitch;dragT=sv.drag;Object.assign(cam,sv.cam)}
let camOrig=null;
function splAnim(dt){const rp=SPL.rp,s=SPL.P;if(!SPL.on||!rp||!s)return;
 if(s.mode!==rp.mode){rp.prev=rp.mode;rp.mode=s.mode;rp.tr=TFD;rp.mseed=s.mseed||Math.random()*6}
 rp.x=rp.tx=s.x;rp.y=rp.ty=s.y;rp.z=rp.tz=s.z;rp.yaw=rp.tyaw=s.yaw;rp.vx=rp.vy=rp.vz=0;rp.last=performance.now();
 rp.pitch=s.pitch||0;rp.bankT=s.bank||0;rp.steer=s.steer||0;rp.spd=s.spd||0;rp.cn=!!s.cannon;rp.sub=!!s.sub;rp.onG=!!s.onG;rp.space=false;
 coopAnim(rp,dt)}
// screen layout bits
function splUI(){const b=$('splB');if(b)b.textContent=SPL.on?'Player 2: leave':'2 Players';splLabels(true)}
function splLabels(force){const d=$('splHud');if(!d)return;const on=splView()&&state!=='title';d.classList.toggle('hide',!on);if(!on)return;
 const wide=innerWidth>=innerHeight*1.15;d.classList.toggle('tb',!wide);
 const k=(SPL.P?SPL.P.mode:0)+'|'+P.mode+'|'+wide+'|'+PADK.t;if(!force&&k===SPL.lbl)return;SPL.lbl=k;
 $('splL1').textContent='PLAYER 1 · '+NAMES[P.mode];$('splL2').innerHTML='PLAYER 2 · '+NAMES[SPL.P?SPL.P.mode:0]+' <span>'+BN(12)+' = go to Player 1</span>'}
(()=>{const st=document.createElement('style');st.textContent=`#splHud{position:fixed;inset:0;pointer-events:none;z-index:3}#splHud.hide{display:none}
#splDiv{position:absolute;left:50%;top:0;bottom:0;width:6px;margin-left:-3px;background:#fff;box-shadow:0 0 0 2px rgba(10,30,50,.35)}
#splHud.tb #splDiv{left:0;right:0;top:50%;bottom:auto;width:auto;height:6px;margin:-3px 0 0}
.splL{position:absolute;bottom:calc(var(--sab,0px) + 14px);transform:translateX(-50%);padding:6px 14px;border-radius:16px;background:rgba(10,30,50,.55);color:#fff;font:900 15px Nunito,system-ui,sans-serif;white-space:nowrap}
.splL span{font-weight:700;opacity:.85;margin-left:6px;font-size:13px}#splL1{left:25%}#splL2{left:75%;background:rgba(30,120,70,.8)}
#splHud.tb #splL1{left:50%;bottom:calc(50% + 12px)}#splHud.tb #splL2{left:50%}
body.split #forms,body.split #keys{display:none!important}body.split #toast,body.split #obj,body.split #mgo{z-index:6}`;document.head.appendChild(st);
 const d=document.createElement('div');d.id='splHud';d.className='hide';d.innerHTML='<div id="splDiv"></div><div class="splL" id="splL1"></div><div class="splL" id="splL2"></div>';document.body.appendChild(d);
 const row=document.querySelector('#menu .row');if(row){const b=document.createElement('button');b.className='mbtn';b.id='splB';b.textContent='2 Players';const q=$('quitG')||$('reset');row.insertBefore(b,q||null);
  b.addEventListener('click',()=>{if(SPL.on){splLeave();return}if(!R3||!window.__r3){toast('2 players needs the 3D graphics.',3);return}SPL.wait=true;SPL.waitT=performance.now();resume();
   toast(splPads().length?'Player 2: press '+BN(0)+' on your controller to join!':'Player 2: turn on a controller and press '+BN(0)+' to join!',6)})}})();
// split rendering: draw the world twice, once for each player
function splRenderHook(){const R=window.__r3;if(!R||R.splHooked)return;R.splHooked=true;const rd=R.renderer,orig=rd.render.bind(rd),TH=window.THREE,cam2=new TH.PerspectiveCamera(),v2=new TH.Vector2();
 rd.render=function(sc,cm){if(!(SPL.on&&sc===R.scene&&cm===R.camera&&rd.getRenderTarget()===null&&splView()))return orig(sc,cm);
  rd.getSize(v2);const W=v2.x,H=v2.y,wide=W>=H*1.15,a=wide?Math.floor(W/2):W,b=wide?H:Math.floor(H/2);
  const fovOf=(asp,boost)=>(clamp(1.25-asp*.15,.82,1.15)+boost)*180/Math.PI;
  const b1=(P.mode===1&&P.boostT>0||inp.boost&&P.mode>0&&Math.abs(P.spd)>6)?.09:0,q=SPL.P,b2=(q.mode===1&&q.boostT>0||SPL.inp.boost&&q.mode>0&&Math.abs(q.spd)>6)?.09:0;
  rd.setScissorTest(true);
  // Player 1: left (or top)
  cm.aspect=a/b;cm.fov=fovOf(a/b,b1);cm.updateProjectionMatrix();
  if(wide){rd.setViewport(0,0,a,H);rd.setScissor(0,0,a,H)}else{rd.setViewport(0,H-b,W,b);rd.setScissor(0,H-b,W,b)}
  orig(sc,cm);
  // Player 2: right (or bottom)
  const w2=wide?W-a:W,h2=wide?H:H-b;cam2.fov=fovOf(w2/h2,b2);cam2.aspect=w2/h2;cam2.near=cm.near;cam2.far=cm.far;
  cam2.position.set(SPL.eye[0],SPL.eye[1],SPL.eye[2]);cam2.lookAt(SPL.tgt[0],SPL.tgt[1],SPL.tgt[2]);cam2.updateProjectionMatrix();cam2.updateMatrixWorld();
  const sv={wu:R.WU?R.WU.uCam.value.clone():null,sky:R.skyO?R.skyO.position.clone():null,sp:R.sun.position.clone(),st:R.sun.target.position.clone(),hl:R.heroL?R.heroL.position.clone():null,hv:R.heroL?R.heroL.visible:false};
  if(R.WU)R.WU.uCam.value.set(SPL.eye[0],SPL.eye[1],SPL.eye[2]);if(R.skyO)R.skyO.position.copy(cam2.position);
  const L=ENV.L,fx=q.x+Math.sin(q.yaw)*30,fz=q.z+Math.cos(q.yaw)*30,fy=clamp(q.y,0,60);R.sun.target.position.set(fx,fy,fz);R.sun.position.set(fx+L[0]*400,fy+L[1]*400,fz+L[2]*400);R.sun.target.updateMatrixWorld();R.sun.updateMatrixWorld();
  if(R.heroL&&R.heroL.visible)R.heroL.position.set(q.x,q.y+(q.mode===0?4.2:3.2),q.z);
  if(wide){rd.setViewport(a,0,w2,H);rd.setScissor(a,0,w2,H)}else{rd.setViewport(0,0,W,h2);rd.setScissor(0,0,W,h2)}
  orig(sc,cam2);
  if(sv.wu)R.WU.uCam.value.copy(sv.wu);if(sv.sky)R.skyO.position.copy(sv.sky);R.sun.position.copy(sv.sp);R.sun.target.position.copy(sv.st);R.sun.target.updateMatrixWorld();R.sun.updateMatrixWorld();if(sv.hl)R.heroL.position.copy(sv.hl);
  rd.setViewport(0,0,W,H);rd.setScissor(0,0,W,H);rd.setScissorTest(false)}}
{stepOrig=step;step=function(dt){stepOrig(dt);try{if(SPL.on)splStep(dt)}catch(e){console.warn('p2 step',e)}}}
{camOrig=camera;camera=function(dt){camOrig(dt);try{if(SPL.on&&SPL.P&&state!=='title')splCam(dt)}catch(e){console.warn('p2 cam',e)}}}
{const _an=animate;animate=function(dt){_an(dt);try{splAnim(dt)}catch(e){console.warn('p2 anim',e)}}}
{const _pp3=pollPad;pollPad=function(){_pp3();try{splPoll();splLabels(false)}catch(e){console.warn('p2 pad',e)}}}
if(R3&&render3){const _r3=render3;render3=function(){splRenderHook();if(SPL.on&&splView()){const g=S.gfx;if(g==='fancy')S.gfx='fast';try{_r3()}finally{S.gfx=g}}else _r3()}}
{const _dm2=drawMap;drawMap=function(){_dm2();try{if(SPL.on&&SPL.P&&state!=='title'&&!SPACE.on){const c=mctx,rp=SPL.P;let a=(rp.x-P.x)/VIEW*MS/2+MS/2,b=(rp.z-P.z)/VIEW*MS/2+MS/2;const out=a<8||b<8||a>MS-8||b>MS-8;a=clamp(a,9,MS-9);b=clamp(b,9,MS-9);
 c.save();c.translate(a,b);c.rotate(Math.PI-rp.yaw);c.fillStyle='#2fb36a';c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();if(out)c.arc(0,0,7,0,7);else{c.moveTo(0,-9);c.lineTo(7,7);c.lineTo(0,3.5);c.lineTo(-7,7);c.closePath()}c.fill();c.stroke();c.restore()}}catch(e){}}}
{const _ht2=helpText;helpText=function(){_ht2();if(SPL.on){const h=$('helpTxt');if(h)h.innerHTML+='<br><b>Player 2</b> uses the second controller: same buttons. '+'<b>'+BN(12)+'</b> takes Player 2 to Player 1.'}}}
// ---------- per-frame bits ----------
let boostWas=false;
function stepV13(dt){stepRegen(dt);
 if(SEL.kind==='cannon'&&!(P.mode===0&&P.cannon))selClose();if(SEL.kind==='animal'&&state!=='play')selClose();
 const bo=inp.boost&&P.mode>0&&Math.abs(P.spd)>5;if(bo&&!boostWas)SFX.boost();boostWas=bo;
 if(bo&&Math.random()<dt*45){const m=P.mode;let b=null,c=FLAME;
  if(m===1)b=l2w(0,.6,-2.4);else if(m===2)b=l2w(0,2.3,-5.8);else if(m===3)b=l2w(0,1.26,-4.4,P.pitch);else if(m===4){b=l2w(0,.3,-3.4);c=SPLASH}else if(m===5){b=[P.x,P.y+.3,P.z];c=DUST}
  if(b)emit(b[0],b[1],b[2],2,c,m===4?5:3,m===4?.9:.55,.35,m===4?6:0)}
 updMcount();updTut();if(typeof ZOO_CASE!=='undefined')ZOO_CASE.vis=false}
let mcT=0;function updMcount(){const a=$('mcount'),b=$('mtot');if(!a||typeof MISSIONS==='undefined')return;a.textContent=MISSIONS.filter(m=>S.mdone[m.id]).length;b.textContent=MISSIONS.length}
S.animalCore=true;$('fb6').classList.remove('hide');
// ---------- mission flow: tutorial, the two first jobs, then the adventures ----------
const CORE7=['t1','t2','t3','t4','t5','f1','k1'];let REPLAY=null;
function mainOpen(){return !!S.legacyUnlock||['t1','t2','t3','t4','t5','f1','k1'].every(id=>S.mdone&&S.mdone[id])}
function tutDone(){return ['t1','t2','t3','t4','t5'].every(id=>S.mdone[id])}
function mAvail(m){if(m.grp==='t'){const T=MISSIONS.filter(x=>x.grp==='t');return T.slice(0,T.indexOf(m)).every(x=>S.mdone[x.id])}if(m.grp==='c')return true;
 if(!mainOpen())return false;return MISSIONS.filter(x=>x.grp==='m'&&!S.mdone[x.id]).slice(0,3).includes(m)}
function mShow(m){return S.mdone[m.id]?REPLAY===m.id:mAvail(m)}
function missionListHTML(){const G=[['t','Tutorial (5 quick ones)'],['c','First jobs'],['m','Adventures']];
 return G.map(([g,t])=>`<h3 style="margin:14px 0 6px;font-size:15px">${t}${g==='m'&&!mainOpen()?' 🔒 Level 2':''}</h3><div class="mlist">${MISSIONS.filter(m=>m.grp===g).map(m=>{const d=!!S.mdone[m.id],av=mAvail(m);
  return`<div class="mi ${d?'done':''}" style="${!d&&!av?'opacity:.5':''}"><span class="dot" style="background:${FORM_COL[m.form]}"><svg><use href="#${FORM_ICON[m.form]}"/></svg></span><span><b>${d?'✓ ':''}${m.name}</b><small>${m.desc}</small></span>${d||av?`<button data-gps="${m.id}">${d?'Play again':'Guide me'}</button>`:'<button disabled>Later</button>'}</div>`}).join('')}</div>`).join('')}
const TUTS=document.createElement('div');TUTS.id='tutside';TUTS.className='hide';document.body.appendChild(TUTS);
(()=>{const st=document.createElement('style');st.textContent=`#tutside{position:fixed;left:calc(var(--sal,0px) + 12px);top:calc(var(--sat,0px) + 118px);width:210px;z-index:19;background:rgba(255,255,255,.92);border-radius:16px;padding:10px 12px;font:700 13px Nunito,system-ui,sans-serif;color:#0f172a;box-shadow:0 6px 18px rgba(0,40,60,.2);border-left:6px solid #1d4ed8}
#tutside.hide,body.cine #tutside{display:none!important}#tutside b{display:block;font-size:12px;color:#1d4ed8;text-transform:uppercase;letter-spacing:.04em}#tutside span{display:block;margin:3px 0 7px;font-weight:800;font-size:14px}#tutside button{background:#1d4ed8;color:#fff;border:0;border-radius:999px;padding:6px 12px;font:800 12px Nunito,system-ui;cursor:pointer}`;document.head.appendChild(st)})();
let tutKey='';function updTut(){const nx=MISSIONS.find(m=>m.grp==='t'&&!S.mdone[m.id]);const show=!!nx&&state==='play'&&!act&&!SPACE.on&&!(typeof BOSS!=='undefined'&&BOSS.on)&&!SEL.kind;TUTS.classList.toggle('hide',!show);if(!show)return;
 const n=MISSIONS.filter(m=>m.grp==='t'&&S.mdone[m.id]).length,k=nx.id+n;if(k===tutKey)return;tutKey=k;
 TUTS.innerHTML=`<b>Tutorial ${n+1} of 5</b><span>${nx.name}</span><button id="tutGo">Show me</button>`;$('tutGo').addEventListener('click',()=>gpsMission(nx.id))}
function tutPrompt(){if(state!=='play'||tutDone()||S.tutAsked||window.BI_DEBUG)return;S.tutAsked=true;save();
 queueModal({title:'Want a quick tutorial?',html:'<p>5 fast missions show you how to walk, drive, fly the helicopter and the plane, and sail the boat.</p><p>You can skip it for now. It will wait for you on the side of the screen.</p>',
  buttons:[{label:'Start the tutorial',fn:()=>{const m=MISSIONS.find(x=>x.id==='t1');if(m&&!act)goMission(m)}},{label:'Maybe later',alt:true}]})}
// old saves keep what they had unlocked; cores and loose sky rings are gone
if(!S.v13){S.v13=true;if(S.xp>=200)S.legacyUnlock=true}hud();
for(const c of cores){c.got=true;c.n.vis=false}for(const r of rings){r.got=true;r.n.vis=false}if(typeof ZOO_CASE!=='undefined')ZOO_CASE.vis=false;

// ---------- Play Together: the same world on two devices (Claude live room) ----------
// Each device runs its own world. Players share where they are (presence, ~30 times a second),
// the shots they fire, and missions (start one and the other can join; a win counts for both).
const COOP={room:null,conn:false,meP:null,rps:new Map(),shotQ:[],shotT:0,join:null,joinT:0,fromNet:false,host:true,hostRp:null,seenHi:new Set()};
const COOP_ALT={main:0x2fb36a,second:0xffd166,trim:0xf4f6f8,eyes:0xffffff};
function coopEsc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function coopMyName(){return (S.pname||'').trim().slice(0,16)}
function coopName(rp){const n=rp&&rp.pr&&typeof rp.pr.n==='string'?rp.pr.n.trim().slice(0,16):'';return n||(rp&&rp.pr&&rp.pr.d==='phone'?'Phone player':'Computer player')}
const coopNum=(v,d)=>Number.isFinite(+v)?+v:(d||0);
const COOPTAGS=document.createElement('div');COOPTAGS.id='coopTags';document.body.appendChild(COOPTAGS);
const COOPB=document.createElement('button');COOPB.className='round hide';COOPB.id='coopBtn';COOPB.setAttribute('aria-label','Play together');
COOPB.innerHTML='<svg class="ic"><use href="#i-people"/></svg><b id="coopN"></b>';
{const tp=$('tpBtn');if(tp&&tp.parentNode)tp.parentNode.insertBefore(COOPB,tp.nextSibling)}
const COOPJ=document.createElement('button');COOPJ.id='coopJoin';COOPJ.className='hide';document.body.appendChild(COOPJ);
const COOPM=document.createElement('button');COOPM.className='mbtn hide';COOPM.id='coopMenu';COOPM.textContent='Play together';
{const t2=$('tp2');if(t2&&t2.parentNode)t2.parentNode.insertBefore(COOPM,t2.nextSibling)}
(()=>{const st=document.createElement('style');st.textContent=`
#coopTags{position:fixed;inset:0;pointer-events:none;z-index:12;overflow:hidden}
#coopTags .tag{position:absolute;transform:translate(-50%,-100%);font:800 13px Nunito,system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.55);padding:3px 9px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.25);border:2px solid rgba(255,255,255,.9)}
#coopTags .tag small{font-weight:700;opacity:.85;margin-left:5px}
#coopBtn{position:relative}#coopBtn b{position:absolute;right:-4px;top:-4px;min-width:18px;height:18px;border-radius:9px;background:#2fb36a;color:#fff;font:800 11px/18px Nunito,system-ui;text-align:center;padding:0 4px}
#coopBtn b:empty{display:none}
#coopJoin{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--sat,0px) + 150px);z-index:22;border:0;border-radius:999px;padding:12px 20px;font:800 16px Nunito,system-ui,sans-serif;background:#2fb36a;color:#fff;box-shadow:0 5px 0 #1f7a47,0 10px 24px rgba(0,0,0,.25);cursor:pointer}
#coopJoin.hide{display:none}
.coopRow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:8px 0}
.coopIn{font:700 16px Nunito,system-ui;padding:8px 12px;border-radius:12px;border:2px solid #cbd5e1;width:220px;max-width:80%}
body.cine #coopTags,body.cine #coopJoin{display:none!important}`;document.head.appendChild(st);
 const sp=document.querySelector('svg symbol')&&document.querySelector('svg symbol').parentNode;
 if(sp&&!document.getElementById('i-people')){const s=document.createElementNS('http://www.w3.org/2000/svg','symbol');s.id='i-people';s.setAttribute('viewBox','0 0 24 24');
  s.innerHTML='<circle cx="8.5" cy="8" r="3.4" fill="currentColor"/><circle cx="16.5" cy="9" r="2.8" fill="currentColor" opacity=".8"/><path fill="currentColor" d="M2.5 19.5c0-3.4 2.7-6 6-6s6 2.6 6 6v.5h-12z"/><path fill="currentColor" opacity=".8" d="M14.6 14.2c.6-.2 1.2-.3 1.9-.3 2.9 0 5 2.2 5 5.1v.5h-5.5c0-2-.5-3.8-1.4-5.3z"/>';sp.appendChild(s)}})();
function coopGamePeers(){return [...COOP.rps.values()]}
function coopColors(pr){const c=Array.isArray(pr.c)?pr.c:[];const o={main:coopNum(c[0],0xd62828),second:coopNum(c[1],0x1d4ed8),trim:coopNum(c[2],0xc0c7cf),eyes:coopNum(c[3],0x67f0ff)};
 if(o.main===S.colors.main&&o.second===S.colors.second)return Object.assign({},COOP_ALT);return o}
function coopBuild(rp){const pr=rp.pr,o=Array.isArray(pr.o)?pr.o:[];const c=coopColors(pr),key=JSON.stringify([c,o]);if(rp.key===key&&rp.set)return;
 if(rp.root){removeRoot(rp.root);freeTree(rp.root)}rp.key=key;rp.c=c;const root=addRoot(node());rp.root=root;
 rp.set=makeFormSet(c,{root,style:'m',car:'sport',own:{jet:!!o[0],twinHeli:!!o[1],boatK:typeof o[2]==='string'?o[2]:''}});rp.boatK=typeof o[2]==='string'?o[2]:'';
 rp.set.animal=kid(root);rp.set.list.push(rp.set.animal);rp.ani=null;rp.aniK='';rp.set.list.forEach((n,j)=>{n.vis=j===rp.mode});rp.t0=1}
function coopAnimal(rp,kind){if(rp.aniK===kind)return;rp.aniK=kind;for(const k of rp.set.animal.kids)freeTree(k);rp.set.animal.kids.length=0;
 try{rp.ani=animalModel(ANIM[kind]?kind:'trex',rp.c);rp.set.animal.kids.push(rp.ani.root)}catch(e){rp.ani=null}}
function coopTag(rp){if(rp.tag)return;const t=document.createElement('div');t.className='tag';COOPTAGS.appendChild(t);rp.tag=t}
function coopHex(n){return '#'+(n>>>0&0xffffff).toString(16).padStart(6,'0')}
// a remote player arrives, moves, or leaves
function coopPeers(ch){for(const p of ch.peers)if(p.sameTab)COOP.meP=p.peer;
 const seen=new Set();for(const p of ch.peers){if(p.sameTab||p.kind!=='viewer')continue;const pr=p.presence||{};if(pr.g!==2||S.coopOff)continue;seen.add(p.peer);
  let rp=COOP.rps.get(p.peer);const s=Array.isArray(pr.s)?pr.s:[];
  if(!rp){rp={peer:p.peer,pr,x:coopNum(s[0]),y:coopNum(s[1]),z:coopNum(s[2]),yaw:coopNum(s[3]),mode:Math.max(0,Math.min(5,coopNum(s[4])|0)),prev:0,tr:0,spd:0,walk:0,bank:0,pitch:0,steer:0,vx:0,vy:0,vz:0,tx:0,ty:0,tz:0,tyaw:0,last:performance.now(),ts:coopNum(pr.ts)};
   rp.prev=rp.mode;rp.tx=rp.x;rp.ty=rp.y;rp.tz=rp.z;rp.tyaw=rp.yaw;COOP.rps.set(p.peer,rp);coopBuild(rp);coopTag(rp);
   if(state!=='title'){toast(`${coopName(rp)} joined! Tap the two-people button to go to them.`,4);SFX.tf()}}
  else{rp.pr=pr;coopBuild(rp)}
  coopTarget(rp,pr)}
 for(const [k,rp] of COOP.rps)if(!seen.has(k))coopDrop(k,true);
 // the player who has been here longest keeps the clock (time of day)
 const ids=ch.peers.filter(p=>p.kind==='viewer'&&(p.sameTab||COOP.rps.has(p.peer))).map(p=>p.peer).sort();COOP.host=!ids.length||ids[0]===COOP.meP;COOP.hostRp=COOP.host?null:COOP.rps.get(ids[0])||null;coopUI()}
function coopDrop(k,say){const rp=COOP.rps.get(k);if(!rp)return;COOP.rps.delete(k);if(rp.root){removeRoot(rp.root);freeTree(rp.root)}if(rp.tag)rp.tag.remove();
 if(say&&state!=='title')toast(`${coopName(rp)} left the game.`,2.5);coopUI()}
function coopTarget(rp,pr){const s=Array.isArray(pr.s)?pr.s:[];if(s.length<5)return;const now=performance.now(),ts=coopNum(pr.ts,0);
 const nx=coopNum(s[0]),ny=coopNum(s[1]),nz=coopNum(s[2]);if(ts&&rp.ts&&ts>rp.ts){const dts=Math.min(1,(ts-rp.ts)/1000);if(dts>.005){rp.vx=(nx-rp.tx)/dts;rp.vy=(ny-rp.ty)/dts;rp.vz=(nz-rp.tz)/dts}}else if(ts&&ts<rp.ts)return;
 if(Math.hypot(rp.vx,rp.vz)>220){rp.vx=rp.vz=rp.vy=0}
 rp.ts=ts||rp.ts;rp.last=now;rp.tx=nx;rp.ty=ny;rp.tz=nz;rp.tyaw=coopNum(s[3]);const m=Math.max(0,Math.min(5,coopNum(s[4])|0));
 if(m!==rp.mode){rp.prev=rp.mode;rp.mode=m;rp.tr=TFD;rp.mseed=Math.random()*6}
 rp.pitch=coopNum(s[5]);rp.bankT=coopNum(s[6]);rp.steer=coopNum(s[7]);rp.spd=coopNum(s[8]);rp.cn=!!s[10];rp.sub=!!s[11];rp.onG=!!s[12];rp.space=!!pr.sp;
 if(m===5)coopAnimal(rp,typeof pr.an==='string'?pr.an:'trex');
 if(Math.hypot(nx-rp.x,ny-rp.y,nz-rp.z)>60){rp.x=nx;rp.y=ny;rp.z=nz;rp.yaw=rp.tyaw}}
// draw a remote player every frame (same animation rules as Bolt's friends)
function coopAnim(rp,dt){const st=rp.set;if(!st)return;const vis=!!SPACE.on===!!rp.space;rp.root.vis=vis;if(!vis)return;
 const age=Math.min(.35,(performance.now()-rp.last)/1000),k=Math.min(1,dt*10);
 const gx=rp.tx+rp.vx*age,gy=rp.ty+rp.vy*age,gz=rp.tz+rp.vz*age;rp.x+=(gx-rp.x)*k;rp.y+=(gy-rp.y)*k;rp.z+=(gz-rp.z)*k;rp.yaw=angLerp(rp.yaw,rp.tyaw,Math.min(1,dt*12));
 rp.bank+=((rp.bankT||0)-rp.bank)*Math.min(1,dt*8);if(rp.tr>0)rp.tr=Math.max(0,rp.tr-dt);
 rp.root.p=[rp.x,rp.y,rp.z];rp.root.r=[0,rp.yaw,0];
 const t0=rp.t0==null?1:rp.t0,t=morphForms(st.list,rp.mode,rp.prev,rp.tr,rp.x,rp.y,rp.z,rp.mseed||0,rp.boatK||'');rp.t0=t;const sp=Math.abs(rp.spd);
 if(rp.mode===0){rp.walk+=sp*dt*1.5;const a=rp.onG?Math.sin(rp.walk)*.75*Math.min(1,sp/4):.45;st.legL.r[0]=a;st.legR.r[0]=rp.onG?-a:-.3;st.armL.r[0]=-a*.8;st.armR.r[0]=a*.8;
  st.armR.vis=!rp.cn;st.cannon.vis=rp.cn;st.cannon.r[0]+=((rp.cn?-Math.PI/2:0)-st.cannon.r[0])*Math.min(1,dt*12)}
 if(rp.mode===1){st.wheels.forEach((w,i)=>{w.r[0]+=rp.spd*dt/w.wr;w.r[1]=i<2?-rp.steer*.45:0})}
 if(rp.mode===2){for(const r of st.rotors)r.r[1]+=dt*26;if(st.tailRotor)st.tailRotor.r[0]+=dt*30;st.heli.r[0]=clamp(rp.spd/22,-1,1)*.22;st.heli.r[2]=rp.steer*.18}
 if(rp.mode===3){if(st.prop)st.prop.r[2]+=dt*(20+sp);if(st.flame)st.flame.vis=false;st.plane.r[0]=-rp.pitch;st.plane.r[2]=rp.bank}
 if(rp.mode===4){st.hull.vis=!rp.sub;st.sub.vis=!!rp.sub;st.boat.p[1]=rp.sub?0:Math.sin(time*2.2+rp.x*.05)*.15}
 if(rp.mode===5&&rp.ani){rp.walk+=sp*dt*1.4;const sw=Math.sin(rp.walk)*.6*Math.min(1,sp/4);rp.ani.legs.forEach((l,i)=>{l.r[0]=rp.ani.legs.length===2?(i?-sw:sw):(i%2?-sw:sw)*(i<2?1:-1)});
  if(rp.ani.wings.length){const fl=rp.onG?.2:Math.sin(time*9)*.6;rp.ani.wings[0].r[2]=-fl;rp.ani.wings[1].r[2]=fl}if(rp.ani.tail)rp.ani.tail.r[1]=Math.sin(time*2)*.15}
 foldParts(st,st.list);morphFX(st.list,rp.mode,rp.prev,t,t0,rp.x,rp.y,rp.z,false)}
// name tags over their heads
const CVP=m4(),CPM=m4(),CVM=m4();
function coopTags(){if(!COOP.rps.size)return;const w=innerWidth,h=innerHeight;persp(CPM,FOVY||1,(W_||w)/(H_||h),NEAR,FAR);lookAt(CVM,eye,tgt);mul(CVP,CPM,CVM);const m=CVP;
 for(const rp of COOP.rps.values()){const t=rp.tag;if(!t)continue;if(state!=='play'||!rp.root||!rp.root.vis||document.body.classList.contains('cine')){t.style.display='none';continue}
  const hy=[3.9,2.6,4.2,3.2,3.4,4.2][rp.mode]||4,x=rp.x,y=rp.y+hy,z=rp.z;const cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<.5){t.style.display='none';continue}
  const cx=(m[0]*x+m[4]*y+m[8]*z+m[12])/cw,cy=(m[1]*x+m[5]*y+m[9]*z+m[13])/cw;if(Math.abs(cx)>1.15||Math.abs(cy)>1.15){t.style.display='none';continue}
  const d=Math.hypot(x-P.x,z-P.z),nm=coopName(rp),txt=nm+(d>60?' · '+Math.round(d)+' m':'');if(t._txt!==txt){t._txt=txt;t.textContent=nm;if(d>60){const sm=document.createElement('small');sm.textContent=Math.round(d)+' m';t.appendChild(sm)}}
  const bg=coopHex(rp.c?rp.c.main:0x2fb36a);if(t._bg!==bg){t._bg=bg;t.style.background=bg}
  t.style.display='block';t.style.left=((cx*.5+.5)*w).toFixed(1)+'px';t.style.top=((1-(cy*.5+.5))*h).toFixed(1)+'px';const sc=clamp(1.15-d/400,.75,1.15);t.style.transform=`translate(-50%,-100%) scale(${sc.toFixed(2)})`}}
// their marker on the small map
function coopMap(){if(!COOP.rps.size||state==='title')return;const c=mctx;for(const rp of COOP.rps.values()){if(!!rp.space!==!!SPACE.on)continue;
 let a=(rp.x-P.x)/VIEW*MS/2+MS/2,b=(rp.z-P.z)/VIEW*MS/2+MS/2;const out=a<8||b<8||a>MS-8||b>MS-8;a=clamp(a,9,MS-9);b=clamp(b,9,MS-9);
 c.save();c.translate(a,b);c.rotate(Math.PI-rp.yaw);c.fillStyle=coopHex(rp.c?rp.c.main:0x2fb36a);c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();
 if(out){c.arc(0,0,7,0,7)}else{c.moveTo(0,-9);c.lineTo(7,7);c.lineTo(0,3.5);c.lineTo(-7,7);c.closePath()}c.fill();c.stroke();c.restore()}}
{const _dm=drawMap;drawMap=function(){_dm();try{coopMap()}catch(e){}}}
// shots: send the ones we fire, play the ones they fire
function coopPackShot(s){const r2=v=>Math.round(v*100)/100;const o={k:String(s.k||'ball').slice(0,12),x:r2(s.x),y:r2(s.y),z:r2(s.z),vx:r2(s.vx),vy:r2(s.vy),vz:r2(s.vz),l:r2(s.life||2),r:r2(s.r||1),g:r2(s.g||0)};if(s.blast)o.b=r2(s.blast);return o}
const COOP_SHOTK=new Set(['ball','plasma','blaster','laser','bubble','missile','water','flame','confetti','net','pie','firework','rail','spark','fire','ice','tracer']);
function coopShots(msg){if(msg.sameTab||S.coopOff||state==='title')return;const rp=COOP.rps.get(msg.peer);if(!rp||!!rp.space!==!!SPACE.on)return;const L=msg.data&&Array.isArray(msg.data.p)?msg.data.p:[];
 for(const q of L.slice(0,40)){if(!q||typeof q!=='object')continue;const k=String(q.k||'');if(!SHOTM[k]&&!COOP_SHOTK.has(k))continue;
  const s={k,x:coopNum(q.x),y:coopNum(q.y),z:coopNum(q.z),vx:coopNum(q.vx),vy:coopNum(q.vy),vz:coopNum(q.vz),life:clamp(coopNum(q.l,2),.05,6),r:clamp(coopNum(q.r,1),.1,4),g:clamp(coopNum(q.g),-40,40),_net:1,_c:1};
  if(q.b)s.blast=clamp(coopNum(q.b),0,20);if(Math.hypot(s.x-rp.x,s.z-rp.z)>40)continue;
  if(k==='missile'){const l=Math.hypot(s.vx,s.vz)||1;s.tgt=nearestTarget(s.x,s.y,s.z,[s.vx/l,0,s.vz/l],280,.9)}shots.push(s)}}
function coopSendShots(dt){if(!COOP.room||!COOP.rps.size){for(const s of shots)s._c=1;COOP.shotQ.length=0;return}
 for(const s of shots){if(s._c)continue;s._c=1;if(s._net)continue;if(Math.hypot(s.x-P.x,s.y-P.y,s.z-P.z)<14)COOP.shotQ.push(coopPackShot(s))}
 if(COOP.shotQ.length>80)COOP.shotQ.splice(0,COOP.shotQ.length-80);COOP.shotT-=dt;
 if(COOP.shotQ.length&&COOP.shotT<=0){COOP.shotT=.15;const p=COOP.shotQ.splice(0,30);COOP.room.emit('shots',{p}).catch(()=>{})}}
// missions: start one and the other player can join; a win counts for both
{const _sm=startMission;startMission=function(m){_sm(m);try{if(COOP.room&&COOP.rps.size&&!COOP.fromNet&&!S.coopOff)COOP.room.emit('mstart',{id:m.id}).catch(()=>{})}catch(e){}}}
{const _em=endMission;endMission=function(win,quiet){const id=act&&act.m&&act.m.id;_em(win,quiet);try{if(win&&id&&COOP.room&&COOP.rps.size&&!COOP.fromNet&&!S.coopOff)COOP.room.emit('mwin',{id}).catch(()=>{})}catch(e){}}}
function coopMStart(msg){if(msg.sameTab||S.coopOff)return;const rp=COOP.rps.get(msg.peer);const id=msg.data&&msg.data.id;const m=MISSIONS.find(q=>q.id===id);if(!rp||!m)return;
 if(act&&act.m.id===id)return;COOP.join={m,rp};COOP.joinT=14;COOPJ.textContent=`Join ${coopName(rp)}: ${m.name}`;COOPJ.classList.remove('hide');SFX.tf()}
function coopMWin(msg){if(msg.sameTab||S.coopOff)return;const rp=COOP.rps.get(msg.peer);const id=msg.data&&msg.data.id;if(!rp||!act||act.m.id!==id)return;
 COOP.fromNet=true;try{endMission(true)}finally{COOP.fromNet=false}toast(`Team win with ${coopName(rp)}!`,3)}
COOPJ.addEventListener('click',()=>{const j=COOP.join;COOP.join=null;COOPJ.classList.add('hide');if(!j||state!=='play')return;if(act)endMission(false,true);COOP.fromNet=true;try{goMission(j.m)}finally{COOP.fromNet=false}});
// go to the other player
function coopGoTo(rp){if(!rp||state==='title')return;if(state==='pause'){$('menu').classList.add('hide');state='play'}if(modalOpen)closeModal();if(state!=='play')return;
 if(!!rp.space!==!!SPACE.on){toast(rp.space?`${coopName(rp)} is in space right now.`:`Come back to Earth first.`,2.5);return}
 fade(1,'#fff','');SFX.tf();setTimeout(()=>{const m=rp.mode===5?0:rp.mode;if(P.mode!==m)transform(m,true);const bx=rp.x-Math.sin(rp.yaw)*9,bz=rp.z-Math.cos(rp.yaw)*9;
  if(m===4){P.x=bx;P.z=bz;P.y=0;P.sub=false}else if(m===2||m===3){P.x=bx;P.z=bz;P.y=Math.max(rp.y,H(bx,bz)+8)}else{const[sx,sz]=safeSpot(bx,bz);P.x=sx;P.z=sz;P.y=groundAt(sx,sz,H(sx,sz)+3)+.1}
  P.yaw=rp.yaw;P.vy=0;P.spd=m===3?24:0;anchorYaw=P.yaw;cam.x=P.x-Math.sin(P.yaw)*9;cam.z=P.z-Math.cos(P.yaw)*9;cam.y=P.y+5;camYaw=0;camPitch=0;
  for(const f of FRS){const o=slotSpot(f);f.x=o[0];f.z=o[2];f.y=o[1];f.yaw=P.yaw;f.spd=0;f.go=false}
  let k=1;const iv=setInterval(()=>{k-=.1;fade(Math.max(0,k),'#fff','');if(k<=0)clearInterval(iv)},40);toast(`Here with ${coopName(rp)}!`,2)},250)}
function coopPanel(){const list=coopGamePeers();
 const who=list.length?`<p>Playing with: <b>${list.map(rp=>coopEsc(coopName(rp))).join(', ')}</b></p>`:`<p>Nobody else is here yet. Open this game on your other device, signed in to the same Claude account, and you will show up in each other's world.</p>`;
 queueModal({title:'Play together',html:`${who}<p>Your name on this device:</p><div class="coopRow"><input class="coopIn" id="coopNameIn" maxlength="16" placeholder="${touchUI()?'Phone player':'Computer player'}" value="${coopEsc(coopMyName())}"></div>`,
  buttons:[...list.map(rp=>({label:`Go to ${coopEsc(coopName(rp))}`,fn:()=>{coopSaveName();coopGoTo(rp)}})),{label:'Done',alt:!!list.length,fn:coopSaveName},{label:S.coopOff?'Turn play together on':'Turn play together off',alt:true,fn:()=>{coopSaveName();S.coopOff=!S.coopOff;save();if(S.coopOff){for(const k of [...COOP.rps.keys()])coopDrop(k,false);toast('Play together is off on this device.',2.5)}else toast('Play together is on.',2)}}]})}
function coopSaveName(){const el=document.getElementById('coopNameIn');if(el){S.pname=[...el.value].filter(ch=>{const c=ch.codePointAt(0);return c>=32&&!(c>=127&&c<=159)&&!(c>=0x200b&&c<=0x200f)&&!(c>=0x2028&&c<=0x202e)&&!(c>=0x2060&&c<=0x206f)&&c!==0xfeff}).join('').trim().slice(0,16);save()}}
COOPB.addEventListener('click',e=>{e.preventDefault();if(state==='play')coopPanel()});
COOPM.addEventListener('click',()=>{$('menu').classList.add('hide');state='play';coopPanel()});
function coopUI(){const on=!!COOP.room;COOPB.classList.toggle('hide',!on);COOPM.classList.toggle('hide',!on);const n=COOP.rps.size;const b=document.getElementById('coopN');if(b)b.textContent=n?String(n+1):''}
// what we tell the other device about us, about 20 times a second
let coopPT=0;
function coopPresence(dt){if(!COOP.room)return;coopPT-=dt;if(coopPT>0)return;coopPT=1/20;
 if(state==='title'||S.coopOff){if(COOP.sentG!==0){COOP.sentG=0;COOP.room.presence({g:null,s:null}).catch(()=>{})}return}
 const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;COOP.sentG=2;
 COOP.room.presence({g:2,n:coopMyName(),d:touchUI()?'phone':'computer',c:[S.colors.main,S.colors.second,S.colors.trim,S.colors.eyes],o:[S.own.jet?1:0,S.own.twinHeli?1:0,S.boatK||''],
  s:[r2(P.x),r2(P.y),r2(P.z),r3(P.yaw),P.mode,r3(P.pitch||0),r3(P.bank||0),r3(clamp(P.mode===2?inp.x:P.steer||0,-1,1)),r2(P.spd||0),r2(P.vy||0),P.cannon?1:0,P.sub?1:0,P.onG?1:0],
  an:S.animal||'trex',sp:SPACE.on?1:0,t:r3(ENV.tod),mi:act?act.m.id:null,ts:Date.now()}).catch(()=>{})}
function coopClock(dt){const h=COOP.hostRp;if(COOP.host||!h||!h.pr||!Number.isFinite(+h.pr.t))return;let d=(+h.pr.t)-ENV.tod;if(d>.5)d-=1;if(d<-.5)d+=1;
 if(Math.abs(d)>.03)ENV.tod=((+h.pr.t)%1+1)%1;else ENV.tod=((ENV.tod+d*Math.min(1,dt*2))%1+1)%1}
function coopFrame(dt){if(!COOP.room)return;try{coopPresence(dt);if(S.coopOff)return;for(const rp of COOP.rps.values())coopAnim(rp,dt);coopTags();
 if(state==='play'){coopSendShots(dt);coopClock(dt)}
 if(COOP.joinT>0){COOP.joinT-=dt;if(COOP.joinT<=0||act&&COOP.join&&act.m.id===COOP.join.m.id||state!=='play'){COOP.join=null;COOP.joinT=0;COOPJ.classList.add('hide')}}}catch(e){if(!COOP.err){COOP.err=1;console.warn('coop',e)}}}
// connect when the page runs inside Claude (the room is not there in the offline file or the iPhone app)
(async()=>{try{const cl=window.claude;if(!cl||typeof cl.use!=='function')return;const r=await cl.use('room');if(!r)return;COOP.room=r;
 r.onPeers(ch=>{try{coopPeers(ch)}catch(e){console.warn('coop peers',e)}},()=>{});
 r.on('shots',m=>{try{coopShots(m)}catch(e){}},()=>{});r.on('mstart',m=>{try{coopMStart(m)}catch(e){}},()=>{});r.on('mwin',m=>{try{coopMWin(m)}catch(e){}},()=>{});
 r.onConnection(c=>{COOP.conn=c},()=>{});coopUI()}catch(e){console.warn('coop off',e)}})();

if(window.BI_DEBUG)window.__ev=c=>eval(c);
window.__bi={rePatch,makeVIsland,openVBuy,vBuy,bossDmg,stepDays,newDay,bossNow,ENVX:()=>ENV,closeModal,setTmode:m=>{S.tmode=m},erupt,cougarStart,bossFight,pressY,BOSS,HPS,GAL,YF,VSLOT,VOL,hurt,knockedOut,yLitNow,R3:()=>R3,buildForms:()=>buildForms(),cam:a=>{camOv=a},spawnFriends:()=>spawnFriends(),FRS:()=>FRS,HELP:()=>HELP,fireGuns:()=>fireGuns(),transformF:(m)=>transform(m,true),SHARKS,stepSharks,sharkSpawn,teleportTo,openTeleport,setState:v=>{state=v},jst:()=>[jOn,jI,!!AC],hookAction,buildForms,mapBase,fireCannon,BLOCKS,FRIENDS,spawnFriends,fr:()=>FRS[0],frs:()=>FRS,CREW,talkTo,setGPS,clearGPS,ANIMALS,MISS,openAnimals,getAnimalCore,ROOMS,ZC,BEAR,TIGER,fireTurrets,launchStart,enterSpace,exitSpace,openConsole,lookAt3,stopLook,BODIES,SPACE,WRECK,tryDive,omegaStart,toggleOmega,BEAMS,OM,buyItem,boxes,solids,hqQ,setCam:v=>{camOv=v},worldSet,destroyAt,digAt,flushDestruction,P,S,cores,rings,MISSIONS,startMission,endMission,goMission,targets,lifts,shots,transform,keys,state:()=>state,act:()=>act,nearM:()=>nearM,addXP,addCoins,openShop,openPanel,hookAction,placeItem,level,H,BEACONS,PLOTS,closePanel,closeModal,hud,curPlot:()=>curPlot,inp,FX,traffic,peds,applyGfx,ENV};
})();
