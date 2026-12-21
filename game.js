const SBART=!/oldart/.test(location.hash||'');window.SBK={sun:SBART?.85:.7,hemi:SBART?.9:1,env:.55,exp:1,ol:SBART?0:1};
const RFS='if(uRK.z>.5){float isRd=step(4.5,t)*step(t,5.5);if(isRd>.5){vec4 rc=uRM*vec4(vWp,1.);vec2 ru=rc.xy/rc.w;vec3 vdR=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,vdR),0.,1.),3.);float wb=(vnz(vWp.xz*.9)-.5)*.008;vec3 rf=vec3(0.);float jt=hs2(gl_FragCoord.xy);for(int i=0;i<6;i++){float o=(float(i)+jt)*uRK.x;rf+=texture2D(uRefl,ru+vec2(wb+(jt-.5)*.002,o)).rgb*(1.-float(i)*.12);}rf/=4.2;float sm=smoothstep(.035,.075,dot(raw.rgb,vec3(.333)));float kR=clamp((.25+.6*fr)*sm*uRK.y,0.,.92);outgoingLight=mix(outgoingLight,rf,kR);}}\n';
window.SF={band0:-.08,band1:.42,rough:.5,roughRoad:.3,envDay:.35,envNight:.5,bloomDay:.12,bloomNight:.3,stripDay:[.25,.85,1.1],stripNight:[.4,1.6,3.2],trimDay:[.35,.85,1.1],winDay:.35,trimNightA:[3.0,.5,2.6],trimNightB:[.5,1.8,3.2],sat:1.38,con:1.08,rfl:1,rflRes:.5,rflDay:.07,rflNight:.55,heroFill:.35,streak:.0016,rimDay:.10,rimNight:.55,satN:1.15,conN:1.05,expN:1,nTop:[.02,.015,.12],nHor:[.16,.07,.32],nAmb:[.26,.2,.52],nHemi:.1,thrN:.9};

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
let GBDEF=null;// default material while building a family of meshes (e.g. ZPL toy plastic for the zoo)
const ZPL={t:22};// tile 22 is plain paint with the glossy finish: shiny toy plastic
class GB{constructor(dt){this.a=[];this.dt=dt||null;this.pieces=null;this.cur=null;this.stk=[]}
 rec(s0,x,z,r){const q={s:s0,e:this.a.length,x,z,r,g:this.cur,alive:true,c:null};this.pieces.push(q);if(this.cur)this.cur.pieces.push(q)}
 add(pr,c,pos,scl,rot,o){const s0=this.a.length;o=o||this.dt||GBDEF||NOO;if(this.oy&&pos)pos=[pos[0],pos[1]+this.oy,pos[2]];const p=pos||Z3,s=scl||O3,r=rot||Z3;compose(TM,p[0],p[1],p[2],r[0],r[1],r[2],s[0],s[1],s[2]);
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
 const x=cx-(mx*c+mz*sn),z=cz-(-mx*sn+mz*c);if(g)addKM(g,name,x,y,z,yaw,s,o);return{s,top:y+m.max[1]*s,w:ex*s,d:ez*s}}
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
function walk(n,PW,op,tr,mo){if(!n.vis||n.mesh===barrierMesh&&n.alpha===0)return;if(n.skin)SKQ.push(n);compose(n.L,n.p[0],n.p[1],n.p[2],n.r[0],n.r[1],n.r[2],n.s[0],n.s[1],n.s[2]);mul(n.W,PW,n.L);
 if(n.morph){const m=n.morph;if(m.q){const W=n.W,q=m.q;m.c[0]=W[0]*q[0]+W[4]*q[1]+W[8]*q[2]+W[12];m.c[1]=W[1]*q[0]+W[5]*q[1]+W[9]*q[2]+W[13];m.c[2]=W[2]*q[0]+W[6]*q[1]+W[10]*q[2]+W[14]}mo=Math.abs(m.k)>.001?m:null}n.mo=mo||null;if(n.mesh)(n.alpha<1?tr:op).push(n);for(const k of n.kids)walk(k,n.W,op,tr,mo)}

// ===== one-piece bodies that bend (skinning) =====
// A skin is one smooth mesh carried by a rig node (its "owner"). Every vertex follows up to 3 joints of the
// rig, blended, so knees, tails and necks bend in one piece instead of hinging between separate parts.
// Build one with skinBuild (once per kind of character), then skinAttach it to each character's rig.
const SKQ=[];let SKF=0;
function affInv(o,m){const r00=m[0],r01=m[4],r02=m[8],r10=m[1],r11=m[5],r12=m[9],r20=m[2],r21=m[6],r22=m[10];
 const c00=r11*r22-r12*r21,c01=r12*r20-r10*r22,c02=r10*r21-r11*r20,id=1/(r00*c00+r01*c01+r02*c02);
 const i00=c00*id,i01=(r02*r21-r01*r22)*id,i02=(r01*r12-r02*r11)*id,i10=c01*id,i11=(r00*r22-r02*r20)*id,i12=(r02*r10-r00*r12)*id,i20=c02*id,i21=(r01*r20-r00*r21)*id,i22=(r00*r11-r01*r10)*id;
 const tx=m[12],ty=m[13],tz=m[14];
 o[0]=i00;o[1]=i10;o[2]=i20;o[3]=0;o[4]=i01;o[5]=i11;o[6]=i21;o[7]=0;o[8]=i02;o[9]=i12;o[10]=i22;o[11]=0;
 o[12]=-(i00*tx+i01*ty+i02*tz);o[13]=-(i10*tx+i11*ty+i12*tz);o[14]=-(i20*tx+i21*ty+i22*tz);o[15]=1;return o}
function skPath(root,t){if(root===t)return[];for(const k of root.kids){if(k===t)return[k];const p=skPath(k,t);if(p)return[k].concat(p)}return null}
// rest transform of node t in the space of its ancestor root (uses the nodes' current p/r/s, so call it while the rig is at rest)
function skRel(root,t){const M=m4(),L=m4(),p=skPath(root,t);if(!p)return null;for(const n of p){compose(L,n.p[0],n.p[1],n.p[2],n.r[0],n.r[1],n.r[2],n.s[0],n.s[1],n.s[2]);mul(M,M,L)}return M}
const skX=(M,p)=>[M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]];
const skD=(M,p)=>[M[0]*p[0]+M[4]*p[1]+M[8]*p[2],M[1]*p[0]+M[5]*p[1]+M[9]*p[2],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]];
function skSeg(q,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=dx*dx+dy*dy+dz*dz;let t=L>0?((q[0]-a[0])*dx+(q[1]-a[1])*dy+(q[2]-a[2])*dz)/L:0;t=t<0?0:t>1?1:t;
 return Math.sqrt((q[0]-a[0]-dx*t)**2+(q[1]-a[1]-dy*t)**2+(q[2]-a[2]-dz*t)**2)}
// Builds the rest mesh and its weights. bones: [{name,a,b}] = each joint as a segment in the owner's space.
// Inside fn(g): set g.bone='name' to glue the next parts to one joint, or g.bones=['a','b',...] to blend only
// between those joints (otherwise every joint is a candidate). ztube marks its own centre line so tubes blend
// smoothly along their length. g.put(floatArray) appends ready-made vertex data. g.local(name,fn2) builds
// parts in a joint's own space (as if they were that joint's mesh) and glues them to it.
function skinBuild(fn,bones,o){o=o||{};const g=new GB(),R=[],nb={};bones.forEach((b,i)=>nb[b.name]=i);
 const a0=g.add.bind(g),t0=g.tri.bind(g);
 const wrap=f=>function(){const s=g.a.length/FL;f.apply(g,arguments);R.push([s,g.a.length/FL,g.bone||null,g.bones||null,g._anch||null]);g._anch=null;return g};
 g.add=wrap(a0);g.tri=wrap(t0);
 g.put=arr=>{const s=g.a.length/FL;for(let i=0;i<arr.length;i++)g.a.push(arr[i]);R.push([s,g.a.length/FL,g.bone||null,g.bones||null,null]);return g};
 g.local=(name,f2)=>{const M=o.rest&&o.rest[name];if(!M)return g;const t=new GB();f2(t);const A=t.a,out=new Array(A.length);
  for(let i=0;i<A.length;i+=FL){const p=skX(M,[A[i],A[i+1],A[i+2]]),n=skD(M,[A[i+3],A[i+4],A[i+5]]),l=Math.sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])||1;
   out[i]=p[0];out[i+1]=p[1];out[i+2]=p[2];out[i+3]=n[0]/l;out[i+4]=n[1]/l;out[i+5]=n[2]/l;for(let k=6;k<FL;k++)out[i+k]=A[i+k]}
  const keep=g.bone;g.bone=name;g.put(out);g.bone=keep;return g};
 fn(g);
 const f=new Float32Array(g.a),nv=f.length/FL,anc=new Float32Array(nv*3),ri=new Int32Array(nv);
 R.forEach((r,k)=>{for(let v=r[0];v<r[1];v++){ri[v]=k;const A=r[4];if(A&&A.length>=(v-r[0])*3+3){anc[v*3]=A[(v-r[0])*3];anc[v*3+1]=A[(v-r[0])*3+1];anc[v*3+2]=A[(v-r[0])*3+2]}else{anc[v*3]=f[v*FL];anc[v*3+1]=f[v*FL+1];anc[v*3+2]=f[v*FL+2]}}});
 // face every triangle outward now (the 3D renderer would otherwise reorder vertices and break the weights)
 const sw=(a,b)=>{for(let k=0;k<FL;k++){const t=f[a*FL+k];f[a*FL+k]=f[b*FL+k];f[b*FL+k]=t}for(let k=0;k<3;k++){const t=anc[a*3+k];anc[a*3+k]=anc[b*3+k];anc[b*3+k]=t}const t=ri[a];ri[a]=ri[b];ri[b]=t};
 for(let v=0;v+2<nv;v+=3){const o0=v*FL,o1=o0+FL,o2=o1+FL,ux=f[o1]-f[o0],uy=f[o1+1]-f[o0+1],uz=f[o1+2]-f[o0+2],vx=f[o2]-f[o0],vy=f[o2+1]-f[o0+1],vz=f[o2+2]-f[o0+2];
  const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,nx=f[o0+3]+f[o1+3]+f[o2+3],ny=f[o0+4]+f[o1+4]+f[o2+4],nz=f[o0+5]+f[o1+5]+f[o2+5];if(cx*nx+cy*ny+cz*nz<0)sw(v+1,v+2)}
 const bi=new Uint8Array(nv*3),bw=new Float32Array(nv*3),eps=o.blend||.08,all=bones.map((b,i)=>i);
 for(let v=0;v<nv;v++){const r=R[ri[v]];if(r&&r[2]!=null&&nb[r[2]]!=null){bi[v*3]=nb[r[2]];bw[v*3]=1;continue}
  const q=[anc[v*3],anc[v*3+1],anc[v*3+2]];
  // Folded tubes can supply two adjacent bones and a blend at each ring.
  if(typeof r?.[3]==='function'){
   const [a,b,t]=r[3](q);
   bi[v*3]=nb[a];bi[v*3+1]=nb[b];bw[v*3]=1-t;bw[v*3+1]=t;
   continue
  }
  const C=r&&r[3]?r[3].map(n=>nb[n]).filter(i=>i!=null):all,best=[];
  for(const i of C){const d=skSeg(q,bones[i].a,bones[i].b);best.push([d,i])}best.sort((x,y)=>x[0]-y[0]);let s=0;
  for(let k=0;k<3&&k<best.length;k++){const w=1/((best[k][0]+eps)*(best[k][0]+eps));bi[v*3+k]=best[k][1];bw[v*3+k]=w;s+=w}
  for(let k=0;k<3;k++){bw[v*3+k]/=s||1;if(bw[v*3+k]<.01)bw[v*3+k]=0}}
 return{rest:f,bi,bw,names:bones.map(b=>b.name)}}
// gives one character its own copy of the skin; nodes: {name:node}. Call while the rig is at rest.
function skinAttach(owner,data,nodes){const f=data.rest.slice(),mesh={buf:upload(f),count:f.length/FL,src:null,own:true,nowind:true};
 const bn=data.names.map(n=>nodes[n]||owner),bind=bn.map(n=>affInv(m4(),skRel(owner,n)||m4()));
 owner.mesh=mesh;owner.skin={f,data,bn,bind,M:bn.map(()=>new Float32Array(16)),iw:m4(),t:m4(),k:(Math.random()*3)|0};return owner.skin}
function skinDeform(s){const R=s.data.rest,f=s.f,bi=s.data.bi,bw=s.data.bw,M=s.M,nv=R.length/FL;
 for(let v=0,o=0,w=0;v<nv;v++,o+=FL,w+=3){let px=0,py=0,pz=0,nx=0,ny=0,nz=0;const x=R[o],y=R[o+1],z=R[o+2],a=R[o+3],b=R[o+4],c=R[o+5];
  for(let k=0;k<3;k++){const wt=bw[w+k];if(wt===0)continue;const m=M[bi[w+k]];
   px+=wt*(m[0]*x+m[4]*y+m[8]*z+m[12]);py+=wt*(m[1]*x+m[5]*y+m[9]*z+m[13]);pz+=wt*(m[2]*x+m[6]*y+m[10]*z+m[14]);
   nx+=wt*(m[0]*a+m[4]*b+m[8]*c);ny+=wt*(m[1]*a+m[5]*b+m[9]*c);nz+=wt*(m[2]*a+m[6]*b+m[10]*c)}
  const l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);f[o]=px;f[o+1]=py;f[o+2]=pz;f[o+3]=nx*l;f[o+4]=ny*l;f[o+5]=nz*l}}
// every frame, after the scene walk: bend each visible skin (far away ones less often, very far ones not at all)
function skinStep(){SKF++;for(const n of SKQ){const s=n.skin,W=n.W,dx=W[12]-eye[0],dy=W[13]-eye[1],dz=W[14]-eye[2],d2=dx*dx+dy*dy+dz*dz;
  if(s.done&&d2>170*170)continue;if(s.done&&d2>60*60&&(SKF+s.k)%3)continue;
  affInv(s.iw,W);for(let b=0;b<s.bn.length;b++){mul(s.t,s.iw,s.bn[b].W);mul(s.M[b],s.t,s.bind[b])}
  skinDeform(s);s.done=true;
  if(R3){if(R3S&&R3S.touch)R3S.touch(n.mesh)}else{gl.bindBuffer(gl.ARRAY_BUFFER,n.mesh.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,s.f)}}}
// smooth tube through pts with per-point half-sizes ([side,depth] or one number); both ends domed shut.
// o: {seg:ring sides, sub:steps per span, e:roundness (2 = round, higher = squarer), side:[x,y,z] side axis hint, cap:[startDome,endDome]}
function ztube(g,c,pts,rads,o){o=o||{};const seg=o.seg||14,sub=o.sub||5,e=o.e||2,n=pts.length;rads=rads.map(r=>typeof r==='number'?[r,r]:r);
 const P=[],RR=[];const cr=(p0,p1,p2,p3,t)=>{const t2=t*t,t3=t2*t;return[0,1,2].map(i=>.5*(2*p1[i]+(p2[i]-p0[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t2+(3*p1[i]-p0[i]-3*p2[i]+p3[i])*t3))};
 for(let i=0;i<n-1;i++)for(let k=0;k<sub;k++){const t=k/sub,s=t*t*(3-2*t);P.push(cr(pts[Math.max(0,i-1)],pts[i],pts[i+1],pts[Math.min(n-1,i+2)],t));RR.push([rads[i][0]+(rads[i+1][0]-rads[i][0])*s,rads[i][1]+(rads[i+1][1]-rads[i][1])*s])}
 P.push(pts[n-1].slice());RR.push(rads[n-1].slice());
 const m=P.length,T=[],S=[],D=[],nr=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]},cx=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 for(let i=0;i<m;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(m-1,i+1)];T.push(nr([b[0]-a[0],b[1]-a[1],b[2]-a[2]]))}
 let sd=o.side||[1,0,0];for(let i=0;i<m;i++){const t=T[i],k=dt(sd,t);let s=[sd[0]-t[0]*k,sd[1]-t[1]*k,sd[2]-t[2]*k];if(Math.hypot(s[0],s[1],s[2])<1e-4)s=cx(t,[0,0,1]);s=nr(s);S.push(s);D.push(cx(t,s));sd=s}
 const pw=2/e,sg=x=>x<0?-1:1;
 const ring=(i,f,off,tn)=>{tn=tn||0;const C=P[i],t=T[i],s=S[i],d=D[i],rw=RR[i][0]*f,rd=RR[i][1]*f,pt=[],nm=[];
  const dr=i>0&&i<m-1?((RR[i+1][0]+RR[i+1][1])-(RR[i-1][0]+RR[i-1][1]))/2/(Math.hypot(P[i+1][0]-P[i-1][0],P[i+1][1]-P[i-1][1],P[i+1][2]-P[i-1][2])||1):0;
  for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),u=sg(ca)*Math.pow(Math.abs(ca),pw),w=sg(sa)*Math.pow(Math.abs(sa),pw);
   pt.push([C[0]+s[0]*rw*u+d[0]*rd*w+t[0]*off,C[1]+s[1]*rw*u+d[1]*rd*w+t[1]*off,C[2]+s[2]*rw*u+d[2]*rd*w+t[2]*off]);
   const nu=sg(ca)*Math.pow(Math.abs(ca),2-pw)/(rw||1),nw=sg(sa)*Math.pow(Math.abs(sa),2-pw)/(rd||1),ln=Math.hypot(nu,nw)||1;
   nm.push(nr([(s[0]*nu+d[0]*nw)/ln*f-t[0]*dr*f+t[0]*tn,(s[1]*nu+d[1]*nw)/ln*f-t[1]*dr*f+t[1]*tn,(s[2]*nu+d[2]*nw)/ln*f-t[2]*dr*f+t[2]*tn]))}
  return{pt,nm,c:C}};
 const rings=[],cap=o.cap||[1,1],CK=4;
 if(cap[0])for(let k=CK;k>=1;k--){const th=k/CK*Math.PI/2,r=(RR[0][0]+RR[0][1])/2;rings.push(ring(0,Math.max(.04,Math.cos(th)),-r*Math.sin(th)*.9,-Math.sin(th)))}
 for(let i=0;i<m;i++)rings.push(ring(i,1,0));
 if(cap[1])for(let k=1;k<=CK;k++){const th=k/CK*Math.PI/2,r=(RR[m-1][0]+RR[m-1][1])/2;rings.push(ring(m-1,Math.max(.04,Math.cos(th)),r*Math.sin(th)*.9,Math.sin(th)))}
 const p=[],nn=[],an=[];const V=(R,j)=>{p.push(...R.pt[j]);nn.push(...R.nm[j]);an.push(...R.c)};
 for(let i=0;i<rings.length-1;i++){const A=rings[i],B=rings[i+1];for(let j=0;j<seg;j++){V(A,j);V(B,j);V(B,j+1);V(A,j);V(B,j+1);V(A,j+1)}}
 g._anch=an;g.add({p,n:nn,half:[.5,.5,.5]},c,Z3,O3,Z3,o.dt);
 // Let painted markings reuse the tube's cross sections and skin anchors.
 if(o.paint)o.paint(rings,seg);
 return g}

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
 if(SBART){
  // painted, low-contrast tiles: broad soft patches, no photo detail (wraps at the edges so it tiles)
  const blob=(c,n,cols,r0,r1,a)=>{for(let i=0;i<n;i++){const X=Math.random()*TS,Y=Math.random()*TS,r=r0+Math.random()*(r1-r0),ry=r*(.55+Math.random()*.35),ro=Math.random()*3;c.globalAlpha=a*(.5+Math.random()*.5);c.fillStyle=cols[(Math.random()*cols.length)|0];
   for(const ox of [-TS,0,TS])for(const oy of [-TS,0,TS]){c.beginPath();c.ellipse(X+ox,Y+oy,r,ry,ro,0,7);c.fill()}}c.globalAlpha=1};
  const stroke=(c,n,cols,len,w,a)=>{c.lineCap='round';for(let i=0;i<n;i++){const X=Math.random()*TS,Y=Math.random()*TS,an=Math.random()*Math.PI,l=len*(.6+Math.random()*.8),lw=w*(.6+Math.random()*.8);c.globalAlpha=a*(.5+Math.random()*.5);c.strokeStyle=cols[(Math.random()*cols.length)|0];c.lineWidth=lw;
   for(const ox of [-TS,0,TS])for(const oy of [-TS,0,TS]){c.beginPath();c.moveTo(X+ox,Y+oy);c.quadraticCurveTo(X+ox+Math.cos(an+.3)*l*.5,Y+oy+Math.sin(an+.3)*l*.5,X+ox+Math.cos(an)*l,Y+oy+Math.sin(an)*l);c.stroke()}}c.globalAlpha=1};
  const clump=(c,X,Y,k,dark,lite)=>{for(const ox of [-TS,0,TS])for(const oy of [-TS,0,TS]){const x=X+ox,y=Y+oy;c.fillStyle=dark;c.beginPath();c.moveTo(x-14*k,y);c.arc(x-8*k,y,6*k,Math.PI,0);c.arc(x,y-3*k,8*k,Math.PI,0);c.arc(x+8*k,y,6*k,Math.PI,0);c.closePath();c.fill();
   c.strokeStyle=lite;c.lineWidth=2*k;c.beginPath();c.arc(x-1*k,y-3*k,5*k,Math.PI*1.1,Math.PI*1.6);c.stroke()}};
  const swin=(c,m,X,Y,W,H)=>{c.fillStyle='#465b76';c.fillRect(X-6,Y-6,W+12,H+12);const g=c.createLinearGradient(X,Y,X,Y+H);g.addColorStop(0,'#a6d4f2');g.addColorStop(1,'#6aaee3');c.fillStyle=g;c.fillRect(X,Y,W,H);
   c.fillStyle='rgba(214,238,250,.8)';c.beginPath();c.moveTo(X+W*.14,Y+H);c.lineTo(X+W*.48,Y);c.lineTo(X+W*.66,Y);c.lineTo(X+W*.32,Y+H);c.fill();c.fillStyle='#465b76';c.fillRect(X+W/2-3,Y,6,H);c.fillRect(X,Y+H*.44-3,W,6);
   m.fillStyle='#000';m.fillRect(X-6,Y-6,W+12,H+12);c.fillStyle='#ece7de';c.fillRect(X-10,Y+H+6,W+20,9);m.fillRect(X-10,Y+H+6,W+20,9)};
  P[1]=(c,m,s)=>{c.fillStyle='#f6f4f0';c.fillRect(0,0,s,s);blob(c,18,['#ffffff','#ebe7df'],30,70,.35);c.fillStyle='rgba(60,70,95,.10)';c.fillRect(0,s-8,s,8);swin(c,m,s*.27,s*.17,s*.46,s*.52)};
  P[2]=(c,m,s)=>{c.fillStyle='#f3efe8';c.fillRect(0,0,s,s);blob(c,16,['#ffffff','#e8e2d8'],30,70,.3);c.fillStyle='rgba(60,70,95,.07)';for(let r=1;r<8;r++)c.fillRect(0,r*s/8,s,3);swin(c,m,s*.3,s*.19,s*.4,s*.5)};
  P[4]=(c,m,s)=>{c.fillStyle='#e6e6e6';c.fillRect(0,0,s,s);blob(c,26,['#f4f4f4','#d6d6d6'],20,55,.45);blob(c,60,['#cfcfcf','#f8f8f8'],3,7,.35)};
  P[5]=(c,m,s)=>{c.fillStyle='#4c5874';c.fillRect(0,0,s,s);blob(c,18,['#646c7e','#566070'],40,90,.3);c.strokeStyle='#262c38';c.lineWidth=5;for(const t of [2,s/2]){c.beginPath();c.moveTo(t,0);c.lineTo(t,s);c.stroke();c.beginPath();c.moveTo(0,t);c.lineTo(s,t);c.stroke()}c.fillStyle='#39404e';for(const a of [14,s/2-14,s/2+14,s-14])for(const b of [14,s/2-14,s/2+14,s-14]){c.beginPath();c.arc(a,b,3.2,0,7);c.fill()}c.strokeStyle='rgba(170,190,220,.28)';c.lineWidth=2;for(const t of [4.5,s/2+3]){c.beginPath();c.moveTo(t,0);c.lineTo(t,s);c.stroke();c.beginPath();c.moveTo(0,t);c.lineTo(s,t);c.stroke()}m.fillStyle='#000';m.fillRect(0,0,s,s)};
  P[6]=(c,m,s)=>{c.fillStyle='#c8c4bb';c.fillRect(0,0,s,s);blob(c,14,['#d0ccc3','#bfbbb2'],30,70,.35);c.strokeStyle='#aca89f';c.lineWidth=3;for(const t of [1.5,s/2,s-1.5]){c.beginPath();c.moveTo(t,0);c.lineTo(t,s);c.stroke();c.beginPath();c.moveTo(0,t);c.lineTo(s,t);c.stroke()}m.fillStyle='#000';m.fillRect(0,0,s,s)};
  // Paint small details into the existing atlas. Black mask keeps petals untinted.
  const oval=(c,x,y,w,h,color,a=0)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,7);c.fill()};
  const stones=(c,m,s,n)=>{for(let i=0;i<n;i++){
   const x=10+Math.random()*(s-20),y=10+Math.random()*(s-20),r=2+Math.random()*4;
   oval(c,x,y+2,r*1.4,r,'#25204466');oval(c,x,y,r,r*.7,'#867499');
   oval(c,x-1,y-1,r*.7,r*.4,'#c5b1c3');oval(m,x,y,r,r*.7,'black')}};
  P[7]=(c,m,s)=>{
   c.fillStyle='#e5f4ea';c.fillRect(0,0,s,s);
   blob(c,42,['#728599','#93b1b1','#ffffff'],18,63,.58);
   stroke(c,150,['#b1d6af','#ffffff','#435872'],12,4,.38);
   for(let i=0;i<26;i++)clump(c,Math.random()*s,Math.random()*s,.25+Math.random()*.38,'#839990','#f4ffbd');
   stones(c,m,s,7);
   for(const [x,y] of [[62,120],[75,114],[225,259]]){
    for(let k=0;k<5;k++){const a=k*1.257;
     for(const ctx of [c,m])oval(ctx,x+3*Math.cos(a),y+3*Math.sin(a),3,2,ctx===c?'#fffdf8':'black',a)}
    oval(c,x,y,2,2,'#ffbd40');oval(m,x,y,2,2,'black')}
  };
  P[8]=(c,m,s)=>{for(let r=0;r<5;r++){c.fillStyle=['#a06a3f','#95633b','#a8744a','#9a6540','#a36d44'][r];c.fillRect(0,r*s/5,s,s/5);c.fillStyle='#6e4527';c.fillRect(0,r*s/5,s,3)}stroke(c,30,['#b07c50','#8a5a35'],60,4,.35);m.fillStyle='#000';m.fillRect(0,0,s,s)};
  P[11]=(c,m,s)=>{c.fillStyle='#eef2e6';c.fillRect(0,0,s,s);blob(c,90,['#ffffff','#d5dcc8','#e4ead8'],8,22,.55)};
  P[12]=(c,m,s)=>{c.fillStyle='#eeeeee';c.fillRect(0,0,s,s);blob(c,22,['#f9f9f9','#e0e0e0'],30,75,.35)};
  P[23]=(c,m,s)=>{
   c.fillStyle='#b86e55';c.fillRect(0,0,s,s);
   blob(c,52,['#dc946c','#904758','#e98660'],14,56,.32);
   blob(c,115,['#d9976e','#8b4652'],3,11,.26);
   dots(c,350,['#ffd291','#793e50'],.42,2);
   stones(c,m,s,10);m.fillStyle='#000';m.fillRect(0,0,s,s)};
 }
 for(let i=0;i<AN*AN;i++){if(!P[i])continue;const X=(i%AN)*TS,Y=Math.floor(i/AN)*TS;for(const x of [cx,mx]){x.save();x.beginPath();x.rect(X,Y,TS,TS);x.clip();x.translate(X,Y)}
  mx.fillStyle='#fff';mx.fillRect(0,0,TS,TS);P[i](cx,mx,TS);cx.restore();mx.restore();const im=window.TEXI&&TEXI[i];if(im&&TEXM[i]&&!SBART)try{photoTile(i,im,X,Y)}catch(e){console.warn('photo tile',i,e)}}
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
// Shallow benches in the height field itself. Intermittent arcs keep
// the strata from forming closed rings. Physics and drawing share H().
const shelfLevel=(angle,row)=>43+27*row+2.8*Math.sin(angle*3+row*1.8);
function mountainShelf(x,z,h){
 if(!SBART||h<28||h>139)return h;
 const dx=x-MOUNT[0],dz=z-MOUNT[1],r=Math.hypot(dx,dz);
 if(r<25||r>102)return h;
 const angle=Math.atan2(dz,dx),row=Math.round((h-43)/27);
 const ledge=shelfLevel(angle,row);
 const delta=h-ledge;
 const arc=sstep(-.66,.22,Math.cos(angle*5+row*2.4));
 const stadiumClearance=Math.max(Math.abs(x-STAD[0])-44,Math.abs(z-STAD[1])-66);
 const strength=sstep(5,18,stadiumClearance)*arc*(1-sstep(5.5,12,Math.abs(delta)));
 return h-delta*strength*.79
}
function mainH(x,z){
 const r=Math.hypot(x,z),ang=Math.atan2(z,x);
 const coast=330+25*Math.sin(ang*3+1)+15*Math.sin(ang*7+2);
 const land=1-sstep(coast-70,coast+10,r);
 let h=7+3.2*Math.sin(x*.021+.5)*Math.cos(z*.018)+2.2*Math.sin(x*.047+1.3)*Math.sin(z*.052+.7)+.9*Math.sin(x*.13)*Math.cos(z*.11);
 h+=30*gauss(x,z,HILL[0],HILL[1],38);h-=16*gauss(x,z,LAKE[0],LAKE[1],30);
 const town=(1-sstep(100,125,Math.abs(x)))*(1-sstep(100,125,Math.abs(z)));h+=(GROUND-h)*town;
 const rw=(1-sstep(108,126,Math.abs(x)))*(1-sstep(14,26,Math.abs(z-170)));h+=(GROUND-h)*rw;
 h+=6*Math.exp(-((x-172)**2)/(2*9*9))*Math.exp(-(z*z)/(2*15*15));
 h=h*land+SEA*(1-land);h+=150*gauss(x,z,MOUNT[0],MOUNT[1],52)*(1-town);
 h=mountainShelf(x,z,h);
 {const q=Math.pow(((x-STAD[0])/44)**4+((z-STAD[1])/66)**4,.25),f=1-sstep(1,1.28,q);if(f>0)h+=(GROUND-h)*f}
 // zoo peninsula + land bridge to it
 const zr=Math.hypot(x-ZC[0],z-ZC[1]),zf=1-sstep(112,146,zr);
 const t=clamp(((x-150)*.7071-(z+150)*.7071)/260,0,1),bx=150+t*183.8,bz=-150-t*183.8,bd=Math.hypot(x-bx,z-bz),bf=(1-sstep(16,30,bd))*sstep(0,.05,t);
 const zl=Math.max(zf,bf);if(zl>0){const zh=6+.5*Math.sin(x*.05)*Math.cos(z*.04)*(1-zf);h=Math.max(h,h*(1-zl)+zh*zl);if(zf>.98)h=6}
 return h}
const hqQ=(x,z)=>{const dx=Math.abs(x-HQ[0]),dz=Math.abs(z-HQ[1]);return Math.pow(dx**4+dz**4,.25)};
// Turn south before the stadium wall at the original (-215,0) road end.
// The map, earthworks, asphalt and bridge collision share these alignments.
const HQ_FEED=[[-160,0],[-172,2],[-184,10],[-196,17],[-215,21],[-238,21],[-247,26],[-254,38],[-254,99],[-259,111],[-267,118],[-272,120],[-277,120]];
const HQ_LOOP=[];
for(const [x,z,start] of [[-641,18,-90],[-641,194,0],[-857,194,90],[-857,18,180]]){
 for(let i=0;i<=8;i++){
  const a=(start+i*11.25)*Math.PI/180;
  HQ_LOOP.push([x+24*Math.cos(a),z+24*Math.sin(a)])
 }
}
HQ_LOOP.push(HQ_LOOP[0]);
const HQ_LINK=[[-277,120],[-604,120],[-710,120]];
const HQ_BAYS=[-842,-796,-750,-704,-658],HQ_PAINT=[-806,191];
const HQ_SHOPS=[['garage','Frang’s Workshop',-836,0xff871e],['friends','Friends Hall',-765,0xa651fc],
 ['kitchen','Kitchen',-722,0xff599f],['hospital','Hospital',-678,0xeb2449]];
function hqPathDistance(x,z,path){
 let d=Infinity;
 for(let i=1;i<path.length;i++)d=Math.min(d,segDist(x,z,path[i-1],path[i]));
 return d
}
function onFeeder(x,z,w){
 return x>=-294&&x<=-149&&z>=-16&&z<=139&&hqPathDistance(x,z,HQ_FEED)<w
}
// Smooth abutments and a high, open shipping channel. Only collide from
// above, so crossing underneath at sea level never lifts a boat onto the road.
function deck61(x){
 return 4.13+12*sstep(-604,-459,x)-10.89*sstep(-428,-277,x)
}
function onDeck(x,z,y){
 return x>=-605&&x<=-277&&Math.abs(z-120)<=10.25&&y>=deck61(x)-2
}
function hqSurface(x,z,y){
 if(Math.abs(x+642)<=18&&Math.abs(z-176)<=18&&Math.hypot(x+642,z-176)<=18){
  if(Math.abs(Math.abs(x+642)-13.5)<3.3)return 4.22+Math.max(0,1-Math.abs(z-176)/4);
  return 4.22
 }
 if(x< -835&&z>125&&z<215){
  const r=Math.hypot(x+850,z-140);
  if(r<=15)return r<=13?5.1:r<=14.4?4.93:4.46;
  if(x>=-924&&x<=-888&&Math.abs(z-208)<=6.5)return lerp(-2,4.13,(x+924)/36);
  if(x>=-911&&x<=-891&&Math.abs(z-198)<=2.5)return lerp(1.5,4.13,(x+911)/20);
  if(x>=-904.5&&x<=-901.5&&z>=175.5&&z<=186.5)return 4.16;
  if(x>=-911&&x<=-904.5&&Math.abs(z-178)<=2)return lerp(1.5,4.16,(x+911)/6.5)
 }
 if(x< -906||x> -149||z< -24||z>230)return -1e9;
 if(x>=-277)return onFeeder(x,z,7.4)?5.24:-1e9;
 if(onDeck(x,z,y))return deck61(x);
 if(x> -604)return -1e9;
 if(x>=-725&&x<=-710&&Math.abs(z-120)<11)return 4.13+.16*Math.ceil((-710-x)/1.5);
 if(x>=-775&&x<=-725&&Math.abs(z-120)<22)return 5.73;
 if(x>=-710&&Math.abs(z-120)<=10.25)return 4.13;
 if((x< -870||x> -630||z<6||z>205)&&hqPathDistance(x,z,HQ_LOOP)<7)return 4.13;
 return -1e9
}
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
 if(onFeeder(x,z,19))h=lerp(GROUND,h,sstep(11,19,hqPathDistance(x,z,HQ_FEED)));
 // Grade only the west slipway and the pedestrian approach beneath the decking.
 if(x<=-890&&z>=190&&z<=220)h=Math.min(h,3.66+.18*(x+890));
 if(x< -900&&z>=175&&z<=180)h=Math.min(h,4+.32*(x+900));
 return h}
const PATCHES=[{x0:-500,z0:-500,size:1000,seg:200},{x0:-940,z0:-70,size:380,seg:76},{x0:20,z0:-960,size:320,seg:64},...PLOTS.map(p=>({x0:p.x-80,z0:p.z-80,size:160,seg:32})),{x0:BEAR[0]-110,z0:BEAR[1]-110,size:220,seg:55},{x0:TIGER[0]-110,z0:TIGER[1]-110,size:220,seg:55},{x0:VOLC[0]-128,z0:VOLC[1]-128,size:256,seg:80},...VSLOT.map(v=>({x0:v.x-64,z0:v.z-64,size:128,seg:32}))];
for(const pa of PATCHES){pa.cell=pa.size/pa.seg;pa.nv=pa.seg+1;pa.g=new Float32Array(pa.nv*pa.nv);
 for(let iz=0;iz<pa.nv;iz++)for(let ix=0;ix<pa.nv;ix++)pa.g[iz*pa.nv+ix]=rawH(pa.x0+ix*pa.cell,pa.z0+iz*pa.cell)}
function H(x,z){for(const pa of PATCHES){const gx=(x-pa.x0)/pa.cell,gz=(z-pa.z0)/pa.cell;if(gx<0||gz<0||gx>=pa.seg||gz>=pa.seg)continue;
  const ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz,nv=pa.nv,i=iz*nv+ix,G=pa.g,a=G[i],b=G[i+1],c=G[i+nv],d=G[i+nv+1];
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}
 return SEA}
const inTown=(x,z)=>Math.abs(x)<112&&Math.abs(z)<112;
// A perched basin. Only the visual water and its shoreline use this level.
const bearPool=SBART&&R3?1.28:0;
function pondDistance(x,z){
 return Math.min(dist2(x,z,-562,-446)-9,dist2(x,z,-154,682)-10,dist2(x,z,...LAKE)-69)
}
function terrainColor(h,x,z,sl){
 const sand=SBART?[1,.72,.49]:[.92,.84,.63],wet=SBART?[.93,.57,.45]:[.72,.67,.53],grass=SBART?[.31,.555,.155]:[.46,.68,.32],dark=SBART?[.205,.42,.105]:[.31,.54,.26],rock=SBART?[.55,.35,.72]:[.56,.54,.52],snow=[.97,.98,1],pave=SBART?[.80,.78,.73]:[.80,.78,.73];
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 if(inTown(x,z))return pave;if(hqQ(x,z)<149&&h>3.5)return[.50,.55,.61];if(dist2(x,z,SHOP[0],SHOP[1])<104&&h>3.5)return[.86,.78,.64];
 if(SBART&&h>-3&&dist2(x,z,...VOLC)<122){
  const a=Math.atan2(z-VOLC[1],x-VOLC[0]);
  const basalt=mix([.22,.145,.34],[.52,.34,.64],.5+.5*Math.cos(7*a-h*.08));
  return mix(sand,basalt,sstep(.3,3.6,h))
 }
 if(h>-3&&dist2(x,z,VOLC[0],VOLC[1])<122){const va=Math.atan2(z-VOLC[1],x-VOLC[0]),vd=dist2(x,z,VOLC[0],VOLC[1]),nz=clamp(.45+.3*Math.sin(va*13+Math.sin(vd*.07)*2.2)+.15*Math.sin(va*29-vd*.05),0,1),b=mix([.19,.17,.17],[.36,.33,.31],nz);return h>52?mix(b,[.45,.2,.12],sstep(52,62,h)*.55):b}
 if(SBART&&h>27&&dist2(x,z,...MOUNT)<116){
  // The same mineral palette continues across the terrace walls.
  const light=clamp((h-26)/125,0,1);
  return mix([.38,.26,.53],[.61,.43,.73],light)}
 // Scallop the sand line on the outer islands, including newly risen ones.
 // Use existing elevations so the effect follows excavation and eruptions.
 if(SBART&&h<4.1&&(Math.abs(x)>500||Math.abs(z)>500||dist2(x,z,...ISLET)<50)&&pondDistance(x,z)>6){
  const drift=.56*Math.sin(.17*x+.09*z)+.34*Math.cos(.29*z-.13*x);
  return mix(mix(wet,sand,sstep(-1,.65,h)),grass,sstep(1.64+drift,3.32+drift,h))
 }
 // Inland banks are turf down to the waterline, with a darker wet margin.
 if(SBART&&h<3&&pondDistance(x,z)<4)return mix([.16,.35,.145],grass,sstep(-.7,2.8,h));
 let c=h<-1?wet:sand;c=mix(c,grass,sstep(1.4,2.8,h));c=mix(c,dark,sstep(20,34,h));c=mix(c,rock,Math.max(SBART?0:sstep(58,84,h),h>3?sstep(SBART?.95:.7,SBART?1.35:1.1,sl)*(SBART?.6:.8):0));if(!SBART)c=mix(c,snow,sstep(124,136,h));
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
ROADS.push([[0,-112],[0,-278]],[[112,0],[268,0]],[[-112,0],[-160,0]],[[0,112],[0,160]],[[112,-112],[175,-175],[245,-245]]);
const RUNWAY=[[-112,170],[112,170]],HQRUN=[[-880,245],[-630,245]];
function segDist(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
function nearRoad(x,z,d){if(onFeeder(x,z,d+4))return true;for(const r of ROADS.concat([RUNWAY]))for(let i=0;i<r.length-1;i++)if(segDist(x,z,r[i],r[i+1])<d)return true;return false}
const nearGrid=v=>GRID.some(g=>Math.abs(v-g)<7);
function ribbon(g,pts,w,c,lift,dash,flatY){const S=[];
 for(let i=0;i<pts.length-1;i++){const[x0,z0]=pts[i],[x1,z1]=pts[i+1];const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/2.5));for(let k=0;k<n;k++){const t=k/n;S.push([x0+(x1-x0)*t,z0+(z1-z0)*t])}}
 S.push(pts[pts.length-1]);const hw=w/2;let acc=0;const AS=flatY===ROADY?col(0x242039,.13):col(0xffffff);
 for(let i=0;i<S.length-1;i++){const[x0,z0]=S[i],[x1,z1]=S[i+1];let dx=x1-x0,dz=z1-z0;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;
  const q=(x,z,o)=>{const X=x+(-dz)*o,Z=z+dx*o;return[X,flatY!=null?flatY:H(X,Z)+lift,Z]};const uv=p=>[p[0]/8,p[2]/8];
  const a=q(x0,z0,hw),b=q(x0,z0,-hw),e=q(x1,z1,-hw),f=q(x1,z1,hw);g.tri(a,b,e,c||AS,[uv(a),uv(b),uv(e)],c?0:T.asphalt);g.tri(a,e,f,c||AS,[uv(a),uv(e),uv(f)],c?0:T.asphalt);
  if(dash){acc+=L;const mx=(x0+x1)/2,mz=(z0+z1)/2,inter=inTown(mx,mz)&&(Math.abs(dx)>.5?nearGrid(mx):nearGrid(mz));
   if(!inter&&Math.floor(acc/7)%2===0){const A=q(x0,z0,dash),B=q(x0,z0,-dash),E=q(x1,z1,-dash),F=q(x1,z1,dash);for(const p of [A,B,E,F])p[1]+=.04;const dc=dash>.5||flatY===ROADY?col(0xf4f4f4,.35):col(0xf2c64a);g.tri(A,B,E,dc);g.tri(A,E,F,dc)}}}}
const RD=new GB();RD.pieces=[];(g=>{for(const r of ROADS){const town=inTown(r[0][0],r[0][1])&&inTown(r[1][0],r[1][1]);ribbon(g,r,9,null,town?.08:.24,.2,town?ROADY:null)}
 ribbon(g,RUNWAY,22,null,.16,.9);ribbon(g,HQRUN,22,null,.16,.9,4.06);
 for(const x of [-104,104])for(let k=-4;k<=4;k++)ribbon(g,[[x-4,170+k*2.1],[x+4,170+k*2.1]],.9,col(0xf4f4f4),.3,0);
 // zebra crossings
 const Wc=col(0xf4f4f4,.32);for(const ix of GRID)for(const iz of GRID)for(const[dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const ex=ix+dx*7.6,ez=iz+dz*7.6;if(!inTown(ex+dx*5,ez+dz*5))continue;
  for(let k=-3;k<=3;k++){const ox=dz?k*1.25:0,oz=dx?k*1.25:0;g.add(BOX,Wc,[ex+ox,ROADY+.03,ez+oz],[dx?2.6:.64,.04,dz?2.6:.64])}}})(RD);

/* ---------- static world geometry ---------- */
const boxes=[],solids=[],buildings=[],trees=[];
const W=new GB();W.pieces=[];
function grp(x,z,r,kind){const g={x,z,r,kind:kind||'',pieces:[],bx:[],so:[],tr:[],dead:false};W.stk.push(W.cur);W.cur=g;return g}
function ungrp(){W.cur=W.stk.pop()||null}
function addSolid(o){solids.push(o);if(W.cur)W.cur.so.push(o);return o}
const PAL=SBART?[0xf2f4f7,0xe3e7ee,0xf2f4f7,0xd5dbe4,0xf2a7c8,0xf4c64e,0xeef1f5,0x9fc7ee,0xe3e7ee,0xf2f4f7]:[0xf2b880,0x9cc3e6,0xf2d06b,0xe8a0a6,0xb4d9a4,0xcdbde6,0xf7f3e8,0xa9dbd0,0xf6c6a8,0xd9c7b0];
function addBox(cx,cz,w,d,top,bot,step){const b={x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top,bot:bot==null?-5:bot,cx,cz,step:!!step};boxes.push(b);if(W.cur)W.cur.bx.push(b);return b}
// City kit. Bake the facades into their existing destructible world chunks.
// A half-lit base keeps the ceramic panels readable between the windows.
const ink=col(0x171735,.51),navy=col(0x34305d,.51),iris=col(0x726999,.51),
 lilac=col(0xc2b1eb,.52),ice=col(0x40efff,1),rose=col(0xff63ed,1),
 honey=col(0xffab43,.87),cream=col(0xffeab2,1);
function cityShop(x,z,w,d,base,top,yaw){
 const h=top-base,kind=h>20?2:hsh(x,z)<.5?0:1;
 const floors=kind===2?3:2,ground=Math.min(5.5,h*.48),dy=(h-ground)/(floors-1);
 const band=kind===0?rose:ice;
 const slab=(y,b,over,c)=>W.add(RB(w+over,b,d+over,Math.min(b*.42,1)),c,[x,base+y,z]);
 slab(h/2,h,0,navy);slab(.24,.54,.3,iris);
 slab(h-.35,1.18,.55,lilac);slab(h-1.03,.46,.68,band);
 slab(h+.32,.48,-1.4,iris);
 for(let k=0;k<floors-1;k++){
  const y=ground+k*dy;
  slab(y,.87,.5,iris);slab(y-.26,.23,.58,k%2?rose:band)
 }
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a),width=i%2?d:w,face=(i%2?w:d)/2;
  const front=Math.cos(a-yaw)>.99||(i%2?Math.abs(x+sn*face-Math.round(x/50)*50):
   Math.abs(z+cs*face-Math.round(z/50)*50))<11;
  // Glass, displays and mullions are flush panels. Skip their five hidden faces.
  const put=(c,u,y,v,l,b,t,pitch=0)=>{
   const X=x+u*cs+(face+v)*sn,Z=z-u*sn+(face+v)*cs;
   if(t>.38)return W.add(BOX,c,[X,base+y,Z],[l,b,t],[pitch,a,0]);
   const point=(du,dy)=>[X+du*cs+t*.5*sn,base+y+dy,Z-du*sn+t*.5*cs];
   const A=point(-l/2,-b/2),B=point(l/2,-b/2),C=point(l/2,b/2),D=point(-l/2,b/2);
   W.tri(A,B,C,c);W.tri(A,C,D,c)
  };
  const bays=Math.max(2,Math.round(width/4.6)),step=(width-1.5)/bays;
  for(let j=0;j<bays;j++){
   const u=step*(j-(bays-1)/2),door=j===bays-1&&front;
   for(let k=0;k<floors;k++){
    const low=k?ground+(k-1)*dy+dy*.23:door?.06:.58;
    const high=k?ground+k*dy-(k===floors-1?1.94:1.32):ground-.93;
    const b=high-low,y=(high+low)/2,l=step*(k?.56:.89);
    put(ink,u,y,.04,l+.32,b+.32,.16);
    const tint=k&&hsh(j+x,k+z)<.14?iris:honey;
    put(tint,u,y,.14,l,b,.09);
    if(tint===honey)put(col(0xffdb86,.96),u,high-b*.125,.17,l,b*.23,.06);
    put(ink,u,high-b*.24,.21,l,.12,.08);
    put(lilac,u,low-.09,.17,l+.36,.16,.32);
    if(!k){
     put(ink,u,y,.22,.115,b,.08);
     if(!door){
      put(iris,u,low+.28,.23,l,.56,.09);
      put(cream,u-.19*l,low+.75,.23,l*.31,.37,.08)
     }
    }
   }
  }
  if(front&&kind!==2){
   const n=2*bays+3,l=(width-.7)/n;
   for(let j=0;j<n;j++){
    const u=(j-(n-1)/2)*l,c=j%2?col(0xffede6,.52):kind?col(0x0dbcb6,.62):col(0xeb405d,.62);
    put(c,u,ground-.55,.84,l,.25,1.78,.38);
    put(c,u,ground-1.05,1.59,l,.57,.42);
    put(c,u,ground-1.36,1.59,l*.81,.11,.42)
   }
  }
 }
}
// Shared street furniture prototypes, in lamp-local coordinates facing +Z.
const CITY_LAMP=54,CITY_PLANTER=55,HQ_WALK=4.39;
function cityFixture(g,id){
 const add=(p,c,x,y,z,w,h,d,r)=>g.add(p,c,[x,y,z],[w,h,d],r);
 if(id===CITY_LAMP){
  add(CYL,ink,0,.48,0,.43,.96,.43);
  add(CYL,ice,0,1,0,.37,.16,.37);
  add(CYL,navy,0,3.18,0,.18,4.3,.18);
  for(let i=0;i<7;i++){
   const a=(i+.5)*Math.PI/7;
   add(CYL7,navy,0,5.3+.93*Math.sin(a),.93-.93*Math.cos(a),.18,.47,.18,[a,0,0])
  }
  add(CYL,iris,0,5.42,1.86,.65,.24,.65);
  add(SPHM,cream,0,5.22,1.86,.55,.29,.55);
  add(CYL7,ink,4,.49,-.19,.26,.98,.26);
  add(CYL7,ice,4,1,-.19,.26,.22,.26);
  add(CYL7,lilac,4,1.19,-.19,.28,.16,.28)
 }else{
  g.add(RB(4.8,.79,1.7,.22),lilac,[0,.41,0]);
  g.add(RB(4.45,.79,1.44,.35),col(0x489140,.55),[0,1.13,0]);
  add(CYL7,col(0x875332,.18),0,2.3,0,.31,3.1,.31);
  for(let i=0;i<7;i++){
   const a=i*Math.PI/3;
   add(SPHL,col([0x429646,0x67b443,0x399749][i%3],.54),i===6?0:1.23*Math.cos(a),
    i===6?5.66:4.26+.27*Math.sin(2*a),i===6?0:1.23*Math.sin(a),1.43,1.5,1.43)
  }
 }
}
function fixture(id,x,y,z,yaw){
 if(R3)plant(id,x,y,z,1,yaw);
 else{
  const g=new GB();cityFixture(g,id);
  const start=W.a.length,c=Math.cos(yaw),s=Math.sin(yaw);
  for(let i=0;i<g.a.length;i+=12){
   const [u,h,v,nx,ny,nz]=g.a.slice(i,i+6);
   W.a.push(x+c*u+s*v,y+h,z-s*u+c*v,c*nx+s*nz,ny,-s*nx+c*nz,...g.a.slice(i+6,i+12))
  }
  W.rec(start,x,z,2.6)
 }
}

function building(cx,cz,w,d,h,hex,base,style){const kb=kon('kb')&&style==null;grp(cx,cz,Math.max(w,d)/2,'building');base=base==null?WALK:base;const G=style==null?NULLGB:W;const bot=base-.5,top=base+h,sf=Math.min(4.8,h*.4);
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
 if(style==null)cityShop(cx,cz,w,d,base,top,0);
 const b={x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top:top+.8,bot,cx,cz};boxes.push(b);W.cur.bx.push(b);buildings.push(b);ungrp();return b}
const KSQ=['c-a','c-b','c-c','c-d','c-f','c-g','c-h','c-i','c-l','c-m','s-a','s-b','s-c','s-d','s-e'],KWIDE=['c-e','c-k'];
function kChoose(list,w,d,h,seed){const c=list.map(nm=>{const m=KM[nm],sc=.94*Math.min(w,d)/Math.max(m.max[0]-m.min[0],m.max[2]-m.min[2]);return[nm,Math.abs(m.max[1]*sc-h)]}).sort((p,q)=>p[1]-q[1]);
 return c[Math.min(c.length-1,(seed*4)|0)][0]}
function kBuilding(cx,cz,w,d,h,hex,base,bot){
 // Retain the original lot selection and collision bounds, including roof height.
 const lots=[];if(w/d>1.6||d/w>1.6){const along=w>d,L=along?w:d,S=along?d:w;
  if(hsh(cx*1.7,cz)<.5){lots.push([cx,cz,w,d,KWIDE[(hsh(cz,cx)*2)|0],along])}
  else for(const k of [-1,1])lots.push([cx+(along?k*L/4:0),cz+(along?0:k*L/4),along?L/2:S,along?S:L/2,null,along])}
 else lots.push([cx,cz,w,d,null,false]);
 // face the nearest street: blocks are centred on multiples of 50 offset by 25
 const ox=cx-(Math.round((cx-25)/50)*50+25),oz=cz-(Math.round((cz-25)/50)*50+25);
 let top=0;for(const[lx,lz,lw,ld,nm0,along]of lots){const seed=hsh(lx*.37,lz*.91);let yaw;
  if(nm0)yaw=along?(oz>0?0:Math.PI):(ox>0?Math.PI/2:-Math.PI/2);
  else{const lox=lx-(cx-ox),loz=lz-(cz-oz);yaw=(Math.abs(lox)>Math.abs(loz)||(Math.abs(lox)===Math.abs(loz)&&seed<.5))?(lox>0?Math.PI/2:-Math.PI/2):(loz>0?0:Math.PI)}
  const nm=nm0||kChoose(KSQ,lw,ld,h,seed);const r=kPlace(null,nm,lx,lz,base,lw,ld,yaw);
  cityShop(lx,lz,r.w,r.d,base,r.top,yaw);
  const b={x0:lx-r.w/2,x1:lx+r.w/2,z0:lz-r.d/2,z1:lz+r.d/2,top:r.top,bot,cx:lx,cz:lz};boxes.push(b);W.cur.bx.push(b);buildings.push(b);top=Math.max(top,r.top)}
 // a plain base slab hides any gap under the model edges
 W.add(BOX,col(0xb9b5ad),[cx,base+.06,cz],[w,.12,d],0,{t:T.concrete,r:4});
 ungrp();return{x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,top,bot,cx,cz}}

// ---------- realistic procedural trees: lumpy leaf crowns with light/shade, tapered trunks, drooping pine skirts, curved palms ----------
const CROWN=[0,1,2,3].map(v=>{const b=sphP(v%2?7:8,5),p=b.p.slice(),n=b.n.slice();for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],k=1+.2*Math.sin(x*4.1+v*1.7)*Math.cos(z*3.7+v)+.12*Math.sin(y*5.3+v*2.3);p[i]=x*k;p[i+1]=y*k;p[i+2]=z*k}return{p,n,half:[1.25,1.25,1.25]}});
// Each tier has a scalloped lip, a shaded underside and a curved shoulder.
const pineTier=(()=>{
 const p=[],n=[],up=[0,1,0],down=[0,-1,0];
 const ring=(i,r,y)=>{const a=i*Math.PI/5;return [r*Math.cos(a),y,r*Math.sin(a)]};
 for(let i=0;i<10;i++){
  const lip=j=>ring(j,j%2?.76:1,j%2?.14:0);
  const A=lip(i),B=lip(i+1),C=ring(i+1,.52,.42),D=ring(i,.52,.42);
  const left=ring(i,.83,.56),right=ring(i+1,.83,.56);
  pushT(p,n,[A,D,B],[left,left,right]);pushT(p,n,[B,D,C],[right,left,right]);
  pushT(p,n,[D,[0,1,0],C],[left,up,right]);
  pushT(p,n,[A,B,[0,.05,0]],[down,down,down])
 }
 return {p,n}
})();
const TAPER=cylP(.55,1,6);
const LEAFT=T.leaf*2,crownLeaf=sphP(7,4);
function leafShade(base,k){return(x,y,z)=>{const t=clamp(.62+y*.32+.06*Math.sin(x*9+z*7),.3,1.12);return[base[0]*t*(1+k*.04),base[1]*t,base[2]*t*.95,LEAFT]}}
// Five sections per frond, with a thick central fold and a drooping tip.
const palmFrond=loftP([[0,0,0,.18,.13],[.76,0,.69,.69,.23],
 [1.55,.04,.98,.88,.26],[2.41,.12,.76,.68,.19],[3.04,.18,.02,.01,.01]],4,false);
function realTree(g,x,y,z,s,kind,hv){const bark=col(SBART?0x8f5c36:0x6b4a2e),bk={t:T.wood,r:.6};const G=(SBART?[[.36,.70,.18],[.42,.76,.2],[.30,.62,.15],[.46,.74,.22]]:[[.27,.5,.2],[.33,.56,.22],[.24,.44,.18],[.36,.52,.2]])[(hv*4)|0];
 if(kind===0){
  g.add(TAPER,bark,[x,y+1.5*s,z],[.34*s,3.1*s,.34*s],0,bk);
  for(let i=0;i<4;i++){
   const r=(2.06-.38*i)*s;
   g.add(pineTier,col(0),[x,y+(1.7+i*1.22)*s,z],[r,(2.28-.145*i)*s,r],[0,hv*6+i*.58,0],{
    f:(px,py,pz)=>{
     const tip=clamp(py,0,1),k=.72+i*.046+.12*px;
     return [(.235+.34*tip)*k,(.55+.33*tip)*k,(.145+.035*tip)*k,LEAFT]
    }})
  }
  return}
 if(kind===4){let px=x,py=y,pz=z;const lean=.35+hv*.3,dir=hv*6.283,sx=Math.sin(dir),sz=Math.cos(dir);for(let i=0;i<4;i++){const t=i/4,dx=sx*lean*t*t*1.4*s,dz=sz*lean*t*t*1.4*s;
    g.add(TAPER,col(0x8a6a4a),[x+dx,y+(.8+i*1.55)*s,z+dz],[.35*s*(1-t*.4),1.68*s,.35*s*(1-t*.4)],[sz*lean*t*.6,0,-sx*lean*t*.6],bk);px=x+dx;py=y+(.8+i*1.55)*s;pz=z+dz}
  const top=[px,py+.7*s,pz];for(let k=0;k<3;k++)g.add(SPHL,col(0xa45622),[top[0]+Math.cos(k*2.1)*.43*s,top[1]-(SBART?.49:.32)*s,top[2]+Math.sin(k*2.1)*.43*s],[.34*s,.37*s,.34*s]);
  if(SBART){
   for(let k=0;k<6;k++){
    const high=k%2,angle=k*Math.PI/3+hv;
    g.add(palmFrond,col(0),top,[s,s,s*(high?.88:1)],[high?-.32:.055,angle,0],
     {f:leafShade(high?[.35,.80,.21]:[.26,.78,.24],k%3)})
   }
   return
  }
  const fr=loftP([0,.35,.7,1].map(t=>[t*3.1,0,1.8*t-3*t*t,.16+.55*Math.sin(t*3.14),.09,2]),4,false);
  for(let k=0;k<6;k++)g.add(fr,col(0),top,[s,s,s],[-.35-(k%2)*.25,k/6*6.283+hv,0],{f:leafShade([.32,.81,.35],k)});return}
 // broadleaf: tapered trunk, two limbs, a lumpy crown of 2-3 shaded clusters
 const h=(kind===3?3.6:3.0)*s;g.add(TAPER,bark,[x,y+h/2,z],[.3*s,h,.3*s],0,bk);
 for(const a of [hv*6]){g.add(CYL7,bark,[x+Math.sin(a)*.5*s,y+h*.85,z+Math.cos(a)*.5*s],[.1*s,1.3*s,.1*s],[Math.cos(a)*.7,0,-Math.sin(a)*.7],bk)}
 if(SBART){
  g.add(CYL7,col(0x42faff,1),[x,y+1.43*s,z],[.29*s,.105*s,.29*s]);
  for(let i=0;i<10;i++){
   const a=i*2.4,r=i<6?1.27:i<9?.75:0,dy=i<6?.64:i<9?1.76:2.42;
   g.add(crownLeaf,col(0),[x+r*Math.cos(a)*s,y+h+(dy+.18*Math.sin(i))*s,z+r*Math.sin(a)*s],
    [1.12*s,.98*s,1.09*s],[0,a,.21],{f:leafShade([.22+dy*.1,.66+dy*.09,.24],i%3)})}
  return}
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
// Keep one destructible piece per plant. Its geometry lives in a shared batch.
const groves=new Map();
function plant(id,x,y,z,s,angle){
 W.rec(W.a.length,x,z,2.6*s);
 const key=[id,Math.floor(x/180),Math.floor(z/180)].join('/');
 if(!groves.has(key))groves.set(key,{id,items:[]});
 groves.get(key).items.push({piece:W.pieces[W.pieces.length-1],x,y,z,s,angle});
}
function tree(x,z,s,kind){grp(x,z,1.2*s,'tree');const y=H(x,z);if(R3&&SBART&&!/kenneytrees|nort/.test(location.hash)){
 treeGeo0(NULLGB,x,y,z,s,kind);
 plant(kind===0?0:kind===4?4:1,x,y,z,s,hsh(x,z)*6.28)
 }else treeGeo(W,x,y,z,s,kind);const t={x,z,r:.7*s,top:y+7*s};trees.push(t);W.cur.tr.push(t);ungrp()}
// --- town: sidewalks, buildings, park ---
let towerTop=0;
const BLOCKS=[];for(const bx of [-75,-25,25,75])for(const bz of [-75,-25,25,75])BLOCKS.push([bx,bz]);
for(const[bx,bz]of BLOCKS)for(let i=0;i<4;i++)for(let j=0;j<4;j++){const tx=bx-15.525+i*10.35,tz=bz-15.525+j*10.35;grp(tx,tz,5,'walk');W.add(BOX,lilac,[tx,GROUND+.15,tz],[10.25+(i===0||i===3?-.1:0),.32,10.25+(j===0||j===3?-.1:0)],0);W.add(BOX,iris,[tx,GROUND+.12,tz],[10.35,.24,10.35],0,{t:T.concrete,r:3});if(i===0||i===3||j===0||j===3){
  for(const k of [-1,1]){
   const edge=(x,z,w,d)=>{
    W.add(BOX,lilac,[x,5.22,z],[w,.33,d]);
    W.add(BOX,ice,[x,5.23,z],[w+.07,.078,d+.07])
   };
   if(i===(k<0?0:3))edge(tx+k*4.99,tz,.44,10.29);
   if(j===(k<0?0:3))edge(tx,tz+k*4.99,10.29,.44)
  }
 }
 addBox(tx,tz,10.35,10.35,WALK,0,true);ungrp()}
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
function sfLamp(x,z,yaw,y0){const WK=y0==null?WALK:y0;grp(x,z,1.2,'light');LAMPS.push([x,z,WK]);const D=col(0x3b4352),M=col(0x59627a),C=col(0x40e0ff,1),Y=col(0xffd27a,1),MT={t:T.metal,r:1};W.add(BOX,D,[x,WK+.4,z],[1,.8,1],[0,yaw,0],MT);W.add(CYL7,C,[x,WK+.95,z],[.44,.14,.44]);W.add(CYL7,M,[x,WK+3.1,z],[.22,4.4,.22],0,MT);W.add(CYL7,C,[x,WK+3.6,z],[.3,.12,.3]);W.add(CYL7,D,[x,WK+5.35,z],[.36,.25,.36]);W.add(BOX,Y,[x,WK+5.9,z],[.62,.8,.62],[0,yaw,0]);W.add(BOX,D,[x,WK+6.4,z],[1.05,.22,1.05],[0,yaw,0],MT);W.add(BOX,C,[x,WK+6.55,z],[.9,.08,.9],[0,yaw,0]);ungrp()}
function streetLight(x,z,yaw){if(SBART){
 grp(x,z,1.2,'light');
 const sn=Math.sin(yaw),cs=Math.cos(yaw);
 LAMPS.push([x+sn*1.86,z+cs*1.86,WALK]);
 fixture(CITY_LAMP,x,WALK,z,yaw);
 const tx=x+cs*7-sn*1.05,tz=z-sn*7-cs*1.05;
 if(Math.abs(tx)<96&&Math.abs(tz)<96)fixture(CITY_PLANTER,tx,WALK,tz,yaw);
 ungrp();return
 }grp(x,z,1.5,'light');LAMPS.push([x+Math.sin(yaw)*2.1,z+Math.cos(yaw)*2.1]);W.add(CYL7,col(0x3d434a),[x,WALK+3.8,z],[.14,7.6,.14],0,{t:T.metal,r:1});W.add(CYL7,col(0x3d434a),[x,WALK+.3,z],[.3,.6,.3]);
 const ax=x+Math.sin(yaw)*1.1,az=z+Math.cos(yaw)*1.1;W.add(BOX,col(0x3d434a),[ax,WALK+7.5,az],[.16,.16,2.2],[0,yaw,0]);W.add(BOX,col(0x2b3036),[x+Math.sin(yaw)*2.1,WALK+7.35,z+Math.cos(yaw)*2.1],[.6,.25,1.0],[0,yaw,0]);
 W.add(BOX,col(0xfff3c0,.9),[x+Math.sin(yaw)*2.1,WALK+7.2,z+Math.cos(yaw)*2.1],[.45,.06,.8],[0,yaw,0]);ungrp()}
for(const v of GRID)for(let k=0;k<4;k++){const a=-100+k*50+15,b=a+20;for(const s of [-1,1]){
 if(Math.abs(v+s*4.9)<108){streetLight(v+s*4.9,a,s>0?-Math.PI/2:Math.PI/2);streetLight(a+20,v+s*4.9,s>0?Math.PI:0)}}}
function trafficLight(x,z,yaw){grp(x,z,1,'light');W.add(CYL7,col(0x2b3036),[x,WALK+2.6,z],[.13,5.2,.13]);for(const k of [0,1]){const y2=yaw+k*Math.PI/2;const hx=x+Math.sin(y2)*.35,hz=z+Math.cos(y2)*.35;
 W.add(BOX,col(0x2b3036),[hx,WALK+4.6,hz],[.55,1.5,.42],[0,y2,0]);[0xff3b30,0xffcc00,0x34c759].forEach((c,i)=>W.add(BOX,col(c,i===2-k*2?.95:.25),[hx+Math.sin(y2)*.22,WALK+5.05-i*.45,hz+Math.cos(y2)*.22],[.28,.28,.06],[0,y2,0]))}ungrp()}
if(SBART){const okA=(x,z)=>{for(const r of ROADS)for(let i=0;i+1<r.length;i++)if(segDist(x,z,r[i],r[i+1])<7.5)return false;for(const b of boxes)if(x>b.x0-4&&x<b.x1+4&&z>b.z0-4&&z<b.z1+4)return false;for(const t of trees)if(dist2(x,z,t.x,t.z)<36)return false;return Math.abs(H(x,z)-H(x,170))<1.5};
 for(let x=-100;x<=100;x+=25)for(const zz of [153,187])if(okA(x,zz))sfLamp(x,zz,0,H(x,zz));
 for(let x=-94;x<=94;x+=17)for(const zz of [145,196]){const tx=x+(hsh(x,zz)-.5)*7,tz=zz+(hsh(zz,x)-.5)*5;if(okA(tx,tz))tree(tx,tz,.95+hsh(tx,tz)*.35,1)}}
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
const crag=sphP(7,4);
for(let i=0;i<crag.p.length;i+=9){
 const p=crag.p,A=p.slice(i,i+3),B=p.slice(i+3,i+6),C=p.slice(i+6,i+9);
 const face=new Array(3).fill(0).map((_,k)=>{
  const j=(k+1)%3,l=(k+2)%3;
  return (B[j]-A[j])*(C[l]-A[l])-(B[l]-A[l])*(C[j]-A[j])});
 const sign=face.reduce((v,f,k)=>v+f*A[k],0)<0?-1:1;
 for(let k=0;k<9;k++)crag.n[i+k]=sign*face[k%3]
}
// Broken outcrops below the crater. No collision groups or world RNG.
if(SBART)for(let i=0;i<46;i++){
 const a=i*2.4,r=24+66*hsh(i,31),s=1.2+2.6*hsh(i,32);
 const x=VOLC[0]+r*Math.cos(a),z=VOLC[1]+r*Math.sin(a);
 // Point local +Z downhill and lay the long axis across the slope.
 const dx=H(x-s,z)-H(x+s,z),dz=H(x,z-s)-H(x,z+s);
 const rot=[Math.atan2(Math.hypot(dx,dz),2*s),Math.atan2(dx,dz),0],scale=[1.6*s,s,s];
 compose(TM,0,0,0,...rot,...scale);
 // Bury the widest ring of the seven-sided crag, including edge midpoints.
 let y=H(x,z);
 for(let j=0;j<7;j++){
  const u=j*2*Math.PI/7,v=(j+1)*2*Math.PI/7;
  for(const t of [0,.5]){
   const X=(1-t)*Math.cos(u)+t*Math.cos(v),Z=(1-t)*Math.sin(u)+t*Math.sin(v);
   y=Math.min(y,H(x+TM[0]*X+TM[8]*Z,z+TM[2]*X+TM[10]*Z)-TM[9]*Z)
  }
 }
 W.add(crag,col(i%3?0x674787:0x493262),[x,y-.12*s,z],scale,rot);
}
// Low shrubs on the broadest shelf tops. Keep the world seed intact.
if(SBART)for(let row=0;row<4;row++)for(let i=0;i<5;i++){
 const a=(i*2*Math.PI-row*2.4)/5,dx=Math.cos(a),dz=Math.sin(a);
 const level=shelfLevel(a,row);
 let lo=25,hi=102;
 for(let k=0;k<8;k++){
  const r=(lo+hi)*.5;
  if(H(MOUNT[0]+r*dx,MOUNT[1]+r*dz)>level)lo=r;else hi=r
 }
 const x=MOUNT[0]+lo*dx,z=MOUNT[1]+lo*dz,y=H(x,z);
 if(Math.abs(y-level)>1.5)continue;
 for(const j of [-1,0,1]){
  const u=x+2.5*j*dz,v=z-2.5*j*dx,r=j?2.06:2.94;
  W.add(crownLeaf,col(j?0x477a38:0x75a83b,.51),[u,H(u,v)+.35,v],[r,r*.66,r],[0,a,0])
 }
}
for(let i=0;i<60;i++){const a=R()*Math.PI*2,d=10+R()*70,x=MOUNT[0]+Math.cos(a)*d,z=MOUNT[1]+Math.sin(a)*d,y=H(x,z);if(y<1)continue;
 const s=.8+R()*1.9,c=col(R()<.5?0x60417f:0x805c9a),yaw=R()*3;
 W.add(crag,c,[x,y+.2*s,z],[1.8*s,1.48*s,s*1.6],[.15,yaw,.12]);
 if(i%3){
  W.add(SPHL,col(0x408745),[x,y+1.36*s,z],[s,.43*s,.94*s]);
  if(i%2)W.add(SPHL,col(0x64ab40),[x,y+1.72*s,z],[s*.57,.55*s,.6*s])}}
function pier(x0,z0,x1,z1,w,top){top=top||3.7;const L=dist2(x0,z0,x1,z1),yaw=Math.atan2(x1-x0,z1-z0),cx=(x0+x1)/2,cz=(z0+z1)/2;
 W.add(BOX,col(0xb07a48),[cx,top-.3,cz],[w,.6,L],[0,yaw,0],{t:T.wood,r:2});for(let t=0;t<=1.001;t+=1/Math.max(1,Math.round(L/8)))for(const s of [-1,1]){const px=x0+(x1-x0)*t+Math.cos(yaw)*s*w*.45,pz=z0+(z1-z0)*t-Math.sin(yaw)*s*w*.45;W.add(CYL7,col(0x6b4a2a),[px,top-5.7,pz],[.35,11,.35],0,{t:T.wood,r:1})}
 return addBox(cx,cz,Math.abs(Math.sin(yaw))*L+Math.abs(Math.cos(yaw))*w,Math.abs(Math.cos(yaw))*L+Math.abs(Math.sin(yaw))*w,top,1.5)}
pier(0,318,0,352,6);pier(-300,0,-338,0,6);

// A glazed arch framed by a navy reveal, pale ceramic shell and neon inset.
function cityArch(x,y,z,r,h){
 const trim=(radius,t,c,depth)=>{
  for(const s of [-1,1])W.add(BOX,c,[x+s*radius,y+h/2,z],[t,h,depth]);
  for(let i=0;i<20;i++){
   const a=(i+.5)*Math.PI/20;
   W.add(BOX,c,[x+radius*Math.cos(a),y+h+radius*Math.sin(a),z],
    [t,(radius+t*.6)*.159,depth],[0,0,a])
  }
 };
 W.add(BOX,honey,[x,y+h/2,z-.5],[2*r,h,1]);
 W.add(CYL20,honey,[x,y+h,z-.5],[r,1,r],[Math.PI/2,0,0]);
 for(let k=-2;k<=2;k++){
  const height=h+Math.sqrt(r*r-(k*r*.36)**2);
  W.add(BOX,ink,[x+k*r*.36,y+height/2,z+.05],[.26,height,.22])
 }
 W.add(BOX,ink,[x,y+h,z+.05],[r*2,.42,.32]);
 trim(r+1.4,3.3,lilac,2.1);trim(r+.87,2.1,navy,2.4);trim(r+.85,.29,ice,2.54)
}
// --- Robot HQ. Bake the shells into the world chunks. Lamps, trees and
// flowers use the existing instanced street and vegetation batches.
(()=>{
 const frost=col(0xf4f8ff,.53),silver=col(0xaabeeb,.51),blue=col(0x162655,.51),
  trim=col(0x304882,.52),asphalt=col(0x232641,.16),tile=col(0x818eaf,.49),
  leaf=col(0x328857,.46),light=col(0xffb337,.88),white=col(0xfff9ed,1);
 const enamel={t:T.panel,r:36,keep:true};
 const box=(c,x,y,z,w,h,d,r=0,rot=Z3)=>W.add(r?RB(w,h,d,r):BOX,c,[x,y,z],r?O3:[w,h,d],rot,
  c===silver||c===frost?enamel:null);
 const disc=(c,x,y,z,r,h,n=CYL20)=>W.add(n,c,[x,y,z],[r,h,r]);
 const lamp=(x,z,yaw=0,y=4.13)=>{
  fixture(CITY_LAMP,x,y,z,yaw);
  if(y===4.13)LAMPS.push([x+1.86*Math.sin(yaw),z+1.86*Math.cos(yaw),HQ_WALK])
 };
 function bollard(x,z){
  disc(blue,x,5.11,z,.41,2.15);
  disc(honey,x,6.3,z,.32,1.1);
  disc(frost,x,6.93,z,.39,.22)
 }
 const pine=(x,z,s=1)=>{
  if(R3)plant(0,x,4,z,s,hsh(x,z)*6);
  else{disc(ink,x,5,z,.3*s,2*s);W.add(CONE,leaf,[x,4+4*s,z],[2.5*s,7*s,2.5*s])}
 };
 function garden(x,z,w,d){
  box(silver,x,4.37,z,w,.74,d,.34);
  box(leaf,x,4.8,z,w-.6,.39,d-.6,.17);
  for(let j=0;j<Math.floor(w/3);j++){
   const u=x-w/2+1.6+j*3;
   if(R3)plant(7+j%3,u,5,z,1.4,j);
   else W.add(SPHL,j%2?rose:cream,[u,5,z],[1,.63,1])
  }
 }
 // Mitered strips keep the edges continuous around the bends.
 function route(points,width,y,closed){
  const side=points.map(([x,z],i)=>{
   const prev=points[i-1]||(closed?points[points.length-2]:points[0]);
   const next=points[i+1]||(closed?points[1]:points[i]);
   const a=Math.atan2(z-prev[1],x-prev[0]),b=Math.atan2(next[1]-z,next[0]-x);
   const t=!closed&&!i?b:!closed&&i===points.length-1?a:a+Math.atan2(Math.sin(b-a),Math.cos(b-a))/2;
   const k=1/Math.cos(t-(!closed&&!i?b:a));
   return [-Math.sin(t)*k,Math.cos(t)*k]
  });
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i],len=Math.hypot(u-x,v-z);
   const q=(j,d,h)=>[points[j][0]+side[j][0]*d,y+h,points[j][1]+side[j][1]*d];
   const band=(a,b,c,h)=>{
    const A=q(i-1,a,h),B=q(i-1,b,h),C=q(i,b,h),D=q(i,a,h);
    W.tri(A,B,C,c);W.tri(A,C,D,c)
   };
   band(-width,width,asphalt,0);
   for(const s of [-1,1]){
    band(s*width,s*(width+.91),silver,.015);
    band(s*(width-.25),s*width,cream,.025)
   }
   for(let j=4;j<len;j+=9){
    const t=j/len;
    box(cream,lerp(x,u,t),y+.036,lerp(z,v,t),.24,.04,3.45,0,[0,Math.atan2(u-x,v-z),0])
   }
  }
 }
 // A flat final tangent joins the deck across its entire width.
 route(HQ_FEED,7.4,5.24,false);route(HQ_LOOP,7,4.13,true);
 // Tapered bridge piers and a continuous two-lane deck. The steel beams
 // use the actual end heights of each chord, including the last short one.
 for(let i=0;i<82;i++){
  const a=-604+i*4,b=Math.min(-277,a+4),x=(a+b)/2,h=deck61(a),k=deck61(b),y=(h+k)/2;
  const len=Math.hypot(b-a,k-h),rot=[0,0,Math.atan2(k-h,b-a)];
  const beam=(c,o,z,t,d)=>box(c,x,y+o,z,len+.014,t,d,0,rot);
  beam(asphalt,-.61,120,1.22,20.5);
  if(i%2===0)beam(cream,.028,120,.04,.25);
  for(const s of [-1,1]){
   beam(blue,-.83,120+s*10.21,1.52,.95);
   beam(ice,-.91,120+s*10.71,.32,.14);
   beam(silver,.105,120+s*9.05,.21,2.53);
   beam(cream,.025,120+s*7.61,.04,.18);
   beam(ice,1.49,120+s*10,.19,.21);
   beam(trim,.73,120+s*10,.15,.18);
   box(frost,a,h+.74,120+s*10,.28,1.64,.35);
   if(i%5===1)lamp(x,120+s*9.47,s<0?0:Math.PI,y+.2)
  }
 }
 for(const x of [-580,-536,-492,-396,-352,-308]){
  const y=deck61(x);
  box(silver,x,y-2.09,120,5,1.42,21,.6);
  for(const s of [-1,1]){
   const z=120+s*6.8;
   W.add(cylP(.73,1,16),trim,[x,(y-16)/2,z],[2.4,y+11,2.4]);
   disc(silver,x,.51,z,3.1,1.8);disc(ice,x,1.52,z,3.13,.27);
   box(frost,x,y+5,120+s*10,2.1,13,2,.85);
   box(ice,x,y+5,120+s*11.02,.47,11,.15);
   for(const t of [-1,1])box(ice,x+t*1.06,y+5,120+s*10,.14,10,.57);
   box(trim,x,y+11,120+s*10,2.44,.83,2.46,.33);
   box(cream,x,y+11.55,120+s*10,1.77,.37,1.77,.18)
  }
 }
 for(const x of [-268,-254,-234,-203]){
  const z=x===-268?107:x===-254?77:x===-234?31:30;
  lamp(x===-254?x+9:x,z,Math.PI,5.24)
 }
 // Boulevard, shared apron, garden walks and runway access.
 box(asphalt,-657,4.065,120,106,.13,20.5);
 for(let x=-707;x<-605;x+=9)box(cream,x,4.18,120,4,.05,.27);
 for(const s of [-1,1]){
  box(tile,-666,4.065,120+s*19,80,.115,17);
  box(ice,-663,4.18,120+s*10,85,.1,.21);
  for(let j=0;j<4;j++){
   const x=-695+j*20;
   garden(x,120+s*15,17,5.5);
   lamp(x,120+s*11,s<0?0:Math.PI);
   if(s>0&&(x===-675||x===-655))continue;
   pine(x,120+s*24,1.15);
   garden(x,120+s*24,15,4)
  }
 }
 box(tile,-750,4.04,47,231,.08,55,1);
 box(tile,-755,4.04,194,230,.08,34);
 for(const s of [-1,1]){
  box(asphalt,-750+115*s,4.06,56,35,.1,14);
  box(asphalt,-750+68*s,4.05,230,14,.1,19);
  for(let i=0;i<6;i++){
   const x=-850+i*40;
   lamp(x,s<0?4:208,s<0?Math.PI:0);
   if(i!==2&&i!==3)garden(x,74,22,5)
  }
  for(let z=22;z<202;z+=24){
   const x=s<0?-891:-608;
   if(!(x===-891&&z>=165)&&Math.abs(z-120)>16)lamp(x,z,-s*Math.PI/2)
  }
 }
 for(let x=-870;x<=-630;x+=12){
  if(hqQ(x,-20)<149)pine(x,-20,1.2+.48*hsh(x,32));
  if(hqQ(x,264)<149)pine(x,264,1.3)
 }
 for(let z=6;z<=222;z+=11)for(const x of [-894,-606]){
  if(!(x===-894&&z>155)&&hqQ(x,z)<149&&(x< -750||Math.abs(z-120)>20))pine(x,z,1.13+.4*hsh(x,z))
 }
 // Landscaped verges around the launch reserve and the crew footpaths.
 for(const [x,z,w,d] of [[-843,88,53,18],[-821,112,14,22],[-868,156,10,8],[-862,110,12,12],[-894,155,9,7],[-895,189,8,6],
  [-656,80,44,10],[-805,148,16,14],[-784,91,11,15]]){
  box(leaf,x,4.04,z,w,.072,d);
  for(let j=0;j<Math.floor(w/5);j++){
   const u=x-w/2+3+j*5,v=z+Math.sin(j*3.87)*d*.29;
   if(j%3===0)pine(u,v,1.2+hsh(u,j)*.52);
   else if(R3)plant(j%2?6:8,u,4.12,v,1.8,j)
  }
  garden(x,z+d*.5,w-1,2.7);
  for(const k of [-1,1])bollard(x+k*w*.5,z+d*.5)
 }
 for(const z of [80,162]){
  box(tile,-750,4.05,z,228,.076,5);
  for(let x=-860;x<=-640;x+=20)bollard(x,z+3)
 }
 // Radiating paths around the central plaza. Keep the west launch pad,
 // the southwest waterfront and the southeast academy site clear.
 for(const r of [49,47.9,42]){
  const p=cylP(1,1,64);
  disc(r===49?silver:r===42?leaf:tile,-750,4.045+(49-r)*.005,120,r,.07,p)
 }
 for(const s of [-1,1]){
  box(tile,-750,4.095,120+s*47,10,.06,41);
  box(tile,-750+s*51,4.071,120,39,.055,11);
  for(const dx of [-1,1])for(let j=0;j<4;j++){
   const a=.41+j*.238,x=-750+dx*38*Math.cos(a),z=120+s*38*Math.sin(a);
   if(j%2)pine(x,z,1.2);
   else garden(x,z,7,4)
  }
 }
 // The east portal opens into an actual lobby. Window bays sit outside
 // the circulation space, with a shared cross hall east of the room divider.
 const drum=cylP(1,1,56);
 // Splayed portal cheeks tie the round tower into the straight steps.
 for(const s of [-1,1]){
  box(blue,-723,10,120+13.1*s,7,11,2.5,1.13);
  box(honey,-719.38,10,120+13.1*s,.37,6,.89,.15);
  box(ice,-716.6,5.77,120+11.38*s,13,.31,.43,.14,[0,0,-.105])
 }
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   const a=(j+.5)*.34;
   const x=-750+Math.cos(a)*45,z=120+s*Math.sin(a)*45;
   if(j>0)lamp(x,z,Math.PI/2-a*s)
  }
 }
 box(silver,-750,4.855,120,50,1.75,44,.85);
 addBox(-775,120,1,44,20,3);
 for(const s of [-1,1]){
  box(blue,-775,12,120+s*10.75,1,15,22);
  box(blue,-750,12,120+s*22,50,15,1);
  addBox(-750,120+s*22,50,1,20,3);
  box(blue,-725,12,120+s*16,1,15,12);
  addBox(-725,120+s*16,1,12,20,3);
  for(let j=0;j<7;j++)box(honey,-771+j*7,12,120+s*22,5.9,8,1.12,.4);
  box(light,-725,12,120+s*16,1.12,8,8,.43);
  box(trim,-765,9,120+s*12,1.1,6,10,.5);
  // Mission route display and the director's gold-framed status board.
  const screenZ=120+s*12;
  box(s<0?ice:honey,-764.4,10,screenZ,.15,6,10);
  box(blue,-764.28,10,screenZ,.14,5.6,9.6);
  for(let k=0;k<5;k++){
   const z=screenZ-3.4+k*1.7;
   if(s<0){
    const y=9+(k%2)*1.1+.23*k;
    W.add(SPHM,k===4?honey:ice,[-764.07,y,z],[.18,.31,.31]);
    if(k<4)box(white,-764.12,y+(k%2?-.435:.665),z+.85,.12,.087,k%2?1.96:2.23,0,[k%2?.47:-.664,0,0])
   }else{
    const h=1.14+.57*k;
    box(honey,-764.12,8+h/2,z,.14,h,1.03)
   }
  }
  box(blue,-759,6.97,screenZ,3.3,2.5,8,.63);
  box(frost,-759,8.24,screenZ,3.65,.31,8.4,.13);
  box(s<0?ice:honey,-757.31,7.6,screenZ,.12,.25,7.2);

  for(const u of [-1,1]){
   const z=screenZ+u*6.76;
   disc(silver,-760,6.56,z,.85,1.7);
   W.add(SPHM,leaf,[-760,8.18,z],[1.12,1.57,1.12])
  }
  box(frost,-767,6.7,120+s*12,3,2,14,.6);
  box(ice,-765.48,7,120+s*12,.1,.26,13)
 }
 // Ceiling lights and recessed floor runners guide the turn into each room.
 for(const s of [-1,1]){
  box(ice,-735,5.76,120+s*4,19,.06,.25);
  box(ice,-736,5.76,120+s*8,.25,.06,8);
  box(cream,-750,17.89,120+s*12,38,.13,.7);
  for(const j of [-1,1])box(silver,-740,15.81,120+s*12+j*4.9,.31,4.22,.24);
  for(const u of [0,1,2]){
   box(frost,-721-u*1.5,11.65,120+s*9.25,.85,12,.85,.39);
   box(ice,-720.52-u*1.5,11.65,120+s*9.25,.14,11,.35)
  }
 }
 box(trim,-757,11.9,120,34,12.4,1);
 addBox(-757,120,34,1,18,5);
 box(silver,-750,19,120,52,2,46,.9);addBox(-750,120,52,46,20,18);
 for(let j=0;j<10;j++){
  const x=-710.75-1.5*j,h=.16*(j+1);
  box(frost,x,4.13+h/2,120,1.5,h,22);
  for(const s of [-1,1])box(trim,x,4.55+h/2,120+s*11.56,1.5,h+.98,1.28);
  box(ice,x+.75,4.13+h-.07,120,.05,.074,21)
 }
 // Concentric arches, extruded along X.
 for(const [r,t,d,c] of [[11.6,2.8,8,silver],[10.05,.52,8.3,ice],[9.51,.55,7.8,blue]]){
  for(const s of [-1,1])box(c,-723,11,120+s*r,d,11,t);
  for(let i=0;i<32;i++){
   const a=(i+.5)*Math.PI/32;
   box(c,-723,16.5+Math.sin(a)*r,120+Math.cos(a)*r,d,(r+t*.55)*.1,t,0,[-a,0,0])
  }
 }
 for(const [lo,hi,r] of [[20,39,29],[39,57,24],[57,72,18]]){
  const y=(lo+hi)/2;
  disc(blue,-750,y,120,r,hi-lo,drum);
  for(let j=0;j<40;j++){
   const a=j*Math.PI/20;
   box(j%5?light:blue,-750+Math.sin(a)*r,y,120+Math.cos(a)*r,r*.136,hi-lo-7,.56,.19,[0,a,0]);
   box(trim,-750+Math.sin(a)*(r+.35),y,120+Math.cos(a)*(r+.35),r*.155,.6,.28,0,[0,a,0])
  }
  for(const [dy,w,h,c] of [[lo+1,1.2,2.3,silver],[hi-1,1.7,2.2,frost],[hi-2.4,1.43,.58,ice],[lo+2.33,1,.5,trim],[hi-.1,1.21,.5,blue]])
   disc(c,-750,dy,120,r+w,h,drum);
  addBox(-750,120,r*1.64,r*1.64,hi,lo)
 }
 for(const s of [-1,1]){
  const path=[[-750,5,120+s*30],[-750,34,120+s*30],[-750,56,120+s*24],[-750,70,120+s*20],[-750,74,120+s*14]];
  for(let j=1;j<path.length;j++){
   const [,y,z]=path[j-1],[,u,v]=path[j],l=Math.hypot(u-y,v-z),rot=[Math.atan2(v-z,u-y),0,0];
   box(frost,-750,(y+u)/2,(v+z)/2,8,l+2.1,4,1,rot);
   box(ice,-750,(y+u)/2,(v+z)/2+s*2,2,l+.5,.35,0,rot)
  }
 }
 for(const [y,r,h,c] of [[74,15,4,blue],[76,15,.65,ice],[78,12,3,silver],[80,10,1,ice],[81,8,2,blue]])disc(c,-750,y,120,r,h,drum);
 // Shared barrel roof. The cut half of the cylinder is the flat soffit.
 const shell=cylP(1,1,48);
 for(let i=2;i<shell.p.length;i+=3)shell.p[i]=Math.min(0,shell.p[i]);
 const vault=(c,x,y,z,w,h,d)=>W.add(shell,c,[x,y,z],[w,d,h],[Math.PI/2,0,0],c===ice?null:enamel);
 function glass(x,y,z,w,h){
  box(blue,x,y,z,w+.65,h+.7,.42,.17);
  box(light,x,y,z+.25,w,h,.17);
  box(trim,x,y,z+.38,w,.21,.2);
  for(const j of [-1,1])box(trim,x+j*w/6,y,z+.38,.22,h,.22)
 }
 function portal(x,z,r,h,c){
  for(const s of [-1,1]){
   box(c,x+s*r,4+h/2,z,2.1,h,3.6,.8);
   box(light,x+s*r,6.6,z+1.82,.69,3.4,.28,.12)
  }
  box(c,x,4+h,z,2*r+2.1,2.5,3.6,1.1);
  box(ice,x,3.99+h,z+1.84,r*1.53,.37,.24)
 }
 HQ_BAYS.forEach((x,i)=>{
  const c=col([0xed2442,0x2967ed,0xffb817,0x9039cd,0x13c2b1][i],.56);
  const z=24;
  box(silver,x,4.07,z,40,.14,39,.06);
  vault(c,x,15,z,18,17,34);
  vault(silver,x,15,40.93,17.7,16.85,.35);
  vault(c,x,15,41.13,16.85,16.12,.37);
  vault(blue,x,15,41.4,15.93,15.2,.25);
  vault(c,x,15,41.6,15.47,14.75,.32);
  vault(frost,x,15,z,18.45,17.55,24);
  vault(c,x,15,z,18.61,17.7,15);
  for(const s of [-1,1]){
   vault(ice,x,15,z+s*11.7,18.54,17.65,.57);
   box(c,x+s*14.5,9.5,z,7,11,34,1.8);
   box(blue,x+s*14.5,5.6,40.5,7,3,2,.86);
   box(trim,x+s*14.5,10.65,41,2.6,6,1,.45);
   box(light,x+s*14.5,10.65,41.65,1.4,5,.5,.19);
   box(ice,x+s*10.78,5.6,24,.39,.31,30);
   for(const dz of [-8,0,8])box(light,x+s*18.59,9,z+dz,.26,5,6,.12);
   box(frost,x+s*17.51,9.5,z,2,11,23,.9);
   addBox(x+s*14.5,z,7,34,17,3);
   garden(x+s*17,44,6,5)
  }
  box(blue,x,9.5,7,26,11,1);addBox(x,7,26,1,15,2);
  addBox(x,z,36,34,31,15);
  glass(x,9,8,18,7);
  box(blue,x,14,39,23,2.12,3);
  for(let u=-8;u<=8;u+=4)box(honey,x+u,13.51,40.6,3.59,1.74,.23);
  for(const u of [-7,7])box(honey,x+u,14.9,23,.42,.18,29);
  for(const s of [-1,1])box(honey,x+s*10.8,10,25,.5,.55,27);
  portal(x,41,11,10,frost);
  for(const dz of [-4,4]){
   box(blue,x,32.63,z+dz,11,.52,3,.23);
   box(light,x,32.91,z+dz,9,.14,1.22)
  }
  box(asphalt,x,4.105,51,19,.05,17);
  for(const s of [-1,1])box(cream,x+s*9,4.18,51,.27,.08,17);
  for(const t of [-1,0,1])box(honey,x+t*3.4,4.18,57,1.45,.06,2.4);
  if(i<4){pine(x+23,37,1.42);pine(x+23,16,1.03);lamp(x+23,47)}
 });
 // Individual walk-in workspaces. All four face the south loop.
 for(const [id,name,x,hex] of HQ_SHOPS){
  const c=col(hex,.56),z=181,back=169,front=193;
  box(tile,x,4.1,z,37,.2,27);
  box(blue,x,10,back,34,12,.8);addBox(x,back,34,.8,17,2);
  box(frost,x,16,z,35,2.3,26,1.01);addBox(x,z,35,26,17.15,14.85);
  box(c,x,17.64,z,34.5,1.39,25,.67);
  box(silver,x,18.4,z,31,.4,22,.18);
  vault(silver,x,16,188.8,11,8.8,11);
  vault(c,x,16,189,10.2,8.3,11.6);
  box(blue,x,18.73,176,19,.34,7,.16);
  for(const dz of [-2,0,2])box(silver,x,18.99,176+dz,17,.31,1,.14);
  box(ice,x,15.4,193.97,31,.41,.14);
  for(const s of [-1,1]){
   box(cream,x+s*5,14.72,180,.46,.12,19);
   box(silver,x+s*15,9.4,169,3,10,3,1);
   for(const j of [-1,0,1])box(light,x+s*17.05,10,181+j*7,.23,5,5.5)
  }
  for(const s of [-1,1]){
   const u=x+s*16;
   box(silver,u,10,z,2,12,25,.86);addBox(u,z,2,25,16,3);
   box(frost,x+s*11,10,front,11,12,3,1.36);addBox(x+s*11,front,11,3,16,2);
   glass(x+s*11,10.3,194.5,7,6.5);
   box(ice,u,15,195,.32,1.5,.25);
   garden(x+s*13,198,8,4);
   lamp(x+s*17,201);
   if(id!=='garage'||s<0)pine(x+s*19.1,185,1.28)
  }
  portal(x,195,6,8,id==='hospital'?c:frost);
  // Workstations and equipment along the rear wall leave the aisles open.
  box(trim,x,6,171,27,3.8,3,.55);
  box(frost,x,8,171,28,.45,3.6,.19);
  box(c,x,10.8,169.6,26,4.7,.42);
  for(const u of [-10,-5,0,5,10])box(id==='garage'?honey:ice,x+u,10.8,170,3,.48,.4);
  // Deep jambs and a pair of illuminated sliding door leaves parked open.
  for(const s of [-1,1]){
   box(blue,x+s*5.46,8.7,192,1.1,9,2.2,.42);
   box(light,x+s*4.96,8.6,193.21,.24,8,.25);
   box(cream,x+s*4.93,6.3,192.15,.18,4.2,1.7)
  }
  if(id==='garage'){
   for(let j=0;j<3;j++){
    const u=x-13+4*j,h=3+j*1.4;
    disc(silver,u,18+h/2,177,1.41,h);
    for(const dy of [0,.93])disc(blue,u,18+h-dy,177,1.53,.29)
   }
   const [px,pz]=HQ_PAINT;
   box(trim,px,10,178,20,12,1);addBox(px,178,20,1,16,2);
   box(frost,px,15,186,21,2,18,.92);addBox(px,186,21,18,16,14);
   box(rose,px,9.6,178.7,17,8,.28);
   for(let i=0;i<4;i++){
    box(rose,px,13.87,180+i*4,16,.18,.47);
    for(const s of [-1,1])box(rose,px+s*8.5,9,180+i*4,.31,9,.47)
   }
   for(const s of [-1,1]){
    box(silver,px+s*9.5,9.2,186,1.8,11,18,.72);addBox(px+s*9.5,186,1.8,18,15,2);
    box(rose,px+s*8.48,9,186,.28,.45,17)
   }
   for(let i=0;i<6;i++)box(col([0xff3455,0xff8815,0xffdb40,0x25de96,0x3966f2,0xdf53fa][i],.52),px-6.5+i*2.6,4.12,pz,2.56,.23,14)
  }else if(id==='kitchen'){
   for(let j=-5;j<=5;j++){
    const tint=j%2?frost:c;
    box(tint,x+j*1.31,13.6,197,1.31,.48,6,.18,[.26,0,0]);
    W.add(SPHM,tint,[x+j*1.31,12.78,199.8],[.68,.56,.4])
   }
   for(const s of [-1,1]){
    const u=x+s*7.72;
    disc(trim,u,5,204,.19,2);disc(frost,u,5.86,204,2,.3);disc(silver,u,7,204,.12,4);
    for(let j=0;j<12;j++){
     const a=j*Math.PI/6;
     box(j%2?c:frost,u+1.7*Math.sin(a),8.79,204+1.7*Math.cos(a),1.75,.29,3.7,.12,[.34,a,0])
    }
    for(const t of [-1,1])disc(c,u+t*2.65,4.69,204,.72,1.36)
   }
  }else if(id==='hospital'){
   for(const s of [-1,1]){
    box(trim,x+s*12,5,181,4,2,10,.66);box(frost,x+s*12,6.16,181,4.15,.63,10,.28);
    box(ice,x+s*12,6.56,178,3.7,.46,2.45,.21)
   }
  }else{
   box(blue,x,10,170.3,17,7,.42);box(ice,x,10,170.61,16,6,.23);
   for(const s of [-1,1])box(c,x+s*13,5.14,181,3,2.25,9,1)
  }
 }
})();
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
// Farm figures face +Z. Build each species once in joint-local coordinates.
// The built-in renderer uses the same parts as the instanced Three batches.
const COWS=[],flock=[],farmTypes=new Map(),farmRandom=rng(57023);
function farmShape(id,far){
 const cow=id==='cow',pig=id==='pig',wool=id==='sheep',hen=id==='hen';
 const white=0xfff8ef,ink=0x29252c,rose=0xff9fab,pink=0xf77585,cream=0xffdea2,
  gold=0xffb51b,red=0xe81e35,face=0x50403c,cyan=0x19faff,
  coat=pig?rose:wool?0xffefd8:white,skin=wool?face:coat;
 const parts=[],both=[-1,1],fine=sphP(24,16);
 let g,spots=0;
 function part(name,parent,p,draw){
  g=new GB();draw();
  parts.push({name,parent,p,g,spots});spots=0
 }
 const paint=c=>col(c,c===cyan?1:c===ink||c===0x080710?0:.035);
 function ball(c,x,y,z,w,h=w,d=w,r=0){
  g.add(far?SPHL:wool&&w===.307?SPHM:w>.32?fine:w>.12?SPH:SPHM,paint(c),[x,y,z],[w,h,d],[r,0,0])
 }
 function tube(c,pts,r){
  ztube(g,paint(c),pts,typeof r==='number'?pts.map(()=>r):r,{seg:far?6:12,sub:far?1:4})
 }
 function strip(x,y,z){
  for(const s of both){
   g.add(zarm(.085,.087,.319,{m:6,n:10}),paint(0x49bdd4),[s*x,y,z]);
   g.add(zarm(.059,.049,.274,{m:6,n:10}),paint(cyan),[s*(x+.025),y,z])
  }
 }
 // Signed fields give the Holstein markings curved edges even on a coarse mesh.
 function spotted(pr,p,s,mask){
  const start=g.a.length;
  g.add(pr,paint(white),p,s);spots=g.a.length;
  for(let k=start;k<g.a.length;k+=FL){
   const v=mask(Math.abs(g.a[k]-p[0]),g.a[k+1]-p[1],g.a[k+2]-p[2]);
   if(R3)g.a[k+11]=v;
   else if(v<0)g.a.splice(k+6,3,.16,.14,.17)
  }
 }
 const headY=hen?1.55:cow?1.51:wool?1.44:1.22,headZ=hen?.46:cow?.94:.81;
 part('body','root',[0,0,0],()=>{
  if(cow){
   spotted(zarm(1.02,1.02,1.99,{e:2.38,p:2.65,m:far?12:40,n:far?12:36}),[0,1.066,0],O3,
    (x,y,z)=>Math.min(Math.hypot(z-.02,y+.01)-.212+.036*Math.sin(y*21+z*11),
     Math.hypot((z+.51)*.73,y-.48)-.258+.04*Math.sin(z*19+x*8),
     Math.hypot(z-.60,y-.32)-.244+.046*Math.cos(z*14+y*13),.87+z+.08*Math.sin(y*13+x*7)));
   ball(white,0,1.32,.704,.399,.436,.434);
   g.add(cylP(1,1,32),paint(0x763e24),[0,1.398,.807],[.466,.129,.48],[.777,0,0]);
   ball(gold,0,1.074,1.168,.066);
   g.add(cylP(.55,1,18),paint(gold),[0,.934,1.168],[.125,.209,.125]);
   ball(gold,0,.829,1.168,.15,.037,.15);ball(0xb56a18,0,.79,1.168,.05);
   strip(.489,1.03,-.49)
  }else if(hen){
   ball(white,0,.953,0,.631,.61,.815);
   ball(gold,0,.371,0,.264,.184,.379)
  }else{
   ball(coat,0,1.055,0,.614,.613,.967);
   if(wool){
    for(let i=-2;i<=2;i++)for(let j=0;j<8;j++){
     if(far&&(j+i)%2)continue;
     const a=(j+.18*i)*Math.PI/4,r=.442-.048*i*i;
     ball(coat,r*Math.cos(a),1.112+r*Math.sin(a),i*.326,.307,.302,.317)
    }
    strip(.714,1.073,-.30)
   }else strip(.575,1.001,-.337)
  }
 });
 if(hen)part('neck','body',[0,1.27,.414],()=>ball(white,0,0,0,.398,.424,.391));
 part('head','body',[0,headY,headZ],()=>{
  if(cow){
   spotted(fine,[0,.059,.148],[.448,.43,.454],(x,y,z)=>Math.max(.126-x+.047*Math.sin(y*14+z*4),-.088-y+.058*Math.cos(z*17),z-.37+.046*Math.cos(y*12)));
   for(const s of both)tube(cream,[[s*.206,.374,.072],[s*.266,.509,.056],[s*.204,.661,.085]],[.103,.078,.012])
  }else if(hen){
   ball(white,0,0,0,.413,.426,.408);
   for(let i=-1;i<=1;i++)ball(red,0,.385-.055*i*i,i*.188,.103,.198,.163,-.38);
   for(const s of both)ball(red,s*.076,-.292,.363,.092,.182,.097);
   tube(gold,[[0,.015,.32],[0,.016,.466],[0,-.028,.688]],[.14,.133,.008]);
   ball(0xe69210,0,-.087,.462,.134,.055,.142)
  }else{
   ball(skin,0,0,.118,.486,.491,.521);
   if(wool){
    ball(face,0,-.134,.441,.376,.279,.332);
    for(let j=-2;j<=2;j++)ball(coat,j*.168,.426-.033*j*j,.21,.187,.178,.206);
    for(const s of both)ball(ink,s*.112,-.086,.735,.035,.026,.036)
   }
  }
  if(pig||cow){
   if(pig)ball(rose,0,-.111,.48,.291,.257,.211);
   const z=cow?.553:.684;
   ball(pig?pink:rose,0,-.098,z,cow?.392:.246,cow?.269:.228,cow?.28:.133);
   for(const s of both)ball(0x9e414c,s*.116,cow?-.011:-.072,cow?.803:.794,.048,.066,.034,.38)
  }
  if(!hen&&!far){
   const y=cow?-.205:pig?-.277:-.261;
   const arc=[];
   for(let i=-6;i<=6;i++){
    const t=i/6,x=t*(pig?.293:.266),v=y-.036+.079*t*t;
    const r=Math.sqrt(Math.max(0,1-(x/(pig?.486:cow?.392:.376))**2-((v+(pig?0:cow?.098:.134))/(pig?.491:cow?.269:.279))**2));
    arc.push([x,v,(pig?.118:cow?.553:.441)+r*(pig?.521:cow?.28:.332)+.002])
   }
   tube(pig?0xa44850:ink,arc,.009)
  }
 });
 for(const s of both){
  if(!hen)part('ear'+s,'head',[s*.335,pig?.351:.194,.02],()=>{
   const p=pig?[.083,.137,.031,.124,.212,.117]:[.178,wool?-.128:.034,0,.237,.115,.097];
   const rot=[0,0,s*(pig?-.28:wool?-.55:.31)];
   g.add(SPH,paint(pig?rose:wool?face:ink),[s*p[0],p[1],p[2]],p.slice(3),rot);
   g.add(SPHM,paint(pig?pink:wool?ink:rose),[s*p[0],p[1],p[2]+.046],p.slice(3).map(v=>v*.705),rot)
  });
  const ex=hen?.352:cow?.374:.414,ey=hen?.062:cow?.184:.135,ez=hen?.197:cow?.346:.343;
  part('eye'+s,'head',[s*ex,ey,ez],()=>{
   ball(0x080710,0,0,0,.083,.092,.083);
   ball(0xffffff,s*.065,.048,.038,.024)
  });
  if(hen)part('wing'+s,'body',[s*.486,1.145,.192],()=>{
   g.add(far?SPHL:fine,paint(white),[s*.076,-.162,-.216],[.195,.342,.51],[-.2,0,0]);
   g.add(zarm(.069,.074,.382,{m:8,n:12}),paint(cyan),[s*.262,-.154,-.209])
  });
  for(const end of hen?[0]:[-1,1]){
   const y=hen?.583:cow?.723:wool?.681:.591,w=hen?.159:cow?.203:.216;
   const leg=hen?white:wool?coat:skin,foot=hen?gold:pig?cream:ink;
   part('leg'+s+','+end,'body',[s*(hen?.236:cow?.347:.349),y,end*(cow?.574:.47)],()=>{
    const h=y*.52;
    // Rounded cap, straight barrel, bevel and a narrow recessed hinge.
    const rings=[[-h+.008,.89],[-h+.019,.967],[-h+.055,.984],[-.017,1],[.066,.944],[.126,.746],[.176,.448],[.194,.11]];
    g.add(loftP(rings.map(([v,r])=>[v,0,0,w*r,w*r,2.14]),far?9:20,true),paint(leg),Z3,O3,[-Math.PI/2,0,0]);
    g.add(CYL,paint(hen?gold:wool?face:pig?pink:0x997969),[0,-h,0],[w*.855,.049,w*.855])
   });
   part('foot'+s+','+end,'leg'+s+','+end,[0,-y*.52,0],()=>{
    const h=y*.48;
    const lower=hen?gold:wool?face:leg;
    ball(lower,0,-.037,0,w*.84,.091,w*.84);
    g.add(cylP(.91,.94,far?8:20),paint(lower),[0,-h*.306,0],[w,.564*h,w]);
    if(hen)for(const j of [-1,0,1])ball(gold,j*.114,-h+.105,.128,.096,.107,.22-.043*Math.abs(j));
    else{
     const rings=[[0,.96],[.023,1.055],[.059,1.055],[.167,1.015],[.184,.995],[.194,.957]];
     g.add(loftP(rings.map(([v,r])=>[v-h,0,-.015,w*r,w*r*1.12,2.53]),far?9:20,true),paint(foot),Z3,O3,[-Math.PI/2,0,0])
    }
   })
  }
 }
 part('tail','body',[0,hen?1.037:1.295,hen?-.533:-.783],()=>{
  if(hen)for(let i=-1;i<=1;i++)ball(white,i*.144,.183-.094*Math.abs(i),-.182,.147,.364,.161,-.617);
  else if(pig){
   const pts=[[0,-.047,0]];
   for(let j=0;j<=19;j++){const a=j*.4,r=.163-j*.006;pts.push([0,.103-r*Math.cos(a),-.268+r*Math.sin(a)])}
   tube(rose,pts,.042)
  }else if(wool)ball(coat,0,-.045,-.102,.193,.212,.186);
  else{
   tube(white,[[0,0,0],[0,-.215,-.266],[0,-.603,-.314]],.05);
   ball(ink,0,-.665,-.321,.119,.196,.117)
  }
 });
 return parts
}
function farmRig(id,studio=false){
 if(!farmTypes.has(id)){
  const parts=farmShape(id,false);
  if(!R3)for(const p of parts)p.mesh=meshOf(p.g);
  farmTypes.set(id,{parts,actors:[]})
 }
 const type=farmTypes.get(id),root=addRoot(node()),a={id,root,joints:[],phase:0};
 const scale={cow:1,pig:.565,sheep:.655,hen:.345}[id];
 root.s=[scale,scale,scale];
 for(const {name,parent,p,mesh} of type.parts){
  a[name]=kid(a[parent],mesh,p.slice());a.joints.push(a[name])
 }
 a.restY=a.head.p[1];a.restZ=a.head.p[2];
 if(studio)type.review=a;else type.actors.push(a);
 return a
}
// One joint palette per species and LOD. Shadow passes use the same pose.
function farmRenderer(TH,scene,geo12,plastic){
 const frustum=new TH.Frustum(),vp=new TH.Matrix4(),sphere=new TH.Sphere(),unit=new TH.Matrix4();
 function batch(type,parts,near){
  const count=type.actors.length+1,stride=parts.length;
  const pose=new Float32Array(count*stride*16),data=new Float32Array(parts.reduce((n,p)=>n+p.g.a.length,0));
  let offset=0;
  parts.forEach(({g,spots},i)=>{
   data.set(g.a,offset);
   for(let j=0;j<g.a.length;j+=FL){
    data[offset+j+10]=i;
    if(j>=spots)data[offset+j+11]=1
   }
   offset+=g.a.length
  });
  const material=plastic.clone(),depth=new TH.MeshDepthMaterial({depthPacking:TH.RGBADepthPacking});
  material.defaultAttributeValues=plastic.defaultAttributeValues;
  for(const mat of [material,depth]){
   mat.customProgramCacheKey=()=>'farm-'+count+'-'+stride;
   mat.onBeforeCompile=sh=>{
    if(mat===material)plastic.onBeforeCompile(sh);
    sh.uniforms.farmPose={value:pose};
    sh.vertexShader='attribute vec2 aUv;uniform mat4 farmPose['+count*stride+'];varying float vHide;\n'+sh.vertexShader
     .replace('void main() {','void main() { vHide=aUv.y;mat4 joint=farmPose[gl_InstanceID*'+stride+'+int(aUv.x)];')
     .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(mat3(joint)*objectNormal);')
     .replace('#include <begin_vertex>','vec3 transformed=(joint*vec4(position,1.)).xyz;');
    if(mat===material)sh.fragmentShader='varying float vHide;\n'+sh.fragmentShader.replace('diffuseColor.rgb*=vToy.rgb',
     'float aaHide=max(.001,fwidth(vHide)*.6);diffuseColor.rgb*=mix(vec3(.019,.016,.023),vToy.rgb,smoothstep(-aaHide,aaHide,vHide))')
   }
  }
  const mesh=new TH.InstancedMesh(geo12(data),material,count);
  mesh.customDepthMaterial=depth;mesh.frustumCulled=false;mesh.castShadow=near;mesh.receiveShadow=true;
  for(let i=0;i<count;i++)mesh.setMatrixAt(i,unit);
  scene.add(mesh);
  return actors=>{
   mesh.visible=!!actors.length;mesh.count=actors.length;
   actors.forEach((a,i)=>a.joints.forEach((j,k)=>pose.set(j.W,16*(i*stride+k))))
  }
 }
 return camera=>{
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const [id,type] of farmTypes){
   const near=[],far=[];
   if(!SPACE.on)for(const a of type.actors){
    if(!a.root.vis)continue;
    const s=a.root.s[0];sphere.center.fromArray(a.root.p);sphere.center.y+=s;sphere.radius=2.2*s;
    if(!frustum.intersectsSphere(sphere))continue;
    const d=sphere.center.distanceTo(camera.position);
    if(d<155*s+28)(d<(S.gfx==='low'?10:18)*s?near:far).push(a)
   }
   if(type.review&&ROOTS.includes(type.review.root))near.push(type.review);
   if(near.length&&!type.close)type.close=batch(type,type.parts,true);
   if(far.length&&!type.distant)type.distant=batch(type,farmShape(id,true),false);
   if(type.close)type.close(near);
   if(type.distant)type.distant(far)
  }
 }
}
function poseFarm(a,t,speed,dt,hop=0){
 const pig=a.id==='pig',hen=a.id==='hen',cow=a.id==='cow',sheep=a.id==='sheep';
 const stride=hen?13:pig?9:cow?4.8:6.2;
 a.phase+=dt*stride*speed;
 // Ease out of grazing and snuffling before taking a full stride.
 a.walk=lerp(a.walk||0,Math.min(1,speed),Math.min(1,dt*8));
 const walk=a.walk,idle=1-walk;
 const dip=Math.max(0,Math.sin(t*(hen?4.7:pig?2.1:.83)-.8));
 const down=idle*(sheep?1.05*Math.min(1,dip*3):hen?1.15*dip**3:pig?.57*dip:.22*dip);
 a.body.p[1]=.031*walk*Math.abs(Math.sin(a.phase))+hop;
 if(hen)a.neck.p[1]=1.27-.47*down;
 a.head.p[1]=a.restY-down*(hen?.84:sheep?.69:.72)+.021*Math.sin(t*3);
 a.head.p[2]=a.restZ+down*(hen?.32:.19);
 a.head.r[0]=down+.049*Math.sin(t*2)+walk*.061*Math.sin(a.phase*2);
 a.head.r[1]=.115*Math.sin(t*1.74)-idle*(hen?.13:.287)*Math.cos(t*.91);
 a.tail.r[1]=Math.sin(t*(pig?5:2.75))*(cow?.71:.32);
 a.tail.r[0]=.13*Math.sin(t*3.4);
 for(const s of [-1,1]){
  a['eye'+s].s[1]=1-.94*Math.max(0,Math.cos(t*1.81+1.7))**180;
  if(hen)a['wing'+s].r[2]=s*(.045+hop*(1.4+1.15*Math.sin(t*34)));
  else{
   a['ear'+s].r[1]=s*(pig?.82:sheep?1.12:.91);
   a['ear'+s].r[2]=s*.39*Math.sin(26*t)*Math.max(0,Math.sin(2*t+s))**12
  }
  for(const end of hen?[0]:[-1,1]){
   const k=s+','+end,phase=a.phase+(s<0?Math.PI:0)+(end<0?(cow?2.22:sheep?2.78:Math.PI):0);
   a['leg'+k].r[0]=walk*Math.sin(phase)*(hen?.59:pig?.42:.34);
   a['foot'+k].r[0]=walk*Math.max(0,Math.cos(phase))*(hen?.86:.47)
  }
 }
}
function stepFlock(dt){
 for(const c of flock){
  const {a,x0,z0,w,d}=c,hen=a.id==='hen',pig=a.id==='pig';
  c.wait-=dt;
  if(c.wait<=0){
   c.move=!c.move;c.wait=(c.move?2:1)+farmRandom()*(hen?1.6:3.8);
   c.tx=x0+w*farmRandom();c.tz=z0+d*farmRandom();
   if(c.move&&hen&&farmRandom()<.55)c.hop=.45
  }
  const dx=c.tx-c.x,dz=c.tz-c.z,len=Math.hypot(dx,dz),move=c.move&&len>.12;
  if(move){
   const k=Math.min(1,dt*(hen?.97:pig?.65:.53)/len);
   c.x+=dx*k;c.z+=dz*k;
   a.root.r[1]=angLerp(a.root.r[1],Math.atan2(dx,dz),Math.min(1,dt*7))
  }
  // Keep the small animals apart without changing cow navigation or solids.
  for(const other of flock){
   if(other===c||a.id!==other.a.id)continue;
   const dx=c.x-other.x,dz=c.z-other.z,distance=Math.hypot(dx,dz);
   const gap=(hen?.61:pig?1.19:1.45)-distance;
   if(gap>0&&distance>.001){
    const push=Math.min(gap,dt*1.45)/distance;
    c.x=clamp(c.x+dx*push,x0,x0+w);c.z=clamp(c.z+dz*push,z0,z0+d)
   }
  }
  c.hop=Math.max(0,c.hop-dt);
  a.root.p=[c.x,H(c.x,c.z),c.z];
  poseFarm(a,time+c.offset,move?1:0,dt,.66*Math.sin(c.hop*Math.PI/.45))
 }
}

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
 // Low leaves share the static field chunks. Keep the original bed footprint.
 if(SBART&&R3)for(let i=0;i<14;i++){
  const x=130+6*i,z=122+1.1*hsh(i,4);
  if(Math.abs(x-168)>5)plant(9,x,H(x,z),z,1.18,i)
 }
 // Keep the original ten beds. Short strips follow the sampled slope
 // instead of carrying the midpoint height across the whole field.
 for(let r=0;r<10;r++){
  const z=56+r*3.4;
  if(!SBART||!R3){
   for(let x=118;x<160;x+=6){
    const y=H(x+3,z);
    W.add(BOX,col(r%2?0x518a36:0xb37d30),[x+3,y+.45,z],[6.1,.9,1.6],0,{t:T.leaf,r:1.5});
    if(SBART)for(let i=1;i<6;i+=2){
     const k=hsh(x+i,z);
     W.add(OCT,col(r%2?0x8cca3e:0xffc34a,.37),[x+i,y+.87,z+k*.48-.24],[1,.28+k*.39,.72],[0,k,.13])
    }
   }
   W.add(BOX,col(0xad6043),[139,H(139,z+1.7)+.1,z+1.7],[42,.2,1.8],0,{t:T.dirt,r:2});
   continue
  }
  const edge=(x,side)=>{
   const v=z+1.7+side*(.84+.16*hsh(x,z+side));
   return [x,H(x,v)+.036,v]
  };
  const uv=p=>[p[0]/4,p[2]/4],soil=col(0xad6043,.14);
  let a=edge(118,-1),b=edge(118,1);
  for(let x=119;x<=160;x++){
   const c=edge(x,-1),d=edge(x,1);
   W.tri(a,b,c,soil,[uv(a),uv(b),uv(c)],T.dirt);
   W.tri(c,b,d,soil,[uv(c),uv(b),uv(d)],T.dirt);
   a=c;b=d
  }
  for(let x=119;x<160;x+=2){
   const k=hsh(x,z),v=z+.38*(k-.5);
   plant(10+r%2,x,H(x,v),v,.87+.28*k,k*6.28)
  }
 }
 for(const[x,z]of [[150,110],[154,113],[146,114],[196,106]]){const y=H(x,z);W.add(CYL20,col(0xe0c068),[x,y+.9,z],[1.1,1.6,1.1],[0,0,Math.PI/2],{t:T.leaf,r:1.2})}
 // Reuse the pasture rails for the pig pen beside the barn.
 rail(177,110,187,110);rail(187,110,187,119);rail(187,119,177,119);rail(177,119,177,110);
 for(let i=0;i<5;i++){
  const x=140+i*14,z=136+(i%2)*18,a=farmRig('cow'),n=a.root;
  n.p=[x,H(x,z),z];COWS.push({x,z,tx:x,tz:z,yaw:R()*6,n,a,wait:R()*4,moo:0})
 }
 for(const [id,count,x0,z0,w,d] of [['pig',3,178,111,8,7],['sheep',4,172,126,13,7],['hen',6,161,112,13,9]]){
  for(let i=0;i<count;i++){
   const a=farmRig(id),x=x0+(i+.5)*w/count,z=z0+(.23+.49*(i%2))*d;
   a.root.p=[x,H(x,z),z];a.root.r[1]=i*2.4;
   flock.push({a,x,z,x0,z0,w,d,tx:x,tz:z,offset:i*1.73,wait:1+i*.85,move:false,hop:0})
  }
 }
 // gas station
 const gx=146,gz=-27,gy=H(gx,gz);grp(gx,gz,13,'station');W.add(BOX,col(0xcfcac0),[gx,gy-.4,gz],[30,1.2,26],0,{t:T.concrete,r:4});W.add(BOX,col(0x8f8b84),[gx-8,gy+.25,gz+13.5],[8,.2,3],0,{t:T.concrete,r:3});
 W.add(RB(16,.8,11,.25),col(0xf4f4f4),[gx-2,gy+6,gz+2]);W.add(BOX,col(0xd62828),[gx-2,gy+5.9,gz+2],[16.1,.4,11.1]);
 for(const[x,z]of [[-8,-2],[4,-2],[-8,6],[4,6]]){W.add(CYL20,col(0xd8dde2),[gx+x,gy+3,gz+z],[.3,6,.3],0,{t:T.metal,r:1});addSolid({x:gx+x,z:gz+z,r:.5,top:gy+6.2,plane:false})}
 for(const x of [-5,1]){W.add(BOX,col(0xbfbab0),[gx+x,gy+.4,gz+2],[1.6,.4,7],0,{t:T.concrete,r:2});for(const z of [-.5,4.5]){W.add(RB(.9,1.7,.7,.15),col(0xd62828),[gx+x,gy+1.4,gz+z]);W.add(BOX,col(0x2b2f36),[gx+x,gy+1.8,gz+z+.36],[.5,.35,.02]);
  addSolid({x:gx+x,z:gz+z,r:.7,top:gy+2.3,plane:false})}}
 building(gx+6,gz-9,14,7,5,0xf2d06b,gy,T.plaster);
 W.add(CYL7,col(0x6b7078),[gx-12,gy+5,gz+11],[.25,10,.25]);W.add(RB(4,2.6,.5,.2),col(0xffffff),[gx-12,gy+10,gz+11]);W.add(BOX,col(0xd62828,.4),[gx-12,gy+10,gz+11.27],[3.4,1.9,.04]);ungrp();
})();
const shrubLeaf=sphP(6,3),leafCluster=sphP(6,4);
// A curved petal with a broad end. Six perimeter points, twelve triangles.
// Build only once per instanced plant prototype.
const petalShape=(()=>{
 const p=[],n=[],edge=[[1,0],[.57,.94],[-.35,.83],[-1,0],[-.35,-.83],[.57,-.94]];
 for(let i=0;i<6;i++){
  const [x,z]=edge[i],[u,v]=edge[(i+1)%6];
  const A=[x,.24*x*x,z],B=[u,.24*u*u,v];
  const na=nrm([x,.54,z]),nb=nrm([u,.54,v]);
  pushT(p,n,[[0,1,0],B,A],[[0,1,0],nb,na]);
  pushT(p,n,[[0,-.55,0],A,B],[[0,-1,0],na,nb])
 }
 return {p,n}
})();
function floweringShrub(g,id,small=false){
 const bush=id<7,tulip=id===9,white=id===5||id===7;
 const petal=white?0xfff4df:tulip?0xffc634:0xff559b;
 const count=bush&&!small?6:4;
 if(bush)g.add(leafCluster,col(0),[0,.72,0],[.86,.59,.84],0,{f:leafShade([.29,.72,.22],1)});
 for(let i=0;i<count;i++){
  const a=small?i*Math.PI/2:i*2.4,r=bush?.61:i===0?0:.48,x=r*Math.cos(a),z=r*Math.sin(a);
  const y=.44+.13*Math.sin(i);
  if(bush){
   g.add(leafCluster,col(0),[x,y,z],[.68,.46,.65],[0,a,.2],{f:leafShade([.23,.64,.21],i%3)});
   g.add(leafCluster,col(0),[x*.85,y+.38,z*.85],[.55,.32,.53],[0,a,.16],{f:leafShade([.37,.78,.23],i%3)})
  }else{
   for(const side of [-1,1])g.add(petalShape,col(0x64a435),[x*1.1,.21,z*1.1],[.44,.095,.19],[0,-a+side*.64,.51])
  }
  const h=bush?y+.665:i===0?1.04:.68+.13*Math.sin(a);
  if(!bush)g.add(CYL7,col(0x529648),[x,h/2,z],[.032,h,.032]);
  const cx=bush?x*1.19:x,cz=bush?z*1.19:z;
  const petals=tulip?4:white&&!small?6:5;
  for(let j=0;j<petals;j++){
   const b=j*Math.PI*2/petals+a,reach=tulip?.095:bush?.116:.158;
   g.add(petalShape,col(petal,tulip?.59:.22),[cx+reach*Math.cos(b),h,cz+reach*Math.sin(b)],
    tulip?[.21,.085,.115]:bush?[.142,.065,.094]:[.181,.072,.127],[0,-b,tulip?1.18:.27])}
  g.add(petalShape,col(0xffb435,.47),[cx,h+.051,cz],[.104,.066,.1])}
}
// --- bushes and flowers along the roads ---
const FLW=[0xff5d8f,0xffd166,0xffffff,0x8b5cf6,0xff8a1f];
for(let i=0;i<340;i++){const r=ROADS[(R()*ROADS.length)|0],t=R(),x0=lerp(r[0][0],r[1][0],t),z0=lerp(r[0][1],r[1][1],t),dx=r[1][0]-r[0][0],dz=r[1][1]-r[0][1],L=Math.hypot(dx,dz)||1,side=R()<.5?-1:1,off=7+R()*12;
 const x=x0-dz/L*off*side,z=z0+dx/L*off*side,h=H(x,z);if(dist2(x,z,ZC[0],ZC[1])<140||h<2.4||h>40||inTown(x,z)||inZone(x,z,2)||Math.abs(z-170)<20&&Math.abs(x)<125)continue;
 if(R()<.55){const s=.7+R()*.7,c=col(R()<.5?0x3f8f3c:0x4f9e46);if(R3&&SBART){const a=R()*3;R();/* preserve the seeded layout */plant(5+i%2,x,h,z,s,a);continue}
 W.add(SPHL,c,[x,h+.6*s,z],[1.3*s,1*s,1.2*s],[0,R()*3,0],{t:T.leaf,r:1.5});W.add(SPHL,c,[x+.8*s,h+.5*s,z+.3],[.9*s,.8*s,.9*s],[0,R()*3,0],{t:T.leaf,r:1.5})}
 else{const fc=FLW[(R()*FLW.length)|0];if(R3&&SBART){plant(7+i%3,x,h,z,1,i);continue}W.add(CYL7,col(0x4f9e46),[x,h+.05,z],[1.2,.1,1.2],0,{t:T.leaf,r:1});for(let k=0;k<6;k++){const a=k*1.1,rr=.3+k*.12;W.add(SPHL,col(fc),[x+Math.cos(a)*rr,h+.3,z+Math.sin(a)*rr],[.22,.18,.22])}}}
for(const[bx,bz]of [[25,-25]])for(let k=0;k<10;k++){const a=k/10*Math.PI*2,x=bx+Math.cos(a)*15.5,z=bz+Math.sin(a)*15.5;if(Math.abs(Math.cos(a))<.15||Math.abs(Math.sin(a))<.15)continue;
 if(R3&&SBART){plant(5+k%2,x,WALK,z,1.05,a);continue}
 W.add(SPHL,col(0x3f8f3c),[x,WALK+.7,z],[1.2,.9,1.2],0,{t:T.leaf,r:1.5})}

const BEACONS={t1:[0,44],t2:[75,100],t3:[0,145],t4:[-70,185],t5:[0,360],f1:[50,25],k1:[-100,-62],m1:[75,-50],m2:[70,185],m3:[-702,100],m4:[-345,0],m5:[-205,8],m6:[100,40],m7:[25,2],m8:[-832,160],m9:[150,350],m10:[30,150],m11:[-20,185],m12:[-100,-30],m13:[0,262],m14:[-50,0],m15:[160,0],m16:[245,-245],m17:[290,250],m18:[330,215],m19:[100,185],m20:[-215,12]};
let tries=0;while(trees.length<380&&tries<14000){tries++;const x=(R()*2-1)*430,z=(R()*2-1)*430,h=H(x,z);
 if(h<2.4||h>50||Math.abs(x)<126&&Math.abs(z)<126)continue;if(Math.abs(z-170)<24&&Math.abs(x)<128)continue;if(nearRoad(x,z,8))continue;
 if(SPOTS.some(s=>dist2(s.x,s.z,x,z)<6))continue;if(windmills.some(w=>dist2(w.x,w.z,x,z)<9))continue;if(Object.values(BEACONS).some(b=>dist2(b[0],b[1],x,z)<10))continue;
if(dist2(x,z,-175,-225)<8||inZone(x,z,8)||dist2(x,z,ZC[0],ZC[1])<150||Math.abs(x-STAD[0])<54&&Math.abs(z-STAD[1])<78)continue;tree(x,z,.8+R()*.65,R()<.4?1+((R()*3)|0):0)}
// ===================== V6 WORLD: zoo, bear island, tiger island, base rooms =====================
const ENCL=[],ROOMS=[];
(()=>{const P6={t:SBART?T.dirt:T.walk,r:2},CON={t:T.concrete,r:3},WD={t:T.wood,r:1};
 const zy=6;
 // Shore clusters stay outside the build pads and leave the piers open.
 if(SBART){
  const coasts=[[...BEAR,71],[...TIGER,71],[...ISLET,43],[...SHOP,126],
   ...PLOTS.map(p=>[p.x,p.z,61]),[...HQ,195]];
  for(const [cx,cz,outer] of coasts){
   for(let i=0;i<10;i++){
    const a=.27+i*Math.PI/5+.38*hsh(cx,i),dx=Math.cos(a),dz=Math.sin(a);
    if((cx===HQ[0]&&dx>0&&Math.abs(dz)<.15)||(cx===SHOP[0]&&dz>0&&Math.abs(dx)<.17))continue;
    let r=outer;
    while(r>outer*.65&&H(cx+r*dx,cz+r*dz)<1.38)r-=.5;
    const x=cx+r*dx,z=cz+r*dz,y=H(x,z);
    if(y<1||y>2.6)continue;
    const size=.53+1.24*hsh(cz,i);
    for(let j=0;j<3;j++){
     const u=x+j*dz*size,v=z-j*dx*size,k=size*(j===0?1:j===1?.49:.28);
     W.add(crag,col([0x71528e,0x9e76b8,0x504176][j]),[u,H(u,v)+.14*k,v],[1.16*k,.76*k,k],[.1,a,.13])
    }
    if(i%2===0)W.add(OCT,col(0x78ab39,.39),[x,y+size*.76,z],[size*.71,size*.22,size*.52],[0,a,0]);
    if(R3&&cx!==HQ[0]&&i%2===0){
     const u=x-4*dx,v=z-4*dz;
     plant(6,u,H(u,v),v,1.22,a);
     if(cx===ISLET[0]||cx===TIGER[0])plant(4,u,H(u,v),v,1.15,a)
    }
   }
  }
 }
 // A warm path on the level peninsula, from the gate to the plaza.
 if(SBART)W.add(BOX,col(0xb77958,.16),[ZC[0]-46,zy+.035,ZC[1]+46],[8,.06,65],[0,-Math.PI/4,0],{t:T.dirt,r:[2,12]});
 // Keep a clear corridor through the gate and down the bridge.
 if(SBART&&R3){
  for(let i=0;i<7;i++)for(const side of [-1,1]){
   const t=212+i*7,x=t+side*9,z=-t+side*9;
   plant(i%3?6:1,x,H(x,z),z,i%3?1.52:.86,i);
   plant(9,x+2,H(x+2,z),z,1.22,i)
  }
  for(let i=0;i<48;i++){
   if(i%6===0)continue;
   const a=i*Math.PI/24,x=ZC[0]+32*Math.cos(a),z=ZC[1]+32*Math.sin(a);
   plant(i%3?5:6,x,6.2,z,1.32,a)
  }
 }
 // plaza + ring path + spokes
 W.add(CYL20,col(0xaf654a),[ZC[0],zy+.1,ZC[1]],[34,.2,34],0,CON);W.add(CYL20,col(0xd59869),[ZC[0],zy+.16,ZC[1]],[26,.2,26],0,P6);
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2,a2=(i+1)/48*Math.PI*2,r=96,x=ZC[0]+Math.cos((a+a2)/2)*r,z=ZC[1]+Math.sin((a+a2)/2)*r;W.add(BOX,col(0xaf654a),[x,zy+.1,z],[2*r*Math.sin(Math.PI/48)+.4,.2,7],[0,-(a+a2)/2+Math.PI/2,0],P6)}
 const ENTR=3*Math.PI/4;// toward the town
 const KINDS=['lion','elephant','giraffe','zebra','penguin','monkey','hippo'];const NAMES={lion:'Lions',elephant:'Elephants',giraffe:'Giraffes',zebra:'Zebras',penguin:'Penguins',monkey:'Monkeys',hippo:'Hippos'};
 const SC={lion:0xd9a441,elephant:0x8a8f96,giraffe:0xe0a030,zebra:0x2b2f36,penguin:0x1d4ed8,monkey:0x8a5a33,hippo:0x8b5cf6};
 for(let k=0;k<7;k++){const a=ENTR+(k+1)*Math.PI*2/8,cx=ZC[0]+Math.cos(a)*62,cz=ZC[1]+Math.sin(a)*62,kind=KINDS[k],yaw=Math.atan2(ZC[0]-cx,ZC[1]-cz);
  // spoke path from plaza
  const sx=ZC[0]+Math.cos(a)*36,sz=ZC[1]+Math.sin(a)*36;W.add(BOX,col(0xaf654a),[(sx+ZC[0]+Math.cos(a)*40)/2,zy+.08,(sz+ZC[1]+Math.sin(a)*40)/2],[6,.14,8],[0,-a+Math.PI/2,0],P6);
  // fence (square, 34 wide) around the enclosure
  const hw=17,c=Math.cos(yaw),sn=Math.sin(yaw),L=(lx,lz)=>[cx+lx*c+lz*sn,cz-lx*sn+lz*c];
  const fenceC=kind==='penguin'?0xc8e8ff:0x7a5230;
  for(const[ax,az,bx,bz]of [[-hw,-hw,hw,-hw],[hw,-hw,hw,hw],[hw,hw,-hw,hw],[-hw,hw,-hw,-hw]]){const n=8;for(let i=0;i<=n;i++){const t=i/n,[px,pz]=L(ax+(bx-ax)*t,az+(bz-az)*t);W.add(BOX,col(fenceC),[px,zy+1.1,pz],[.35,2.2,.35],[0,yaw,0],WD)}
   const[m1,m2]=L((ax+bx)/2,(az+bz)/2),len=Math.hypot(bx-ax,bz-az),ry=yaw+(Math.abs(bx-ax)>1?0:Math.PI/2);for(const hy of [.8,1.8])W.add(BOX,col(fenceC),[m1,zy+hy,m2],[len,.18,.18],[0,ry,0],WD)}
  // habitat props
  const H0=zy;
  if(kind==='lion'){for(const[lx,lz,s]of [[-6,-6,4],[-3,-9,2.5],[6,4,2]])W.add(crag,col(0x8969af),[...L(lx,lz).slice(0,1),H0+s*.4,L(lx,lz)[1]],[s*1.3,s*.8,s],[0,R()*3,0],CON);
   W.add(crag,col(0x654685),[L(-7,-7)[0],H0+3.2,L(-7,-7)[1]],[6,.8,4],[0,yaw+.4,.1],CON);W.add(CYL20,col(0xb96a48),[cx,H0+.1,cz],[15,.2,15],0,{t:T.dirt,r:3})}
  if(kind==='elephant'){W.add(CYL20,col(0x6b4a2a),[L(5,-5)[0],H0+.1,L(5,-5)[1]],[7,.2,7],0,{t:T.dirt,r:2});W.add(CYL20,col(0x276ead,.49),[L(5,-5)[0],H0+.22,L(5,-5)[1]],[5,.06,5])}
  if(kind==='giraffe'){for(const[lx,lz]of [[-8,-8],[8,-9],[-9,7]]){const[x,z]=L(lx,lz);W.add(CYL7,col(0x8a6a43),[x,H0+3,z],[.35,6,.35],0,WD);W.add(CYL20,col(0x5a9e3a),[x,H0+6.4,z],[3.2,.8,3.2],0,{t:T.leaf,r:2})}}
  if(kind==='zebra'){for(let i=0;i<6;i++){const[x,z]=L((R()-.5)*26,(R()-.5)*26);W.add(SPHL,col(0x8fbf5a),[x,H0+.3,z],[1,.5,1],0,{t:T.leaf,r:1})}}
  if(kind==='penguin'){W.add(BOX,col(0x358abb,.45),[cx,H0+.14,cz],[22,.2,14],[0,yaw,0]);for(const[lx,lz,s]of [[-10,8,3],[9,8,2.5],[0,11,2]]){const[x,z]=L(lx,lz);W.add(SPHM,col(0xf4f8fb),[x,H0+s*.4,z],[s*1.4,s,s],[0,R()*3,0])}}
  if(kind==='monkey'){for(const[lx,lz]of [[-7,-6],[7,-7],[0,6]]){const[x,z]=L(lx,lz);treeGeo(W,x,H0,z,1.1,2)}const[x,z]=L(5,5);W.add(BOX,col(0x8a5a33),[x,H0+3,z],[.3,6,.3],0,WD);W.add(BOX,col(0x8a5a33),[x-2,H0+3,z],[.3,6,.3],0,WD);W.add(BOX,col(0x8a5a33),[x-1,H0+5.8,z],[2.6,.3,.3],0,WD);W.add(CYL7,col(0xd9c38e),[x-1,H0+4.6,z],[.06,2.2,.06])}
  if(kind==='hippo'){W.add(CYL20,col(0x6b4a2a),[cx,H0+.1,cz],[11,.2,11],0,{t:T.dirt,r:2});W.add(CYL20,col(0x3352a3,.51),[cx,H0+.22,cz],[9,.06,9])}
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
 // Tiger Island uses the same faceted stone on the banks and in the jungle.
 function jungleRock(x,y,z,s,a,i){
  W.add(crag,col([0x79519c,0x553979,0x956abd][i%3]),[x,y+s*.19,z],[s*1.3,s*.83,s],[0,a,0]);
  if(i%3!==1)W.add(crownLeaf,col(0x64933a,.27),[x+.24*s*Math.cos(a),y+.87*s,z-.24*s*Math.sin(a)],
   [.78*s,.21*s,.61*s],[0,a,-.15])
 }
 // Trace actual shore crossings without changing the shoreline or collision grid.
 for(const [cx,cz] of [[-154,682],[-562,-446],LAKE]){
  const level=cx===BEAR[0]+8?bearPool:0;
  const jungle=SBART&&R3&&cx===TIGER[0]-14;
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a);
   let r=0;
   while(r<55&&H(cx+dx*r,cz+dz*r)<level)r+=.25;
   if(r<1||r>=55)continue;
   const x=cx+r*dx,z=cz+r*dz;
   if(jungle){
    if(i%3!==1){
     const u=x+.36*dx,v=z+.36*dz;
     jungleRock(u,H(u,v),v,.53+.41*hsh(i,45),a,i)
    }
    const u=x+dx*1.18,v=z+dz*1.18;
    plant(7+i%3,u,H(u,v),v,.65+.34*hsh(i,46),a)
   }else if(i%3!==1)W.add(crag,col(i%2?0x7755a1:0x534687),[x,H(x,z)+.12,z],[.8,.49,.66],[.15,a,.1]);
   if(SBART&&R3&&i%2===0){
    const rBush=jungle?2.6+hsh(i,52):1.35,u=x+dx*rBush,v=z+dz*rBush,h=H(u,v);
    if(h>level+.05&&h<level+2.8)plant(i%4===0?5:6,u,h,v,.73,a)
   }
   if(i%4===2){
    W.add(CYL7,col(0x483050),[x,level+.65,z],[.08,1.3,.08]);
    W.add(CYL7,col(0xffac48,.62),[x,level+1.33,z],[.175,.34,.175]);
    W.add(CONE7,col(0x462953),[x,level+1.65,z],[.36,.32,.36])}
   if(i%3===0||jungle&&i%4===1)for(const [offset,size] of [[1.12,.55],[1.99,.34]]){
    const inset=jungle?offset+.34:offset,u=x-inset*dx,v=z-inset*dz;
    if(H(u,v)<level-.05){
     W.add(CYL7,col(0x70b849,.42),[u,level+.038,v],[size,.05,size*.84],[0,a,0]);
     if(size>.5&&i%2===0){
      for(let j=0;j<6;j++){
       const b=j*Math.PI/3;
       W.add(petalShape,col(0xff89bb,.42),[u+.09*Math.cos(b),level+.134,v+.09*Math.sin(b)],[.146,.057,.086],[0,-b,.59])}
      W.add(OCT,col(0xffcb52,.55),[u,level+.16,v],[.072,.08,.072])}
    }}
  }
 }
 // ---- Bear island (Alaskan brown bears): pines, rocks, a salmon pond ----
 for(let i=0;i<46;i++){const a=R()*Math.PI*2,r=12+R()*46,x=BEAR[0]+Math.cos(a)*r,z=BEAR[1]+Math.sin(a)*r,h=H(x,z);if(h<1.5||dist2(x,z,BEAR[0]+8,BEAR[1]-6)<14)continue;tree(x,z,(.8+R()*.6)*(SBART?1.23:1),0)}
 for(let i=0;i<14;i++){const a=R()*Math.PI*2,r=8+R()*50,x=BEAR[0]+Math.cos(a)*r,z=BEAR[1]+Math.sin(a)*r,h=H(x,z);if(h<.5)continue;const s=1+R()*2.2,yaw=R()*3;
  if(bearPool&&dist2(x,z,-562,-446)<8)continue;
  W.add(crag,col([0x8761ac,0x564786,0xa884b9][i%3]),[x,h+s*.3,z],[s*1.3,s*.8,s],[0,yaw,0]);
  if(i%3)W.add(crownLeaf,col(0x669939,.38),[x,h+s*.95,z],[s*.88,s*.26,s*.69],[0,yaw,0])}
 sign(['Bear Island','Alaskan brown bears'],'#7c4a1e',BEAR[0]+52,H(BEAR[0]+52,BEAR[1]+30)+3,BEAR[1]+30,Math.PI*.35,7,3.5);
 // ---- Tiger island: jungle, rocks, a pool ----
 for(let i=0;i<50;i++){const a=R()*Math.PI*2,r=10+R()*48,x=TIGER[0]+Math.cos(a)*r,z=TIGER[1]+Math.sin(a)*r,h=H(x,z);if(h<1.5||dist2(x,z,TIGER[0]-14,TIGER[1]+12)<12)continue;
  const size=.9+R()*.6,kind=R()<.45?4:1+((R()*3)|0);
  tree(x,z,size,kind);
  if(SBART&&R3&&i%2===0){
   // Understory follows existing trees without consuming world RNG.
   for(let j=0;j<2;j++){
    const u=x+(1.5+j)*Math.cos(a+j),v=z+(1.5+j)*Math.sin(a+j);
    plant(j?7+i%3:5+(i/2)%2,u,H(u,v),v,j?1.14:size,a)
   }
  }
 }
 for(let i=0;i<10;i++){
  const a=R()*Math.PI*2,r=8+R()*45,x=TIGER[0]+Math.cos(a)*r,z=TIGER[1]+Math.sin(a)*r,h=H(x,z);
  if(h<.5)continue;
  const s=1+R()*2,yaw=R()*3;
  if(SBART&&R3)jungleRock(x,h,z,s,yaw,i);
  else W.add(crag,col(0x9169aa),[x,h+s*.3,z],[s*1.3,s*.8,s],[0,yaw,0],CON)
 }
 // Frame the far bank with staggered palms and broadleaf crowns.
 if(SBART&&R3)for(let i=0;i<9;i++){
  const a=3.05+i*.41,r=10+3*hsh(i,44),x=-154+r*Math.cos(a),z=682+r*Math.sin(a);
  plant(i%3===1?4:1,x,H(x,z),z,1.16+.48*hsh(i,47),a);
  const u=x-3*Math.cos(a),v=z-3*Math.sin(a);
  if(i%3!==1)plant(5+i%2,u,H(u,v),v,.79+.47*hsh(i,53),a)
 }
 sign(['Tiger Island'],'#c2410c',TIGER[0]+40,H(TIGER[0]+40,TIGER[1]-40)+3,TIGER[1]-40,Math.PI*.75,7,3);
 // Walkable room footprints. Fronts of the south buildings face +Z.
 for(const [id,name,cx] of HQ_SHOPS)ROOMS.push({id,name,cx,cz:181,y:4,fz:169,bz:193,w:34,d:24});
 for(const [id,name,cz] of [['missions','Mission Room',108],['office','Slipstream’s Office',132]])
  ROOMS.push({id,name,cx:-751,cz,y:5.54,fz:cz-10,bz:cz+10,w:34,d:20,tower:true});
 ROOMS.push({id:'pad',name:'Rocket Pad',cx:-850,cz:153,y:4,fz:153,bz:153,w:10,d:10},
  {id:'yard',name:'Training Yard',cx:-774,cz:54,y:4,fz:54,bz:54,w:16,d:16});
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
 // Rounded perimeter around the original tiers. Leave the north gate open.
 function fascia(x,z,a,w,gate){
  const panel=(c,y,h,d,offset=0,width=w,u=0)=>{
   const sn=Math.sin(a),cs=Math.cos(a);
   W.add(BOX,c,[cx+x+sn*offset+cs*u,y0+y,cz+z+cs*offset-sn*u],[width,h,d],[0,a,0])
  };
  panel(navy,7,14,2.3);panel(lilac,1.2,2.4,2.5);panel(iris,11.4,1.7,2.9);
  panel(lilac,15,1.75,3.1);panel(ice,13,.65,3.2,0,w*.92);
  panel(rose,10.6,.38,3);
  if(!gate){
   panel(honey,6.4,4,.23,1.16,w*.86);
   for(const i of [-1,0,1])panel(ink,6.4,4,.25,1.32,.21,w*i*.25);
   panel(lilac,6.1,12,3,0,.96,-w*.46);panel(rose,7.7,7,.26,1.58,.49,-w*.46)
  }
 }
 for(const s of [-1,1]){
  grp(cx+s*40,cz,56,'standTrim');
  for(let i=0;i<10;i++)fascia(s*41,-44.9+i*10.2,s*Math.PI/2,10.24);
  for(let i=0;i<6;i++){
   const a=(i+.5)*Math.PI/12;
   fascia(s*(29+12*Math.sin(a)),52+12*Math.cos(a),s*a,3.61)
  }
  ungrp()
 }
 grp(cx,cz+62,29,'standTrim');
 for(let i=-2;i<=2;i++)fascia(i*11.65,64,0,11.7,!i);
 W.add(CYL20,navy,[cx,y0+11,cz+65],[12,3,12],[Math.PI/2,0,0]);
 cityArch(cx,y0,cz+67,6.7,5.1);
 // Gold cougar mask with ears, cream muzzle and whiskers.
 const badge=(c,x,y,w,h,d,r=0)=>W.add(SPHM,c,[cx+x,y0+y,cz+67+d],[w,h,.48],[0,0,r]);
 for(const s of [-1,1])badge(honey,s*2.35,20.6,1.15,1.39,.05,s*-.46);
 badge(honey,0,18.8,3.3,2.87,.35);
 for(const s of [-1,1]){
  badge(ink,s*1.29,19.3,.81,.31,.8,s*.26);
  badge(cream,s*.73,17.78,1.16,.86,.77);
  for(const j of [-1,1])badge(cream,s*2.92,17.8+j*.32,1.35,.085,.89,s*j*.18)
 }
 badge(ink,0,18.35,.63,.36,1.12);ungrp();
 // press box over the west stands
 grp(cx-37,cz,16,'press');W.add(BOX,col(0xe8ecf0),[cx-37,y0+19,cz],[6,9,52],0,{t:T.panel,r:3});W.add(BOX,col(0x9fc6e8),[cx-33.9,y0+19.5,cz],[.2,3.2,48],0,{t:20,r:3});
 W.add(BOX,col(0x16306b),[cx-37,y0+23.8,cz],[7,.6,54],0,MET);for(const z of [-20,0,20])W.add(BOX,col(0xc0c7cf),[cx-37,y0+11,cz+z],[1.2,8,1.2],0,MET);
 addBox(cx-37,cz,6,52,y0+24.1,y0+14.4);ungrp();
 // scoreboard on the open north end, facing the field (and the mountain behind it)
 grp(cx,cz-55,14,'board');for(const u of [-1,1])W.add(BOX,col(0x3a3f47),[cx+u*10,y0+7,cz-55],[1.4,14,1.4],0,MET);
 W.add(BOX,col(0x111827),[cx,y0+17,cz-55.4],[28,10,1.2],0,MET);addBox(cx,cz-55.4,28,1.2,y0+22,y0+12);ungrp();
 // light towers on the four corners
 for(const[u,v]of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=cx+u*44,z=cz+v*58;grp(x,z,4,'lights');W.add(CYL7,col(0x9c8ad5,.52),[x,y0+20,z],[.85,40,.85],0,MET);
  W.add(BOX,iris,[x,y0+41,z],[7,4,1.2],[0,Math.atan2(-u,-v),0],MET);for(const face of [-1,1])for(const i of [-1,0,1])for(const j of [-1,1]){
   const yaw=Math.atan2(-u,-v);
   W.add(BOX,cream,[x+Math.cos(yaw)*i*2.1-u*face*.47,y0+41+j*.91,z-Math.sin(yaw)*i*2.1-v*face*.47],[1.87,1.58,.22],[0,yaw,0])
  }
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
const globe=addRoot(node(build(g=>g.add(sphP(56,36),null,Z3,[13,13,13],Z3,{f:(x,y,z)=>{const nz=Math.sin(x*3.1+1)*Math.sin(y*2.7)+Math.sin(z*3.7+2)*.8+Math.sin((x+z)*5)*.35;
 return Math.abs(y)>.9?ice:nz>-.1?col(0x47efff,.92):col(0x126ad5,.74)}}))));globe.p=[HQ[0],96,HQ[1]];globe.r[0]=.68;
const meridian=torP(.009,56,4);
kid(globe,build(g=>{
 for(let i=0;i<4;i++)g.add(meridian,ice,Z3,[13.03,13.03,13.03],[0,i*Math.PI/4,0]);
 for(const y of [-6.5,0,6.5]){
  const r=Math.sqrt(170-y*y);
  g.add(meridian,ice,[0,y,0],[r,r,r],[Math.PI/2,0,0])
 }
}));
const ringTex=canvasTex(2048,128,(x,w,h)=>{const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#413866');gr.addColorStop(1,'#111537');x.fillStyle=gr;x.fillRect(0,0,w,h);
 x.fillStyle='#40faff';x.fillRect(0,0,w,8);x.fillRect(0,h-8,w,8);x.fillStyle='#fff';x.font=`88px ${FONT}`;x.textBaseline='middle';x.textAlign='center';
 for(let i=0;i<2;i++){x.fillText('B.A.S Robotics',w*(i/2+.25),h/2+4);x.fillStyle='#58efff';x.fillText('★',w*(i/2+.49),h/2+2);x.fillStyle='#fff'}},true);
const ringPivot=addRoot(node());ringPivot.p=[HQ[0],96,HQ[1]];ringPivot.r=[.38,0,.03];
const ringSpin=kid(ringPivot,texMesh(a=>bandUV(a,20,7.4,96,1),ringTex));
kid(ringPivot,build(g=>{g.add(TORT,ice,[0,3.76,0],[20.1,20.1,20.1],[Math.PI/2,0,0]);g.add(TORT,ice,[0,-3.76,0],[20.1,20.1,20.1],[Math.PI/2,0,0])}));
function sign(lines,bg,x,y,z,yaw,w,h,fg){const t=signTex(lines,bg,fg);const m=texMesh(a=>{quadUV(a,w,h,0,.06,0);quadUV(a,w,h,0,.06,Math.PI)},t);const n=addRoot(node(m));n.p=[x,y,z];n.r=[0,yaw||0,0];return n}
// Pictograms drawn directly into the backlit wayfinding panels.
const hqLitSigns=new Set();
function hqSign(...options){
 const node=sign(...options);
 hqLitSigns.add(node.mesh.tex)
}
function hqBadge(id,x,y,z,color,size){
 const tex=canvasTex(256,256,(c,w,h)=>{
  c.fillStyle=color;c.beginPath();c.arc(128,128,123,0,Math.PI*2);c.fill();
  c.lineWidth=8;c.strokeStyle=c.fillStyle='#fff';c.stroke();c.lineCap=c.lineJoin='round';
  const dot=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  const line=(...p)=>{c.beginPath();for(let j=0;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);c.stroke()};
  if(id==='robots'){
   rrect(c,58,87,140,99,32);c.stroke();line(128,87,128,57);dot(128,52,10);
   for(const u of [-1,1]){dot(128+u*29,136,11);line(128+u*84,126,128+u*84,149)}
  }else if(id==='cars'){
   line(39,153,50,116,79,111,101,82,158,82,185,115,214,126,217,153,39,153);
   for(const u of [79,178])dot(u,157,20)
  }else if(id==='copters'){
   rrect(c,57,103,110,62,30);c.fill();line(113,110,113,81);line(48,80,178,80);
   line(146,128,207,112,211,91);line(82,157,82,182,155,182);line(139,158,139,182)
  }else if(id==='planes'){
   c.beginPath();for(const [u,v] of [[128,33],[142,61],[143,102],[218,150],[218,164],[141,143],[139,184],[163,205],[163,218],[128,210],[93,218],[93,205],[117,184],[115,143],[38,164],[38,150],[113,102],[114,61]])c.lineTo(u,v);c.fill()
  }else if(id==='boats'){
   line(43,126,208,126,177,166,75,166,43,126);line(83,125,98,93,147,93,170,124);line(126,91,126,63);
   line(50,187,90,179,130,187,170,179,202,185)
  }else if(id==='garage'){
   c.lineWidth=29;line(73,183,161,95);dot(163,93,38);c.fillStyle=color;dot(179,74,24);dot(74,182,6)
  }else if(id==='friends'){
   for(const s of [-1,0,1]){const u=128+s*54;dot(u,s?109:81,22);rrect(c,u-23,s?141:113,46,s?46:74,17);c.fill()}
  }else if(id==='kitchen'){
   for(const s of [-1,0,1])dot(128+s*39,s?110:88,36);
   c.fillRect(78,118,100,53);line(80,188,176,188)
  }else{c.fillRect(46,103,164,50);c.fillRect(103,46,50,164)}
 },true);
 hqLitSigns.add(tex);
 const n=addRoot(node(texMesh(a=>quadUV(a,size,size,0,.05,0),tex)));n.p=[x,y,z]
}
HQ_BAYS.forEach((x,i)=>{
 const id=['robots','cars','copters','planes','boats'][i],c=['#bf1737','#1852c5','#df9204','#7621be','#009e9a'][i];
 hqBadge(id,x,23,41.88,c,12);hqSign([id.toUpperCase()],c,x,11,8.86,0,13,4)
});
for(const [id,name,x,hex] of HQ_SHOPS){
 const c='#'+hex.toString(16);
 hqBadge(id,x,19.35,195.09,c,8.7);hqSign([name],c,x,13.7,196.94,0,14,3.65)
}
hqSign(['PAINT SHOP'],'#843fbb',HQ_PAINT[0],15.27,195.2,0,15,4);
hqSign(['MISSIONS'],'#008775',-740,13,108,Math.PI/2,12,4);
hqSign(['CEO OFFICE'],'#263d7d',-740,13,132,Math.PI/2,12,4);
sign(['UPGRADE','SHOP'],'#d62828',SHOP[0],22,SHOP[1]+3.4,0,30,15);
const plotSigns=PLOTS.map(p=>{const yaw=Math.atan2(-p.x,-p.z);return{p,x:p.x+Math.sin(yaw)*30,z:p.z+Math.cos(yaw)*30,yaw,n:null}});
const coinStatue=addRoot(node(build(g=>{g.add(CYL20,col(0xffc93c,.25),Z3,[5,1.2,5],[Math.PI/2,0,0]);g.add(CYL20,col(0xfff1b8,.4),[0,0,.62],[3,.05,3],[Math.PI/2,0,0]);g.add(CYL20,col(0xfff1b8,.4),[0,0,-.62],[3,.05,3],[Math.PI/2,0,0])})));
coinStatue.p=[SHOP[0]-40,13,SHOP[1]+40];
const pads=[];
function pad(x,z,y,r,kind,extra){const n=addRoot(node(build(g=>{g.add(TORF,col(kind==='shop'?0x2fb36a:kind==='paint'?0x8b5cf6:0xffc93c,.9),Z3,[r,r,r],[Math.PI/2,0,0])})));n.p=[x,y+.3,z];
 const p=Object.assign({x,z,y,r,kind,n,inside:false},extra||{});pads.push(p);return p}
pad(SHOP[0],SHOP[1]+14,4,8,'shop');pad(SHOP[0],SHOP[1]+146,0,8,'shop');pad(...HQ_PAINT,4,7,'paint');
// Robot Academy • the track and its checkpoints use the same centre line.
const academy=(()=>{
 const x=-642,z=176,r=13.5,half=Math.PI/2,tau=Math.PI*2;
 const navy=col(0x132957,.49),white=col(0xe4f4ff,.5),cyan=col(0x37faff,1),
 teal=col(0x007ca4,.55),amber=col(0xffb839,.89),yellow=col(0xffca27,.61),red=col(0xff304c,.61);
 function place(mesh,x,y,z,yaw=0){
  const n=addRoot(node(mesh));n.p=[x,y,z];n.r[1]=yaw;return n
 }
 const drum=cylP(1,1,56);
 place(build(g=>{
  const disk=(c,h,w,d)=>g.add(drum,c,[0,h,0],[w,d,w]);
  disk(white,.28,10,.6);disk(navy,4.4,9.5,7.8);
  for(let j=2;j<=22;j++){
   const a=j*tau/24;
   g.add(RB(2.15,4.3,.32,.15),amber,[9.42*Math.sin(a),4.4,9.42*Math.cos(a)],O3,[0,a,0])
  }
  for(const h of [1,7.45]){
   disk(white,h,9.86,.75);disk(cyan,h+.43,9.89,.17)
  }
  disk(teal,8.15,9.77,.46);disk(white,8.58,9.55,.55);disk(navy,9,8.65,.49);
  g.add(SPH,teal,[0,9,0],[8,2,8]);
  for(const s of [-1,1]){
   g.add(RB(1.1,8,2.8,.42),white,[s*4,4.1,9],O3);
   g.add(BOX,cyan,[s*4,4.4,10.42],[.24,6.5,.09]);
   g.add(RB(3.26,5.9,.44,.18),teal,[s*1.7,3.24,9.64],O3);
   g.add(BOX,cyan,[s*.21,3.35,9.89],[.12,4.76,.1])
  }
  g.add(RB(9.9,.66,4,.32),white,[0,6.75,10],O3);
  for(const [rad,c,d] of [[5,white,8.6],[4.56,navy,9]])g.add(CYL20,c,[0,8,d],[rad,.76,rad],[half,0,0]);
  g.add(RB(9.3,2,1,.48),navy,[0,6.9,10.84],O3);
  disk(white,11,1.2,1.6);disk(cyan,13,.32,4);g.add(SPH,cyan,[0,15,0],[.87,.87,.87])
 }),-678,4,150,half);
 solids.push({x:-678,z:150,r:9.63,top:16,plane:true});
 // A raised face badge looks east, over the starting pad.
 place(build(g=>{
  g.add(RB(5,2.9,.54,1),white,Z3,O3);
  g.add(RB(4.38,2.32,.57,.8),navy,[0,0,.09],O3);
  for(const s of [-1,1]){
   g.add(SPH,cyan,[s*.92,0,.4],[.33,.48,.16]);
   g.add(RB(.34,1.34,.45,.15),cyan,[s*2.8,0,0],O3)
  }
  g.add(CYL,white,[0,1.79,0],[.12,.86,.12]);g.add(SPH,cyan,[0,2.3,0],[.33,.33,.33])
 }),-668.29,13.67,150,half);
 hqSign(['ROBOT ACADEMY'],'#123763',-666.58,10.92,150,half,8.9,1.82);
 pad(-662,150,4.12,3.7,'academy');
 place(build(g=>{
  const flat=[half,0,0];
  g.add(drum,navy,[0,.1,0],[18,.2,18]);g.add(drum,teal,[0,.207,0],[9,.014,9]);
  for(const radius of [9,17.9])g.add(TORT,cyan,[0,.24,0],[radius,radius,2],flat);
  for(let i=0;i<40;i++){
   const a=tau*i/40,u=Math.sin(a),v=Math.cos(a);
   g.add(BOX,i%2?red:white,[u*17.35,.24,v*17.35],[2.76,.06,.81],[0,a,0]);
   g.add(BOX,white,[u*r,.24,v*r],[1.1,.045,.16],[0,a,0]);
   if(i%4===2){
    g.add(CONE,col(0xff6411,.65),[u*8.7,.94,v*8.7],[.48,1.45,.48]);
    g.add(CYL,white,[u*8.7,.92,v*8.7],[.29,.21,.29])
   }
  }
  for(let j=0;j<10;j++)for(let i=0;i<2;i++)
   g.add(BOX,(i+j)%2?navy:white,[i*.74-.37,.27,-17.1+j*.8],[.74,.07,.8]);
  for(const s of [-1,1]){
   for(const t of [-1,1]){
    const rot=[t*.245,0,0];
    g.add(BOX,teal,[r*s,.57,t*2],[6.6,.29,4.15],rot);
    for(const k of [-1,1])g.add(BOX,yellow,[r*s+k*3,.75,t*2],[.42,.1,4.15],rot)
   }
   g.add(CYL,white,[0,2.1,r+s*4.5],[.36,4,.36]);
   g.add(CYL,cyan,[0,3.91,r+s*4.5],[.45,.4,.45])
  }
  for(const [size,c] of [[5,white],[4.7,cyan]])g.add(TORZ,c,[0,5,r],[size,size,5],[0,half,0]);
  for(let j=0;j<6;j++)g.add(RB(1.56,1.52,1.55,.18),[red,yellow,cyan][j%3],[3+j%2*1.64,1+(j===5?1.55:0),j===5?0:(Math.floor(j/2)-1)*1.7],O3)
 }),x,4,z);
 const targetMesh=build(g=>{
  g.add(CYL,navy,[0,-1.55,0],[.14,3.1,.14]);
  for(const [rad,c,d] of [[1.51,cyan,0],[1.38,red,.09],[1,white,.18],[.54,red,.27]])
   g.add(CYL20,c,[0,0,d],[rad,.14,rad],[half,0,0])
 });
 const discs=Array.from({length:6},(_,i)=>{
  const a=(i-2.5)*.32;
  return place(targetMesh,x-8+12*Math.cos(a),i%2?10.7:7.42,z+11*Math.sin(a),-half-a)
 });
 return {x,z,r,discs,place}
})();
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
for(const x of HQ_BAYS)coinAt(x,55);
for(const x of [-849,-800,-750,-700,-650])coinAt(x,218);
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
const S={coins:0,xp:0,cores:[],rings:[],mdone:{},own:{},gun:'blaster',colors:Object.assign({},DEF_COLORS),plots:{},pos:null,muted:false,won:false,gfx:LOWDEV?'low':window.BIAndroid?'fast':'fancy',gfxSet:false,tmode:'night',tmV2:true,music:true,tod:.02,friends:['turbo'],buddy:'turbo',out:['turbo'],boatK:'smallBoat',animalCore:false,animal:'trex',seen:{},cannon:'basicCannon',wreck:false,spaceVisits:0};
let FR=null,WIPED=false;const OM={on:false,fx:0},SPACE={on:false,L:[0,1,0],look:null,fov:0};
// ===== Blast effects (docs/art/fx/blast-fx-sheet.jpg) =====
// Textured glowing sprites, smoke, flames, water, stars, streaks, shockwave
// rings and a light flash for Bolt's eight cannons and for explosions. Runs on
// the three.js renderer only. Low graphics and the classic renderer keep the
// simple round particles from emit().
// ===== Missionary shield (v51) =====
// When the missionaries wave, a glowing bubble drops over Bolt from the top
// down, flashes once, then fades away. The shield itself stays on, invisible,
// and blocks the next few hits; each blocked hit shows a quick shimmer.
// Three.js renderer only; the classic renderer just shows the toast.
const SHLD={hits:0,t:0,cd:0};
const SHX=(()=>{
 const X={inst:false,t:-1,b:-1,r:2.6};let TH=null,grp=null,sph=null,ring=null,mat=null,rmat=null;
 const VS=`varying vec3 vN,vP,vV;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const FS=`uniform float uCut,uA,uFlash,uT;varying vec3 vN,vP,vV;
  float hexEdge(vec2 p){vec2 r=vec2(1.,1.7320508),h=r*.5;vec2 a=mod(p,r)-h,b=mod(p-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 q=abs(g);return .5-max(dot(q,vec2(.5,.8660254)),q.x);}
  void main(){vec3 p=normalize(vP);if(p.y<uCut-.02)discard;
   float u=atan(p.z,p.x)*2.5464791,v=acos(clamp(p.y,-1.,1.))*5.0929582;float e=hexEdge(vec2(u,v));
   float line=smoothstep(.07,.0,e),fres=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);
   float band=smoothstep(.16,.0,abs(p.y-uCut))*step(-1.05,uCut)*step(uCut,1.05);
   float twinkle=.6+.4*sin(uT*7.+u*1.3+v*2.1);
   vec3 cy=vec3(.35,.95,1.),gold=vec3(1.,.86,.5),wh=vec3(1.);
   vec3 col=cy*(fres*1.1+line*.55*twinkle+.05)+gold*fres*fres*.5+wh*(band*1.6+uFlash*.35);
   float a=uA*(fres*.85+line*.4*twinkle+.07)+band*1.2+uFlash*.45;
   gl_FragColor=vec4(col*a,a);}`;
 X.install=(T,scene)=>{TH=T;grp=new T.Group();grp.visible=false;scene.add(grp);
  mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   uniforms:{uCut:{value:1},uA:{value:0},uFlash:{value:0},uT:{value:0}},vertexShader:VS,fragmentShader:FS});
  sph=new T.Mesh(new T.SphereGeometry(1,48,32),mat);sph.renderOrder=5;sph.frustumCulled=false;grp.add(sph);
  rmat=new T.MeshBasicMaterial({color:0x9ff4ff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  ring=new T.Mesh(new T.TorusGeometry(1,.035,8,64),rmat);ring.rotation.x=Math.PI/2;ring.renderOrder=6;grp.add(ring);X.inst=true};
 // how big the bubble is for the form Bolt is in right now
 function size(){if(P.mode===5){const a=ANIM[P.animal]||{};return Math.max(2.4,(a.h||3)*.62+.9)}return[2.5,2.7,3.6,4.2,3.8][P.mode]||2.6}
 X.give=()=>{X.t=0;X.b=-1;X.r=size();if(typeof BFX!=='undefined'&&BFX.ok()){const c=BFX.C(0x8ff6ff,2.2);BFX.flash(P.x,P.y+X.r,P.z,0x9ff4ff,1.2);
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;BFX.P({x:P.x+Math.cos(a)*X.r*.4,y:P.y+X.r*1.9,z:P.z+Math.sin(a)*X.r*.4,vx:Math.cos(a)*.8,vy:-2.5,vz:Math.sin(a)*.8,L:1.1,s0:.5,s1:.15,c0:c,a:1,f:4,fi:.05})}}};
 X.block=()=>{if(X.t>=0)return;X.b=0;X.r=size()};
 const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 X.step=dt=>{if(!X.inst)return;if(X.t<0&&X.b<0){grp.visible=false;return}
  const R=X.r,u=mat.uniforms;u.uT.value+=dt;grp.visible=true;grp.position.set(P.x,P.y+R*.62,P.z);
  let cut=-1.2,A=0,fl=0,sc=1,ro=0,ry=1;
  if(X.t>=0){X.t+=dt;const t=X.t;
   if(t<.25){cut=1;A=t/.25*.25;ro=t/.25;ry=1}
   else if(t<1.25){const k=ease((t-.25)/1);cut=1-2.15*k;A=.25+.55*k;ro=1-Math.max(0,(k-.85)/.15);ry=cut}
   else if(t<1.6){const k=(t-1.25)/.35;cut=-1.2;A=.8;fl=Math.sin(k*Math.PI);sc=1+.07*Math.sin(k*Math.PI);
    if(t-dt<1.25&&typeof BFX!=='undefined'&&BFX.ok()){const c=BFX.C(0xffe39a,2);for(let i=0;i<22;i++){const q=BFX.rdir();BFX.P({x:P.x+q[0]*R,y:P.y+R*.62+q[1]*R,z:P.z+q[2]*R,vx:q[0]*1.5,vy:1.2+Math.random()*1.5,vz:q[2]*1.5,L:1.3,s0:.42,s1:.1,c0:c,a:1,f:4,fi:.04})}}}
   else if(t<2.7){const k=(t-1.6)/1.1;cut=-1.2;A=.8*(1-k)*(1-k);sc=1+.04*k}
   else{X.t=-1;grp.visible=X.b>=0;if(X.b<0)return}}
  if(X.b>=0&&X.t<0){X.b+=dt;const k=X.b/.5;if(k>=1){X.b=-1;grp.visible=false;return}cut=-1.2;A=.75*(1-k);fl=(1-k)*.8;sc=1+.05*k}
  u.uCut.value=cut;u.uA.value=A;u.uFlash.value=fl;sph.scale.setScalar(R*sc);
  const rc=Math.max(-1,Math.min(1,ry)),rr=Math.sqrt(Math.max(0,1-rc*rc))*R*sc;ring.visible=ro>.01&&rr>.05;ring.position.y=rc*R*sc;ring.scale.set(rr,rr,R*.9);rmat.opacity=ro*.9};
 return X})();
// ===== Bolt as a real 3D model (v51) =====
// Shared Meshy asset path. A failed or pending request leaves the morph rig intact.
const BoltGLB=(()=>{
 let RU,RP;
 // shared world-space clip plane for the materialize effect (REVX); far away when idle
 function plane(T){if(!RP)RP=new T.Plane(new T.Vector3(0,1,0),1e6);return RP}
 const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer};
 function load(name,setup){
  const bad=e=>console.warn(name+' model',e);
  const ok=g=>{try{setup(g)}catch(e){bad(e)}};
  try{
   const loader=new window.T3X.GLTFLoader(),emb=window.GLB_B64?.[name];
   if(emb){loader.parse(b64(emb),'',ok,bad);delete window.GLB_B64[name]}
   else loader.load('assets/models/'+name+'.glb',ok,undefined,bad)
  }catch(e){bad(e)}
 }
 // paint shop: swap red, navy, white and cyan for the chosen colours, keeping the shading
 const RECOL=`
  if(uRe>.5){vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=mx>1e-4?(mx-mn)/mx:0.,lum=dot(c,vec3(.2126,.7152,.0722));
   float mR=step(.5,sat)*step(max(c.g,c.b)*2.2,c.r);
   float mB=step(.35,sat)*step(c.r*1.5,c.b)*step(c.g*1.15,c.b);
   float mC=step(c.r*2.,min(c.g,c.b))*step(.2,min(c.g,c.b));
   float mW=step(sat,.16)*step(.3,lum);
   vec3 n=c;n=mix(n,uMain*lum/uLum.x,mR);n=mix(n,uSecond*lum/uLum.y,mB*(1.-mC));n=mix(n,uTrim*lum/uLum.z,mW);n=mix(n,uEyes*lum/uLum.w,mC);diffuseColor.rgb=n;}`;
 function paint(TH,model){
  const mats=new Set();
  if(!RU){
  const lin=hx=>new TH.Color().setHex(hx),lumOf=c=>.2126*c.r+.7152*c.g+.0722*c.b,D=DEF_COLORS;
  RU={uRe:{value:0},uMain:{value:lin(D.main)},uSecond:{value:lin(D.second)},uTrim:{value:lin(D.trim)},uEyes:{value:lin(D.eyes)},uEyeK:{value:new TH.Color(1,1,1)},
   uLum:{value:new TH.Vector4(lumOf(lin(D.main)),lumOf(lin(D.second)),lumOf(lin(D.trim)),lumOf(lin(D.eyes)))}};
  }
  model.traverse(o=>{
   if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;const m=o.material;m.emissiveIntensity=1.4;mats.add(m);m.clippingPlanes=[plane(TH)];m.clipShadows=true;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,RU);
     sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRe;uniform vec3 uMain,uSecond,uTrim,uEyes,uEyeK;uniform vec4 uLum;')
      .replace('#include <map_fragment>','#include <map_fragment>\n'+RECOL).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uRe>.5)totalEmissiveRadiance*=uEyeK;')};
    m.customProgramCacheKey=()=>'boltRecol'}});
  recolor();
  return ()=>{for(const m of mats)m.emissiveIntensity=1.1+1.6*ENV.night}
 }
 function recolor(){if(!RU)return;const c=S.colors||DEF_COLORS,D=DEF_COLORS,diff=c.main!==D.main||c.second!==D.second||c.trim!==D.trim||c.eyes!==D.eyes;
  RU.uRe.value=diff?1:0;RU.uMain.value.setHex(c.main);RU.uSecond.value.setHex(c.second);RU.uTrim.value.setHex(c.trim);RU.uEyes.value.setHex(c.eyes);
  const e=new window.THREE.Color().setHex(c.eyes),d=new window.THREE.Color().setHex(D.eyes);RU.uEyeK.value.setRGB(e.r/Math.max(.02,d.r),e.g/Math.max(.02,d.g),e.b/Math.max(.02,d.b));
 }
 function flash(){if(typeof BFX==='undefined'||!BFX.ok())return;const y=P.y+1.7;BFX.flash(P.x,y,P.z,0x8ff6ff,1.4);const c=BFX.C(0x8ff6ff,2.2);
  for(let i=0;i<18;i++){const q=BFX.rdir();BFX.P({x:P.x+q[0]*1.3,y:y+q[1]*1.6,z:P.z+q[2]*1.3,vx:q[0]*3,vy:q[1]*3,vz:q[2]*3,L:.55,s0:.5,s1:.1,c0:c,a:1,f:4,fi:.04})}};
 function swap(form,show){
  if(show!==form.shown){form.shown=show;if(state==='play')flash()}
 }
 return {load,paint,recolor,flash,swap,plane}
})();

// Bolt's robot form is now a Meshy model made from ChatGPT's approved Bolt design
// (assets/models/bolt.glb, rigged, with Idle, Walking, Running and Jump_Run moves).
// The old built-from-parts robot still plays the Magnetic Assembly transform, then
// hands off to the model with a flash. Three.js renderer only; the classic renderer
// keeps the old robot. Paint-shop colours recolour the model in its shader.
const GLBR=(()=>{
 const G={ready:false,inst:false,shown:false};let TH=null,root=null,model=null,mixer=null,cur=null,cannon=null,airT=0,armK=0,light;
 const acts={},bones={},H_ROBOT=3.25;let v1,v2,v3,q1,q2,YV,IDQ;
 G.install=(T,scene)=>{const X=window.T3X||{};if(!X.GLTFLoader)return;TH=T;G.inst=true;root=new T.Group();root.visible=false;scene.add(root);
  v1=new T.Vector3();v2=new T.Vector3();v3=new T.Vector3();q1=new T.Quaternion();q2=new T.Quaternion();YV=new T.Vector3(0,1,0);IDQ=new T.Quaternion();
  BoltGLB.load('bolt',setup)};
 function setup(g){model=g.scene;const box=new TH.Box3().setFromObject(model),h=(box.max.y-box.min.y)||1.9,s=H_ROBOT/h;
  model.scale.setScalar(s);model.position.y=-box.min.y*s;
  model.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o});
  light=BoltGLB.paint(TH,model);
  root.add(model);mixer=new TH.AnimationMixer(model);
  for(const c of g.animations){const a=mixer.clipAction(c),n=c.name;if(/jump/i.test(n)){a.setLoop(TH.LoopOnce,1);a.clampWhenFinished=true}const k=/jump/i.test(n)?'jump':/idle/i.test(n)?'idle':/run/i.test(n)?'run':/walk/i.test(n)?'walk':n;if(!acts[k])acts[k]=a}
  cannon=mkCannon();root.add(cannon);cannon.visible=false;G.ready=true;play('idle',0);G.recolor()}
 // the cannon arm from the approved sheet: red housing, navy clamp jaws with cyan strips, a glowing core
 function mkCannon(){const T=TH,g=new T.Group(),P2=(c,r)=>new T.MeshPhysicalMaterial({color:c,roughness:r==null?.32:r,metalness:.05,clearcoat:.8,clearcoatRoughness:.2});
  const red=P2(0xd62828),navy=P2(0x1b2f6b),dark=P2(0x14161c,.5),glow=new T.MeshStandardMaterial({color:0x0a3a40,emissive:0x5ff2ff,emissiveIntensity:2.4,roughness:.4});
  g.userData.paint=[red,navy,glow];
  const add=(geo,mat,p,r)=>{const m=new T.Mesh(geo,mat);m.position.set(...p);if(r)m.rotation.set(...r);m.castShadow=true;g.add(m);return m};const X90=[Math.PI/2,0,0];
  add(new T.CylinderGeometry(.24,.27,.62,28),red,[0,0,.05],X90);
  add(new T.TorusGeometry(.245,.045,10,28),navy,[0,0,.37]);add(new T.TorusGeometry(.265,.04,10,28),navy,[0,0,-.22]);
  add(new T.CylinderGeometry(.15,.17,.34,24),dark,[0,0,.5],X90);
  add(new T.CylinderGeometry(.115,.115,.06,24),glow,[0,0,.68],X90);
  for(const s of [1,-1]){const j=add(new T.BoxGeometry(.3,.08,.5),navy,[0,s*.3,.45],[s*-.32,0,0]);
   const st=new T.Mesh(new T.BoxGeometry(.2,.02,.32),glow);st.position.set(0,s*.045,0);j.add(st)}
  return g}
 function play(n,fade){const a=acts[n];if(!a||cur===a)return;a.reset();a.enabled=true;a.setEffectiveTimeScale(1);a.setEffectiveWeight(1);a.play();if(cur&&fade)a.crossFadeFrom(cur,fade,false);else if(cur)cur.stop();cur=a}
 G.recolor=()=>{BoltGLB.recolor();const c=S.colors||DEF_COLORS;
  if(cannon){const[r,n,gl]=cannon.userData.paint;r.color.setHex(c.main);n.color.setHex(c.second);gl.emissive.setHex(c.eyes)}};
 G.flash=BoltGLB.flash;G.root=()=>root;
 // called every frame right after the forms morph; t = transform progress (1 = done)
 G.step=(dt,t)=>{if(!G.ready)return;
  const show=!!(F&&F.robot&&player.vis&&(t>=1?F.robot.vis:!player.noWalk)&&P.mode===0&&S.gfx!=='low');
  BoltGLB.swap(G,show);
  root.visible=show;if(!show)return;F.robot.vis=false;
  root.position.set(P.x,P.y,P.z);root.rotation.set(0,P.yaw,0);
  const sp=Math.abs(P.spd||0);airT=P.onG||P.wet?0:airT+dt;
  if(P.wet){play('walk',.3);if(acts.walk)acts.walk.timeScale=.75}
  else if(airT>.18){if(cur!==acts.jump&&acts.jump){play('jump',.15);acts.jump.time=.6}}
  else if(sp<.6)play('idle',.3);
  else if(sp<7.5){play('walk',.25);if(acts.walk)acts.walk.timeScale=clamp(sp/3.6,.7,1.7)}
  else{play('run',.2);if(acts.run)acts.run.timeScale=clamp(sp/10,.85,1.6)}
  mixer.update(dt);
  light();
  // cannon arm: point the right arm at the muzzle spot the shots come from
  armK+=((P.cannon?1:0)-armK)*Math.min(1,dt*12);const ba=bones.RightArm,bf=bones.RightForeArm,bh=bones.RightHand;
  cannon.visible=armK>.3;
  if(armK>.01&&ba&&bf&&bh){root.updateMatrixWorld(true);
   ba.getWorldPosition(v1);const tp=l2w(-.84,2.08,2.1);v2.set(tp[0],tp[1],tp[2]).sub(v1).normalize();
   ba.parent.getWorldQuaternion(q1);q2.setFromUnitVectors(YV,v2);q1.invert().multiply(q2);ba.quaternion.slerp(q1,armK);bf.quaternion.slerp(IDQ,armK);bh.quaternion.slerp(IDQ,armK);
   root.updateMatrixWorld(true);bh.getWorldPosition(v3);root.worldToLocal(v3);cannon.position.copy(v3);
   v2.set(tp[0],tp[1],tp[2]);root.worldToLocal(v2);v2.sub(v3).normalize();cannon.quaternion.setFromUnitVectors(v1.set(0,0,1),v2);
   const k=Math.min(1,armK*1.2);cannon.scale.setScalar(.6+.4*k)}};
 G.dbg=()=>({names:Object.keys(bones).join(','),sh:bones.RightArm&&bones.RightArm.getWorldPosition(new TH.Vector3()).toArray(),hd:bones.RightHand&&bones.RightHand.getWorldPosition(new TH.Vector3()).toArray(),tip:l2w(-.84,2.08,2.1),P:[P.x,P.y,P.z],ry:root&&root.rotation.y,vis:root&&root.visible,shown:G.shown,arm:armK,cv:cannon&&cannon.visible,cp:cannon&&cannon.position.toArray()});
 return G})();
// ===== Missionaries as Meshy models (v51) =====
// assets/models/missionary1.glb and missionary2.glb (helmet), made in Meshy from ChatGPT's
// townspeople sheet and rigged with Walking, Idle and Wave moves. Only one pair is ever out,
// so two models are enough. Three.js renderer only; otherwise the old blocky pair shows.
const MISSG=(()=>{
 const G={ready:0,inst:false};let TH=null,scene=null;const M=[];
 const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer};
 G.install=(T,sc)=>{const X=window.T3X||{};if(!X.GLTFLoader)return;TH=T;scene=sc;G.inst=true;const L=new X.GLTFLoader();
  ['missionary1','missionary2'].forEach((k,i)=>{const ok=g=>{try{M[i]=mk(g)}catch(e){console.warn(k,e)}G.ready=M.filter(Boolean).length},bad=e=>console.warn(k,e);
   const emb=window.GLB_B64&&window.GLB_B64[k];if(emb){L.parse(b64(emb),'',ok,bad);try{delete window.GLB_B64[k]}catch(e){}}else L.load('assets/models/'+k+'.glb',ok,undefined,bad)})};
 function mk(g){const root=new TH.Group(),m=g.scene,box=new TH.Box3().setFromObject(m),h=(box.max.y-box.min.y)||1.9,s=2.1/h;
  m.scale.setScalar(s);m.position.y=-box.min.y*s;m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
  root.add(m);root.visible=false;scene.add(root);const mixer=new TH.AnimationMixer(m),acts={};
  for(const c of g.animations){const n=c.name,k=/wave/i.test(n)?'wave':/idle/i.test(n)?'idle':/walk/i.test(n)?'walk':/run/i.test(n)?'run':n;if(!acts[k])acts[k]=mixer.clipAction(c)}
  return{root,mixer,acts,cur:null}}
 function play(p,k,f){const a=p.acts[k];if(!a||p.cur===a)return;a.reset();a.play();if(p.cur)a.crossFadeFrom(p.cur,f,false);p.cur=a}
 G.hide=()=>{for(const p of M)if(p)p.root.visible=false};
 // put person j (0 or 1) of the pair that is out; returns false if that model isn't loaded
 G.put=(j,x,y,z,yaw,wave,spd,dt)=>{const p=M[j];if(!p||S.gfx==='low')return false;p.root.visible=true;p.root.position.set(x,y,z);p.root.rotation.set(0,yaw,0);
  if(wave)play(p,'wave',.2);else if(spd>.1){play(p,'walk',.3);if(p.acts.walk)p.acts.walk.timeScale=Math.min(1.5,Math.max(.7,spd/1.3))}else play(p,'idle',.3);
  p.mixer.update(dt);return true};
 return G})();
// Vehicle GLBs use the same post-assembly handoff as Bolt. Keep the original
// nodes alive for folding, upgrades, suspension, Low and the submarine.
const GLBV=(()=>{
 const names=['','car','heli','plane','boat'],models=[];
 const V={shown:0,get ready(){return names.every((_,i)=>!i||models[i])}};
 V.has=i=>!!models[i];V.root=()=>models[V.shown]?.root;
 // The exports are welded. Partition indexed triangles once, sharing all
 // attributes (including the original UVs, tangents and normals).
 function partition(T,model,pivots,part){
  const mesh=model.getObjectByProperty('isMesh',true),geo=mesh.geometry;
  const pos=geo.attributes.position,index=geo.index,bins=[[],...pivots.map(()=>[])];
  const center=new T.Vector3(),point=new T.Vector3();
  for(let j=0;j<index.count;j+=3){
   const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2);
   center.fromBufferAttribute(pos,a).add(point.fromBufferAttribute(pos,b))
    .add(point.fromBufferAttribute(pos,c)).multiplyScalar(1/3);
   bins[part(center)].push(a,b,c)
  }
  if(bins.some(b=>!b.length))throw Error('Unrecognized vehicle geometry');
  const joints=pivots.map(([name,x,y,z],k)=>{
   const cut=new T.BufferGeometry();
   for(const attr in geo.attributes)cut.setAttribute(attr,geo.attributes[attr]);
   cut.setIndex(bins[k+1]);
   const pivot=new T.Group(),piece=new T.Mesh(cut,mesh.material);
   pivot.name=name;pivot.position.set(x,y,z);piece.position.copy(pivot.position).negate();
   pivot.add(piece);mesh.add(pivot);return pivot
  });
  geo.setIndex(bins[0]);
  return joints
 }
 function carParts(T,model){
  // Measured in unrotated GLB space. The wheel axis is Z before the
  // quarter turn. Steer the axle first, then roll about its local axis.
  const front=-.422,rear=.398,y=-.174,r=.221;
  const pivots=[front,rear].flatMap(x=>[-1,1].map(s=>[
   (x<0?'front':'rear')+(s<0?'Right':'Left'),x,y,s*.47]));
  const wheels=partition(T,model,pivots,({x,y:py,z})=>{
   const dx=x-(x<0?front:rear),dy=py-y;
   if(Math.abs(z)<.345||dx*dx+dy*dy>.224**2)return 0;
   return (x<0?1:3)+(z>0?1:0)
  });
  let spin=0;
  return dt=>{
   spin=(spin+P.spd*dt/(r*model.scale.x))%(2*Math.PI);
   wheels.forEach((w,k)=>{
    w.rotation.set(0,k<2?-P.steer*.45:0,spin,'YXZ');
    // The procedural axle lists +X then -X. Meshy lists -Z then +Z.
    w.position.y=y+(F.wheels[k^1].sus||0)/model.scale.x
   })
  }
 }
 function helicopterParts(T,model){
  const [main,tail]=partition(T,model,[['mainRotor',-.16,.335,0],['tailRotor',.797,.015,0]],
   ({x,y})=>y>.298?1:(x-.797)**2+(y-.015)**2<.109**2?2:0);
  // Fade in the swept area as the rotor spools up. Leave the hub clear.
  const disc=new T.RingGeometry(.115,.79,72,12),rgba=[];
  for(let ring=0;ring<=12;ring++){
   const alpha=Math.sin(Math.PI*ring/12);
   for(let j=0;j<=72;j++)rgba.push(1,1,1,alpha)
  }
  disc.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  const haze=new T.Mesh(disc,new T.MeshBasicMaterial({
   color:0xb0dbff,vertexColors:true,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false}));
  haze.rotation.x=-Math.PI/2;main.add(haze);
  let rpm=0;
  return dt=>{
   rpm=Math.min(1,rpm+dt*2.4);
   main.rotation.y+=26*dt*rpm;tail.rotation.z+=30*dt*rpm;
   haze.material.opacity=.145*rpm*rpm
  }
 }
 V.install=(T,scene)=>{
  if(!window.T3X?.GLTFLoader)return;
  names.forEach((name,i)=>{
   if(!i)return;
   BoltGLB.load(name,g=>{
    const root=new T.Group(),model=g.scene,box=new T.Box3().setFromObject(model);
    const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    model.rotation.y=Math.PI/2; // Meshy nose -X to game +Z
    root.visible=false;root.name='Bolt '+name;root.add(model);
    const move=i===1?carParts(T,model):i===2?helicopterParts(T,model):null;
    const light=BoltGLB.paint(T,model);
    let key=null;
    function fit(){
     const boat=S.boatK,variant=i===4?boat:i===3?!!S.own.jet:i===2?!!S.own.twinHeli:0;
     if(key===variant)return;
     key=variant;
     // Lengths from makeFormSet, excluding the swept rotor and propeller.
     const [base,top]=formH(i,boat);
     const length=[0,4.8,variant?11:8.6,variant?8.5:6.9,
      boat==='battleship'?32:boat==='bigBoat'?11.3:6.7][i];
     const scale=Math.min(length/size.x,(top-base)/size.y);
     model.scale.setScalar(scale);
     model.position.set(-center.z*scale,base-box.min.y*scale,center.x*scale-(i===2?1.25:0))
    }
    models[i]={root,model,fit,light,move};scene.add(root);REVX.warm(root)
   })
  })
 };
 V.step=(dt,t)=>{
  const i=P.mode,form=F.list[i],v=models[i];
  const show=v&&(t>=1?form.vis:true)&&player.vis&&!player.noWalk&&S.gfx!=='low'&&!(i===4&&P.sub)?i:0;
  if(V.shown&&V.shown!==show)models[V.shown].root.visible=false;
  BoltGLB.swap(V,show);
  if(!show)return;
  form.vis=false;v.fit();v.light();v.move?.(dt);
  const root=v.root;root.visible=true;
  root.position.set(P.x,P.y+form.p[1],P.z);
  root.rotation.set(form.r[0],P.yaw,form.r[2],'YXZ')
 };
 // Draw the existing animated accessories under the hidden form's pose.
 // The panel wrappers have identity transforms at full deployment.
 const nozzles=m4();
 V.accessories=(op,tr)=>{
  const i=V.shown;
  if(i!==2&&!(i===3&&F.flame))return;
  const form=F.list[i];
  compose(form.L,...form.p,...form.r,...form.s);mul(form.W,player.W,form.L);
  if(i===2){walk(F.gunMount,form.W,op,tr);walk(F.gunSpin,form.W,op,tr)}
  else{
   // Reuse the two plumes in the jet node. Their centres are ±.36
   // before flicker. The GLB exhausts sit at (.675,.03,±.235).
   const jet=models[i].model,s=jet.scale.x,f=F.flame;
   compose(nozzles,0,jet.position.y+.03*s-f.p[1],jet.position.z-.66*s-f.p[2],
    0,0,0,.235*s/(.36*f.s[0]),1.7,1);
   mul(nozzles,form.W,nozzles);walk(f,nozzles,op,tr)
  }
 };
 return V
})();

// Cosmetic layer only. The original boss rig still locates gameplay targets.
const CougarGLB=(()=>{
 let T,scene,boss,pack,lamps;
 const pool=[],clock={value:9},requested=new Set();
 function request(name){
  if(!scene||!window.T3X?.SkeletonUtils||S.gfx==='low'||requested.has(name))return;
  requested.add(name);
  BoltGLB.load(name,g=>{
   if(name==='cougar')pack=g;
   else boss=make(g,true)
  })
 }
 // Use bind coordinates for the reveal so the bands stay attached during motion.
 function finish(mat,mega){
  mat.customProgramCacheKey=()=>mega?'mega53':'pack53';
  mat.onBeforeCompile=s=>{
   s.uniforms.mergeTime=clock;
   s.vertexShader='varying vec3 rest53;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest53=position;');
   s.fragmentShader='varying vec3 rest53;uniform float mergeTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',(mega?`
    float phase=mergeTime;
    float band=rest53.y+.18*rest53.z;
    if(phase<5. && band>(phase-3.5)*.72) discard;
    float region=step(0.,rest53.x)+2.*step(rest53.z,.18)+4.*step(.39,rest53.y);
    float panel=5.26+region*.123;
    float lit=smoothstep(panel,panel+.09,phase);
    float cyan=smoothstep(.06,.23,min(diffuseColor.b,diffuseColor.g)-diffuseColor.r);
    float eye=step(.62,rest53.z)*step(.47,rest53.y);
    float power=mix(lit,smoothstep(6.24,6.36,phase),eye);
    vec3 hologram=vec3(.018,.76,1.45)*(.47+.69*(1.-abs(normal.z))+.13*normal.y);
    outgoingLight=mix(hologram,outgoingLight+diffuseColor.rgb*vec3(.52,.49,.34)*(.21+.79*max(0.,dot(normal,vec3(-.45,.58,.67)))),lit);
    outgoingLight=mix(outgoingLight,vec3(.04,1.55,2.6)*power,cyan*lit);
    outgoingLight+=vec3(.02,.88,1.6)*(1.-smoothstep(4.7,5.26,phase))*(.48+1.-abs(normal.z));
   `:`
    outgoingLight+=diffuseColor.rgb*vec3(.47,.52,.61)*(.22+.78*max(0.,dot(normal,vec3(-.45,.58,.67))));
    outgoingLight+=vec3(.05,1.27,2.2)*smoothstep(3.45,4.15,mergeTime)*(1.-step(5.,mergeTime));
   `)+'\n#include <opaque_fragment>')
  }
 }
 // Fly actual sections of the skinned shell onto a dark energy silhouette.
 // The overlay shares the skeleton, skin weights and UVs with the final model.
 function armor(mesh){
  const g=mesh.geometry,p=g.attributes.position,groups=Array.from({length:8},()=>[]);
  for(let i=0;i<g.index.count;i+=3){
   const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
   const x=p.getX(a),y=p.getY(a),z=p.getZ(a);
   if(y<.12||z<-.29||z>.66||Math.abs(x)<.13&&y<.56)continue;
   groups[(x>0?1:0)+(z<.18?2:0)+(y>.39?4:0)].push(a,b,c)
  }
  return groups.map((indices,i)=>{
   const geo=new T.BufferGeometry();
   for(const k in g.attributes)geo.setAttribute(k,g.attributes[k]);
   geo.setIndex(indices);
   const side=i%2?1:-1,fly={value:1},mat=new T.MeshStandardMaterial({color:0xffb639,metalness:.54,roughness:.29,emissive:0x7c3406,side:T.DoubleSide});
   mat.onBeforeCompile=s=>{
    s.uniforms.flight=fly;
    s.vertexShader='uniform float flight;\n'+s.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>
     float a=flight*1.6;
     transformed.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.xy+vec2(.79*flight,.24*abs(flight));`)
   };
   const plate=mesh.clone(false);plate.geometry=geo;plate.material=mat;plate.visible=false;mesh.parent.add(plate);
   return t=>{const d=5.26+i*.123-t;plate.visible=d>0&&d<.29;fly.value=side*(d/.29)**2}
  })
 }
 function make(g,mega){
  const root=new T.Group(),model=window.T3X.SkeletonUtils.clone(g.scene),mix=new T.AnimationMixer(model),actions={},feet=[];
  let skin;
  model.traverse(n=>{
   if(n.isSkinnedMesh){skin=n;n.frustumCulled=false;n.castShadow=mega;n.receiveShadow=true;finish(n.material,mega)}
  });
  for(const clip of g.animations)actions[clip.name]=mix.clipAction(clip);
  const p=skin.geometry.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<.034&&i%4===0)feet.push(i);
  root.name=mega?'megacougar':'cougar';root.visible=false;root.add(model);scene.add(root);
  return {root,model,mix,skin,feet,actions,panels:mega?armor(skin):[],pt:new T.Vector3(),offset:pool.length*.13}
 }
 function play(v,clip,dt,rate){
  const a=v.actions['cat_'+clip];
  if(a!==v.active){
   a.reset().play();a.time=v.offset%a.getClip().duration;
   if(v.active)a.crossFadeFrom(v.active,.16,false);
   v.active=a
  }
  v.mix.update(dt*rate);v.root.visible=true
 }
 function ground(v){
  // The exports have different bind poses and some clips dip below zero.
  v.root.updateMatrixWorld(true);
  let h=Infinity;
  for(const i of v.feet)h=Math.min(h,v.skin.applyBoneTransform(i,v.pt.fromBufferAttribute(v.skin.geometry.attributes.position,i)).y);
  if(isFinite(h))v.model.position.y=-h*v.model.scale.y
 }
 function cub(i,x,y,z,yaw,clip,dt,size){
  const v=pool[i]??=make(pack,false);
  play(v,clip,dt,1);v.root.position.set(x,y,z);v.root.rotation.y=yaw;v.root.scale.setScalar(size);
  ground(v)
 }
 function giant(B,t,dt){
  const v=boss,spd=B.st==='walk'?B.spdNow:0;
  // Remove additive poses even if the mixer skips an unchanged track.
  if(!v.bones)v.bones=['head','frontUprL','frontUprR'].map(name=>{
   const bone=v.model.getObjectByName(name);return {bone,rest:bone.quaternion.clone()}
  });
  for(const {bone,rest} of v.bones)bone.quaternion.copy(rest);
  play(v,spd>12?'run':spd>.6?'walk':'idle',dt,spd ? .46 : .74);
  for(const {bone,rest} of v.bones)rest.copy(bone.quaternion);
  const pulse=(u,d)=>Math.sin(Math.PI*clamp(u/d,0,1));
  const roar=B.st==='intro'?pulse(t-6.2,1):B.st==='roar'?pulse(B.at,2.2):0;
  const down=B.st==='down'?clamp(B.at/1.1,0,1):0;
  v.root.position.set(B.x,B.y,B.z);v.root.rotation.y=B.yaw;v.root.scale.setScalar(B.K*B.sc);
  v.model.scale.set(10,11.7*(1-.55*down-.19*clamp((6.7-t)*2,0,1)),9.6);v.model.position.z=-4.4;
  const lift=B.st==='intro'?pulse(t-6.91,.46):B.st==='stomp'?pulse(B.at,.68):0;
  for(const side of [-1,1]){
   const arm=v.bones[side===1?1:2].bone;
   const reach=B.st==='swipe'&&B.side===side?pulse(B.at,1.1):B.st==='throw'&&side===1?pulse(B.at,1.2):0;
   arm.rotateX(-1.1*reach-(side===1 ? .86 : 0)*lift)
  }
  v.bones[0].bone.rotateX(-.42*roar);
  ground(v);
  for(const panel of v.panels)panel(t)
 }
 function stadium(t){
  const active=t>2.5&&t<3.55;
  if(active&&!lamps){
   lamps=new T.Group();scene.add(lamps);
   for(const u of [-1,1])for(const w of [-1,1]){
    const face=new T.Mesh(new T.BoxGeometry(6.55,3.55,.08),new T.MeshBasicMaterial());
    face.position.set(STAD[0]+43.44*u,CGT.gy+41,STAD[1]+57.44*w);face.rotation.y=Math.atan2(-u,-w);lamps.add(face)
   }
  }
  if(lamps)lamps.visible=active;
  if(active)lamps.children.forEach((m,i)=>m.material.color.setScalar(Math.sin(t*41+i*1.3)>0?4:.008))
 }
 function step(dt){
  if(!scene)return;
  const cut=CUT==='cougar',B=BOSS,t=clock.value=cut?CGT.t:9;
  const mountain=state==='play'&&!B.on&&!CUBS.length&&nearY(),enabled=S.gfx!=='low'&&!SPACE.on;
  for(const v of pool)v.root.visible=false;
  if(boss)boss.root.visible=false;
  stadium(enabled?t:9);
  if(enabled&&(mountain||CUBS.length||cut))request('cougar');
  if(enabled&&(B.on||cut))request('megacougar');
  if(mountain&&enabled&&pack){
   for(let i=0;i<5;i++){
    const [x,z]=YF.pt((i-2)*5,Math.sin(time*.43+i)*4);
    cub(i,x,H(x,z),z,Math.cos(time*.43+i)>0?3.3:.15,'walk',dt,4.3)
   }
  }
  CUBS.forEach((c,i)=>{
   c.n.vis=!(enabled&&pack);
   if(!c.n.vis)cub(i,c.x,c.y,c.z,c.yaw,c.st==='stack'?'idle':'run',dt,4.3*(c.size??1))
  });
  if(B.on||cut&&CGT.merged){
   B.m.root.vis=!(enabled&&boss);
   if(!B.m.root.vis)giant(B,t,dt)
  }
 }
 return {install:(three,world)=>{T=three;scene=world},step}
})();

// Only request an animal when Bolt actually enters its mode. Keep the
// original panel rig running for assembly, action timing and effect sockets.
const GLBA=(()=>{
 const cache=new Map(),G={shown:null};
 let T,scene;
 G.install=(three,world)=>{T=three;scene=world};
 // Measured in the seven Meshy exports, +Z toward the nose. Each bearing
 // is [lateral offset, height, distance forward, socket radius].
 const joints={
  bear:{head:[0,.19,.39,.226],front:[.29,-.02,.09,.18],hind:[.285,-.095,-.67,.15]},
  cheetah:{head:[0,.145,.49,.115],front:[.15,.078,.37,.11],hind:[.135,.045,-.17,.115],tail:[0,.17,-.36,.061]},
  elephant:{head:[0,.18,.245,.269],front:[.303,-.13,.205,.185],hind:[.31,-.15,-.49,.175],tail:[0,.128,-.75,.058],trunk:[0,.036,.77,.101]},
  kangaroo:{head:[0,.43,.39,.14],hind:[.2,-.22,.18,.172],arm:[.215,.14,.433,.087],tail:[0,-.32,-.051,.145]},
  trex:{head:[0,.235,.312,.199],jaw:[0,.293,.517,.099],hind:[.23,-.15,.04,.165],arm:[.192,.005,.37,.078],tail:[0,-.13,-.314,.147]},
  shark:{head:[0,-.012,.31,.17],jaw:[0,-.072,.414,.088],fin:[.175,-.074,.203,.095],tail:[0,-.069,-.31,.108]},
  eagle:{head:[0,.197,.39,.159],wing:[.235,.078,.274,.139],hind:[.115,-.253,.11,.09],tail:[0,-.116,-.284,.078]}
 };
 function classify(id,x,y,z){
  const side=x>0?'L':'R',a=Math.abs(x);
  switch(id){
   case 'bear':
    if(z>.39&&y>-.052)return 'head';
    if(y<-.16||a>.235&&y<.045)return (z<-.305?'hind':'front')+side;
    break;
   case 'cheetah':
    if(z>.489&&y>.02)return 'head';
    if(z<-.375&&y>-.145)return 'tail';
    if(y<-.028||a>.134&&y<.116&&(z>.193||z<-.025))return (z<.108?'hind':'front')+side;
    break;
   case 'elephant':
    if(z>.641&&y<.05&&a<.155)return 'trunk';
    if(z>.383&&y>-.115||z>.52||z>.092&&y>.045&&a>.29)return 'head';
    if(z<-.791&&y>-.19)return 'tail';
    if(y<-.232||a>.24&&y<-.088)return (z<-.153?'hind':'front')+side;
    break;
   case 'kangaroo':
    if(y>.405)return 'head';
    if(y>-.31&&z>.437&&a>.103&&y<.23)return 'arm'+side;
    if(z<-.055&&y<-.204)return 'tail';
    if(y<-.417||y<-.108&&a>.123)return 'hind'+side;
    break;
   case 'trex':
    if(z>.475&&y<.289-.17*(z-.475)&&y>.104)return 'jaw';
    if(y>.297||z>.33&&y>.141)return 'head';
    if(z>.35&&y>-.24)return 'arm'+side;
    if(z<-.319)return 'tail';
    if(y<-.291||y<-.02&&a>.139)return 'hind'+side;
    break;
   case 'eagle':
    if(a>.215&&z<.422&&y>-.23)return 'wing'+side;
    if(z>.379&&y>.112)return 'head';
    if(y<-.234&&z>-.115)return 'hind'+side;
    if(z<-.302)return 'tail';
    break;
   case 'shark':
    if(z<-.32)return 'tail';
    if(a>.172&&y<-.054&&z<.38)return 'fin'+side;
    if(z>.399&&y<-.064-.1*(z-.4))return 'jaw';
    if(z>.31)return 'head';
  }
  return 'body'
 }
 let socket,metal;
 function articulate(model,id){
  const src=model.getObjectByProperty('isMesh',true),geo=src.geometry,p=geo.attributes.position;
  const bins={},axes={},pt=new T.Vector3(),tmp=new T.Vector3();
  for(let i=0;i<geo.index.count;i+=3){
   const a=geo.index.getX(i),b=geo.index.getX(i+1),c=geo.index.getX(i+2);
   pt.fromBufferAttribute(p,a).add(tmp.fromBufferAttribute(p,b)).add(tmp.fromBufferAttribute(p,c)).multiplyScalar(1/3);
   const key=classify(id,pt.x,pt.y,pt.z);
   (bins[key]??=[]).push(a,b,c)
  }
  // Nested jaw and trunk pivots follow the head. Share all of the source
  // attributes, changing only indices. Dark ball joints back the cuts.
  socket??=new T.SphereGeometry(1,16,10);
  metal??=new T.MeshStandardMaterial({color:0x23344a,roughness:.42,metalness:.55});
  for(const [name,[x,y,z,r]] of Object.entries(joints[id])){
   for(const sign of x?[1,-1]:[1]){
    const key=name+(x?sign>0?'L':'R':''),cut=new T.BufferGeometry();
    if(!bins[key])throw Error('Missing '+id+' '+key);
    for(const attr in geo.attributes)cut.setAttribute(attr,geo.attributes[attr]);
    cut.setIndex(bins[key]);
    const axis=axes[key]=new T.Group(),piece=new T.Mesh(cut,src.material);
    axis.name=key;axis.position.set(sign*x,y,z);piece.position.copy(axis.position).negate();
    axis.add(piece);
    if(name==='hind'||name==='front'){
     // Track heel and toe contacts without scanning vertices during play.
     const ids=bins[key],bottom=ids.reduce((h,k)=>Math.min(h,p.getY(k)),Infinity);
     const sole=ids.filter(k=>p.getY(k)<bottom+.018);
     axis.sole=[1,-1].map(d=>new T.Vector3().fromBufferAttribute(p,
      sole.reduce((a,b)=>d*p.getZ(a)>d*p.getZ(b)?a:b)).sub(axis.position))
    }
    if(name==='jaw'||name==='trunk'){axis.position.sub(axes.head.position);axes.head.add(axis)}
    else src.add(axis)
   }
  }
  geo.setIndex(bins.body);
  const light=BoltGLB.paint(T,model);
  for(const [key,axis] of Object.entries(axes)){
   const ball=new T.Mesh(socket,metal);
   ball.scale.setScalar(joints[id][key.replace(/[LR]$/,'')][3]);axis.add(ball)
  }
  return {axes,light}
 }
 function pose(v,g){
  const {axes:j,model}=v,o=ANI.o,I=ZCI,id=g.id;
  const delta=n=>n.r[0]-n.r0[0],cap=x=>clamp(x,-.72,.72);
  model.rotation.set(cap(g.root.r[0]-g.q.vr*ZD),g.root.r[1],g.root.r[2],'YXZ');
  model.position.y=v.base+o[I.B]*g.S;
  j.head.rotation.set(cap(delta(g.head)+(g.neck[0]?delta(g.neck[0])*.55:0)),g.head.r[1]*.75,0);
  if(j.jaw)j.jaw.rotation.x=cap(delta(g.jaw)*.85);
  if(j.trunk)j.trunk.rotation.set(-o[I.K1]*ZD,o[I.TY]*ZD,0);
  if(j.tail)j.tail.rotation.set(delta(g.tail[0]),cap(g.tail[0].r[1]+(g.tail[1]?.r[1]||0)*.58),0);
  g.legs.forEach((l,i)=>{
   const pivot=j[(g.legs.length===4&&i<2?'front':'hind')+(i%2?'R':'L')];
   const swipe=id==='bear'&&i===1&&ANI.spT!=null;
   pivot.rotation.set(clamp(delta(l.hip)+.2*delta(l.knee),swipe?-1.32:-.69,.69),l.hip.r[1],l.hip.r[2],'YXZ')
  });
  g.arms.forEach((a,i)=>{j[i?'armR':'armL'].rotation.x=cap(delta(a.sh)+.4*delta(a.el))});
  if(g.wings)g.wings.forEach(({s},i)=>{
   const spread=P.onG?0:1-clamp(o[I.WS]/88,0,.92);
   j[i?'wingR':'wingL'].rotation.set(0,-s*1.4*spread,s*(P.onG?0:o[I.WE]*ZD),'ZXY')
  });
  if(P.onG&&id!=='shark'){
   model.updateMatrix();model.children.forEach(n=>n.updateMatrix());
   let low=Infinity;
   for(const axis of Object.values(j))if(axis.sole){
    axis.updateMatrix();
    for(const pt of axis.sole)low=Math.min(low,v.contact.copy(pt).applyMatrix4(axis.matrix)
     .applyMatrix4(axis.parent.matrix).applyMatrix4(model.matrix).y)
   }
   if(isFinite(low))model.position.y+=Math.max(-low,0)
  }
  if(g.fins)g.fins.forEach(({f,s},i)=>j[i?'finR':'finL'].rotation.set(0,f.r[1]-s*28*ZD,f.r[2]+s*12*ZD));
 }
 function request(id){
  cache.set(id,null);
  BoltGLB.load('r_'+id,asset=>{
   const root=new T.Group(),model=asset.scene,box=new T.Box3().setFromObject(model);
   const a=ANIM[id],size=box.getSize(new T.Vector3());
   // All seven exports face +Z. Limit the long silhouettes by the gameplay radius.
   // The flight and swim silhouettes are limited by spread and length.
   // Measured procedural span 6.28 m and nose-to-tail length 4.41 m.
   const scale=id==='eagle'?1.25*a.h/size.y:id==='shark'?2.21*a.r/size.z:
    Math.min(a.h/size.y,Math.max(3.8*a.r,1.6*a.h)/size.z);
   root.name='r_'+id;root.visible=false;root.add(model);
   model.scale.setScalar(scale);model.position.y=-box.min.y*scale;
   const {axes,light}=articulate(model,id);
   cache.set(id,{root,model,light,axes,contact:new T.Vector3(),base:model.position.y});scene.add(root);REVX.warm(root)
  })
 }
 G.has=id=>!!cache.get(id);G.root=()=>cache.get(G.shown)?.root;
 // Load all seven in the background once play starts, one at a time and spaced out, so the
 // first transform into any animal shows the Meshy model straight away.
 let PQ=null,pqT=-99;
 G.step=t=>{
  if(scene&&window.T3X?.GLTFLoader&&S.gfx!=='low'&&state==='play'){
   if(!PQ)PQ=Object.keys(ANIM).filter(k=>k!==S.animal);
   const busy=[...cache.values()].some(x=>x===null)&&time-pqT<12;
   if(PQ.length&&!busy&&time-pqT>.5){const n=PQ.shift();if(!cache.has(n)){request(n);pqT=time}}
  }
  const g=P.mode===5&&ANI?.rg,id=g?.id;
  const enabled=id&&scene&&window.T3X?.GLTFLoader&&S.gfx!=='low'&&player.vis&&!player.noWalk;
  if(enabled&&!cache.has(id))request(id);
  const v=enabled&&(t>=1?F.animal.vis:true)&&cache.get(id);
  if(G.shown&&(!v||G.shown!==id))cache.get(G.shown).root.visible=false;
  BoltGLB.swap(G,v?id:null);
  if(!v)return;
  // Keep procedural socket matrices current for roar, spray and swipe.
  compose(player.W,P.x,P.y,P.z,0,P.yaw,0,1,1,1);
  walk(F.animal,player.W,[],[]);
  F.animal.vis=false;
  pose(v,g);
  v.root.visible=true;v.root.position.set(P.x,P.y,P.z);v.root.rotation.y=P.yaw;
  v.light()
 };
 return G
})();

// Seamless Meshy transforms. The old built-from-parts forms never show while the
// Meshy models are on: the outgoing model bursts away in the swap flash and the new
// one materializes top-down behind a glowing scan ring (a world-space clip plane shared
// by every Meshy form material). Also warms each model's shaders the frame it loads.
const REVX=(()=>{
 const X={inst:false};let TH,ren,ring,disc,KILL,key='',r=1,root=null,top=3,bot=0,rad=1.5,waitK='',waitT=0;const DUR=.8,WQ=[];let warmNow=null;
 X.install=(T,scene,renderer)=>{TH=T;ren=renderer;renderer.localClippingEnabled=true;KILL=new T.Plane(new T.Vector3(0,1,0),-1e9);
  const cy=new T.Color(0x7ff4ff);
  ring=new T.Mesh(new T.TorusGeometry(1,.04,8,72),new T.MeshBasicMaterial({color:cy.clone().multiplyScalar(3),transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  disc=new T.Mesh(new T.CircleGeometry(1,56),new T.MeshBasicMaterial({color:cy.clone().multiplyScalar(1.3),transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide}));
  for(const m of [ring,disc]){m.rotation.x=-Math.PI/2;m.visible=false;m.frustumCulled=false;m.renderOrder=5;scene.add(m)}
  X.inst=true};
 const mats=o=>{const a=[];o.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material))a.push(m)});return a};
 // render the new model once with everything clipped away, so its program compiles now and not on first use
 X.warm=o=>{if(o)WQ.push(o)};
 function warmStep(cur){
  if(warmNow){for(const m of mats(warmNow))m.clippingPlanes=[BoltGLB.plane(TH)];if(warmNow!==cur)warmNow.visible=false;warmNow=null}
  const o=WQ.shift();if(!o||!KILL)return;if(o===cur)return;
  for(const m of mats(o))m.clippingPlanes=[KILL];o.visible=true;warmNow=o
 }
 function ready(i){return i===0?GLBR.ready:i<5?GLBV.has(i):GLBA.has(S.animal)}
 function cur(){if(P.mode===0)return GLBR.shown?['r',GLBR.root()]:null;if(P.mode<5)return GLBV.shown?['v'+GLBV.shown,GLBV.root()]:null;return GLBA.shown?['a'+GLBA.shown,GLBA.root()]:null}
 function measure(o){let lo=0,hi=P.mode===5?((ANIM[S.animal]||{}).h||3):P.mode===0?3.25:2.5,w=1.6;
  try{const b=new TH.Box3().setFromObject(o),sz=b.getSize(new TH.Vector3());
   if(isFinite(sz.y)&&sz.y>.4&&sz.y<40){lo=b.min.y-P.y;hi=b.max.y-P.y;w=Math.max(sz.x,sz.z)*.5}}catch(e){}
  top=hi+.12;bot=lo-.06;rad=clamp(w*1.08,.8,9)}
 const spark=(x,y,z,vx,vy,vz,L,s)=>{if(typeof BFX!=='undefined'&&BFX.ok())BFX.P({x,y,z,vx,vy,vz,L,s0:s,s1:.04,c0:BFX.C(0x8ff6ff,2.4),a:1,f:3,fi:.03})};
 X.step=(dt,t)=>{if(!X.inst)return;const plane=BoltGLB.plane(TH),low=S.gfx==='low';
  const c=low?null:cur(),k=c?c[0]:'';warmStep(c&&c[1]);
  if(k!==key){key=k;if(c&&state==='play'&&player.vis){root=c[1];measure(root);r=0}else r=1}
  if(!low&&state==='play'&&F.list){
   // never let the old parts show: the previous form while the new one comes in,
   const pv=P.prev;if(t<1&&pv!=null&&pv!==P.mode&&F.list[pv]&&ready(pv))F.list[pv].vis=false;
   // and the new form if its model is somehow not loaded yet (hold an energy shell, up to 4 s)
   const fm=F.list[P.mode],wk=P.mode+':'+(P.mode===5?S.animal:'');
   if(fm&&!k&&player.vis&&!ready(P.mode)){if(waitK!==wk){waitK=wk;waitT=time}
    if(time-waitT<4){fm.vis=false;for(let i=0;i<3;i++){const q=BFX.rdir?BFX.rdir():[0,1,0];spark(P.x+q[0]*1.5,P.y+1.5+q[1]*1.5,P.z+q[2]*1.5,-q[2]*2,1,q[0]*2,.45,.35)}}}
   else waitK=''
  }
  if(r<1&&root&&!low){
   r=Math.min(1,r+dt/DUR);const e=r*r*(3-2*r),h=P.y+top+(bot-top)*e,a=Math.sin(Math.PI*Math.min(1,r*1.08));
   plane.constant=-h;
   ring.visible=disc.visible=true;ring.position.set(P.x,h,P.z);disc.position.set(P.x,h,P.z);
   ring.scale.setScalar(rad*(1+.06*Math.sin(time*30)));disc.scale.setScalar(rad*.97);
   ring.material.opacity=a;disc.material.opacity=.22*a;
   for(let i=0;i<3;i++){const ang=Math.random()*Math.PI*2,cx=Math.cos(ang),sz=Math.sin(ang);spark(P.x+cx*rad,h,P.z+sz*rad,cx*1.4,(Math.random()-.3)*1.5,sz*1.4,.35,.28)}
  }else{plane.constant=1e6;ring.visible=disc.visible=false}
 };
 return X
})();

const BFX=(()=>{
 const F={inst:false};
 let TH=null,atlas=null,A=null,N=null,light=null;const RINGS=[],LT={k:0,t:9};
 const rn=(a,b)=>a+Math.random()*(b-a);
 const C=(h,k=1)=>[Math.pow(((h>>16)&255)/255,2.2)*k,Math.pow(((h>>8)&255)/255,2.2)*k,Math.pow((h&255)/255,2.2)*k];
 function rdir(){const z=rn(-1,1),a=rn(0,Math.PI*2),r=Math.sqrt(1-z*z);return[r*Math.cos(a),z,r*Math.sin(a)]}
 F.ok=()=>F.inst&&S.gfx!=='low';
 F.C=C;F.rn=rn;F.rdir=rdir;
 // ---- sprite atlas: 4 x 2 cells of 256 px ----
 // 0 glow, 1 smoke puff, 2 flame (points +x), 3 water drop, 4 star sparkle,
 // 5 streak (along +x), 6 ring, 7 electric bolt
 function drawAtlas(){const S2=256,cv=document.createElement('canvas');cv.width=S2*4;cv.height=S2*2;const x=cv.getContext('2d');
  let sd=91;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const cell=(i,fn)=>{x.save();x.translate((i%4)*S2,(i>>2)*S2);x.beginPath();x.rect(0,0,S2,S2);x.clip();fn(S2);x.restore()};
  const rad=(cx,cy,r,stops)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);for(const[o,c]of stops)g.addColorStop(o,c);x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fill()};
  cell(0,s=>rad(s/2,s/2,s/2,[[0,'rgba(255,255,255,1)'],[.16,'rgba(255,255,255,.9)'],[.4,'rgba(255,255,255,.32)'],[.7,'rgba(255,255,255,.08)'],[1,'rgba(255,255,255,0)']]));
  cell(1,s=>{for(let i=0;i<30;i++){const a=R()*6.283,r=Math.sqrt(R())*s*.22,px=s/2+Math.cos(a)*r,py=s/2+Math.sin(a)*r*.9,rr=s*(.11+R()*.13),v=210+((py<s/2?40:0)*R())|0;
    rad(px,py,rr,[[0,`rgba(${v},${v},${v},.5)`],[.65,`rgba(${v},${v},${v},.22)`],[1,`rgba(${v},${v},${v},0)`]])}
   rad(s*.42,s*.38,s*.22,[[0,'rgba(255,255,255,.35)'],[1,'rgba(255,255,255,0)']])});
  cell(2,s=>{// a teardrop tongue: wide soft tail on the left, bright tip on the right
   x.globalCompositeOperation='lighter';
   for(let i=0;i<26;i++){const u=i/25,px=s*(.18+.62*u),w=s*(.30*(1-u)+.05)*(.85+.3*R()),py=s/2+(R()-.5)*s*.06*(1-u);
    rad(px,py,w,[[0,`rgba(255,255,255,${.22+.2*u})`],[.6,`rgba(255,255,255,${.08+.06*u})`],[1,'rgba(255,255,255,0)']])}
   for(let i=0;i<10;i++){const px=s*(.25+.5*R()),py=s*(.38+.24*R());rad(px,py,s*.06,[[0,'rgba(255,255,255,.25)'],[1,'rgba(255,255,255,0)']])}});
  cell(3,s=>{x.fillStyle='rgba(255,255,255,.92)';x.beginPath();x.moveTo(s*.5,s*.1);x.bezierCurveTo(s*.62,s*.38,s*.8,s*.5,s*.8,s*.66);x.arc(s*.5,s*.66,s*.3,0,Math.PI);x.bezierCurveTo(s*.2,s*.5,s*.38,s*.38,s*.5,s*.1);x.fill();
   rad(s*.42,s*.62,s*.11,[[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,.92)']]);
   x.globalCompositeOperation='destination-out';rad(s*.56,s*.72,s*.2,[[0,'rgba(0,0,0,.35)'],[1,'rgba(0,0,0,0)']])});
  cell(4,s=>{rad(s/2,s/2,s*.24,[[0,'rgba(255,255,255,1)'],[.3,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);x.fillStyle='rgba(255,255,255,1)';
   for(const[a,l,w]of[[0,.48,.045],[Math.PI/2,.48,.045],[Math.PI/4,.26,.03],[-Math.PI/4,.26,.03]]){x.save();x.translate(s/2,s/2);x.rotate(a);x.beginPath();x.moveTo(-s*l,0);x.quadraticCurveTo(0,s*w,s*l,0);x.quadraticCurveTo(0,-s*w,-s*l,0);x.fill();x.restore()}});
  cell(5,s=>{const g=x.createLinearGradient(0,0,s,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.55,'rgba(255,255,255,.55)');g.addColorStop(.85,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
   x.fillStyle=g;x.beginPath();x.ellipse(s/2,s/2,s*.48,s*.11,0,0,Math.PI*2);x.fill();x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.ellipse(s*.62,s/2,s*.3,s*.035,0,0,Math.PI*2);x.fill()});
  cell(6,s=>{x.lineWidth=s*.06;x.strokeStyle='rgba(255,255,255,.95)';x.shadowColor='rgba(255,255,255,1)';x.shadowBlur=s*.06;x.beginPath();x.arc(s/2,s/2,s*.4,0,Math.PI*2);x.stroke();x.shadowBlur=0;
   rad(s/2,s/2,s*.42,[[0,'rgba(255,255,255,0)'],[.7,'rgba(255,255,255,.05)'],[.95,'rgba(255,255,255,.2)'],[1,'rgba(255,255,255,0)']])});
  cell(7,s=>{x.lineCap='round';x.lineJoin='round';x.shadowColor='rgba(255,255,255,1)';
   const bolt=(px,py,a,len,w,depth)=>{x.lineWidth=w;x.beginPath();x.moveTo(px,py);let cx=px,cy=py;const n=7;
    for(let i=1;i<=n;i++){const t=i/n;cx=px+Math.cos(a)*len*t+(R()-.5)*s*.09;cy=py+Math.sin(a)*len*t+(R()-.5)*s*.09;x.lineTo(cx,cy);if(depth&&R()<.3)bolt(cx,cy,a+(R()-.5)*1.6,len*.35,w*.6,0)}x.stroke()};
   x.strokeStyle='rgba(255,255,255,.5)';x.shadowBlur=s*.05;bolt(s*.08,s*.5,0,s*.84,s*.04,1);x.strokeStyle='rgba(255,255,255,1)';x.shadowBlur=0;sd=91;bolt(s*.08,s*.5,0,s*.84,s*.015,1)});
  const t=new TH.CanvasTexture(cv);t.colorSpace=TH.NoColorSpace;t.generateMipmaps=true;t.minFilter=TH.LinearMipmapLinearFilter;t.anisotropy=4;return t}
 const VS=`attribute vec3 iP;attribute vec4 iC;attribute vec4 iD;attribute vec3 iV;varying vec2 vUv;varying vec4 vC;
void main(){vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec2 q=position.xy;vec2 d=vec2(cos(iD.y),sin(iD.y));
 if(iD.w>0.){vec2 sv=vec2(dot(iV,R),dot(iV,U));float l=length(sv);if(l>1e-3)d=sv/l;q.x*=1.+iD.w*l;}
 vec2 r=vec2(q.x*d.x-q.y*d.y,q.x*d.y+q.y*d.x);vec3 wp=iP+(R*r.x+U*r.y)*iD.x;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 vec2 uu=uv*.96+.02;vUv=vec2((uu.x+mod(iD.z,4.))*.25,(uu.y+1.-floor(iD.z/4.))*.5);vC=iC;}`;
 const FS=`uniform sampler2D uT;varying vec2 vUv;varying vec4 vC;
void main(){vec4 t=texture2D(uT,vUv);float a=t.a*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*t.rgb,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
 // A pool of camera-facing sprites drawn in one instanced call.
 F.spriteSys=(scene,max,additive)=>{
  const g=new TH.InstancedBufferGeometry();
  g.setAttribute('position',new TH.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
  g.setAttribute('uv',new TH.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
  const data=new Float32Array(max*14),ib=new TH.InstancedInterleavedBuffer(data,14);ib.setUsage(TH.DynamicDrawUsage);
  g.setAttribute('iP',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('iC',new TH.InterleavedBufferAttribute(ib,4,3));
  g.setAttribute('iD',new TH.InterleavedBufferAttribute(ib,4,7));g.setAttribute('iV',new TH.InterleavedBufferAttribute(ib,3,11));g.instanceCount=0;
  const m=new TH.ShaderMaterial({uniforms:{uT:{value:atlas}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,blending:additive?TH.AdditiveBlending:TH.NormalBlending});
  const o=new TH.Mesh(g,m);o.frustumCulled=false;o.renderOrder=additive?8:7;scene.add(o);
  const sys={list:[],o,
   push(p){p.t=0;if(sys.list.length>=max)sys.list.shift();sys.list.push(p)},
   step(dt){const l=sys.list;let j=0;for(let i=0;i<l.length;i++){const p=l[i];p.t+=dt;if(p.t>=p.L)continue;
     const k=p.d?Math.max(0,1-p.d*dt):1;p.vx*=k;p.vy=p.vy*k-(p.g||0)*dt;p.vz*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.vr)p.r+=p.vr*dt;l[j++]=p}l.length=j},
   sync(show){const d=data,l=show?sys.list:[];let k=0;
    for(const p of l){const u=p.t/p.L,e=1-(1-u)*(1-u),sz=p.s0+((p.s1==null?p.s0:p.s1)-p.s0)*e;const c0=p.c0,c1=p.c1||c0;let r,gg,b;
     if(p.c2){const w=u<.5?u*2:(u-.5)*2,a0=u<.5?c0:c1,a1=u<.5?c1:p.c2;r=a0[0]+(a1[0]-a0[0])*w;gg=a0[1]+(a1[1]-a0[1])*w;b=a0[2]+(a1[2]-a0[2])*w}
     else{r=c0[0]+(c1[0]-c0[0])*u;gg=c0[1]+(c1[1]-c0[1])*u;b=c0[2]+(c1[2]-c0[2])*u}
     const al=(p.a==null?1:p.a)*Math.min(1,u/(p.fi||.08))*Math.pow(1-u,p.ap||1);
     d[k]=p.x;d[k+1]=p.y;d[k+2]=p.z;d[k+3]=r;d[k+4]=gg;d[k+5]=b;d[k+6]=al;d[k+7]=sz;d[k+8]=p.r||0;d[k+9]=p.f||0;d[k+10]=p.st||0;d[k+11]=p.vx||0;d[k+12]=p.vy||0;d[k+13]=p.vz||0;k+=14}
    g.instanceCount=k/14;if(ib.clearUpdateRanges){ib.clearUpdateRanges();ib.addUpdateRange(0,Math.max(14,k))}ib.needsUpdate=true}};
  return sys};
 // A flat glowing ring (shockwave, ripple or smoke ring) with any facing.
 function mkRing(scene){const m=new TH.ShaderMaterial({uniforms:{uC:{value:new TH.Vector3()},uA:{value:0},uW:{value:.12}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.DoubleSide,
   vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform vec3 uC;uniform float uA,uW;varying vec2 vU;void main(){float d=length(vU);float e=1.-smoothstep(.94,1.,d);
float r=e*smoothstep(1.-uW*2.4,1.-uW*.35,d);float inner=e*.16*smoothstep(.25,1.,d);float a=(r+inner)*uA;if(a<.004)discard;gl_FragColor=vec4(uC,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const o=new TH.Mesh(new TH.PlaneGeometry(2,2),m);o.frustumCulled=false;o.visible=false;o.renderOrder=8;scene.add(o);return{o,m,t:0,L:0}}
 F.install=(th,scene)=>{TH=th;atlas=drawAtlas();A=F.spriteSys(scene,4000,true);N=F.spriteSys(scene,2500,false);
  for(let i=0;i<28;i++)RINGS.push(mkRing(scene));
  light=new TH.PointLight(0xffa040,0,70,1.4);scene.add(light);F.inst=true};
 const P=o=>{if(!F.inst)return;(o.add===false?N:A).push(o)};F.P=P;
 F.ring=(x,y,z,nx,ny,nz,r0,r1,L,c,a,w,add)=>{if(!F.inst)return;let best=RINGS[0];for(const q of RINGS){if(q.t>=q.L){best=q;break}if(q.L-q.t<best.L-best.t)best=q}
  const q=best;q.t=0;q.L=L;q.r0=r0;q.r1=r1;q.a=a;q.o.position.set(x,y,z);const n=new TH.Vector3(nx,ny,nz).normalize();q.o.quaternion.setFromUnitVectors(new TH.Vector3(0,0,1),n);
  q.m.uniforms.uC.value.set(c[0],c[1],c[2]);q.m.uniforms.uW.value=w||.12;q.m.blending=add===false?TH.NormalBlending:TH.AdditiveBlending};
 F.flash=(x,y,z,hex,k)=>{if(!F.inst||k<LT.k*Math.exp(-LT.t*9)*.8)return;light.position.set(x,y,z);light.color.setHex(hex);LT.k=k;LT.t=0};
 F.step=dt=>{if(!F.inst||!dt)return;A.step(dt);N.step(dt);for(const q of RINGS)if(q.t<q.L)q.t+=dt;LT.t+=dt};
 F.sync=()=>{if(!F.inst)return;const on=F.ok();if(!on){A.list.length=0;N.list.length=0}A.sync(on);N.sync(on);
  for(const q of RINGS){if(!on||q.t>=q.L){q.o.visible=false;continue}const u=q.t/q.L,e=1-Math.pow(1-u,3),r=q.r0+(q.r1-q.r0)*e;q.o.visible=true;q.o.scale.set(r,r,r);q.m.uniforms.uA.value=q.a*Math.pow(1-u,1.4)*Math.min(1,u/.06)}
  light.intensity=on?160*LT.k*Math.exp(-LT.t*9):0};
 // ---- building blocks ----
 const glow=(x,y,z,s,c,L,a,s1)=>P({x,y,z,vx:0,vy:0,vz:0,L,s0:s,s1:s1==null?s*1.12:s1,c0:c,a:a==null?1:a,f:0,fi:.01,ap:1.5});
 const sparks=(x,y,z,dx,dy,dz,n,spd,L,c,spread,gr,c1)=>{for(let i=0;i<n;i++){const q=rdir();let vx=dx+q[0]*spread,vy=dy+q[1]*spread,vz=dz+q[2]*spread;const l=Math.hypot(vx,vy,vz)||1,sp=spd*rn(.55,1.1);
  P({x,y,z,vx:vx/l*sp,vy:vy/l*sp,vz:vz/l*sp,L:L*rn(.6,1.1),s0:rn(.28,.42),s1:.12,c0:c,c1:c1||C(0xff5a14,1.6),f:5,st:.07,g:gr||0,d:1.2,fi:.02})}};
 const smoke=(x,y,z,n,s0,s1,L,c0,c1,a,sp,rise)=>{for(let i=0;i<n;i++){const q=rdir();P({add:false,x:x+q[0]*s0*.3,y:y+Math.abs(q[1])*s0*.3,z:z+q[2]*s0*.3,vx:q[0]*sp,vy:Math.abs(q[1])*sp*.7+rise,vz:q[2]*sp,
  L:L*rn(.75,1.2),s0:s0*rn(.8,1.2),s1:s1*rn(.85,1.2),c0,c1,a,f:1,r:rn(0,6.3),vr:rn(-.8,.8),d:2.2,g:-rise*.4,fi:.12,ap:1.2})}};
 const fireball=(x,y,z,n,s0,s1,sp,L)=>{for(let i=0;i<n;i++){const q=rdir(),v=sp*rn(.4,1);P({x:x+q[0]*s0*.25,y:y+q[1]*s0*.2,z:z+q[2]*s0*.25,vx:q[0]*v,vy:Math.abs(q[1])*v*.8+v*.3,vz:q[2]*v,L:L*rn(.7,1.15),
  s0:s0*rn(.8,1.25),s1:s1*rn(.85,1.2),c0:C(0xfff2b8,3.6),c1:C(0xff8a24,2.4),c2:C(0xa3240c,.8),f:i%3?2:0,r:Math.PI/2+rn(-.7,.7),vr:rn(-1,1),d:3.5,fi:.04,ap:1.1})}};
 const gnd=(x,y,z)=>{const g=groundAt(x,z,y+2);return{g,near:y-g<3}};
 // ---- the generic explosion (cannon balls, mega, missiles, rocks) ----
 F.boom=(x,y,z,m=1,ring)=>{if(!F.ok())return false;const G=gnd(x,y,z);
  glow(x,y,z,8*m,C(0xfff4cf,5),.16);glow(x,y,z,15*m,C(0xff8f2e,2.4),.42,.75,19*m);
  fireball(x,y,z,Math.round(11*m),2*m,4.6*m,9*m,.6);
  sparks(x,y,z,0,.5,0,Math.round(18*m),24*m,.6,C(0xffd56a,3.2),1,14);
  smoke(x,y+1*m,z,Math.round(9*m),2.2*m,6.5*m,1.7,C(0x9aa0ad),C(0x3c3f4c),.62,4*m,1.6);
  if(G.near){for(let i=0;i<6;i++){const q=rdir();P({add:false,x:x+q[0]*2*m,y:G.g+.4,z:z+q[2]*2*m,vx:q[0]*7*m,vy:rn(.5,2),vz:q[2]*7*m,L:rn(.8,1.3),s0:1.6*m,s1:4.4*m,c0:C(0xd9c7a1),c1:C(0x8f7d62),a:.55,f:1,r:rn(0,6),d:3,fi:.06})}
   F.ring(x,G.g+.18,z,0,1,0,1*m,10*m,.6,ring||C(0x3ad8ff,2.4),.95,.12)}
  else P({x,y,z,vx:0,vy:0,vz:0,L:.45,s0:3*m,s1:18*m,c0:ring||C(0x3ad8ff,2.4),a:.9,f:6,fi:.02,ap:1.4});
  F.flash(x,y,z,0xffa040,1*m);return true};
 // ---- muzzle flashes ----
 F.muzzle=(k,t,f)=>{if(!F.ok())return;const x=t[0],y=t[1],z=t[2],fx=f[0],fz=f[2];
  if(k==='cannon'||k==='mega'){const m=k==='mega'?1.5:1;
   glow(x,y,z,3.4*m,C(0xfff2c4,4.5),.12);glow(x+fx*.9,y,z+fz*.9,6*m,C(k==='mega'?0xff4a3a:0xff8a2a,2.3),.22,.8);
   for(let i=0;i<4;i++){const sp=rn(14,26)*m;P({x,y,z,vx:fx*sp,vy:rn(-1,1),vz:fz*sp,L:rn(.1,.16),s0:1.5*m,s1:2.8*m,c0:C(0xfff0a6,4),c1:C(0xff6a1a,2),f:2,st:.012,d:6})}
   for(let i=0;i<7;i++){const sp=rn(3,8);P({add:false,x:x+fx*rn(.6,1.6),y:y+rn(-.2,.3),z:z+fz*rn(.6,1.6),vx:fx*sp+rn(-1.5,1.5),vy:rn(0,1.6),vz:fz*sp+rn(-1.5,1.5),L:rn(.8,1.3),s0:.9*m,s1:rn(2.5,3.5)*m,
    c0:C(0xeef1f7),c1:C(0x8d95a7),a:.6,f:1,r:rn(0,6.3),vr:rn(-1,1),d:2.2,g:-1.2,fi:.05})}
   F.ring(x+fx*1.7,y,z+fz*1.7,fx,0,fz,.5*m,3.6*m,.55,C(0xe8edf7,.9),.55,.16,false);
   sparks(x,y,z,fx,0,fz,7,20*m,.3,C(0xffd36a,3),.6);F.flash(x,y,z,0xffb060,.5*m)}
  else if(k==='plasma'){glow(x,y,z,3,C(0xe8fff0,4),.12);glow(x,y,z,6,C(0x46ff7a,2.6),.2,.8);
   for(let i=0;i<3;i++)P({x:x+fx*.6,y,z:z+fz*.6,vx:0,vy:0,vz:0,L:.12,s0:rn(2,3),s1:3.2,c0:C(0xbfffd0,3.2),f:7,r:rn(0,6.3),fi:.01});
   F.ring(x+fx*1.2,y,z+fz*1.2,fx,0,fz,.4,3.4,.4,C(0x46ff7a,2.4),.9,.14);sparks(x,y,z,fx,0,fz,8,18,.3,C(0xaaffc0,3),.7,0,C(0x1fd060,1.6));F.flash(x,y,z,0x66ff99,.5)}
  else if(k==='water'){glow(x,y,z,1.6,C(0x9fe6ff,1.4),.06,.7);
   for(let i=0;i<2;i++){const sp=rn(10,18);P({add:false,x,y,z,vx:fx*sp+rn(-2,2),vy:rn(1,4),vz:fz*sp+rn(-2,2),L:rn(.35,.55),s0:rn(.25,.4),s1:.18,c0:C(0xc4ecff),a:.95,f:3,g:16,fi:.02,st:.02})}
   if(Math.random()<.4)P({add:false,x:x+fx,y,z:z+fz,vx:fx*4,vy:.8,vz:fz*4,L:.5,s0:.8,s1:2.2,c0:C(0xcfefff),a:.22,f:1,r:rn(0,6),d:2})}
  else if(k==='fire'){glow(x,y,z,2.4,C(0xffb04a,2.6),.08,.8);
   for(let i=0;i<2;i++){const sp=rn(10,16);P({x,y,z,vx:fx*sp,vy:rn(0,1),vz:fz*sp,L:rn(.1,.16),s0:1,s1:1.8,c0:C(0xfff3b8,3.6),c1:C(0xff7a1a,2.2),f:2,st:.02,fi:.02})}
   if(Math.random()<.35)sparks(x,y,z,fx,.3,fz,1,12,.4,C(0xffc060,3),.5,-2)}
  else if(k==='missile'){glow(x,y,z,3,C(0xfff2c4,4),.12);glow(x,y,z,5.5,C(0xff8a2a,2.2),.2,.8);
   smoke(x-fx*.5,y,z-fz*.5,7,.9,3.2,1.3,C(0xf0f2f7),C(0x9198a8),.6,2.5,.8);sparks(x,y,z,fx,.2,fz,6,16,.3,C(0xffd36a,3),.7);F.flash(x,y,z,0xffb060,.4)}
  else if(k==='hyper'){glow(x,y,z,5,C(0xffffff,5),.2);glow(x,y,z,10,C(0x4fe6ff,3),.4,.8,13);
   F.ring(x+fx*1.5,y,z+fz*1.5,fx,0,fz,.6,7.5,.5,C(0x6fefff,3),1,.12);F.ring(x+fx*4,y,z+fz*4,fx,0,fz,.4,5,.4,C(0xd8fbff,3),.8,.1);
   sparks(x,y,z,fx,0,fz,18,30,.45,C(0xbff8ff,3.4),.5,0,C(0x1fb8ff,2));F.flash(x,y,z,0x6fefff,1.1)}};
 // ---- each frame for every shot in flight ----
 F.trail=s=>{if(!F.ok())return;const k=s.k,x=s.x,y=s.y,z=s.z;
  if(k==='ball'){const m=s.blast>5?1.45:1,red=s.blast>5,hc=red?C(0xff3050,3.2):C(0x38d6ff,3);glow(x,y,z,2.6*m,hc,.05,.85);P({x,y,z,vx:0,vy:0,vz:0,L:.05,s0:1.55*m,c0:hc,f:6,fi:.01,ap:.4,a:.95});
   if(Math.random()<.9)P({add:false,x:x+rn(-.2,.2),y:y+rn(-.2,.2),z:z+rn(-.2,.2),vx:rn(-.6,.6),vy:rn(0,.8),vz:rn(-.6,.6),L:rn(.7,1),s0:.9*m,s1:2.7*m,c0:C(0xeef1f6),c1:C(0x7a8294),a:.5,f:1,r:rn(0,6.3),vr:rn(-1,1),fi:.1})}
  else if(k==='water'){const u=1-Math.max(0,s.life)/1.4,w=1+u*.9;P({add:false,x,y,z,vx:s.vx,vy:s.vy,vz:s.vz,L:.05,s0:.95*w,c0:C(0xa8deff),a:.62,f:5,st:.03,fi:.01,ap:.3});
   P({x,y,z,vx:s.vx,vy:s.vy,vz:s.vz,L:.05,s0:1.2*w,c0:C(0x2f9dff,1.5),a:.55,f:5,st:.03,fi:.01,ap:.3});
   P({x,y,z,vx:s.vx,vy:s.vy,vz:s.vz,L:.05,s0:.42,c0:C(0xffffff,2.6),a:.9,f:5,st:.04,fi:.01,ap:.3});
   if(Math.random()<.18)P({x:x+rn(-.4,.4),y:y+rn(-.4,.4),z:z+rn(-.4,.4),vx:s.vx*.3,vy:rn(0,1),vz:s.vz*.3,L:rn(.25,.45),s0:rn(.35,.6),s1:.1,c0:C(0xd8f6ff,3.2),f:4,r:rn(0,6.3),fi:.05});
   if(Math.random()<.22)P({add:false,x,y,z,vx:s.vx*.55+rn(-2,2),vy:s.vy*.55+rn(0,2.5),vz:s.vz*.55+rn(-2,2),L:rn(.35,.6),s0:rn(.22,.34),s1:.15,c0:C(0xc4ecff),a:.95,f:3,g:16,fi:.02,st:.02});
   if(Math.random()<.12)P({add:false,x,y,z,vx:s.vx*.2,vy:.6,vz:s.vz*.2,L:.6,s0:.7,s1:2.2,c0:C(0xd8f2ff),a:.16,f:1,r:rn(0,6.3),d:2})}
  else if(k==='flame'){const u=1-Math.max(0,s.life)/.7,sz=.9+u*2.9;
   P({x:x+rn(-.3,.3),y:y+rn(-.3,.3),z:z+rn(-.3,.3),vx:s.vx*.12+rn(-1,1),vy:rn(.6,2.2),vz:s.vz*.12+rn(-1,1),L:rn(.18,.3),s0:sz*.75,s1:sz*1.3,c0:C(0xffe9a0,2.5),c1:C(0xff6a14,1.9),c2:C(0xa01a08,.85),f:u<.6?2:0,st:u<.6?.01:0,r:Math.PI/2+rn(-.4,.4),fi:.03});
   if(Math.random()<.2)P({x,y,z,vx:rn(-2,2)+s.vx*.2,vy:rn(2,5),vz:rn(-2,2)+s.vz*.2,L:rn(.4,.8),s0:.16,s1:.08,c0:C(0xffd070,3.2),c1:C(0xff4a10,1.6),f:5,st:.06,g:-3,fi:.02});
   if(u>.45&&Math.random()<.12)P({add:false,x,y:y+.5,z,vx:rn(-.5,.5),vy:rn(1.5,3),vz:rn(-.5,.5),L:rn(.8,1.2),s0:1.2,s1:3.4,c0:C(0x5a4a52),c1:C(0x2a2530),a:.32,f:1,r:rn(0,6.3),vr:rn(-1,1),fi:.15})}
  else if(k==='missile'){const v=Math.hypot(s.vx,s.vy,s.vz)||1,bx=x-s.vx/v*1.2,by=y-s.vy/v*1.2,bz=z-s.vz/v*1.2;
   glow(bx,by,bz,1.2,C(0xfff6d6,4.2),.04);glow(bx,by,bz,2.4,C(0xff7a20,2.6),.06,.8);
   P({x:bx,y:by,z:bz,vx:-s.vx/v*22,vy:-s.vy/v*22,vz:-s.vz/v*22,L:.08,s0:1,s1:.4,c0:C(0xfff0a0,3.6),c1:C(0xff6a1a,2),f:2,st:.02,fi:.01});
   P({add:false,x:bx,y:by,z:bz,vx:rn(-.8,.8),vy:rn(-.2,.8),vz:rn(-.8,.8),L:rn(1.2,1.8),s0:.8,s1:rn(2.6,3.6),c0:C(0xf6f7fb),c1:C(0x9aa0ad),a:.55,f:1,r:rn(0,6.3),vr:rn(-1,1),d:1.5,g:-.5,fi:.06})}
  else if(k==='plasma'){glow(x,y,z,3.2,C(0x4dff7c,2.5),.05,.95);glow(x,y,z,1.3,C(0xf0fff4,3.4),.05);
   P({x,y,z,vx:-s.vx*.04+rn(-1,1),vy:rn(-1,1),vz:-s.vz*.04+rn(-1,1),L:.35,s0:1.3,s1:.2,c0:C(0x7dff9a,2.4),f:0,fi:.02});
   if(Math.random()<.5)P({x:x+rn(-.8,.8),y:y+rn(-.8,.8),z:z+rn(-.8,.8),vx:0,vy:0,vz:0,L:.07,s0:rn(1.6,2.4),c0:C(0xc8ffd4,3.2),f:7,r:rn(0,6.3),fi:.01})}};
 // ---- hits ----
 F.hit=(k,x,y,z,strong)=>{if(!F.ok())return false;
  if(k==='water'){if(!strong&&Math.random()>.45)return true;const G=gnd(x,y,z),yy=G.near?G.g+.2:y,m=strong?1.3:1;
   for(let i=0;i<(strong?9:6);i++){const a=rn(0,6.3),sp=rn(2,5)*m;P({add:false,x,y:yy,z,vx:Math.cos(a)*sp,vy:rn(4,9)*m,vz:Math.sin(a)*sp,L:rn(.5,.85),s0:rn(.3,.5)*m,s1:.2,c0:C(0xc9eeff),a:.95,f:3,g:18,fi:.02,st:.015})}
   P({add:false,x,y:yy+.3,z,vx:0,vy:.6,vz:0,L:.7,s0:1,s1:2.8*m,c0:C(0xdff4ff),a:.28,f:1,r:rn(0,6.3)});glow(x,yy,z,1.8*m,C(0x8fe2ff,1.6),.12,.6);
   if(G.near&&Math.random()<.6)F.ring(x,G.g+.1,z,0,1,0,.3,2.6*m,.7,C(0xaee8ff,1.6),.7,.1);return true}
  if(k==='fire'){if(!strong&&Math.random()>.5)return true;const m=strong?1.25:1;fireball(x,y,z,Math.round(5*m),1.4*m,3.6*m,4*m,.5);
   sparks(x,y,z,0,1,0,6,9,.7,C(0xffc060,3.2),1,-1);smoke(x,y+1,z,2,1.4,3.6,1.2,C(0x5a4a52),C(0x2a2530),.35,1,1.8);if(strong)F.flash(x,y,z,0xff8a30,.35);return true}
  if(k==='plasma'){const G=gnd(x,y,z);glow(x,y,z,9,C(0xf0fff4,5),.16);glow(x,y,z,16,C(0x3dff70,2.6),.45,.75,20);
   for(let i=0;i<8;i++){const q=rdir();P({x:x+q[0]*2,y:y+q[1]*2,z:z+q[2]*2,vx:q[0]*3,vy:q[1]*3,vz:q[2]*3,L:rn(.12,.22),s0:rn(3,5.5),s1:6,c0:C(0xc8ffd4,3.4),f:7,r:Math.atan2(q[1],q[0])+rn(-.3,.3),fi:.01})}
   sparks(x,y,z,0,.4,0,16,22,.5,C(0xb8ffc8,3.2),1,6,C(0x18c050,1.6));
   if(G.near)F.ring(x,G.g+.18,z,0,1,0,1,9,.55,C(0x46ff7a,2.6),1,.12);else P({x,y,z,vx:0,vy:0,vz:0,L:.4,s0:2,s1:16,c0:C(0x46ff7a,2.6),f:6,fi:.02});
   F.flash(x,y,z,0x66ff99,1);return true}
  return false};
 // ---- the Hyper laser beam each frame (w = 0..1 width) and its front ----
 F.beam=(x0,y0,z0,x1,y1,z1,w,front)=>{if(!F.ok()||w<=0)return;const L=Math.hypot(x1-x0,y1-y0,z1-z0),n=Math.min(40,Math.ceil(L/5));
  for(let i=0;i<=n;i++){const t=i/n;P({x:x0+(x1-x0)*t+rn(-.3,.3),y:y0+(y1-y0)*t+rn(-.3,.3),z:z0+(z1-z0)*t+rn(-.3,.3),vx:0,vy:0,vz:0,L:.05,s0:4.2*w,c0:C(0x8ff2ff,2.2),f:0,fi:.01,ap:.5,a:.8})}
  if(front){glow(x1,y1,z1,8*w,C(0xd8fbff,4),.06);glow(x1,y1,z1,14*w,C(0x3ad8ff,2.4),.08,.7);sparks(x1,y1,z1,0,1,0,3,18,.4,C(0xbff8ff,3.4),1,8,C(0x1fb8ff,2));
   if(Math.random()<.25){const G=gnd(x1,y1,z1);if(G.near)F.ring(x1,G.g+.2,z1,0,1,0,1,8,.4,C(0x6fefff,2.6),.8,.1)}}};
 // ---- the held Galaxy beam each frame ----
 const GCOL=[C(0xd9a6ff,3),C(0xff7ad9,2.6),C(0xffffff,3.2),C(0x7aa8ff,2.6)];
 F.galaxy=(t,f,time)=>{if(!F.ok())return;const x=t[0],y=t[1],z=t[2],px=-f[2],pz=f[0];glow(x,y,z,4.5,C(0xc79bff,2.6),.05,.9);
  for(let i=0;i<9;i++){const s=rn(4,300),a=time*6+s*.05+rn(0,6.3),r=rn(4,12);
   P({x:x+f[0]*s+px*Math.cos(a)*r,y:y+Math.sin(a)*r,z:z+f[2]*s+pz*Math.cos(a)*r,vx:f[0]*rn(4,10),vy:rn(-1,1),vz:f[2]*rn(4,10),L:rn(.45,.9),s0:rn(.7,1.9),s1:.2,c0:GCOL[i&3],f:4,r:rn(0,6.3),vr:rn(-3,3),fi:.06})}
  if(Math.random()<.12)F.ring(x+f[0]*2,y,z+f[2]*2,f[0],0,f[2],.5,5,.35,C(0xc79bff,2.4),.8,.1);
  if(Math.random()<.22){const s=rn(40,280),bx=x+f[0]*s,bz=z+f[2]*s,G=gnd(bx,y,bz),by=Math.max(G.g+1,y-6);
   glow(bx,by,bz,7,C(0xffffff,3.5),.18);glow(bx,by,bz,13,C(0x9b6bff,2.4),.4,.7);
   for(let i=0;i<14;i++){const a=i/14*6.283,r=rn(1,3);P({x:bx+Math.cos(a)*r,y:by+rn(-1,1),z:bz+Math.sin(a)*r,vx:-Math.sin(a)*9+Math.cos(a)*4,vy:rn(0,3),vz:Math.cos(a)*9+Math.sin(a)*4,L:rn(.5,.9),s0:rn(.8,1.6),s1:.2,c0:GCOL[i&3],f:4,r:rn(0,6.3),vr:rn(-4,4),d:1.5})}
   if(G.near)F.ring(bx,G.g+.2,bz,0,1,0,1,9,.6,C(0xb07bff,2.4),.9,.1)}};
 return F})();
// ===== Omega ending: zoom all the way out to space, the Earth cracks and =====
// explodes, then the screen fades to black and the game starts over.
// Its own small scene and camera, drawn through the same bloom and grading.
const ENDX=(()=>{
 const E={on:false,T:0};let TH=null,R=null,sc=null,cam=null,grp=null,earth=null,clouds=null,atmo=null,glowS=null,uni=null,fxA=null,shR=null,shM=null,ptL=null,rings=[],SH=[],built=false,shake=0;
 const RAD=100;let IMP=null;const rn=(a,b)=>a+Math.random()*(b-a);
 E.install=(th,renderer)=>{TH=th;R=renderer};
 // 3D value noise, seamless on the sphere
 const hsh=(i,j,k)=>{let h=(i*374761393+j*668265263+k*2147483647)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295};
 function vn(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=x-i,v=y-j,w=z-k,a=u*u*(3-2*u),b=v*v*(3-2*v),c=w*w*(3-2*w);
  const L=(p,q,t)=>p+(q-p)*t,h=(di,dj,dk)=>hsh(i+di,j+dj,k+dk);
  return L(L(L(h(0,0,0),h(1,0,0),a),L(h(0,1,0),h(1,1,0),a),b),L(L(h(0,0,1),h(1,0,1),a),L(h(0,1,1),h(1,1,1),a),b),c)}
 const fbm=(x,y,z,o)=>{let s=0,am=.5,f=1,n=0;for(let i=0;i<o;i++){s+=vn(x*f,y*f,z*f)*am;n+=am;am*=.5;f*=2.03}return s/n};
 function earthTex(){const W=1024,H=512,mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
  const cm=mk(),cl=mk(),cc=mk(),xm=cm.getContext('2d'),xl=cl.getContext('2d'),xc=cc.getContext('2d');
  const im=xm.createImageData(W,H),il=xl.createImageData(W,H),ic=xc.createImageData(W,H),dm=im.data,dl=il.data,dc=ic.data;const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
  for(let j=0;j<H;j++){const lat=(.5-(j+.5)/H)*Math.PI,co=Math.cos(lat),sy=Math.sin(lat);
   for(let i=0;i<W;i++){const lon=(i+.5)/W*Math.PI*2,px=co*Math.cos(lon),pz=co*Math.sin(lon),k=(j*W+i)*4;
    const n=fbm(px*1.7+7,sy*1.7,pz*1.7,5),m=fbm(px*5+3,sy*5,pz*5,3),ice=Math.abs(sy)>.84+(m-.5)*.14;let r,g,b;
    if(ice){r=236;g=246;b=255}
    else if(n>.53){const h=(n-.53)/.25,dry=Math.max(0,m-.45)*2.2;r=lerp(lerp(52,96,h),214,dry*.7);g=lerp(lerp(176,132,h),184,dry*.6);b=lerp(lerp(70,60,h),110,dry*.5);
     if(hsh(i,j,7)>.988&&!ice){const q=200+55*hsh(i,j,9);dl[k]=255;dl[k+1]=q;dl[k+2]=120;dl[k+3]=255}}
    else{const d=Math.min(1,(.53-n)/.16);r=lerp(46,18,d);g=lerp(196,92,d);b=lerp(240,214,d)}
    dm[k]=r;dm[k+1]=g;dm[k+2]=b;dm[k+3]=255;
    const cv=fbm(px*3.2+40,sy*3.2,pz*3.2,4),ca=Math.max(0,Math.min(1,(cv-.55)*4.2));dc[k]=dc[k+1]=dc[k+2]=255;dc[k+3]=ca*235}}
  xm.putImageData(im,0,0);xl.putImageData(il,0,0);xc.putImageData(ic,0,0);
  // a soft glow around each city light
  xl.globalCompositeOperation='lighter';xl.filter='blur(1.5px)';xl.drawImage(cl,0,0);xl.filter='none';
  const T=c=>{const t=new TH.CanvasTexture(c);t.colorSpace=TH.SRGBColorSpace;t.anisotropy=8;return t};return{map:T(cm),lights:T(cl),clouds:T(cc)}}
 function crackTex(){const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,H);
  x.lineCap='round';x.lineJoin='round';
  const walk=(px,py,a,len,w,depth)=>{const pts=[[px,py]];let cx=px,cy=py;for(let i=0;i<len;i++){a+=rn(-.55,.55);cx+=Math.cos(a)*rn(6,14);cy+=Math.sin(a)*rn(4,10);pts.push([cx,cy]);if(depth&&Math.random()<.12)walk(cx,cy,a+rn(-1.3,1.3),len*.5|0,w*.6,depth-1)}
   for(const off of[-W,0,W]){x.lineWidth=w*3;x.strokeStyle='rgba(255,120,30,.35)';x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0]+off,p[1]):x.moveTo(p[0]+off,p[1]));x.stroke();
    x.lineWidth=w;x.strokeStyle='rgba(255,236,180,1)';x.stroke()}};
  for(let i=0;i<70;i++)walk(rn(0,W),rn(H*.08,H*.92),rn(0,6.3),rn(18,40)|0,rn(1.6,3.4),2);
  const t=new TH.CanvasTexture(c);t.colorSpace=TH.NoColorSpace;t.anisotropy=8;return t}
 function nebula(){const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#05030f';x.fillRect(0,0,W,H);
  x.globalCompositeOperation='lighter';for(let i=0;i<46;i++){const px=rn(0,W),py=rn(H*.15,H*.85),r=rn(60,220),col=['rgba(88,40,170,','rgba(40,70,190,','rgba(150,40,150,','rgba(30,120,170,'][i&3];
   const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,col+'.16)');g.addColorStop(1,col+'0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)}
  const t=new TH.CanvasTexture(c);t.colorSpace=TH.SRGBColorSpace;return t}
 function build(){built=true;sc=new TH.Scene();sc.background=new TH.Color(0x03020a);cam=new TH.PerspectiveCamera(45,1,1,30000);sc.add(cam);
  IMP=new TH.Vector3(.36,.42,.83).normalize();const sun=new TH.Vector3(-.55,.35,.76).normalize();
  const tx=earthTex(),cr=crackTex();
  sc.add(new TH.Mesh(new TH.SphereGeometry(12000,48,24),new TH.MeshBasicMaterial({map:nebula(),side:TH.BackSide,depthWrite:false,fog:false})));
  {const n=3200,p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){const z=rn(-1,1),a=rn(0,6.3),r=Math.sqrt(1-z*z),d=rn(8000,11000);p[i*3]=r*Math.cos(a)*d;p[i*3+1]=z*d;p[i*3+2]=r*Math.sin(a)*d;
    const k=rn(.5,1.6),tint=[[1,1,1],[.7,.8,1],[1,.75,.95],[.8,1,1]][i&3];c[i*3]=tint[0]*k;c[i*3+1]=tint[1]*k;c[i*3+2]=tint[2]*k}
   const g=new TH.BufferGeometry();g.setAttribute('position',new TH.BufferAttribute(p,3));g.setAttribute('color',new TH.BufferAttribute(c,3));
   sc.add(new TH.Points(g,new TH.PointsMaterial({size:1.7,sizeAttenuation:false,vertexColors:true,depthWrite:false})))}
  grp=new TH.Group();sc.add(grp);
  uni={uMap:{value:tx.map},uLights:{value:tx.lights},uCrack:{value:cr},uSun:{value:sun},uImp:{value:IMP},uCam:{value:new TH.Vector3()},uShock:{value:0},uBurn:{value:0},uCrackR:{value:0},uHeat:{value:0}};
  earth=new TH.Mesh(new TH.SphereGeometry(RAD,160,80),new TH.ShaderMaterial({uniforms:uni,
   vertexShader:'varying vec3 vN,vW;varying vec2 vUv;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`uniform sampler2D uMap,uLights,uCrack;uniform vec3 uSun,uImp,uCam;uniform float uShock,uBurn,uCrackR,uHeat;varying vec3 vN,vW;varying vec2 vUv;
void main(){vec3 n=normalize(vN);vec3 c=texture2D(uMap,vUv).rgb;float l=dot(n,uSun),day=smoothstep(-.18,.3,l);
 vec3 col=c*(.05+1.05*max(l,0.))+c*vec3(.35,.2,.7)*.16*(1.-day)+texture2D(uLights,vUv).rgb*(1.-day)*1.6;
 vec3 v=normalize(uCam-vW);float fr=pow(1.-max(dot(n,v),0.),3.);col+=vec3(.3,.65,1.)*fr*(.35+.9*day);
 float a=acos(clamp(dot(n,uImp),-1.,1.));
 col=mix(col,vec3(1.,.36,.08)*1.5+vec3(1.,.85,.5)*2.5*smoothstep(uBurn*.7,0.,a),1.-smoothstep(uBurn-.07,uBurn,a));
 col+=vec3(.75,.97,1.)*3.2*exp(-pow((a-uShock)/.045,2.))*step(.001,uShock);
 float k=texture2D(uCrack,vUv).r*(1.-smoothstep(uCrackR-.18,uCrackR,a));col+=vec3(1.,.42,.1)*k*(2.2+4.*uHeat);
 col+=vec3(1.,.38,.12)*uHeat*uHeat*.55;
 gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));grp.add(earth);
  clouds=new TH.Mesh(new TH.SphereGeometry(RAD*1.014,128,64),new TH.ShaderMaterial({uniforms:{uC:{value:tx.clouds},uSun:{value:sun},uImp:{value:IMP},uBurn:uni.uBurn},transparent:true,depthWrite:false,
   vertexShader:'varying vec3 vN;varying vec2 vUv;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform sampler2D uC;uniform vec3 uSun,uImp;uniform float uBurn;varying vec3 vN;varying vec2 vUv;void main(){vec3 n=normalize(vN);float l=max(dot(n,uSun),0.),a=acos(clamp(dot(n,uImp),-1.,1.));
float al=texture2D(uC,vUv).a*.9*smoothstep(uBurn,uBurn+.12,a);gl_FragColor=vec4(vec3(.08+.95*l),al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));grp.add(clouds);
  atmo=new TH.Mesh(new TH.SphereGeometry(RAD*1.08,96,48),new TH.ShaderMaterial({uniforms:{uHeat:uni.uHeat},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.BackSide,
   vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float uHeat;varying vec3 vN;void main(){float i=pow(max(0.,.78+dot(vN,vec3(0.,0.,1.))),3.2);gl_FragColor=vec4(mix(vec3(.25,.62,1.),vec3(1.,.45,.15),uHeat)*1.6,i);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));grp.add(atmo);
  sc.add(new TH.AmbientLight(0x6070a0,.5));const dl=new TH.DirectionalLight(0xffffff,2.6);dl.position.copy(sun).multiplyScalar(1000);sc.add(dl);
  ptL=new TH.PointLight(0xff7a30,0,2500,1.2);sc.add(ptL);
  fxA=BFX.spriteSys(sc,3500,true);
  // crust chunks (lit) and glowing core chunks
  const geo=new TH.DodecahedronGeometry(1,0);
  shR=new TH.InstancedMesh(geo,new TH.MeshStandardMaterial({roughness:.75,metalness:0,flatShading:true}),170);
  shM=new TH.InstancedMesh(geo,new TH.MeshBasicMaterial({color:new TH.Color(3.2,1.1,.25)}),80);
  const cols=[0x3fbf4a,0x2f8f3c,0x1b6fd6,0x39a9ff,0x8a6a44,0xd9c48a,0xeef6ff];const c=new TH.Color();
  for(let i=0;i<shR.count;i++){c.setHex(cols[(Math.random()*cols.length)|0]);shR.setColorAt(i,c)}
  for(const m of[shR,shM]){m.visible=false;m.frustumCulled=false;sc.add(m)}
  for(let i=0;i<3;i++){const m=new TH.ShaderMaterial({uniforms:{uC:{value:new TH.Vector3()},uA:{value:0}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.DoubleSide,
    vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uC;uniform float uA;varying vec2 vU;void main(){float d=length(vU),e=1.-smoothstep(.95,1.,d),a=e*(smoothstep(.72,.97,d)+.12*smoothstep(.3,1.,d))*uA;if(a<.003)discard;gl_FragColor=vec4(uC,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});const o=new TH.Mesh(new TH.PlaneGeometry(2,2),m);o.visible=false;o.frustumCulled=false;sc.add(o);rings.push({o,m})}}
 E.start=()=>{if(!TH)return false;try{if(!built)build()}catch(e){console.warn('omega ending off',e);return false}
  E.on=true;E.T=0;E.boomed=false;E.text=false;E.reload=false;shake=0;SH.length=0;earth.visible=clouds.visible=atmo.visible=true;grp.scale.setScalar(1);shR.visible=shM.visible=false;
  for(const r of rings)r.o.visible=false;fxA.list.length=0;for(const k of['uShock','uBurn','uCrackR','uHeat'])uni[k].value=0;
  if(R3S&&R3S.ao)R3S.ao.enabled=false;return true};
 const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
 function boom(){E.boomed=true;earth.visible=clouds.visible=atmo.visible=false;const C=BFX.C,P=o=>fxA.push(o);
  P({x:0,y:0,z:0,vx:0,vy:0,vz:0,L:1.1,s0:500,s1:1600,c0:C(0xffffff,6),f:0,fi:.01,ap:1.6});
  P({x:0,y:0,z:0,vx:0,vy:0,vz:0,L:2.4,s0:420,s1:1100,c0:C(0xffb050,3),c1:C(0xff4a20,1.5),f:0,fi:.02,ap:1.3});
  for(let i=0;i<70;i++){const d=BFX.rdir(),r=rn(30,95),v=rn(25,110);P({x:d[0]*r,y:d[1]*r,z:d[2]*r,vx:d[0]*v,vy:d[1]*v,vz:d[2]*v,L:rn(1.4,2.8),s0:rn(40,80),s1:rn(120,220),
   c0:C(0xfff2b8,3.4),c1:C(0xff8a24,2.4),c2:C(0x8a1c0a,.6),f:i%3?2:0,r:rn(0,6.3),vr:rn(-.6,.6),d:.6,fi:.03})}
  for(let i=0;i<260;i++){const d=BFX.rdir(),v=rn(120,360);P({x:d[0]*RAD*.8,y:d[1]*RAD*.8,z:d[2]*RAD*.8,vx:d[0]*v,vy:d[1]*v,vz:d[2]*v,L:rn(1.6,3.2),s0:rn(5,9),s1:2,
   c0:C(0xffe2a0,3.4),c1:C(0xff5a14,1.8),f:5,st:.012,d:.3,fi:.02})}
  const GC=[C(0xd9a6ff,3),C(0xff7ad9,2.8),C(0xffffff,3),C(0x6fefff,2.8)];
  for(let i=0;i<120;i++){const d=BFX.rdir(),v=rn(60,200);P({x:d[0]*RAD,y:d[1]*RAD,z:d[2]*RAD,vx:d[0]*v,vy:d[1]*v,vz:d[2]*v,L:rn(2,3.6),s0:rn(8,18),s1:2,c0:GC[i&3],f:4,r:rn(0,6.3),vr:rn(-2,2),d:.4,fi:.05})}
  const m4=new TH.Matrix4(),q=new TH.Quaternion(),s=new TH.Vector3(),p=new TH.Vector3();
  for(const [mesh,core] of[[shR,0],[shM,1]])for(let i=0;i<mesh.count;i++){const d=new TH.Vector3(...BFX.rdir()),r=core?rn(10,70):rn(70,98),v=core?rn(30,90):rn(45,130);
   SH.push({m:mesh,i,p:d.clone().multiplyScalar(r),v:d.multiplyScalar(v),ax:new TH.Vector3(...BFX.rdir()),w:rn(-2.5,2.5),a:rn(0,6.3),s:core?rn(4,10):rn(5,15)})}
  shR.visible=shM.visible=true;
  rings[0].o.quaternion.setFromUnitVectors(new TH.Vector3(0,0,1),new TH.Vector3(.18,1,.12).normalize());rings[1].o.quaternion.copy(rings[0].o.quaternion);
  rings[2].o.quaternion.setFromUnitVectors(new TH.Vector3(0,0,1),new TH.Vector3(-.5,.6,.6).normalize());
  rings[0].m.uniforms.uC.value.set(...C(0xffd080,3));rings[1].m.uniforms.uC.value.set(...C(0x6fefff,2.6));rings[2].m.uniforms.uC.value.set(...C(0xd08bff,2.4));
  for(const r of rings)r.o.visible=true;shake=1;ptL.intensity=0;if(typeof SFX!=='undefined'){SFX.omega();SFX.boom()}}
 E.step=dt=>{if(!E.on)return;E.T+=dt;const T=E.T;
  // white flash clears, then the explosion seen from orbit spreads
  if(T<.9)fade(1-T/.9,'#fff','');
  uni.uShock.value=1.05*ease(T/3.2);uni.uBurn.value=Math.max(0,uni.uShock.value-.14)*.92;
  uni.uCrackR.value=T<1.4?0:Math.PI*ease((T-1.4)/2.6);uni.uHeat.value=T<2.7?0:Math.min(1,(T-2.7)/1.5);
  if(!E.boomed){const h=uni.uHeat.value;grp.scale.setScalar(1+.035*h*h+.012*h*Math.sin(T*40));clouds.rotation.y+=dt*.02;
   if(Math.random()<.35+h)fxA.push({x:IMP.x*RAD*1.02,y:IMP.y*RAD*1.02,z:IMP.z*RAD*1.02,vx:IMP.x*rn(4,14),vy:IMP.y*rn(4,14),vz:IMP.z*rn(4,14),L:rn(.5,1),s0:rn(6,12)*(1+uni.uShock.value*3),s1:rn(16,26)*(1+uni.uShock.value*3),
    c0:BFX.C(0xfff2c0,3),c1:BFX.C(0xff7a20,2),c2:BFX.C(0x80180a,.5),f:0,fi:.05})}
  if(!E.boomed&&T>=4.3)boom();
  if(E.boomed){const t=T-4.3;const m4=new TH.Matrix4(),q=new TH.Quaternion(),sv=new TH.Vector3();
   for(const s of SH){s.p.addScaledVector(s.v,dt);s.a+=s.w*dt;q.setFromAxisAngle(s.ax,s.a);sv.setScalar(s.s);m4.compose(s.p,q,sv);s.m.setMatrixAt(s.i,m4)}shR.instanceMatrix.needsUpdate=shM.instanceMatrix.needsUpdate=true;
   rings[0].o.scale.setScalar(RAD*(1.1+11*ease(t/2.6)));rings[0].m.uniforms.uA.value=Math.max(0,1-t/2.6);
   rings[1].o.scale.setScalar(RAD*(1+7*ease(t/3.4)));rings[1].m.uniforms.uA.value=Math.max(0,1-t/3.4)*.9;
   rings[2].o.scale.setScalar(RAD*(1+5*ease(t/3)));rings[2].m.uniforms.uA.value=Math.max(0,1-t/3)*.7;
   ptL.intensity=2600*Math.exp(-t*1.4);shake=Math.max(0,1-t*.9)}
  fxA.step(dt);
  // the camera starts just above the blast and zooms all the way out
  const z1=ease(T/4.2),side=new TH.Vector3(-.42,.16,.05),dir=IMP.clone().add(side.multiplyScalar(z1)).normalize();
  let d=RAD*(1.12+3.6*z1);if(T>4.3)d+=RAD*.5*(T-4.3);
  cam.position.copy(dir).multiplyScalar(d);const look=IMP.clone().multiplyScalar(RAD*(1-z1));
  if(shake>0)cam.position.add(new TH.Vector3(rn(-1,1),rn(-1,1),rn(-1,1)).multiplyScalar(shake*6));cam.lookAt(look);uni.uCam.value.copy(cam.position);
  // fade to black, then the message, then start over
  if(T>7.4&&T<9.4)fade((T-7.4)/2,'#000','');
  if(T>=9.4&&!E.text){E.text=true;fade(1,'#000','Everything is gone... time for a brand-new adventure!')}
  if(T>=13&&!E.reload){E.reload=true;location.reload()}};
 E.render=comp=>{cam.aspect=W_/H_;cam.updateProjectionMatrix();fxA.sync(true);
  if(comp){const rp=comp.passes[0],s0=rp.scene,c0=rp.camera;rp.scene=sc;rp.camera=cam;comp.render();rp.scene=s0;rp.camera=c0}else R.render(sc,cam)};
 return E})();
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
  Fs.rotors.push(kid(heli,rm,[0,3.75,2.0]),kid(heli,rm,[0,3.75,-2.5]));Fs.gunMount=kid(heli,ownMesh(g=>{g.add(SPHL,col(0x39424e),Z3,[.34,.3,.34]);g.add(BOX,col(0x39424e),[0,.22,0],[.3,.2,.5])},PANEL),[0,.88,2.75]);Fs.gunSpin=kid(heli,gunMesh(3,1.3,.1),[0,.78,2.85]);Fs.tailRotor=kid(heli,ownMesh(g=>{g.add(BOX,col(0x39424e),Z3,[.06,1.8,.2]);g.add(BOX,col(0x39424e),Z3,[.06,.2,1.8])}),[.25,3.6,-7.4])}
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
  Fs.gunMount=kid(heli,ownMesh(g=>{g.add(SPHL,col(0x39424e),Z3,[.3,.26,.3]);g.add(BOX,col(0x39424e),[0,.2,0],[.26,.18,.42])},PANEL),[0,.92,1.9]);Fs.gunSpin=kid(heli,gunMesh(3,1.1,.09),[0,.84,2.0])}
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
function buildForms(){for(const k of player.kids)freeTree(k);player.kids.length=0;F=makeFormSet(S.colors,{root:player,style:'m',car:'sport',own:Object.assign({},S.own,{boatK:S.boatK})});F.animal=kid(player);F.list.push(F.animal);try{buildAnimal()}catch(e){}rebuildStatues();GLBR.recolor()}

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
const wheelRim=torP(.122,20,5);
const townWheel=build(g=>{
 g.add(CYL20,ink,Z3,[.42,.32,.42],[0,0,Math.PI/2]);
 for(const s of [-1,1]){
  g.add(CYL,iris,[s*.167,0,0],[.28,.03,.28],[0,0,Math.PI/2]);
  g.add(wheelRim,ice,[s*.192,0,0],[.234,.234,.234],[0,Math.PI/2,0])
 }
});
const townCars=['hatch','sedan','suv'].map((style,i)=>build(g=>{
 const paint=[0xffc627,0x10c8cb,0x994ce3][i],shape=CARSTY[style];
 realCarGeo(g,style,paint,{mean:true});
 const [zf,yf]=shape.body[shape.body.length-1];
 // Body-coloured roof rails with recessed side windows.
 const mid=shape.cab[2];
 for(const side of [-1,1]){
  g.add(BOX,col(paint,.38),[side*mid[2],mid[1],mid[0]],[.08,mid[3]*1.89,.16]);
  g.add(BOX,lilac,[side*shape.W,.45,0],[.045,.12,shape.wb*1.13])
 }
 g.add(RB(shape.W*1.4,.14,.19,.065),lilac,[0,yf-.18,zf-.025]);
 for(const s of [-1,1]){
  g.add(RB(.44,.24,.14,.063),ice,[s*shape.W*.62,yf+.09,zf]);
  g.add(BOX,rose,[s*shape.W*.65,yf+.14,shape.body[0][0]],[.36,.15,.09]);
  if(i===2)g.add(BOX,iris,[s*.59,2.21,-.36],[.09,.14,1.62])
 }
}));
const KCARS=['sedan','hatchback-sports','van','taxi','truck','suv','sedan-sports','police','sedan','taxi','delivery','suv-luxury','ambulance','garbage-truck','firetruck','van'],KCS=1.7;
(kon('kc')&&window.KM_CARS?KCARS:TTYPES).forEach((type,i)=>{
 // Preserve each original route, traffic radius and random sequence.
 const ki=kon('kc')&&window.KM_CARS&&KM_CARS[type];
 const rs=['sedan','hatchback-sports','van','taxi','truck','suv','sedan-sports','police','suv-luxury'].includes(type);
 const root=addRoot(node(townCars[i%3])),shape=CARSTY[['hatch','sedan','suv'][i%3]],wr=shape.wr,wh=[];
 for(const side of [-1,1])for(const z of shape.wz){
  const wheel=kid(root,townWheel,[side*shape.W,wr,z]);wheel.s=[wr/.42,wr/.42,wr/.42];wh.push(wheel)
 }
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
// Sheet characters. Keep the missionaries' separate personParts / MISSG pipeline.
const people55=(()=>{
 const navy=0x243052,ink=0x191d37,red=0xe43743,teal=0x18a9bb,white=0xfffbf4,cyan=0x52f7ff;
 const looks={
  frang:     [0xd9915a,0x3b2324,red,navy,navy,1.01],
  shauncie:  [0xa76140,0x341e2b,navy,navy,white,.98],
  genfer:    [0xffc590,0x452333,0x50b9bc,0x56bfc0,white,.97],
  jermole:   [0xf5ad77,0x42232a,navy,navy,navy,1],
  slipstream:[0xe7a274,0xdedce3,white,ink,0x232337,1.02],
  kid:       [0xbf7749,0x39202a,0xffbf20,navy,0x285494,.82],
  parent:    [0xffba88,0x66312a,0x995dc1,0x48699e,0x9871b6,1],
  elder:     [0xbb7949,0xdedce3,0x30694d,0xc59560,0x4a3132,.98],
  jogger:    [0xa96340,0x351d2a,teal,navy,0xeb4947,1.01]
 };
 const types=new Map(),ball=sphP(14,10),face=sphP(26,18),ring=torP(.087,26,6);
 function sculpt(id,distant=false){
  const [skin,hair,shirt,pants,shoe,scale]=looks[id];
  const mech=id==='frang',mgr=id==='shauncie',med=id==='genfer',tech=id==='jermole',boss=id==='slipstream';
  const child=id==='kid',mum=id==='parent',old=id==='elder',run=id==='jogger';
  const crew=mech||mgr||med||tech||boss,female=mgr||med||mum||run;
  const shoulder=mech?.269:boss?.235:child?.239:tech?.21:.217,hip=mech?.147:.119;
  const parts=[],pivots=[],names=[];
  let g;
  function part(name,x,y){
   names.push(name);pivots.push([x,y,0]);parts.push(g=new GB(NOO))
  }
  const orb=(c,x,y,z,w,h,d,angle=0,pr=ball,gl=0)=>g.add(pr,col(c,gl),[x,y,z],[w,h,d],[0,0,angle]);
  const patch=(c,x,y,z,w,h,d,angle=0,gl=0)=>g.add(RB(w,h,d,.024),col(c,gl),[x,y,z],O3,[0,0,angle]);
  const cloth=(c,rows,x=0,z=0)=>g.add(loftP(rows.map(([y,w,d,dx=0,dz=0])=>[y,dx,-dz,w,d,2.55]),rows.length>10?28:16),col(c),[x,0,z],O3,VERT);
  const cord=(c,pts,r,gl=0)=>ztube(g,col(c,gl),pts,typeof r==="number"?pts.map(()=>r):r,{seg:7,sub:2,side:[0,0,1]});
  const light=(x,y,z,w)=>patch(cyan,x,y,z,w,.019,.012,0,1);
  part('body',0,0);
  // Distant pedestrians keep their own joint motion and outfit colors.
  // Use the same six slots as the close mesh and omit face-sized trim.
  if(distant){
   const egg=sphP(8,5);
   orb(shirt,0,1.158,0,.238,.328,.166,0,egg);
   orb(pants,0,.87,0,.219,.11,.14,0,egg);
   orb(skin,0,1.46,0,.088,.147,.085,0,egg);
   part('head',0,1.489);
   orb(skin,0,.23,0,.219,.24,.21,0,egg);
   orb(hair,0,.373,-.022,.246,.181,.227,0,egg);
   if(mum||run)orb(hair,.04,.241,-.137,.265,.207,.152,0,egg);
   for(const s of [1,-1]){
    part(s>0?'legL':'legR',s*hip,.878);
    g.add(CYL7,col(child?skin:pants),[0,-.37,0],[.098,.8,.098]);
    if(child)g.add(CYL7,col(pants),[0,-.12,0],[.122,.31,.12]);
    orb(shoe,0,-.778,.045,.12,.099,.19,0,egg);
    part(s>0?'armL':'armR',s*shoulder,1.319);
    orb(shirt,s*.068,-.174,0,.09,.26,.09,s*.31,egg);
    orb(child||run?skin:shirt,s*.115,-.41,0,.07,.16,.07,s*.26,egg);
    orb(skin,s*.16,-.561,.04,.071,.095,.064,0,egg)
   }
   return parts
  }
  const waist=mech?.244:old?.229:child?.218:.183,chest=shoulder+.026;
  orb(skin,0,1.51,0,.085,.148,.085);
  cloth(pants,[[.788,hip*1.32,.109],[.83,hip*1.74,.137],[.955,waist,.15],[.98,waist*.89,.125]]);
  cloth(shirt,[[med?.7:.886,med?.26:waist+.022,.158],[.96,waist+.01,.159],[1.09,waist,.148],
    [1.25,chest,.17],[1.346,chest,.155],[1.4,shoulder-.03,.121],[1.451,.096,.092]]);
  if(child||old){
   cloth(shirt,[[.887,waist+.025,.161],[.932,waist+.025,.163]])
  }
  if((crew&&!med)||mum){
   cloth(mech||tech||mum?0x493642:white,[[.937,waist+.025,.17],[1.003,waist+.023,.17]]);
   patch(0xaeb7ca,0,.972,.176,.094,.061,.025)
  }
  if(old)cloth(0x214f3c,[[.886,.244,.158],[.953,.24,.166]]);
  if(mech){
   patch(navy,0,1.112,.146,.345,.253,.066);
   patch(ink,0,1.132,.181,.212,.126,.016);
   light(0,1.165,.195,.115);
   patch(0xffb82e,.19,.982,.153,.064,.133,.056)
  }else if(med){
   patch(white,0,.91,.158,.369,.419,.035);
   cloth(white,[[1.066,.201,.17],[1.107,.201,.17]]);
   light(-.108,1.302,.163,.076);
   patch(0xe7e8f2,-.082,.915,.18,.154,.142,.023);
   light(-.082,.946,.196,.081)
  }else if(mum){
   patch(0xffeaca,0,1.196,.151,.154,.428,.035);
   for(let i=0;i<4;i++)orb(white,-.095,1.04+.087*i,.177,.014,.014,.009,0,SPHL)
  }else if(child){
   patch(teal,-.083,1.24,.17,.078,.024,.013,.84);
   patch(teal,-.128,1.237,.16,.043,.02,.014,.84)
  }else if(!old){
   cloth(boss?ink:shirt,[[1.38,.119,.114],[1.49,.113,.11]]);
   patch(boss?ink:white,0,1.217,.166,boss?.112:.014,.418,.026);
   if(run)cord(white,[[0,1.36,.156],[0,1.426,.109],[0,1.48,.108]],.009);
   if(boss)for(const s of [-1,1])patch(red,s*.176,.97,.137,.075,.052,.046);
   if(tech||mgr)light(-.102,1.298,.175,.083)
  }
  for(const s of [-1,1]){
   if(mech){
    patch(navy,s*.157,1.313,.14,.075,.258,.051,-s*.26);
    patch(0xc2c8d5,s*.147,1.309,.171,.09,.061,.018,-s*.26);
    patch(ink,s*.147,1.309,.184,.058,.029,.012,-s*.26);
    patch(0x47323a,s*.242,.904,.101,.104,.177,.114);
    patch(0xe7a542,s*.25,.94,.168,.023,.077,.028)
   }
   if(tech||boss||mgr){
    patch(red,s*(shoulder-.042),1.383,.094,.132,.045,.064,-s*.47);
    if(!boss)patch(white,s*.144,1.354,.131,.13,.042,.045,-s*.36);
    if(boss){patch(navy,s*.15,1.086,.128,.056,.225,.039,-s*.24);
     patch(navy,s*.144,1.298,.161,.129,.036,.016,s*.14);
     light(s*.144,1.298,.175,.11)}
   }
   if(med||old||mech){
    patch(old?white:med?white:0xb32330,s*.052,1.379,.13,.12,.058,.029,s*.66)
   }
   if(run||mgr)cord(white,[[s*.152,.949,.134],[s*.127,1.1,.138],[s*.16,1.248,.147],[s*.183,1.332,.13]],.01);
   if(mum)patch(shirt,s*.151,.969,.128,.13,.228,.064,-s*.11)
  }

  part('head',0,1.489);
  const k=child?1.17:1;
  const brow=old||boss?0x85767b:hair;
  // A continuous profile from the chin through the cheeks and forehead.
  cloth(skin,[[0,.038,.062,0,.047],[.009,.079,.093,0,.04],[.03,.122,.131,0,.034],
   [.067,.161,.162,0,.027],[.11,.188,.18,0,.02],[.158,.205,.195,0,.012],
   [.227,.216,.204],[.293,.213,.203],[.353,.196,.191],[.408,.155,.152],[.45,.083,.085],[.464,.02,.02]]);
  orb(hair,0,.343,-.045,.238,.177,.216,0,face);
  if(mech){
   orb(0x935d46,0,.074,.037,.178,.087,.158,0,face);
   orb(0x935d46,0,.071,.13,.112,.07,.067);
  }
  for(const s of [-1,1]){
   orb(skin,s*.214,.177,.004,.049,.066,.042);
   orb(0xbc674d,s*.235,.177,.035,.018,.032,.011,0,SPHL);
   orb(hair,s*.192,.305,-.022,.048,.107,.106,s*.16);
   if(mum||mgr||run)orb(cyan,s*.227,.126,.039,.015,.021,.016,0,SPHL,.71);
   const x=s*.085,y=mech||boss?.219:.212,h=mech?.027:boss?.034:.047;
   orb(white,x,y,.199,.049,h,.019);
   orb(0x442323,x,y,.212,.032,h*.96,.014);
   orb(0x1b1220,x,y+.004,.221,.025,h*.76,.009);
   orb(white,x+.009,y+.016,.231,.009,.01,.006,0,SPHL,.85);
   cord(brow,[[s*.033,.292,.206],[s*.076,.303,.197],[s*.115,.298,.188],[s*.143,.281,.17]],
    [.011,.016,.014,.006]);
   if(tech||old){
    g.add(ring,col(0x362434),[s*.087,.213,.228],[.074,.067,.074]);
    cord(0x362434,[[s*.16,.218,.228],[s*.212,.231,.128],[s*.222,.216,.017]],.008)
   }
   if(!female&&!child)orb(hair,s*.16,.402,.006,.091,.087,.152,-s*.52);
   if(mum||med)orb(hair,s*.187,.281,-.086,mum?.123:.086,.184,.15,s*.19);
   if(mum){
    orb(hair,s*.228,.173,-.045,.113,.113,.139,s*.61);
    orb(hair,s*.246,.309,.008,.077,.134,.092,s*.2);
    orb(hair,s*.196,.408,.06,.073,.113,.101,s*.69)
   }
  }
  if(tech||old)cord(ink,[[-.018,.22,.228],[0,.227,.235],[.018,.22,.228]],.008);
  orb(skin,0,.163,.211,.033,.025,.031);
  const smile=child||tech;
  if(smile){
   orb(0x682d30,0,.097,.198,.074,.036,.016);
   orb(white,0,.11,.213,.061,.014,.008)
  }
  if(!smile)cord(0x692f32,[[-.08,.124,.196],[-.052,.102,.2],[0,.091,.202],[.052,.102,.2],[.08,.124,.196]],[.006,.008,.008,.008,.006]);
  if(old||boss){
   for(const s of [-1,1])cord(0x985338,[[s*.112,.143,.176],[s*.126,.121,.161],[s*.119,.103,.155]],.004);
  }
  if(child){
   for(let j=0;j<5;j++)orb(hair,(j-2)*.091,.394+.034*Math.sin(j*2),.099,.069,.071,.07)
  }
  if(mgr||child){
   for(let j=0;j<11;j++){
    const a=j*2.4;
    orb(hair,.168*Math.cos(a),.417+.067*Math.sin(a*2),.14*Math.sin(a),.102,.102,.107)
   }
   if(mgr)for(const s of [-1,1])for(let j=0;j<5;j++)
    orb(hair,s*(.245+.058*Math.cos(j*1.257)),.265+.112*Math.sin(j*1.257),-.064,.096,.098,.118)
  }else{
   orb(hair,.074,.405,.119,.176,.078,.095,med||mum?.53:.32);
   if(mum||med)orb(hair,.119,.362,.122,.157,.072,.086,.61);
   orb(hair,-.117,.394,.099,.132,.069,.1,-.48);
   orb(hair,-.008,.464,.048,.171,.081,.133,-.18);
   if(mech||tech){
    for(let j=-1;j<=1;j++)orb(hair,j*.12,.472-.024*Math.abs(j),.112,.105,.054,.082,-.55+j*.16)
   }
   if(old||boss)for(let j=0;j<3;j++)orb(j===0?0xf5f2f2:hair,.05*j,.412+.026*j,.147-.03*j,.143,.052,.064,.43);
   if(old)for(const s of [-1,1])orb(hair,s*.172,.353,.055,.075,.105,.093,s*.55);
   if(med)orb(hair,-.037,.538,-.08,.15,.133,.141);
   if(run){
    orb(teal,.072,.51,-.04,.128,.076,.126);
    orb(hair,.215,.491,-.144,.161,.153,.146);
    orb(hair,.311,.288,-.159,.133,.198,.14,.34);
    orb(hair,.31,.143,-.19,.131,.105,.132)
   }
  }
  if(mech){
   orb(navy,-.249,.188,.011,.046,.065,.054);
   orb(cyan,-.274,.186,.038,.027,.04,.026,0,SPHM,.8)
  }
  if(child)for(let i=0;i<g.a.length;i+=FL)for(let j=0;j<3;j++)g.a[i+j]*=k;
  for(const s of [1,-1]){
   part(s>0?'legL':'legR',s*hip,.878);
   const w=mech?.136:run?.104:.114,dx=s*.024;
   cloth(child?skin:pants,[[-.771,w*.7,.081,dx],[-.69,w*.76,.089,dx],[-.55,w*.9,.098,dx],
    [-.406,w*.84,.097,dx*.7],[-.315,w*.91,.115,dx*.55],[-.126,w,.121],[.028,w,.12]]);
   if(child){
    cloth(pants,[[-.281,.116,.123,dx*.4],[-.255,.123,.127,dx*.4],[.047,.114,.122]]);
    cloth(white,[[-.774,.086,.093,dx],[-.61,.086,.088,dx]])
   }
   if(mgr||tech||med||child||mech){
    const y=child?-.16:-.214;
    patch(pants,s*w*.84,y,.044,.087,child?.123:.183,.146);
    patch(navy,s*w*.92,y+.04,.107,.083,.046,.046);
    if(child)patch(ink,s*.072,-.128,.113,.121,.023,.024);
    if(mgr||tech)light(s*w*.93,y+.017,.136,.052)
   }
   if(mech){
    patch(ink,dx,-.406,.101,.186,.181,.086);
    patch(0xc2c6d0,dx,-.406,.138,.151,.145,.057);
    patch(red,s*.135,-.363,0,.047,.317,.136)
   }
   if(run){
    cord(white,[[s*.09,-.033,.077],[s*.091,-.36,.071],[s*.096,-.57,.067],[s*.05,-.711,.093]],.012);
    cord(white,[[s*.115,-.51,.025],[s*.091,-.64,.061],[s*.07,-.706,.078]],.008)
   }
   if(!child)cloth(mech?red:mum?0x88a2c5:pants,[[-.724,w*.88,.108,dx],[-.698,w,.116,dx],[-.65,w,.115,dx]]);
   const rubber=old||boss?0x292737:white;
   patch(rubber,dx,-.848,.038,.194,.054,.288);
   orb(rubber,dx,-.834,.06,.124,.044,.201);
   orb(shoe,dx,-.785,.061,.121,.084,.194);
   orb(shoe,dx,-.746,-.008,.108,.088,.115);
   if(child||tech)patch(red,dx,-.744,.124,.166,.088,.066);
   if(mgr||mum)orb(mum?0x6f4a88:navy,dx,-.781,.123,.113,.071,.126);
   if(med||mgr||mum)patch(med?0xe3ddee:navy,dx,-.749,.152,.155,.094,.05);
   if(!old&&!med)for(let j=0;j<2;j++){
    const lit=crew&&!med&&j===0;
    patch(lit?cyan:child?teal:rubber,dx,-.711-j*.029,.171+j*.045,.121,.017,.019,0,lit?.86:0)
   }

   part(s>0?'armL':'armR',s*shoulder,1.319);
   const r=mech?.106:.083,out=mech?.193:.16;
   const short=med||child||run||mech,sleeve=tech||boss?red:mgr?teal:shirt;
   const p=(x,y,z=0)=>[s*x,y,z];
   const tube=(c,points,radii)=>ztube(g,col(c),points,radii,{seg:12,sub:2});
   tube(sleeve,[p(0,0),p(.04,-.074),p(out*.46,-.16)],[r,r*1.06,r]);
   tube(short?skin:mgr?teal:shirt,[p(out*.42,-.15),p(out*.7,-.304,.013),p(out,-.491,.038)],[r*.91,r*(short?.79:1.04),r*.67]);
   if(old||mum||mgr)orb(shirt===navy?teal:shirt,s*out*.73,-.297,.016,.098,.13,.097,s*.33);
   const cuff=short?.163:.435,cx=short?out*.46:out*.929;
   cloth(mech?0xb52734:med||run||tech?white:mgr||boss?navy:shirt,
    [[-cuff-.04,r*1.04,r*1.04,s*.012],[-cuff+.022,r*1.06,r*1.06]],s*cx,short?0:.032);
   orb(skin,s*out,-.558,.043,r*.81,.092,.068);
   orb(skin,s*(out-.043),-.545,.094,.03,.054,.03,-s*.45,SPHM);
   for(let f=-1;f<=1;f++)orb(skin,s*out,-.611,.042+.031*f,.045,.054-.009*Math.abs(f),.024,0,SPHL);
   if(tech&&s===-1)light(s*.036,-.145,.089,.063);
   if(run&&s===1)cloth(navy,[[-.508,.069,.072],[-.465,.069,.072]],s*out,.04)
  }
  return {scale,parts,pivots,names,actors:[],far:R3&&!crew?sculpt(id,true):null}
 }

 function create(id){
  if(!types.has(id))types.set(id,sculpt(id));
  const type=types.get(id),root=node(),body=kid(root,null),t={root,body};
  body.s=[type.scale,type.scale,type.scale];
  if(!R3&&!type.meshes)type.meshes=type.parts.map(meshOf);
  t.joints=type.names.map((name,i)=>{
   const joint=i?kid(body,null,type.pivots[i].slice()):body;
   if(!R3)joint.mesh=type.meshes[i];
   t[name]=joint;return joint
  });
  type.actors.push(t);
  return t
 }

 // Each type is one merged mesh. Copy the existing local joint matrices
 // into a small palette so each instance keeps its own walk and wave.
 function install(TH,scene,geo12,fixWinding){
  const frustum=new TH.Frustum(),vp=new TH.Matrix4(),sphere=new TH.Sphere();
  function batch(type,parts,far){
   const count=type.actors.length,stride=parts.length;
   const data=new Float32Array(parts.reduce((n,g)=>n+g.a.length,0));
   let offset=0;
   parts.forEach((g,i)=>{
    data.set(g.a,offset);
    for(let j=0;j<g.a.length;j+=FL)data[offset+j+10]=i;
    offset+=g.a.length
   });
   fixWinding(data);
   const geo=geo12(data,null,true),pose=new Float32Array(count*stride*16);
   const material=new TH.MeshStandardMaterial({roughness:.52});
   const depth=new TH.MeshDepthMaterial({depthPacking:TH.RGBADepthPacking});
   for(const mat of [material,depth]){
    mat.customProgramCacheKey=()=>'people55-'+count;
    mat.onBeforeCompile=sh=>{
     sh.uniforms.pose={value:pose};
     sh.vertexShader=`attribute vec2 aUv;
      uniform mat4 pose[${count*stride}];
      `+sh.vertexShader.replace('void main() {',`void main() {
       mat4 joint=pose[gl_InstanceID*${stride}+int(aUv.x)];`)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=mat3(joint)*objectNormal;')
      .replace('#include <begin_vertex>','vec3 transformed=(joint*vec4(position,1.)).xyz;');
     if(mat===depth)return;
     sh.vertexShader='attribute vec3 aCol;attribute float aTG;varying vec4 paint;\n'+sh.vertexShader.replace('#include <color_vertex>','paint=vec4(pow(aCol,vec3(2.2)),aTG);');
     sh.fragmentShader='varying vec4 paint;\n'+sh.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb*=paint.rgb;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=paint.rgb*(.38+paint.a);')
      .replace('#include <opaque_fragment>',`
       float edge=1.-abs(dot(normal,normalize(vViewPosition)));
       outgoingLight+=vec3(.055,.084,.15)*edge*edge;
       // Roll off the strongest local lights in the HQ rooms.
       float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
       outgoingLight/=1.+.8*max(0.,peak-.68);
       outgoingLight=mix(outgoingLight,paint.rgb*(.76+paint.a+.16*normal.y),.8*smoothstep(.95,2.5,peak));
       #include <opaque_fragment>`)
    }
   }
   const mesh=new TH.InstancedMesh(geo,material,count);
   mesh.customDepthMaterial=depth;
   mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(TH.DynamicDrawUsage);
   scene.add(mesh);
   const matrix=new TH.Matrix4(),identity=m4();
   return camera=>{
    let n=0;
    const split=window.SPL&&SPL.on;
    for(const actor of type.actors){
     if(!actor.root.vis||actor.root.noWalk||SPACE.on)continue;
     sphere.center.setFromMatrixPosition(matrix.fromArray(actor.body.W));
     sphere.center.y+=type.scale;sphere.radius=1.7*type.scale;
     if(!split&&!frustum.intersectsSphere(sphere))continue;
     if(type.far&&!split){
      const range=S.gfx==='low'?24:46;
      if((sphere.center.distanceToSquared(camera.position)>range*range)!==far)continue
     }else if(far)continue;
     mesh.setMatrixAt(n,matrix);
     for(let j=0;j<stride;j++)pose.set(j?actor.joints[j].L:identity,16*(n*stride+j));
     n++
    }
    mesh.visible=n>0;mesh.count=n;
    if(n)mesh.instanceMatrix.needsUpdate=true
   }
  }
  return camera=>{
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const type of types.values()){
    if(!type.update){
     type.update=batch(type,type.parts,false);
     if(type.far)type.updateFar=batch(type,type.far,true);
     type.parts=null;type.far=!!type.far
    }
    type.update(camera);
    if(type.updateFar)type.updateFar(camera)
   }
  }
 }
 return {create,install}
})();

const peds=[];
for(let i=0;i<22;i++){
 const[cx,cz]=BLOCKS[(i*5+2)%16];
 // Preserve all five former appearance rolls in the island's random stream.
 for(let j=0;j<5;j++)R();
 // the crew sheet's five human designs are city folk now; the real HQ crew are robots
 const t=people55.create(['kid','frang','parent','shauncie','elder','genfer','jogger','jermole','slipstream'][i%9]),root=addRoot(t.root);
 const p={cx,cz,s:R()*152,dir:R()<.5?1:-1,spd:1.1+R()*.8,pause:0,vy:0,jy:0,off:0,cool:0,walk:R()*6,root,legL:t.legL,legR:t.legR,armL:t.armL,armR:t.armR,x:cx,z:cz};
 root.s=[1.03,1.03,1.03];peds.push(p)}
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
function stepCows(dt){stepFlock(dt);for(const c of COWS){c.wait-=dt;if(c.wait<=0){c.tx=lerp(134,206,Math.random());c.tz=lerp(130,170,Math.random());c.wait=6+Math.random()*8}
 const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);if(d>1){c.yaw=angLerp(c.yaw,Math.atan2(dx,dz),Math.min(1,dt*2));c.x+=Math.sin(c.yaw)*dt*1.1;c.z+=Math.cos(c.yaw)*dt*1.1}
 c.n.p=[c.x,H(c.x,c.z),c.z];c.n.r[1]=c.yaw;c.n.r[0]=d>1?Math.sin(time*6+c.x)*.03:0;c.moo-=dt;poseFarm(c.a,time+c.x,d>1?1:0,dt);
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
 for(const k of ['coins','xp','gun','won','muted','gfx','gfxSet','tmode','music','tod','buddy','cannon','wreck','spaceVisits','boatK','animalCore','animal','ssGift','unlockInit','gday','tmV2'])if(d[k]!=null)S[k]=d[k];if(Array.isArray(d.out))S.out=d.out.filter(x=>typeof x==='string');if(d.seen&&typeof d.seen==='object')S.seen=d.seen;if(d.gen)S.gen=d.gen;if(!d.boatK&&S.own&&d.own&&d.own.bigBoat)S.boatK='bigBoat';if(Array.isArray(d.friends))S.friends=d.friends.filter(x=>typeof x==='string');if(!['cycle','day','night'].includes(S.tmode))S.tmode='night';if(!d.tmV2){if(S.tmode==='cycle')S.tmode='night';S.tmV2=true}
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
 mag:()=>{tone(60,150,.75,'sawtooth',.03);tone(240,520,.6,'sine',.025,.05);for(let i=0;i<6;i++)noise(.03,6000,3000,.05,.04+i*.07+Math.random()*.03);tone(900,1500,.25,'sine',.02,.3)},
 magClick:()=>{tone(1500+Math.random()*700,800,.04,'square',.03);noise(.02,5200,3200,.035)},
 magLock:()=>{tone(170,85,.16,'square',.08);noise(.08,1800,600,.05);tone(1046,1046,.12,'sine',.05,.05);tone(1568,1568,.2,'sine',.04,.12)},
 tf:()=>{if(window.TFX&&TFX.style===3&&state==='play')return SFX.mag();// servo whine, ratchet clicks, hydraulic hiss, heavy locking clunks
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
$('tod').addEventListener('click',()=>{S.tmode=S.tmode==='night'?'day':S.tmode==='day'?'cycle':'night';todLabel();save()});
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
// road surface height at (x,z), or -1e9 off the road (roads are drawn a little above the terrain, so wheels and feet must sit on them)
function roadSurf(x,z){let best=-1e9;
 for(const r of ROADS)for(let i=0;i<r.length-1;i++)if(segDist(x,z,r[i],r[i+1])<4.5){const town=inTown(r[0][0],r[0][1])&&inTown(r[r.length-1][0],r[r.length-1][1]);const y=town?ROADY:H(x,z)+.24;if(y>best)best=y}
 if(segDist(x,z,RUNWAY[0],RUNWAY[1])<11)best=Math.max(best,H(x,z)+.16);if(segDist(x,z,HQRUN[0],HQRUN[1])<11)best=Math.max(best,4.06);return best}
function groundAt(x,z,y){let g=Math.max(H(x,z),roadSurf(x,z),hqSurface(x,z,y));for(const b of boxes)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y>=b.top-1.4&&b.top>g)g=b.top;return g}
function collide(r,h,isPlane){let hit=false;
 // Only the visible deck rail catches ground traffic. Water and air stay open.
 if(P.x>-604&&P.x< -277&&P.y>=deck61(P.x)-1&&P.y<deck61(P.x)+1.5&&Math.abs(P.z-120)<10.3){
  const limit=9.88-r;
  if(Math.abs(P.z-120)>limit){P.z=120+Math.sign(P.z-120)*limit;hit=true}
 }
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
let TFD=1.05;const WELD=[[1,.78,.35],[1,.58,.18],[1,.92,.65],[.9,.9,.95]];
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
 else{const bk=S.boatK,big=bk!=='smallBoat',bat=bk==='battleship',mx=(bat?30:big?36:26)*BOOSTK(),g0=H(P.x,P.z),water=g0<-.6&&!onDeck(P.x,P.z,P.y);if(inp.dn&&water)tryDive();if(bat&&inp.a2p)fireTurrets();else if(!bat&&!P.sub&&inp.a2&&P.fireCD<=0)fireGuns();
  if(iy>.1)P.spd=Math.min(water?mx:3,P.spd+(inp.boost?36:20)*iy*dt);else if(iy<-.1)P.spd=Math.max(-8,P.spd+30*iy*dt);else P.spd*=1-Math.min(1,dt*.6);
  if(!water){P.spd=clamp(P.spd,-3,3);if(!once.beach){once.beach=1;toast('Boats need water! Turn into the car or robot on land.',4)}}
  P.steer+=(ix-P.steer)*Math.min(1,dt*6);P.yaw-=P.steer*(bat?.75:big?1.15:1.55)*dt*clamp((Math.abs(P.spd)+4)/12,0,1)*(P.spd<-.5?-1:1);move(P.spd*dt);
  P.vy-=30*dt;if(inp.up&&P.onG&&P.vy<=.5){P.vy=9;P.onG=false;SFX.hop()}if(inp.a1p)SFX.horn();
  if(water&&Math.abs(P.spd)>4&&Math.random()<dt*40){const b=l2w((Math.random()-.5)*(bat?6:2),0,bat?-15:big?-5.4:-2.8);emit(b[0],.3,b[2],2,SPLASH,3,.7,.7,6,2.5)}}
 P.vy=Math.max(P.vy,-45);P.y+=P.vy*dt;
 const ceil=SPACE.on?1e9:m===3?260:230;if(P.y>ceil){P.y=ceil;if(P.vy>0)P.vy=0;if(m===3&&P.pitch>0)P.pitch*=.5}
 if(P.kbx||P.kbz){P.x+=P.kbx*dt;P.z+=P.kbz*dt;const f=Math.max(0,1-dt*3);P.kbx*=f;P.kbz*=f;if(Math.abs(P.kbx)+Math.abs(P.kbz)<.2)P.kbx=P.kbz=0}
 const g=groundAt(P.x,P.z,P.y);const acat=m===5?(ANIM[S.animal]||ANIM.trex).cat:'';const floor=m===0||acat==='walk'||acat==='hop'?Math.max(g,-1.9):m===1?Math.max(g,-.9):m===4&&P.sub?g+1.3:acat==='swim'?(H(P.x,P.z)<-.6&&!onDeck(P.x,P.z,P.y)?Math.min(g+1,-.6):g):Math.max(g,0);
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
 missile:build(g=>{g.add(CYL,col(0xf4f6f8),Z3,[.22,1.6,.22],[Math.PI/2,0,0]);g.add(CONE7,col(0xd62828),[0,0,1],[.22,.5,.22],[Math.PI/2,0,0]);for(const a of [0,Math.PI/2])g.add(BOX,col(0xd62828),[0,0,-.6],[.8,.05,.3],[0,0,a]);g.add(SPHL,col(0x6fefff,1),[0,.19,.32],[.1,.07,.13])})};
function nearestTarget(x,y,z,dir,maxD,cone){let best=null,bd=1e9;for(const t of (SHARKS.some(k=>k.alive)?targets.concat(SHARKS.filter(k=>k.alive)):targets)){if(!t.alive)continue;const dx=t.x-x,dy=t.y-y,dz=t.z-z,d=Math.hypot(dx,dy,dz);if(d>maxD||d<1)continue;
 if((dx*dir[0]+dy*dir[1]+dz*dir[2])/d<Math.cos(cone))continue;if(d<bd){bd=d;best=t}}return best}
function fireCannon0(){const ck=S.cannon||'basicCannon';const tip=l2w(-.84,2.08,2.1);const f=fwd(0);
 if(fireSpecial(ck))return;
 if(ck==='galaxy'){P.fireCD=.05;return}
 if(ck==='hyper'){if(P.omega){P.fireCD=.5;omegaAsk();return}fireHyper(tip,f);return}
 if(ck==='plasma'){P.fireCD=.28;let d=f;const t=nearestTarget(tip[0],tip[1],tip[2],f,95,.45);if(t){const dx=t.x-tip[0],dy=t.y-tip[1],dz=t.z-tip[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}
  shots.push({k:'plasma',x:tip[0],y:tip[1],z:tip[2],vx:d[0]*95,vy:d[1]*95,vz:d[2]*95,life:2.2,r:1.4,g:0,blast:9});SFX.plasma();if(BFX.ok())BFX.muzzle('plasma',tip,f);else emit(tip[0],tip[1],tip[2],12,[[.5,1,.6],[1,1,1]],5,.5,.4,0);P.spd-=1.5;return}
 const mega=ck==='megaCannon';P.fireCD=mega?.35:.6;
 let v=[f[0]*55,8,f[2]*55];const t=nearestTarget(tip[0],tip[1],tip[2],f,75,.45);
 if(t){const dx=t.x-tip[0],dy=t.y-tip[1],dz=t.z-tip[2],d=Math.hypot(dx,dz),tt=d/55;v=[dx/tt,dy/tt+.5*20*tt,dz/tt]}
 shots.push({k:'ball',x:tip[0],y:tip[1],z:tip[2],vx:v[0],vy:v[1],vz:v[2],life:4,r:1,g:20,blast:mega?8:4.5});SFX.cannon();if(BFX.ok())BFX.muzzle(mega?'mega':'cannon',tip,f);else emit(tip[0],tip[1],tip[2],10,SMOKE,4,.7,.6,-1);P.spd-=2}
const GUNS={blaster:{rate:.12,spd:130,k:'blaster'},laser:{rate:.08,spd:200,k:'laser'},bubble:{rate:.22,spd:60,k:'bubble'}};
function fireGuns0(){const gd=GUNS[S.gun]||GUNS.blaster;P.fireCD=gd.rate;P.gunSide*=-1;const jet=S.own.jet,m=P.mode,tw=S.own.twinHeli,bb=S.boatK==='bigBoat';
 const o=m===2?l2w(P.gunSide*.12,tw?.78:.84,tw?3.7:3.05,0):m===4?l2w(P.gunSide*.14,bb?1.65:1.05,bb?4.7:2.6,0):l2w(P.gunSide*(jet?1.0:1.8),jet?.82:.86,jet?2.1:2.35,P.pitch);
 const f=m===2?nrm([Math.sin(P.yaw),-.12,Math.cos(P.yaw)]):fwd(P.pitch);let d=f;if(F.gunSpin)F.gunSpin.r[2]+=1.1;
 const t=nearestTarget(o[0],o[1],o[2],f,m===3?190:150,m===3?.2:.42);if(t){const dx=t.x-o[0],dy=t.y-o[1],dz=t.z-o[2],l=Math.hypot(dx,dy,dz);d=[dx/l,dy/l,dz/l]}
 const sp=gd.spd+Math.abs(P.spd);shots.push({k:gd.k,x:o[0],y:o[1],z:o[2],vx:d[0]*sp,vy:d[1]*sp,vz:d[2]*sp,life:gd.k==='bubble'?3:1.6,r:gd.k==='bubble'?1.6:.9,g:0});SFX[gd.k]();emit(o[0],o[1],o[2],3,FLAME,2.5,.35,.08,0)}
function fireMissile0(){P.missCD=1.1;const side=P.gunSide*=-1,o=l2w(side*2.2,.82,.8,P.pitch),f=fwd(P.pitch);const t=nearestTarget(o[0],o[1],o[2],f,280,.8);
 shots.push({k:'missile',x:o[0],y:o[1],z:o[2],vx:f[0]*(P.spd+20),vy:f[1]*(P.spd+20),vz:f[2]*(P.spd+20),life:5,r:1.2,g:0,tgt:t,blast:6});SFX.missile()}
function explode(x,y,z,big,ring){if(BFX.boom(x,y,z,big?1.45:1,ring)){SFX.boom();return}emit(x,y,z,big?45:25,BOOM,big?16:10,big?1.1:.8,.8,3);emit(x,y,z,big?20:10,SMOKE,5,1.2,1.4,-2);SFX.boom()}
function stepShots(dt){CURSHOT=null;for(let i=shots.length-1;i>=0;i--){const s=shots[i];CURSHOT=s;s.life-=dt;
 if(s.k==='missile'){if(s.tgt&&s.tgt.alive){const dx=s.tgt.x-s.x,dy=s.tgt.y-s.y,dz=s.tgt.z-s.z,l=Math.hypot(dx,dy,dz)||1,sp=Math.max(90,Math.hypot(s.vx,s.vy,s.vz));
   const k=Math.min(1,dt*4);s.vx+=(dx/l*sp-s.vx)*k;s.vy+=(dy/l*sp-s.vy)*k;s.vz+=(dz/l*sp-s.vz)*k}else{const sp=Math.hypot(s.vx,s.vy,s.vz)||1;const ns=Math.min(110,sp+60*dt);s.vx*=ns/sp;s.vy*=ns/sp;s.vz*=ns/sp}
  if(!BFX.ok()&&Math.random()<.8)emit(s.x,s.y,s.z,1,SMOKE,1,.7,.7,-1)}
 if(s.k==='bubble')s.vy+=Math.sin(s.life*9)*dt*6;if(s.k==='net'){s.spin=(s.spin||0)+dt*8}
 s.vy-=s.g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;BFX.trail(s);
 if((s.k==='water'||s.k==='flame')&&SPRAY.length&&sprayAt(s)){shots.splice(i,1);continue}
 if(s.k==='flame'&&!BFX.ok()&&Math.random()<.5)emit(s.x,s.y,s.z,1,FLAME,1,.7,.3,-2);
 let hit=null;for(const t of targets){if(!t.alive)continue;const dx=t.x-s.x,dy=t.y-s.y,dz=t.z-s.z;if(dx*dx+dy*dy+dz*dz<(t.r+s.r)**2){hit=t;break}}
 if(!hit){const sk=sharkHit(s.x,s.y,s.z,s.r+(s.blast||0)*.3);if(sk){scareShark(sk);s.life=0}}
 const gy=groundAt(s.x,s.z,s.y+2),under=s.y<Math.max(gy,0);
 if(hit||under||s.life<=0){if(s.blast){if(s.k==='plasma'&&BFX.hit('plasma',s.x,s.y,s.z,true))SFX.boom();else explode(s.x,s.y,s.z,s.k==='missile'||s.blast>5,s.k==='ball'&&s.blast>5?BFX.C(0xff3a5a,2.6):null);for(const t of targets)if(t.alive&&Math.hypot(t.x-s.x,t.y-s.y,t.z-s.z)<t.r+s.blast)hitTarget(t)}
  else if(hit){hitTarget(hit);if(s.k==='confetti'){emit(s.x,s.y,s.z,26,CONF,7,.4,.9,6)}else if(s.k==='pie'){emit(s.x,s.y,s.z,20,[[1,1,.95],[.95,.85,.6]],5,.5,.6,6)}else if(s.k==='water'){if(!BFX.ok())emit(s.x,s.y,s.z,14,SPLASH,5,.4,.5,6)}else if(s.k==='bubble'){emit(s.x,s.y,s.z,16,SPLASH,6,.5,.5,2);SFX.pop()}else if(!(s.k==='flame'&&BFX.ok()))emit(s.x,s.y,s.z,8,BOOM,6,.5,.4,2)}
  else if(under&&s.y<.5&&gy<0)emit(s.x,.2,s.z,8,SPLASH,5,.6,.5,8,3);if(s.k==='water')BFX.hit('water',s.x,s.y,s.z,!!hit);else if(s.k==='flame')BFX.hit('fire',s.x,s.y,s.z,!!hit);shots.splice(i,1)}}CURSHOT=null}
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
  start(a){itemsStart(a,[{x:-805,z:161,mesh:MM.eye,fact:'Robots “see” with cameras and sensors, a bit like eyes. Some robots can even see in the dark!'},
   {x:-745,z:161,mesh:MM.motor,fact:'Motors turn electricity into movement. They spin wheels and move robot arms and legs.'},
   {x:-685,z:161,mesh:MM.battery,fact:'Batteries store energy, so robots can work without being plugged into the wall.'}].map(o=>Object.assign(o,{y:gnd(o.x,o.z)+1.6,form:0,bob:true})))},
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
 globe.r[1]+=dt*.12;ringSpin.r[1]-=dt*.14;coinStatue.r[1]+=dt*.8;for(const p of pads)p.n.r[1]+=dt;
 for(const b of balloons){b.a+=b.sp*dt;b.n.p=[b.cx+Math.cos(b.a)*b.rad,b.h+2*Math.sin(time*.5+b.a*3),b.cz+Math.sin(b.a)*b.rad]}
 for(const c of cores){if(c.got)continue;if(c.balloon){const p=c.balloon.n.p;c.x=p[0];c.y=p[1]-7;c.z=p[2]}c.n.p=[c.x,c.y+Math.sin(time*2+c.id)*.35,c.z];c.n.r[1]=time*1.6+c.id}
 for(const c of coins)if(c.n.vis)c.n.r[1]=time*3+c.x;
 for(const r of rings){if(r.fade>0){r.fade-=dt;const s=Math.max(.01,r.fade/.6);r.n.s=[s*1.4,s*1.4,s*1.4];if(r.fade<=0)r.n.vis=false}else if(!r.got)r.n.r[2]=Math.sin(time+r.id)*.15}
 // Fade the visible shell by distance from its edge, retaining the level gate.
 for(const b of barriers)if(b.n.vis){
  const edge=dist2(P.x,P.z,b.x,b.z)-b.r;
  b.n.alpha=(.12+.06*Math.sin(time*2+b.x))*(1-sstep(45,135,edge))
 }
 for(const b of built)if(b.it.t==='fountain')b.n.r[1]+=dt*.5;
 player.p=[P.x,P.y,P.z];player.r=[0,P.yaw,0];
 const t0=P.t0==null?1:P.t0,t=morphForms(F.list,P.mode,P.prev,P.tr,P.x,P.y,P.z,P.mseed||0,S.boatK);P.t0=t;
 const sp=Math.abs(P.spd);
 if(P.mode===0){P.walk+=sp*dt*1.5;const a=P.onG||P.wet?Math.sin(P.walk)*.75*Math.min(1,sp/4):.45;
  F.legL.r[0]=a;F.legR.r[0]=P.onG||P.wet?-a:-.3;F.armL.r[0]=P.wet?Math.sin(time*6)*1.3-1:-a*.8;F.armR.r[0]=P.wet?Math.sin(time*6+Math.PI)*1.3-1:a*.8;
  F.armR.vis=!P.cannon;F.cannon.vis=P.cannon;F.cannon.r[0]+=((P.cannon?-Math.PI/2:0)-F.cannon.r[0])*Math.min(1,dt*12);F.head.p[1]=F.head.by+(P.onG?Math.abs(Math.sin(P.walk))*.06*Math.min(1,sp/4):0)}
 // front wheels point the way the car is turning (steer>0 = turning right = toward -x in model space)
 if(P.mode===1){const cy=Math.cos(P.yaw),sy=Math.sin(P.yaw),tp=Math.tan(P.carPitch),gw=[];
  F.wheels.forEach((w,i)=>{w.r[0]+=P.spd*dt/w.wr;w.r[1]=i<2?-P.steer*.45:0;if(!w.p0)w.p0=w.p.slice();const lx=w.p0[0],lz=w.p0[2];
   gw[i]=P.onG?groundAt(P.x+lx*cy+lz*sy,P.z-lx*sy+lz*cy,P.y+1):null});
  // roll the body to match the ground left/right, then let each wheel follow the ground under it (a little suspension travel)
  let roll=0;if(P.onG){let L=0,R=0,nl=0,nr=0,tw=0;F.wheels.forEach((w,i)=>{if(w.p0[0]>0){L+=gw[i];nl++;tw+=w.p0[0]}else{R+=gw[i];nr++;tw-=w.p0[0]}});if(nl&&nr)roll=Math.atan2(L/nl-R/nr,tw/(nl+nr)*2)}
  P.carRoll=(P.carRoll||0)+(clamp(roll,-.35,.35)-(P.carRoll||0))*Math.min(1,dt*10);
  F.wheels.forEach((w,i)=>{let dy=0;if(gw[i]!=null){const lx=w.p0[0],lz=w.p0[2],plane=P.y+lz*tp+lx*Math.tan(P.carRoll);dy=clamp(gw[i]-plane,-.3,.3)}
   w.sus=(w.sus||0)+(dy-(w.sus||0))*Math.min(1,dt*18);w.p[1]=w.p0[1]+w.sus});
  F.car.r[0]=-P.carPitch;F.car.r[2]=P.carRoll+P.steer*Math.min(1,sp/30)*.05}
 if(P.mode===2){for(const r of F.rotors)r.r[1]+=dt*26;if(F.tailRotor)F.tailRotor.r[0]+=dt*30;F.heli.r[0]=clamp(P.spd/22,-1,1)*.22;F.heli.r[2]=inp.x*.18}
 if(P.mode===3){if(F.prop)F.prop.r[2]+=dt*(20+P.spd);if(F.flame){const f=.8+.3*Math.random();F.flame.s=[f,f,f*(1+P.spd/60)]}F.plane.r[0]=-P.pitch;F.plane.r[2]=P.bank}
 F.hull.vis=!P.sub;F.sub.vis=!!P.sub;foldParts(F,F.list);morphFX(F.list,P.mode,P.prev,t,t0,P.x,P.y,P.z,true);GLBR.step(dt,t);animFriends(dt);stepSpace(dt);if(P.mode===5)animAnimal(dt);
 if(P.mode===4&&P.sub){F.boat.p[1]=0;F.boat.r[0]=-clamp(P.vy/14,-.35,.35);F.boat.r[2]=P.steer*.12}
 else if(P.mode===4){const w=H(P.x,P.z)<-.6&&!onDeck(P.x,P.z,P.y);F.boat.p[1]=w?Math.sin(time*2.2+P.x*.05)*.15:0;F.boat.r[0]=w?Math.sin(time*1.7)*.04-clamp(P.spd/40,0,.08):0;F.boat.r[2]=w?Math.sin(time*1.3)*.04+P.steer*.06:0}
 GLBV.step(dt,t);GLBA.step(t);CougarGLB.step(dt);REVX.step(dt,t);
 const g2=act&&act.m.goal(act);arrow.vis=!!g2&&state!=='title';
 if(g2){arrow.p=[P.x,P.y+HGT()+2.6+Math.sin(time*3)*.25,P.z];const dx=g2[0]-P.x,dz=g2[2]-P.z,dy=g2[1]-(P.y+2);arrow.r=[-Math.atan2(dy,Math.hypot(dx,dz))*.6,Math.atan2(dx,dz),0]}
 if(toastT>0){toastT-=dt;if(toastT<=0)toastEl.classList.remove('show')}
 if(bT>0){bT-=dt;if(bT<=0)nextBanner()}}

/* =====================================================================
   RENDER: shadows -> scene (offscreen) -> ink outline + grade
   ===================================================================== */
const PM=m4(),VM=m4(),VP=m4(),LV=m4(),LP=m4(),LVP=m4();const cam={x:0,y:30,z:110,d:9,h:4},eye=[0,0,0],tgt=[0,0,0];
const NEAR=.8,FAR=2600,FAR_LOW=820;
function camDist(m){return m===5?(ANIM[S.animal]||ANIM.trex).cd:[SBART?7:9,SBART?10:12,S.own.twinHeli?20:16,S.own.jet?24:21,P.sub?14:S.boatK==='battleship'?40:S.boatK==='bigBoat'?19:14][m]}
function camH(m){return m===5?(ANIM[S.animal]||ANIM.trex).ch:[SBART?3.1:4.2,SBART?4:4.6,S.own.twinHeli?8:6.5,6.2,P.sub?5.5:S.boatK==='battleship'?15:S.boatK==='bigBoat'?7.5:5.5][m]}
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
const DAYLEN=480;ENV.tod=S.tmode==='night'?.02:S.tmode==='day'?.42:Number.isFinite(S.tod)?S.tod:.34;musicOn=S.music!==false;
function envUpdate(dt){const m=S.tmode||'cycle';
 if(m==='cycle')ENV.tod=(ENV.tod+dt/DAYLEN*(ENV.night>.5?2.2:1))%1;else if(m!=='fixed'){const tg=m==='day'?.42:.02;let d=tg-ENV.tod;if(d>.5)d-=1;if(d<-.5)d+=1;ENV.tod=(ENV.tod+d*Math.min(1,dt*1.5)+1)%1}
 const ang=(ENV.tod-.25)*Math.PI*2,sd=nrm([-Math.cos(ang)*.8,Math.sin(ang),.35]);
 const day=sstep(-.1,.2,sd[1]),night=1-day,set=Math.exp(-(((sd[1]-.05)/.15)**2));
 ENV.sunD=sd;ENV.moonD=nrm([-sd[0],Math.max(-sd[1],.35),-sd[2]]);const Ld=sd[1]>0?sd:ENV.moonD;ENV.L=Ld;ENV.SH=nrm([Ld[0],Math.max(Ld[1],.32),Ld[2]]);
 const fade=sstep(0,.12,Math.abs(sd[1]));ENV.sunC=(sd[1]>0?mixv([.86,.47,.24],[.80,.74,.62],sstep(.05,.45,sd[1])):SBART?[.42,.34,.78]:[.3,.37,.55]).map(v=>v*fade);
 ENV.ambS=mixv(SBART?SF.nAmb:[.2,.26,.44],[.49,.56,.66],day).map((v,i)=>v+[.09,.03,0][i]*set);ENV.ambG=mixv(SBART?[.16,.10,.26]:[.1,.11,.18],[.385,.36,.344],day);
 ENV.top=mixv(SBART?SF.nTop:[.025,.05,.13],SBART?[.08,.30,.92]:[.30,.58,.90],day);ENV.hor=mixv(mixv(SBART?SF.nHor:[.09,.12,.24],SBART?[.60,.80,.98]:[.76,.86,.94],day),[.98,.6,.42],set*.75);ENV.fog=ENV.hor;
 if(SBART&&R3)clouds.vis=false; // Painted on the sky dome in both lighting states.
 ENV.night=night;ENV.set=set;ENV.day=day;ENV.deep=mixv([.03,.08,.17],[.09,.40,.66],day);ENV.skyC=mixv(mixv([.11,.14,.26],[.78,.90,.99],day),[1,.7,.5],set*.5);
 ENV.spec=sd[1]>0?mixv([1,.6,.3],[1,1,1],sstep(.05,.4,sd[1])):[.45,.5,.65];postEnv()}
// --- height map for the water (shallows + shore foam) ---
const hmTex=(()=>{const N=512,d=new Uint8Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const h=H(-1000+(i+.5)/N*2000,-1000+(j+.5)/N*2000),v=clamp(Math.round((h+12)/32*255),0,255),o=(j*N+i)*4;d[o]=v;
 // Pack pond coverage into the unused green channel of the existing height map.
 const x=(i+.5)*2000/N-1000,z=(j+.5)*2000/N-1000;
 d[o+1]=255*(1-sstep(0,9,pondDistance(x,z)));d[o+3]=255}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);t.d=d;return t})();
// --- light pools under street lamps + car headlights ---
function fanData(list,r,a0){const d=[];for(const[x,y,z]of list)for(let i=0;i<18;i++){const t0=i/18*Math.PI*2,t1=(i+1)/18*Math.PI*2;d.push(x,y,z,a0,x+Math.cos(t0)*r,y,z+Math.sin(t0)*r,0,x+Math.cos(t1)*r,y,z+Math.sin(t1)*r,0)}return d}
// The shore sits below the promenade. Wind these fans upward so their
// undersides cannot appear as luminous discs when looking up from the lake.
const lampPool=(()=>{
 const vertices=[];
 for(const [x,z,base=WALK] of LAMPS){
  const shore=dist2(x,z,...LAKE)<90;
  const street=base===WALK||base===HQ_WALK;
  const y=street?(base===WALK?ROADY:4.13)+.024:shore?base+.025:WALK+.07;
  const fan=fanData([[x,y,z]],street?4.5:shore?4.8:6.5,street?.39:shore?.36:1);
  if(shore||street)for(let i=0;i<fan.length;i+=12){
   for(let k=4;k<8;k++)[fan[i+k],fan[i+k+4]]=[fan[i+k+4],fan[i+k]]
  }
  vertices.push(...fan)
 }
 return {buf:upload(vertices),count:vertices.length/4}
})();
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
 opq.length=0;trn.length=0;SKQ.length=0;for(const r of ROOTS)if(!r.noWalk&&(SPACE.on?(r.space||r===player):!r.space))walk(r,IDENT,opq,trn);skinStep();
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
 for(const r of ROADS.concat([RUNWAY,HQRUN,HQ_FEED,HQ_LINK,HQ_LOOP])){x2.moveTo(tm(r[0][0]),tm(r[0][1]));for(let i=1;i<r.length;i++)x2.lineTo(tm(r[i][0]),tm(r[i][1]))}x2.stroke();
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
 renderer.outputColorSpace=TH.SRGBColorSpace;renderer.toneMapping=SBART&&TH.NeutralToneMapping!=null?TH.NeutralToneMapping:TH.ACESFilmicToneMapping;renderer.toneMappingExposure=SBART?1:.9;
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
 const U={uAt:{value:tAt},uAv:{value:tAv},uNight:{value:0},uWT:{value:0},uDayW:{value:1}};if(SBART)Object.assign(U,{uRefl:{value:null},uRM:{value:new TH.Matrix4()},uRK:{value:new TH.Vector3()},uHR:{value:0},uHF:{value:0}});
 // ---- the one material everything uses (PBR + the game's tile atlas) ----
 const TOON=sh=>{if(!SBART)return;sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_pars_fragment>','float toonNL(float d){return smoothstep('+SF.band0.toFixed(3)+','+SF.band1.toFixed(3)+',d);}\n'+TH.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );','float dotNL = toonNL( dot( geometryNormal, directLight.direction ) );'))};
 function mkMat(o,mo){const m=new TH.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:.85,metalness:0,envMapIntensity:.6},o||{}));if(mo){m.userData.uMo={value:new TH.Vector4()};m.userData.uMc={value:new TH.Vector4()}}
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);if(mo){sh.uniforms.uMo=m.userData.uMo;sh.uniforms.uMc=m.userData.uMc}
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aCol;attribute float aTG;attribute vec2 aUv;varying vec3 vCol;varying float vTile;varying float vGlow;varying vec2 vUv2;varying vec3 vWp;'+(mo?MORPHG:'varying float vMg;'))
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvCol=pow(max(aCol,vec3(0.)),vec3(2.2));float tt=floor(aTG*.5+.001);vTile=tt;vGlow=aTG-tt*2.;vUv2=aUv;'+(mo?'transformed=mP;':'vMg=0.;')+'vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
   if(mo)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec4 mW=modelMatrix*vec4(position,1.);vec3 mN=mat3(modelMatrix)*objectNormal;vec3 mw3=mW.xyz;vMg=morphW(mw3,mN);mW.xyz=mw3;mat4 mI=inverse(modelMatrix);vec3 mP=(mI*mW).xyz;objectNormal=normalize(mat3(mI)*mN);');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uAt;uniform sampler2D uAv;uniform float uNight;uniform float uWT;uniform float uDayW;'+(SBART?'uniform sampler2D uRefl;uniform mat4 uRM;uniform vec3 uRK;uniform float uHR;uniform float uHF;':'')+'\nvec4 atl(vec2 tl,vec2 uv){vec2 lc=vec2(fract(uv.x),1.-fract(uv.y))*.94+.03;vec2 g=vec2(uv.x,-uv.y)*(.94/5.);vec2 dx=dFdx(g),dy=dFdy(g);float r=max(length(dx),length(dy))*1600.;float k=r>8.?8./r:1.;return textureGrad(uAt,(tl+lc)/5.,dx*k,dy*k);}\nvec2 ch2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}\nfloat cau(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=ch2(i+g);o=.5+.42*sin(uWT*.8+6.2831*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return 1.-smoothstep(0.,.13,b-a);}varying vec3 vCol;varying float vTile;varying float vGlow;varying vec2 vUv2;varying float vMg;varying vec3 vWp;\nfloat hs2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vnz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs2(i),hs2(i+vec2(1.,0.)),f.x),mix(hs2(i+vec2(0.,1.)),hs2(i+vec2(1.,1.)),f.x),f.y);}\n')
    .replace('#include <map_fragment>',`float t=floor(vTile+.5);vec2 tl=vec2(mod(t,5.),floor(t/5.+.001));
     vec4 raw=atl(tl,vUv2);float isGd=step(3.5,t)*step(t,7.5)+step(11.5,t)*step(t,12.5)+step(22.5,t)*step(t,23.5),isBl=isGd*(1.-step(5.5,t)*step(t,6.5));
     vec2 u2=vec2(-vUv2.y,vUv2.x)*.61+vec2(.37,.71);vec4 r2=atl(tl,u2);raw=mix(raw,r2,isBl*smoothstep(.3,.7,vnz(vWp.xz*.08+3.1)));
     vec4 avg=texture2D(uAv,(tl+.5)/5.);float vdist=length(vViewPosition);vec4 tx=mix(raw,avg,smoothstep(70.,260.,vdist));
     vec3 base=tx.rgb*mix(vec3(1.),vCol,tx.a);float mn=vnz(vWp.xz*.016)*.6+vnz(vWp.xz*.07)*.4;base*=mix(vec3(1.),mix(${SBART?'vec3(.88,.92,.86),vec3(1.1,1.08,1.02)':'vec3(.72,.76,.66),vec3(1.26,1.22,1.1)'},mn),isGd);float em=vGlow*(vGlow<.5?(1.-uNight*.75):1.);diffuseColor.rgb*=base*(1.-min(em,1.)*.85);
     if(vWp.y<-.15){float uw=clamp(-vWp.y/9.,0.,1.);float cs=(cau(vWp.xz*.16)*.65+cau(vWp.xz*.27+7.3)*.45)*(1.-uw*.7);diffuseColor.rgb=diffuseColor.rgb*mix(vec3(1.),vec3(.5,.78,.82),min(1.,-vWp.y/5.))+vec3(.75,.95,1.)*cs*.38*uDayW;}
     float isG=step(8.5,t)*step(t,9.5)+step(14.5,t)*step(t,15.5)*(1.-raw.a)+step(.5,t)*step(t,3.5)*(1.-raw.a)+step(19.5,t)*step(t,20.5)+step(23.5,t);
     float isC=step(15.5,t)*step(t,18.5)+step(20.5,t)*step(t,22.5)+step(13.5,t)*step(t,14.5);`)
    .replace('#include <roughnessmap_fragment>',SBART?'float roughnessFactor=mix(mix(mix('+SF.rough.toFixed(2)+','+SF.roughRoad.toFixed(2)+',step(4.5,t)*step(t,5.5)),.12+.1*uNight,isG),.32+.1*uNight,isC);':'float roughnessFactor=mix(mix(roughness,.1+.16*uNight,isG),.3+.2*uNight,isC);')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=1.-.5*uNight;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=isC*(.18+.12*step(13.5,t)*step(t,14.5))+isG*.05'+(SBART?'+step(4.5,t)*step(t,5.5)*.35':'')+';')
    .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=base*em*1.3;
     float cur=step(14.5,t)*step(t,15.5),isF=step(.5,t)*step(t,3.5)+cur;vec2 cell=floor(vUv2*(1.+cur*2.));float hs=fract(sin(dot(cell+vec2(t*7.13,t*3.1),vec2(12.9898,78.233)))*43758.5453);
     float on=max(step(2.5,t)*step(t,3.5),step(.5,hs));totalEmissiveRadiance+=pow(mix(vec3(1.,.8,.55),vec3(.55,.78,1.),step(.62,hs)*(1.-step(2.5,t)*step(t,3.5))),vec3(2.2))*uNight*(isF*(1.-raw.a)*on*.8+step(23.5,t)*step(.6,hs)*${SBART?'.4':'1.15'});
     totalEmissiveRadiance+=base*2.*uNight*step(16.5,t)*step(t,18.5)*(1.-raw.a);`+(SBART?'totalEmissiveRadiance+=vec3(.22,.75,1.)*'+SF.winDay.toFixed(2)+'*(1.-uNight)*(isF*(1.-raw.a)+step(23.5,t));':'')).replace('#include <opaque_fragment>',(SBART?RFS:'')+'#include <opaque_fragment>');TOON(sh)};
  m.customProgramCacheKey=()=>(SBART?'bs20':'bi16')+(o&&o.polygonOffset?'r':'')+(mo?'m':'');return m}
 const HULL=new TH.ShaderMaterial({uniforms:{uC:{value:new TH.Vector3()},uPx:{value:new TH.Vector2(.004,.004)},uCol:{value:new TH.Color(0x303c49)}},side:TH.BackSide,toneMapped:false,
  vertexShader:'uniform vec3 uC;uniform vec2 uPx;void main(){vec3 rd=position-uC;vec3 d=normalize(mix(normal,rd/max(length(rd),1e-4),.7));vec4 pv=modelViewMatrix*vec4(position,1.);vec3 dv=mat3(modelViewMatrix)*d;vec4 cp=projectionMatrix*pv;vec2 sd=(projectionMatrix*vec4(dv,0.)).xy;float k=smoothstep(95.,30.,-pv.z);if(dot(sd,sd)>1e-10)cp.xy+=normalize(sd)*uPx*cp.w*k;gl_Position=cp;}',
  fragmentShader:'uniform vec3 uCol;void main(){gl_FragColor=vec4(uCol,1.);\n#include <colorspace_fragment>\n}'});
 const hullBR=function(r,sc,c,g,m){if(g.boundingSphere)m.uniforms.uC.value.copy(g.boundingSphere.center);m.uniformsNeedUpdate=true};
 // Zoo meshes batch many colours in a single draw. Share the entire vertex
 // palette across all animals, including the animated skins and eye glints.
 const zooPlastic=new TH.MeshPhysicalMaterial({roughness:.36,metalness:0,
  clearcoat:.72,clearcoatRoughness:.18,envMapIntensity:.73});
 zooPlastic.defaultAttributeValues={aSocket:[1]};
 zooPlastic.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
   attribute vec3 aCol;
   attribute float aSocket;
   varying float vSocket;
   attribute float aTG;
   varying vec4 vToy;`).replace('#include <begin_vertex>',`#include <begin_vertex>
   vSocket=aSocket;
   vToy=vec4(pow(max(aCol,vec3(0.)),vec3(2.2)),mod(aTG,2.));`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
   varying float vSocket;
   varying vec4 vToy;`).replace('#include <color_fragment>',`
   diffuseColor.rgb*=vToy.rgb*(1.-.85*vToy.a);`).replace('#include <emissivemap_fragment>',`
   totalEmissiveRadiance+=(vToy.rgb*1.85+vec3(.14))*vToy.a;
  `).replace('#include <opaque_fragment>',`
   // Soft reflected light and a shallow shadow with a narrow bevel at the joint.
   float aa=max(.002,fwidth(vSocket)*.65);
   float groove=1.-smoothstep(.001,.006+aa,abs(vSocket));
   float lip=1.-smoothstep(0.,.005+aa,abs(vSocket-.009));
   float softbox=max(0.,dot(normal,normalize(vec3(-.4,.76,.58))));
   outgoingLight+=.085*diffuseColor.rgb+.14*pow(softbox,13.);
   outgoingLight*=1.+(.14*lip-.33*groove)*min(1.,.012/aa);
   #include <opaque_fragment>`);
 };
 const MAT=mkMat(),MATR=mkMat({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),MATA={};
 const MATH=SBART?(()=>{const m=mkMat(),ob=m.onBeforeCompile;m.onBeforeCompile=sh=>{ob(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','{vec3 vdH=normalize(vViewPosition);float rm=pow(1.-clamp(dot(normal,vdH),0.,1.),2.4);outgoingLight+=mix(vec3(1.,.3,.85),vec3(.25,.9,1.),step(0.,normal.x))*rm*uHR+diffuseColor.rgb*uHF;}\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'hero24';return m})():null;
 const matA=a=>{const k=Math.round(a*20);return MATA[k]||(MATA[k]=mkMat({transparent:true,opacity:k/20,depthWrite:false}))};
 // ---- geometry from the game's 12-float vertex arrays (shared, not copied) ----
 const GEO=new WeakMap();
 function fixWinding(f){const tmp=new Float32Array(12);for(let o=0;o+36<=f.length;o+=36){const ax=f[o],ay=f[o+1],az=f[o+2],ux=f[o+12]-ax,uy=f[o+13]-ay,uz=f[o+14]-az,vx=f[o+24]-ax,vy=f[o+25]-ay,vz=f[o+26]-az;
   const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,nx=f[o+3]+f[o+15]+f[o+27],ny=f[o+4]+f[o+16]+f[o+28],nz=f[o+5]+f[o+17]+f[o+29];
   if(cx*nx+cy*ny+cz*nz<0){tmp.set(f.subarray(o+12,o+24));f.copyWithin(o+12,o+24,o+36);f.set(tmp,o+24)}}}
 function geo12(f,idx,nw){if(!idx&&!nw&&!/nowind/.test(location.hash||''))fixWinding(f);const ib=new TH.InterleavedBuffer(f,12);const g=new TH.BufferGeometry();
  g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('normal',new TH.InterleavedBufferAttribute(ib,3,3));g.setAttribute('aCol',new TH.InterleavedBufferAttribute(ib,3,6));
  g.setAttribute('aTG',new TH.InterleavedBufferAttribute(ib,1,9));g.setAttribute('aUv',new TH.InterleavedBufferAttribute(ib,2,10));if(idx)g.setIndex(new TH.BufferAttribute(idx,1));g.computeBoundingSphere();return g}
 function geoOf(mesh){let g=GEO.get(mesh);if(g)return g;const f=BUFSRC.get(mesh.buf);if(!f)return null;
  if(mesh.tex){const ib=new TH.InterleavedBuffer(f,8);g=new TH.BufferGeometry();g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('normal',new TH.InterleavedBufferAttribute(ib,3,3));g.setAttribute('uv',new TH.InterleavedBufferAttribute(ib,2,6));g.computeBoundingSphere()}
  else g=geo12(f,mesh.idx||null,mesh.nowind);
  if(mesh.socket)g.setAttribute('aSocket',new TH.BufferAttribute(mesh.socket,1));
  GEO.set(mesh,g);return g}
 const TEXM=new Map();function texMat(t){let m=TEXM.get(t);if(m)return m;const c=TEXCANVAS.get(t);const ct=new TH.CanvasTexture(c);ct.colorSpace=TH.SRGBColorSpace;ct.anisotropy=4;c.__ct=ct;
  if(t===ringTex||hqLitSigns.has(t)){
   m=new TH.MeshBasicMaterial({map:ct,alphaTest:t===ringTex?0:.45,side:TH.DoubleSide,color:new TH.Color(1.65,1.65,1.65)});
   TEXM.set(t,m);return m
  }
  m=new TH.MeshStandardMaterial({map:ct,alphaTest:.5,roughness:SBART?1:.7,side:TH.DoubleSide});if(SBART){m.onBeforeCompile=TOON;m.customProgramCacheKey=()=>'tx20'}TEXM.set(t,m);return m}
 R3S={dispose(mesh){const g=GEO.get(mesh);if(g){g.dispose();GEO.delete(mesh)}},touch(mesh){const g=GEO.get(mesh);if(!g)return;g.attributes.position.data.needsUpdate=true;if(!g.__sk){g.computeBoundingSphere();g.boundingSphere.radius*=1.6;g.__sk=1}},refreshTex(){for(const[t,m]of TEXM)if(m.map)m.map.needsUpdate=true}};
 // Spatial batches share prototypes. Repack only after a plant changes state.
 // Low graphics swaps entire distant sectors, retaining instance transforms,
 // counts and the original bounds for destruction and automatic regrowth.
 const distantPlants=new Map();
 function distantPlant(id){
  if(distantPlants.has(id))return distantPlants.get(id);
  const g=new GB(),wood=col(0x986239),green=col(0x518b39);
  if(id===0){
   g.add(CYL7,wood,[0,1,0],[.23,2,.23]);
   for(let i=0;i<3;i++){
    const r=2-.49*i;
    g.add(CONE7,col([0x275626,0x386b29,0x50862c][i]),[0,2.72+i*1.48,0],[r,2.8,r])}
  }else if(id===1){
   g.add(CYL7,wood,[0,1.7,0],[.28,3.4,.28]);
   g.add(shrubLeaf,green,[0,4.45,0],[2.36,1.87,2.36])
  }else if(id===4){
   g.add(CYL7,wood,[0,3,0],[.24,6,.24]);
   for(let i=0;i<3;i++)g.add(OCT,green,[0,6,0],[2.92,.53,.68],[0,i*1.047,0])
  }else{
   g.add(shrubLeaf,green,[0,.47,0],[1.16,.65,1.16])
  }
  const geo=geo12(new Float32Array(g.a));
  distantPlants.set(id,geo);return geo
 }
 const prototypes=new Map();
 function foliageMaterial(pine){
  const plantMat=mkMat(),compilePlant=plantMat.onBeforeCompile;
  plantMat.onBeforeCompile=sh=>{
   compilePlant(sh);
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight+=uNight*(base*.34+${pine?'vec3(.056,.16,.075)':'vec3(.035,.18,.32)'}*rim*rim*.6);
    #include <opaque_fragment>`);
   sh.vertexShader=sh.vertexShader.replace('modelMatrix*vec4(transformed','modelMatrix*instanceMatrix*vec4(transformed');
  };
  plantMat.customProgramCacheKey=()=>pine?'pine41':'grove38';
  return plantMat
 }
 const plantMat=foliageMaterial(false),pineMat=foliageMaterial(true);
 const streetMat=mkMat(),compileStreet=streetMat.onBeforeCompile;
 streetMat.onBeforeCompile=shader=>{
  compileStreet(shader);
  shader.vertexShader=shader.vertexShader.replace('modelMatrix*vec4(transformed','modelMatrix*instanceMatrix*vec4(transformed')
 };
 streetMat.customProgramCacheKey=()=>'street54';
 for(const batch of groves.values()){
  const {id,items}=batch,street=id===CITY_LAMP||id===CITY_PLANTER;
  if(!prototypes.has(id)){
   const g=new GB();
   if(street)cityFixture(g,id);
   else if(id<5)realTree(g,0,0,0,1,id,.4);
   else if(id===10||id===11){
    // Rounded squash and cabbages nestled in a folded collar of leaves.
    const gold=id===10,leaf=col(gold?0x699137:0x328343);
    g.add(shrubLeaf,col(gold?0xfba630:0x98cc4a,.17),[0,.52,0],[.7,.54,.7]);
    for(let j=0;j<4;j++){
     const a=j*Math.PI/2,point=(r,h,t)=>[r*Math.sin(t),h,r*Math.cos(t)];
     const left=point(.64,.33,a-Math.PI/4),right=point(.64,.33,a+Math.PI/4);
     const tip=point(.92,.47,a),fold=point(.49,.52,a),root=[0,-.18,0];
     g.tri0(root,left,tip,leaf);g.tri0(root,tip,right,leaf);
     g.tri0(left,fold,tip,leaf);g.tri0(tip,fold,right,leaf)
    }
   }
   else floweringShrub(g,id);
   prototypes.set(id,geo12(new Float32Array(g.a)))}
  const mesh=new TH.InstancedMesh(prototypes.get(id),street?streetMat:id===0?pineMat:plantMat,items.length);
  mesh.receiveShadow=true;mesh.castShadow=id!==CITY_LAMP;
  worldG.add(mesh);
  batch.refresh=()=>{
   let n=0;
   for(const item of items)if(item.piece.alive)mesh.setMatrixAt(n++,item.matrix);
   mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
  };
  for(const item of items){
   item.matrix=new TH.Matrix4().makeRotationY(item.angle).scale(new TH.Vector3(item.s,item.s,item.s)).setPosition(item.x,item.y,item.z);
   let alive=true;
   Object.defineProperty(item.piece,'alive',{get:()=>alive,set:value=>{
    if(value!==alive){alive=value;batch.dirty=true}
   }})}
  batch.refresh();mesh.computeBoundingSphere();
  const sphere=mesh.boundingSphere,full=mesh.geometry;
  // Use the lightweight pine silhouette for distant HQ landscaping on Fancy too.
  const campus=id===0&&items.every(item=>hqQ(item.x,item.z)<160);
  batch.updateDetail=()=>{
   const low=S.gfx==='low'&&!(window.SPL&&SPL.on);
   const distance=(low||campus&&!(window.SPL&&SPL.on))?sphere.center.distanceTo(camera.position)-sphere.radius:0;
   // Skip subpixel flower and bush batches on low. Split screen needs both views.
   mesh.visible=!low||id<5||distance<175;
   const far=distance>95;
   mesh.geometry=far&&!street?distantPlant(id):full
  }
 }
 // ---- static world: chunks, roads, terrain ----
 function syncSet(set,mat){for(const c of set.cs){if(c.o3&&c.o3.userData.m===c.mesh)continue;if(c.o3){worldG.remove(c.o3);c.o3.geometry.dispose();c.o3=null}
   if(!c.mesh)continue;const f=BUFSRC.get(c.mesh.buf);const o=new TH.Mesh(geo12(f),mat);o.castShadow=mat===MAT;o.receiveShadow=true;o.userData.m=c.mesh;o.matrixAutoUpdate=false;c.o3=o;worldG.add(o)}}
 // Reuse the dirt tile for its cool pebbles. Warm pixels take the sand palette.
 const groundMat=mkMat(),compileGround=groundMat.onBeforeCompile;
 groundMat.customProgramCacheKey=()=>'ground46';
 groundMat.onBeforeCompile=sh=>{
  compileGround(sh);
  // Keep blended slope vertices out of the road and pavement atlas slots.
  sh.fragmentShader=sh.fragmentShader.replace('float t=floor(vTile+.5);',`
   bool mountain=vWp.y>27. && distance(vWp.xz,vec2(-200.))<116.;
   vec2 crater=vWp.xz-vec2(-620.,620.);
   bool volcano=dot(crater,crater)<14884. && vWp.y>-.5;
   float t=volcano?(vWp.y<2.?7.:4.):mountain?4.:floor(vTile+.5);`).replace('vec4 raw=atl',`
   // Fade out the second grass layer before reusing its atlas read
   // for sand. The warm vertex tint distinguishes coasts from ponds.
   float coast=t==7.?smoothstep(.09,.16,vCol.r)*(1.-smoothstep(2.6,3.6,vWp.y)):0.;
   float beach=0.;
   vec4 raw=atl`).replace('vec4 r2=atl(tl,u2);','vec4 r2=atl(coast>=1.?vec2(3.,4.):tl,u2);isBl*=1.-coast;').replace('float em=vGlow',`
   if(t==7.)base*=mix(vec3(.68,.92,1.22),vec3(.59,.89,1.26),uNight);
   if(coast>=1.){
    float phase=vWp.z*3.6+vWp.x*.7+1.1*sin(vWp.x*1.08)+mn*5.;
    if(max(abs(vWp.x),abs(vWp.z))>500.)phase+=3.*sin(vWp.z*.52+vWp.x*.3)+mn*9.;
    float wave=sin(phase);
    float ridge=smoothstep(.47,.99,wave);
    float pebble=smoothstep(-.035,.065,r2.b-r2.r);
    vec3 sand=vec3(1.,.48,.245)*(.71+.29*r2.r+.076*wave+.105*ridge);
    float drift=(r2.r-.46)*.26+(raw.g-.6)*.19;
    beach=smoothstep(.16,.54,vCol.r+drift)*(1.-smoothstep(1.6,2.6,vWp.y));
    base=mix(base,mix(sand,r2.rgb,pebble*.91),beach);
   }
   float em=vGlow`).replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(mountain||volcano){
    vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    normal=facet;
    // Stable triangular cuts on the terrain's five-unit grid.
    vec2 grid=volcano?(crater+128.)/3.2:vWp.xz*.2,cell=floor(grid);
    float cut=step(1.,fract(grid.x)+fract(grid.y));
    float tint=fract(dot(cell,vec2(.371,.673))+cut*.216);
    diffuseColor.rgb*=.72+.43*tint;
    // Slope comes from the triangle in world space, independent of view.
    vec3 faceW=normalize(cross(dFdx(vWp),dFdy(vWp)));
    float up=inverseTransformDirection(normalize(vNormal),viewMatrix).y;
    float lip=mix(faceW.y,up,.52)+.15*(mn-.5);
    float moss=smoothstep(.64,.82,lip)*smoothstep(30.,39.,vWp.y)*(1.-smoothstep(130.,138.,vWp.y));
    if(volcano){
     // Broken seams widen toward the hot rim. Reuse the rock grain.
     float r=length(crater);
     float seam=abs(sin(atan(crater.y,crater.x+.001)*5.+.044*r+mn*4.+.48*tx.r));
     float heat=(1.-smoothstep(0.,.19,seam))*smoothstep(9.,51.,vWp.y)*smoothstep(.27,.56,mn);
     heat=max(heat,1.-smoothstep(14.,19.,r+mn*2.));
     totalEmissiveRadiance+=vec3(1.,.105,.014)*heat;
     moss=0.; // Exposed basalt down to the sand.
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.04,.17,.016),vec3(.18,.46,.045),mn),moss);
   }`).replace('totalEmissiveRadiance+=base*em',`
   totalEmissiveRadiance+=uNight*diffuseColor.rgb*(.22+.42*beach);
   // Use existing ground grain for pools of cool light on the turf.
   if(t==7.){
    float grass=smoothstep(.01,.16,vCol.g-vCol.r)*tx.a;
    totalEmissiveRadiance+=vec3(.004,.039,.032)*uNight*grass*mn*tx.g;
   }
   totalEmissiveRadiance+=base*em`);
 };
 const TERR=terrains.map(t=>{const o=new TH.Mesh(geo12(t.d,t.idx),SBART?groundMat:MAT);o.receiveShadow=true;o.castShadow=true;o.matrixAutoUpdate=false;worldG.add(o);return o});
 function syncTerrain(){terrains.forEach((t,i)=>{if(t.v3===t.d)return;t.v3=t.d;const o=TERR[i];o.geometry.dispose();o.geometry=geo12(t.d,t.idx)})}
 const floorO=new TH.Mesh(geoOf(floorMesh),MAT);floorO.matrixAutoUpdate=false;worldG.add(floorO);
 // ---- water (the game's own water shader, ported) ----
 const WU={uTop:{value:new TH.Vector3()},uHor:{value:new TH.Vector3()},uCam:{value:new TH.Vector3()},uSun:{value:new TH.Vector3()},uFog:{value:new TH.Vector3()},uFogR:{value:new TH.Vector2()},uT:{value:0},uDay:{value:1},uLow:{value:0},uDeep:{value:new TH.Vector3()},uSkyC:{value:new TH.Vector3()},uSpecC:{value:new TH.Vector3()},uHm:{value:tHm},uNm:{value:(()=>{const t=new TH.DataTexture(waterNormalData(),256,256,TH.RGBAFormat);t.wrapS=t.wrapT=TH.RepeatWrapping;t.magFilter=TH.LinearFilter;t.minFilter=TH.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t})()}};
 const waterMat=new TH.ShaderMaterial({uniforms:WU,transparent:true,depthWrite:false,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader:`varying vec3 vW;uniform vec3 uCam,uSun,uFog,uDeep,uSkyC,uSpecC,uTop,uHor;uniform vec2 uFogR;uniform float uT,uDay,uLow;uniform sampler2D uHm,uNm;
  float fogf(float d){float f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.);return f*f*(3.-2.*f);}
  void main(){
   vec2 p=vW.xz;
   float vd=distance(uCam,vW);
   vec2 hm=texture2D(uHm,(p+1000.)/2000.).rg;
   float dep=max(12.-32.*hm.r,0.),pond=hm.g,night=1.-uDay;
   // Two scrolling normals, with their alpha noise reused for breakers.
   vec4 a=texture2D(uNm,p*.024+vec2(.011,.007)*uT);
   // Stretch the existing fine noise into short ripples on still water.
   vec4 b=texture2D(uNm,p*mix(vec2(.066),vec2(.104,.32),pond)-vec2(.009,.017)*uT);
   vec2 slope=(a.xy-.5)*1.25+(b.xy-.5)*.78;
   float swell=a.a;
   if(uLow<.5){
    vec4 broad=texture2D(uNm,p*.006+uT*.002);
    slope+=(broad.xy-.5)*1.4;
    swell=broad.a;
   }
   vec3 n=normalize(vec3(-slope.x,1.+pond*1.7,-slope.y));
   vec3 v=normalize(uCam-vW),rv=reflect(-v,n);
   float rim=1.-clamp(dot(n,v),0.,1.);
   float glint=pow(max(dot(rv,uSun),0.),128.);
   float shore=1.-smoothstep(.2,6.,dep);
   vec3 sea=mix(vec3(.085,.10,.39),uDeep*vec3(.78,.84,1.),uDay);
   vec3 c=mix(sea,vec3(.09,.83,.84),shore*.91);
   c=mix(c,mix(vec3(.095,.09,.32),vec3(.06,.36,.44),uDay),pond);
   c=mix(c,mix(uHor,uTop,smoothstep(0.,.6,rv.y)),rim*rim*.62);
   // Break up reflected lights with the existing wave samples. Steep
   // views see scattered glints instead of long, parallel light paths.
   float overhead=smoothstep(.16,.72,v.y)*(1.-pond);
   float drift=(swell-.5)*(.95+7.*overhead)+(a.a-.5)*pond;
   float lane=sin(dot(v.xz,vec2(9.,13.))+slope.x*1.85+b.a*.39+drift);
   float shine=smoothstep(.79,1.,abs(lane))*(.08+smoothstep(-.01,.24,slope.y)*.92);
   shine*=1.-.62*overhead;
   vec3 neon=mix(vec3(.04,.77,1.),vec3(1.,.12,.88),step(0.,lane));
   c+=pond*mix(vec3(.13,.095,.24),vec3(.12,.22,.19),uDay)*smoothstep(.57,.82,b.a);
   c+=night*mix(neon,vec3(1.,.62,.18),pond*step(.93,lane))*shine*mix(.69-.49*shore,.62,pond);
   float crest=smoothstep(.13,.39,slope.y);
   c+=glint*uSpecC*(1.-.45*pond)+vec3(.14,.24,.39)*crest*(1.-.83*pond);
   c+=uDay*(1.-pond)*vec3(.08,.27,.25)*smoothstep(.035,.28,slope.y);
   c=mix(c,c*vec3(.84,.94,1.),uDay*pond*.65);
   float edge=dep+.68*(a.a-.5)+.36*(b.a-.5)+.09*sin(uT*1.6);
   float foam=(1.-smoothstep(.13,.41,abs(edge-.27)))+
     .55*(1.-smoothstep(.03,.17,abs(edge-.81)))*smoothstep(.38,.65,b.a);
   foam=clamp(foam,0.,1.)*(1.-pond);
   c=mix(c,vec3(.92,.99,1.),foam);
   vec4 r=vec4(c,min(1.,.98-.39*shore+.39*pond+foam));
  vec3 o=mix(r.rgb,uFog,fogf(vd));
  // Low clips the sea while night fog is still faint. Match the lower
  // sky dome before the cut, without drawing any more distant geometry.
  if(uLow>.5 && v.y>0. && vd>560.){
   vec3 horizon=mix(uHor*(1.-.15*smoothstep(0.,.25,v.y)),vec3(.39,.14,.71),night);
   o=mix(o,horizon,smoothstep(560.,${FAR_LOW.toFixed(1)},vd));
  }
  gl_FragColor=linearToOutputTexel(vec4(pow(max(o,vec3(0.)),vec3(2.2)),r.a));}`});
 const waterO=new TH.Mesh(new TH.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),waterMat);waterO.renderOrder=2;waterO.frustumCulled=false;worldG.add(waterO);
 if(bearPool){
  const pool=new TH.Mesh(new TH.PlaneGeometry(22,22).rotateX(-Math.PI/2),waterMat);
  pool.position.set(BEAR[0]+8,bearPool,BEAR[1]-6);
  pool.renderOrder=2;worldG.add(pool)
 }
 // ---- sky dome (the game's sky shader: sun, moon, stars) ----
 // One small, repeating cloud bank. Paint the lit edges once at load time.
 const cloudStrip=document.createElement('canvas');
 cloudStrip.width=512;cloudStrip.height=128;
 const brushSky=cloudStrip.getContext('2d');
 brushSky.filter='blur(.55px)';
 for(const [cx,cy,size] of [[76,88,.76],[248,96,.51],[403,82,.71]]){
  for(const [ox,oy,r] of [[-37,1,14],[27,-5,19],[4,-14,23],[-18,-7,19],[44,3,11],[10,2,16],[-6,5,12]]){
   const x=cx+ox*size,y=cy+oy*size,w=r*size;
   const grad=brushSky.createRadialGradient(x+3,y+w*.55,1,x,y,w*1.55);
   grad.addColorStop(0,'#402184');grad.addColorStop(.56,'#7132c6');
   grad.addColorStop(.83,'#b55de6');grad.addColorStop(1,'#f5a4ff');
   brushSky.fillStyle=grad;brushSky.beginPath();brushSky.ellipse(x,y,w*1.4,w*.84,0,0,7);brushSky.fill()
  }
  const base=brushSky.createLinearGradient(0,cy-7*size,0,cy+13*size);
  base.addColorStop(0,'#6531ad00');base.addColorStop(1,'#482092');
  brushSky.fillStyle=base;brushSky.beginPath();brushSky.ellipse(cx,cy+4*size,59*size,10*size,0,0,7);brushSky.fill()
 }
 const bank=new TH.CanvasTexture(cloudStrip);bank.wrapS=TH.RepeatWrapping;
 bank.generateMipmaps=false;bank.minFilter=TH.LinearFilter;
 const SU={uBank:{value:bank},uCloud:{value:0},uDrift:{value:0},uTop:{value:new TH.Vector3()},uHor:{value:new TH.Vector3()},uSunD:{value:new TH.Vector3()},uMoonD:{value:new TH.Vector3()},uNight:{value:0},uSet:{value:0}};
 const skyMat=new TH.ShaderMaterial({uniforms:SU,side:TH.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 vD;uniform vec3 uTop,uHor,uSunD,uMoonD;uniform float uNight,uSet,uCloud,uDrift;uniform sampler2D uBank;
  float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
vec3 ors(vec3 d,vec3 sd,vec3 col){float q=length(d-sd);return col*(smoothstep(.0048,.0016,q)+exp(-q*q/.00016)*.32);}

  void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(uHor,uTop,smoothstep(0.,.55,y));c=mix(c,uHor*.85,smoothstep(0.,-.25,y));
  float s=max(dot(d,uSunD),0.);c+=vec3(1.,.5,.22)*pow(s,5.)*.5*uSet;c+=vec3(1.,.95,.85)*(pow(s,300.)*1.1+smoothstep(.9992,.9995,s)*3.)*(1.-uNight*.95);
  vec3 dusk=mix(vec3(.39,.14,.71),vec3(.045,.039,.205),smoothstep(-.06,.48,y));
  c=mix(c,dusk,uCloud*uNight);
  // A single stereographic grid covers the hemisphere without a seam.
  // Reuse one hash for placement and brightness. Only rare cells pulse.
  if(y>.01&&uNight>0.){
   vec2 grid=d.xz*(60./(1.+y));
   float star=hs(vec3(floor(grid),17.));
   if(star>.71){
    vec2 p=fract(grid)-.5;
    float light;
    if(star>.994){
     vec2 arm=abs(p);
     float pulse=.84+.28*sin(uDrift*1450.+dot(floor(grid),vec2(1.7,4.1)));
     float ray=max(arm.x,arm.y)+min(arm.x,arm.y)*4.;
     light=pulse*(1.65*(1.-smoothstep(.10,.51,ray))+.42*(1.-smoothstep(0.,.46,length(p))));
    }else{
     p+=.55*(fract(star*vec2(51.,173.))-.5);
     light=(.55+.46*fract(star*29.))*(1.-smoothstep(.015,.19/(1.+y),length(p)));
    }
    c+=vec3(.8,.87,1.)*light*smoothstep(.01,.23,y)*uNight;
   }
  }
  // One painted bank in all lighting states. Keep the same silhouettes
  // through dawn and dusk, including when flying above the island.
  float bankHeight=mix(.62,.42,uNight);
  if(uCloud>0.&&y>0.&&y<bankHeight){
   vec4 cloud=texture2D(uBank,vec2(atan(d.z,d.x)*.47746483+uDrift,y/bankHeight));
   vec3 lilac=mix(cloud.rgb,vec3(.38,.31,.62),.13);
   vec3 pearl=mix(vec3(.68,.75,.98),vec3(1.,.985,.96),smoothstep(.22,.78,cloud.r));
   pearl=mix(pearl,vec3(1.,.64,.58),.55*uSet);
   c=mix(c,mix(pearl,lilac,uNight),cloud.a*.93*uCloud*smoothstep(0.,.07,y));
  }
  float q=length(d-uMoonD);
  float halo=exp(-q*q*16.);
  c+=(vec3(.18,.14,.46)*halo+vec3(.44,.48,.64)*halo*halo*halo*halo)*uNight;
  vec3 lunar=(d-uMoonD)*88.;
  float maria=.5+.24*sin(lunar.x+cos(lunar.z*2.))+.22*cos(lunar.z+sin(lunar.y*2.))+.1*sin(lunar.x*4.+lunar.z*3.);
  vec3 moon=mix(vec3(.71,.68,1.),vec3(1.,.98,1.),smoothstep(.08,.6,maria)+.23*smoothstep(.06,.08,q));
  c=mix(c,moon,(1.-smoothstep(.078,.081,q))*uNight);
  c+=(ors(d,vec3(0.51358,0.49332,-0.70205),vec3(1.0,0.62,0.38)*0.832)+ors(d,vec3(0.70988,0.24182,-0.66151),vec3(0.74,0.84,1.0)*0.880)+ors(d,vec3(0.61708,0.47824,-0.62489),vec3(0.82,0.88,1.0)*0.650)+ors(d,vec3(0.60952,0.21764,-0.76231),vec3(0.82,0.88,1.0)*0.587)+ors(d,vec3(0.60678,0.34713,-0.71506),vec3(0.82,0.88,1.0)*0.631)+ors(d,vec3(0.61876,0.35928,-0.69860),vec3(0.84,0.9,1.0)*0.643)+ors(d,vec3(0.62856,0.37383,-0.68203),vec3(0.84,0.9,1.0)*0.561))*uNight*smoothstep(.0,.12,y);
  gl_FragColor=linearToOutputTexel(vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.));}`});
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
   if(SBART&&((x>262&&x<315&&Math.abs(x+z)<5.8)||(x>118&&x<160&&z>55&&z<90)))return false;
   const h=H(x,z);if(bearPool&&h<bearPool+.2&&dist2(x,z,-562,-446)<11)return false;
   if(h<1.1||h>34||(hqQ(x,z)<160&&h>3)||Math.abs(x-STAD[0])<52&&Math.abs(z-STAD[1])<72||dist2(x,z,VOLC[0],VOLC[1])<125||nearRoad(x,z,9))return false;
   {const tc=terrainColor(h,x,z,0);if(!(tc[1]>tc[0]*1.12&&tc[1]>tc[2]*1.18))return false}if(groundAt(x,z,h+60)>h+.25)return false;return Math.abs(H(x+1.5,z)-h)+Math.abs(H(x,z+1.5)-h)<1.3};
  // Broad leaves with a shaded base, curved shoulders and a short
  // warm highlight. Five triangles per leaf, four leaves on mobile.
  const mkTuft=(nb,flw)=>{const pos=[],colr=[],nor=[],lin=v=>Math.pow(v,2.2),P3=(x,y,z,c)=>{pos.push(x,y,z);colr.push(...c.map(lin));nor.push(0,1,0)};
   for(let i=0;i<nb;i++){
    const a=i*2.4,ca=Math.cos(a),sa=Math.sin(a),h=i?.32+.18*Math.sin(i*4)**2:.59;
    const point=(r,w,t,c)=>[ca*r-sa*w,h*t,sa*r+ca*w,c];
    const root=[.065,.22,.095],mid=[.14,.54,.19],rim=[.32,.72,.21],r=i?.45:.1;
    const A=point(0,-.085,0,root),B=point(0,.085,0,root);
    const C=point(r*.39,-.164,.62,mid),D=point(r*.39,.164,.62,rim);
    const E=point(r*.8,-.105,.91,rim),F=point(r*.8,.105,.91,[.48,.8,.23]);
    const G=point(r,0,1,[.79,.92,.36]);
    for(const v of [A,B,C,B,D,C,C,D,E,D,F,E,E,F,G])P3(...v)}
   if(flw)for(let i=0;i<4;i++){const c=[[1,.92,.3],[1,.45,.62],[.98,.98,.95],[.72,.5,1]][(Math.random()*4)|0],x=(Math.random()-.5)*.7,z=(Math.random()-.5)*.7,y=.36+Math.random()*.2,r=.07;
    P3(x,0,z,[.15,.3,.1]);P3(x+.012,0,z,[.15,.3,.1]);P3(x,y,z,[.2,.4,.14]);for(let k=0;k<5;k++){const a0=k/5*6.283,a1=(k+1)/5*6.283;P3(x,y+.01,z,[1,.85,.25]);P3(x+Math.cos(a0)*r,y,z+Math.sin(a0)*r,c);P3(x+Math.cos(a1)*r,y,z+Math.sin(a1)*r,c)}}
   const geo=new TH.BufferGeometry();geo.setAttribute('position',new TH.Float32BufferAttribute(pos,3));geo.setAttribute('color',new TH.Float32BufferAttribute(colr,3));geo.setAttribute('normal',new TH.Float32BufferAttribute(nor,3));return geo};
  const geo=mkTuft(MOB?4:5,false);
  // One compact flower cluster for the moving grass grid. Full shrubs
  // remain in the static roadside batches.
  const geoF=SBART?(()=>{const g=new GB();floweringShrub(g,5,true);
   return geo12(new Float32Array(g.a))})():mkTuft(7,true);
  if(geoF.hasAttribute('aCol')){
   const rgb=geoF.getAttribute('aCol'),colors=[];
   for(let i=0;i<rgb.count;i++)colors.push(rgb.getX(i)**2.2,rgb.getY(i)**2.2,rgb.getZ(i)**2.2);
   geoF.setAttribute('color',new TH.Float32BufferAttribute(colors,3));
   geoF.scale(.59,.68,.59)
  }
  const gU={uT:{value:0}},mat=new TH.MeshLambertMaterial({vertexColors:true,side:TH.DoubleSide});
  mat.onBeforeCompile=sh=>{sh.uniforms.uT=gU.uT;sh.uniforms.uDay=WU.uDay;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 gw=instanceMatrix*vec4(0.,0.,0.,1.);float sw=sin(uT*1.9+gw.x*.23+gw.z*.17)*.5+sin(uT*3.1+gw.x*.7)*.2;transformed.x+=sw*.16*position.y*(position.y<1.?1.:.2);transformed.z+=sw*.09*position.y*(position.y<1.?1.:.2);');
   // Diffuse, two-sided foliage. Keep the painted upward normals on
   // both sides of each fan so a grazing view cannot flash white.
   sh.fragmentShader='uniform float uDay;\n'+sh.fragmentShader.replace('#include <normal_fragment_begin>',TH.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
    .replace('#include <emissivemap_fragment>',`
     // The painted green ramp peaks on the leaf tips. Subtract blue
     // to leave the white petals on this shared material alone.
     float tip=smoothstep(.29,.76,diffuseColor.g-diffuseColor.b);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.69,.93),uDay);
     totalEmissiveRadiance+=(diffuseColor.rgb*vec3(.31-.25*tip,.22,.12)+tip*vec3(0.,.19,.27))*(1.-uDay);`)
  };
  mat.customProgramCacheKey=()=>'meadow46';
  const spacing=SBART?(MOB?2.45:1.86):MOB?1.9:1.25,RG=MOB?38:56,N=Math.ceil(RG*2/spacing)**2,IM=new TH.InstancedMesh(geo,mat,N);IM.frustumCulled=false;IM.receiveShadow=true;IM.castShadow=false;IM.count=0;scene.add(IM);
  const IMF=new TH.InstancedMesh(geoF,mat,Math.ceil(N/(SBART?8:6)));IMF.frustumCulled=false;IMF.receiveShadow=true;IMF.count=0;scene.add(IMF);
  const m4t=new TH.Matrix4(),qt=new TH.Quaternion(),ve=new TH.Vector3(),sc=new TH.Vector3(),yA=new TH.Vector3(0,1,0);let lx=1e9,lz=1e9,lastSpacing=0;
  const hs=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
  return{update(){gU.uT.value=time;const far=SPACE.on||state==='title'||eye[1]>H(eye[0],eye[2])+70;IM.visible=IMF.visible=!far;if(far)return;
   const cx=P.x+Math.sin(P.yaw)*RG*.35,cz=P.z+Math.cos(P.yaw)*RG*.35;const SP=S.gfx==='low'?3.2:spacing,NC=Math.ceil(RG*2/SP);
   if(SP===lastSpacing&&Math.hypot(cx-lx,cz-lz)<3.5)return;
   lx=cx;lz=cz;lastSpacing=SP;
   let n=0,nf=0;const gx0=Math.floor((cx-RG)/SP),gz0=Math.floor((cz-RG)/SP);
   for(let i=0;i<NC;i++)for(let j=0;j<NC;j++){const gx=gx0+i,gz=gz0+j,x=(gx+hs(gx,gz))*SP,z=(gz+hs(gz,gx))*SP,dd=Math.hypot(x-cx,z-cz);if(dd>RG)continue;if(!ok(x,z))continue;
    const s=(.58+hs(gx*3,gz*7)*.61)*(1-sstep(RG*.75,RG,dd)*.6);qt.setFromAxisAngle(yA,hs(gz*5,gx*9)*6.283);ve.set(x,H(x,z)-.03,z);sc.set(s,s*(.8+hs(gx,gz*3)*.5),s);m4t.compose(ve,qt,sc);if(hs(gx*11,gz*13)<(SBART?.09:.07)&&nf<IMF.instanceMatrix.count)IMF.setMatrixAt(nf++,m4t);else IM.setMatrixAt(n++,m4t)}
   IM.count=n;IM.instanceMatrix.needsUpdate=true;IMF.count=nf;IMF.instanceMatrix.needsUpdate=true}}})();
 // ---- v23 sci-fi / neon set dressing: road light strips, building roof trims, the airship ----
 const NEON=(()=>{if(!SBART)return null;
  const own=(x,z,r)=>{let k=0;for(const q of ROADS.concat([RUNWAY]))for(let i=0;i+1<q.length;i++){if(q===r)continue;if(segDist(x,z,q[i],q[i+1])<(q===RUNWAY?11.6:5.1))return true}return false};
  const P=[];const line=(r,w,flat,lift)=>{for(let i=0;i+1<r.length;i++){const[ax,az]=r[i],[bx,bz]=r[i+1],L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(L/3)),dx=(bx-ax)/L,dz=(bz-az)/L,nx=-dz,nz=dx,yaw=Math.atan2(dx,dz);
    for(const sd of [-1,1])for(let k=0;k<n;k++){const t=(k+.5)/n,x=ax+(bx-ax)*t+nx*w*sd,z=az+(bz-az)*t+nz*w*sd;if(own(x,z,r))continue;const y=(flat!=null?flat:H(x,z)+lift)+.05;P.push([x,y,z,L/n*.92,yaw])}}};
  for(const r of ROADS){const town=inTown(r[0][0],r[0][1])&&inTown(r[1][0],r[1][1]);line(r,4.75,town?ROADY:null,town?.08:.24)}
  line(RUNWAY,11.2,null,.16);
  const sg=new TH.BoxGeometry(.22,.08,1),sm=new TH.MeshBasicMaterial({color:0xffffff,toneMapped:true});
  const S=new TH.InstancedMesh(sg,sm,P.length);const M=new TH.Matrix4(),Q=new TH.Quaternion(),V=new TH.Vector3(),SC=new TH.Vector3(),YA=new TH.Vector3(0,1,0);
  P.forEach((q,i)=>{Q.setFromAxisAngle(YA,q[4]);V.set(q[0],q[1],q[2]);SC.set(1,1,q[3]);M.compose(V,Q,SC);S.setMatrixAt(i,M)});S.frustumCulled=false;worldG.add(S);
  // roof trims: a thin glowing band around the top of every building
  const B=buildings.filter(b=>b.top===towerTop||!inTown(b.cx,b.cz)),T=[],TC=[];B.forEach((b,i)=>{const y=b.top-.35,w=b.x1-b.x0,d=b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,e=.06,pink=hsh(cx*.13,cz*.29)<.5;
   for(const[x,z,sx,sz]of [[cx,b.z0-e,w+2*e,.12],[cx,b.z1+e,w+2*e,.12],[b.x0-e,cz,.12,d+2*e],[b.x1+e,cz,.12,d+2*e]]){T.push([x,y,z,sx,sz]);TC.push(pink)}});
  const tg=new TH.BoxGeometry(1,.22,1),tm=new TH.MeshBasicMaterial({color:0xffffff,toneMapped:true});const TR=new TH.InstancedMesh(tg,tm,T.length);
  T.forEach((q,i)=>{V.set(q[0],q[1],q[2]);SC.set(q[3],1,q[4]);M.compose(V,new TH.Quaternion(),SC);TR.setMatrixAt(i,M);TR.setColorAt(i,new TH.Color(1,1,1))});TR.frustumCulled=false;worldG.add(TR);
  // the airship: a slow blimp circling over town
  const ship=new TH.Group(),wm=new TH.MeshStandardMaterial({color:0xe9eef5,roughness:.4,metalness:.1}),dm=new TH.MeshStandardMaterial({color:0x3a4356,roughness:.5});
  const hull=new TH.Mesh(new TH.SphereGeometry(1,24,16),wm);hull.scale.set(4.2,4.2,13);ship.add(hull);
  const band=new TH.Mesh(new TH.CylinderGeometry(4.28,4.28,1.1,24,1,true),new TH.MeshBasicMaterial({color:0x40e0ff,side:TH.DoubleSide}));band.rotation.x=Math.PI/2;ship.add(band);
  const gon=new TH.Mesh(new TH.BoxGeometry(2.2,1.4,5),dm);gon.position.set(0,-4.6,0);ship.add(gon);
  const gl2=new TH.Mesh(new TH.BoxGeometry(2.3,.35,4.4),new TH.MeshBasicMaterial({color:0x40e0ff}));gl2.position.set(0,-4.3,0);ship.add(gl2);
  for(const[a,sx,sy]of [[0,.3,3],[Math.PI/2,3,.3]]){const f=new TH.Mesh(new TH.BoxGeometry(sx*2,sy*2,3.2),dm);f.position.set(0,0,-11.5);ship.add(f)}
  const lamp=new TH.Mesh(new TH.SphereGeometry(.45,10,8),new TH.MeshBasicMaterial({color:0xff4fd8}));lamp.position.set(0,-5.4,2.4);ship.add(lamp);
  ship.traverse(o=>{o.castShadow=false;o.receiveShadow=false});scene.add(ship);
  const cD=new TH.Color(),cN=new TH.Color();
  return{update(){const day=ENV.day,nt=ENV.night;const sd=SF.stripDay,sn=SF.stripNight;sm.color.setRGB(sd[0]*day+sn[0]*nt,sd[1]*day+sn[1]*nt,sd[2]*day+sn[2]*nt,TH.LinearSRGBColorSpace);
    const td=SF.trimDay,ta=SF.trimNightA,tb=SF.trimNightB;for(let i=0;i<TC.length;i++){const n=TC[i]?ta:tb;cN.setRGB(td[0]*day+n[0]*nt,td[1]*day+n[1]*nt,td[2]*day+n[2]*nt,TH.LinearSRGBColorSpace);TR.setColorAt(i,cN)}if(TR.instanceColor)TR.instanceColor.needsUpdate=true;
    const a=time*.035;ship.position.set(Math.cos(a)*150,92+Math.sin(time*.4)*1.5,Math.sin(a)*150);ship.rotation.y=-a;ship.visible=!SPACE.on;
    band.material.color.setRGB(.25+1.4*nt,.85+1.1*nt,1.1+2*nt,TH.LinearSRGBColorSpace);lamp.visible=Math.sin(time*3)>0||day>.5}}})();
 // ---- v23b set dressing: runway hazard line, road light slits, metal curbs with glowing insets, bollards, holograms ----
 const SET=(()=>{if(!SBART)return null;const V=new TH.Vector3(),Q=new TH.Quaternion(),SC=new TH.Vector3(),M=new TH.Matrix4(),YA=new TH.Vector3(0,1,0);
  const hzc=document.createElement('canvas');hzc.width=128;hzc.height=32;{const x=hzc.getContext('2d');x.fillStyle='#262b35';x.fillRect(0,0,128,32);x.fillStyle='#ffc629';for(let i=-1;i<5;i++){x.beginPath();x.moveTo(i*32,32);x.lineTo(i*32+16,0);x.lineTo(i*32+32,0);x.lineTo(i*32+16,32);x.closePath();x.fill()}}
  const hzT=new TH.CanvasTexture(hzc);hzT.colorSpace=TH.SRGBColorSpace;hzT.wrapS=TH.RepeatWrapping;hzT.anisotropy=4;
  const cyan=new TH.MeshBasicMaterial({color:0x40e0ff}),curbM=new TH.MeshStandardMaterial({color:0x4a5366,roughness:.42,metalness:.35}),capM=new TH.MeshStandardMaterial({color:0x8a93a6,roughness:.3,metalness:.6}),hazM=new TH.MeshStandardMaterial({map:hzT,roughness:.5});
  const L={curb:[],ins:[],haz:[],bol:[],ring:[],cap:[],slit:[]};
  const along=(r,step,cb)=>{for(let i=0;i+1<r.length;i++){const[ax,az]=r[i],[bx,bz]=r[i+1],Ln=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.floor(Ln/step)),dx=(bx-ax)/Ln,dz=(bz-az)/Ln;for(let k=0;k<n;k++){const t=(k+.5)/n;cb(ax+(bx-ax)*t,az+(bz-az)*t,dx,dz,Ln/n,Math.atan2(dx,dz))}}};
  const near=(x,z,r,lim)=>{for(const q of ROADS.concat([RUNWAY]))for(let i=0;i+1<q.length;i++){if(q===r)continue;if(segDist(x,z,q[i],q[i+1])<(q===RUNWAY?lim+6.5:lim))return true}return false};
  const curbs=(r,half)=>{along(r,6,(cx,cz,dx,dz,seg,yaw)=>{for(const sd of [-1,1]){const nx=-dz*sd,nz=dx*sd,x=cx+nx*(half+.75),z=cz+nz*(half+.75);if(near(x,z,r,8)||inTown(x,z))continue;const y=H(x,z);
     L.curb.push([x,y+.3,z,yaw,1.2,.62,seg-.5]);const ix=cx+nx*(half+.13),iz=cz+nz*(half+.13);L.ins.push([ix,y+.34,iz,yaw,.06,.16,seg*.55]);
     if(((cx*7+cz*3)|0)%3===0)L.haz.push([cx+nx*(half+.14),y+.34,cz+nz*(half+.14),yaw,.05,.34,1.4]);
     if(((cx*5+cz*11)|0)%2===0){const bx=cx+nx*(half+2.2)+dx*seg*.45,bz=cz+nz*(half+2.2)+dz*seg*.45,by=H(bx,bz);L.bol.push([bx,by+.45,bz]);L.ring.push([bx,by+.78,bz]);L.cap.push([bx,by+.98,bz])}}})};
  curbs(RUNWAY,11);for(const r of ROADS){if(inTown(r[0][0],r[0][1])&&inTown(r[1][0],r[1][1]))continue;curbs(r,4.5)}
  // runway: hazard centre line + rows of glowing slits
  {const[a,b]=RUNWAY,len=Math.hypot(b[0]-a[0],b[1]-a[1]),cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
   const g=new TH.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);const t2=hzT.clone();t2.needsUpdate=true;t2.repeat.set(len/3.2,1);const hm=new TH.MeshStandardMaterial({map:t2,roughness:.45,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});
   const line=new TH.Mesh(g,hm);line.scale.set(len,1,1.05);line.rotation.y=yaw+Math.PI/2;line.position.set(cx,H(cx,cz)+.2,cz);line.receiveShadow=true;worldG.add(line);
   along(RUNWAY,8,(x,z,dx,dz,seg,yw)=>{for(const o of [-7.5,-3.5,3.5,7.5]){const px=x-dz*o,pz=z+dx*o;L.slit.push([px,H(px,pz)+.19,pz,yw+Math.PI/2,.3,.05,2.2])}})}
  for(const r of ROADS)along(r,10,(x,z,dx,dz,seg,yw)=>{for(const o of [-2.6,2.6]){const px=x-dz*o,pz=z+dx*o;if(near(px,pz,r,5))continue;const fl=inTown(r[0][0],r[0][1])&&inTown(r[1][0],r[1][1]);L.slit.push([px,(fl?ROADY:H(px,pz)+.24)+.06,pz,yw,.26,.05,1.8])}});
  const box=new TH.BoxGeometry(1,1,1),cyl=new TH.CylinderGeometry(.5,.5,1,12);
  const inst=(geo,mat,list,sc,shadow)=>{if(!list.length)return null;const m=new TH.InstancedMesh(geo,mat,list.length);list.forEach((q,i)=>{Q.setFromAxisAngle(YA,q[3]||0);V.set(q[0],q[1],q[2]);sc(SC,q);M.compose(V,Q,SC);m.setMatrixAt(i,M)});m.castShadow=!!shadow;m.receiveShadow=true;m.frustumCulled=false;worldG.add(m);return m};
  inst(box,curbM,L.curb,(v,q)=>v.set(q[4],q[5],q[6]),true);const INS=inst(box,cyan,L.ins,(v,q)=>v.set(q[4],q[5],q[6]));inst(box,hazM,L.haz,(v,q)=>v.set(q[4],q[5],q[6]));
  inst(cyl,curbM,L.bol,v=>v.set(.7,.9,.7),true);inst(cyl,cyan,L.ring,v=>v.set(.76,.14,.76));inst(new TH.SphereGeometry(.38,12,8,0,Math.PI*2,0,Math.PI/2),capM,L.cap,v=>v.set(1,1,1));
  inst(box,cyan,L.slit,(v,q)=>v.set(q[4],q[5],q[6]));
  // hologram sign stands
  const hc=document.createElement('canvas');hc.width=256;hc.height=176;{const x=hc.getContext('2d');x.fillStyle='rgba(40,200,255,.28)';x.fillRect(0,0,256,176);x.strokeStyle='#8ff3ff';x.lineWidth=6;x.strokeRect(6,6,244,164);x.lineWidth=2;x.strokeRect(18,18,220,140);
   x.fillStyle='#d8fbff';x.beginPath();x.moveTo(128,40);x.lineTo(140,88);x.lineTo(200,104);x.lineTo(200,116);x.lineTo(140,108);x.lineTo(134,140);x.lineTo(150,150);x.lineTo(150,158);x.lineTo(128,152);x.lineTo(106,158);x.lineTo(106,150);x.lineTo(122,140);x.lineTo(116,108);x.lineTo(56,116);x.lineTo(56,104);x.lineTo(116,88);x.closePath();x.fill()}
  const hT=new TH.CanvasTexture(hc);hT.colorSpace=TH.SRGBColorSpace;const holoM=new TH.MeshBasicMaterial({map:hT,transparent:true,opacity:.9,side:TH.DoubleSide,depthWrite:false,blending:TH.AdditiveBlending});
  const HOLO=[];for(const[x,z,yaw]of [[-74,150,0],[-6,151,0],[58,150,0],[-30,191,Math.PI],[40,190,Math.PI],[12,40,Math.PI/2],[-38,-12,0],[62,62,Math.PI/2]]){const y=H(x,z),g=new TH.Group();
   const base=new TH.Mesh(new TH.BoxGeometry(3,.5,1.3),curbM);base.position.y=.25;g.add(base);const lip=new TH.Mesh(new TH.BoxGeometry(2.7,.08,1.05),cyan);lip.position.y=.53;g.add(lip);
   const pane=new TH.Mesh(new TH.PlaneGeometry(2.6,1.8),holoM);pane.position.y=1.65;pane.rotation.x=-.15;g.add(pane);g.position.set(x,y,z);g.rotation.y=yaw;scene.add(g);HOLO.push(pane)}
  return{update(){const d=ENV.day,n=ENV.night;cyan.color.setRGB(.25*d+.35*n,.85*d+1.5*n,1.1*d+3*n,TH.LinearSRGBColorSpace);holoM.opacity=.65+.3*n+.05*Math.sin(time*6);for(const h of HOLO)h.position.y=1.65+Math.sin(time*1.7)*.05;
    curbM.roughness=.42-.25*n;}}})();
 const RFL=(()=>{if(!SBART)return null;const rt=new TH.WebGLRenderTarget(512,256,{type:TH.HalfFloatType});rt.texture.generateMipmaps=false;
  const dummy=new TH.DataTexture(new Uint8Array([0,0,0,255]),1,1);dummy.needsUpdate=true;U.uRefl.value=dummy;
  const vc=new TH.PerspectiveCamera(),N=new TH.Vector3(0,1,0),RP=new TH.Vector3(),CP=new TH.Vector3(),view=new TH.Vector3(),la=new TH.Vector3(),tg=new TH.Vector3(),rot=new TH.Matrix4(),pl=new TH.Plane(),cp=new TH.Vector4(),q=new TH.Vector4(),sz=new TH.Vector2();
  return{update(on){const K=U.uRK.value;if(!on){K.z=0;return}
   renderer.getDrawingBufferSize(sz);const w=Math.max(256,(sz.x*SF.rflRes)|0),h=Math.max(128,(sz.y*SF.rflRes)|0);if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
   camera.updateMatrixWorld();CP.setFromMatrixPosition(camera.matrixWorld);const Y=groundAt(P.x,P.z,P.y+2)+.12;RP.set(CP.x,Y,CP.z);
   view.subVectors(RP,CP);if(view.dot(N)>0||CP.y-Y>60){K.z=0;return}view.reflect(N).negate().add(RP);rot.extractRotation(camera.matrixWorld);la.set(0,0,-1).applyMatrix4(rot).add(CP);tg.subVectors(RP,la).reflect(N).negate().add(RP);
   vc.position.copy(view);vc.up.set(0,1,0).applyMatrix4(rot).reflect(N);vc.lookAt(tg);vc.far=camera.far;vc.near=camera.near;vc.updateMatrixWorld();vc.projectionMatrix.copy(camera.projectionMatrix);
   const TM=U.uRM.value;TM.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);TM.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
   pl.setFromNormalAndCoplanarPoint(N,RP);pl.applyMatrix4(vc.matrixWorldInverse);cp.set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);const pm=vc.projectionMatrix.elements;
   q.x=(Math.sign(cp.x)+pm[8])/pm[0];q.y=(Math.sign(cp.y)+pm[9])/pm[5];q.z=-1;q.w=(1+pm[10])/pm[14];cp.multiplyScalar(2/cp.dot(q));pm[2]=cp.x;pm[6]=cp.y;pm[10]=cp.z+1-.003;pm[14]=cp.w;vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
   K.z=0;U.uRefl.value=dummy;const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;const prev=renderer.getRenderTarget();
   renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,vc);renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=au;
   U.uRefl.value=rt.texture;K.set(SF.streak*(1+2*ENV.night),SF.rflDay*(1-ENV.night)+SF.rflNight*ENV.night,1)}}})();
 const TFXR=(()=>{const mkM=()=>new TH.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:1,blending:TH.AdditiveBlending,depthWrite:false,side:TH.DoubleSide,toneMapped:false,fog:false});
  const g=(geo,m)=>{const o=new TH.Mesh(geo,m||mkM());o.visible=false;o.frustumCulled=false;o.renderOrder=6;o.castShadow=o.receiveShadow=false;scene.add(o);return o};
  const rg=new TH.RingGeometry(.86,1,72);rg.rotateX(-Math.PI/2);const ring=g(rg),ring2=g(rg);
  const tg=new TH.TorusGeometry(1,.035,8,72);tg.rotateX(Math.PI/2);const scan=g(tg);
  const gc=document.createElement('canvas');gc.width=gc.height=256;{const x=gc.getContext('2d');x.strokeStyle='#fff';x.lineWidth=2;for(let r=18;r<128;r+=18){x.beginPath();x.arc(128,128,r,0,7);x.stroke()}for(let a=0;a<16;a++){x.beginPath();x.moveTo(128,128);x.lineTo(128+Math.cos(a/16*Math.PI*2)*126,128+Math.sin(a/16*Math.PI*2)*126);x.stroke()}}
  const gm=mkM();gm.map=new TH.CanvasTexture(gc);const cg=new TH.CircleGeometry(1,64);cg.rotateX(-Math.PI/2);const grid=g(cg,gm);
  const sm=new TH.ShaderMaterial({uniforms:{uC:{value:new TH.Color()},uA:{value:0}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,side:TH.DoubleSide,
   vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
   fragmentShader:'uniform vec3 uC;uniform float uA;varying vec3 vN;varying vec3 vV;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC*(pow(f,2.2)*1.7+.16)*uA,1.);}'});
  const sph=g(new TH.SphereGeometry(1,40,24),sm);
  const portal=new TH.Group(),pr=new TH.Mesh(new TH.TorusGeometry(1,.08,10,72),mkM()),pd=new TH.Mesh(new TH.CircleGeometry(.95,64),mkM());portal.add(pr,pd);portal.visible=false;portal.renderOrder=6;scene.add(portal);
  const L=new TH.PointLight(0xffffff,0,45,2);L.visible=false;L.castShadow=false;scene.add(L);
  const setC=(m,c,a)=>m.color.setRGB(c[0]*a,c[1]*a,c[2]*a,TH.LinearSRGBColorSpace);
  const flat=(o,f)=>{if(!f){o.visible=false;return}o.visible=true;o.position.set(f.x,f.y,f.z);o.scale.setScalar(Math.max(.01,f.r));setC(o.material,f.c,Math.max(0,f.a))};
  return{update(){const T=window.TFX,F=T&&T.style&&state==='play'?T.fx:null;if(!F){ring.visible=ring2.visible=scan.visible=grid.visible=sph.visible=portal.visible=L.visible=false;return}
   flat(ring,F.ring);flat(ring2,F.ring2);flat(scan,F.scan);flat(grid,F.grid);
   if(F.sphere){const q=F.sphere;sph.visible=true;sph.position.set(q.x,q.y,q.z);sph.scale.setScalar(q.r);sm.uniforms.uC.value.setRGB(q.c[0],q.c[1],q.c[2],TH.LinearSRGBColorSpace);sm.uniforms.uA.value=Math.max(0,q.a)}else sph.visible=false;
   if(F.portal){const q=F.portal;portal.visible=true;portal.position.set(q.x,q.y,q.z);portal.rotation.set(0,q.yaw,0);portal.scale.setScalar(q.r);setC(pr.material,q.c,2.2*q.a);setC(pd.material,q.c2,.4*q.a);pd.rotation.z=time*3}else portal.visible=false;
   if(F.light){L.visible=true;L.position.set(F.light.x,F.light.y,F.light.z);L.color.setRGB(F.light.c[0],F.light.c[1],F.light.c[2],TH.LinearSRGBColorSpace);L.intensity=Math.max(0,F.light.i)}else L.visible=false}}})();
 // ---- lamp light pools at night ----
 const poolGeo=(()=>{const f=BUFSRC.get(lampPool.buf),ib=new TH.InterleavedBuffer(f,4),g=new TH.BufferGeometry();g.setAttribute('position',new TH.InterleavedBufferAttribute(ib,3,0));g.setAttribute('aA',new TH.InterleavedBufferAttribute(ib,1,3));return g})();
 const poolMat=new TH.ShaderMaterial({uniforms:{uI:{value:0}},transparent:true,depthWrite:false,blending:TH.AdditiveBlending,
  vertexShader:`attribute float aA;varying float vA;varying float vWarm;void main(){vA=aA;vWarm=max(1.-step(90.,distance(position.xz,vec2(-150.,95.))),1.-step(5.14,position.y));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float vA,vWarm;uniform float uI;void main(){vec3 tint=mix(vec3(1.,.78,.5),vec3(1.,.51,.19),vWarm);gl_FragColor=vec4(tint*vA*vA*uI,1.);}`});
 const poolO=new TH.Mesh(poolGeo,poolMat);poolO.frustumCulled=false;poolO.renderOrder=3;worldG.add(poolO);
 // ---- particles ----
 const pGeo=new TH.BufferGeometry(),pAttr=new TH.InterleavedBuffer(pdata,8);pAttr.setUsage(TH.DynamicDrawUsage);
 pGeo.setAttribute('position',new TH.InterleavedBufferAttribute(pAttr,3,0));pGeo.setAttribute('aC',new TH.InterleavedBufferAttribute(pAttr,4,3));pGeo.setAttribute('aS',new TH.InterleavedBufferAttribute(pAttr,1,7));
 const pMat=new TH.ShaderMaterial({uniforms:{uScale:{value:500}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 aC;attribute float aS;uniform float uScale;varying vec4 vC;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p;gl_PointSize=clamp(aS*uScale/p.w,1.,90.);vC=aC;}`,
  fragmentShader:`varying vec4 vC;void main(){vec2 c=gl_PointCoord-.5;float r=dot(c,c);if(r>.25)discard;gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*1.4,vC.a*smoothstep(.25,.12,r));}`});
 const pts=new TH.Points(pGeo,pMat);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
 BFX.install(TH,scene);ENDX.install(TH,renderer);SHX.install(TH,scene);GLBR.install(TH,scene);GLBV.install(TH,scene);MISSG.install(TH,scene);GLBA.install(TH,scene);CougarGLB.install(TH,scene);REVX.install(TH,scene,renderer);
 // ---- post processing ----
 let comp=null,bloom=null,fxaa=null,grade=null;const PHONEFX=MOB||/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 let ssao=null;function mkComp(){if(!X.EffectComposer)return;comp=new X.EffectComposer(renderer);
  comp.addPass(new X.RenderPass(scene,camera));
  if(X.ShaderPass)comp.addPass(new X.ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);bool bad=isnan(c.r)||isnan(c.g)||isnan(c.b)||isinf(c.r)||isinf(c.g)||isinf(c.b)||!(abs(c.r)+abs(c.g)+abs(c.b)<1e5);if(bad)c=vec4(0.,0.,0.,1.);gl_FragColor=vec4(clamp(c.rgb,0.,40.),1.);}'}));
  const HF=location.hash||'';if(X.GTAOPass&&!MOB&&!SBART&&!/noao/.test(HF)){try{const ao=new X.GTAOPass(scene,camera,innerWidth,innerHeight);ao.updateGtaoMaterial({radius:2.2,distanceExponent:1.5,thickness:4,scale:1.1,samples:12,distanceFallOff:1});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,rings:2,samples:12});ao.blendIntensity=.9;const ov=ao.overrideVisibility.bind(ao);ao.overrideVisibility=function(){ov();for(const o of OBJS)if(o.userData.noAO)o.visible=false};comp.addPass(ao);R3S.ao=ao}catch(e){console.warn('AO off',e)}}
  grade=new X.ShaderPass({uniforms:{tDiffuse:{value:null},uSat:{value:1.12},uCon:{value:1.06}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D tDiffuse;uniform float uSat,uCon;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=max(mix(vec3(l),c.rgb,uSat),0.);c.rgb=pow(c.rgb,vec3(uCon));vec2 q=vUv-.5;c.rgb*=1.-dot(q,q)*.38;gl_FragColor=c;}'});
  bloom=new X.UnrealBloomPass(new TH.Vector2(256,256),.35,.55,.82);comp.addPass(bloom);if(!/nograde/.test(HF)&&!SBART)comp.addPass(grade);else if(SBART&&X.ShaderPass){const g2=new X.ShaderPass({uniforms:{tDiffuse:{value:null},uSat:{value:SF.sat},uCon:{value:SF.con}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;uniform float uSat,uCon;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);c.rgb=max(c.rgb,0.);float l=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=max(mix(vec3(l),c.rgb,uSat),0.);c.rgb=pow(c.rgb/.18,vec3(uCon))*.18;gl_FragColor=c;}'});comp.addPass(g2);R3S.g2=g2}
  if(X.ShaderPass&&X.FXAAShader){fxaa=new X.ShaderPass(X.FXAAShader);comp.addPass(fxaa)}comp.addPass(new X.OutputPass())}
 mkComp();
 r3Resize=()=>{const fancy=S.gfx==='fancy',w=innerWidth,h=innerHeight;let dpr=S.gfx==='low'?Math.min(devicePixelRatio||1,1)*.7:Math.min(devicePixelRatio||1,fancy?(PHONEFX?1.75:2):1);if(fancy&&!PHONEFX&&w*h*dpr*dpr>4.5e6)dpr=Math.max(1,Math.sqrt(4.5e6/(w*h)));
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);W_=Math.round(w*dpr);H_=Math.round(h*dpr);if(comp){comp.setPixelRatio(dpr);comp.setSize(w,h)}if(R3S&&R3S.ao)R3S.ao.setSize(w*dpr,h*dpr);
  if(fxaa)fxaa.material.uniforms.resolution.value.set(1/(w*dpr),1/(h*dpr));renderer.shadowMap.enabled=fancy;sun.castShadow=fancy};
 r3Resize();
 // ---- per-node mirror ----
 const OBJS=[],SHOTO=[];let stamp=0;const tmpC=new TH.Color();
 const setC=(c,a)=>c.setRGB(a[0],a[1],a[2],TH.SRGBColorSpace);
 const syncFarm=farmRenderer(TH,scene,geo12,zooPlastic);
 const syncPeople=people55.install(TH,scene,geo12,fixWinding);
 render3=function(){
  const boostF=(P.mode===1&&P.boostT>0||inp.boost&&P.mode>0&&Math.abs(P.spd)>6)?.09:0;FOVY=SPACE.fov||clamp(1.25-W_/H_*.15,.82,1.15)+boostF;
  for(const r of ROOTS)if(r.bill)r.r[1]=Math.atan2(eye[0]-r.p[0],eye[2]-r.p[2])+(r.billF?Math.PI:0);
  opq.length=0;trn.length=0;SKQ.length=0;const olF=stamp+1;for(const r of ROOTS)if(!r.noWalk&&(SPACE.on?(r.space||r===player):!r.space)){const a=opq.length;walk(r,IDENT,opq,trn);if(r===player)GLBV.accessories(opq,trn);if(SBART&&(r===player||r.ol))for(let i=a;i<opq.length;i++)opq[i].olF=olF}skinStep();
  if(SBART){const wpx=Math.max(1.8,3.4*H_/1080);HULL.uniforms.uPx.value.set(2*wpx/W_,2*wpx/H_)}
  const UW=!SPACE.on&&eye[1]<-.3&&H(eye[0],eye[2])<eye[1];FOGC=SPACE.on?[0,0,0]:UW?[.03,.19,.28]:ENV.fog;FOGR=SPACE.on?[20000,40000]:UW?[3,80]:OM.on?[900,4200]:S.gfx==='low'?[170,760]:[320,1500];if(SBART&&!UW&&!SPACE.on&&!OM.on){const k=1+1.8*ENV.night;FOGR=[FOGR[0]*k,FOGR[1]*k]}
  camera.fov=FOVY*180/Math.PI;camera.aspect=W_/H_;camera.near=NEAR;camera.far=SPACE.on?42000:OM.on?FAR:S.gfx==='low'?FAR_LOW:FAR;camera.position.set(eye[0],eye[1],eye[2]);camera.lookAt(tgt[0],tgt[1],tgt[2]);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  syncPeople(camera);
  syncFarm(camera);
  // environment
  const fc=setC(tmpC,FOGC).clone();if(!scene.fog)scene.fog=new TH.Fog(fc,FOGR[0],FOGR[1]);scene.fog.color.copy(fc);scene.fog.near=FOGR[0];scene.fog.far=FOGR[1];scene.background=fc;
  setC(sun.color,ENV.sunC.map(v=>Math.min(1,v*1.25)));sun.intensity=SPACE.on?3.2:1.2+2.1*ENV.day+1.3*ENV.night;if('environmentIntensity' in scene)scene.environmentIntensity=SPACE.on?.5:.1+.38*ENV.day+.25*ENV.night;
  setC(hemi.color,ENV.ambS);setC(hemi.groundColor,ENV.ambG);hemi.intensity=SPACE.on?1.4:1+.8*ENV.day+2.6*ENV.night;if(SBART&&!SPACE.on){sun.intensity*=SBK.sun;hemi.intensity*=SBK.hemi*(1-SF.nHemi*ENV.night);if('environmentIntensity' in scene)scene.environmentIntensity*=SBK.env;renderer.toneMappingExposure=SBK.exp*(1-(1-SF.expN)*ENV.night)}
  const L=ENV.L,fx=state==='title'?0:P.x+Math.sin(P.yaw)*30,fz=state==='title'?0:P.z+Math.cos(P.yaw)*30,fy=state==='title'?10:clamp(P.y,0,60);
  sun.target.position.set(fx,fy,fz);sun.position.set(fx+L[0]*400,fy+L[1]*400,fz+L[2]*400);sun.target.updateMatrixWorld();
  U.uNight.value=ENV.night;U.uWT.value=time;U.uDayW.value=ENV.day;const ei=SPACE.on?.7:SBART?SF.envDay*ENV.day+SF.envNight*ENV.night:.15+.35*ENV.day;MAT.envMapIntensity=MATR.envMapIntensity=ei;for(const k in MATA)MATA[k].envMapIntensity=ei;
  // sky
  skyO.visible=!UW;skyO.position.copy(camera.position);skyO.scale.setScalar(camera.far*.9);SU.uTop.value.fromArray(ENV.top);SU.uHor.value.fromArray(ENV.hor);SU.uSunD.value.fromArray(ENV.sunD);SU.uMoonD.value.fromArray(ENV.moonD);
  heroL.position.set(PLIGHT[0],PLIGHT[1],PLIGHT[2]);heroL.intensity=PLIGHT[3]*(SBART?22:38);heroL.visible=PLIGHT[3]>.01;
  SU.uCloud.value=SPACE.on?0:SBART?1:ENV.night;
  SU.uDrift.value=time*.0015;
  SU.uNight.value=SPACE.on?1:ENV.night;SU.uSet.value=ENV.set;WU.uTop.value.fromArray(ENV.top);WU.uHor.value.fromArray(ENV.hor);updEnv(1/60);if(GRS)GRS.update();if(NEON)NEON.update();if(SET)SET.update();TFXR.update();
  // world
  worldG.visible=!SPACE.on;if(!SPACE.on){
   for(const batch of groves.values()){
    if(batch.dirty){batch.refresh();batch.dirty=false}
    batch.updateDetail()
   }
   syncSet(worldSet,MAT);syncSet(roadSet,MATR);syncTerrain();
   WU.uCam.value.set(eye[0],eye[1],eye[2]);WU.uSun.value.fromArray(ENV.L);WU.uFog.value.fromArray(FOGC);WU.uFogR.value.set(FOGR[0],FOGR[1]);WU.uT.value=time;WU.uDay.value=ENV.day;WU.uLow.value=S.gfx==='low'?1:0;
   WU.uDeep.value.fromArray(ENV.deep);WU.uSkyC.value.fromArray(ENV.skyC);WU.uSpecC.value.fromArray(ENV.spec);poolO.visible=ENV.night>.05;poolMat.uniforms.uI.value=ENV.night*1.3}
  // nodes
  stamp++;const put=(n,alpha)=>{let o=n.o3;if(!o||o.userData.m!==n.mesh){if(o){scene.remove(o)}const g=geoOf(n.mesh);if(!g)return;
    o=new TH.Mesh(g,n.mesh.tex?texMat(n.mesh.tex):MAT);o.matrixAutoUpdate=false;o.userData.m=n.mesh;n.o3=o;scene.add(o);OBJS.push(o);o.castShadow=!n.noShadow&&!n.mesh.tex;o.receiveShadow=true}
   o.matrix.fromArray(n.W);o.matrixWorldNeedsUpdate=true;o.visible=true;o.userData.st=stamp;const mo=n.mo;o.userData.noAO=!!mo;
   if(mo&&!n.mesh.tex){const mm=mo.mat||(mo.mat=mkMat(null,true));mm.userData.uMo.value.set(mo.k,mo.H,mo.base,mo.dir);mm.userData.uMc.value.set(mo.c[0],mo.c[1],mo.c[2],mo.seed);o.material=mm;o.castShadow=false}
   else{if(!n.mesh.tex)o.material=alpha<1?matA(alpha):n.zoo&&S.gfx==='fancy'?zooPlastic:(MATH&&n.olF===stamp?MATH:MAT);o.castShadow=!n.noShadow&&!n.mesh.tex}
   if(SBART){let h=o.userData.hull;if(n.olF===stamp&&!mo&&!n.mesh.tex&&alpha>=1&&SBK.ol){if(!h){h=new TH.Mesh(o.geometry,HULL);h.matrixAutoUpdate=false;h.castShadow=h.receiveShadow=false;h.onBeforeRender=hullBR;scene.add(h);o.userData.hull=h}
     h.geometry=o.geometry;h.matrix.copy(o.matrix);h.matrixWorldNeedsUpdate=true;h.visible=true;h.userData.st=stamp}else if(h)h.visible=false}};
  for(const n of opq)put(n,1);for(const n of trn)put(n,n.alpha);
  for(let i=OBJS.length-1;i>=0;i--){const o=OBJS[i],h=o.userData.hull;if(h&&(o.userData.st!==stamp||h.userData.st!==stamp))h.visible=false;if(o.userData.st!==stamp){o.visible=false;if(o.userData.dead){scene.remove(o);if(h)scene.remove(h);OBJS.splice(i,1)}}}
  // shots
  shots.forEach((s,i)=>{let o=SHOTO[i];const g=geoOf(SHOTM[s.k]);if(!o){o=new TH.Mesh(g,MAT);o.matrixAutoUpdate=false;o.castShadow=true;scene.add(o);SHOTO[i]=o}o.geometry=g;
   const sp=Math.hypot(s.vx,s.vz);compose(SM,s.x,s.y,s.z,-Math.atan2(s.vy,sp),Math.atan2(s.vx,s.vz),0,1,1,1);o.matrix.fromArray(SM);o.matrixWorldNeedsUpdate=true;o.visible=!(BFX.ok()&&(s.k==='water'||s.k==='flame'))});
  for(let i=shots.length;i<SHOTO.length;i++)SHOTO[i].visible=false;
  // particles
  let k=0;for(const p of parts){const a=clamp(p.life/p.max*1.4,0,1);pdata[k]=p.x;pdata[k+1]=p.y;pdata[k+2]=p.z;pdata[k+3]=p.c[0];pdata[k+4]=p.c[1];pdata[k+5]=p.c[2];pdata[k+6]=a;pdata[k+7]=p.s;k+=8}
  pAttr.needsUpdate=true;pGeo.setDrawRange(0,parts.length);pMat.uniforms.uScale.value=H_*.9;BFX.sync();
  // draw
  if(RFL)RFL.update(!!SF.rfl&&!!comp&&S.gfx==='fancy'&&!PHONEFX&&!SPACE.on&&!UW&&!OM.on&&!(window.SPL&&SPL.on));if(SBART)U.uHR.value=SF.rimDay*(1-ENV.night)+SF.rimNight*ENV.night;U.uHF.value=SF.heroFill*ENV.night;
  if(comp&&S.gfx==='fancy'&&!PHONEFX){if(R3S.g2){const n=ENV.night;R3S.g2.uniforms.uSat.value=SF.sat*(1-n)+SF.satN*n;R3S.g2.uniforms.uCon.value=SF.con*(1-n)+SF.conN*n}if(SBART)bloom.threshold=.82+(SF.thrN-.82)*ENV.night;bloom.strength=(SBART?lerp(SF.bloomDay,SF.bloomNight,ENV.night):lerp(.3,.55,ENV.night))+(OM.on?.6:0);if(ENDX.on)ENDX.render(comp);else comp.render()}else if(ENDX.on)ENDX.render(null);else renderer.render(scene,camera)};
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
  if(live||state==='title')stepLife(dt);const cs=state==='cutscene';envUpdate(live||state==='title'||cs?dt:0);animate(live||state==='title'||cs?dt:0);BFX.step(live||state==='title'||cs?dt:0);SHX.step(live?dt:0);if(live||state==='title')stepParts(dt);camera(live||state==='title'||cs?dt:0);if(R3&&render3)render3();else render();drawMap();if(AC)engine()}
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
 if(onDeck(P.x,P.z,P.y)||H(P.x,P.z)>-5){if(hintT<=0){toast('Too shallow here. Find deeper water to dive.',2.5);hintT=3}return}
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
function sharkWater(){if(state!=='play'||SPACE.on||CUT)return false;const deep=H(P.x,P.z)<-2.5&&!onDeck(P.x,P.z,P.y);if(!deep)return false;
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
 BEAMS.push({n,o,t:0,x0:tip[0],y0:tip[1],z0:tip[2],fx:f[0],fz:f[2],last:4,flushT:0,dirty:false,ix:tip[0],iy:tip[1],iz:tip[2]});SFX.beam();P.spd-=5;if(BFX.ok())BFX.muzzle('hyper',tip,f);else emit(tip[0],tip[1],tip[2],20,SPARK,8,.5,.5,0)}
function stepBeams(dt){for(let i=BEAMS.length-1;i>=0;i--){const b=BEAMS[i];b.t+=dt;b.flushT+=dt;const prog=Math.min(1,b.t/.6),dNow=4+136*prog;
  while(b.last<dNow){b.last+=2.5;const x=b.x0+b.fx*b.last,z=b.z0+b.fz*b.last;const before=H(x,z);digAt(x,z,4.6,4.7);if(destroyAt(x,z,4.2))SFX.boom();b.dirty=true;
   CURSHOT=b;for(const t of targets)if(t.alive&&dist2(t.x,t.z,x,z)<(t.boss?t.r:7)&&(!t.boss||Math.abs(t.y-b.y0)<t.r+4))hitTarget(t);CURSHOT=null;for(const p of peds)if(dist2(p.x,p.z,x,z)<9&&p.vy<=0)p.vy=7;
   if(Math.random()<.5)emit(x,before+.5,z,8,BOOM,9,.8,.6,4);if(Math.random()<.4)emit(x,before,z,6,DUST,6,1.2,1,6,4);b.ix=x;b.iz=z;b.iy=H(x,z)+.4}
  if(b.dirty&&(b.flushT>.12||prog>=1)){flushDestruction();b.dirty=false;b.flushT=0}
  const dx=b.ix-b.x0,dy=b.iy-b.y0,dz=b.iz-b.z0,L=Math.hypot(dx,dy,dz)||1,hz=Math.hypot(dx,dz);
  const w=b.t<.6?1:Math.max(0,1-(b.t-.6)/.35);b.n.p=[(b.x0+b.ix)/2,(b.y0+b.iy)/2,(b.z0+b.iz)/2];b.n.r=[-Math.atan2(dy,hz),Math.atan2(dx,dz),0];b.n.s=[w*(1+.2*Math.sin(time*60)),w,L];b.o.s=[2.2,2.2,1];BFX.beam(b.x0,b.y0,b.z0,b.ix,b.iy,b.iz,w,b.t<.75);
  if(b.t>.95){removeRoot(b.n);BEAMS.splice(i,1)}}}
function toggleOmega(){if(!(P.mode===0&&P.cannon&&S.cannon==='hyper'))return;P.omega=!P.omega;SFX.tf();actUI();
 toast(P.omega?'OMEGA MODE! 100 times stronger. Press F to fire... if you dare!':'Back to the normal Hyper Laser.',3)}
function omegaAsk(){releaseAll();queueModal({title:'⚠️ Omega Blast',html:`<p>This blast is <b>100 times stronger</b> than the Hyper Laser.</p><p><b>It will destroy EVERYTHING</b>: the whole island, your coins, levels, missions, friends and upgrades. The game starts over from the very beginning.</p><p>Are you sure?</p>`,
 buttons:[{label:'No, keep my game'},{label:'Yes, destroy everything',alt:true,cls:'danger',fn:omegaStart}]})}
const fadeEl=$('fade'),fadeT=$('fadeT');function fade(a,col,txt){fadeEl.style.background=col||'#fff';fadeEl.style.opacity=a;if(txt!=null){fadeT.textContent=txt;fadeT.style.color=col==='#fff'?'#1e293b':'#fff'}}
let CUT='';
function cine(on){document.body.classList.toggle('cine',on);if(on){releaseAll();showGo()}}
function wipeSave(){WIPED=true;try{const keep={gfx:S.gfx,gfxSet:S.gfxSet,muted:S.muted,music:S.music,tmode:S.tmode,tmV2:true};localStorage.setItem(SAVE,JSON.stringify(keep));localStorage.removeItem('boltIsland.v1')}catch(e){}}
const OMC=[0,0];
function hiSphere(hex,seg){const c=col(hex,1),a=[],rs=seg/2;for(let j=0;j<rs;j++)for(let i=0;i<seg;i++){const V=(ii,jj)=>{const th=ii/seg*Math.PI*2,ph=jj/rs*Math.PI;return[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)]};
 const A=V(i,j),B=V(i+1,j),C=V(i+1,j+1),D=V(i,j+1);for(const q of [A,B,C,A,C,D])a.push(q[0],q[1],q[2],q[0],q[1],q[2],c[0],c[1],c[2],1,0,0)}return{buf:upload(a),count:a.length/FL}}
const OMS=hiSphere(0xffffff,48),OMS2=hiSphere(0xc49bff,48),OMS3=hiSphere(0x7fe8ff,40),OMR=build(g=>g.add(TOR,col(0xffe1ff,1),Z3,[1,1,1]));
function omegaStart(){if(state!=='play')return;wipeSave();state='cutscene';CUT='omega';cine(true);if(act)endMission(false,true);
 OM.on=true;OM.t=0;OM.r=0;OM.fx=0;OM.dT=0;OM.done=false;OM.yaw1=Math.atan2(OMC[0]-P.x,OMC[1]-P.z);P.cannon=true;P.spd=0;
 OM.core=addRoot(node(OMS));OM.shell=addRoot(node(OMS2));OM.shell.alpha=.5;OM.outer=addRoot(node(OMS3));OM.outer.alpha=.22;OM.ring=addRoot(node(OMR));OM.ring.alpha=.55;OM.ring2=addRoot(node(OMR));OM.ring2.alpha=.4;
 for(const n of [OM.core,OM.shell,OM.outer,OM.ring,OM.ring2]){n.vis=false;n.noShadow=true}OM.beam=addRoot(node(BEAMM));OM.beamO=kid(OM.beam,BEAMO);OM.beamO.alpha=.5;OM.beam.vis=false;OM.beam.noShadow=true;
 SFX.charge()}
function stepOmega(dt){OM.t+=dt;if(ENDX.on){ENDX.step(dt);return}const t=OM.t,cy=GROUND;
 let dy=OM.yaw1-P.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;P.yaw+=dy*Math.min(1,dt*3);
 const tip=l2w(-.84,2.08,2.1),cfx=Math.cos(P.yaw),sfx=Math.sin(P.yaw);
 if(t<1.8){emit(tip[0]+(Math.random()-.5)*3,tip[1]+(Math.random()-.5)*3,tip[2]+(Math.random()-.5)*3,3,[[.75,.5,1],[1,1,1],[.4,.9,1]],2,.5,.35,0);OM.fx=Math.min(1,t/1.8)*.6}
 if(t>=1.8&&!OM.fired){OM.fired=true;SFX.omega();fade(.9,'#fff','');OM.beam.vis=true;BFX.muzzle('hyper',tip,fwd(0))}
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
  if(k>=1&&!OM.done){OM.done=true;OM.endT=t;if(!ENDX.start())fade(1,'#fff','Everything is gone... time for a brand-new adventure!')}
  if(OM.done&&t-OM.endT>3.2&&!OM.reload){OM.reload=true;location.reload()}}
 // camera
 const far=dist2(P.x,P.z,OMC[0],OMC[1]);
 if(t<2.3){const ex=P.x-cfx*5-sfx*7,ez=P.z+sfx*5-cfx*7;camOv=[ex,P.y+4,ez,(OMC[0]*.3+P.x*.7),P.y+2,(OMC[1]*.3+P.z*.7)]}
 else{const bx=P.x-sfx*Math.min(far*.5+60,260)+cfx*40,bz=P.z-cfx*Math.min(far*.5+60,260)-sfx*40;camOv=[bx,Math.max(GROUND+60,P.y+60)+Math.min(OM.r*.15,60),bz,OMC[0],GROUND+OM.r*.3,OMC[1]]}}

// ---------- rocket, launch and the space station ----------
const PAD=[-850,4,140];
(()=>{const y=H(PAD[0],PAD[2]);PAD[1]=y;})();
// Static geometry stays batched by site. Only the arm, ship, exhaust and boats move.
const port=(()=>{
 const white=col(0xe3efff,.49),silver=col(0x95abca,.47),blue=col(0x192e57,.5),
 red=col(0xf32441,.52),ice=col(0x49faff,1),gold=col(0xffbf38,.83),glass=col(0x097fb2,.58),
 half=Math.PI/2,drum=cylP(1,1,48);
 function model(x,y,z,make){
  const n=addRoot(node(build(g=>{
   const box=(c,x,y,z,w,h,d,r,a)=>g.add(r?RB(w,h,d,r):BOX,c,[x,y,z],r?O3:[w,h,d],a);
   const disc=(c,x,y,z,r,h)=>g.add(drum,c,[x,y,z],[r,h,r]);
   make(g,box,disc)
  })));
  n.p=[x,y,z];return n
 }
 model(PAD[0],PAD[1],PAD[2],(g,b,d)=>{
  d(silver,0,.23,0,15,.46);d(blue,0,.62,0,14.6,.38);d(white,0,.86,0,14.4,.14);
  d(blue,0,.96,0,13,.23);d(silver,0,1.07,0,6,.06);
  for(const r of [6,10,12.8])g.add(TORT,r===10?gold:ice,[0,1.09,0],[r,r,4],[half,0,0]);
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12,s=Math.sin(a),c=Math.cos(a);
   b(j%3?ice:gold,14.6*s,.62,14.6*c,2.5,.25,.16,0,[0,a,0]);
   b(j%3?silver:gold,13.65*s,.97,13.65*c,j%3?.1:2,.1,1.28,0,[0,a,0])
  }
  for(const s of [-1,1])for(const t of [-1,1]){
   const x=-11+s*1.65,z=t*1.65;
   b(blue,x,14,z,.62,26,.62);b(ice,x,14,z+t*.32,.16,25,.08);
   for(let k=0;k<5;k++){
    b(silver,-11,3.7+5*k,z,.32,5.88,.3,0,[0,0,s*.58]);
    b(silver,x,3.7+5*k,0,.3,5.88,.32,0,[s*.58,0,0])
   }
  }
  for(const h of [2,13,20,26]){
   b(white,-11,h,0,5,1.2,5,.37);b(blue,-11,h+.67,0,4.9,.25,4.9)
  }
  b(blue,-11,27,0,4.2,1,4.2,.4);d(red,-11,28,0,.48,1);d(col(0xff5050,1),-11,28.6,0,.32,.5);
  for(let j=0;j<3;j++){
   const x=-10+j*1.7;d(silver,x,3,7,.78,4.2);d(ice,x,4.6,7,.8,.15);d(blue,x,5.35,7,.36,.5)
  }
 });
 solids.push({x:-861,z:140,r:2.5,top:32,plane:true},{x:-850,z:140,r:5.6,top:37,plane:true});
 addBox(-858.3,147,5,1.6,9.6);
 const arm=model(-861,24,140,(g,b,d)=>{
  b(blue,4,0,0,8.6,1,2.3,.32);d(silver,0,0,0,1.35,2.5);
  for(const s of [-1,1]){
   b(white,4.6,1,s,7.5,1.4,.24,.1);b(ice,4.6,1,s*1.14,7,.21,.1);
   for(let i=1;i<6;i++)b(blue,i*1.4,1,s*1.15,.24,1.4,.18)
  }
 });
 const ship=model(-850,5.1,140,(g,b,d)=>{
  function shell(c,rows){g.add(loftP(rows.map(([h,r,x=0,w=r])=>[h,x,0,r,w,2]),40,true),c,Z3,O3,[-half,0,0])}
  shell(blue,[[.1,2.5],[1.7,2],[3,2.84],[7,3.14]]);
  d(ice,0,.32,0,2.52,.32);d(gold,0,.08,0,2.16,.16);
  shell(white,[[6.9,3.14],[12,3.45],[18,3.5],[22,3.36],[24,3.04],[25,2.78]]);
  d(blue,0,24.8,0,2.93,1);d(ice,0,24.38,0,3,.16);
  shell(red,[[25,2.95],[26,2.61],[28,1.76],[30,.64],[30.7,.19],[30.79,.03]]);
  for(const s of [-1,1]){
   shell(red,[[.1,1,s*5.9,.85],[1.4,1.12,s*5.86,.93],[4,1.44,s*5.34,.94],[8,1.45,s*4.29,.81],[12,.79,s*3.35,.6],[13,.22,s*3.24,.24]]);
   shell(white,[[1.2,.88,s*5,.86],[4,1.32,s*4.35,.95],[9,.6,s*3.32,.7]]);
   d(blue,s*5.9,.41,0,1.12,.68);d(ice,s*5.9,.14,0,1.14,.14);
   g.add(SPH,blue,[0,6,s*3],[.88,6,1.58]);b(ice,0,4,s*4.48,.34,4,.25,.11);
   g.add(SPH,glass,[0,17,s*3.42],[1.47,1.47,.38]);
   for(const [r,c] of [[1.66,blue],[1.38,ice]])g.add(TOR,c,[0,17,s*3.59],[r,r,2]);
   g.add(SPH,white,[-.48,17.48,s*3.77],[.32,.32,.09])
  }
 });
 const fire=kid(ship,build(g=>{
  for(const [x,r] of [[0,2.18],[-5.9,.77],[5.9,.77]]){
   g.add(cylP(1,.08,20),col(0xff6027,1),[x,-3*r,0],[r,6*r,r]);
   g.add(cylP(1,.06,20),col(0xffea86,1),[x,-1.8*r,0],[1.09*r,3.6*r,1.09*r])
  }
 }));fire.vis=false;
 // Flight control and its tilted receiving dish.
 model(-835,4,111,(g,b,d)=>{
  b(blue,0,4,0,20,8,13,1.4);
  for(const y of [.6,3,7.5,8.6])b(y===7.5?ice:white,0,y,0,21,y===7.5?.24:1.1,14,.8);
  for(const s of [-1,1])for(let j=-2;j<=2;j++){
   b(gold,s*10,5.3,j*2.1,.2,3,1.85);
   if(j)b(gold,j*3.85,5.3,s*6.5,3.5,3,.2)
  }
  b(blue,0,5.4,6.8,8.4,5,.7,.3);
  d(blue,-4,10,0,2,2);d(silver,-4,11,0,1,2);
  const tilt=.64;
  g.add(cylP(3.7,1,40),white,[-4,12,0],[1,1.6,1],[tilt,0,0]);
  g.add(TORZ,ice,[-4,12.64,.48],[3.7,3.7,3.7],[tilt-half,0,0]);
  for(const s of [-1,1])b(blue,-4+s*1.5,14,1.5,.16,4.6,.16,0,[tilt,0,s*.74]);
  g.add(SPH,red,[-4,15.3,2.46],[.52,.52,.52])
 });
 addBox(-835,111,20,13,13);
 hqSign(['LAUNCH CONTROL'],'#183466',-835,12.66,118.11,0,10,1.9);
 const digits=Array.from({length:11},(_,i)=>{
  const n=sign([String(i).padStart(2,'0')],'#071333',-835,9.35,118.2,0,7.9,4.35,'#55ffff');
  hqLitSigns.add(n.mesh.tex);n.vis=i===10;return n
 });
 // West-facing boathouse, timber fingers and a clear guest berth.
 model(-896,4,175,(g,b,d)=>{
  b(silver,0,-1,0,12,2.4,18,.8);
  b(blue,0,4,0,11,8,17,1);
  for(const s of [-1,1]){
   for(let i=-2;i<=2;i++)b(gold,i*1.9,4,s*8.47,1.6,4,.18);
   b(white,0,4,s*7.8,11.6,8,1,.48);
   b(gold,s*5.5,4,0,.22,6,13);
   for(let i=-3;i<=3;i++)b(blue,s*5.65,4,i*2,.25,6,.21);
   b(blue,s*5.65,5,0,.25,.25,14)
  }
  for(const [x,c,w,r] of [[0,white,12,8.6],[0,blue,10.5,8.71],[-5.4,ice,.26,8.76],[5.4,ice,.26,8.76]]){
   g.add(CYL20,c,[x,7.7,0],[3.15,w,r],[0,0,half])
  }
  for(const y of [.65,7.66])b(white,0,y,0,12.4,1,18, .42);
  b(ice,0,7.3,0,12.55,.19,18.2);
  for(const s of [-1,1]){
   g.add(TORF,red,[s*6,3,5],[.87,.87,.87],[0,half,0]);
   b(white,s*6.1,3,5,.24,.3,2)
  }
 });
 addBox(-896,175,11,17,14.9);
 hqSign(['MARINA'],'#0c568a',-902.16,12.85,175,-half,8,2.45);
 const wood=col(0xbf7442,.46),honey=col(0xea9956,.46);
 model(0,0,0,(g,b,d)=>{
  function pier(x,z,w,l){
   const along=w>l,n=Math.round(Math.max(w,l)),step=Math.max(w,l)/n;
   b(blue,x,1,z,w,.52,l);
   for(let i=0;i<n;i++){
    const a=(i+.5-n/2)*step;
    b(i%3?wood:honey,x+(along?a:0),1.37,z+(along?0:a),along?step-.05:w,.26,along?l:step-.05)
   }
   addBox(x,z,w,l,1.5,-3)
  }
  pier(-913,181,4,39);
  for(let z=163;z<=199;z+=6)b(wood,-913,-1,z,.6,4,.6);
  for(const z of [163,175,187,199]){
   pier(-923,z,16,3);
   for(const x of [-930,-916]){
    b(wood,x,-1,z,.62,7,.62);b(blue,x,2.6,z,.75,.6,.75);
    g.add(CYL, gold,[x,3.36,z],[.33,1.05,.33]);b(white,x,3.99,z,.8,.22,.8)
   }
  }
  function slope(x,z,length,width,start,end,walk){
   const a=Math.atan2(end-start,length),len=Math.hypot(length,end-start);
   b(walk?wood:silver,x,(start+end)/2-.22,z,len,.43,width,0,[0,0,a]);
   for(const s of [-1,1])b(walk?ice:gold,x,(start+end)/2+.04,z+s*(width/2-.38),len,.09,.32,0,[0,0,a]);
   for(let j=1;j<length;j++)b(walk?honey:blue,x+j-length/2,lerp(start,end,j/length)+.025,z,.13,.05,width-1.45,0,[0,0,a])
  }
  b(wood,-903,3.9,181,3,.52,11);
  b(wood,-896.5,3.9,185.25,10,.52,2.5);
  slope(-907.75,178,6.5,4,1.5,4.16,true);
  slope(-901,198,20,5,1.5,4.13,true);
  slope(-906,208,36,13,-2,4.13,false)
 });
 const boats=[red,glass].map((paint,i)=>{
  const hull=model(-923,0,169+i*12,(g,b,d)=>{
   for(const [height,c,w] of [[0,white,1.86],[.44,paint,1.94],[.71,white,1.98]]){
    g.add(loftP([[-4,0,0,w*.77,.49],[-2,0,0,w,.56],[1,0,0,w,.59],[3,0,.16,w*.7,.48],[5,0,.6,.14,.21]],20,true),c,[0,height,0],O3)
   }
   b(paint,0,1.22,-.62,3.16,1,4.5,.42);
   g.add(SPH,blue,[0,1.59,-.53],[1.48,1.27,2.1]);
   b(white,0,2.66,-.78,2.54,.39,2.9,.19);b(ice,0,2.94,-.78,.71,.18,.4);
   for(const s of [-1,1])b(ice,s*1.93,.51,-.43,.09,.12,2.36)
  });
  hull.r[1]=-half;addBox(-923,169+i*12,8.8,3.8,2.85,-1);return hull
 });
 return {ship,fire,arm,boats,digits}
})();
const rocket=port.ship,LAUNCH={t:0,fx:0};
const countHUD=document.createElement('div');
countHUD.style.cssText='position:fixed;left:7vw;top:16vh;width:17vmin;line-height:17vmin;font:bold 11vmin/17vmin system-ui;text-align:center;color:white;background:#071730da;border:.5vmin solid cyan;box-shadow:0 0 3vmin #11eaff99;border-radius:50%;z-index:40;pointer-events:none;display:none';
document.body.appendChild(countHUD);
function countdown(n){
 port.digits.forEach((d,i)=>d.vis=i===(n==null?10:n));
 countHUD.style.display=n==null?'none':'block';countHUD.textContent=n==null?'':String(n)
}
function hideFlightBeacon(){
 const {ring,pl,sg}=MISSIONS.find(m=>m.id==='m8').b;
 ring.vis=pl.vis=sg.vis=false // checkBeacons restores the marker on the next playable frame
}
function launchStart(){
 if(state!=='play'||SPACE.on)return;
 state='cutscene';CUT='launch';cine(true);hideFlightBeacon();LAUNCH.t=0;LAUNCH.fx=0;
 P.x=PAD[0];P.z=PAD[2];P.y=PAD[1]+1.1;P.spd=0;player.vis=false;FRS.forEach(f=>f.root.vis=false);
 countdown(10);SFX.tick();SFX.rumble()
}
function flightView(dt,height,power,angle){
 const [x,y,z]=PAD,h=y+1.1+height;
 rocket.p[1]=h;LAUNCH.fx=clamp(height/260,0,1);
 port.fire.vis=power>0;port.fire.s[1]=power*(1+.09*Math.sin(time*66));
 if(power>0&&BFX.ok()){
  const C=BFX.C;
  BFX.P({x,y:h+.15,z,vx:0,vy:-6,vz:0,L:.14,s0:9*power,s1:5,c0:C(0xff9227,2),a:.62,f:0});
  const pulses=Math.floor(LAUNCH.t*52)-Math.floor((LAUNCH.t-dt)*52);
  for(let i=0;i<pulses;i++){
   const a=Math.random()*Math.PI*2,u=Math.cos(a),v=Math.sin(a);
   BFX.P({x:x+u,y:h,z:z+v,vx:u*2,vy:-23,vz:v*2,L:.48,s0:3.8*power,s1:.2,
    c0:C(0xffea90,3),c1:C(0xff6521,2),f:2,r:-Math.PI/2,fi:.03});
   if(height<23)BFX.P({add:false,x:x+2*u,y:y+1.45,z:z+2*v,vx:u*11,vy:1+Math.random()*2,vz:v*11,
    L:2.25,s0:2.6,s1:8,c0:C(0xffe3bf),c1:C(0x949ab4),a:.7,f:1,r:a,vr:.55,d:.8,fi:.12})
  }
 }else if(power>0){
  emit(x,h-1,z,Math.ceil(dt*125),FLAME,7,1,.56,12,-6);
  if(height<23)emit(x,y+1.4,z,Math.ceil(dt*132),SMOKE,12,2.6,2,-2,1.5)
 }
 const k=power*.31*(1-sstep(0,40,height));
 SPACE.fov=1.31;
 camOv=[x+27*Math.sin(angle)+k*Math.sin(time*51),h+10+k*Math.sin(time*69),z+27*Math.cos(angle),x,h+14,z]
}
function stepLaunch(dt){
 const prev=LAUNCH.t,t=LAUNCH.t+=dt;
 if(Math.floor(t)>Math.floor(prev)&&t<11){
  countdown(10-Math.floor(t));if(t<10)SFX.tick();else SFX.launch()
 }
 if(prev<10.7&&t>=10.7)countHUD.style.display="none";
 port.arm.r[1]=1.57*sstep(.6,5,t);
 const u=Math.max(0,t-10);
 flightView(dt,7*u*u+2*u*u*u,sstep(8.5,10,t),.62-.055*t);
 if(t>13.85)fade(sstep(13.85,14.5,t),'#000','');
 if(t>=14.5)enterSpace()
}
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
function stepSpace(dt){
 if(!SPACE.on)port.boats.forEach((b,i)=>{b.p[1]=.14*Math.sin(time*1.9+i*3);b.r[2]=.052*Math.sin(time*1.5+i)});
 for(const n of spaceNodes)if(n.spin)n.r[1]+=n.spin*dt}
function enterSpace(){SPACE.fov=0;countdown(null);port.fire.vis=false;port.arm.r[1]=0;SPACE.on=true;state='play';CUT='';camOv=null;cine(false);P.mode=0;P.prev=0;P.tr=0;P.sub=false;P.cannon=false;P.omega=false;P.x=SP[0];P.y=SP[1];P.z=SP[2]+10;P.yaw=Math.PI;P.vy=0;P.spd=0;
 player.vis=true;rocket.p=[PAD[0],PAD[1]+1.1,PAD[2]];LAUNCH.fx=0;cam.x=P.x;cam.z=P.z+9;cam.y=P.y+4;camYaw=0;camPitch=0;modeUI();fade(1,'#000','');
 let k=1;const iv=setInterval(()=>{k-=.08;fade(Math.max(0,k),'#000');if(k<=0)clearInterval(iv)},40);
 banner('Space Station!','Walk to the glowing console to look at the planets.','',5);SFX.win();if(!S.spaceVisits)S.spaceVisits=0;S.spaceVisits++;if(S.spaceVisits===1){addXP(80);addCoins(100)}save()}
function exitSpace(){
 if(!SPACE.on||state!=='play')return;
 state='cutscene';CUT='landing';cine(true);hideFlightBeacon();homeShown=null;LAUNCH.t=0;
 SPACE.on=false;SPACE.look=null;SPACE.fov=0;player.vis=false;
 Object.assign(P,{x:PAD[0],z:PAD[2],y:PAD[1]+1.1,yaw:Math.PI/2,spd:0,vy:0,onG:true,wet:false,mode:0,prev:0,tr:0});
 fade(1,'#000','');SFX.rumble();stepLanding(0)
}
function stepLanding(dt){
 const t=LAUNCH.t+=dt;
 fade(1-sstep(0,.72,t),'#000');
 port.arm.r[1]=1.57*(1-sstep(4,6.5,t));
 flightView(dt,6*Math.max(0,4-t)**2,1-sstep(3.6,4.25,t),.18+.08*t);
 if(t<4.4)return;
 const k=sstep(4.4,7.7,t);
 player.vis=true;P.x=PAD[0]+4+14*k;P.z=PAD[2]+3;P.spd=6*k*(1-k)*14/3.3;
 P.y=groundAt(P.x,P.z,10);
 const q=sstep(4.4,6.8,t);
 camOv=[lerp(camOv[0],P.x+8,q),lerp(camOv[1],9,q),lerp(camOv[2],P.z+10,q),lerp(PAD[0],P.x,q),lerp(camOv[4],P.y+1.7,q),lerp(PAD[2],P.z,q)];
 if(t<7.7)return;
 cam.x=camOv[0];cam.y=camOv[1];cam.z=camOv[2];camYaw=0;camPitch=0;camOv=null;
 FRS.forEach(f=>{f.x=P.x-4;f.z=P.z-4;f.y=P.y;f.root.vis=true});
 SPACE.fov=0;state='play';CUT='';cine(false);modeUI();save()
}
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
// The old form garages were labels. Offer the normal form action on
// the apron so players can also drive through without changing forms.
function hangarAction(){
 if(P.z<44||P.z>60||P.y>9||level()<UNLOCK.hq)return null;
 const i=HQ_BAYS.findIndex(x=>Math.abs(P.x-x)<9);
 return i>=0&&i!==P.mode?'bay:'+i:null
}
function updRgo(){
 let a=null;
 if(state==='play'&&(!act||act.m.id==='m8')){
  if(SPACE.on){
   if(!SPACE.look&&dist2(P.x,P.z,CONS[0],CONS[2]+1.5)<6)a='console'
  }else if(dist2(P.x,P.z,PAD[0],PAD[2])<17&&P.mode<=1&&level()>=2)a='launch';
  else{
   a=hangarAction();
   if(!a)for(const c of CREW)if(dist2(P.x,P.z,c.x,c.z)<5.5&&Math.abs(P.y-c.root.p[1])<4){a='talk:'+c.id;break}
  }
 }
 if(a!==RG){RG=a;$('rgo').classList.toggle('hide',!a);if(a)$('rgoT').textContent=a==='launch'?'Launch to the Space Station':a==='console'?'Use the space console':a.startsWith('bay:')?'Transform into '+NAMES[+a.slice(4)]:'Talk to '+CREW.find(c=>'talk:'+c.id===a).name}}
function rgoAct(){if(RG==='launch')launchStart();else if(RG==='console')openConsole();else if(RG&&RG.startsWith('bay:'))transform(+RG.slice(4));else if(RG&&RG.startsWith('talk:'))talkTo(RG.slice(5))}
$('rgo').addEventListener('click',rgoAct);
function stepCut(dt){if(CUT==='omega')stepOmega(dt);else if(CUT==='launch')stepLaunch(dt);else if(CUT==='landing')stepLanding(dt);else if(CUT==='cougar')stepCougarCut(dt);else if(CUT==='ko')stepKO(dt)}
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
function roadPath(ax,az,bx,bz){
 const driving=P.mode===0||P.mode===1;
 if(driving&&hqQ(ax,az)<158&&Math.abs(bx)<140&&Math.abs(bz)<140)
  return roadPath(bx,bz,ax,az).reverse();
 if(driving&&hqQ(bx,bz)<158&&ax> -604&&az> -280&&az<300){
  const approach=[...HQ_FEED,[-604,120]];
  if(ax< -277)return [[ax,az],[-604,120],[bx,bz]];
  let k=0;
  for(let i=1;i<HQ_FEED.length;i++)if(dist2(ax,az,...HQ_FEED[i])<dist2(ax,az,...HQ_FEED[k]))k=i;
  const start=ax> -140&&Math.abs(az)<140?roadPath(ax,az,-110,0):[[ax,az]];
  return [...start,...approach.slice(k),[bx,bz]]
 }
 if(!(Math.abs(ax)<140&&Math.abs(az)<140&&Math.abs(bx)<140&&Math.abs(bz)<140)||P.mode===2||P.mode===3)return[[ax,az],[bx,bz]];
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
  for(let k=0;k<n;k++){const t=(k+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;acc+=L/n;if(acc>420)break;const y=Math.max(groundAt(x,z,P.y+2),hqSurface(x,z,999),0)+.3;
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
// Friend shells. Each rigid pivot owns one merged buffer, including its lamps and trim.
// Work in model coordinates, then bake to the pivot so the existing fold and gait still apply.
const friendSidewall=torP(.2,20,5);
function friendShell(d,vehicle){
 const id=d.id,turbo=id==='turbo',dash=id==='dash',rock=id==='boulder',sun=id==='sunny',
  rum=id==='rumble',nova=id==='nova',fire=id==='blaze',bus=id==='scoop',pilot=id==='winch',sky=id==='skye';
 const heavy=rock||rum,jet=dash||sky,slim=jet||nova;
 const white=0xfff9f3,steel=0xa8b8cd,black=0x111827,rubber=0x232536,gun=0x475069,
  gold=0xffb600,lemon=0xffde39,pink=0xff388d,blue=0x347edf,navy=0x183467,glass=0x44cbff,
  led=col(0x04edff,1),lamp=col(0xffd245,1),red=0xef1734;
 const main={turbo:0xff720c,dash:0x8a36dc,boulder:0xffac08,sunny:0xff529e,rumble:0x91e70d,
  nova:navy,blaze:0xe91536,scoop:0xffc20a,winch:0x13b5b4,skye:0xf6f7ff}[id];
 const trim=dash?0xcea1ff:rum?black:sky?blue:rock?gun:sun?0x55eddd:white;
 const root=node(),st={root},Q=Math.PI/2,sides=[-1,1];
 let g,top=0;
 const color=c=>typeof c==='number'?col(c):c;
 function part(x,y,z,paint){
  g=new GB(ZPL);paint();
  for(let i=0;i<g.a.length;i+=FL){
   top=Math.max(top,g.a[i+1]);
   g.a[i]-=x;g.a[i+1]-=y;g.a[i+2]-=z
  }
  const n=kid(root,meshOf(g),[x,y,z]);n.mesh.own=true;n.zoo=true;return n
 }
 function add(p,c,x,y,z,w,h,l,r){g.add(p,color(c),[x,y,z],[w,h,l],r)}
 function box(c,x,y,z,w,h,l,b=.045,r){add(RB(w,h,l,b),c,x,y,z,1,1,1,r)}
 function oval(c,x,y,z,w,h=w,l=w,r){add(SPHM,c,x,y,z,w,h,l,r)}
 function shell(c,x,y,z,w,h,l,r,o){add(zarm(w,h,l,{m:8,n:16,...o}),c,x,y,z,1,1,1,r)}
 function disc(c,x,y,z,a,h,r=[Q,0,0]){add(CYL20,c,x,y,z,a,h,a,r)}
 function tube(c,pts,r){ztube(g,color(c),pts,pts.map(()=>r),{seg:7,sub:2,cap:1})}
 function fin(c,pts,z,depth=.1,r,x=0,y=0){
  let area=0;pts.forEach(([u,v],i)=>{const [a,b]=pts[(i+1)%pts.length];area+=u*b-v*a});
  add(zplate(area<0?pts.reverse():pts,depth,.024),c,x,y,z,1,1,1,r)
 }
 function wheel(x,y,z,r,w,s,rim,tread){
  const ax=[0,0,Q],out=x+s*w*.5;
  disc(rubber,x,y,z,r*.955,w,ax);
  for(const k of sides)add(friendSidewall,black,x+k*w*.37,y,z,r*.81,r*.81,Math.min(w*.73,r*.9),[0,Q,0]);
  if(tread)for(let j=0;j<14;j++){
   const a=j*Math.PI/7;
   for(const k of sides)add(BOX,0x343348,x+k*w*.234,y+Math.cos(a)*r*.932,z+Math.sin(a)*r*.932,w*.54,r*.14,r*.34,[a,k*.32,0])
  }
  disc(rim,out,y,z,r*.61,.055,ax);disc(gun,out+s*.033,y,z,r*.47,.04,ax);
  disc(black,out+s*.058,y,z,r*.34,.025,ax);disc(heavy?rim:led,out+s*.075,y,z,r*.225,.025,ax)
 }
 function face(y,z,w){
  const ox=(x,v,u)=>[x*w,y+v*w,z+u*w],arc=(pts,r)=>tube(led,pts.map(([x,v])=>ox(x,v,.022)),r*w);
  // A recessed, rounded screen with a polished retaining lip and a flat LED plane.
  const e=heavy||bus||fire?4.3:2.65;
  const visor=loftP([[-.277,0,0,.48,.26,e],[-.137,0,0,.548,.318,e],
   [-.054,0,0,.534,.305,e],[-.019,0,0,.49,.274,e],[0,0,0,.424,.224,e]],32);
  add(visor,vehicle||heavy?gun:white,0,y,z-.033*w,1.07*w,1.05*w,w);
  add(visor,0x071321,0,y,z+.012*w,.962*w,.954*w,w);
  for(const s of sides){
   const x=s*.205;
   if(sun||bus||vehicle&&pilot||s===-1&&(rum||pilot))arc([[x-.094,0],[x-.058,.065],[x,.084],[x+.06,.065],[x+.094,0]],.026);
   else if(sky&&!vehicle)arc([[x-s*.1,.02],[x,-.027],[x+s*.107,.01]],.024);
   else if(rum||pilot){
    add(TORF,led,...ox(x,.04,.026),.091*w,.115*w,.11*w);
   }else if(rock||dash||turbo||sky){
    fin(led,[[x-s*.126,.005],[x+s*.14,.108],[x+s*.115,.002],[x+s*.05,-.042],[x-s*.06,-.045]].map(([a,b])=>[a*w,y+b*w]),z+.024*w,.026*w)
   }else oval(led,...ox(x,.035,.025),.072*w,.106*w,.024*w);
  }
  const a=rock?-1:1;
  arc([[-.117,-.11+.025*a],[-.07,-.11-.017*a],[0,-.11-.03*a],[.07,-.11-.017*a],[.117,-.11+.025*a]],.015);
  if(rum)oval(led,...ox(0,-.163,.024),.043*w,.048*w,.02*w)
 }
 function swirl(y,z,k){
  const pts=[];
  for(let j=0;j<=32;j++){
   const t=j/32,a=t*17,r=(1-t)*.48;
   pts.push([k*r*Math.cos(a),y+k*(.12+.6*t),z+k*r*Math.sin(a)])
  }
  tube(white,pts,.146*k);
  for(let j=0;j<16;j++){
   const [x,h,l]=pts[2*j];
   oval([pink,gold,glass][j%3],x*1.32,h+.053*k,z+(l-z)*1.32,.062*k,.027*k,.039*k,[0,j,j*.5])
  }
  oval(red,.065*k,y+.79*k,z,.146*k);
  tube(0x703131,[[.07*k,y+.88*k,z],[.13*k,y+1.04*k,z],[.22*k,y+1.08*k,z]],.016*k)
 }
 function badge(y,z,k){
  for(const [c,f,o] of [[gold,1,0],[led,.71,.035]])fin(c,[[-.16,.12],[0,.19],[.16,.12],[.13,-.08],[0,-.175],[-.13,-.08]].map(([x,v])=>[x*k*f,y+v*k*f]),z+o,.06)
 }
 function crown(y,z,k){
  if(sky){
   shell(blue,0,y+.067*k,z-.3*k,.261*k,.28*k,.78*k,[.77,0,0]);
   oval(led,0,y-.012*k,z+.027*k,.053*k,.069*k,.029*k)
  }else if(turbo||dash){
   for(const s of sides)fin(dash?gold:white,[[0,-.16],[s*.51,.12],[s*.6,.29],[s*.5,.31],[0,.055]].map(([x,v])=>[x*k,y+v*k]),z,.08);
   if(dash){
    fin(0xb165ff,[[-.13,.04],[-.033,.655],[.083,.49],[.154,.09],[0,-.06]].map(([x,v])=>[x*k,y+v*k]),z-.15*k,.29*k);
    fin(trim,[[-.035,.091],[-.031,.542],[.06,.12]].map(([x,v])=>[x*k,y+v*k]),z+.003*k,.041*k)
   }
   if(dash)shell(main,0,y+.165*k,z-.28*k,.235*k,.24*k,.85*k,[.73,0,0],{tb:.1,hb:.22,tf:.6});
  }else if(fire){
   oval(main,0,y,.0,.58*k,.42*k,.54*k);
   oval(main,0,y-.02*k,z-.48*k,.72*k,.084*k,.68*k);
   for(const s of sides)oval(red,s*.19*k,y+.06*k,z-.49*k,.052*k,.38*k,.52*k);
   badge(y+.167*k,z+.03*k,k)
  }else if(pilot){
   for(const s of sides){
    box(gold,s*.234*k,y,z-.14*k,.45*k,.266*k,.2*k,.09*k,[.32,0,-s*.21]);
    box(navy,s*.234*k,y,z-.046*k,.365*k,.19*k,.08*k,.04*k,[.32,0,-s*.21]);
    oval(glass,s*.234*k,y+.02*k,z-.001*k,.13*k,.061*k,.02*k,[.32,0,-s*.21])
   }
  }else if(sun)swirl(y-.09*k,z-.49*k,k);
  else if(nova){
   disc(gun,0,y+.106*k,0,.11*k,.28*k,Z3);
   for(const s of sides){
    shell(navy,s*.74*k,y+.207*k,0,.27*k,.074*k,1.36*k,[0,s*Q,0],{tf:.48});
    box(led,s*1.19*k,y+.207*k,0,.044*k,.08*k,.19*k)
   }
  }else{
   box(heavy?black:main,0,y,z-.19*k,1.03*k,.23*k,.38*k,.097*k);
   for(const s of sides)for(const a of [.124,.36])
    disc(rum||rock&&a>.2?led:lamp,s*a*k,y,z+.024*k,(rum?.107:.074)*k,.069*k)
  }
 }
 function grille(y,z,w,h){
  box(steel,0,y,z,w,h,.14,.06);box(black,0,y,z+.055,w*.83,h*.8,.072);
  for(const j of [-1,0,1])box(gun,0,y+j*h*.21,z+.095,w*.79,h*.071,.035)
 }
 function fan(x,y,z,k){
  disc(steel,x,y,z,k,.13);disc(black,x,y,z+.066,k*.85,.06);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6;
   box(gun,x+Math.sin(a)*k*.55,y+Math.cos(a)*k*.55,z+.103,k*.106,k*.58,.04,.015,[0,0,.27-a])
  }
  disc(led,x,y,z+.117,k*.29,.04)
 }
 function prop(y,z,k){
  for(let j=0;j<3;j++){
   const a=2*j*Math.PI/3+.27;
   oval(lemon,Math.sin(a)*k*.5,y+Math.cos(a)*k*.5,z,.114*k,k*.47,.059*k,[0,0,-a])
  }
  oval(steel,0,y,z+.04,k*.19)
 }
 function awning(y,z,k){
  for(let j=-3;j<=3;j++){
   const c=j%2?white:pink;
   box(c,j*.18*k,y,z,.184*k,.109*k,.47*k,.053*k,[.38,0,0]);
   oval(c,j*.18*k,y-.075*k,z+.196*k,.092*k,.111*k,.071*k)
  }
 }
 function ladder(x,y,z,len,upright){
  for(const s of sides){
   box(steel,x+s*.228,y,z,.075,upright?len:.19,upright?.19:len);
   for(let j=0;j<8;j++){
    const t=len*((j+.5)/8-.5);
    box(gun,x+s*.228,y+(upright?t:0),z+(upright?0:t),.07,.078,len/6,.018,[upright?Q+.68*(j%2?1:-1):.72*(j%2?1:-1),0,0])
   }
  }
  for(let j=0;j<9;j++){
   const t=len*(j/8-.5);
   box(steel,x,y+(upright?t:0),z+(upright?0:t),.51,.065,.067)
  }
 }
 function bed(y,z,w,h,l){
  box(gold,0,y-h*.43,z,w,.15,l);
  for(const s of sides){
   box(main,s*w*.455,y,z,w*.108,h,l,.065,[0,0,-s*.17]);
   box(gold,s*w*.497,y+h*.48,z,w*.13,.13,l+.12);
   for(let i=-2;i<=2;i++)box(gold,s*w*.51,y,z+i*l*.18,.091,h,.085,.024,[0,0,-s*.17]);
   box(main,0,y,z+s*l*.46,w,h,.15)
  }
 }
 function spring(x,y,z,k){
  const pts=[];for(let j=0;j<37;j++)pts.push([x+.106*k*Math.cos(j*.73),y+k*(j-18)*.015,z+.11*k*Math.sin(j*.73)]);
  tube(gold,pts,k*.033)
 }
 function helmet(){
  const k=rock?1.03:bus?1.07:slim?.87:.93,y=2.79;
  shell(turbo||nova?white:main,0,y,0,1.205*k,.88*k,1.02*k,null,{e:bus||heavy?4:2.5});
  face(y,.53*k,k);
  for(const s of sides){
   disc(black,s*.575*k,y,0,.223*k,.118,[0,0,Q]);
   disc(trim,s*.636*k,y,0,.176*k,.105,[0,0,Q]);
   disc(led,s*.694*k,y,0,.114*k,.035,[0,0,Q]);
   if(turbo||dash)fin(main,[[0,3],[s*.48,3.18],[s*.57,3.38],[0,3.17]],.352,.17)
  }
  if(turbo){
   shell(main,0,3.042,-.021,.943,.384,.911);
   for(const s of sides)box(white,s*.074,3.177,.035,.101,.081,.542,.036)
  }
  if(bus){
   box(main,0,2.95,-.28,1.265,.69,1.18,.174);
   for(const s of sides)for(const j of [-.659,-.415])box(navy,s*.63,2.96,j,.066,.371,.203)
  }
  if(nova)oval(navy,0,3.02,-.02,.495,.233,.454);
  crown(y+(jet||turbo?.274:.355)*k,.53*k,k)
 }
 function torso(){
  const w=rock?1.59:rum?1.33:slim?.88:pilot?1.2:1.15;
  shell(gun,0,1.55,0,w*.72,.51,.61);
  shell(black,0,2.31,0,.42,.65,.4);
  shell(main,0,2,0,w,.859,.91,null,{e:slim?2.4:4,tf:.86});
  if(turbo){
   shell(main,0,2.04,.22,1.31,.64,1.04,[.21,0,0],{tf:.72});
   for(const s of sides)box(white,s*.114,2.08,.638,.143,.49,.28,.046,[.41,0,0]);
   grille(1.855,.715,.542,.206)
  }else if(jet){
   fin(white,[[-.491,2.32],[0,2.11],[.491,2.32],[.33,1.93],[0,1.63],[-.33,1.93]],.34,.25);
   fin(dash?gold:blue,[[-.31,2.32],[0,2.17],[.31,2.32],[0,1.872]],.49,.135);
   oval(led,0,2.127,.565,.065,.092,.022);
   for(const s of sides){
    const top=dash?3.15:1.96,tip=dash?1.255:.91;
    fin(main,[[s*.23,2.3],[s*tip,top],[s*1.5,top],[s*.86,1.46],[s*.51,1.73]],-.362,.21);
    fin(dash?gold:blue,[[s*.63,2.34],[s*1.47,top],[s*1.345,top-.334]],-.24,.083)
   }
  }else if(nova){
   oval(white,0,2,.183,.51,.412,.442);
   shell(blue,0,2.03,.48,.752,.485,.493);
   shell(glass,0,2.06,.525,.68,.384,.441)
  }else if(pilot){
   fan(0,2,.44,.479);prop(2,.661,.602)
  }else if(sun||bus||fire){
   box(fire?white:main,0,2.058,.243,1.178,.891,.595,.135);
   for(const s of sides){
    box(navy,s*.259,2.205,.535,.486,.324,.081);
    box(glass,s*.259,2.205,.558,.439,.269,.077,.036,[-.086,0,0])
   }
   box(main,0,1.882,.529,1.199,.354,.272,.085);
   if(sun)awning(2.413,.526,.976);
   if(fire){ladder(.623,2.467,-.551,2.137,true);grille(1.88,.667,.458,.344)}
   else tube(gun,[[-.135,1.927,.673],[0,1.887,.677],[.135,1.927,.673]],.014);
   if(bus){
    box(main,0,2.32,-.58,1.31,1.12,.8,.121);
    for(const s of sides)for(const z of [-.794,-.52,-.246])box(navy,s*.654,2.478,z,.04,.42,.205)
   }
  }else{
   if(rock){
    bed(2.758,-.635,1.853,.997,.736);
    for(const s of sides)box(main,s*.883,2.863,-.375,.49,.877,.323,.068,[0,0,-s*.39])
   }
   box(main,0,2,.35,w,.619,.515,.112);grille(1.992,.613,w*.47,.5)
  }
  if(rock||fire||bus||turbo){
   box(gun,0,1.559,.304,w*.775,.132,.219);
   for(const s of sides)box(steel,s*w*.31,1.565,.399,.147,.106,.068)
  }
  if(!slim&&!pilot)for(const s of sides){
   const x=s*w*.362,z=turbo?.574:heavy?.63:.682;
   box(gun,x,1.933,z,.261,.237,.08);
   box(rock||fire?lamp:led,x,1.933,z+.045,.185,.161,.065,.033)
  }
 }
 function leg(s,x){
  const k=heavy?1.19:slim?.764:1;
  disc(gun,x,.93,0,.141*k,.84,Z3);
  shell(heavy?main:sun||pilot||slim?white:trim,x,1.121,0,.42*k,.49,.453,[0,0,-s*.095]);
  disc(black,x,.831,0,.187*k,.398*k,[0,0,Q]);
  box(steel,x,.818,.191,.243*k,.225,.122);
  if(rum)spring(x,.968,.215,1.04);
  shell(main,x,.479,0,.59*k,.748,.679,null,{e:3.7});
  if(!heavy)fin(dash?trim:sun||pilot||turbo?white:fire?gold:sky?blue:steel,
   [[x-.176*k,.379],[x-.115*k,.695],[x+.115*k,.695],[x+.176*k,.379]],.324,.055);
  shell(trim,x,.319,.056,.621*k,.232,.681);
  shell(heavy||bus?gun:main,x,.184,.125,.57*k,.356,.877,null,{tf:.85});
  box(black,x,.055,.12,.532*k,.11,.751,.052);
  box(led,x,.268,.505,.229*k,.048,.049);
  if(heavy||turbo||fire||pilot||bus)wheel(x+s*(heavy?.322:.313)*k,heavy?.47:.485,heavy?.27:.041,heavy?.47:.331,heavy?.507:.198,s,rum?main:gun,heavy);
  else{
   disc(trim,x+s*.235,.474,0,.196,.128,[0,0,Q]);
   disc(led,x+s*.307,.474,0,.13,.045,[0,0,Q])
  }
  if(nova||dash)fin(main,[[x,.766],[x+s*.464,.328],[x+s*.356,.666],[x,1.1]],0,.125)
 }
 function arm(s,x,cannon){
  const k=heavy?1.21:slim?.75:1,xx=x+s*(sky?-.098:.164),y=2.228;
  tube(gun,[[x-s*.231,y,0],[x,y,0],[xx,1.686,0],[xx,1.201,.172]],.122*k);
  if(slim)shell(white,xx,1.907,.035,.236,.439,.247,[0,0,s*(sky?-.26:.31)]);
  oval(black,xx,1.726,0,.161*k);
  if(rum)wheel(x+s*.124,y,.098,.477,.554,s,main,true);
  else{
   shell(slim?trim:main,x,y,0,(rock?.716:.577)*k,.49*k,.703,[0,0,-s*.382]);
   if(dash)fan(x,y,.345,.258);
   else if(turbo){
    box(gun,x,y,.337,.414,.259,.117,.059,[0,0,s*.3]);
    oval(led,x,y,.398,.166,.092,.037,[0,0,s*.3])
   }else if(pilot||sky){
    const l=sky?-.947:.188;
    fin(main,[[x-s*.1,y+.153],[x+s*.871,y+l+.156],[x+s*.821,y+l-.13],[x,y-.22]],-.115,.191);
    oval(lemon,x+s*.823,y+l,-.119,.104,.144,.106)
   }else disc(fire?lamp:led,x,y,.356,.077*k,.058)
  }
  if(cannon){
   disc(gun,x,1.324,0,.194,1.569,Z3);
   for(let i=0;i<3;i++)disc(i===1?led:main,x,.517+i*.117,0,.262,.093,Z3);
   disc(led,x,.443,0,.166,.077,Z3);return
  }
  shell(main,xx,1.456,.083,.513*k,.553,.543*k,[-.346,0,s*.15]);
  shell(fire?gold:trim,xx,1.389,.123,.523*k,.093,.559*k,[-.346,0,s*.15]);
  oval(black,xx,1.153,.212,.207*k,.209*k,.197*k);
  for(let j=-1;j<=1;j++)box(gun,xx+j*.102*k,1.123,.356*k,.093*k,.175*k,.102*k,.041);
  oval(rubber,xx-s*.158*k,1.195,.319,.081*k,.131*k,.079*k)
 }
 if(!vehicle){
  part(0,2,0,torso);
  st.head=part(0,2.79,0,helmet);
  for(const s of sides){
   const x=s*(heavy?.941:slim?.616:.777),u=s*(heavy?.422:slim?.242:.314);
   st[s>0?'legL':'legR']=part(u,1.331,0,()=>leg(s,u));
   st[s>0?'armL':'armR']=part(x,2.228,0,()=>arm(s,x,false));
   if(s<0)st.cannon=part(x,2.228,0,()=>arm(s,x,true))
  }
  const scale=(rock?4.3:rum?3.91:fire?3.84:sun?3.82:3.53)/top;
  for(const n of root.kids){n.p=n.p.map(v=>v*scale);n.s=[scale,scale,scale]}
  st.head.by=st.head.p[1];st.cannon.vis=false;
  return st
 }
 // Road bodies use separate steering pivots. Keep the cab, roof and chassis
 // as distinct assembly panels, with all the surface details baked in.
 function chassis(){
  const y=rum?1.69:rock?1.36:.914,w=heavy?2.14:1.984;
  box(black,0,y-.332,0,w*.93,.37,3.74,.125);
  for(const s of sides){
   box(steel,s*.726,y-.251,-1.906,.424,.184,.239);
   box(red,s*.726,y-.207,-2.02,.312,.138,.071)
  }
  shell(main,0,turbo?.714:y,0,w,turbo?.495:.803,4.028,null,{e:4,p:6});
  if(turbo){
   shell(main,0,.813,.39,2.154,.743,3.84,[.061,0,0],{e:4,p:4,tf:.84,hf:.747});
   box(black,0,.544,2.245,1.88,.27,.184,.086);
   grille(.572,2.332,.863,.286);
   for(const s of sides){
    box(white,s*.147,1.066,1.613,.212,.097,1.434,.035,[.237,0,0]);
    shell(main,s*.847,.971,1.238,.553,.336,1.441,[.116,0,0],{tf:.694});
    box(black,s*1.021,.488,0,.089,.127,1.99);
    box(main,s*1.019,.605,0,.101,.127,1.99);
    box(red,s*.688,.848,-1.991,.524,.137,.147);
    box(white,s*.147,.771,2.292,.212,.179,.076,.021,[.273,0,0]);
    box(gun,s*.726,.869,2.101,.49,.285,.278,.116,[0,s*.33,s*.34]);
    for(const j of [0,1])oval(led,s*(.634+j*.168),.887+j*.066,2.247-.067*j,.077+j*.016,.079,.044);
    box(black,s*.79,1.327,-1.568,.098,.499,.192);
    box(main,s*1.042,1.592,-1.59,.085,.273,.51)
   }
   box(main,0,1.561,-1.59,2.112,.107,.444,.047,[-.141,0,0]);return
  }
  const h=rock?1.596:rum?1.748:1.09;
  box(main,0,h,1.504,w,.794,1.19,.177);
  box(steel,0,h-.385,2.044,w+.09,.239,.31,.104);
  for(const s of sides){
   box(heavy?gun:trim,s*.709,h,2.088,.461,.416,.191,.089);
   box(fire||rock?lamp:led,s*.709,h,2.198,.296,.259,.125,.061);
   box(sun?led:gold,s*.71,h-.393,2.21,.229,.079,.042);
   box(black,s*.595,h+.514,1.31,.11,.49,.069);
   if(!rum)for(const j of sides){
    const x=s*(heavy?1.146:1.034),z=j*1.25,r=rock?.757:.543;
    const arc=Array.from({length:11},(_,i)=>[x,r+.008+r*Math.sin(i*Math.PI/10),z+r*Math.cos(i*Math.PI/10)]);
    tube(main,arc,.067)
   }
   if(rum)for(const j of sides)spring(s*.737,.859,j*1.862,1.58)
  }
  if(sun||bus)tube(gun,[[-.244,h+.03,2.112],[-.131,h-.04,2.112],[0,h-.065,2.112],[.131,h-.04,2.112],[.244,h+.03,2.112]],.019);
  else grille(h,2.13,1.011,.711)
 }
 function cab(){
  if(turbo){
   shell(black,0,1.319,-.184,1.739,.908,2.303,[.076,0,0]);
   shell(main,0,1.595,-.18,1.684,.566,1.958,null,{tf:.82});
   face(1.543,1.002,1.412);crown(1.935,1.032,1.295);return
  }
  const y=rock?2.355:rum?2.464:1.904,z=heavy?1.513:bus?1.21:1.695;
  box(sun||fire?white:main,0,y,z-.823,1.99,1.29,1.602,.24);
  for(const s of sides){
   box(navy,s*.968,y,z-.773,.096,.74,.996,.047);
   box(glass,s*1.015,y,z-.773,.051,.61,.834);
   box(main,s*1.007,y,z-.701,.066,.791,.088);
   box(gun,s*1.055,y,z-.135,.203,.383,.15,.067)
  }
  face(y,z,1.675);
  if(sun)awning(y+.584,z-.021,1.68);
  else if(fire){
   shell(red,0,y+.564,z-.662,2.133,.444,1.625);
   box(main,0,y+.432,z-.364,2.204,.124,1.117);
   badge(y+.599,z+.146,1.754)
  }else if(bus){
   shell(main,0,y+.456,z-.423,2.094,.602,1.079);
   for(const s of sides)for(const x of [.528,.753]){
    disc(black,s*x,y+.543,z+.091,.114,.11);
    disc(lamp,s*x,y+.543,z+.153,.076,.051)
   }
  }else crown(y+.578,z-.156,1.504)
 }
 function rear(){
  if(rock){bed(2.443,-.944,2.437,1.6,2.67);box(gold,0,3.242,.061,2.43,.124,1.79);return}
  if(rum){
   box(main,0,1.946,-1.036,2.058,.49,1.784,.144);
   for(const s of sides)box(main,s*.794,2.35,-.78,.162,1.536,.184,.065,[.88,0,0]);
   return
  }
  box(main,0,1.831,-.958,2.011,1.53,2.318,.163);
  box(sun?white:bus?main:steel,0,2.512,-.952,2.062,.291,2.426,.141);
  for(const s of sides){
   box(sun?trim:fire?gold:black,s*1.013,1.375,-.831,.072,.123,2.437);
   if(bus)for(let j=0;j<5;j++){
    const z=-1.836+j*.428;
    box(navy,s*1.012,2.012,z,.065,.784,.368);
    box(glass,s*1.043,2.042,z,.041,.646,.295)
   }
   if(fire){
    box(steel,s*1.01,1.941,-.97,.104,.871,1.737);
    for(let j=-2;j<=2;j++)box(gun,s*1.067,1.939+.14*j,-.97,.033,.027,1.628)
   }
   if(sun){
    box(black,s*1.009,2,-.92,.094,.882,1.96);
    box(white,s*1.147,1.593,-.92,.337,.123,1.99);
    for(let j=-3;j<=3;j++)box(j%2?pink:white,s*1.102,2.44,-.92+j*.31,.498,.23,.311,.09,[0,0,-s*.33]);
    for(let j=-1;j<=1;j++){
     add(cylP(1,.24,12),gold,s*1.127,1.79,-.91+j*.489,.115,.274,.115);
     oval([trim,pink,white][j+1],s*1.127,1.991,-.91+j*.489,.134)
    }
   }
  }
  if(fire)ladder(0,2.827,-.59,3.192,false);
  if(sun)swirl(2.599,-.227,1.514)
 }
 if(!d.air){
  st.wheels=[];
  part(0,1,1,chassis);part(0,2,.698,cab);
  if(!turbo)part(0,1.85,-1,rear);
  const r=rum?.787:rock?.707:turbo?.479:.497;
  for(const j of [1,-1])for(const s of sides){
   const x=s*(heavy?1.181:1.019),z=j*(turbo?1.377:1.25);
   const w=part(x,r,z,()=>wheel(x,r,z,r,heavy?.647:.347,s,main,heavy));
   w.wr=r;st.wheels.push(w)
  }
 }else{
  const y=1.468;
  part(0,y,0,()=>{
   if(jet){
    shell(main,0,y,0,1.825,1.12,6.571,null,{tf:.058,hf:.095,tb:.698,hb:.655,yf:-.562});
    shell(dash?gold:white,0,y-.217,2.717,.579,.434,1.222,null,{tf:.04,hf:.04,yf:-.654});
    for(const s of sides){
     shell(dash?trim:blue,s*.677,y-.136,-.817,.7,.68,4.437,null,{tf:.27});
     disc(gun,s*.669,y-.127,-3.01,.312,.18);
     disc(led,s*.669,y-.127,-3.106,.213,.047)
    }
   }else{
    shell(main,0,y,0,1.938,1.731,4.028,null,{tb:.24,hb:.217,tf:.862,yb:.51});
    shell(nova?white:main,0,y+.179,-2.237,.691,.695,3.51,null,{tb:.37,yb:.756});
    shell(main,0,y+.697,-3.477,.218,1.397,.721,[-.456,0,0]);
    if(nova){
     shell(white,0,1.203,.218,1.973,1.313,3.866,null,{tb:.212});
     for(const s of sides){
      tube(gun,[[s*.784,.109,-1.578],[s*.784,.109,1.25],[s*.784,.246,1.582]],.082);
      for(const j of sides)box(gun,s*.718,.477,j*.821,.124,.79,.142,.042,[0,0,s*.247]);
      oval(led,s*.611,1.044,1.878,.116,.097,.088)
     }
    }else{
     disc(white,0,y,1.762,.83,.451);fan(0,y,1.999,.739);
     for(const s of sides){
      tube(gun,[[s*.447,1,.615],[s*.925,.346,.627]],.062);
      wheel(s*.923,.335,.627,.335,.197,s,gold,false)
     }
     wheel(0,.265,-1.685,.264,.177,1,gold,false);
     box(gun,0,.781,-1.685,.1,1.052,.1)
    }
   }
  });
  part(0,y+.51,1,()=>{
   const h=nova?1.724:pilot?2.414:2.016,z=nova?1.945:pilot?1.142:1.597;
   shell(nova?white:main,0,h,z-.901,1.646,1.164,2.069,[.088,0,0],{tb:.48,hb:.412});
   face(h,z+.125,1.386);
   if(!nova)crown(h+.44,z+.086,1.356)
  });
  if(nova){
   st.rotors=[];
   st.rotors.push(part(0,2.732,0,()=>{
    disc(steel,0,2.425,0,.096,.652,Z3);oval(navy,0,2.768,0,.336,.166,.336);
    for(let j=0;j<4;j++){
     const a=j*Q+.422;
     shell(navy,1.733*Math.sin(a),2.73,1.733*Math.cos(a),.468,.083,3.313,[0,a,0]);
     box(led,2.943*Math.sin(a),2.73,2.943*Math.cos(a),.451,.086,.079,.028,[0,a,0])
    }
   }));
   st.tailRotor=part(0,2.005,-3.58,()=>{
    for(const s of sides)disc(led,s*.221,2.005,-3.58,.219,.087,[0,0,Q]);
    box(gun,0,2.005,-3.58,.444,.13,1.373)
   })
  }else for(const s of sides)part(s*1.552,y,0,()=>{
   if(pilot){
    shell(main,s*1.864,y-.118,.269,2.756,.494,1.266);
    oval(gold,s*3.113,y-.118,.269,.302,.201,.488);
    shell(gold,s*.69,y+.464,-3.183,1.279,.153,.653)
   }else{
    const wing=(c,p,h,t)=>fin(c,p.map(([a,b])=>[s*a,b]),-.013,t,[Q,0,0],0,h);
    wing(main,[[.421,1.189],[3.689,-1.513],[3.408,-1.931],[.471,-1.432]],y,.267);
    wing(dash?gold:blue,[[1.473,.413],[3.667,-1.507],[3.411,-1.855],[2.954,-1.757]],y+.116,.097);
    wing(gold,[[3.045,-1.004],[3.707,-1.506],[3.404,-1.953],[3.116,-1.903]],y+.157,.104);
    shell(main,s*1.228,y+.175,-.538,.882,.923,2.89);
    fan(s*1.228,y+.175,.899,.435);
    fin(dash?main:blue,[[-.646,0],[.731,0],[.881,1.227],[.526,1.227]],-2.161,.168,[0,Q,0],s*.655,y+.233);
    box(gold,s*.655,y+1.441,-2.85,.173,.096,.392)
   }
  });
  if(pilot)st.prop=part(0,y,2.258,()=>prop(y,2.258,1.283))
 }

 return st
}
function friendSet(d,root){
 // Keep the stock water/submersible and fallback forms. Swap only the two
 // authored models before first render, leaving the shared form builder alone.
 const st=makeFormSet(d.c,{root,style:d.style,car:d.car,own:{jet:d.air==='jet'}});
 function replace(name,model){
  const old=st[name];
  root.kids[root.kids.indexOf(old)]=model.root;
  st.list[st.list.indexOf(old)]=model.root;
  st[name]=model.root;
  freeTree(old);
  for(const key of Object.keys(model))if(key!=='root')st[key]=model[key];
  panelize(model.root,st)
 }
 replace('robot',friendShell(d,false));
 if(d.air&&d.air!=='heli')st.flame=null;
 replace(d.air==='heli'?'heli':d.air?'plane':'car',friendShell(d,true));
 return st
}

function makeFriend(d,x,y,z){const root=addRoot(node());root.ol=true;const set=friendSet(d,root);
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
  const t=friendShell(d,false),root=addRoot(t.root);const x=rm.cx+(rm.id==='friends'&&k===1?5:rm.tower?0:((k%3)-1)*4);
  const z=rm.cz+(rm.tower?5:rm.id==='yard'?6:1);root.p=[x,rm.y+.15,z];root.r=[0,Math.PI,0];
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
// HQ figures. Sculpt in one coordinate system, then move each merged mesh
// into its joint frame. Positive X is the character's left.
function crewRobot(id){
 const mech=id==='frang',mgr=id==='shauncie',chef=id==='genfer',boss=id==='slipstream',mission=id==='jermole';
 const [height,shell,accent,hip,shoulder,sy,hy,hw]={
  frang:[3.25,0xff790c,0x596078,.37,.69,1.89,2.37,.92],
  shauncie:[3.4,0x9850e7,0xd9b4ff,.138,.34,2.28,2.89,.75],
  genfer:[3.3,0xff4e99,0xffedf6,.39,.55,2.17,2.7,.83],
  jermole:[3.4,0x299644,0xffc313,.38,.595,2.21,2.84,.91],
  slipstream:[3.8,0x20316c,0xffbf4d,.245,.46,2.83,3.4,.8]
 }[id];
 const black=0x0c1023,metal=0x33374e,silver=0xb3b9cd,white=0xfff3fb,led=0x22faff,
  pink=0xff4694,gold=0xffc252,leather=0x8a5035;
 const root=node(),t={root},sides=[-1,1],fine=sphP(24,14);
 let g,peak=0;
 function joint(name,p,draw){
  g=new GB();draw();
  for(let i=0;i<g.a.length;i+=FL){
   peak=Math.max(peak,g.a[i+1]);
   for(let k=0;k<3;k++)g.a[i+k]-=p[k]
  }
  const part=kid(root,meshOf(g),p);part.zoo=true;t[name]=part
 }
 const paint=c=>col(c,c===led?1:c===black?0:c===metal?.018:.082);
 const orb=(c,x,y,z,w,h=w,d=w,r=0)=>g.add(w>.23?fine:w<.135?SPHM:SPH,paint(c),[x,y,z],[w,h,d],[0,0,r]);
 const pad=(c,x,y,z,w,h,d,r=0,e=3.2)=>g.add(zarm(w,h,d,{e,m:w>.45?14:w<.26?6:8,n:w>.45?28:w<.26?12:16}),paint(c),[x,y,z],O3,[0,0,r]);
 const wire=(c,points,r,sub=3)=>ztube(g,paint(c),points,typeof r==='number'?points.map(()=>r):r,{seg:typeof r==='number'&&r<.06?7:10,sub});
 const bar=(c,a,b,r)=>wire(c,[a,b],r,1);
 // Vertical loft rings are [height, half-width, half-depth, x, z].
 const shellPart=(c,rows)=>g.add(loftP(rows.map(([y,w,d,x=0,z=0])=>[y,x,-z,w,d,2.65]),26),paint(c),Z3,O3,[-Math.PI/2,0,0]);
 const disc=(c,x,y,z,r,h,side=false)=>g.add(CYL20,paint(c),[x,y,z],[r,h,r],side?[0,0,Math.PI/2]:[Math.PI/2,0,0]);

 const cross=(x,y,z)=>{pad(led,x,y,z,.177,.059,.04);pad(led,x,y,z,.059,.177,.04)};
 function face(){
  const h=hw*.76;
  pad(white,0,hy,0,hw,h,.69,0,2.55);
  orb(shell,0,hy+h*.17,-.043,hw*.515,h*.52,.371);
  pad(metal,0,hy+.006,.209,hw*.934,h*.734,.392,0,2.6);
  pad(black,0,hy+.008,.233,hw*.898,h*.68,.395,0,2.66);
  for(const s of sides){
   const x=hw*.49*s;
   disc(black,x,hy,0,.185,.133,true);disc(mission?accent:silver,x+s*.047,hy,0,.162,.12,true);
   disc(shell,x+s*.112,hy,0,.131,.05,true);disc(led,x+s*.14,hy,0,.103,.022,true);
   const u=s*hw*.197;
   if(mgr||chef){
    orb(led,u,hy+.044,.425,.067,.079,.022);
    if(mgr)for(const dy of [0,.036])bar(led,[u+s*.04,hy+.06+dy,.422],[u+s*.093,hy+.079+dy,.415],.009)
   }else{
    const bend=mech?-.042:mission?.062:.027;
    wire(led,[[u-.078,hy+.056,.414],[u,hy+.056+bend,.433],[u+.078,hy+.056,.414]],mission?.024:.018)
   }
  }
  if(mission)wire(led,[[-.122,hy-.023,.427],[0,hy-.107,.439],[.122,hy-.023,.427]],[.012,.049,.012],6);
  else wire(led,[[-.076,hy-.06,.431],[0,hy-(boss?.083:.103),.433],[.076,hy-.06,.431]],.014)
 }
 joint('head',[0,hy-.275,0],()=>{
  face();
  if(mech){
   pad(black,0,2.635,.146,.93,.095,.5);
   for(const s of sides){
    const x=.212*s;
    pad(metal,x,2.767,.21,.392,.237,.31,-s*.23);
    pad(silver,x,2.77,.34,.372,.204,.12,-s*.23);
    pad(black,x,2.779,.393,.317,.147,.082,-s*.23);
    pad(led,x,2.754,.433,.233,.051,.022,-s*.23)
   }
  }else if(mgr){
   for(let i=0;i<5;i++){
    const z=-.21+i*.052,x=-.89+i*.074,y=3.29-i*.158;
    wire(i%2?shell:0x58239a,[[.02,3.18,z],[-.14,3.42-i*.089,z],[-.55,3.52-i*.13,z],[x-.04,y+.17,z],[x,y,z+.09]],.047,6);
    orb(silver,x,y,z+.09,.078);orb(led,x+.017,y-.045,z+.123,.064)
   }
   pad(led,0,3.151,.283,.112,.126,.051)
  }else if(chef){
   shellPart(white,[[2.94,.33,.31],[3.15,.38,.335],[3.27,.36,.31]]);
   for(const s of [-2,-1,0,1,2])orb(white,s*.16,3.382-.04*Math.abs(s),.05-.051*Math.abs(s),.203,.201,.246);
   pad(shell,0,3.005,.16,.745,.117,.42);disc(pink,0,3.17,.339,.143,.07);cross(0,3.17,.389)
  }else if(mission){
   orb(shell,0,3.073,.018,.444,.348,.415);
   wire(accent,[[-.35,3.21,.25],[0,3.419,.23],[.35,3.21,.25]],.047,7);
   orb(accent,0,3.106,.338,.422,.064,.315);
   pad(led,0,3.217,.387,.19,.066,.035);
   wire(metal,[[.534,2.82,0],[.51,2.714,.277],[.309,2.629,.425]],.026);
   pad(black,.269,2.63,.45,.16,.091,.092)
  }else{
   orb(shell,0,3.65,-.069,.414,.354,.425);
   for(const s of sides){
    wire(gold,[[s*.288,3.483,.22],[s*.513,3.528,.09],[s*.681,3.727,-.03]],[.113,.085,.004],6);
    wire(gold,[[0,3.521,.415],[s*.176,3.611,.355],[s*.404,3.58,.214]],.023);
    disc(gold,s*.48,3.4,0,.143,.046,true);disc(led,s*.508,3.4,0,.107,.014,true)
   }
   shellPart(gold,[[3.49,.014,.02,0,.423],[3.75,.106,.061,0,.37],[3.976,.143,.115,0,.226],[4.026,.085,.12,0,.117]]);
   pad(led,0,3.851,.397,.127,.226,.042)
  }
 });
 function belt(){
  pad(black,0,1.25,0,1.21,.252,.819);
  pad(silver,0,1.25,.42,.324,.225,.087);pad(metal,0,1.25,.472,.186,.12,.045);
  for(const s of sides){
   const x=s*.425;
   pad(leather,x,1.138,.39,.36,.306,.212);
   pad(0xb67447,x,1.213,.485,.345,.118,.054);
   orb(gold,x,1.196,.529,.034);
   for(let j=-1;j<2;j++)bar([gold,metal,0xe43a38][j+1],[x+j*.069,1.218,.397],[x+j*.092,1.411-.047*j,.415],.036)
  }
  pad(led,.43,1.087,.499,.127,.04,.02)
 }
 function apron(){
  shellPart(shell,[[.946,.566,.37],[1.04,.759,.433],[1.48,.7,.39],[1.837,.502,.31],[2.014,.447,.27]]);
  shellPart(white,[[1.006,.424,.049,0,.39],[1.061,.501,.079,0,.39],[1.761,.366,.077,0,.322],[1.94,.32,.062,0,.291]]);
  pad(pink,0,1.855,.366,.938,.117,.102);
  for(const s of sides){
   const x=s*.154;
   orb(gold,s*.38,1.85,.439,.048);
   pad(white,x,1.257,.483,.286,.319,.072);
   bar(metal,[x,1.398,.492],[x,1.604,.483],.023)
  }
  for(const w of [.049,.1])for(const s of sides)wire(metal,[[-.154,1.432,.5],[-.154+s*w,1.618,.5],[-.154,1.719,.5]],.009);
  pad(pink,.154,1.621,.491,.189,.207,.058);
  for(const x of [.104,.154,.204])pad(white,x,1.646,.524,.019,.124,.013)
 }
 function missionMap(){
  pad(accent,0,1.987,.308,.873,.622,.24);
  pad(iceBlue,0,1.987,.439,.731,.46,.059);
  for(const s of sides)orb(0x4dbe56,s*.123,1.987,.473,.178,.135,.021,s*.35);
  wire(white,[[-.215,1.877,.512],[-.021,2.01,.512],[.131,1.99,.512],[.207,2.109,.512]],.013);
  disc(pink,.209,2.089,.51,.082,.046);disc(white,.209,2.089,.541,.036,.017);
  disc(led,-.228,1.877,.515,.049,.018)
 }
 const iceBlue=0x128fd1;
 joint('body',[0,0,0],()=>{
  const w=mech?.58:chef?.505:mgr?.268:boss?.384:.483;
  pad(black,0,hy-.359,0,.346,.291,.366);
  pad(metal,0,sy-.524,0,w*1.69,.74,.56);
  shellPart(chef?white:shell,[[sy-.417,w*.74,.275],[sy-.271,w,.36],[sy-.037,w*1.07,.376],[sy+.127,w*.8,.264],[sy+.167,w*.46,.212]]);
  if(mech){
   pad(black,0,1.788,.382,.36,.144,.073);pad(led,0,1.788,.426,.291,.095,.042);
   for(const s of sides)pad(silver,s*.323,1.56,.324,.197,.17,.144,-s*.7);
   belt()
  }else if(mgr){
   for(const s of sides)orb(led,s*.047,2.291,.38,.065,.094,.021,-s*.63);
   orb(led,0,2.229,.385,.054,.054,.019)
  }else if(chef){
   apron();disc(0x485873,0,2.154,.38,.145,.036);cross(0,2.154,.411)
  }else if(mission){
   missionMap();
   for(const s of sides)pad(accent,s*.337,1.563,.264,.25,.166,.153,-s*.258);
   pad(metal,.592,1.454,0,.183,.48,.36,.18);pad(accent,.644,1.458,.18,.135,.325,.071,.18)
  }else{
   shellPart(shell,[[2.075,.236,.246],[2.413,.232,.254],[2.68,.376,.314]]);
   for(const s of sides){
    const line=[[s*.191,2.323,-.087],[s*.437,1.859,-.107],[s*.635,1.014,-.188],[s*.489,.712,-.326]];
    wire(shell,line,[[.157,.21],[.243,.253],[.116,.206],[.026,.031]],6);
    wire(gold,line.map(([x,y,z],i)=>[x+s*[.12,.209,.114,0][i],y,z+.09]),.036,6);
    wire(gold,[[0,2.201,.261],[s*.056,2.505,.346],[s*.184,2.781,.375],[s*.314,2.909,.241]],.036);
    bar(gold,[0,2.137,.277],[s*.24,2.291,.222],.032)
   }
   pad(gold,0,2.862,.381,.241,.241,.057,Math.PI/4);
   pad(led,0,2.862,.419,.136,.136,.036,Math.PI/4)
  }
 });
 function tablet(){
  pad(0x1fabc7,.29,2.024,.681,.592,.47,.043,-.036);
  for(const y of [1.8,2.246])bar(led,[.016,y,.71],[.562,y,.71],.013);
  for(let j=0;j<3;j++){
   const u=.133+j*.15;
   disc(led,u,2.106,.711,.047,.016);pad(led,u,2.021,.711,.132,.06,.022);
   bar(led,[u-.047,1.93,.712],[u+.043,1.93,.712],.008)
  }
 }
 for(const s of sides){
  const side=s>0?'L':'R',x=s*hip;
  joint('leg'+side,[x,sy-.56,0],()=>{
   const w=mech?.302:mgr?.165:chef?.327:mission?.331:.237;
   const knee=mech?.824:mgr?1.099:boss?1.162:.938;
   const foot=x+s*(mgr?.038:.036);
   bar(black,[x,knee-.19,0],[x,sy-.531,0],w*.64);
   wire(mech?metal:chef?black:shell,[[x,knee+.107,0],[x,sy-.598,0]],[w*.69,w*.91]);
   orb(black,x,knee,.045,w*.797,w*.806,w*.8);
   pad(mech?silver:white,x,knee,w*.835+.032,w*1.065,.253,.157);
   shellPart(chef?white:shell,[[.187,w*.86,w*.96,foot],[.313,w*1.06,w*1.12,foot],[knee-.236,w*.85,w*.91,x],[knee-.113,w*.61,w*.701,x]]);
   if(mission)pad(accent,x,.494,.295,.257,.307,.092);
   if(boss)bar(led,[x,.511,.287],[x,.979,.188],.027);
   else pad(led,foot,.475,w*.973,w*.5,.237,.067);
   const boot=mech?metal:chef||mission?white:shell;
   shellPart(boot,[[.04,w,.487,foot,.14],[.146,w,.46,foot,.13],[.235,w*.937,.395,foot,.114],[.372,w*.709,.239,x,.012]]);
   shellPart(boss?gold:mech?black:shell,[[0,w*1.016,.497,foot,.14],[.108,w*1.018,.497,foot,.14],[.145,w,.473,foot,.14]]);
   if(boss)wire(gold,[[x-.23,.241,.169],[x,.485,.328],[x+.23,.241,.169]],.044);
   if(mgr||mission)disc(led,x+s*w*.963,.534,.015,w*.55,.069,true)
  });
  joint('arm'+side,[s*shoulder,sy,0],()=>{
   const x=s*shoulder,w=mech?.263:mgr?.137:chef?.203:boss?.172:.219;
   const elbow=[x+s*(mgr?.116:.147),sy-(boss?.426:.365),.044];
   const thumb=mission&&s===1;
   const hand=mech?[s*.821,.942,.244]:mgr?[s<0?.022:.537,1.914,.647]:
    chef?[s*.77,1.891,.541]:boss?[s*.069,1.982,.548]:thumb?[.782,2.333,.552]:[-.599,1.449,.389];
   const mix=t=>elbow.map((a,i)=>a+(hand[i]-a)*t);
   bar(metal,[x,sy,0],elbow,w*.737);
   orb(silver,x+s*.087,sy-.192,0,w*.789,w*.107+.065,w*.801);
   orb(black,...elbow,w*.856);
   orb(boss?gold:metal,x,sy,0,w*1.09,w*1.02,w*1.08);
   orb(mission?accent:shell,x,sy+.061,.047,w*1.125,w*.966,w*1.146,-s*.45);
   if(boss)wire(gold,[[x-s*.191,sy-.058,.155],[x,sy+.107,.195],[x+s*.207,sy+.136,0]],.035);
   bar(metal,elbow,hand,w*.58);
   wire(shell,[mix(.18),mix(.46),mix(.687)],[w*.86,w*1.046,w*.829]);
   bar(boss?gold:mission?accent:mech?metal:silver,mix(.645),mix(.718),w*.859);
   const [u,v,z]=hand;
   if(mech&&s<0){
    bar(silver,[u,v+.29,z],[u,v+.067,z],.086);
    const arc=Array.from({length:11},(_,i)=>[u+.175*Math.cos(-.7+i*.451),v-.131+.183*Math.sin(-.7+i*.451),z+.117]);
    wire(silver,arc,.081,2);return
   }
   const glove=boss?white:metal;
   pad(glove,u,v,z,w*1.35,w*1.561,w*1.216);
   for(let k=-1;k<=1;k++)pad(glove,u,v+k*w*.413,z+w*.514,w*1.303,w*.393,w*.61,-.07*s);
   if(thumb)bar(metal,[u-.04,v+.132,z],[u-.066,v+.303,z],.064);
   else orb(glove,u-s*w*.614,v+.056,z+.076,w*.349,w*.51,w*.432,-s*.4);
   if(mgr&&s>0)tablet();
   if(chef){
    const a=u+s*.059;
    bar(silver,[u-s*.019,v-.199,z+.035],[a,v+.38,z+.024],.041);
    if(s<0){
     orb(silver,a-.041,v+.521,z+.043,.18,.178,.151);
     orb(metal,a-.041,v+.484,z+.117,.147,.126,.101)
    }else{
     pad(white,a,v+.409,z,.442,.266,.294);
     pad(pink,a,v+.409,z+.128,.299,.214,.123);
     disc(black,a,v+.409,z+.199,.1,.042);disc(led,a,v+.409,z+.227,.068,.031)
    }
   }
  })
 }
 const scale=height/peak;
 root.s=[scale,scale,scale];
 return t
}
for(const c of CREW){
 const rm=roomOf(c.room),t=crewRobot(c.id),root=addRoot(t.root);
 c.t=t;c.root=root;c.x=rm.cx+(rm.tower?5:c.id==='genfer'?-3:0);c.z=rm.tower?rm.cz:rm.bz-5;c.homeYaw=rm.tower?Math.PI/2:0;
 root.p=[c.x,rm.y+.2,c.z];root.r=[0,c.homeYaw,0];
 solids.push({x:c.x,z:c.z,r:.9,top:rm.y+3,plane:false})
}

// Register before the first people55 batch is built. These actors are purely
// decorative and never enter the pedestrian, collision or conversation lists.
const baseStaff=[
 ['garage','frang',5,9],['friends','shauncie',-9,-4],
 ['kitchen','genfer',5,10],['hospital','genfer',-7,-2],
 ['missions','jermole',4,9],['office','slipstream',-4,1]
].map(([room,look,left,right],i)=>{
 const rm=roomOf(room),t=people55.create(look);
 addRoot(t.root);t.root.s=[1.03,1.03,1.03];t.root.vis=false;
 return {rm,t,left,right,phase:i*2.17}
});
function stepBaseStaff(dt,near){
 for(const a of baseStaff){
  const {rm,t,left,right}=a;
  t.root.vis=near&&dist2(P.x,P.z,rm.cx,rm.cz)<85;
  if(!t.root.vis)continue;
  // Walk between workstations and turn to the counter during each pause.
  const travel=(right-left)/1.13,half=travel+2.8;
  a.phase=(a.phase+dt)%(half*2);
  const dir=a.phase<half?1:-1,u=a.phase%half,k=Math.min(1,u/travel);
  const stride=Math.min(1,u*4,Math.max(0,(travel-u)*4));
  t.root.p=[rm.cx+lerp(left,right,dir>0?k:1-k),rm.y+.2,rm.cz+(rm.tower?-5:-4)+.62*Math.sin(k*Math.PI)];
  const yaw=u<travel?Math.atan2(dir,.36*Math.cos(k*Math.PI)):.08*Math.sin(time);
  t.root.r[1]=angLerp(t.root.r[1],yaw,Math.min(1,dt*6));
  const sw=stride*Math.sin(u*5.9)*.46;
  t.legL.r[0]=sw;t.legR.r[0]=-sw;t.armL.r[0]=-sw*.8;
  t.armR.r[0]=sw*.8-(1-stride)*(.61+.23*Math.sin(time*3+a.phase))
 }
}
function stepCrew(dt){const near=dist2(P.x,P.z,HQ[0],HQ[1])<320&&!SPACE.on;stepBaseStaff(dt,near);for(const c of CREW){c.root.vis=near;if(!near)continue;const t=c.t,d=dist2(P.x,P.z,c.x,c.z);
 for(const part of c.root.kids)part.noShadow=d>26;
 const face=d<14?Math.atan2(P.x-c.x,P.z-c.z):c.homeYaw;c.root.r[1]=angLerp(c.root.r[1],face,Math.min(1,dt*4));
 const ph=time+c.x;t.armL.r[0]=Math.sin(ph*1.3)*.15;t.armR.r[0]=Math.sin(ph*1.1)*.15;t.legL.r[0]=t.legR.r[0]=0;t.head.r[0]=0;t.head.r[2]=0;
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
// side list names five 'level 2' missions that were never built; skip anything with no mission and no done check
const storyOK=s=>MISSIONS.some(x=>x.id===s.id)||typeof s.done==='function';
function storyRow(s,i,next){const m=MISSIONS.find(x=>x.id===s.id);if(!m&&typeof s.done!=='function')return'';const name=m?m.name:s.name,done=m?!!S.mdone[m.id]:s.done();
 return`<div class="mi ${done?'done':''} ${next?'next':''}"><span class="num">${i}</span><span><b>${done?'✓ ':''}${name}</b><small>${done?'Done':next?'Up next!':m?NAMES[m.form]+' mission':''}</small></span>${(m||s.go)&&!done?`<button data-sgo="${s.id}">Guide me</button>`:''}</div>`}
function jermole(c){const nextI=STORY.findIndex(s=>{const m=MISSIONS.find(x=>x.id===s.id);return m?!S.mdone[m.id]:typeof s.done==='function'&&!s.done()});
 crewPanel(c,pick(c.lines)+' '+pick(c.jokes),`<h3 class="fh">Main story</h3><div class="mlist">${STORY.map((s,i)=>storyRow(s,i+1,i===nextI)).join('')}</div><h3 class="fh">Side stories</h3><div class="mlist">${SIDE.filter(storyOK).map((s,i)=>storyRow(s,i+1,false)).join('')}</div>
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
// ---------- zoo animals v2: built to ChatGPT's approved character sheet and its animation bible ----------
// each rig is built in meters (root scaled by ZSC to game units); angles are degrees; clips use 5 keys at 0/25/50/75/100%
const ZD=Math.PI/180,ZSC=1.5,ZCYN=0x00DFFF,ZHSG=0x294A64;
// ----- shape library for the animal pass 2 (ChatGPT review: sculpted, tapered, curved shapes instead of boxes) -----
// triangle with outward normals (the renderer fixes winding from the normals)
const gtri=(p,n,A,B,C,NA,NB,NC)=>pushT(p,n,[A,B,C],[NA,NB,NC]);
const gnorm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
// curved armor shell / tapered body: a loft of rounded-square sections along z. o: e (squareness), p (end roundness),
// tf/tb width at the front/back, hf/hb height at the front/back, yf/yb center shift at the front/back (wedge snouts, sloped backs)
function zarm(W,H,L,o){o=o||{};const e=o.e||3,pw=o.p||3.2,N=o.m||12,secs=[];
 for(let i=0;i<=N;i++){const t=-1+2*i/N,f=Math.max(.08,Math.pow(Math.max(0,1-Math.pow(Math.abs(t),pw)),1/pw)),a=Math.abs(t),fr=t>0;
  const kw=1+((fr?(o.tf==null?1:o.tf):(o.tb==null?1:o.tb))-1)*a,kh=1+((fr?(o.hf==null?1:o.hf):(o.hb==null?1:o.hb))-1)*a,dy=(fr?(o.yf||0):(o.yb||0))*a;
  secs.push([t*L/2,0,dy*H/2,W/2*f*kw,H/2*f*kh,e])}return zloft(secs,N+1,o.n||20)}
// a flat plate cut to any outline (array of [x,y], counter-clockwise), depth along z, with a rounded bevel on both faces
function zplate(pts,depth,bev){const p=[],n=[],N=pts.length,d=depth/2,b=Math.min(bev==null?d*.6:bev,d*.9);
 const nr=pts.map((q,i)=>{const a=pts[(i+N-1)%N],c=pts[(i+1)%N],ex=c[0]-a[0],ey=c[1]-a[1],l=Math.hypot(ex,ey)||1;return[ey/l,-ex/l]});
 let cx=0,cy=0;pts.forEach(q=>{cx+=q[0]/N;cy+=q[1]/N});
 const ring=(z,s)=>pts.map((q,i)=>[q[0]-nr[i][0]*s,q[1]-nr[i][1]*s,z]);
 const R=[ring(-d,b),ring(-d+b*.7,b*.05),ring(d-b*.7,b*.05),ring(d,b)],NR=[i=>gnorm([nr[i][0]*.55,nr[i][1]*.55,-.85]),i=>[nr[i][0],nr[i][1],0],i=>[nr[i][0],nr[i][1],0],i=>gnorm([nr[i][0]*.55,nr[i][1]*.55,.85])];
 for(let k=0;k<3;k++)for(let i=0;i<N;i++){const j=(i+1)%N;gtri(p,n,R[k][i],R[k][j],R[k+1][j],NR[k](i),NR[k](j),NR[k+1](j));gtri(p,n,R[k][i],R[k+1][j],R[k+1][i],NR[k](i),NR[k+1](j),NR[k+1](i))}
 const F=[cx,cy,d],B=[cx,cy,-d],nf=[0,0,1],nb=[0,0,-1];for(let i=0;i<N;i++){const j=(i+1)%N;gtri(p,n,F,R[3][i],R[3][j],nf,nf,nf);gtri(p,n,B,R[0][j],R[0][i],nb,nb,nb)}
 let mx=0,my=0;pts.forEach(q=>{mx=Math.max(mx,Math.abs(q[0]));my=Math.max(my,Math.abs(q[1]))});return{p,n,half:[mx,my,d]}}
// outlines (x across, y up), sized w x h
const OSHIELD=(w,h,k)=>{const o=[],n=10;k=k==null?.62:k;for(let i=0;i<=n;i++){const a=Math.PI*i/n;o.push([Math.cos(a)*w/2,h/2-(1-Math.sin(a))*h*(1-k)*.5])}
 o.push([-w/2*.82,-h*.12],[-w*.22,-h*.42],[0,-h/2],[w*.22,-h*.42],[w/2*.82,-h*.12]);return o.reverse()};
const OFEATHER=(w,l)=>{const o=[[-w/2,0],[w/2,0],[w/2*.9,-l*.7]];for(let i=1;i<6;i++){const a=Math.PI*i/6;o.push([Math.cos(a)*w/2*.9,-l*.7-Math.sin(a)*l*.3])}o.push([-w/2*.9,-l*.7]);return o};
const OFIN=(b,h,sw)=>[[-b/2,0],[b/2,0],[b/2*.2+sw*.5,h*.55],[sw,h],[sw-b*.18,h*.96],[-b/2+sw*.35,h*.45]];
const OROUND=(w,h,n)=>{const o=[];n=n||16;for(let i=0;i<n;i++){const a=2*Math.PI*i/n;o.push([Math.cos(a)*w/2,Math.sin(a)*h/2])}return o};
const OPOLY=(r,k,seed)=>{const o=[];for(let i=0;i<k;i++){const a=2*Math.PI*i/k,j=.78+.22*Math.abs(Math.sin(seed*12.9898+i*78.233));o.push([Math.cos(a)*r*j,Math.sin(a)*r*j])}return o};
// smooth limb: tapered tube with ball ends (no visible joint gaps)
function zcap(g,hex,a,b,r0,r1,gl){zseg(g,col(hex,gl||0),a,b,r0,r1);ze(g,hex,a,[r0*2,r0*2,r0*2],0,gl,SPHM);ze(g,hex,b,[r1*2,r1*2,r1*2],0,gl,SPHM)}
// recessed energy joint facing along x (side s): dark outer ring, colored housing, cyan core with a bright center
function zjoint(g,pos,s,d,C,hous){const x=pos[0];rdk(g,0x101a2c,[x,pos[1],pos[2]],d*1.08,.05);rdk(g,hous==null?0x1655C9:hous,[x+s*.02,pos[1],pos[2]],d*.86,.05);
 g.add(zbandP(d*.3,d*.3,2,-Math.PI,Math.PI,.012,0),col(C,1),[x+s*.047,pos[1],pos[2]],O3,[0,Math.PI/2,0]);rdk(g,C,[x+s*.04,pos[1],pos[2]],d*.42,.02,1);rdk(g,0xB6FAFF,[x+s*.05,pos[1],pos[2]],d*.16,.012,1)}

const zq=(g,hex,pos,s,rd,rot,gl)=>g.add(RB(s[0],s[1],s[2],Math.min(s[0],s[1],s[2])*(rd==null?.42:rd)),col(hex,gl||0),pos,O3,rot||Z3);
// Cache the zoo detail levels once. Other model families keep their primitives.
const zooSpheres=new Map([[SPH,sphP(28,18)],[SPHM,sphP(18,12)],[SPHL,sphP(12,8)]]);
function ze(g,hex,pos,s,rot,gl,pr=SPHM){
 const mesh=GBDEF===ZPL && zooSpheres.get(pr)||pr;
 return g.add(mesh,col(hex,gl||0),pos,[s[0]/2,s[1]/2,s[2]/2],rot||Z3)
}
const zbeanF=t=>Math.pow(Math.max(0,1-Math.pow(Math.abs(t),2.6)),1/2.6);
// Sample the analytic superellipse densely near its rounded poles.
function zbean(W,H,L,o={}){
 const rows=[],m=Math.max(24,o.m||0);
 for(let i=0;i<=m;i++){
  const t=Math.sin(Math.PI*(i/m-.5)),[w,h]=zbeanS(W,H,t,o);
  rows.push([t*L/2,0,(o.dy||0)*t,w,h,o.e||2.5])
 }
 return loftP(rows,Math.max(36,o.n||0),true)
}
// cross-section half sizes of a bean at t in [-1,1]
const zbeanS=(W,H,t,o)=>{o=o||{};const f=Math.max(.07,zbeanF(t)),k=1+(((t>0?o.tf:o.tb)||1)-1)*Math.abs(t);return[W/2*f*k,H/2*f*k]};
// a painted band hugging a superellipse cross-section (w,h half sizes) from angle a0 to a1, tapered at both ends
function zbandP(w,h,e,a0,a1,hw,sl,mn,wv){mn=mn==null?.18:mn;wv=wv||0;const p=[],n=[],ex=2/e,K=14,pt=a=>{const c=Math.cos(a),s=Math.sin(a),x=Math.sign(c)*Math.pow(Math.abs(c),ex)*w,y=Math.sign(s)*Math.pow(Math.abs(s),ex)*h,nx=x/(w*w),ny=y/(h*h),l=Math.hypot(nx,ny)||1;return[x,y,nx/l,ny/l]};
 for(let i=0;i<K;i++){const A=pt(a0+(a1-a0)*i/K),B=pt(a0+(a1-a0)*(i+1)/K),za=hw*Math.max(mn,Math.pow(Math.sin(Math.PI*i/K),.45)),zb=hw*Math.max(mn,Math.pow(Math.sin(Math.PI*(i+1)/K),.45)),wa=wv*Math.sin(i/K*Math.PI*2),wb=wv*Math.sin((i+1)/K*Math.PI*2);
  const P1=[A[0],A[1],sl*A[1]+wa-za],P2=[A[0],A[1],sl*A[1]+wa+za],P3=[B[0],B[1],sl*B[1]+wb+zb],P4=[B[0],B[1],sl*B[1]+wb-zb],NA=[A[2],A[3],0],NB=[B[2],B[3],0];
  pushT(p,n,[P1,P2,P3],[NA,NA,NB]);pushT(p,n,[P1,P3,P4],[NA,NB,NB]);pushT(p,n,[P3,P2,P1],[NB,NA,NA]);pushT(p,n,[P4,P3,P1],[NB,NB,NA])}
 return{p,n,half:[w,h,hw]}}
// stripe around a bean body at t (fraction of half length), covering angles a0..a1
function zstripe(g,hex,W,H,L,t,a0,a1,hw,sl,bo,pos,rot,wv){const[w,h]=zbeanS(W,H,t,bo);g.add(zbandP(w*1.03,h*1.03,(bo&&bo.e)||2.5,a0,a1,hw,sl||0,.55,wv==null?.035:wv),col(hex),pos?[pos[0],pos[1],pos[2]+t*L/2]:[0,0,t*L/2],O3,rot||Z3)}
// ring band around a leg-like rounded box (cross-section w x l) at height y
function zring(g,hex,w,l,y,hw,gl,a0,a1){g.add(zbandP(w/2*1.06,l/2*1.06,2.6,a0==null?-Math.PI:a0,a1==null?Math.PI:a1,hw,0),col(hex,gl||0),[0,y,0],O3,[Math.PI/2,0,0])}
// a spot patch on the outside of a bean body at t, angle a
function zspot(g,hex,W,H,L,t,a,s,bo){const[w,h]=zbeanS(W,H,t,bo),c=Math.cos(a),sn=Math.sin(a),ex=2/2.5,x=Math.sign(c)*Math.pow(Math.abs(c),ex)*w,y=Math.sign(sn)*Math.pow(Math.abs(sn),ex)*h,nx=x/(w*w),ny=y/(h*h),l=Math.hypot(nx,ny)||1;
 ze(g,hex,[x,y,t*L/2],[s,s*.82,.035],[-Math.asin(ny/l),Math.atan2(nx/l,0),0])}
// z of a bean's front surface at (x,y)
function zbeanZ(W,H,L,x,y){let lo=0,hi=1;for(let i=0;i<20;i++){const t=(lo+hi)/2,[w,h]=zbeanS(W,H,t),q=Math.pow(Math.abs(x)/w,2.5)+Math.pow(Math.abs(y)/h,2.5);if(q<1)lo=t;else hi=t}return lo*L/2}
// eyes: big glossy black ovals with white highlights, both in one mesh
function zeyes(g,dx,size,yaw=.52){
 const [w,h,d]=size.map(v=>1.13*v);
 for(const side of [-1,1]){
  ze(g,0x090B10,[side*dx,0,0],[w,h,d],[0,side*yaw,0],0,SPH);
  // Paint the highlight on the tilted ellipsoid. A separate sphere can
  // stick out past the black silhouette when seen from the front.
  const p=[],n=[];
  function spot(r,a){
   const x=side*.17+.29*r*Math.cos(a),y=.39+.29*r*Math.sin(a),z=Math.sqrt(1-x*x-y*y);
   p.push(x*w*.509,y*h*.509,z*d*.509);
   const len=Math.hypot(x/w,y/h,z/d);
   n.push(x/w/len,y/h/len,z/d/len)
  }
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=a+Math.PI/8;
   spot(0,0);spot(.5,a);spot(.5,b);
   spot(.5,a);spot(1,a);spot(1,b);
   spot(.5,a);spot(1,b);spot(.5,b)
  }
  g.add({p,n},col(0xffffff,1),[side*dx,0,0],O3,[0,side*yaw,0]);
 }
}
// tail segment chain meshes, each along local -z
function ztailM(q){const segs=q.tail,out=[];segs.forEach((sg,i)=>{const nx=segs[i+1],last=i===segs.length-1;out.push(build(g=>{zcap(g,sg[2]||q.tc||q.c,[0,0,0],[0,0,-sg[1]],sg[0]/2,(nx?nx[0]:sg[0]*.8)/2);
  if(last&&q.tuft)ze(g,q.tuft[3],[0,0,-sg[1]-q.tuft[2]*.3],q.tuft);if(q.xt)q.xt(g,i,sg)}))});return out}

// generic four-legged toy animal from a part list (sizes in meters, w x h x l)
function zQuad(q){const HS=q.hs||1.2,LW=q.lw||1.15;if(!q.exactSize&&!q._sc){q._sc=1;q.hd=q.hd.map(v=>v*HS);for(const k of ['ul','ulH','ll','llH'])if(q[k])q[k]=[q[k][0]*LW,q[k][1],q[k][2]*LW];for(const k of ['pw','pwH'])if(q[k])q[k]=[q[k][0]*1.22,q[k][1],q[k][2]*1.1,q[k][3]];if(q.mz)q.mz=[q.mz[0]*1.12,q.mz[1]*1.12,q.mz[2]*1.12,q.mz[3]]}
 const[W,Hb,Lb]=q.b,uF=q.ul,uH=q.ulH||q.ul,lF=q.ll,lH=q.llH||q.ll,pF=q.pw,pH=q.pwH||q.pw;
 const hF=uF[1]+lF[1]+pF[1],hH=uH[1]+lH[1]+pH[1],hipY=Math.max(hF,hH),cy=hipY+.22*Hb,T={},L={cy,vr:0,td:q.td||[0,.1,.2,.3,.4],tm:q.tm||[1,1,1,1,1],H:Hb,Lb};
 T.body=build(g=>{g.add(zbean(W,Hb,Lb,q.bo),col(q.c),Z3,O3,Z3);if(q.bel)ze(g,q.bel[3],[0,-Hb*.5+q.bel[1]*.5+.03,.03],q.bel,0,0,SPH);if(q.xb)q.xb(g,q)});
 const legM=(u,l,p,hind)=>q.legM?q.legM(q,u,l,p,hind):[build(g=>{zq(g,q.lc||q.c,[0,-u[1]/2+.05,0],[u[0],u[1]+.1,u[2]],.45);if(q.xul)q.xul(g,u,hind)}),
  build(g=>{ze(g,q.lc||q.c,[0,.01,0],[Math.max(l[0],u[0]*.9),Math.max(l[0],u[0]*.9)*1.05,Math.max(l[2],u[2]*.9)],0,0,SPHM);zq(g,q.lc||q.c,[0,-l[1]/2+.02,0],[l[0],l[1]+.05,l[2]],.45);zq(g,p[3]||q.c,[0,-l[1]-p[1]/2+.03,p[2]*.16],[p[0],p[1],p[2]],.45);
  if(!q.noToes)for(let i=-1;i<=1;i++)ze(g,q.toe||p[3]||q.c,[i*p[0]*.3,-l[1]-p[1]*.62,p[2]*.16+p[2]*.42],[p[0]*.3,p[1]*.62,p[2]*.3]);if(q.xll)q.xll(g,l,p,hind)})];
 [T.uF,T.lF]=legM(uF,lF,pF,0);[T.uH,T.lH]=legM(uH,lH,pH,1);
 L.hips=[[1,1],[-1,1],[1,-1],[-1,-1]].map(([sx,sz])=>{const h=sz<0,u=h?uH:uF,dy=hipY-(h?hH:hF);return{p:[sx*.36*W,-.22*Hb-dy,sz*.32*Lb],r:[0,0,0],u:h?'uH':'uF',l:h?'lH':'lF',kl:u[1],kr:[0,0,0]}});
 if(q.hips)q.hips(L.hips);
 // neck and head
 const[hw,hh,hl]=q.hd;
 if(q.neckF)q.neckF(T,L,q);else{const nr=[0,.24*Hb,.36*Lb],hc=[0,q.hc[0],q.hc[1]],d=[0,hc[1]-nr[1],hc[2]-nr[2]],dl=Math.hypot(d[1],d[2]);
  T.neck=build(g=>{zq(g,q.c,[0,d[1]*.42,d[2]*.42],[q.nk[0],q.nk[1],Math.max(q.nk[2],dl*.95)],.45,[-Math.asin(d[1]/dl),0,0]);if(q.xn)q.xn(g,d)});
  L.neck=[{p:nr,r:[0,0,0],m:'neck'}];L.head={p:d,r:[0,0,0]}}
 T.head=build(g=>{g.add(zbean(hw,hh,hl,q.ho||{m:12,n:18}),col(q.hcol||q.c),Z3,O3,Z3);
  if(q.mz){ze(g,q.mz[3],[0,-hh*.2,hl*.36],q.mz,0,0,SPH);if(!q.noSmile)g.add(zbandP(q.mz[0]*.26,q.mz[1]*.2,2,Math.PI*1.18,Math.PI*1.82,.009,0,.4),col(0x3a2320),[0,-hh*.2-q.mz[1]*.12,hl*.36+q.mz[2]*.47],O3,Z3)}if(q.nose)ze(g,q.nose[3],[0,-hh*.2+q.mz[1]*.32,hl*.36+q.mz[2]*.4],q.nose);if(q.jaw&&q.mz)ze(g,0x633442,[0,-hh*.27,hl*.3],[q.mz[0]*.7,.06,q.mz[2]*.8]);if(q.xh)q.xh(g,q)});
 {const es=(q.eye||[hw*.17,hh*.21,.06]).map((v,i)=>i<2?v*1.3:v),ex=q.eyeX||hw*.25,ey=hh*.14;L.eyes=q.eyeP||[0,ey,zbeanZ(hw,hh,hl,ex,ey)-es[2]*.2];T.eyes=build(g=>zeyes(g,ex,es))}
 if(q.jaw){L.jaw={p:q.jawP||[0,-hh*.3,hl*.12]};T.jaw=build(g=>{zq(g,q.jaw[3],[0,-q.jaw[1]*.35,q.jaw[2]*.48],q.jaw,.45);if(q.xj)q.xj(g,q)})}
 if(q.ear){const ep=q.earP||[hw*.34,hh*.38,-hl*.1];L.ears=[1,-1].map(s=>({p:[s*ep[0],ep[1],ep[2]],r:[0,0,-s*(q.earOut==null?15:q.earOut)*ZD]}));
  [T.earL,T.earR]=[1,-1].map(s=>build(g=>{ze(g,q.earC||q.c,[0,q.ear[1]*.4,0],q.ear);if(q.earIn)ze(g,q.earIn[3],[0,q.ear[1]*.4,q.ear[2]*.3],q.earIn);if(q.xe)q.xe(g,s)}))}
 if(q.tail){const tm=ztailM(q);tm.forEach((m,i)=>T['t'+i]=m);L.tail={p:q.tailP||[0,.18*Hb,-.46*Lb],segs:q.tail.map((s,i)=>({len:s[1],r:[(q.tr0?q.tr0[i]:0)*ZD,0,0]}))}}
 if(!q.noSkin){T.skin=zQuadSkin(q,uF,lF,pF,uH,lH,pH);T.skinCovers={legs:1,tail:!!q.tail}}
 if(q.post)q.post(T,L,q);return{T,L}}

// ----- species, from the sheet and the build bible -----
const ZSP={};
// Sample a ribbon along the surface. Each vertex shares its host ring's
// centre for skin weights, so the stripe follows the same bend.
function catRibbon(g,hex,steps,point){
 const p=[],n=[],anchors=[];
 function vertex([v,nm,center]){
  p.push(...v);n.push(...nm);
  if(center)anchors.push(...center)
 }
 let a=point(0,-1),b=point(0,1);
 for(let i=1;i<=steps;i++){
  const c=point(i/steps,-1),d=point(i/steps,1);
  vertex(a);vertex(b);vertex(c);vertex(c);vertex(b);vertex(d);
  a=c;b=d
 }
 if(anchors.length)g._anch=anchors;
 g.add({p,n},col(hex,hex===ZCYN?1:0),Z3,O3,Z3)
}
const CAT_INK=0x2B2324;
// idx, width and tilt are in ring intervals, including four cap rings.
function catBand(g,rings,seg,idx,a0,a1,width,tilt=0,taper=true,hex=CAT_INK){
 // Subdivide across wide bands as well, particularly at the tail curl.
 const slices=width>3?10:width>.65?3:2;
 const steps=taper?Math.max(seg,Math.ceil((a1-a0)*seg/Math.PI)):seg;
 for(let b=0;b<slices;b++)catRibbon(g,hex,steps,(t,edge)=>{
  const s=(2*b+1+edge)/slices-1;
  const a=(a0+(a1-a0)*t)/(2*Math.PI),u=(a-Math.floor(a))*seg,j=Math.floor(u);
  const v=idx+tilt*(t-.5)+s*width*(taper?Math.sin(t*Math.PI)**.58:1),i=Math.floor(v);
  const mix=(x,y,f)=>x.map((k,l)=>k+(y[l]-k)*f);
  function sample(key){
   const at=r=>mix(r[key][j],r[key][j+1],u-j);
   return mix(at(rings[i]),at(rings[i+1]),v-i)
  }
  const normal=sample('nm'),pos=sample('pt');
  return [pos.map((x,k)=>x+.006*normal[k]),normal,mix(rings[i].c,rings[i+1].c,v-i)]
 })
}
// Side of a rounded bean at normalized height y and longitudinal position z.
function catSurface(size,s,y,z,e=2.2){
 const [W,H,L]=size,t=z*2/L,[w,h]=zbeanS(W,H,t);
 const x=w*Math.max(0,1-Math.abs(y/h)**e)**(1/e);
 const nx=s*(x/w)**(e-1),ny=Math.sign(y)*Math.abs(y/h)**(e-1),nz=Math.sign(t)*Math.abs(t)**1.6;
 return [[s*(x+.006),y,z],[nx,ny,nz]]
}
function catBelly(g,q){
 const [W,H,L]=q.b;
 for(let j=0;j<8;j++)catRibbon(g,q.toe,20,(t,s)=>{
  const z=(t-.5)*L*.89,[w,h]=zbeanS(W,H,z*2/L);
  const a=-Math.PI/2+((j+.5+s*.5)/4-1)*1.218;
  const pw=x=>Math.sign(x)*Math.abs(x)**(2/(q.bo?.e||2.5));
  return [[(w+.006)*pw(Math.cos(a)),(h+.006)*pw(Math.sin(a)),z],[Math.cos(a),Math.sin(a),z]]
 })
}
function tigerBody(g,q){
 catBelly(g,q);
 for(const side of [-1,1])catRibbon(g,CAT_INK,16,(t,edge)=>
  catSurface(q.b,side,.154-.281*t,.102+.008*t+edge*.039*Math.sin(Math.PI*t)**.52));
 for(let i=0;i<4;i++){
  const center=q.b[2]*(-.357+.164*i);
  catRibbon(g,CAT_INK,32,(t,s)=>{
   const a=-.04+t*(Math.PI+.08),f=Math.sin(t*Math.PI);
   const z=center+.025*Math.sin(t*6.28+i)+s*.092*f**.71;
   const [w,h]=zbeanS(q.b[0],q.b[1],2*z/q.b[2]);
   const pw=x=>Math.sign(x)*Math.abs(x)**(2/2.2),c=Math.cos(a),b=Math.sin(a);
   const y=(h+.006)*pw(b)-(.051+i%2*.035)*(1-f)**4;
   return [[(w+.006)*pw(c),y,z],[c,b,z]]
  })
 }
}
// Use the same head scale for the face, its paint and the mobile features.
function catPart(scale,draw){
 return build(g=>{
  draw(g);
  for(let i=0;i<g.a.length;i+=FL){
   g.a[i]*=scale;g.a[i+1]*=scale;g.a[i+2]*=scale
  }
 })
}
function catFace(T,L,q){
 const {tiger,toe,faceScale=1}=q,[w,h,d]=q.hd,scale=1.25*faceScale;
 T.head=catPart(scale,g=>{
  g.add(zbean(w,h,d,{e:2.1,m:17,n:24}),col(q.c),Z3,O3,Z3);
  if(!tiger)lionMane(g,q.mane);
  else for(let i=0;i<3;i++)catRibbon(g,CAT_INK,14,(t,s)=>{
   const x=(t-.5)*(.31-i*.026),z=.041+i*.08+.019*Math.sin(Math.PI*t)*(1+s);
   const [rx,ry]=zbeanS(w,h,z*2/d);
   return [[x,.007+ry*(1-Math.abs(x/rx)**2.1)**(1/2.1),z],[x,1,z]]
  });
  for(const s of [-1,1]){
   catRibbon(g,0x51262A,14,(t,edge)=>{
    const a=t*2.18-.692,b=-.448+.053*edge+.494*t**5+.16*(1-t)**4;
    const x=Math.sin(a)*Math.cos(b),y=Math.sin(b),z=Math.cos(a)*Math.cos(b);
    return [[s*(.087+.144*x),-.113+.124*y,.295+.134*z],[s*x,y,z]]
   });
   if(tiger){
    // White fur sweeps up the side of the cheek behind the ink.
    for(let row=0;row<7;row++)catRibbon(g,toe,16,(t,e)=>{
     const u=(row+.5+e*.5)/7;
     const z=-.222+.478*t-.053*Math.sin(Math.PI*u)*(1-t);
     const top=.069-.155*Math.sin(t*2.95);
     const y=top-u*(top+.097+.149*Math.sin(Math.PI*t));
     return catSurface(q.hd,s,y,z,2.1)
    });
    for(let j=0;j<2;j++)catRibbon(g,CAT_INK,14,(t,edge)=>{
     const z=-.162+j*.128+.206*t**3+edge*(.063-.032*j)*Math.sin(Math.PI*t)**.65;
     return catSurface(q.hd,s,.144-t*(.212-.051*j),z,2.1)
    });
    g.add(zbean(.341,.264,.558,{m:12,n:16,e:2.05,tb:.52,dy:-.054}),col(toe),[s*.169,-.108,.058],O3,[.15,s*.07,0]);
    ze(g,toe,[s*.219,.069,.231],[.191,.211,.096],[0,s*.64,0])
   }
   ze(g,toe,[s*.086,-.113,.295],[.284,.242,.263],0,0,SPH)
  }
  g.add(zloft([[-.049,0,0,.055,.037],[-.012,0,0,.079,.05],[.028,0,-.01,.054,.04],[.051,0,-.024,.012,.013]],7,14),col(0x392027),[0,-.023,.414],O3,[.52,0,0])
 });
 L.eyes=[0,.086*faceScale,(tiger ? .311 : .266)*faceScale];
 T.eyes=catPart(scale,g=>zeyes(g,.227,[.103,.132,.078],.68));
 L.jaw.p=[0,-.228*faceScale,.228*faceScale];
 T.jaw=catPart(scale,g=>ze(g,toe,[0,-.022,.081],[.343,.165,.296]))
}
// The cats share a crouched hind leg and a broad, rounded paw.
function catSkin(g,B,q){
 const fur=col(q.c),tiger=q.tiger,paw=q.pawScale||1;
 const toe=loftP([[0,0,0,.05,.1],[.01,0,0,.07,.125],[.035,0,0,.078,.139],
     [.08,0,0,.081,.142],[.122,0,0,.08,.138],[.162,0,0,.074,.127],
     [.191,0,0,.061,.102],[.211,0,0,.041,.071],[.224,0,0,.018,.032],[.226,0,0,0,0]],20);
 for(let i=0;i<4;i++){
  const start=g.a.length,hip='hip'+i,knee='knee'+i,hind=i>=2,h=B.at(hip),k=B.at(knee);
  const z=hind?-.168:.037,shin=q.ll[1];
  const top=[h[0]*.84,h[1]+.211,h[2]],foot=B.pt(knee,[0,-shin-.064,z]);
  g.bones=['body',hip,knee];
  const profile=hind?[[.214,.23],[.235,.255],[.165,.178],[.154,.159]]:[[.166,.19],[.173,.203],[.14,.15],[.15,.15]];
  if(q.legScale)profile.forEach((r,j)=>{
   const scale=q.legScale[j];
   r[0]*=scale;r[1]*=scale
  });
  ztube(g,fur,[top,h,[k[0],k[1]+.055,k[2]-(hind?.075:0)],foot],profile,{seg:24,sub:4,paint:(rings,seg)=>{
    const a=h[0]>0?0:Math.PI;
    const band=(y,len,w,tilt)=>catBand(g,rings,seg,y,a-len,a+len,w,tilt);
    if(tiger){
     band(hind?7:7.2,1.18,.632,hind?.6:-2.45);
     band(hind?11.15:10.52,1.36,.61,-.55);
     band(13.85,hind?1.65:.93,.48,.32)
    }
    if(hind)catBand(g,rings,seg,8.68,a-.435,a+.435,.42,a===0?-.39:.39,false,ZCYN)
   }});
  B.seam(g,start,hip,.041);
  g.bones=null;
  g.local(knee,t=>{
   // The lion's tapered leg cap ends inside the wider white pad.
   if(tiger)ze(t,q.toe,[0,-shin-.064,z+.061],[.393,.235,.392],0,0,SPHM);
   else ze(t,q.toe,[0,-shin-.065,z+.06],[.438,.246,.438],0,0,SPH);
   for(let j=-1;j<=1;j++){
    const side=Math.abs(j);
    t.add(toe,
     col(q.toe),[j*.119*paw,-shin-q.pw[1],z+(.173-.019*side)*paw],[paw,paw,(1-.07*side)*paw],[-Math.PI/2,.1*j,0])
   }
  });
 }
 g.bones=['body','neck0','head'];
 ztube(g,fur,[[0,-.026,.45],B.pt('neck0',[0,-.098,.046]),B.pt('head',[0,-.05,-.075])],[.391,.339,.262],{seg:24,sub:5,paint:(rings,seg)=>{
  catBand(g,rings,seg,8.95,-2.54,-.6,5.1,0,false,q.toe);
  if(tiger){
   catBand(g,rings,seg,10.8,-.18,3.32,.54,0)
  }
 }});
 const end=q.tail.length-1,last='tail'+end,len=q.tail[end][1];
 g.bones=['body',...q.tail.map((_,i)=>'tail'+i)];
 ztube(g,fur,[[0,.182,-.35*q.b[2]],...q.tail.map((_,i)=>B.at('tail'+i)),B.pt(last,[0,0,-len])],
  tiger?[.09,.083,.077,.073,.073]:[.065,.061,.052,.045],{seg:20,sub:6,paint:(rings,seg)=>{
   if(tiger)for(let j=0;j<5;j++)catBand(g,rings,seg,11+j*3.7,0,Math.PI*2,1.02,0,false)
  }});
 g.bones=null;
 g.local(last,t=>{
  if(tiger)ze(t,CAT_INK,[0,0,-len],[.16,.16,.16],0,0,SPH);
  else ztube(t,col(q.mane[0]),[[0,0,-len+.128],[0,0,-len],[0,.052,-len-.229]],[.086,.196,.046],{seg:24,sub:4})
 })
}
function catPost(T,L,q){
 catFace(T,L,q);
 L.head.r[1]=q.tiger?-.19:-.21;
 L.ears.forEach(e=>{e.r[1]=Math.sign(e.p[0])*.895});
 // Replace the default leg and tail tubes so paint and geometry share rings.
 T.skin=(g,B)=>q.xskin(g,B,q);
 T.skinCovers.neck=1
}
// Two overlapping rings. The front curls around the cheeks and forward under the chin.
function lionMane(g,[dark,light]){
 const start=g.a.length;
 ze(g,dark,[0,-.065,-.19],[1.09,1.18,.855],0,0,SPH);
 const rolls=9,step=2*Math.PI/rolls;
 for(let i=0;i<rolls;i++){
  const a=i*step+Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  ze(g,light,[.435*c,.459*s-.045,.026+.072*s*s-.079*s],[.466,.503,.548],[.82*c,-.21*s,a-Math.PI/2],0,SPH);
  // Centre each darker roll behind the seam between two front rolls.
  const b=a+step/2,x=Math.cos(b),y=Math.sin(b);
  ze(g,dark,[.375*x,.411*y-.046,-.363+.044*y],[.483,.494,.552],[.61*x,0,b-Math.PI/2],0,SPH)
 }
 // Scale just the mane around its centre, behind the rigid golden face.
 const scale=.71;
 for(let v=start;v<g.a.length;v+=FL){
  g.a[v]*=scale;g.a[v+1]=g.a[v+1]*scale-.016;g.a[v+2]=g.a[v+2]*scale-.096;
 }
}
// Under the warm studio light, aim for #8B4A22 and #A9511F on the mane.
ZSP.lion={exactSize:true,legScale:[1.12,1.16,1.26,.93],pawScale:1.2,mane:[0x85635A,0xA06C5C],b:[.76,.714,1.773],toe:0xFFFCF5,c:0xFFD408,nk:[.47,.46,.48],hd:[.61,.56,.637],hc:[.453,1.095],
 jaw:[.24,.10,.21,0xFFF6E5],
 ul:[.31,.335,.36],ll:[.29,.19,.29],pw:[.32,.18,.34,0xFFF6E5],ear:[.231,.24,.143],earIn:[.135,.139,.068,0xEBA04B],earP:[.334,.153,.125],
 tail:[[.12,.613],[.1,.625]],tr0:[-59,35],tailP:[0,.217,-.816],xb:catBelly,xskin:catSkin,post:catPost};
ZSP.tiger={exactSize:true,tiger:true,faceScale:.782,b:[.725,.735,1.802],bo:{e:2.2},c:0xFFA00B,toe:0xFFFCF3,nk:[.52,.5,.54],hd:[.64,.585,.69],hc:[.448,1.019],
 jaw:[.24,.10,.21,0xFFFCF3],
 ul:[.31,.388,.36],ll:[.29,.264,.29],pw:[.32,.18,.34,0xFFFCF3],ear:[.192,.203,.122],earC:0x20161D,earIn:[.125,.141,.075,0xFFF1D9],earP:[.227,.125,-.085],
 tail:[[.15,.548],[.15,.467],[.15,.379]],tr0:[-54,10,62],tailP:[0,.19,-.825],td:[0,.15,.3],tm:[.32,.45,.48],
 xb:tigerBody,
 xskin:catSkin,post:catPost};
ZSP.elephant={b:[1.52,1.66,2.42],c:0x838BAB,hs:1.308,ho:{e:2.16,m:18,n:24},noSmile:1,toe:0xFFFAFA,noToes:1,bo:{tf:1.05},bel:[1.05,.54,1.56,0xA2A2BF],nk:[.88,.74,.65],hd:[1.14,1.21,1.04],hc:[.49,1.43],jaw:[.4,.12,.25,0xA2A2BF],jawP:[0,-.36,.22],
 ul:[.57,.52,.59],ll:[.53,.36,.55],pw:[.36,.28,.36,0x838BAB],eye:[.147,.185,.164],eyeX:.614,tail:[[.1,.635,0x777B9E],[.08,.59,0x777B9E]],tr0:[-30,-42],tuft:[.279,.298,.436,0x484565],
 xll:(g,l,p)=>{
  g.add(zloft([[-.25,0,-.03,.29,.3,2.3],[-.22,0,-.03,.34,.36,2.3],[-.1,0,-.02,.34,.35,2.3],[.03,0,0,.312,.32,2.3]],4,18),col(0x838BAB),[0,-l[1],0],O3,[-Math.PI/2,0,0]);
  for(let i=-1;i<=1;i++)ze(g,0xFFFAFA,[i*.224,-l[1]-p[1]*.505,.346-.112*Math.abs(i)],[.255,.225,.206],[0,i*.72,0]);
  g.add(zloft([[-.037,0,0,.319,.332,2],[.037,0,0,.319,.332,2]],2,24),col(ZCYN,1),[0,-l[1]+.058,0],O3,[Math.PI/2,0,0])},
 xb:(g,q)=>{for(const s of [-1,1]){
  const pts=[-1,0,1].map(i=>{const z=-0.59+i*0.17;
   return [s*zbeanS(q.b[0],q.b[1],2*z/q.b[2])[0],.05,z]});
  ztube(g,col(ZCYN,1),pts,[.036,.038,.036],{seg:8,sub:2})}},
 xh:g=>{for(const s of [-1,1]){
  ztube(g,col(0xFFF6E7),[[s*.50,-.24,.36],[s*.514,-.415,.53],[s*.476,-.57,.79],[s*.347,-.568,1.085]],[.157,.125,.088,.034],{seg:18,sub:4})}},
 xskin:(g,B,q)=>{
  g.bones=['body','neck0','head'];
  ztube(g,col(q.c),[B.pt('neck0',[0,-.14,-.22]),B.at('neck0'),B.at('head')],[.39,.36,.32],{seg:24,sub:3});
  g.bones=['head','trunk0','trunk1','trunk2','trunk3'];
  ztube(g,col(q.c),[B.pt('head',[0,.06,.32]),B.at('trunk0'),B.at('trunk1'),B.at('trunk2'),B.at('trunk3'),B.pt('trunk3',[0,-.19,0]),B.pt('trunk3',[0,-.285,-.081]),B.pt('trunk3',[0,-.25,-.20])],[.424,.365,.28,.23,.19,.166,.147,.129],{seg:28,sub:5,paint:(rings,seg)=>{
   // Bind each inlay to the same centreline as the bending trunk.
   for(const i of [8,18,22])catBand(g,rings,seg,i,.32,Math.PI-.32,.26,0,false,ZCYN)
  }});
  g.bones=null},
 post:(T,L,q)=>{T.skinCovers.neck=T.skinCovers.trunk=1; // ears pivot on their front edge and fan out; four-segment curled trunk
  L.ears=[1,-1].map(s=>({p:[s*.78,.134,-.148],r:[-7*ZD,0,0]}));
  const earW=1.11,earH=1.14;
  const rim=[[-.48,-.74],[-.31,-.78],[.08,-.66],[.4,-.43],[.58,-.15],[.63,.07],[.52,.37],[.34,.63],[.15,.75],[-.08,.74],[-.39,.61],[-.48,.44],[-.44,.13],[-.46,-.2],[-.55,-.55]].flatMap((p,i,a)=>{
   const next=a[(i+1)%a.length];
   return [.25,.75].map(t=>p.map((v,j)=>(v+(next[j]-v)*t)*(j?earH:earW)))});
  [T.earL,T.earR]=[1,-1].map(s=>build(g=>{g.add(zplate(rim,.21,.085),col(0x969AC3),[s*.06,-.105,-.405],O3,[0,Math.PI/2,0]);
   g.add(zplate(rim.map(([x,y])=>[x*.81,y*.82]),.045,.018),col(0x838BAB),[s*.167,-.105,-.405],O3,[0,Math.PI/2,0]);
   ztube(g,col(ZCYN,1),[[.19,.504],[.337,.32],[.407,.129],[.34,-.054],[.123,-.288],[-.25,-.507]].map(([x,y])=>[s*.192,earH*y-.105,-.405-earW*x]),[.028,.043,.046,.046,.043,.026],{seg:8,sub:3})}));
  const TS=[[.73,.47],[.56,.47],[.46,.42],[.36,.29]],CR=[-24,-4,18,109];
  L.trunk={p:[0,-.166,.569],segs:TS.map((s,i)=>({len:s[1],r:[(CR[i]-(CR[i-1]||0))*ZD,0,0]}))};
  TS.forEach((s,i)=>T['k'+i]=build(g=>{const nx=TS[i+1];zcap(g,i===3?0x777B9E:0x838BAB,[0,.0,0],[0,-s[1],0],s[0]/2,(nx?nx[0]:s[0]*.75)/2);
   if(i===1||i===2)g.add(zbandP(s[0]/2*1.08,s[0]/2*1.08,2,-Math.PI,Math.PI,.016,0),col(ZCYN,1),[0,-s[1]*.5,0],O3,[Math.PI/2,0,0]);if(i===3)ze(g,0x6c6f94,[0,-s[1]-.02,.01],[.13,.06,.13])}))}};
// Wrap irregular coat markings around a loft. Two rings keep the edges close
// to the surface even on the narrow end of the neck.
function giraffeSpot(g,section,angle,z,r,seed,rot=Z3){
 const p=[],n=[],radius=section(z)[0];
 function point(u,v){
  const a=angle+u/radius,[w,h,cx=0,cy=0,exponent=.8]=section(z+v),c=Math.cos(a),s=Math.sin(a);
  const power=x=>Math.sign(x)*Math.pow(Math.abs(x),exponent);
  const slope=(section(z+v+.005)[0]-section(z+v-.005)[0])/.01;
  return [[cx+(w+.009)*power(c),cy+(h+.009)*power(s),z+v],[c,s,-slope]]
 }
 const tri=(a,b,c)=>pushT(p,n,[a[0],b[0],c[0]],[a[1],b[1],c[1]]);
 const center=point(0,0),inner=[],outer=[];
 for(let i=0;i<7;i++){
  const a=i*2*Math.PI/7+seed*1.7,d=r*(.92+.11*Math.sin(3*a+seed)+.065*Math.cos(2*a-seed));
  const u=d*Math.cos(a),v=d*Math.sin(a);
  inner.push(point(u*.52,v*.52));outer.push(point(u,v))
 }
 for(let i=0;i<7;i++){
  const j=(i+1)%7;
  tri(center,inner[i],inner[j]);tri(inner[i],outer[i],outer[j]);tri(inner[i],outer[j],inner[j])
 }
 g.add({p,n},col(0xB8692B),Z3,O3,rot)
}
ZSP.giraffe={
 noToes:1,noSmile:true,exactSize:true,b:[1.115,1.155,1.84],bo:{e:2.25,tb:1.075},c:0xFFCF52,hd:[.737,.70,.85],mz:[.522,.394,.72,0xFFE7B2],
 ul:[.345,.70,.36],ll:[.285,.60,.30],pw:[.37,.21,.39,0x49271F],
 ear:[.242,.43,.17],earIn:[.177,.317,.133,0xC76634],earP:[.244,.163,-.164],earOut:70,
 eye:[.128,.15,.148],eyeX:.325,eyeP:[0,.078,.20],jaw:[.24,.075,.19,0xFFE7B2],jawP:[0,-.212,.28],
 tail:[[.117,.61],[.10,.57]],tr0:[-33,-38],tuft:[.31,.28,.47,0x49271F],
 xb:(g,q)=>{
  // Match the painted spots to the barrel's superellipse.
  const [W,H,L]=q.b,section=z=>[...zbeanS(W,H,2*z/L,q.bo),0,0,2/q.bo.e];
  for(const s of [-1,1]){
   for(let row=0;row<=1;row++)for(let i=0;i<3;i++){
    const z=(i-(row?1:.74))*.37+.018*Math.sin(i+row);
    giraffeSpot(g,section,(s<0?Math.PI:0)+s*row*.84+.075*Math.cos(i*4+row),z,.172+.012*Math.sin(i+row),i+row*5)
   }
   zq(g,ZCYN,[s*(section(-.34)[0]-.002),.115,-.34],[.063,.14,.38],.4,0,1)
  }
 },
 // Continuous upper leg, knee, ankle and flared hoof. Colour boundaries
 // split the draw data only after the entire profile has smooth normals.
 skinLeg:(g,B,q,i,u,l,p)=>{
  const hp=B.at('hip'+i),hind=i>1,zebra=q.striped;
  const dark=p[3],base=q.c,k=u[1],ankle=k+l[1],bottom=ankle+p[1]-.03;
  const rows=zebra?[
   [-.26,.01],[-.19,.15],[-.08,.187],[.02,.19],[.055,.19,dark],
   [.084,.187,hind?ZCYN:dark],[.139,.182,dark],[.167,.177],
   [.25,.16,dark],[.332,.145],[.41,.135],[k,.132,dark],
   [k+.077,.129],[k+.15,.129],[k+.224,.13],[ankle-.07,.137],[ankle-.025,.144,dark]
  ]:[
   [-.32,.01],[-.245,hind ? .183 : .155],[-.12,hind ? .255 : .228],[0,hind ? .278 : .242],
   [.17,hind ? .249 : .233],[.38,.23],[.56,.202],[k,.182],
   [k+.14,.175],[k+.32,.177],[ankle-.06,.188],[ankle-.025,.193,dark]
  ];
  rows.push([ankle,.194,dark],[bottom-.04,.211,dark],[bottom-.012,.208,dark],[bottom,.19,dark],[bottom,0,dark]);
  const seg=32,stride=seg*18;
  const profile=rows.map(([y,r])=>{
   const hoof=y>=ankle;
   const thigh=zebra&&hind ? .17*Math.exp(-(((y-.055)/.20)**2)) : 0;
   const scale=hoof ? (zebra ? .94 : 1.17) : (zebra ? 1.16+thigh : 1.14);
   const hock=Math.exp(-(((y-k)/.3)**2));
   // Keep the hock behind the hoof, with a shorter bend on the zebra.
   const reach=Math.max(0,y)/bottom;
   const bend=zebra ? .155*hock+.072*reach : .139*hock+.134*reach;
   const sweep=hind ? -bend : 0;
   return [y,-hp[0]*Math.max(0,-y)*.92,sweep+(hoof ? .021 : 0),r*scale,r*scale*1.09,hoof?2.45:2]
  });
  const mesh=loftP(profile,seg,false);
  if(zebra){
   // Warp both copies of each boundary together. A band narrows to a
   // point around the back of the leg without a separate stripe mesh.
   const edges=new Map();
   for(const [first,last] of [[4,7],[8,9],[11,12]]){
    const a=rows[first][0],b=rows[last][0];
    for(let j=first;j<=last;j++){
     const y=rows[j][0];
     edges.set(y,{mid:(a+b)/2,offset:(y-a)/(b-a)-.5,ring:profile[j],upper:first===4})
    }
   }
   for(let v=0;v<mesh.p.length;v+=3){
    const edge=edges.get(mesh.p[v+2]);
    if(!edge)continue;
    const {mid,offset,ring,upper}=edge,front=(mesh.p[v+1]-ring[2])/ring[4];
    const t=Math.max(0,Math.min(1,.62+.72*front));
    const width=upper&&hind ? .134+.03*front : (upper ? .135 : .096)*Math.sqrt(t);
    mesh.p[v+2]=mid+offset*width+(upper ? .037*front*front : .028*front)
   }
  }
  for(let j=0;j<rows.length-1;j++){
   const start=j*stride,end=start+stride,verts=mesh.p.slice(start,end),anchors=[];
   for(let v=2;v<verts.length;v+=3)anchors.push(hp[0],hp[1]-verts[v],hp[2]);
   g._anch=anchors;
   const c=rows[j][2]||base;
   g.add({p:verts,n:mesh.n.slice(start,end)},col(c,c===ZCYN?1:0),hp,O3,[Math.PI/2,0,0])
  }
  if(hind&&!zebra){
   // Project the patches onto the curved thigh with the leg's own anchors.
   const section=y=>{
    const j=profile.findIndex(row=>row[0]>=y),a=profile[j-1],b=profile[j];
    const t=(y-a[0])/(b[0]-a[0]),at=c=>a[c]+(b[c]-a[c])*t;
    return [at(3),at(4),at(1),at(2),1]
   };
   const paint={add:(patch,c)=>{
    const anchors=[];
    for(let v=2;v<patch.p.length;v+=3)anchors.push(hp[0],hp[1]-patch.p[v],hp[2]);
    g._anch=anchors;
    g.add(patch,c,hp,O3,[Math.PI/2,0,0])
   }};
   for(const [y,a,r] of [[.038,-.18,.113],[.155,.56,.065],[.255,-.12,.088]])
    giraffeSpot(paint,section,hp[0]<0?Math.PI-a:a,y,r,Math.round(y*40))
  }
 },
 legM:(q,u,l,p)=>{
  // Rounded overlapping ends rotate about the existing knee without a joint ball.
  const down=[Math.PI/2,0,0];
  return [build(g=>{
   const w=u[0]/2,k=l[0]/2,y=u[1];
   g.add(loftP([[-.14,0,0,.05,.07],[-.07,0,0,w,.13],[.21,0,0,w,.13],
    [y-.14,0,0,k,.093],[y,0,0,k,.09],[y+.055,0,0,.064,.065],[y+.08,0,0,.02,.02]],16),col(q.c),Z3,O3,down);
   for(const a of [0,Math.PI])giraffeSpot(g,()=>[w,.13],a,.22,.1,3,down)
  }),build(g=>{
   const k=l[0]/2,y=l[1];
   g.add(loftP([[-.07,0,0,.04,.04],[0,0,0,k,.09],[y*.6,0,0,.076,.08],[y+.04,0,0,k,.09]],16),col(q.c),Z3,O3,down);
   const w=p[0]/2,d=p[2]/2;
   g.add(loftP([[0,0,0,.09,.1],[.035,0,.008,.103,.115],[p[1]-.025,0,.02,w,d],[p[1],0,.02,.105,.12]],16),col(p[3]),[0,-y,0],O3,down)
  })]
 },
 xh:g=>{
  for(const s of [-1,1]){
   zseg(g,col(0xB47738),[s*.125,.29,-.14],[s*.203,.567,-.16],.055,.046);
   ze(g,0x49271F,[s*.203,.58,-.16],[.214,.214,.214]);
   ze(g,0x714124,[s*.106,-.055,.614],[.06,.06,.05]);
   // Follow the rounded muzzle from the cheek to the centre of the smile.
   let last;
   for(let i=0;i<=7;i++){
    const t=i/7,a=(1-t)*1.19,h=.104-.081*(1-t)**4,k=Math.sqrt(1-(h/.197)**2);
    const pt=[s*.264*k*Math.sin(a),-.14-h,.306+.365*k*Math.cos(a)];
    if(last)zseg(g,col(0x573020),last,pt,.008,.008);
    last=pt
   }
  }
 },
 xskin:(g,B,q)=>{
  g.bones=['body','neck0','neck1','head'];
  const pt=(y,z=0)=>B.pt('neck0',[0,y,z]);
  ztube(g,col(q.c),[pt(-.29),B.at('neck0'),B.at('neck1'),pt(1.79)],
   [[.34,.39],[.30,.35],[.205,.235],[.16,.18]],{seg:20,sub:8,e:2.5});
  // Anchor each patch to the same centreline as the skin underneath.
  const paint={add:(mesh,c)=>{
   const anchors=[];
   for(let i=2;i<mesh.p.length;i+=3)anchors.push(...pt(mesh.p[i]));
   g._anch=anchors;
   g.add(mesh,c,B.at('neck0'),O3,[12*ZD-Math.PI/2,0,0])
  }};
  const section=y=>{
   const lower=y<.92,t=lower?y/.92:(y-.92)/.87,f=t*t*(3-2*t);
   return lower?[.30-.095*f,.35-.115*f]:[.205-.045*f,.235-.055*f]
  };
  for(let i=0;i<5;i++){
   const y=.15+i*.326;
   for(let j=0;j<4;j++)giraffeSpot(paint,section,j*Math.PI/2+(i%2 ? .49 : -.19),y,.153-i*.009,i*4+j)
  }
  ztube(g,col(0x55291F),[pt(.04,-.385),pt(.92,-.29),pt(1.72,-.20)],[[.108,.128],[.104,.12],[.096,.108]],{seg:12});
 },
 // Keep the catchlights on the outer faces so they read in profile.
 toyEyes:q=>build(g=>zeyes(g,q.eyeX,q.eye.map((v,i)=>i<2?v*1.3:v),.78)),
 post:(T,L,q)=>{
  T.eyes=q.toyEyes(q);
  L.ears.forEach(e=>{e.r[1]=Math.sign(e.p[0])*.8});
  T.skinCovers.neck=1;T.jaw=build(g=>ze(g,0xFFE7B2,[0,-.031,.06],[.355,.162,.31]))},
 neckF:(T,L,q)=>{
  const up=[-Math.PI/2,0,0];
  function neck(length,w,d,endW,endD,seed){
   return build(g=>{
    const section=y=>[w+(endW-w)*y/length,d+(endD-d)*y/length];
    const ring=y=>[y,0,0,...section(y)];
    // Recess the root inside its parent so bending cannot open a gap.
    const overlap=seed===1?.14:.035;
    g.add(loftP([[-overlap,0,0,w*.95,d*.95],ring(0),ring(length)],24),col(q.c),Z3,O3,up);
    for(let i=0;i<4;i++){
     const y=length*(i+.5)/4;
     for(let j=0;j<5;j++)giraffeSpot(g,section,j*2*Math.PI/5+(i%2)*.48,y,.106+.014*Math.sin(i+j),seed+i*5+j,up);
     zq(g,0x8D4928,[0,y,-section(y)[1]],[.085,length/4+.025,.095],.4)
    }
   })
  }
  T.neck=neck(.92,.215,.24,.16,.18,1);
  T.neck2=neck(.87,.16,.18,.13,.145,21);
  L.neck=[{p:[0,.30,.48],r:[12*ZD,0,0],m:'neck'},{p:[0,.92,0],r:[0,0,0],m:'neck2'}];
  L.head={p:[0,.87,.21],r:[-6*ZD,-.18,0]}
 }};
ZSP.zebra={b:[.815,.895,1.69],bo:{e:2.3},c:0xFFFCFA,hd:[.36,.45,.64],hs:1.15,noToes:1,noSmile:1,mz:[.518,.492,.513,0x474A57],ul:[.29,.453,.32],ll:[.213,.363,.23],pw:[.25,.17,.32,0x303746],ear:[.18,.27,.165],earIn:[.141,.218,.119,0xF9A2AB],
 eye:[.103,.122,.14],eyeX:.256,jaw:[.24,.07,.2,0x474A57],tail:[[.125,.48,0x303746],[.103,.43,0x303746]],tr0:[-26,-49],tc:0x303746,tuft:[.36,.34,.52,0x303746],
 xt:(g,i)=>{
  if(i===1)g.add(loftP([[-.22,0,0,.047,.047,2],[-.115,0,0,.052,.052,2]],12),col(0xFFFCFA),Z3,O3,Z3)
 },
 striped:true,skinLeg:ZSP.giraffe.skinLeg,
 xb:(g,q)=>{
  // Sample each edge against the barrel so the stripes taper into the flank.
  const [W,H,L]=q.b;
  for(let i=0;i<3;i++){
   const p=[],n=[];
   function edge(t,side){
    const a=-.31+t*(Math.PI+.62),f=Math.sin(t*Math.PI),u=(i-1)*.39-.12-.13*f+side*.145*Math.pow(f,.48);
    const [w,h]=zbeanS(W,H,u),power=x=>Math.sign(x)*Math.abs(x)**(2/2.3);
    return [[(w+.012)*power(Math.cos(a)),(h+.012)*power(Math.sin(a)),u*L/2],[Math.cos(a),Math.sin(a),u*.5]]
   }
   for(let j=0;j<24;j++){
    const a=edge(j/24,-1),b=edge(j/24,1),c=edge((j+1)/24,1),d=edge((j+1)/24,-1);
    for(const v of [a,b,c,a,c,d]){p.push(...v[0]);n.push(...v[1])}
   }
   g.add({p,n},col(0x303746),Z3,O3,Z3)
  }
 },
 neckF:(T,L)=>{T.neck=build(g=>{g.add(zloft([[0,0,0,.18,.21,2.4],[.4,0,.01,.16,.19,2.4],[.74,0,.02,.14,.17,2.4]],10,16),col(0xFFFCFA),Z3,O3,[-Math.PI/2,0,0]);
   for(let i=0;i<5;i++)g.add(zbandP(.18-.008*i,.21-.008*i,2.4,-Math.PI*.15,Math.PI*1.15,.026,0),col(0x303746),[0,.08+i*.14,0],O3,[Math.PI/2,0,0]);
   for(let i=0;i<9;i++)ze(g,0x303746,[0,.04+i*.09,-.19],[.1,.2,.13],[-.2,0,0]);for(let i=0;i<2;i++)zq(g,ZCYN,[0,.25+i*.28,-.245],[.16,.015,.03],.4,0,1)});
  L.neck=[{p:[0,.25,.57],r:[22*ZD,0,0],m:'neck'}];L.head={p:[0,.63,.143],r:[3*ZD,-.155,0]}},
 xskin:(g,B,q)=>{
  g.bones=['body','neck0','head'];
  const pt=(y,z=0)=>B.pt('neck0',[0,y,z]);
  // Adjacent colours share rings, normals and skin anchors.
  const rings=[-.35,-.20,-.095,-.015,.115,.24,.335,.45,.54,.66].map(y=>{
   const root=Math.max(0,-y);
   return [y,0,root*.36-Math.max(0,y-.54)*.48,.292-.16*y-root*root*1.55,.342-.19*y-root*root*1.8,2.2]
  });
  rings.push([.79,0,-.12,.11,.10,2]);
  const seg=32,stride=seg*18,neck=loftP(rings,seg,false);
  for(let i=0;i<rings.length-1;i++){
   const p=neck.p.slice(i*stride,(i+1)*stride),n=neck.n.slice(i*stride,(i+1)*stride),anchors=[];
   for(let j=2;j<p.length;j+=3){
    p[j]+=.29*p[j-1];
    anchors.push(...pt(p[j]))
   }
   g._anch=anchors;
   g.add({p,n},col(i%2&&i>=3&&i<8?0x303746:q.c),B.at('neck0'),O3,[22*ZD-Math.PI/2,0,0])
  }
  ztube(g,col(0x303746),[pt(.04,-.40),pt(.40,-.38),pt(.69,-.22),pt(.838,-.032)],
   [[.104,.135],[.11,.157],[.102,.146],[.086,.105]],{seg:24,sub:4,paint:rings=>{
    for(const j of [4,7])catRibbon(g,ZCYN,12,(t,edge)=>{
     const ring=rings[4+Math.round(t*12)],i=edge>0?j+1:j,n=ring.nm[i];
     return [ring.pt[i].map((x,k)=>x+.004*n[k]),n,ring.c]
    })
   }});
  for(const [y,z,angle] of [[.25,-.405,.42],[.47,-.36,.73],[.66,-.246,1.05]])
   ze(g,ZCYN,pt(y,z),[.243,.135,.34],[angle,0,0],1);

 },
 post:(T,L,q)=>{
  T.skinCovers.neck=1;
  T.eyes=ZSP.giraffe.toyEyes(q);
  T.head=build(g=>{
   g.add(zbean(.583,.591,.83,{m:12,n:18}),col(0xFFFCFA),[0,.02,.2],O3,Z3);ze(g,0x474A57,[0,-.055,.556],[.512,.472,.498],0,0,SPH);
  for(const s of [-1,1]){
   ze(g,0x191B2B,[s*.095,.024,.775],[.052,.075,.042],[.25,s*.45,s*.4]);
   ze(g,0x303746,[s*.246,.201,.248],[.029,.026,.124],[.22,s*.27,0])
  }
  ze(g,0x303746,[0,.271,.042],[.15,.112,.245],[-.32,0,0])});
  L.eyes=[0,.10,.269];L.ears.forEach(e=>{e.r[1]=Math.sign(e.p[0])*.83;e.p[0]*=1.78;e.p[1]=.243;e.p[2]=.099});L.jaw.p=[0,-.164,.46]}};
ZSP.hippo={b:[1.43,1.536,2.09],bo:{e:2.15,tb:.986},c:0x9D91BD,bel:[.85,.43,1.28,0xB69BD3],nk:[.8,.62,.5],hd:[.869,.883,.856],hs:1.15,noSmile:1,toe:0xF5E3C7,hc:[.098,.99],ul:[.463,.229,.48],ll:[.46,.134,.48],pw:[.26,.22,.26,0x9D91BD],
 noToes:1,
 // Set the short legs under the barrel, especially at the rump.
 hips:legs=>legs.forEach((leg,i)=>{
  leg.p[0]*=.885;
  leg.p[2]*=i<2 ? .94 : .765;
 }),
 // Carry each leg through the foot, keeping the nails on the knee joint.
 skinLeg:(g,B,q,i,u,l,p)=>{
  const hip='hip'+i,knee='knee'+i,hp=B.at(hip),sole=l[1]+p[1]-.03;
  const down=d=>B.pt(knee,[0,-d,0]);
  ztube(g,col(q.c),[[hp[0]*.8,hp[1]+u[1]*.3,hp[2]],hp,B.at(knee),down(l[1]),down(sole-.051),down(sole-.014),down(sole)],
   [[.258,.272],[u[0]*.55,u[2]*.55],[l[0]/2,l[2]/2],[.267,.28],[.276,.296],[.257,.271],[.012,.012]],{seg:26,sub:3,e:2.15});
  g.local(knee,t=>q.nails(t,l))},
 xll(g,l){
  g.add(zloft([[-.19,0,-.02,.246,.263,2.3],[-.17,0,-.02,.275,.29,2.3],[-.08,0,-.01,.275,.283,2.3],[.052,0,0,.254,.263,2.3]],4,16),col(0x9D91BD),[0,-l[1],0],O3,[-Math.PI/2,0,0]);
  this.nails(g,l)},
 nails:(g,l)=>{for(let i=-1;i<=1;i++)ze(g,0xFFFCFB,[i*.177,-l[1]-.102,.275-.078*Math.abs(i)],[.211,.177,.17],[0,i*.67,0])},
 ear:[.255,.262,.163],earIn:[.153,.156,.074,0xED708D],earP:[.279,.394,-.04],eye:[.093,.115,.105],eyeX:.423,eyeP:[0,.241,zbeanZ(.869*1.15,.883*1.15,.856*1.15,.423,.241)-.012],jaw:[.72,.27,.54,0xD58EA9],jawP:[0,-.21,.04],tail:[[.13,.384,0x866CB0]],tr0:[-35],tuft:[.15,.16,.17,0x9275A9],
 xh:g=>{
  g.add(zbean(1.16,.755,.884,{e:2.2,m:15,n:20}),col(0xF4BEDB),[0,-.114,.405],O3,Z3);
  for(const s of [-1,1]){
   // Trace the lower muzzle from the cheek to the centre of the smile.
   const smile=[[-.455,.167],[-.15,.49],[.12,.64],[.43,.72],[.69,.81],[.81,.935],[.86,1]].map(([t,f])=>{
    const [w,r]=zbeanS(1.16,.755,t);
    return [s*w*Math.pow(1-Math.pow(f,2.2),1/2.2),-.114-r*f,.405+.442*t]});
   ztube(g,col(0x78394F),smile,[.008,.014,.016,.016,.016,.016,.016],{seg:6,sub:2,side:[0,1,0]});
   ze(g,0xC181AC,[s*.198,.239,.572],[.158,.163,.153]);
   ze(g,0x512C48,[s*.234,.265,.615],[.071,.068,.051])}},
 xskin:(g,B,q)=>{
  g.bones=['body','neck0','head'];
  ztube(g,col(q.c),[B.pt('neck0',[0,-.14,-.22]),B.at('neck0'),B.at('head')],[.33,.31,.29],{seg:24,sub:3});
  g.bones=null},post:(T,L)=>{T.skinCovers.neck=1;
  L.head.r[1]=-.205;
  L.ears.forEach((ear,i)=>{ear.r[1]=(i?-1:1)*.72});
  T.jaw=build(g=>ze(g,0xE6A0BD,[0,-.118,.322],[.923,.395,.749],0,0,SPH))},
 xb:(g,q)=>{for(const s of [-1,1]){
  const pts=[-1,0,1].map(i=>{const z=-0.55+i*0.145;
   return [s*zbeanS(q.b[0],q.b[1],2*z/q.b[2],q.bo)[0],.019,z]});
  ztube(g,col(ZCYN,1),pts,[.036,.038,.036],{seg:8,sub:2})}}};
// Compensate for the same light on the #9A5528 coat and #7E4320 accents.
ZSP.bear={b:[1.47,1.625,1.95],bo:{e:2.13,tf:1.05,dy:.07},c:0x966F63,earC:0x79564E,tc:0x79564E,hs:1.51,lw:1,nk:[.78,.72,.55],hd:[.71,.70,.69],hc:[.286,1.026],jaw:[.31,.1,.24,0xFFE8C8],
 post:(T,L)=>{L.head.r[1]=-.293;L.ears.forEach((e,i)=>{e.r[1]=i?-.59:.59})},
 jawP:[0,-.19,.43],xh:g=>{
  ze(g,0xFFEBC9,[0,-.086,.513],[.735,.612,.641],0,0,SPH);
  const smile=[];
  for(let i=-4;i<=4;i++){
   const a=i*.373,y=-.102+.096*Math.abs(i/4)**5,r=Math.sqrt(1-(y/.306)**2);
   smile.push([.369*r*Math.sin(a),y-.086,.513+.322*r*Math.cos(a)]);
  }
  ztube(g,col(0x542920),smile,smile.map(()=>.0065),{side:[0,1,0],seg:6,sub:2});
  g.add(loftP([[-.108,0,0,.016,.018,2],[-.056,0,0,.081,.076,2],
   [.023,0,0,.127,.106,2.4],[.073,0,0,.125,.089,2.4],[.095,0,0,.086,.052,2]],14),
   col(0x0B0C10),[0,.058,.783],O3,[-Math.PI/2,0,0]);
 },
 ul:[.62,.246,.65],ulH:[.83,.246,.93],ll:[.58,.19,.61],pw:[.396,.233,.413],pwH:[.415,.233,.414],ear:[.422,.422,.221],earIn:[.267,.267,.104,0xD8A061],earP:[.333,.231,-.036],tail:[[.17,.12]],tr0:[-20],
 eye:[.103,.129,.09],eyeX:.332,eyeP:[0,.137,.436],
 noToes:1,
 // Carry the haunch and ankle into a single broad, flat-soled paw.
 skinLeg:(g,B,q,i,u,l,p)=>{
  const hind=i>=2,h='hip'+i,k='knee'+i,sole=l[1]+p[1];
  const top=B.pt(h,[0,hind?.288:.152,hind?.136:0]);
  // Sweep the shin back and keep the nails on the same paw centre.
  const heel=hind?-.167:.022;
  // Stop the sweep above the last three rings so the sole stays flat.
  const paw=d=>B.pt(k,[0,d-sole,heel+(hind?.43*Math.max(0,d-.069):0)]);
  ztube(g,col(q.c),[top,B.pt(h,[0,0,hind?.026:0]),B.pt(k,[0,0,hind?-.072:0]),paw(.182),paw(.069),paw(.018),paw(.014)],
   [hind?[.376,.413]:[.299,.325],hind?[.423,.45]:[.321,.345],
    hind?[.333,.353]:[.302,.324],[.31,.336],[.294,.32],[.254,.28],[.001,.001]],
   {seg:24,sub:3,cap:[1,0],paint:(rings,seg)=>{
    if(!hind)return;
    const side=i===2?0:Math.PI;
    catBand(g,rings,seg,6.38,side-.402,side+.402,.47,0,false,ZCYN);
   }});
  g.local(k,t=>{
   for(let j=-1;j<=1;j++)ze(t,0xEBC091,[j*.15,.112-sole,heel+(hind?.306:.292)],[.182,.204,.215]);
  });
 }};
// penguin: a biped egg with flippers
ZSP.penguin={bi:1};
// monkey: long arms with wrists, crouched pose and a question-mark tail
ZSP.monkey={mk:1};

function zPenguin(){const T={},L={cy:.6,vr:0,td:[0],tm:[1],H:.75,Lb:.45},NV=0x46547B,BL=0xF5F8FF,GO=0xFFCB22;
 // Paint one pear surface. The two colours meet along shared meridians
 // at sin(22.5 degrees), about 69% of the depth back from the chest.
 T.body=build(g=>{
  const shell=loftP([
   [-.509,0,-.04,0,0,2],[-.489,0,-.043,.158,.172,2],
   [-.43,0,-.049,.257,.28,2],[-.325,0,-.055,.318,.344,2],
   [-.205,0,-.049,.344,.374,2],[-.07,0,-.044,.349,.371,2],
   [.057,0,-.03,.329,.344,2],[.164,0,-.009,.296,.31,2],
   [.258,0,.007,.277,.279,2],[.335,0,.015,.255,.247,2]
  ],48,false);
  const bib={p:[],n:[]},back={p:[],n:[]};
  for(let i=0;i<shell.p.length;i+=9){
   // Each pair of triangles spans one longitude of the loft.
   const j=Math.floor(i/18)%48;
   const surface=j>=3&&j<21?back:bib;
   surface.p.push(...shell.p.slice(i,i+9));
   surface.n.push(...shell.n.slice(i,i+9));
  }
  for(const part of [bib,back])g.add(part,col(part===bib?BL:NV),Z3,O3,[-Math.PI/2,0,0]);
 });
 L.neck=[];L.head={p:[0,.321,-.017],r:[0,-.20,0]};
 T.head=build(g=>{ze(g,NV,Z3,[.634,.637,.63],0,0,SPH);for(const s of [-1,1])ze(g,BL,[s*.117,.01,.162],[.373,.357,.31],[0,s*.44,0],0,SPH);g.add(zarm(.191,.121,.219,{tf:.07,hf:.13,yf:-.22,e:2,p:2.12}),col(GO),[0,-.02,.345],O3,Z3)});
 L.eyes=[0,.045,.311];T.eyes=build(g=>zeyes(g,.147,[.074,.098,.044]));
 L.jaw={p:[0,-.065,.265]};T.jaw=build(g=>ze(g,0xEF8914,[0,.005,.075],[.153,.061,.174]));
 const noSkin=/noskin/.test(location.hash);
 if(noSkin){T.uF=build(g=>zq(g,GO,[0,-.03,0],[.09,.1,.09],.45));T.lF=build(g=>{zq(g,GO,[0,-.03,0],[.08,.08,.08],.45);g.add(zplate(OFEATHER(.17,.24).map(([x,y])=>[x,-y]),.05,.02),col(GO),[0,-.08,-.03],O3,[Math.PI/2,0,0])});
 }
 L.hips=[1,-1].map(s=>({p:[s*.155,-.40,0],r:[0,0,0],u:'uF',l:'lF',kl:.08,kr:[0,0,0]}));
 L.flip=[1,-1].map(s=>({p:[s*.263,.166,-.006],r:[0,0,-s*10*ZD]}));
 if(noSkin)[T.fL,T.fR]=[1,-1].map(s=>build(g=>{g.add(zplate(OFEATHER(.16,.4),.07,.03),col(NV),[0,.02,0],O3,[0,s*Math.PI/2,0]);zq(g,ZCYN,[s*.038,-.16,0],[.012,.16,.022],.4,0,1)}));
 T.skin=(g,B)=>{
  for(const i of [0,1]){
   const s=i?-1:1,f='flip'+i,h='hip'+i,k='knee'+i;
   const shoulder=g.a.length;
   g.bones=['body',f];
   ztube(g,col(NV),[[s*.16,.21,0],B.at(f),B.pt(f,[s*.091,-.18,-.091]),B.pt(f,[s*.082,-.357,-.19])],
    [[.07,.09],[.11,.142],[.133,.18],[.093,.112]],{seg:24,sub:3,cap:[0,1],paint:(rings,seg)=>{
     // The two halves meet at the outer ridge. Use the flipper's own ring
     // centres for weights so the paint stays flush while the wing swings.
     // The swept shoulder twists the tube frame. Follow the visible
     // ridge one segment to either side of the quarter-turn.
     const j=seg/4-2*s;
     for(const dir of [-1,1])catRibbon(g,ZCYN,3,(t,edge)=>{
      const ring=rings[4+3*t],adj=(j+dir+seg)%seg;
      const width=edge<0 ? 0 : (t===0||t===1 ? .38 : .74);
      const n=ring.nm[j],p=ring.pt[j].map((v,k)=>v+(ring.pt[adj][k]-v)*width+.004*n[k]);
      return[p,n,ring.c];
     });
    }});
   B.seam(g,shoulder,f,.042);
   const leg=g.a.length;
   g.bones=['body',h,k];
   ztube(g,col(NV),[[s*.12,-.29,0],B.at(h),B.at(k),B.pt(k,[0,-.055,.032])],[.115,.107,.099,.085],{seg:16,sub:2,cap:[0,0]});
   B.seam(g,leg,h,.015);
   // Taper the heel under the ankle and keep a broad, low toe.
   g.local(k,t=>t.add(zarm(.298,.114,.428,{tb:.73,tf:1.04,hf:.92,e:2.12,p:2,m:18,n:26}),
    col(0xFFA51B),[0,-.086,.095],O3,Z3));
  }
 };
 return{T,L}}
function zMonkey(){const T={},L={cy:.565,vr:-3*ZD,td:[0,.08,.16,.24,.32],tm:[.48,.41,.35,.29,.24],H:.46,Lb:.65,mk:1};const C=0x85625A,D=0x67463F,F=0xFFE8BA,HF=0xFFE4B5;
 T.body=build(g=>{g.add(zbean(.535,.554,.763,{e:2.2}),col(C),Z3,O3,Z3);ze(g,F,[0,-.1,.05],[.34,.24,.45],0,0,SPH);for(const s of [-1,1]){const[w]=zbeanS(.535,.554,-.16);zq(g,ZHSG,[s*(w+.002),.03,-.06],[.022,.063,.19],.4);zq(g,ZCYN,[s*(w+.011),.03,-.06],[.02,.048,.181],.4,0,1)}});
 T.neck=build(g=>zq(g,C,[0,.06,.08],[.24,.19,.22],.45,[-.6,0,0]));L.neck=[{p:[0,.141,.302],r:[-5*ZD,0,0],m:'neck'}];
 L.head={p:[0,.107,.185],r:[7*ZD,-.32,0]};
 T.head=build(g=>{ze(g,C,Z3,[.57,.57,.56],0,0,SPH);for(const s of [-1,1]){
   ze(g,F,[s*.101,.049,.195],[.307,.291,.21],[0,s*.34,0],0,SPH);
   ze(g,D,[s*.036,-.005,.376],[.033,.025,.025],0,0,SPHL);
  }
  ze(g,F,[0,-.09,.269],[.4,.255,.277],0,0,SPH);
  const smile=[];
  for(let i=-4;i<=4;i++){
   const a=i*.389,y=-.032+.073*(i/4)**4,r=Math.sqrt(1-(y/.1275)**2);
   smile.push([.201*r*Math.sin(a),y-.09,.269+.14*r*Math.cos(a)]);
  }
  ztube(g,col(0x50251A),smile,smile.map(()=>.005),{side:[0,1,0],seg:6,sub:2});
  ze(g,C,[0,.273,.077],[.133,.099,.21],[.37,0,0]);
  ze(g,C,[0,.29,.016],[.124,.096,.175],[.55,0,0]);
 });
 L.eyes=[0,.065,.289];T.eyes=build(g=>zeyes(g,.125,[.076,.099,.044]));
 L.jaw={p:[0,-.10,.035]};T.jaw=build(g=>ze(g,F,[0,-.012,.226],[.29,.147,.171],0,0,SPH));
 L.ears=[1,-1].map(s=>({p:[s*.211,.008,.023],r:[0,s*.757,-s*78*ZD]}));[T.earL,T.earR]=[1,-1].map(s=>build(g=>{
  ze(g,C,[0,.12,0],[.362,.362,.192],0,0,SPH);
  ze(g,D,[0,.12,.064],[.275,.275,.078]);
  ze(g,0xFFE4AE,[0,.12,.079],[.229,.229,.063],0,0,SPH)}));
 const noSkin=/noskin/.test(location.hash);
 if(noSkin){T.uF=build(g=>zcap(g,C,[0,0,0],[0,-.25,0],.08,.068));T.lF=build(g=>zcap(g,C,[0,0,0],[0,-.25,0],.068,.06));T.wF=build(g=>{zq(g,HF,[0,-.05,.05],[.2,.11,.25],.45);for(let i=-1;i<=1;i++)ze(g,HF,[i*.06,-.07,.17],[.06,.06,.07])});
 T.uH=build(g=>zcap(g,C,[0,.02,0],[0,-.23,0],.1,.08));T.lH=build(g=>{zcap(g,C,[0,0,0],[0,-.21,0],.075,.065);zq(g,HF,[0,-.24,.06],[.22,.12,.28],.45);for(let i=-1;i<=1;i++)ze(g,HF,[i*.06,-.25,.2],[.06,.06,.07])});
 }
 L.hips=[[1,1],[-1,1],[1,-1],[-1,-1]].map(([s,f])=>f>0?
  {p:[s*.216,-.026,.229],r:[-5*ZD,0,0],u:'uF',l:'lF',kl:.226,kr:[-17*ZD,0,0],w:'wF',wl:.223}:
  {p:[s*.2,-.078,-.248],r:[ZD,0,0],u:'uH',l:'lH',kl:.203,kr:[22*ZD,0,0]});
 // Sample the same spiral for the five rest bones and the continuous tube.
 const curl=t=>{
  const a=6.86*t-.42,k=t*t*t;
  return[0,.467-(.45-.386*k)*Math.cos(a),-.54-(.414-.238*k)*Math.sin(a)]};
 L.tail={p:curl(0),segs:[]};
 let prev=0;
 for(let i=0;i<5;i++){
  const a=curl(i/5),b=curl((i+1)/5),dy=b[1]-a[1],dz=b[2]-a[2];
  const angle=Math.atan2(dy,-dz),len=Math.hypot(dy,dz);
  L.tail.segs.push({len,r:[angle-prev,0,0]});prev=angle;
  if(noSkin)T['t'+i]=build(g=>zcap(g,C,Z3,[0,0,-len],.062,.062));
 }
 T.skin=(g,B)=>{
  for(let i=0;i<4;i++){
   const front=i<2,h='hip'+i,k='knee'+i,w='wr'+i,p=B.at(h);
   const start=g.a.length;
   g.bones=['body',h,k];if(front)g.bones.push(w);
   ztube(g,col(C),[[p[0]*.59,p[1]+.067,p[2]*.73],p,B.at(k),front?B.at(w):B.pt(k,[0,-.21,0])],
    front?[.069,.092,.087,.102]:[.092,.146,.094,.098],{seg:20,sub:5,cap:[1,1]});
   B.seam(g,start,h,.028);
   g.local(front?w:k,t=>{
    const y=front?-.046:-.235;
    zq(t,HF,[0,y,.048],[.256,.164,.273],.48,[front?.46:-.39,0,0]);
    for(let j=-1;j<=1;j++)ze(t,HF,[j*.075,y+(front?-.068:.019),.14],[.102,.135,.16]);
   });
  }
  // Blend along the spiral, never across the gap between its tip and root.
  const pts=[[0,-.028,-.198],[0,.044,-.287]];
  for(let i=0;i<=20;i++)pts.push(curl(i/20));
  const chain=['body',...L.tail.segs.map((_,i)=>'tail'+i)];
  // Project the ring centre onto the rest curve. Each bone spans four
  // intervals, with a smooth handoff centred on the joint.
  g.bones=([,y,z])=>{
   let best=Infinity,u=0;
   for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1],dy=b[1]-a[1],dz=b[2]-a[2];
    const f=Math.max(0,Math.min(1,((y-a[1])*dy+(z-a[2])*dz)/(dy*dy+dz*dz)));
    const d=(y-a[1]-f*dy)**2+(z-a[2]-f*dz)**2;
    if(d<best){best=d;u=(i+f)/4}
   }
   const j=Math.min(chain.length-2,Math.floor(u)),t=Math.min(1,u-j);
   return [chain[j],chain[j+1],t*t*(3-2*t)]
  };
  ztube(g,col(C),pts,pts.map((_,i)=>i===pts.length-1?.078:.067),{seg:18,sub:2,cap:[1,1]});
 };
 return{T,L}}

const ZTPL={};function zTpl(kind){if(ZTPL[kind])return ZTPL[kind];const q=ZSP[kind];GBDEF=ZPL;try{return ZTPL[kind]=q.bi?zPenguin():q.mk?zMonkey():zQuad(q)}finally{GBDEF=null}}
// ----- zoo skins: a four-legged animal's legs and tail are one smooth bending piece (see skinBuild) -----
// Joint names for skins: body, neck0.., head, jaw, hip0..3 / knee0..3 / wr0..3 (legs: left-front, right-front,
// left-hind, right-hind), tail0.., trunk0.., ear0/1, flip0/1.
function zSkinNodes(g){const N={body:g.v,head:g.head};if(g.jaw)N.jaw=g.jaw;g.neck.forEach((k,i)=>N['neck'+i]=k);
 g.legs.forEach((l,i)=>{N['hip'+i]=l.hip;N['knee'+i]=l.knee;if(l.wr)N['wr'+i]=l.wr});g.tail.forEach((k,i)=>N['tail'+i]=k);
 g.trunk.forEach((k,i)=>N['trunk'+i]=k);g.ears.forEach((k,i)=>N['ear'+i]=k);(g.flip||[]).forEach((k,i)=>N['flip'+i]=k);return N}
// B (handed to the species' skin builder): B.at(name) = joint position, B.pt(name,[x,y,z]) = a point in that joint's own
// space, both in body space (the space the skin is built in); B.rest[name] = the joint's rest matrix; B.L = layout.
function zSkinData(g,fn,L){const v=g.v,N=zSkinNodes(g),rest={};for(const k in N)rest[k]=k==='body'?m4():skRel(v,N[k]);
 const at=k=>[rest[k][12],rest[k][13],rest[k][14]],pt=(k,p)=>skX(rest[k],p),bones=[],nx=(pre,i)=>rest[pre+(i+1)];
 bones.push({name:'body',a:[0,0,-L.Lb*.35],b:[0,0,L.Lb*.35]});
 g.neck.forEach((k,i)=>bones.push({name:'neck'+i,a:at('neck'+i),b:nx('neck',i)?at('neck'+(i+1)):at('head')}));
 bones.push({name:'head',a:at('head'),b:pt('head',[0,0,.3])});if(N.jaw)bones.push({name:'jaw',a:at('jaw'),b:pt('jaw',[0,0,.2])});
 g.legs.forEach((l,i)=>{bones.push({name:'hip'+i,a:at('hip'+i),b:at('knee'+i)});bones.push({name:'knee'+i,a:at('knee'+i),b:l.wr?at('wr'+i):pt('knee'+i,[0,-.5,0])});
  if(l.wr)bones.push({name:'wr'+i,a:at('wr'+i),b:pt('wr'+i,[0,-.2,0])})});
 g.tail.forEach((k,i)=>bones.push({name:'tail'+i,a:at('tail'+i),b:nx('tail',i)?at('tail'+(i+1)):pt('tail'+i,[0,0,-L.tail.segs[i].len])}));
 g.trunk.forEach((k,i)=>bones.push({name:'trunk'+i,a:at('trunk'+i),b:nx('trunk',i)?at('trunk'+(i+1)):pt('trunk'+i,[0,-L.trunk.segs[i].len,0])}));
 g.ears.forEach((k,i)=>bones.push({name:'ear'+i,a:at('ear'+i),b:pt('ear'+i,[0,.1,0])}));(g.flip||[]).forEach((k,i)=>bones.push({name:'flip'+i,a:at('flip'+i),b:pt('flip'+i,[0,-.2,0])}));
 // Record only limb vertices. The rest-space coordinate bends with the
 // existing skin, including its markings, without a separate floating cuff.
 const ranges=[];
 const seam=(sg,start,key,drop)=>ranges.push([start/FL,sg.a.length/FL,at(key)[1]-drop]);
 const data=skinBuild(sg=>fn(sg,{at,pt,rest,L,g,seam}),bones,{rest});
 data.socket=new Float32Array(data.rest.length/FL).fill(1);
 for(const [start,end,y] of ranges)
  for(let i=start;i<end;i++)data.socket[i]=(data.rest[i*FL+1]-y)/L.Lb;
 return data}
// the generic four-legged skin: each leg is one tube from inside the body through hip and knee to the paw, the tail one tube
function zQuadSkin(q,uF,lF,pF,uH,lH,pH){return(g,B)=>{const LC=col(q.lc||q.c);
 for(let i=0;i<4;i++){const h=i>1,u=h?uH:uF,l=h?lH:lF,p=h?pH:pF,hp=B.at('hip'+i),kn=B.at('knee'+i),ft=B.pt('knee'+i,[0,-l[1]+.02,0]),top=[hp[0]*.8,hp[1]+u[1]*.3,hp[2]];
  g.bone=null;g.bones=['body','hip'+i,'knee'+i];
  const start=g.a.length;
  if(q.skinLeg){q.skinLeg(g,B,q,i,u,l,p);B.seam(g,start,'hip'+i,.022);g.bones=null;continue}
  ztube(g,LC,[top,hp,kn,ft],[[u[0]*.46,u[2]*.46],[u[0]*.5,u[2]*.5],[(u[0]+l[0])*.25,(u[2]+l[2])*.25],[l[0]*.5,l[2]*.5]],{seg:20,sub:4});g.bones=null;
  B.seam(g,start,'hip'+i,.035);
  g.local('knee'+i,t=>{zq(t,p[3]||q.c,[0,-l[1]-p[1]/2+.03,p[2]*.16],[p[0],p[1],p[2]],.45);
   if(!q.noToes)for(let j=-1;j<=1;j++)ze(t,q.toe||p[3]||q.c,[j*p[0]*.3,-l[1]-p[1]*.62,p[2]*.16+p[2]*.42],[p[0]*.3,p[1]*.62,p[2]*.3]);if(q.xll)q.xll(t,l,p,h)});
  if(q.xul)g.local('hip'+i,t=>q.xul(t,u,h))}
 if(q.tail){const n=q.tail.length,pts=[],rr=[],t0=B.at('tail0');pts.push([t0[0],t0[1]+.02,t0[2]+.12]);rr.push(q.tail[0][0]*.55);
  for(let i=0;i<n;i++){pts.push(B.at('tail'+i));rr.push(q.tail[i][0]/2)}pts.push(B.pt('tail'+(n-1),[0,0,-q.tail[n-1][1]]));rr.push(q.tail[n-1][0]*.4);
  g.bones=['body'].concat(q.tail.map((s,i)=>'tail'+i));ztube(g,col(q.tc||q.c),pts,rr,{seg:16,sub:4});g.bones=null;
  if(q.tuft)g.local('tail'+(n-1),t=>ze(t,q.tuft[3],[0,0,-q.tail[n-1][1]-q.tuft[2]*.3],q.tuft));
  if(q.xt)q.tail.forEach((sg,i)=>g.local('tail'+i,t=>q.xt(t,i,sg)))}
 if(q.xskin)q.xskin(g,B,q)}}
// Uniform head scale keeps the rigid ears, eyelids and jaw on their pivots.
const zooHeadScale={lion:1.18,tiger:1.21,elephant:1.15,giraffe:1.2,zebra:1.15,monkey:1.15};
function zRig(kind){const{T,L}=zTpl(kind),n=addRoot(node());n.noShadow=false;n.ol=true;n.s=[ZSC,ZSC,ZSC];const v=kid(n,null,[0,L.cy,0]);
 const R0=k=>{k.r0=k.r.slice();return k};
 const g={n,v,L,body:kid(v,T.body),neck:[],ears:[],legs:[],tail:[],trunk:[],flip:[]};let par=v;
 for(const s of L.neck){const k=R0(kid(par,T[s.m],s.p.slice(),s.r.slice()));g.neck.push(k);par=k}
 g.head=R0(kid(par,T.head,L.head.p.slice(),L.head.r.slice()));
 if(T.jaw){g.jaw=R0(kid(g.head,T.jaw,L.jaw.p.slice(),[0,0,0]))}
 g.eyes=kid(g.head,T.eyes,L.eyes.slice());
 if(T.earL)L.ears.forEach((e,i)=>g.ears.push(R0(kid(g.head,i?T.earR:T.earL,e.p.slice(),e.r.slice()))));
 for(const h of L.hips){const hp=R0(kid(v,T[h.u],h.p.slice(),h.r.slice())),kn=R0(kid(hp,T[h.l],[0,-h.kl,0],h.kr.slice()));let wr=null;if(h.w)wr=R0(kid(kn,T[h.w],[0,-h.wl,0],[0,0,0]));g.legs.push({hip:hp,knee:kn,wr,kl:h.kl})}
 if(L.tail){par=v;let p=L.tail.p.slice();L.tail.segs.forEach((s,i)=>{const k=R0(kid(par,T['t'+i],p,s.r.slice()));g.tail.push(k);par=k;p=[0,0,-s.len]})}
 if(L.trunk){par=g.head;let p=L.trunk.p.slice();L.trunk.segs.forEach((s,i)=>{const k=R0(kid(par,T['k'+i],p,s.r.slice()));g.trunk.push(k);par=k;p=[0,-s.len,0]})}
 if(L.flip)L.flip.forEach((f,i)=>g.flip.push(R0(kid(v,i?T.fR:T.fL,f.p.slice(),f.r.slice()))));
 const headScale=zooHeadScale[kind]||1;
 g.head.s.fill(headScale);
 // Grow the trunk socket with the head, preserving the animated reach.
 if(g.trunk.length)g.trunk[0].s.fill(1/headScale);
 if(T.skin&&!/noskin/.test(location.hash||'')){if(!T._skd){GBDEF=ZPL;try{T._skd=zSkinData(g,T.skin,L)}finally{GBDEF=null}}skinAttach(v,T._skd,zSkinNodes(g));v.mesh.socket=T._skd.socket;const C=T.skinCovers||{};
  if(C.legs)g.legs.forEach(l=>{l.hip.mesh=null;l.knee.mesh=null;if(l.wr)l.wr.mesh=null});if(C.tail)g.tail.forEach(k=>k.mesh=null);if(C.neck)g.neck.forEach(k=>k.mesh=null);if(C.trunk)g.trunk.forEach(k=>k.mesh=null)}
 // Mark the rig once. Tile 22 is also used by non-zoo paint.
 (function markZoo(node){node.zoo=true;node.kids.forEach(markZoo)})(v);
 return g}

const ANIMALS=[];
// ----- animation: ChatGPT's keyframe tables, sampled with smooth curves through the 5 keys -----
const ZGT={w4:[0,.5,.75,.25],trot:[0,.5,.5,0],gal:[.5,.65,0,.15],heavy:[.25,.75,0,.5],bound:[0,.08,.5,.58],mrun:[.5,.62,0,.12],bi:[0,.5]};
const ZCH=['B','P','R','H','HY','HR','N','N1','N2','T','TP','TC','J','E','EF','TR0','TR1','TR2','FL','FLL','FLR','FS','SH','BK','W','SZ','SY','TY','K1','K2','K3','K4','NZ','NX','SW','WR','VY','PX','EL','ER','WE','WS','WB','FF','OT','TSP','PE','PEL','PER','PS','OB','RP','DL','HX'],ZCI={};ZCH.forEach((c,i)=>ZCI[c]=i);
const ZNB=ZCH.length,ZNT=ZNB+12,ZNA=ZNT+5,ZNO=ZNA+4;// 4 hips, 4 knees, 4 ankles, 5 tail segments, 4 arm joints (shoulder L/R, elbow L/R)
const ZLK={hip:[0,1,2,3],hipF:[0,1],hipH:[2,3],hipLF:[0],hipRF:[1],hipLH:[2],hipRH:[3],hipL:[0],hipR:[1]};
function zsmp(k,ph,loop){if(typeof k==='number')return k;const x=Math.min(3.9999,Math.max(0,ph*4)),i=Math.floor(x),f=x-i,p1=k[i],p2=k[i+1],p0=i>0?k[i-1]:(loop?k[3]:k[0]),p3=i<3?k[i+2]:(loop?k[1]:k[4]),f2=f*f,f3=f2*f;
 return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f2+(3*p1-p0-3*p2+p3)*f3)}
function zClip(c){const C={T:c.T,once:!!c.once,sp:c.sp||0,off:c.off||ZGT[c.g]||[0,0,0,0],b:[],hk:[],kk:[],ak:[],as:c.ch.AS||null,ae:c.ch.AE||null,ao:c.armOff||0,kd:c.kd||null,od:c.od||0,ts:c.ch.T1?[c.ch.T1,c.ch.T2,c.ch.T3,c.ch.T4]:null,tk:c.ch.T==null?null:c.ch.T,fx:c.fx||null,post:c.post||null,plant:c.plant||0,snd:c.snd||null,v:c.v||0};
 for(const k in c.ch){const v=c.ch[k];if(k.startsWith('hip')||k.startsWith('knee')||k.startsWith('ank')){const kn=k.startsWith('knee')?1:k.startsWith('ank')?2:0,L=ZLK['hip'+k.slice(kn===1?4:kn===2?3:3)]||ZLK.hip;for(const i of L)[C.hk,C.kk,C.ak][kn][i]=v}
  else if(k!=='T'&&k!=='AS'&&k!=='AE'&&ZCI[k]!=null){const j=['K1','K2','K3','K4','NZ'].indexOf(k);C.b.push([ZCI[k],v,j>=0&&C.kd?C.kd[j]:k==='OT'||k==='FF'?C.od:0])}}return C}
function zEval(C,t,o,a){const loop=!C.once,ph=loop?((t/C.T)%1+1)%1:Math.min(1,Math.max(0,t/C.T));o.fill(0);o[ZCI.SZ]=o[ZCI.SY]=1;
 for(const e of C.b)o[e[0]]=zsmp(e[1],e[2]&&loop?((ph-e[2])%1+1)%1:ph,loop);
 for(let i=0;i<4;i++){const lp=loop?((ph-(C.off[i]||0))%1+1)%1:ph;o[ZNB+i]=C.hk[i]!=null?zsmp(C.hk[i],lp,loop):0;o[ZNB+4+i]=C.kk[i]!=null?zsmp(C.kk[i],lp,loop):0;o[ZNB+8+i]=C.ak[i]!=null?zsmp(C.ak[i],lp,loop):0}
 if(C.as){const pr=loop?((ph-C.ao)%1+1)%1:ph;o[ZNA]=zsmp(C.as,ph,loop);o[ZNA+1]=zsmp(C.as,pr,loop);o[ZNA+2]=C.ae?zsmp(C.ae,ph,loop):0;o[ZNA+3]=C.ae?zsmp(C.ae,pr,loop):0}
 const L=a.g.L;if(C.ts){for(let s=0;s<4;s++){const d=L.td[s]||0,tp=loop?((ph-d)%1+1)%1:Math.max(0,ph-d);o[ZNT+s]=zsmp(C.ts[s],tp,loop)}}
 else if(C.tk!=null){for(let s=0;s<5;s++){const d=L.td[s];if(d==null)break;const tp=loop?((ph-d)%1+1)%1:Math.max(0,ph-d);o[ZNT+s]=zsmp(C.tk,tp,loop)*(L.tm[s]||1)}}
 if(C.fx)C.fx(t,o,ph,a)}
const ZI=(o)=>Object.assign({T:3,once:0},o);
// shared idle hips for the quadrupeds
const ZQ={hip:[0,1,0,-1,0]};
const ZCL={
 lion:{walkSp:.9,runSp:3.2,notice:4,greet:2.5,cd:15,
  idle:{T:3.2,ch:{hip:[0,1,0,-1,0],knee:[3,4,3,2,3],B:[0,.018,.025,.012,0],P:[0,1,0,-1,0],R:[0,1,0,-1,0],H:[0,3,0,-2,0],N:[0,1,0,-1,0],T:[0,20,0,-20,0],J:[0,0,3,0,0],E:[0,8,0,-5,0]}},
  walk:{T:1.2,g:'w4',sp:.9,ch:{hip:[24,0,-24,12,24],knee:[4,5,8,35,4],B:[0,.025,0,.025,0],P:[-2,2,-2,2,-2],R:[-3,0,3,0,-3],H:[2,-2,2,-2,2],N:[0,2,0,-2,0],T:[0,24,0,-24,0],E:[0,3,0,-3,0]}},
  run:{T:.68,g:'gal',sp:3.2,ch:{hipF:[42,5,-48,24,42],hipH:[38,-8,-42,28,38],kneeF:[8,14,25,65,8],kneeH:[10,18,30,75,10],B:[.02,.10,.04,.14,.02],P:[8,0,-9,2,8],R:[0,-3,0,3,0],H:[-5,0,6,-2,-5],N:[3,0,-3,0,3],T:[0,15,0,-15,0],TP:[5,12,0,-8,5],J:[5,8,5,8,5],E:[12,18,12,18,12]}},
  sp:{T:1.8,once:1,snd:[[.55,'zRoar']],ch:{hipF:[0,-8,-12,-5,0],hipH:[0,6,9,4,0],knee:[3,12,4,7,3],B:[0,-.045,.04,.015,0],P:[0,-4,9,3,0],H:[0,-12,24,10,0],N:[0,-5,12,5,0],J:[0,12,42,20,0],E:[0,15,25,10,0],T:[0,-18,10,20,0]}}},
 tiger:{walkSp:1.1,runSp:4,notice:4,greet:2.5,cd:15,
  idle:{T:2.8,ch:{hip:[0,1,0,-1,0],knee:[4,5,4,3,4],B:[0,.015,.025,.015,0],P:[0,-1,0,1,0],R:[0,1,0,-1,0],H:[0,-4,0,4,0],N:[0,-2,0,2,0],T:[0,32,0,-32,0],J:[0,0,2,0,0],E:[0,-6,0,10,0]}},
  walk:{T:1.05,g:'w4',sp:1.1,ch:{hip:[28,0,-28,15,28],knee:[5,8,14,42,5],B:[0,.022,0,.022,0],P:[-3,2,-3,2,-3],R:[-4,0,4,0,-4],H:[3,-2,3,-2,3],N:[2,0,-2,0,2],T:[0,30,0,-30,0],E:[0,5,0,-5,0]}},
  run:{T:.58,g:'gal',sp:4,ch:{hipF:[50,8,-52,28,50],hipH:[48,-10,-50,35,48],kneeF:[7,18,30,78,7],kneeH:[12,22,35,85,12],B:[.02,.14,.04,.18,.02],P:[10,0,-12,3,10],R:[0,-3,0,3,0],H:[-8,0,8,-3,-8],N:[4,0,-4,0,4],T:[0,18,0,-18,0],TP:[8,14,-5,-10,8],J:[3,7,3,7,3],E:[15,20,15,20,15]}},
  sp:{T:1.6,once:1,snd:[[.15,'zChuff'],[1.2,'zThud']],dust:1.2,ch:{hipF:[0,25,55,-18,0],hipH:[0,35,-40,20,0],kneeF:[4,55,10,45,4],kneeH:[4,65,15,50,4],B:[0,-.13,.42,-.08,0],P:[0,-12,12,-8,0],H:[0,-8,8,-5,0],N:[0,-4,5,-2,0],T:[0,25,0,-20,0],TP:[0,30,5,-10,0],J:[0,5,15,5,0],E:[0,-8,10,0,0]}}},
 elephant:{walkSp:.65,runSp:1.7,notice:4,greet:2.5,cd:15,
  idle:{T:4,ch:{hip:[0,1,0,-1,0],knee:[3,4,3,2,3],B:[0,.025,.04,.025,0],P:[0,1,0,-1,0],R:[0,2,0,-2,0],H:[0,3,0,-3,0],N:[0,1,0,-1,0],T:[0,14,0,-14,0],J:[0,0,3,0,0],EF:[0,14,0,14,0],TR0:[0,5,0,-5,0],TR1:[0,10,0,-8,0],TR2:[0,18,0,-12,0]}},
  walk:{T:1.65,g:'heavy',sp:.65,ch:{hip:[20,0,-20,10,20],knee:[3,5,10,24,3],B:[0,.035,0,.035,0],P:[-2,1,-2,1,-2],R:[-4,0,4,0,-4],H:[2,-1,2,-1,2],N:[1,0,-1,0,1],T:[0,18,0,-18,0],EF:[0,8,0,8,0],TR0:[0,8,0,-8,0],TR1:[0,12,0,-12,0],TR2:[0,20,0,-20,0]}},
  run:{T:.95,g:'heavy',sp:1.7,ch:{hip:[30,0,-30,14,30],knee:[5,8,12,38,5],B:[0,.055,.015,.055,0],P:[-3,2,-3,2,-3],R:[-5,0,5,0,-5],H:[3,-2,3,-2,3],N:[2,0,-2,0,2],T:[0,22,0,-22,0],J:[0,3,0,3,0],EF:[0,14,0,14,0],TR0:[0,12,0,-12,0],TR1:[0,15,0,-15,0],TR2:[0,25,0,-25,0]}},
  sp:{T:2.4,once:1,snd:[[1.05,'zTrumpet']],spray:1.05,ch:{hipF:[0,-4,-8,-3,0],hipH:[0,2,4,2,0],knee:[3,6,3,5,3],B:[0,-.02,.04,.02,0],P:[0,-2,6,3,0],H:[0,-5,18,8,0],N:[0,0,8,4,0],T:[0,-15,0,15,0],J:[0,3,8,3,0],EF:[0,18,28,12,0],TR0:[0,20,72,30,0],TR1:[0,20,45,20,0],TR2:[0,12,-20,15,0]}}},
 giraffe:{walkSp:.9,runSp:2.8,notice:5,greet:2.8,cd:15,
  idle:{T:4.5,ch:{hip:[0,1,0,-1,0],knee:[2,3,2,3,2],B:[0,.025,.035,.025,0],P:[0,1,0,-1,0],R:[0,1.5,0,-1.5,0],H:[0,5,0,-5,0],N1:[0,2,0,-2,0],N2:[0,4,0,-4,0],T:[0,24,0,-24,0],J:[0,4,0,4,0],E:[0,10,0,-8,0]}},
  walk:{T:1.7,g:'w4',sp:.9,ch:{hip:[22,0,-22,12,22],knee:[3,5,9,30,3],B:[0,.035,0,.035,0],P:[-2,1,-2,1,-2],R:[-3,0,3,0,-3],H:[3,-2,3,-2,3],N1:[-3,2,-3,2,-3],N2:[3,-2,3,-2,3],T:[0,18,0,-18,0],E:[0,5,0,-5,0]}},
  run:{T:.92,g:'gal',sp:2.8,ch:{hipF:[35,0,-38,20,35],hipH:[40,-5,-42,24,40],kneeF:[5,10,18,55,5],kneeH:[7,15,25,65,7],B:[.02,.13,.04,.16,.02],P:[6,0,-7,2,6],R:[0,-2,0,2,0],H:[-5,0,5,0,-5],N1:[6,0,-6,0,6],N2:[-5,0,5,0,-5],T:[0,15,0,-15,0],J:[0,3,0,3,0],E:[10,15,10,15,10]}},
  sp:{T:3.6,once:1,snd:[[1.4,'zChew']],ch:{hipF:[0,16,22,12,0],hipH:[0,-5,-8,-4,0],kneeF:[2,16,23,12,2],kneeH:[2,5,8,5,2],B:[0,-.08,-.14,-.06,0],P:[0,-5,-8,-4,0],N1:[0,-30,-58,-28,0],N2:[0,-22,-48,-25,0],H:[0,15,28,12,0],T:[0,18,0,-18,0],J:[0,0,12,4,0],E:[0,-10,12,-5,0]}}},
 zebra:{walkSp:1,runSp:2.6,notice:4,greet:2.5,cd:15,
  idle:{T:3.5,ch:{hip:[0,1,0,-1,0],knee:[2,3,2,3,2],B:[0,.018,.025,.018,0],P:[0,1,0,-1,0],R:[0,1,0,-1,0],H:[0,6,0,-4,0],N:[0,3,0,-2,0],T:[0,30,0,-30,0],J:[0,4,0,4,0],E:[0,15,0,-10,0]}},
  walk:{T:1.25,g:'w4',sp:1,ch:{hip:[25,0,-25,13,25],knee:[3,6,10,38,3],B:[0,.025,0,.025,0],P:[-2,2,-2,2,-2],R:[-3,0,3,0,-3],H:[3,-2,3,-2,3],N:[2,-1,2,-1,2],T:[0,22,0,-22,0],E:[0,5,0,-5,0]}},
  run:{T:.72,g:'trot',sp:2.6,ch:{hip:[38,0,-40,20,38],knee:[6,12,20,60,6],B:[0,.09,0,.09,0],P:[-3,3,-3,3,-3],R:[-2,0,2,0,-2],H:[4,-4,4,-4,4],N:[2,-2,2,-2,2],T:[0,15,0,-15,0],J:[0,3,0,3,0],E:[8,12,8,12,8]}},
  // prance: the left front leg lifts in the first half, the right front in the second; the other stays planted
  sp:{T:1.8,once:1,snd:[[.2,'zBray'],[.85,'zHoof'],[1.7,'zHoof']],ch:{hipH:[0,-8,5,8,0],kneeH:[2,12,15,8,2],B:[0,.06,.025,.06,0],P:[0,6,0,4,0],R:[0,-4,0,4,0],H:[0,12,4,8,0],N:[0,8,0,5,0],T:[0,35,0,-25,0],J:[0,15,5,8,0],E:[0,-12,0,10,0]},
   fx:(t,o,ph)=>{const FH=[0,45,10,-12,0],FK=[2,65,30,8,2],a=Math.min(1,ph*2),b=Math.max(0,ph*2-1);o[ZNB]=ph<.5?zsmp(FH,a,0):0;o[ZNB+4]=ph<.5?zsmp(FK,a,0):2;o[ZNB+1]=ph>=.5?zsmp(FH,b,0):0;o[ZNB+5]=ph>=.5?zsmp(FK,b,0):2}}},
 hippo:{walkSp:.65,runSp:.95,notice:4,greet:2.5,cd:15,
  idle:{T:3.8,ch:{hip:[0,1,0,-1,0],knee:[3,4,3,4,3],B:[0,.022,.035,.022,0],P:[0,1,0,-1,0],R:[0,2,0,-2,0],H:[0,4,0,-3,0],N:[0,1,0,-1,0],T:[0,12,0,-12,0],J:[0,4,0,3,0],E:[0,10,0,-10,0]}},
  walk:{T:1.45,g:'heavy',sp:.65,ch:{hip:[18,0,-18,9,18],knee:[3,6,8,22,3],B:[0,.025,0,.025,0],P:[-1,1,-1,1,-1],R:[-5,0,5,0,-5],H:[2,-1,2,-1,2],N:[1,0,-1,0,1],T:[0,15,0,-15,0],E:[0,5,0,-5,0]}},
  run:{T:1.1,g:'heavy',sp:.95,ch:{hip:[24,0,-24,12,24],knee:[4,7,10,30,4],B:[0,.045,0,.045,0],P:[-2,2,-2,2,-2],R:[-5,0,5,0,-5],H:[3,-2,3,-2,3],N:[2,0,-2,0,2],T:[0,18,0,-18,0],E:[0,9,0,9,0]}},
  swim:{T:1.2,g:'trot',sp:.8,ch:{hip:[28,10,-28,-5,28],knee:[8,15,10,35,8],B:[0,.12,.06,.12,0],P:[2,5,-2,3,2],R:[-3,0,3,0,-3],H:[4,6,4,6,4],N:[2,3,2,3,2],T:[0,20,0,-20,0],E:[0,4,0,4,0]}},
  sp:{T:2.6,once:1,snd:[[1.25,'zYawn']],ch:{hip:[0,0,-2,0,0],knee:[3,5,4,5,3],B:[0,.015,.04,.015,0],P:[0,2,5,2,0],H:[0,8,22,10,0],N:[0,3,6,3,0],J:[0,25,68,30,0],T:[0,8,0,-8,0],E:[0,10,18,10,0]}}},
 bear:{walkSp:.8,runSp:2.7,notice:4,greet:2.5,cd:15,
  idle:{T:3.8,ch:{hip:[0,1,0,-1,0],knee:[4,5,4,3,4],B:[0,.025,.04,.025,0],P:[0,1,0,-1,0],R:[0,2,0,-2,0],H:[0,5,0,-4,0],N:[0,2,0,-2,0],T:[0,8,0,-8,0],J:[0,3,0,3,0],E:[0,8,0,-6,0],SY:[1,1.0125,1.025,1.0125,1]}},
  walk:{T:1.45,g:'heavy',sp:.8,ch:{hipF:[24,0,-24,12,24],hipH:[22,0,-22,10,22],kneeF:[4,7,12,35,4],kneeH:[4,6,10,30,4],B:[0,.035,0,.035,0],P:[-3,2,-3,2,-3],R:[-5,0,5,0,-5],H:[3,-2,3,-2,3],N:[1,0,-1,0,1],T:[0,10,0,-10,0],E:[0,4,0,-4,0]}},
  run:{T:.78,g:'bound',sp:2.7,ch:{hipF:[40,5,-42,24,40],hipH:[38,-5,-40,25,38],kneeF:[8,15,25,58,8],kneeH:[10,18,26,65,10],B:[.02,.10,.03,.13,.02],P:[8,0,-9,2,8],R:[0,-4,0,4,0],H:[-5,0,6,-2,-5],N:[3,0,-3,0,3],T:[0,8,0,-8,0],J:[3,8,3,8,3],E:[5,10,5,10,5]}},
  // stand and wave: the torso pivots at the pelvis so the hind paws stay planted
  sp:{T:3.2,once:1,plant:1,snd:[[.6,'zGrunt'],[2.2,'zHappy']],ch:{hipLF:[0,35,55,35,0],hipRF:[0,50,85,50,0],kneeLF:[4,25,40,25,4],kneeRF:[4,35,70,35,4],hipH:[0,-15,-25,-15,0],kneeH:[4,20,28,20,4],P:[0,30,65,30,0],R:[0,0,5,0,0],H:[0,-15,-35,-15,0],N:[0,-8,-18,-8,0],SH:[0,15,50,15,0],J:[0,5,15,5,0],E:[0,8,0,-5,0]},
   post:(t,a)=>{if(t>1.1&&t<2.1){const k=a.g.legs[1].knee;k.r[2]=k.r0[2]+Math.sin((t-1.1)*Math.PI*6)*18*ZD*Math.min(1,(t-1.1)*10,(2.1-t)*10)}}}},
 penguin:{walkSp:.45,runSp:.7,notice:4,greet:2.5,cd:15,
  idle:{T:2.6,ch:{hip:[0,0,2,0,0],knee:[3,4,3,4,3],B:[0,.012,.02,.012,0],P:[0,2,0,-2,0],R:[0,-3,0,3,0],H:[0,6,0,-5,0],HY:[0,8,0,-8,0],TP:[0,4,0,-4,0],BK:[0,3,0,3,0],FL:[0,8,0,8,0]}},
  walk:{T:.8,g:'bi',sp:.45,ch:{hip:[20,0,-20,10,20],knee:[3,6,10,18,3],B:[0,.018,0,.018,0],P:[-4,-2,-4,-2,-4],R:[-13,0,13,0,-13],H:[2,0,2,0,2],HR:[8,0,-8,0,8],FLL:[0,14,0,6,0],FLR:[0,6,0,14,0]}},
  swim:{T:.65,sp:1.6,ch:{hipL:[-12,-18,-12,-6,-12],hipR:[-12,-6,-12,-18,-12],knee:[10,20,10,20,10],B:[0,.025,0,-.025,0],P:[-78,-83,-78,-73,-78],R:[0,-5,0,5,0],H:[65,70,65,60,65],FL:[-20,45,70,5,-20],FS:[0,-25,-40,10,0]}},
  // greet: turn to Bolt, two little hops while flapping, happy head tilt
  sp:{T:1.6,once:1,snd:[[.1,'zChirp'],[.5,'zChirp']],ch:{knee:[3,12,3,12,3],FL:[0,55,10,55,0],HR:[0,0,12,12,0],BK:[0,10,0,10,0]},fx:(t,o)=>{const h=t<.8?Math.sin((t%.4)/.4*Math.PI)*.08:0;o[ZCI.B]+=h}},
  slide:{T:2.2,once:1,ch:{hip:[0,15,-25,-15,0],knee:[3,20,6,12,3],B:[0,-.08,-.20,-.12,0],P:[0,-35,-82,-35,0],H:[0,25,65,25,0],FL:[0,35,55,30,0],BK:[0,5,10,5,0]}}},
 monkey:{walkSp:1.05,runSp:3.5,notice:8,watch:5,greet:2,cd:12,
  idle:{T:2.6,ch:{hipF:[0,3,0,-3,0],kneeF:[0,4,0,4,0],hipH:[0,-2,0,2,0],kneeH:[0,4,0,4,0],B:[0,.018,.030,.018,0],P:[0,3,0,-3,0],R:[0,3,0,-3,0],H:[0,8,-4,5,0],HY:[0,18,0,-18,0],N:[0,4,-2,3,0],T:[0,30,0,-30,0],TC:[0,12,-8,12,0],J:[0,3,0,6,0],E:[0,8,0,-6,0],W:[0,5,0,-5,0]}},
  walk:{T:.95,g:'w4',sp:1.05,ch:{hipF:[32,0,-32,18,32],kneeF:[4,8,16,48,4],hipH:[28,0,-30,15,28],kneeH:[5,10,18,48,5],B:[0,.035,0,.035,0],P:[-3,4,-3,4,-3],R:[-5,0,5,0,-5],H:[4,-3,4,-3,4],HY:[0,5,0,-5,0],N:[2,-2,2,-2,2],T:[0,28,0,-28,0],TC:[0,8,0,-8,0],E:[0,4,0,-4,0],W:[0,-6,8,12,0]}},
  run:{T:.56,g:'mrun',sp:3.5,ch:{hipF:[55,10,-48,35,55],kneeF:[8,20,35,82,8],hipH:[48,-8,-52,32,48],kneeH:[10,25,38,88,10],B:[.025,.16,.045,.20,.025],P:[12,0,-15,5,12],R:[0,-4,0,4,0],H:[-8,0,10,-3,-8],HY:[0,3,0,-3,0],N:[5,0,-5,0,5],T:[0,18,0,-18,0],TP:[5,18,-12,10,5],TC:[-15,-25,-10,-20,-15],J:[5,10,5,10,5],E:[10,18,10,18,10],W:[5,-10,12,20,5],SZ:[1.04,1.08,.96,.92,1.04],SY:[.98,.96,1.03,1.05,.98]}},
  // stand upright, wave and chatter (wave and chatter loops ride on top between 1.2 and 2.1 s)
  sp:{T:3.2,once:1,plant:1,snd:[[.15,'zChirp'],[1.2,'zChatter'],[2.2,'zSqueak']],ch:{hipLF:[0,30,35,25,0],hipRF:[0,75,115,70,0],kneeLF:[0,35,45,30,0],kneeRF:[0,65,85,60,0],hipH:[0,48,42,50,0],kneeH:[0,20,12,25,0],P:[0,65,78,65,0],R:[0,-3,-5,3,0],H:[0,-40,-55,-40,0],HR:[0,-8,12,-8,0],N:[0,-15,-20,-15,0],T:[0,-18,18,-12,0],TP:[0,-35,-45,-30,0],TC:[0,-18,-25,-15,0],J:[0,8,24,12,0],E:[0,-8,12,-5,0]},
   post:(t,a)=>{const g=a.g;if(t>1.2&&t<2.0){const w=Math.min(1,(t-1.2)*10,(2.0-t)*10),p=((t-1.2)%.4)/.4,L=g.legs[1];
     L.hip.r[2]=L.hip.r0[2]-zsmp([25,40,25,10,25],p,1)*ZD*w;L.knee.r[1]=zsmp([-25,0,25,0,-25],p,1)*ZD*w;{const tg=L.knee.r0[0]+zsmp([75,85,75,85,75],p,1)*ZD;L.knee.r[0]+=(tg-L.knee.r[0])*w}if(L.wr)L.wr.r[2]=zsmp([-20,20,-20,20,-20],p,1)*ZD*w}
    if(t>1.2&&t<2.1){const p=((t-1.2)%.3)/.3;if(g.jaw)g.jaw.r[0]=zsmp([4,24,8,20,4],p,1)*ZD;g.head.r[0]-=zsmp([0,3,0,-3,0],p,1)*ZD;g.ears.forEach(e=>e.r[0]-=zsmp([0,5,0,-5,0],p,1)*ZD)}}}}};
for(const k in ZCL)for(const c of ['idle','walk','run','swim','sp','slide'])if(ZCL[k][c])ZCL[k][c]=zClip(ZCL[k][c]);
// sounds for the greetings (all synthesized, quiet)
Object.assign(SFX,{
 zRoar:()=>{tone(140,95,.7,'sawtooth',.06);tone(210,120,.6,'square',.025,.05);noise(.6,900,300,.05)},
 zChuff:()=>{noise(.12,1200,500,.05);noise(.12,1200,500,.05,.18)},
 zThud:()=>{tone(90,55,.15,'sine',.08);noise(.1,600,200,.05)},
 zTrumpet:()=>{tone(392,523,.25,'sawtooth',.05);tone(523,659,.45,'sawtooth',.05,.22);tone(784,700,.3,'square',.025,.4)},
 zChew:()=>{for(let i=0;i<4;i++)noise(.05,2400,1200,.035,i*.16)},
 zBray:()=>{for(let i=0;i<4;i++)tone(i%2?520:330,i%2?380:460,.14,'sawtooth',.04,i*.15)},
 zHoof:()=>{noise(.04,3000,1500,.06);tone(700,500,.05,'square',.03)},
 zYawn:()=>{tone(180,90,1.1,'sawtooth',.045);noise(.9,500,200,.03)},
 zGrunt:()=>{tone(120,80,.3,'sawtooth',.06);noise(.2,600,250,.04)},
 zHappy:()=>{tone(784,784,.1,'sine',.05);tone(1046,1046,.16,'sine',.05,.1)},
 zChirp:()=>{tone(1500,2300,.09,'sine',.05);tone(1900,2600,.08,'sine',.04,.1)},
 zChatter:()=>{for(let i=0;i<6;i++)tone(900+Math.random()*500,1400+Math.random()*500,.07,'square',.025,i*.14)},
 zSqueak:()=>{tone(1200,2200,.14,'sine',.05)}});

// ----- per-animal state: wander, notice Bolt, greet, special -----
function addAnimal(kind,cx,cz,r){const g=zRig(kind),A=ZCL[kind];
 const a={kind,g,n:g.n,x:cx+(Math.random()-.5)*r,z:cz+(Math.random()-.5)*r,yaw:Math.random()*6,tx:cx,tz:cz,cx,cz,r,spd:0,wait:Math.random()*4,scare:0,
  cl:A.idle,pc:null,ct:Math.random()*3,pt:0,bw:1,o:new Float32Array(ZNO),o2:new Float32Array(ZNO),ly:0,lp:0,lr:0,cd:Math.random()*5,st:'wander',stT:0,blink:2+Math.random()*3,bt:0,snd:0,jy:0,vy:0};
 ANIMALS.push(a);return a}
function zSet(a,C){if(a.cl===C)return;a.pc=a.cl;a.pt=a.ct;a.cl=C;a.ct=0;a.bw=0;a.snd=0}
function zFace(a,yaw,rate,dt){a.yaw=angLerp(a.yaw,yaw,Math.min(1,dt*rate))}
function zooStep(a,dt,dP){const A=ZCL[a.kind],g=a.g,L=g.L,d=Math.sqrt(dP)/ZSC,big=L.Lb*.5;a.cd-=dt;
 const water=(a.kind==='hippo'||a.kind==='penguin')&&H(a.x,a.z)<-.15;
 const toB=Math.atan2(P.x-a.x,P.z-a.z);let rel=toB-a.yaw;rel=Math.atan2(Math.sin(rel),Math.cos(rel));
 let want=0,look=0;
 if(a.st==='sp'){a.stT+=dt;want=0;if(a.stT>=a.cl.T){a.st='wander';a.wait=1.5+Math.random()*2;a.cd=A.cd}}
 else if(a.scare>0){a.scare-=dt;a.st='wander';a.wait=0;want=A.runSp}
 else if(state==='play'&&d<A.notice+big&&a.cd<=0){
  if(a.st!=='notice'){a.st='notice';a.stT=0}a.stT+=dt;look=1;
  // monkeys only stop to watch inside 5 m and come a little closer inside 3 m
  const watch=A.watch?d<A.watch+big:true;want=0;
  if(A.watch&&!watch){a.st='wander';look=1}
  else{if(a.stT>.35)zFace(a,toB,a.kind==='monkey'?2.1:1.2,dt);
   if(a.kind==='monkey'&&d>A.greet+.85&&d<3.2&&a.stT>.4){want=.65;a.tx=P.x;a.tz=P.z}
   if((d<A.greet+big||a.stT>3)&&a.stT>.6&&Math.abs(rel)<.9){a.st='sp';a.stT=0;zSet(a,A.sp);a.cd=A.cd}}}
 else if(a.st==='notice'){a.st='wander';a.wait=3}
 if(a.st==='wander'&&a.scare<=0){if(a.wait>0){a.wait-=dt}else{const dx=a.tx-a.x,dz=a.tz-a.z,dd=Math.hypot(dx,dz);
   if(dd<1){a.wait=2+Math.random()*6;const ang=Math.random()*6.283,rr=Math.random()*a.r;a.tx=a.cx+Math.cos(ang)*rr;a.tz=a.cz+Math.sin(ang)*rr}else{want=water&&A.swim?A.swim.sp:A.walkSp;zFace(a,Math.atan2(dx,dz),2,dt)}}}
 if(a.scare>0){const dx=a.tx-a.x,dz=a.tz-a.z;if(Math.hypot(dx,dz)>1)zFace(a,Math.atan2(dx,dz),3,dt)}
 if(want>0&&a.st==='notice'){zFace(a,Math.atan2(a.tx-a.x,a.tz-a.z),3,dt)}
 a.spd+=(want*ZSC-a.spd)*Math.min(1,dt*3);
 if(a.spd>.02){a.x+=Math.sin(a.yaw)*a.spd*dt;a.z+=Math.cos(a.yaw)*a.spd*dt}
 // pick the clip
 if(a.st!=='sp'){const v=a.spd/ZSC;let C=A.idle;if(water&&A.swim&&v>.05)C=A.swim;else if(v>A.walkSp*1.45&&A.run)C=A.run;else if(v>.06)C=A.walk;zSet(a,C)}
 const C=a.cl,ts=C.sp&&!C.once?clamp(a.spd/ZSC/C.sp,.45,1.7):1;a.ct+=dt*ts;a.pt+=dt;a.bw=Math.min(1,a.bw+dt/.25);
 if(C.snd)for(let i=a.snd;i<C.snd.length;i++){if(a.ct>=C.snd[i][0]){a.snd=i+1;if(d<14)SFX[C.snd[i][1]]()}else break}
 // head tracking toward Bolt (head turns before the body)
 const ty=look?clamp(rel,-1.1,1.1):0,tp=look?(a.kind==='lion'?8:3):0;a.ly+=(ty-a.ly)*Math.min(1,dt*6);a.lp+=(tp-a.lp)*Math.min(1,dt*4);
 zEval(C,a.ct,a.o,a);if(a.bw<1&&a.pc){zEval(a.pc,a.pt,a.o2,a);const w=a.bw*a.bw*(3-2*a.bw);for(let i=0;i<ZNO;i++)a.o[i]=a.o2[i]+(a.o[i]-a.o2[i])*w}
 zApply(a,a.o,C);
 if(C.post)C.post(a.ct,a);
 if(C.dust&&a.ct>=C.dust&&a.ct-dt*ts<C.dust&&d<20)emit(a.x+Math.sin(a.yaw)*1.2,.2,a.z+Math.cos(a.yaw)*1.2,4,DUST,2,.4,.5,1,1);
 if(C.spray&&a.ct>=C.spray&&a.ct-dt*ts<C.spray&&g.trunk.length&&d<20){const W=g.trunk[3].W;emit(W[12],W[13],W[14],S.gfx==='low'?6:14,SPLASH,4,.6,.35,6,4)}
 // blink
 a.blink-=dt;if(a.blink<0){a.bt=.12;a.blink=2.5+Math.random()*2.5}if(a.bt>0)a.bt-=dt;g.eyes.s[1]=a.bt>0?.15:1;
 const gy=Math.max(H(a.x,a.z),water?-.4:0);g.n.p=[a.x,gy,a.z];g.n.r=[0,a.yaw,0]}
function zApply(a,o,C){const g=a.g,L=g.L,v=g.v,I=ZCI;
 v.p[0]=0;v.p[1]=L.cy+o[I.B];v.p[2]=0;v.r[0]=L.vr-o[I.P]*ZD;v.r[1]=0;v.r[2]=o[I.R]*ZD;g.body.s=[1,o[I.SY]||1,o[I.SZ]||1];
 const nk=g.neck;if(nk.length===1){nk[0].r[0]=nk[0].r0[0]-o[I.N]*ZD;nk[0].r[1]=a.ly*.35}else if(nk.length===2){nk[0].r[0]=nk[0].r0[0]-(o[I.N1]+o[I.N])*ZD;nk[1].r[0]=nk[1].r0[0]-o[I.N2]*ZD;nk[0].r[1]=a.ly*.25;nk[1].r[1]=a.ly*.2}
 const h=g.head,hy=nk.length?.6:1;h.r[0]=h.r0[0]-(o[I.H]+a.lp)*ZD;h.r[1]=h.r0[1]+o[I.HY]*ZD+a.ly*(nk.length===2?.55:hy);h.r[2]=h.r0[2]+(o[I.HR]+a.lr)*ZD;
 if(g.jaw)g.jaw.r[0]=g.jaw.r0[0]+(o[I.J]+o[I.BK])*ZD;
 g.ears.forEach((e,i)=>{e.r[0]=e.r0[0]-o[I.E]*ZD;e.r[1]=e.r0[1]+(i?1:-1)*o[I.EF]*ZD});
 g.legs.forEach((l,i)=>{l.hip.r[0]=l.hip.r0[0]-o[ZNB+i]*ZD;l.hip.r[1]=l.hip.r0[1];l.hip.r[2]=l.hip.r0[2]-(i===1?o[I.SH]*ZD:0);l.knee.r[0]=l.knee.r0[0]+o[ZNB+4+i]*ZD;l.knee.r[1]=l.knee.r0[1];l.knee.r[2]=l.knee.r0[2];
  if(l.wr){l.wr.r[0]=l.wr.r0[0]+o[I.W]*ZD;l.wr.r[2]=0}});
 g.tail.forEach((t,s)=>{t.r[1]=-o[ZNT+s]*ZD;t.r[0]=t.r0[0]+(s===0?o[I.TP]*ZD:0)+o[I.TC]*ZD});
 const TRC=[I.TR0,I.TR1,I.TR1,I.TR2];g.trunk.forEach((t,s)=>{t.r[0]=t.r0[0]-o[TRC[s]]*ZD});
 g.flip.forEach((f,i)=>{const s=i?-1:1;f.r[2]=f.r0[2]+s*(o[I.FL]+(i?o[I.FLR]:o[I.FLL]))*ZD;f.r[0]=f.r0[0]-o[I.FS]*ZD});
 // keep the hind feet planted when the body rears up (bear wave, monkey stand)
 if(C.plant){const hp=g.legs[2];if(hp){const pr=v.r[0],hpP=L.hips[2].p,cs=Math.cos(pr),sn=Math.sin(pr),
   rot=(y,z,t)=>[y*Math.cos(t)-z*Math.sin(t),y*Math.sin(t)+z*Math.cos(t)];
   let[ky,kz]=rot(-hp.kl,0,hp.hip.r[0]);const lf=L.cy-(-hpP[1])-hp.kl;let[fy,fz]=rot(-lf,0,hp.hip.r[0]+hp.knee.r[0]);fy+=ky;fz+=kz;fy+=hpP[1];fz+=hpP[2];
   const[wy,wz]=[fy*cs-fz*sn,fy*sn+fz*cs];const[ry,rz]=rot(-lf-hp.kl+hpP[1],hpP[2],L.vr);v.p[1]=-wy;v.p[2]=rz-wz}}}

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
  zooStep(a,dt,dP)}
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
    g.add(BOX,col(0x111111),[.09,1.4,.118],[.11,.035,.006]);g.add(BOX,col(0xffffff),[.09,1.4,.122],[.075,.006,.002])}});const root=addRoot(node(pp.body)),legM=pp.leg,armM=pp.arm;root.s=[1.14,1.14,1.14];
   const p={root,legL:kid(root,legM,[.09,.92,0]),legR:kid(root,legM,[-.09,.92,0]),armL:kid(root,armM,[.21,1.48,0]),armR:kid(root,armM,[-.21,1.48,0])};p.book=kid(p.armL,bookM,[0,-.6,.08]);
   p.helmet=kid(root,build(g=>g.add(SPHM,col(0xf4f6f8),[0,1.83,-.01],[.135,.1,.15])));p.helmet.vis=k==='ride';if(k==='ride')p.book.vis=false;pair.people.push(p);
   if(k!=='walk'){const b=addRoot(node(bikeM));b.s=[1.14,1.14,1.14];pair.bikes.push(b)}}
  MISS.push(pair)})})();
// v51: only one pair is out at a time, and sometimes none, so meeting them is a treat.
// They never appear or leave while the player can see them.
const MSCH={on:-1,t:40+Math.random()*60};
function missSched(dt){MSCH.t-=dt;if(MSCH.t>0)return;const seen=m=>m&&!SPACE.on&&dist2(m.cx,m.cz,eye[0],eye[2])<300;
 if(MSCH.on>=0){if(seen(MISS[MSCH.on])){MSCH.t=8;return}MSCH.on=-1;MSCH.t=120+Math.random()*120}
 else{const i=Math.random()*MISS.length|0;if(seen(MISS[i])){MSCH.t=8;return}MSCH.on=i;MSCH.t=150+Math.random()*90}}
// v51: walking up to them gets a wave and an invisible shield that blocks the next 5 hits
function missShield(){if(state!=='play')return;SHLD.hits=5;SHLD.t=600;SHLD.cd=90;if(SHX.inst)SHX.give();
 tone(523,1046,.5,'sine',.05);tone(659,1318,.5,'sine',.04,.12);tone(784,1568,.6,'sine',.035,.24);
 toast('🛡️ The missionaries gave you a shield! It blocks the next 5 hits.',4.5)}
function stepMissionaries(dt){missSched(dt);if(MISSG.inst)MISSG.hide();SHLD.cd-=dt;if(SHLD.t>0){SHLD.t-=dt;if(SHLD.t<=0)SHLD.hits=0}
 for(const m of MISS){if(MISSG.ready>1&&m.k==='ride'){m.k='bike';m.spd=1.3;m.people.forEach(p=>{p.helmet.vis=false;p.book.vis=true})}const vis=MISS.indexOf(m)===MSCH.on&&!SPACE.on&&dist2(m.cx,m.cz,eye[0],eye[2])<280;m.people.forEach(p=>p.root.vis=vis);m.bikes.forEach(b=>b.vis=vis);if(!vis)continue;
 m.cool-=dt;const c0=pedPos(m);const dP=dist2(P.x,P.z,c0[0],c0[1]);
 if(dP<16&&P.y<WALK+10&&m.cool<=0&&state==='play'){if(m.wave<=0){tone(660,880,.12,'triangle',.06);tone(880,660,.14,'triangle',.05,.15);if(SHLD.cd<=0)m.give=.55}m.wave=Math.max(m.wave,.6)}
 if(m.give>0){m.give-=dt;if(m.give<=0)missShield()}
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
  p.armR.r[2]=wv?Math.sin(time*9+j)*.35:0;
  if(MISSG.ready&&MISSG.put(j,p.root.p[0],WALK,p.root.p[2],p.root.r[1],wv,m.wave>0?0:m.spd,dt))p.root.vis=false})}}

// ---------------- robot animal transformations ----------------
const ANIM={
 eagle:{name:'Robo-Eagle',cat:'fly',desc:'Soars through the sky. Fast and free.',a1:'Swoop',r:2,h:2,ctr:1.2,cd:15,ch:5.5},
 shark:{name:'Robo-Shark',cat:'swim',desc:'Swims deep in the ocean. No submarine needed!',a1:'Chomp',r:2,h:1.6,ctr:1,cd:14,ch:4.5},
 trex:{name:'Robo-T-Rex',cat:'walk',desc:'A giant dinosaur! Stomp around and ROAR.',a1:'Roar',spd:13.5,jump:11,r:2.2,h:5.5,ctr:3,cd:17,ch:7.5},
 cheetah:{name:'Robo-Cheetah',cat:'walk',desc:'The fastest runner on the island.',a1:'Dash',spd:20,jump:13,r:1.2,h:2.2,ctr:1.2,cd:11,ch:4.5},
 bear:{name:'Robo-Bear',cat:'walk',desc:'Big, strong and fluffy (but metal).',a1:'Swipe',spd:7.8,jump:12,r:1.6,h:3,ctr:1.6,cd:12,ch:5},
 kangaroo:{name:'Robo-Kangaroo',cat:'hop',desc:'Bounces super high with every hop.',a1:'Mega hop',spd:11.1,jump:22,r:1.2,h:3.4,ctr:1.8,cd:12,ch:5.5},
 elephant:{name:'Robo-Elephant',cat:'walk',desc:'Sprays water from its trunk!',a1:'Spray',spd:7.3,jump:9,r:2.6,h:5,ctr:2.6,cd:16,ch:7}};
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
// ---------- Bolt's robot-animal forms v2: ChatGPT's Part 2 construction and animation bible ----------
// built in meters around the torso center; RS = game units per meter for each form (keeps its size in the world)
const RS={trex:2.08,cheetah:1.69,bear:1.62,elephant:1.82,kangaroo:1.68,eagle:1.86,shark:1.28};
const RNV=0x19283F,RJT=0x34465D,RWH=0xF2F2F7,RWS=0xB9C3D5,RPI=0x8696AA,REH=0x102237,RMO=0x172231,RIV=0xF5E3C7;
// Bolt's own paint: the default red/blue/cyan map to ChatGPT's exact shades; custom paint carries over
function rPal(c){const d=c.main===0xd62828&&c.second===0x1d4ed8;return{R:d?0xF12632:c.main,B:d?0x1655C9:c.second,BS:d?0x15388D:c.second,C:c.eyes===0x67f0ff?0x00DFFF:c.eyes}}
const ra=(g,hex,pos,s,rot,rd)=>g.add(RB(s[0],s[1],s[2],Math.min(s[0],s[1],s[2])*(rd||.16)),col(hex),pos,O3,rot||Z3,PANEL);
const rgl=(g,hex,pos,s,rot)=>g.add(RB(s[0],s[1],s[2],Math.min(s[0],s[1],s[2])*.3),col(hex,1),pos,O3,rot||Z3);
const rdk=(g,hex,pos,d,dep,gl,ax)=>g.add(CYL20,col(hex,gl||0),pos,[d/2,dep,d/2],ax==='z'?[Math.PI/2,0,0]:[0,0,Math.PI/2]);
function rcore(g,C,pos,s,dc,dr,hous,hc){if(hous)rdk(g,hc,pos,hous,.16);const x=pos[0]+s*.09;rdk(g,C,[x,pos[1],pos[2]],dc,.03,1);if(dr)g.add(zbandP(dr/2,dr/2,2,-Math.PI,Math.PI,.014,0),col(C,1),[x+s*.004,pos[1],pos[2]],O3,[0,Math.PI/2,0])}
function reyes(g,C,x,y,z,hs,es,yaw){for(const s of [-1,1]){ra(g,REH,[s*x,y,z],hs,[0,s*(yaw||.25),0]);rgl(g,C,[s*(x+hs[0]*.45),y,z+.01],es,[0,s*(yaw||.25),0])}}
const rtooth=(g,pos,up)=>g.add(CONE7,col(RWH),pos,[.035,.09,.035],[up?0:Math.PI,0,0]);

// ----- the four forms (meters) -----
const RSP={};
RSP.trex={cy:1.48,vr:-8,legs:2,cat:'walk',
 torso:(g,p)=>{ra(g,RNV,Z3,[.72,.76,1.05]);ra(g,p.R,[0,.2,0],[.84,.52,1.08]);ra(g,p.BS,[0,-.28,.06],[.64,.32,.80]);for(let i=0;i<3;i++)rgl(g,p.C,[0,.1-i*.08,.535],[.18,.025,.02]);
  for(const s of [-1,1]){rcore(g,p.C,[s*.42,-.19,-.15],s,.20,.32,.56,p.B);rdk(g,RWH,[s*.4,.10,.39],.24,.12)}},
 neck:{p:[0,.30,.44],r:-12,m:(g,p)=>{ra(g,RJT,[0,.1,.1],[.44,.40,.42]);ra(g,p.R,[0,.22,.22],[.52,.36,.48])}},
 head:{p:[0,.42,.38],r:5,m:(g,p)=>{ra(g,p.R,[0,.05,0],[.68,.54,.94]);ra(g,RMO,[0,-.2,.08],[.50,.12,.68]);reyes(g,p.C,.33,.12,.08,[.04,.14,.26],[.025,.07,.18]);
  for(let i=0;i<6;i++)rtooth(g,[(i%2?1:-1)*.21,-.24,.38-i*.09],0)}},
 jaw:{p:[0,-.14,-.31],r:3,m:(g,p)=>{ra(g,RWH,[0,-.1,.38],[.61,.22,.82]);for(let i=0;i<6;i++)rtooth(g,[(i%2?-1:1)*.2,.02,.7-i*.09],1)}},
 arms:{p:[.35,.10,.39],rs:-25,re:65,ul:.24,fl:.22,up:(g,p)=>ra(g,p.R,[0,-.11,0],[.16,.26,.19]),fo:(g,p)=>{ra(g,p.B,[0,-.11,0],[.13,.24,.15]);ra(g,RJT,[0,-.26,.04],[.16,.12,.20]);for(const s of [-1,1])g.add(CONE7,col(RWS),[s*.05,-.3,.12],[.03,.08,.03],[Math.PI/2+.4,0,0])}},
 hind:{p:[.36,-.19,-.15],r:18,kr:44,ul:.60,ll:.55,up:(g,p)=>ra(g,p.R,[0,-.27,0],[.31,.66,.39]),lo:(g,p)=>{rdk(g,RJT,[0,0,0],.24,.36);ra(g,p.R,[0,-.275,0],[.25,.55,.29])},
  ft:(g,p)=>{ra(g,p.B,[0,-.04,0],[.29,.22,.29]);ra(g,p.B,[0,-.2,.12],[.39,.18,.58]);for(let i=-1;i<=1;i++)ra(g,RWS,[i*.12,-.22,.45],[.11,.13,.18])},sole:.29},
 tail:{p:[0,-.04,-.52],d:[0,.1,.2,.3],m:[1,.75,.55,.35],segs:[[.6,5,(g,p)=>{ra(g,p.R,[0,0,-.3],[.43,.41,.65]);for(const s of [-1,1])rgl(g,p.C,[s*.218,.06,-.3],[.02,.04,.24])}],
  [.52,-5,(g,p)=>{ra(g,p.R,[0,0,-.26],[.30,.29,.55]);for(const s of [-1,1])rgl(g,p.C,[s*.153,.05,-.26],[.02,.035,.18])}],[.42,-4,(g,p)=>ra(g,p.R,[0,0,-.21],[.18,.18,.45])],[.2,0,(g,p)=>ra(g,p.B,[0,0,-.1],[.10,.12,.23])]]}};
RSP.cheetah={cy:.86,vr:0,legs:4,cat:'walk',
 torso:(g,p)=>{ra(g,RNV,Z3,[.36,.43,1.18]);ra(g,p.R,[0,.16,0],[.44,.26,1.08]);ra(g,p.R,[0,0,.38],[.47,.49,.48]);ra(g,p.B,[0,.02,-.38],[.43,.40,.42]);ra(g,RWH,[0,-.2,0],[.31,.19,.74]);
  for(const s of [-1,1]){rgl(g,p.C,[s*.225,.13,-.05],[.02,.035,.27]);rcore(g,p.C,[s*.25,-.06,.43],s,.13,0,.34,RWH);rcore(g,p.C,[s*.23,-.07,-.44],s,0,.18,.30,RWH)}},
 neck:{p:[0,.15,.52],r:-8,m:(g,p)=>{ra(g,RJT,[0,.05,.06],[.24,.27,.27]);ra(g,p.R,[0,.1,.13],[.30,.25,.31])}},
 head:{p:[0,.12,.24],r:3,m:(g,p)=>{ra(g,p.R,Z3,[.34,.34,.49]);ra(g,RWH,[0,-.07,.2],[.27,.19,.23]);ra(g,RNV,[0,-.02,.32],[.12,.10,.08]);reyes(g,p.C,.16,.06,.06,[.025,.10,.19],[.015,.05,.15],.3)}},
 jaw:{p:[0,-.10,-.13],r:0,m:(g,p)=>ra(g,RWH,[0,-.03,.22],[.25,.09,.25])},
 ears:{p:[.13,.13,-.10],out:10,m:(g,p)=>g.add(TBX(.12,.02,.09,.02,.14,0),col(RNV),[0,.07,0],O3,Z3,PANEL)},
 front:{p:[.22,-.06,.43],r:5,kr:12,ul:.34,ll:.34,up:(g,p)=>ra(g,p.B,[0,-.15,0],[.13,.38,.17]),lo:(g,p)=>{rdk(g,RJT,Z3,.15,.17);ra(g,p.R,[0,-.17,0],[.11,.34,.13])},
  ft:(g,p)=>{rdk(g,RJT,Z3,.11,.14);ra(g,p.B,[0,-.05,.05],[.17,.11,.24]);for(let i=-1;i<=1;i++)ra(g,RWS,[i*.05,-.07,.18],[.045,.055,.08]);rgl(g,p.C,[0,-.01,.12],[.08,.018,.04])},sole:.105},
 hind:{p:[.20,-.07,-.44],r:20,kr:44,ul:.34,ll:.33,up:(g,p)=>ra(g,p.B,[0,-.15,0],[.19,.38,.23]),lo:(g,p)=>{rdk(g,RJT,Z3,.15,.21);ra(g,p.R,[0,-.165,0],[.12,.33,.15])},ft:null,sole:.105},
 tail:{p:[0,.08,-.58],d:[0,.12,.24,.36],m:[1,1,1,1],segs:[[.31,8,(g,p)=>ra(g,p.R,[0,0,-.15],[.13,.14,.31])],[.30,-12,(g,p)=>{ra(g,p.R,[0,0,-.15],[.10,.10,.30]);rgl(g,p.C,[0,.05,-.15],[.025,.02,.18])}],
  [.25,5,(g,p)=>ra(g,p.B,[0,0,-.12],[.07,.08,.25])],[.16,0,(g,p)=>rgl(g,p.C,[0,0,-.08],[.07,.07,.16])]]}};
RSP.bear={cy:1.19,vr:-2,legs:4,cat:'walk',
 torso:(g,p)=>{ra(g,RNV,Z3,[.83,.80,1.35]);ra(g,p.R,[0,.22,0],[.99,.45,1.42]);ra(g,p.B,[0,-.3,0],[.74,.31,1.13]);ra(g,RWH,[0,0,.58],[.79,.61,.41]);rdk(g,p.C,[0,.05,.79],.21,.03,1,'z');
  for(const s of [-1,1]){rgl(g,p.C,[s*.5,.25,-.1],[.02,.045,.27]);ra(g,RWH,[s*.46,-.08,-.47],[.26,.45,.49]);rcore(g,p.C,[s*.58,-.18,-.47],s,.13,0,.33,RJT)}},
 neck:{p:[0,.15,.65],r:-5,m:(g,p)=>ra(g,RJT,[0,.05,.08],[.48,.36,.38])},
 head:{p:[0,.15,.24],r:0,m:(g,p)=>{ra(g,p.R,Z3,[.65,.56,.63]);ra(g,RWH,[0,-.1,.27],[.44,.28,.34]);ra(g,RNV,[0,-.02,.44],[.18,.13,.10]);reyes(g,p.C,.3,.09,.12,[.035,.13,.22],[.02,.065,.16])}},
 jaw:{p:[0,-.13,-.19],r:0,m:(g,p)=>ra(g,RWS,[0,-.05,.32],[.39,.14,.31])},
 ears:{p:[.23,.24,-.10],out:8,m:(g,p)=>{ra(g,RJT,[0,.08,0],[.18,.19,.11]);ra(g,p.B,[0,.08,.05],[.11,.12,.035])}},
 front:{p:[.42,-.15,.46],r:5,kr:12,ul:.43,ll:.39,up:(g,p,s)=>{ra(g,RNV,[0,-.2,0],[.30,.47,.37]);ra(g,RWH,[s*.13,-.02,0],[.29,.67,.61]);rcore(g,p.C,[s*.2,.0,0],s,.22,.32,.43,p.B)},
  lo:(g,p)=>{rdk(g,RJT,Z3,.23,.36);ra(g,p.B,[0,-.195,0],[.35,.39,.42])},
  ft:(g,p)=>{ra(g,RNV,[0,-.08,.06],[.39,.20,.47]);for(let i=-1;i<=1;i++){ra(g,RPI,[i*.12,-.12,.32],[.09,.12,.16]);rgl(g,p.C,[i*.12,-.07,.33],[.025,.02,.10])}},sole:.18},
 hind:{p:[.39,-.18,-.47],r:12,kr:24,ul:.40,ll:.36,up:(g,p)=>ra(g,RNV,[0,-.18,0],[.30,.44,.36]),lo:(g,p)=>{rdk(g,RJT,Z3,.23,.33);ra(g,p.B,[0,-.18,0],[.32,.36,.37])},
  ft:(g,p)=>{ra(g,RNV,[0,-.08,.05],[.34,.18,.42]);for(let i=-1;i<=1;i++)ra(g,RPI,[i*.1,-.11,.27],[.08,.1,.13])},sole:.17},
 tail:{p:[0,.08,-.71],d:[0],m:[1],segs:[[.24,10,(g,p)=>ra(g,p.R,[0,0,-.1],[.17,.17,.24])]]}};
RSP.elephant={cy:1.65,vr:0,legs:4,cat:'walk',
 torso:(g,p)=>{ra(g,RNV,Z3,[1.2,1.2,1.9]);ra(g,p.R,[0,.33,0],[1.38,.66,2.0]);ra(g,p.B,[0,-.45,0],[1.12,.43,1.56]);ra(g,RWH,[0,0,.88],[1.02,.72,.52]);
  for(const s of [-1,1]){ra(g,p.R,[s*.6,.05,-.75],[.28,.66,.70]);ra(g,RWH,[s*.62,-.1,.65],[.35,.69,.68]);rcore(g,p.C,[s*.8,-.35,.65],s,.22,.35,.46,p.B);
   ra(g,RWH,[s*.6,-.1,-.68],[.34,.62,.68]);rcore(g,p.C,[s*.78,-.35,-.68],s,.17,0,.39,RJT);rgl(g,p.C,[s*.695,.38,0],[.02,.05,.32])}},
 neck:{p:[0,.23,.90],r:3,m:(g,p)=>ra(g,RJT,[0,.05,.1],[.79,.59,.49])},
 head:{p:[0,.22,.35],r:0,m:(g,p)=>{ra(g,RNV,Z3,[.77,.79,.85]);ra(g,p.R,[0,.22,0],[.88,.42,.83]);ra(g,RWH,[0,-.05,.33],[.79,.57,.30]);reyes(g,p.C,.36,.14,.25,[.035,.14,.24],[.025,.075,.18],.35);
  for(const s of [-1,1]){zseg(g,col(RIV),[s*.28,-.23,.34],[s*.31,-.42,.6],.065,.055);zseg(g,col(RIV),[s*.31,-.42,.6],[s*.29,-.36,.8],.055,.03)}}},
 jaw:{p:[0,-.20,-.23],r:0,m:(g,p)=>ra(g,RJT,[0,-.05,.3],[.55,.22,.38])},
 ears:{p:[.40,.17,-.14],flap:30,m:(g,p,s)=>{ra(g,RWH,[s*.06,-.12,-.35],[.17,.96,.82]);ra(g,p.B,[s*.11,-.12,-.35],[.08,.75,.63]);rdk(g,RJT,Z3,.25,.17);
  g.add(zbandP(.33,.42,2.2,-1.9,1.9,.016,0),col(p.C,1),[s*.155,-.12,-.35],O3,[0,Math.PI/2,0])}},
 trunk:{p:[0,-.16,.44],r:[-15,-18,-28,-45],nz:-20,segs:[[.33,.34,.36],[.29,.30,.32],[.25,.26,.29],[.20,.21,.26]],
  m:(g,p,s,i)=>{rdk(g,RNV,Z3,s[0]*.75,s[2]*.6,0,'x');ra(g,p.B,[0,-s[1]*.5,0],[s[0],s[1]+.02,s[2]]);g.add(zbandP(s[0]/2*1.04,s[2]/2*1.04,2.4,Math.PI*.15,Math.PI*.85,.016,0),col(p.C,1),[0,-s[1]*.5,0],O3,[Math.PI/2,0,0])},
  nzm:(g,p)=>{rdk(g,RJT,[0,-.09,0],.17,.18,0,'y');g.add(zbandP(.075,.075,2,-Math.PI,Math.PI,.014,0),col(p.C,1),[0,-.17,0],O3,[Math.PI/2,0,0])}},
 front:{p:[.54,-.35,.65],r:2,kr:8,ul:.54,ll:.44,up:(g,p)=>ra(g,RJT,[0,-.24,0],[.40,.58,.47]),lo:(g,p)=>{rdk(g,p.B,Z3,.29,.47);ra(g,RWH,[0,-.22,0],[.44,.44,.48])},
  ft:(g,p)=>{ra(g,p.B,[0,-.1,.04],[.49,.24,.56]);for(let i=-1;i<=1;i++)ra(g,RWS,[i*.15,-.13,.3],[.12,.13,.11])},sole:.22},
 hind:{p:[.50,-.35,-.68],r:4,kr:10,ul:.52,ll:.42,up:(g,p)=>ra(g,RJT,[0,-.23,0],[.38,.56,.45]),lo:(g,p)=>{rdk(g,p.B,Z3,.29,.44);ra(g,RWH,[0,-.21,0],[.41,.42,.45])},ft:null,sole:.22},
 tail:{p:[0,.12,-1.0],d:[0,.12,.24],m:[1,.8,.6],segs:[[.32,-15,(g,p)=>ra(g,p.B,[0,0,-.15],[.11,.12,.32])],[.24,0,(g,p)=>ra(g,RJT,[0,0,-.11],[.08,.10,.24])],[.14,0,(g,p)=>ra(g,p.B,[0,0,-.06],[.12,.14,.14])]]}};

// build one form: returns the old ANI shape (root, legs, tail, jaw, head, trunk) plus the full rig in .rg
function rRig(id,c){const q=RSP[id],p=rPal(c),S=RS[id],root=node(),o={root,legs:[],wings:[],tail:null,jaw:null};
 const M=fn=>ownMesh(g=>fn(g));const R0=k=>{k.r0=k.r.slice();return k};
 const g={id,q,S,root,legs:[],arms:[],tail:[],trunk:[],ears:[],neck:[]};
 g.body=kid(root,M(gg=>q.torso(gg,p)));
 let hpar=root;if(q.neck){const nk=R0(kid(root,M(gg=>q.neck.m(gg,p)),q.neck.p.slice(),[q.neck.r*ZD,0,0]));g.neck.push(nk);hpar=nk}
 g.head=R0(kid(hpar,M(gg=>q.head.m(gg,p)),q.head.p.slice(),[q.head.r*ZD,0,0]));g.head.p0=g.head.p.slice();
 g.jaw=R0(kid(g.head,M(gg=>q.jaw.m(gg,p)),q.jaw.p.slice(),[q.jaw.r*ZD,0,0]));
 if(q.ears)for(const s of [1,-1]){const e=q.ears;g.ears.push(R0(kid(g.head,M(gg=>e.m(gg,p,s)),[s*e.p[0],e.p[1],e.p[2]],[(e.back||0)*-ZD,e.flap?-s*e.flap*ZD:0,e.out?-s*e.out*ZD:0])))}
 // legs: [LF, RF, LH, RH] for four-legged forms, [L, R] for the T-Rex
 const mkLeg=(L,s)=>{const hp=R0(kid(root,M(gg=>L.up(gg,p,s)),[s*L.p[0],L.p[1],L.p[2]],[-L.r*ZD,0,0])),kn=R0(kid(hp,M(gg=>L.lo(gg,p,s)),[0,-L.ul,0],[L.kr*ZD,0,0])),
  an=R0(kid(kn,M(gg=>(L.ft||q.front.ft)(gg,p,s)),[0,-L.ll,0],[0,0,0]));return{hip:hp,knee:kn,ank:an,L}};
 if(q.legs===2){for(const s of [1,-1])g.legs.push(mkLeg(q.hind,s))}else if(q.legs===4){for(const s of [1,-1])g.legs.push(mkLeg(q.front,s));for(const s of [1,-1])g.legs.push(mkLeg(q.hind,s))}
 if(q.arms){const A=q.arms;for(const s of [1,-1]){const sh=R0(kid(root,M(gg=>A.up(gg,p)),[s*A.p[0],A.p[1],A.p[2]],[-A.rs*ZD,0,0])),el=R0(kid(sh,M(gg=>A.fo(gg,p)),[0,-A.ul,0],[A.re*ZD,0,0]));g.arms.push({sh,el})}}
 {let par=root,pos=q.tail.p.slice();q.tail.segs.forEach(sg=>{const k=R0(kid(par,M(gg=>sg[2](gg,p)),pos,[sg[1]*ZD,0,0]));g.tail.push(k);par=k;pos=[0,0,-sg[0]]})}
 if(q.trunk){const T=q.trunk;let par=g.head,pos=T.p.slice();T.segs.forEach((s,i)=>{const k=R0(kid(par,M(gg=>T.m(gg,p,s,i)),pos,[T.r[i]*ZD,0,0]));g.trunk.push(k);par=k;pos=[0,-s[1],0]});
  g.nz=R0(kid(par,M(gg=>T.nzm(gg,p)),pos,[T.nz*ZD,0,0]));g.nz.p0=pos.slice()}
 // rest height: put the lowest foot on the ground (front hips shift so all four feet touch)
 const sole=(lg)=>{const a1=q.vr*ZD+lg.hip.r0[0],a2=a1+lg.knee.r0[0],hy=lg.hip.p[1]*Math.cos(q.vr*ZD)-lg.hip.p[2]*Math.sin(q.vr*ZD);return hy-lg.L.ul*Math.cos(a1)-lg.L.ll*Math.cos(a2)-lg.L.sole};
 if(q.extra)q.extra(g,root,M,p,R0);
 if(!g.legs.length)g.cy=q.cy;else{const sH=sole(g.legs[g.legs.length-1]);g.cy=-sH;if(q.legs===4){const sF=sole(g.legs[0]);for(let i=0;i<2;i++)g.legs[i].hip.p[1]+=sH-sF}}
 o.legs=g.legs.map(l=>l.hip);o.wings=(g.wings||[]).map(w=>w.sw);o.tail=g.tail[0];o.jaw=g.jaw;o.head=g.head;o.trunk=g.trunk[0]||null;o.rg=g;o.o=new Float32Array(ZNO);o.o2=new Float32Array(ZNO);
 root.s=[S,S,S];root.p=[0,g.cy*S,0];return o}

// ----- clips, straight from the tables -----
const RGT={brun:[.5,.58,0,.08]};Object.assign(ZGT,RGT);
const RCL={
 trex:{walkSp:2.4,runSp:6.5,
  idle:{T:3,ch:{hipL:[0,2,0,-2,0],hipR:[0,-2,0,2,0],knee:[0,3,0,3,0],B:[0,.025,.04,.025,0],P:[0,2,0,-2,0],R:[0,1.5,0,-1.5,0],H:[0,5,-3,4,0],HY:[0,12,0,-12,0],N:[0,2,0,-2,0],T:[0,16,0,-16,0],TP:[0,3,0,-3,0],J:[0,4,0,3,0],AS:[0,3,0,-3,0],AE:[0,5,0,5,0]}},
  walk:{T:1.05,g:'bi',sp:2.4,armOff:.5,ch:{hip:[30,0,-30,18,30],knee:[5,10,15,42,5],ank:[-5,0,12,-10,-5],B:[0,.06,0,.06,0],P:[-3,2,-3,2,-3],R:[-5,0,5,0,-5],H:[3,-2,3,-2,3],N:[2,-1,2,-1,2],T:[12,0,-12,0,12],TP:[0,4,0,4,0],J:[0,2,0,2,0],AS:[8,0,-8,0,8],AE:[0,8,0,8,0]}},
  run:{T:.64,g:'bi',sp:6.5,ch:{hip:[48,5,-48,28,48],knee:[8,18,28,75,8],ank:[-8,0,20,-15,-8],B:[.025,.15,.025,.15,.025],P:[-13,-8,-13,-8,-13],R:[-4,0,4,0,-4],H:[6,2,6,2,6],N:[4,0,4,0,4],T:[8,0,-8,0,8],TP:[4,8,4,8,4],J:[4,8,4,8,4],AS:[12,18,12,18,12],AE:[10,18,10,18,10]}},
  sp:{T:1.6,once:1,ch:{hip:[0,18,-8,6,0],knee:[0,28,5,12,0],B:[0,-.10,.10,.035,0],P:[0,-10,18,7,0],H:[0,-15,28,10,0],N:[0,-8,15,5,0],T:[0,-12,0,12,0],TP:[0,15,-8,0,0],J:[0,20,58,30,0],AS:[0,-12,20,10,0],AE:[0,12,25,10,0]}}},
 cheetah:{walkSp:3,runSp:12,
  idle:{T:2.2,ch:{hipF:[0,2,0,-2,0],kneeF:[0,4,0,4,0],hipH:[0,-3,0,3,0],kneeH:[0,5,0,5,0],B:[0,.015,.025,.015,0],P:[0,-2,0,2,0],R:[0,2,0,-2,0],H:[0,-4,3,0,0],HY:[0,15,0,-15,0],N:[0,-2,2,0,0],T:[0,30,0,-30,0],TP:[0,8,0,-8,0],J:[0,2,0,2,0],E:[0,8,0,-5,0]}},
  walk:{T:.9,g:'w4',sp:3,ch:{hipF:[32,0,-32,18,32],kneeF:[4,8,15,48,4],hipH:[34,0,-35,20,34],kneeH:[5,12,18,55,5],ank:[-4,0,10,-8,-4],B:[0,.03,0,.03,0],P:[-3,2,-3,2,-3],R:[-4,0,4,0,-4],H:[3,-2,3,-2,3],N:[2,-2,2,-2,2],T:[0,25,0,-25,0],TP:[0,4,0,-4,0],E:[0,4,0,-4,0]}},
  run:{T:.48,g:'mrun',sp:12,ch:{hipF:[62,8,-58,38,62],kneeF:[8,15,28,82,8],hipH:[58,-12,-62,42,58],kneeH:[10,20,38,92,10],ank:[-8,0,18,-15,-8],B:[.025,.17,.04,.21,.025],P:[10,-2,-12,3,10],R:[0,-3,0,3,0],H:[-8,2,8,-3,-8],N:[4,0,-4,0,4],T:[0,16,0,-16,0],TP:[10,16,-8,5,10],J:[3,7,3,7,3],E:[12,20,12,20,12],SZ:[1.06,1.12,.94,.90,1.06],SY:[.97,.94,1.04,1.07,.97]}},
  // dash: launch and recovery keys, with a 0.32 s powered gallop underneath in the middle
  sp:{T:1.2,once:1,g:'mrun',ch:{hipF:[0,25,-40,18,0],kneeF:[0,45,12,35,0],hipH:[0,38,-48,22,0],kneeH:[0,65,15,45,0],B:[0,-.12,.14,.08,0],P:[0,-12,-18,-8,0],H:[0,5,8,3,0],N:[0,-3,-5,-2,0],T:[0,8,0,-5,0],TP:[0,12,4,2,0],J:[0,4,8,4,0],E:[0,20,25,15,0]},
   fx:(t,o)=>{const w=Math.min(1,Math.max(0,(t-.2)/.15),Math.max(0,(1.0-t)/.15));if(w<=0)return;const C=RCL.cheetah.run,ph=((t/.32)%1+1)%1;
    for(let i=0;i<4;i++){const lp=((ph-C.off[i])%1+1)%1;o[ZNB+i]+=(zsmp(C.hk[i],lp,1)-o[ZNB+i])*w;o[ZNB+4+i]+=(zsmp(C.kk[i],lp,1)-o[ZNB+4+i])*w}}}},
 bear:{walkSp:1.8,runSp:4.8,
  idle:{T:3.4,ch:{hipLF:[0,2,0,-2,0],hipRF:[0,-2,0,2,0],hipH:[0,1,0,-1,0],kneeF:[0,3,0,3,0],kneeH:[0,2,0,2,0],B:[0,.018,.035,.018,0],P:[0,2,0,-2,0],R:[0,2.5,0,-2.5,0],H:[0,4,-3,0,0],HY:[0,10,0,-10,0],N:[0,2,0,-2,0],T:[0,10,0,-10,0],J:[0,2,0,3,0],E:[0,6,0,-6,0]}},
  walk:{T:1.35,g:'heavy',sp:1.8,ch:{hipF:[24,0,-26,12,24],kneeF:[4,8,12,35,4],hipH:[22,0,-24,12,22],kneeH:[4,8,15,38,4],ank:[-4,0,8,-5,-4],B:[0,.035,0,.035,0],P:[-2,2,-2,2,-2],R:[-5,0,5,0,-5],H:[2,-2,2,-2,2],N:[1,-1,1,-1,1],T:[0,12,0,-12,0],E:[0,4,0,-4,0]}},
  run:{T:.82,g:'brun',sp:4.8,ch:{hipF:[38,0,-42,22,38],kneeF:[8,14,25,58,8],hipH:[36,-5,-40,24,36],kneeH:[10,18,28,65,10],ank:[-6,0,12,-10,-6],B:[.015,.085,.025,.11,.015],P:[6,0,-7,2,6],R:[0,-4,0,4,0],H:[-4,0,5,-2,-4],N:[2,0,-2,0,2],T:[0,15,0,-15,0],J:[3,5,3,5,3],E:[5,10,5,10,5]}},
  sp:{T:1,once:1,ch:{hipLF:[0,8,12,6,0],hipRF:[0,-25,65,30,0],hipLH:[0,8,12,6,0],hipRH:[0,-8,-12,-6,0],kneeLF:[0,12,15,8,0],kneeRF:[0,65,18,35,0],kneeLH:[0,8,12,6,0],kneeRH:[0,10,15,8,0],
   SH:[0,55,20,10,0],SW:[0,-35,65,20,0],WR:[0,-20,35,15,0],B:[0,-.06,.08,.02,0],P:[0,8,12,4,0],R:[0,-12,-8,-4,0],VY:[0,-18,22,8,0],H:[0,-5,10,3,0],HY:[0,-15,20,5,0],N:[0,-3,5,2,0],T:[0,-12,15,5,0],J:[0,5,15,5,0],E:[0,10,15,5,0]}}},
 elephant:{walkSp:1.5,runSp:4,
  idle:{T:4,kd:[0,.06,.12,.18,.24],ch:{hipF:[0,1,0,-1,0],kneeF:[0,2,0,2,0],hipH:[0,-1,0,1,0],kneeH:[0,3,0,3,0],B:[0,.02,.035,.02,0],P:[0,1,0,-1,0],R:[0,2,0,-2,0],H:[0,3,-2,2,0],HY:[0,8,0,-8,0],N:[0,1,0,-1,0],T:[0,14,0,-14,0],TP:[0,4,0,-4,0],J:[0,2,0,2,0],EF:[0,12,0,12,0],TY:[0,8,0,-8,0],K1:[0,5,0,-5,0],K2:[0,8,0,-8,0],K3:[0,12,0,-12,0],K4:[0,16,0,-16,0],NZ:[0,8,0,-8,0]}},
  walk:{T:1.7,g:'heavy',sp:1.5,ch:{hipF:[19,0,-19,10,19],kneeF:[3,5,8,25,3],hipH:[21,0,-21,12,21],kneeH:[4,6,10,28,4],ank:[-3,0,5,-4,-3],B:[0,.035,0,.035,0],P:[-1.5,1.5,-1.5,1.5,-1.5],R:[-4,0,4,0,-4],H:[2,-1,2,-1,2],N:[1,0,-1,0,1],T:[0,16,0,-16,0],TP:[0,4,0,-4,0],EF:[0,8,0,8,0],TY:[0,6,0,-6,0],K1:[0,6,0,-6,0],K2:[0,9,0,-9,0],K3:[0,12,0,-12,0],K4:[0,15,0,-15,0],NZ:[0,5,0,-5,0]}},
  run:{T:.95,g:'heavy',sp:4,ch:{hipF:[30,0,-30,15,30],kneeF:[5,8,14,38,5],hipH:[32,0,-32,17,32],kneeH:[6,10,16,45,6],ank:[-5,0,10,-7,-5],B:[0,.05,.015,.05,0],P:[-3,2,-3,2,-3],R:[-5,0,5,0,-5],H:[3,-2,3,-2,3],N:[2,-1,2,-1,2],T:[0,20,0,-20,0],TP:[0,6,0,-6,0],J:[0,2,0,2,0],EF:[-8,5,-8,5,-8],TY:[0,8,0,-8,0],K1:[0,10,0,-10,0],K2:[0,14,0,-14,0],K3:[0,18,0,-18,0],K4:[0,20,0,-20,0],NZ:[0,8,0,-8,0]}},
  sp:{T:2,once:1,ch:{hipF:[0,-5,-8,-5,0],hipH:[0,4,6,4,0],kneeF:[0,8,5,8,0],kneeH:[0,5,3,5,0],B:[0,-.04,.015,.01,0],P:[0,-3,4,2,0],H:[0,8,5,5,0],N:[0,4,3,2,0],T:[0,-10,0,10,0],J:[0,4,6,4,0],EF:[0,18,24,12,0],K1:[0,42,65,60,0],K2:[0,12,-10,-8,0],K3:[0,-20,-28,-25,0],K4:[0,-35,-45,-40,0],NZ:[0,-15,-20,-18,0],NX:[0,.035,.07,.05,0]},
   fx:(t,o)=>{if(t>.5&&t<1.55){const p=((t-.5)%.18)/.18;o[ZCI.K1]+=zsmp([0,-2,0,-2,0],p,1);o[ZCI.K2]+=zsmp([0,1.5,0,1.5,0],p,1);o[ZCI.NZ]+=zsmp([0,-1,0,-1,0],p,1);o[ZCI.NX]+=zsmp([0,-.008,0,-.008,0],p,1);o[ZCI.P]+=zsmp([0,.5,0,.5,0],p,1)}}}}};
for(const k in RCL)for(const c of ['idle','walk','run','sp'])RCL[k][c]=zClip(RCL[k][c]);

// ----- per-frame: choose the clip from Bolt's speed, play specials, lean into turns, effects -----
function rAnim(dt){const g=ANI.rg,A=RCL[g.id],q=g.q,S=g.S,v=Math.abs(P.spd)/S;
 let C=null,tt=null;if(ANI.spT!=null){ANI.spT+=dt;if(ANI.spT>=A.sp.T)ANI.spT=null;else{C=A.sp;tt=ANI.spT}}
 if(!C&&q.pick){const k=q.pick(g,A,v,dt);C=k[0];tt=k[1]}
 if(!C)C=!P.onG?A.run:v>A.walkSp*1.35?A.run:v>.15?A.walk:A.idle;
 if(ANI.cl!==C){ANI.pc=ANI.cl;ANI.pt=ANI.ct||0;ANI.cl=C;ANI.ct=tt!=null?tt:0;ANI.bw=0}
 const ts=q.tsf?q.tsf(C,A,v):C.once?1:C.sp?clamp(v/C.sp,.5,2.6):1;if(tt!=null)ANI.ct=tt;else ANI.ct+=dt*ts;ANI.pt+=dt;ANI.bw=Math.min(1,(ANI.bw||0)+dt/.14);
 let dy=P.yaw-(ANI._py==null?P.yaw:ANI._py);dy=Math.atan2(Math.sin(dy),Math.cos(dy));ANI._py=P.yaw;ANI._yr=(ANI._yr||0)+((dt>0?dy/dt:0)-(ANI._yr||0))*Math.min(1,dt*8);
 const fake={g:{L:{td:q.tail.d,tm:q.tail.m}}},o=ANI.o;zEval(C,ANI.ct,o,fake);if(ANI.bw<1&&ANI.pc){zEval(ANI.pc,ANI.pt,ANI.o2,fake);const w=ANI.bw*ANI.bw*(3-2*ANI.bw);for(let i=0;i<ZNO;i++)o[i]=ANI.o2[i]+(o[i]-ANI.o2[i])*w}
 rApply(g,o,ANI._yr,Math.min(1,v/Math.max(1,A.walkSp)));
 // effects tied to the special
 const t=ANI.spT,t0=t==null?null:t-dt,hit=x=>t!=null&&t>=x&&t0<x,hw=()=>g.head.W,fw=fwd(0),low=S_low();
 if(g.id==='trex'){for(const x of [.6,.75,.9])if(hit(x)&&(!low||x<.8))rArc(hw(),fw,9,14,.55,CYAN);if(hit(.6)){emit(P.x+fw[0]*3,P.y+.3,P.z+fw[2]*3,low?4:12,SPARK,6,.4,.5,4,2)}}
 if(g.id==='cheetah'&&P.dashT>0){for(const l of [g.legs[2],g.legs[3]]){const W=l.hip.W;parts.length<MAXP&&parts.push({x:W[12],y:W[13],z:W[14],vx:-fw[0]*4,vy:.3,vz:-fw[2]*4,life:.35,max:.35,c:CYAN[(Math.random()*3)|0],s:.45,g:0})}if(hit(.1)){emit(P.x,P.y+.4,P.z,low?4:12,DUST,6,.6,.6,3,1);rArc(g.root.W,[-fw[0],0,-fw[2]],12,8,.4,CYAN,Math.PI)}}
 if(g.id==='bear'&&hit(.4)){const W=g.legs[1].ank.W;rArc(W,fw,10,9,.4,CYAN,1.9);emit(W[12]+fw[0]*1.5,W[13],W[14]+fw[2]*1.5,low?4:8,SPARK,6,.4,.4,4,2)}
 if(g.id==='elephant'&&t!=null&&t>.5&&t<1.55&&g.nz){const W=g.nz.W;emit(W[12],W[13],W[14],low?1:3,SPLASH,7,.5,.5,5,2)}}
const S_low=()=>S.gfx==='low';
// a fan of glowing particles leaving W's position along dir
function rArc(W,dir,n,spd,life,cols,spread){spread=spread||1.2;const a0=Math.atan2(dir[0],dir[2]);for(let i=0;i<n&&parts.length<MAXP;i++){const a=a0+(i/(n-1)-.5)*spread;
 parts.push({x:W[12],y:W[13],z:W[14],vx:Math.sin(a)*spd,vy:.4,vz:Math.cos(a)*spd,life,max:life,c:cols[i%cols.length],s:.6,g:0})}}
function rApply(g,o,yr,mv){const I=ZCI,r=g.root,q=g.q,S=g.S;
 const lean=clamp(-yr*.12,-.3,.3)*mv;
 r.p=[0,(g.cy+o[I.B])*S,0];r.r=[q.vr*ZD-o[I.P]*ZD,o[I.VY]*ZD,o[I.R]*ZD+lean];g.body.s=[1,o[I.SY]||1,o[I.SZ]||1];
 const nk=g.neck[0];if(nk)nk.r[0]=nk.r0[0]-o[I.N]*ZD;g.head.r[0]=g.head.r0[0]-o[I.H]*ZD;g.head.r[1]=o[I.HY]*ZD+clamp(yr*.2,-.4,.4)*mv;
 g.jaw.r[0]=g.jaw.r0[0]+o[I.J]*ZD;g.head.p[2]=g.head.p0[2]+o[I.HX];
 g.ears.forEach((e,i)=>{const s=i?-1:1;e.r[0]=e.r0[0]-(o[I.E]+(i?o[I.ER]:o[I.EL]))*ZD;e.r[1]=e.r0[1]-s*o[I.EF]*ZD});
 g.legs.forEach((l,i)=>{l.hip.r[0]=l.hip.r0[0]-o[ZNB+i]*ZD;l.hip.r[1]=0;l.hip.r[2]=0;l.knee.r[0]=l.knee.r0[0]+o[ZNB+4+i]*ZD;
  // keep the feet flat on the ground, then add the ankle curve
  l.ank.r[0]=-(r.r[0]+l.hip.r[0]+l.knee.r[0])-o[ZNB+8+i]*ZD;l.ank.r[2]=0});
 if(g.id==='bear'){const L=g.legs[1];L.hip.r[2]=-o[I.SH]*ZD;L.hip.r[1]=o[I.SW]*ZD;L.ank.r[2]=o[I.WR]*ZD}
 g.arms.forEach((a,i)=>{a.sh.r[0]=a.sh.r0[0]-o[ZNA+i]*ZD;a.el.r[0]=a.el.r0[0]+o[ZNA+2+i]*ZD});
 g.tail.forEach((t,s)=>{t.r[1]=-o[ZNT+s]*ZD+(s<2?clamp(yr*.18,-.5,.5)*mv:0);t.r[0]=t.r0[0]+(s===0?o[I.TP]*ZD:0)});
 if(q.apply)q.apply(g,o,yr,mv);
 if(g.trunk.length){const K=[I.K1,I.K2,I.K3,I.K4];g.trunk.forEach((t,s)=>{t.r[0]=t.r0[0]-o[K[s]]*ZD});g.trunk[0].r[1]=o[I.TY]*ZD;g.nz.r[0]=g.nz.r0[0]-o[I.NZ]*ZD;g.nz.p[1]=g.nz.p0[1]-o[I.NX]}}

// ----- Part 2B: Kangaroo, Eagle, Shark -----
const RGOLD=0xF4BC28,RGOLD2=0xC98B20;
RSP.kangaroo={cy:1.2,vr:12,legs:2,cat:'hop',
 torso:(g,p)=>{ra(g,RNV,Z3,[.44,.76,.51]);ra(g,p.R,[0,.15,.08],[.48,.46,.39]);ra(g,RWH,[0,-.05,.2],[.38,.42,.17]);ra(g,p.B,[0,-.25,0],[.46,.31,.44]);ra(g,p.R,[0,.05,-.18],[.43,.59,.22]);
  rgl(g,p.C,[0,.22,.285],[.20,.035,.02]);for(const s of [-1,1]){rcore(g,p.C,[s*.27,-.25,-.08],s,.16,.29,.42,p.B);rdk(g,RWH,[s*.25,.24,.10],.20,.10)}},
 neck:{p:[0,.36,.10],r:-10,m:(g,p)=>{ra(g,RJT,[0,.06,0],[.21,.26,.23]);ra(g,p.R,[0,.12,.05],[.26,.24,.27])}},
 head:{p:[0,.22,.13],r:-5,m:(g,p)=>{ra(g,RNV,Z3,[.28,.30,.42]);ra(g,p.R,[0,.06,0],[.34,.27,.46]);ra(g,RWH,[0,-.05,.2],[.24,.17,.25]);ra(g,RNV,[0,0,.33],[.10,.08,.07]);reyes(g,p.C,.14,.05,.06,[.025,.11,.20],[.015,.055,.15],.3)}},
 jaw:{p:[0,-.09,-.10],r:0,m:(g,p)=>ra(g,RWH,[0,-.03,.21],[.23,.10,.24])},
 ears:{p:[.10,.13,-.10],out:12,back:8,m:(g,p)=>{rdk(g,RJT,Z3,.10,.07);ra(g,p.R,[0,.21,0],[.12,.42,.16]);ra(g,p.B,[0,.21,.065],[.065,.30,.035]);rgl(g,p.C,[0,.21,.085],[.025,.23,.012])}},
 arms:{p:[.23,.24,.10],rs:-22,re:75,ul:.25,fl:.23,up:(g,p)=>ra(g,p.R,[0,-.12,0],[.14,.27,.17]),fo:(g,p)=>{ra(g,p.B,[0,-.11,0],[.12,.25,.15]);ra(g,RJT,[0,-.27,.04],[.15,.12,.19])}},
 hind:{p:[.26,-.25,-.08],r:28,kr:48,ul:.52,ll:.49,up:(g,p,s)=>{ra(g,p.R,[0,-.24,0],[.27,.58,.35]);ra(g,RWH,[s*.15,-.08,0],[.16,.43,.39])},
  lo:(g,p)=>{rdk(g,RJT,Z3,.22,.3);rgl(g,p.C,[0,0,0],[.11,.11,.02]);ra(g,p.B,[0,-.245,0],[.19,.49,.23]);rdk(g,RJT,[0,-.22,-.14],.11,.22,0,'y');rdk(g,RPI,[0,-.38,-.14],.065,.25,0,'y');rgl(g,p.C,[0,-.25,-.2],[.025,.12,.02])},
  ft:(g,p)=>{rdk(g,RJT,Z3,.16,.2);ra(g,RWH,[0,-.075,.17],[.27,.18,.59]);ra(g,RNV,[0,-.155,.17],[.25,.065,.55]);for(let i=-1;i<=1;i++)ra(g,p.B,[i*.08,-.1,.47],[.075,.10,.15]);rgl(g,p.C,[0,.018,.17],[.025,.02,.20])},sole:.19},
 tail:{p:[0,-.24,-.26],d:[0,.08,.16,.24],m:[1,.75,.55,.35],segs:[[.48,-28,(g,p)=>ra(g,p.R,[0,0,-.22],[.24,.26,.48])],[.43,-12,(g,p)=>{ra(g,p.R,[0,0,-.2],[.18,.19,.43]);for(const s of [-1,1])rgl(g,p.C,[s*.092,.03,-.2],[.02,.035,.20])}],
  [.36,22,(g,p)=>{ra(g,p.B,[0,0,-.17],[.12,.13,.36]);for(const s of [-1,1])rgl(g,p.C,[s*.062,.02,-.17],[.02,.025,.16])}],[.24,12,(g,p)=>ra(g,p.R,[0,0,-.11],[.07,.08,.24])]]},
 // hops follow Bolt's real jumps: the airborne part of the hop is read from his vertical speed
 pick:(g,A,v,dt)=>{const K=ANI;
  if(K.mega!=null&&!K.launched){K.mega+=dt;if(K.mega<.32)return[A.m1,K.mega];K.launched=1;P.vy=34;P.onG=false;SFX.jump();emit(P.x,P.y,P.z,S_low()?6:20,CYAN,6,.7,.6,2,1);emit(P.x,P.y,P.z,S_low()?4:12,DUST,6,.8,.6,6,2)}
  if(!P.onG){K.air=1;if(K.launched)return[A.m2,clamp(.5-P.vy/68,0,1)*A.m2.T];const C=v>4.5?A.run:A.walk;return[C,(.25+.5*clamp((9-P.vy)/18,0,1))*C.T]}
  if(K.launched){K.launched=0;K.mega=null;K.land=0;rArc(g.root.W,[0,0,1],16,7,.5,CYAN,6.28);emit(P.x,P.y,P.z,S_low()?4:12,SPARK,5,.4,.5,4,2)}
  if(K.land!=null){K.land+=dt;if(K.land<.34)return[A.m3,K.land];K.land=null}
  if(v>.6){K.gt=K.air?0:(K.gt||0)+dt;K.air=0;const C=v>4.5?A.run:A.walk;return[C,((.75+Math.min(.5,K.gt/.3))%1)*C.T]}
  K.air=0;return[A.idle,null]}};
RSP.eagle={cy:.92,vr:-18,legs:2,cat:'fly',
 torso:(g,p)=>{ra(g,RNV,Z3,[.40,.47,.83]);ra(g,p.R,[0,.15,0],[.48,.30,.79]);ra(g,p.R,[0,0,.3],[.43,.47,.38]);ra(g,RWH,[0,-.18,0],[.35,.24,.64]);ra(g,p.B,[0,0,-.35],[.30,.29,.36]);rdk(g,p.C,[0,.05,.5],.13,.03,1,'z');
  for(const s of [-1,1])rcore(g,p.C,[s*.24,.13,.06],s,.17,.27,.34,p.B)},
 neck:{p:[0,.19,.32],r:-8,m:(g,p)=>{ra(g,RJT,[0,.06,0],[.22,.26,.24]);ra(g,RNV,[0,.12,.06],[.29,.25,.30])}},
 head:{p:[0,.20,.16],r:5,m:(g,p)=>{ra(g,RJT,Z3,[.29,.32,.39]);ra(g,RWH,[0,.06,0],[.36,.28,.47]);for(const s of [-1,1])ra(g,RWH,[s*.17,-.02,.05],[.055,.22,.26]);
  for(let i=-1;i<=1;i++)ra(g,RWH,[i*.08,.1,-.28],[.10,.10,.26],[.35,0,0]);g.add(TBX(.17,.08,.22,.12,.2,.05),col(RGOLD),[0,-.02,.29],O3,[Math.PI/2,0,0],PANEL);reyes(g,p.C,.17,.06,.1,[.025,.11,.20],[.015,.055,.15],.3)}},
 jaw:{p:[0,-.09,.15],r:0,m:(g,p)=>ra(g,RGOLD2,[0,-.02,.09],[.14,.08,.17])},
 hind:{p:[.12,-.20,-.06],r:-12,kr:20,ul:.22,ll:.22,up:(g,p)=>{rdk(g,RJT,Z3,.16,.22);ra(g,RWH,[0,-.1,0],[.14,.24,.17])},lo:(g,p)=>{rdk(g,p.B,Z3,.12,.16);ra(g,RGOLD,[0,-.11,0],[.10,.22,.12])},
  ft:(g,p)=>{ra(g,RGOLD,[0,-.04,.06],[.17,.10,.25]);for(let i=-1;i<=1;i++)g.add(CONE7,col(RJT),[i*.06,-.06,.2],[.022,.13,.022],[Math.PI/2+.4,0,0]);g.add(CONE7,col(RJT),[0,-.06,-.07],[.022,.1,.022],[-Math.PI/2-.4,0,0])},sole:.09},
 tail:{p:[0,-.02,-.43],d:[0],m:[1],segs:[[.3,-12,(g,p)=>{ra(g,RJT,[0,0,-.05],[.24,.15,.19]);ra(g,RWH,[0,0,-.32],[.20,.065,.48]);
  for(const[x,a]of [[.09,.25],[.17,.5],[-.09,-.25],[-.17,-.5]]){ra(g,p.B,[x,-.01,-.29],[.14,.055,.43],[0,-a,0]);rgl(g,p.C,[x,.025,-.33],[.025,.012,.18],[0,-a,0])}}]]},
 // wings: sweep (shoulder) -> elevation -> elbow (bend + twist); each a separate group so the angles never fight
 extra:(g,root,M,p,R0)=>{g.wings=[];for(const s of [1,-1]){const sw=kid(root,null,[s*.24,.13,.06]),we=kid(sw,M(gg=>{ra(gg,p.R,[s*.1,.02,0],[.30,.31,.32]);ra(gg,RJT,[s*.42,0,-.03],[.83,.15,.26]);ra(gg,p.R,[s*.44,.03,.07],[.87,.16,.29]);ra(gg,RWH,[s*.42,-.06,-.1],[.78,.10,.32]);
   rgl(gg,p.C,[s*.45,.115,.12],[.52,.035,.03]);for(let i=0;i<8;i++)ra(gg,RWH,[s*(.12+i*.095),-.03,-.3],[.21,.065,.45],[0,s*.06*i,0]);rdk(gg,p.C,[s*.83,0,-.1],.11,.15,1,'y')}),[0,0,0]),
   el=kid(we,M(gg=>{rdk(gg,RJT,Z3,.21,.14,0,'y');ra(gg,p.B,[s*.36,0,-.05],[.73,.10,.20]);ra(gg,p.R,[s*.38,.02,.04],[.76,.12,.23]);rgl(gg,p.C,[s*.3,.085,.08],[.35,.025,.03]);
   for(let i=0;i<4;i++)ra(gg,p.B,[s*(.08+i*.11),-.01,-.38],[.18,.065,.62],[0,s*(.05+i*.05),0]);for(let i=0;i<4;i++){ra(gg,p.B,[s*(.5+i*.07),-.01,-.42],[.17,.055,.76],[0,s*(.25+i*.08),0]);rgl(gg,p.C,[s*(.5+i*.07),.02,-.2],[.018,.01,.18],[0,s*(.25+i*.08),0])}
   ra(gg,p.B,[s*.84,-.01,-.22],[.48,.055,.57],[0,s*.6,0])}),[s*.83,0,-.10]);g.wings.push({sw,we,el,s})}},
 pick:(g,A,v,dt)=>{const K=ANI;if(P.dashT>0){K.sw=K.sw==null?0:K.sw+dt;return[A.sp,Math.min(A.sp.T-.01,K.sw*1.25)]}K.sw=null;
  if(P.onG){K.to=null;return[v>.3?A.walk:A.idle,null]}if(K.to==null)K.to=0;if(K.to<.8){K.to+=dt;return[A.to,K.to]}
  return[P.vy>1.5||v<10||inp.up?A.flap:A.glide,null]},
 tsf:(C,A,v)=>C===A.flap?(P.vy>4?1.46:v<6?1.3:1):C===A.walk?clamp(v/1.4,.5,2):1,
 apply:(g,o,yr,mv)=>{const I=ZCI,b=P.onG?0:clamp(-yr/2.2,-1,1),ab=Math.abs(b);g.root.r[2]+=40*b*ZD;g.root.r[0]-=4*ab*ZD;
  g.wings.forEach((w,i)=>{const s=w.s,bE=b>0?(i===0?12*ab:-16*ab):(i===0?-16*ab:12*ab),bS=(i===0?(b>0?4:12):(b>0?12:4))*ab,bB=(i===0?(b>0?4:12):(b>0?12:4))*ab;
   // Roll the wing surface upright as the shoulder sweeps back for perching.
   // In flight the clip keeps its original elevation and wrist twist.
   const sweep=o[I.WS],lift=o[I.WE]+bE,t=clamp((sweep-24)/48,0,1),fold=t*t*(3-2*t);
   // Swoop also sweeps back, but its negative elevation tucks the elbows low.
   const perch=fold*clamp((lift+12)/24,0,1);
   // The longer primaries need clearance over the spine on the upstroke.
   const reach=sweep*(1-clamp((lift-18)/47,0,.85));
   w.sw.r=[0,s*(reach+.3*bS+10*perch)*ZD,s*fold*(lift+48*perch)*ZD];
   w.we.r=[-fold*Math.PI/2,0,s*(1-fold)*lift*ZD];
   w.el.r=[o[I.OT]*ZD,s*(o[I.WB]+.3*bB-23*fold)*ZD,0]});
  const t=g.tail[0];t.s=[1+(o[I.TSP]+8*ab)/40,1,1];t.r[1]+=20*b*ZD;g.head.r[2]=-20*b*ZD;g.head.r[1]-=20*b*ZD}};
RSP.shark={cy:.78,vr:0,legs:0,cat:'swim',
 torso:(g,p)=>{ra(g,RNV,Z3,[.60,.64,1.26]);ra(g,p.R,[0,.15,0],[.71,.38,1.24]);ra(g,RWH,[0,-.2,0],[.65,.29,1.14]);for(const s of [-1,1])ra(g,p.R,[s*.33,0,0],[.12,.37,.90]);ra(g,p.B,[0,0,-.55],[.48,.46,.48]);ra(g,RJT,[0,0,.58],[.47,.43,.25]);
  for(const s of [-1,1]){rcore(g,p.C,[s*.3,0,.08],s,.16,.28,.36,p.B);rgl(g,p.C,[s*.395,.1,-.22],[.02,.035,.34]);for(let i=0;i<3;i++){ra(g,RJT,[s*.36,0,.38-i*.1],[.035,.19,.08]);rgl(g,p.C,[s*.38,.0,.38-i*.1],[.012,.10,.015])}}},
 head:{p:[0,.015,.56+.36],r:0,m:(g,p)=>{ra(g,RNV,Z3,[.57,.47,.74]);g.add(TBX(.66,.36,.84,.4,.36,0),col(p.R),[0,.1,.05],O3,[Math.PI/2,0,0],PANEL);for(const s of [-1,1])ra(g,p.R,[s*.3,0,0],[.11,.26,.53]);
  ra(g,RMO,[0,-.13,.08],[.45,.16,.57]);for(let i=0;i<8;i++)rtooth(g,[(i%2?1:-1)*.2,-.19,.42-i*.075],0);reyes(g,p.C,.28,.08,.12,[.035,.13,.28],[.025,.065,.20],.3)}},
 jaw:{p:[0,-.11,-.24],r:4,m:(g,p)=>{ra(g,RWH,[0,-.08,.32],[.57,.23,.69]);for(let i=0;i<6;i++)rtooth(g,[(i%2?-1:1)*.19,.04,.6-i*.07],1)}},
 tail:{p:[0,0,-.67],d:[0,.1,.2,.3],m:[1,1,1,1],segs:[[.36,0,(g,p)=>{rdk(g,RJT,Z3,.25,.45,0,'z');ra(g,p.R,[0,0,-.18],[.43,.44,.36])}],[.31,0,(g,p)=>{ra(g,p.R,[0,0,-.15],[.30,.33,.31]);for(const s of [-1,1])rgl(g,p.C,[s*.152,.03,-.15],[.02,.025,.16])}],
  [.25,0,(g,p)=>ra(g,p.B,[0,0,-.12],[.20,.25,.25])],[.3,0,(g,p)=>{rdk(g,RJT,Z3,.14,.2,0,'z');g.add(TBX(.11,.03,.2,.06,.42,-.18),col(p.R),[0,.2,-.12],O3,[0,0,0],PANEL);g.add(TBX(.10,.03,.18,.05,.3,-.12),col(p.B),[0,-.15,-.1],O3,[Math.PI,0,0],PANEL);
   rgl(g,p.C,[0,.22,-.16],[.025,.24,.012]);rgl(g,p.C,[0,-.15,-.13],[.025,.18,.012])}]]},
 extra:(g,root,M,p,R0)=>{g.fins=[];for(const s of [1,-1]){const f=R0(kid(root,M(gg=>{rdk(gg,RJT,Z3,.23,.13);ra(gg,p.B,[s*.17,0,-.05],[.34,.12,.37]);ra(gg,RWH,[s*.15,.06,-.03],[.28,.07,.28]);rgl(gg,p.C,[s*.18,.1,-.03],[.20,.012,.025])}),[s*.34,-.12,.18],[0,s*28*ZD,-s*12*ZD]));
   const ou=R0(kid(f,M(gg=>ra(gg,p.B,[s*.12,0,-.08],[.24,.075,.28])),[s*.30,0,-.08],[0,0,-s*8*ZD]));g.fins.push({f,ou,s})}
  g.dorsal=kid(root,M(gg=>{ra(gg,RNV,[0,.06,0],[.18,.16,.48]);gg.add(TBX(.13,.02,.57,.1,.55,-.3),col(p.B),[0,.36,-.05],O3,Z3,PANEL);ra(gg,p.R,[0,.24,.17],[.11,.28,.16],[-.5,0,0]);rgl(gg,p.C,[0,.32,.02],[.14,.012,.025],[0,0,0])}),[0,.31,-.10]);
  g.stab=[1,-1].map(s=>R0(kid(root,M(gg=>ra(gg,p.B,[s*.1,0,-.12],[.23,.075,.30])),[s*.22,-.14,-.47],[-8*ZD,0,0])));
  kid(root,M(gg=>gg.add(TBX(.08,.02,.26,.08,.2,-.1),col(p.B),[0,-.33,-.5],O3,[Math.PI,0,0],PANEL)),[0,0,0])},
 pick:(g,A,v)=>[v<.6?A.idle:v<5?A.slow:v<8.5?A.cruise:A.fast,null],
 apply:(g,o,yr,mv)=>{const I=ZCI,b=clamp(-yr/2.2,-1,1),ab=Math.abs(b),u=clamp(P.vy/6,-1,1),k=u*u*(3-2*Math.abs(u))*Math.sign(u)||0;
  g.root.r[2]+=28*b*ZD-0;g.root.r[0]-=(k>0?30*k:32*k)*ZD;g.head.r[1]-=16*b*ZD;g.head.r[0]+=8*k*ZD;
  const LIM=[30,40,45,45],TO=[12,16,20,16];g.tail.forEach((t,s)=>{t.r[1]=clamp(-(o[ZNT+s]+TO[s]*b)*ZD,-LIM[s]*ZD,LIM[s]*ZD);t.r[0]+=(o[I.TP]-4*k)*ZD*(s===0?1:0)});
  g.fins.forEach((f,i)=>{const s=f.s,side=i?o[I.PER]:o[I.PEL],bE=(i===0?(b>0?12:-16):(b>0?-16:12))*ab,bS=(i===0?(b>0?4:12):(b>0?12:4))*ab;
   f.f.r=[0,s*(28+o[I.PS]+bS+(k>0?-5*k:-8*k))*ZD,s*(-12+o[I.PE]+side+bE+8*k)*ZD];f.ou.r=[0,0,-s*(8+o[I.OB])*ZD]});
  g.dorsal.r=[0,0,(o[I.DL]+8*b)*ZD];g.stab.forEach(st=>{st.r[0]=-(8+o[I.RP]-12*k)*ZD})}};

Object.assign(RCL,{
 kangaroo:{walkSp:2.4,runSp:7.5,
  idle:{T:2.8,ch:{hipL:[0,2,0,-2,0],hipR:[0,-2,0,2,0],knee:[0,4,0,4,0],B:[0,.025,.035,.025,0],P:[0,-2,0,2,0],R:[0,2,0,-2,0],H:[0,5,-3,4,0],HY:[0,14,0,-14,0],N:[0,2,-1,2,0],AS:[0,5,0,-5,0],AE:[0,6,0,6,0],T:[0,16,0,-16,0],TP:[0,5,0,-5,0],EL:[0,10,0,-8,0],ER:[0,-8,0,10,0],J:[0,3,0,2,0]}},
  walk:{T:.9,sp:2.4,ch:{hip:[0,15,-25,18,0],knee:[0,30,-25,25,0],ank:[0,18,-12,12,0],B:[0,-.08,.015,-.045,0],P:[0,-8,5,-5,0],H:[0,5,-3,3,0],N:[0,3,-2,2,0],AS:[0,12,-10,8,0],AE:[0,12,-8,8,0],TP:[0,12,-15,8,0],T:[0,5,0,-5,0],E:[0,12,-8,8,0]}},
  run:{T:.92,sp:7.5,ch:{hip:[0,32,-45,28,0],knee:[0,45,-40,45,0],ank:[0,25,-22,18,0],B:[0,-.12,.015,-.08,0],P:[-8,-18,5,-12,-8],H:[4,12,-4,8,4],N:[2,5,-3,3,2],AS:[8,20,-15,12,8],AE:[5,18,-10,15,5],TP:[5,20,-18,10,5],T:[0,8,0,-8,0],E:[8,22,-10,15,8],J:[0,4,2,4,0]}},
  m1:{T:.32,once:1,ch:{hip:[0,18,38,48,-30],knee:[0,25,48,60,-38],ank:[0,15,25,30,-25],B:[0,-.07,-.14,-.18,.03],P:[0,-8,-14,-18,12],H:[0,5,8,12,-5],N:[0,2,4,5,-3],AS:[0,8,15,20,-12],AE:[0,12,20,25,-10],TP:[0,10,18,25,-22],E:[0,10,20,25,-15],J:[0,2,4,6,4]}},
  m2:{T:2.21,once:1,ch:{hip:[-30,-10,15,30,18],knee:[-38,-15,22,45,30],ank:[-25,-10,5,15,10],B:[.03,0,.015,0,-.015],P:[12,8,0,-10,-5],H:[-5,-2,4,8,3],N:[-3,0,2,4,2],AS:[-12,5,20,30,15],AE:[-10,5,15,25,15],TP:[-22,-10,5,18,10],E:[-15,-5,0,12,8],J:[4,2,3,4,2]}},
  m3:{T:.34,once:1,ch:{hip:[18,42,30,12,0],knee:[30,60,45,18,0],ank:[10,28,18,8,0],B:[-.015,-.17,-.10,-.035,0],P:[-5,-15,-8,2,0],H:[3,10,5,-2,0],N:[2,5,3,0,0],AS:[15,30,20,8,0],AE:[15,25,18,8,0],TP:[10,25,12,3,0],E:[8,20,10,-5,0],J:[2,8,4,0,0]}},
  sp:{T:.01,once:1,ch:{}}},
 eagle:{walkSp:1.4,runSp:14,
  idle:{T:3,ch:{hipL:[0,2,0,-2,0],hipR:[0,-2,0,2,0],knee:[0,3,0,3,0],B:[0,.018,.025,.018,0],P:[0,2,0,-2,0],R:[0,2,0,-2,0],H:[0,8,-4,5,0],HY:[0,25,0,-25,0],N:[0,3,0,-3,0],WE:[26,27,25,27,26],WS:[63,64,62,64,63],WB:[68,69,66,69,68],FF:[0,3,0,3,0],TP:[0,4,0,-4,0],T:[0,8,0,-8,0],TSP:[0,3,0,3,0],J:[0,3,0,2,0]}},
  walk:{T:.85,g:'bi',sp:1.4,ch:{hip:[24,0,-24,14,24],knee:[4,8,12,35,4],ank:[-4,0,8,-5,-4],B:[0,.025,0,.025,0],P:[-2,2,-2,2,-2],R:[-4,0,4,0,-4],H:[4,-3,4,-3,4],N:[2,-2,2,-2,2],WE:[12,15,12,15,12],WS:75,WB:65,TP:[0,5,0,5,0],T:[0,10,0,-10,0]}},
  flap:{T:.95,od:.06,ch:{WE:[55,5,-48,0,55],WS:[10,3,0,14,10],WB:[28,10,8,32,28],FF:[8,18,25,10,8],OT:[12,0,-15,8,12],hip:[25,28,25,28,25],knee:[55,60,55,60,55],ank:[25,30,25,30,25],B:[.035,0,-.045,0,.035],P:[-15,-18,-14,-16,-15],H:[3,5,2,4,3],N:[0,2,0,2,0],TP:[2,-4,6,0,2],TSP:[4,8,12,6,4]}},
  glide:{T:2.4,ch:{WE:[8,11,8,5,8],WS:[8,10,8,6,8],WB:[7,9,7,5,7],FF:[15,18,15,12,15],OT:[0,3,0,-3,0],hip:28,knee:60,ank:30,B:[0,.025,0,-.025,0],P:[-20,-19,-20,-21,-20],H:[3,4,3,2,3],N:1,TP:[0,3,0,-3,0],T:[0,3,0,-3,0],TSP:[8,10,8,6,8]}},
  to:{T:.8,once:1,ch:{hip:[0,18,-15,10,25],knee:[0,30,-10,35,55],ank:[0,12,-15,20,25],B:[0,-.09,.025,.02,.035],P:[0,-8,10,-5,-15],H:[0,6,-5,2,3],N:[0,3,-3,1,0],WE:[12,65,-55,5,55],WS:[75,20,0,5,10],WB:[65,25,8,12,28],FF:[0,18,25,12,8],TP:[0,10,-8,3,2],TSP:[0,12,18,8,4],J:[0,3,8,3,0]}},
  sp:{T:1.5,once:1,ch:{P:[-20,-48,-60,-28,-15],B:[0,.015,-.015,.025,0],WE:[8,-8,-18,22,55],WS:[8,45,65,12,10],WB:[7,35,48,10,28],FF:[15,5,0,25,8],OT:[0,-8,-12,10,12],hip:[28,30,35,20,25],knee:[60,65,70,40,55],ank:[30,35,40,10,25],H:[3,15,22,8,3],N:[1,5,8,3,0],TP:[0,8,12,-15,2],TSP:[8,3,0,25,4],J:[0,3,5,0,0]}}},
 shark:{walkSp:3,runSp:10,
  idle:{T:2.8,ch:{B:[0,.035,0,-.035,0],P:[0,2,0,-2,0],R:[0,2,0,-2,0],H:[0,2,0,-2,0],HY:[0,4,0,-4,0],T1:[0,6,0,-6,0],T2:[0,9,0,-9,0],T3:[0,13,0,-13,0],T4:[0,16,0,-16,0],TP:[0,2,0,-2,0],PE:[0,5,0,-5,0],PS:[0,3,0,-3,0],OB:[0,4,0,-4,0],RP:[0,3,0,-3,0],DL:[0,2,0,-2,0],J:[0,3,0,2,0]}},
  slow:{T:1.1,sp:3,ch:{B:[0,.025,0,-.025,0],P:[0,1.5,0,-1.5,0],R:[0,3,0,-3,0],H:[0,1,0,-1,0],HY:[0,-3,0,3,0],T1:[0,10,0,-10,0],T2:[0,15,0,-15,0],T3:[0,20,0,-20,0],T4:[0,26,0,-26,0],TP:[0,2,0,-2,0],PEL:[0,5,0,-5,0],PER:[0,-5,0,5,0],PS:[0,4,0,-4,0],OB:[0,4,0,-4,0],RP:[0,3,0,-3,0],DL:[0,3,0,-3,0],J:[0,2,0,2,0]}},
  cruise:{T:.78,sp:7,ch:{B:[0,.025,0,-.025,0],P:[0,2,0,-2,0],R:[0,4,0,-4,0],H:[0,1,0,-1,0],HY:[0,-4,0,4,0],T1:[0,14,0,-14,0],T2:[0,21,0,-21,0],T3:[0,28,0,-28,0],T4:[0,34,0,-34,0],TP:[0,2,0,-2,0],PEL:[0,6,0,-6,0],PER:[0,-6,0,6,0],PS:[3,6,3,0,3],OB:[0,5,0,-5,0],RP:[0,4,0,-4,0],DL:[0,4,0,-4,0],J:[0,3,0,3,0]}},
  fast:{T:.46,sp:10,ch:{B:[0,.018,0,-.018,0],P:[0,1,0,-1,0],R:[0,3,0,-3,0],HY:[0,-3,0,3,0],T1:[0,17,0,-17,0],T2:[0,25,0,-25,0],T3:[0,32,0,-32,0],T4:[0,38,0,-38,0],TP:[0,1,0,-1,0],PEL:[-3,2,-3,-8,-3],PER:[-3,-8,-3,2,-3],PS:[10,13,10,7,10],OB:[2,5,2,-1,2],RP:[0,3,0,-3,0],DL:[0,3,0,-3,0],J:[0,2,0,2,0]}},
  sp:{T:1,once:1,ch:{B:[0,.015,-.01,.015,0],P:[0,8,-5,2,0],H:[0,12,2,-3,0],J:[0,48,0,3,0],T1:[0,18,-18,8,0],T2:[0,25,-25,12,0],T3:[0,32,-32,18,0],T4:[0,38,-38,22,0],PE:[0,8,-6,4,0],PS:[0,-8,18,5,0],OB:[0,-5,10,3,0],RP:[0,5,-8,3,0],DL:[0,4,-4,0,0],TP:[0,3,-3,0,0],HX:[0,.025,.065,.025,0]}}}});
for(const k of ['kangaroo','eagle','shark'])for(const c in RCL[k])if(typeof RCL[k][c]==='object')RCL[k][c]=zClip(RCL[k][c]);

// ===== pass 2 (ChatGPT review): sculpted, tapered and curved armor instead of boxes =====
const rs=(g,hex,pos,d,o,rot)=>g.add(zarm(d[0],d[1],d[2],Object.assign({e:2.8,p:3},o||{})),col(hex),pos,O3,rot||Z3,PANEL);
const rpl=(g,hex,pts,dep,pos,rot,bev)=>g.add(zplate(pts,dep,bev),col(hex),pos,O3,rot||Z3,PANEL);
// a vertical limb piece hanging from its pivot: w x d cross-section, length len, narrowing toward the bottom by k
const rlimb=(g,hex,top,len,w,d,k,o)=>rs(g,hex,[top[0],top[1]-len/2,top[2]],[w,d,len],Object.assign({tf:k==null?.82:k,hf:k==null?.82:k,e:2.6},o||{}),[Math.PI/2,0,0]);
const reye2=(g,C,x,y,z,len,tilt)=>{for(const s of [-1,1]){rs(g,REH,[s*x,y,z],[.05,len*.55,len*1.1],{e:2.4},[tilt||-.18,s*.32,0]);rgl(g,C,[s*(x+.022),y,z+.01],[.02,len*.4,len],[tilt||-.18,s*.32,0])}};
// A dark socket below the brow keeps the cyan lens readable in profile.
function boltVisor(g,p,x,y,z,length,yaw,pitch){
 for(const side of [-1,1]){
  const rot=[pitch,side*yaw,0];
  rs(g,REH,[side*x,y,z],[.086,length*.61,length*1.26],{e:3.5,p:4,m:8,n:12},rot);
  const lens=[side*(x+.044*Math.cos(yaw)),y,z-.044*Math.sin(yaw)];
  g.add(zarm(.022,length*.353,length*.883,{p:3.1,e:2.75,m:8,n:12}),col(p.C,1),lens,O3,rot)
 }
}
// Nested metal lip, luminous annulus and sunken hub on the swivel axis.
function boltHub(g,p,x,y,z,side,d){
 const disk=(hex,offset,scale,depth,lit)=>rdk(g,hex,[x+side*d*offset,y,z],d*scale,d*depth,lit);
 disk(RNV,0,1,.157);
 disk(RJT,.066,.818,.087);
 disk(p.C,.098,.648,.038,1);
 disk(REH,.116,.478,.028);
 disk(p.C,.128,.27,.018,1)
}
// Toe shells overlap the sole and end on the same plane as the heel.
function boltPaw(g,p,{width,depth,sole},lit){
 const h=sole*.91,z=depth*.142;
 rs(g,lit?p.B:RNV,[0,h/2-sole,z],[width,h,depth],{e:3.5,p:4.6,tf:.96,tb:.85});
 for(let j=-1;j<=1;j++){
  const x=j*width*.302;
  rs(g,lit?p.BS:RPI,[x,h*.46-sole,depth*(.49-.033*Math.abs(j))],
   [width*.326,h*.92,depth*.47],{tf:.76,hf:.71,yf:-.235,p:3.8,e:3.1,m:9,n:14});
  if(lit&&j)rgl(g,p.C,[x,h*.684-sole,depth*.614],[width*.103,h*.135,depth*.22],[.53,0,0])
 }
}
// Project the sole through the actual swivel chain, including the bear's
// sideways swipe. Reuse the matrices for all feet and all frames.
const boltRoot=m4(),boltLeg=m4(),boltLocal=m4();
function boltLink(parent,n){
 const p=n.p,r=n.r;
 compose(boltLocal,p[0],p[1],p[2],r[0],r[1],r[2],1,1,1);
 mul(boltLeg,parent,boltLocal)
}
// Feet that are not boltPaw shells (no width/depth) keep the earlier
// single-sole contact so the elephant and kangaroo stay grounded.
function boltStanceFlat(g,o){
 if(ANI&&ANI.rg===g&&ANI.cl===RCL[g.id].sp)return;
 const root=g.root,pitch=root.r[0],roll=root.r[2],cp=Math.cos(pitch),sp=Math.sin(pitch);
 const side=cp*Math.sin(roll),up=cp*Math.cos(roll);
 let lowest=Infinity;
 for(let i=0;i<g.legs.length;i++){
  const {hip,knee,ank,L}=g.legs[i],p=hip.p;
  const swing=hip.r[0]-hip.r0[0],bend=knee.r[0]-knee.r0[0];
  if(g.id==='trex'){
   hip.r[0]=hip.r0[0]+swing*.72;
   knee.r[0]=Math.min(knee.r0[0]+bend*.41,1.94,1.19-pitch-hip.r[0])
  }else if(g.id==='cheetah'){
   hip.r[0]=hip.r0[0]+swing*.77;
   knee.r[0]=i<2?knee.r0[0]+bend*.66:Math.min(knee.r0[0]+bend*.58,1.94,1.28-pitch-hip.r[0])
  }
  const a=hip.r[0],b=a+knee.r[0];
  ank.r[0]=-(pitch+b)-o[ZNB+8+i]*ZD;
  const y=p[1]-L.ul*Math.cos(a)-L.ll*Math.cos(b);
  const z=p[2]-L.ul*Math.sin(a)-L.ll*Math.sin(b);
  const toe=-o[ZNB+8+i]*ZD;
  const edge=L.sole*(toe>0?2.05:-.58);
  lowest=Math.min(lowest,side*p[0]+up*y-sp*z-L.sole*Math.cos(toe)-edge*Math.sin(toe))
 }
 root.p[1]=-lowest*g.S
}
function boltStance(g,o){
 if(!(g.legs[0]&&g.legs[0].L.width))return boltStanceFlat(g,o);
 const special=ANI&&ANI.rg===g&&ANI.cl===RCL[g.id].sp;
 const root=g.root,pitch=root.r[0];
 compose(boltRoot,0,0,0,pitch,root.r[1],root.r[2],1,1,1);
 let lowest=Infinity;
 for(let i=0;i<g.legs.length;i++){
  const {hip,knee,ank,L}=g.legs[i];
  const swing=hip.r[0]-hip.r0[0],bend=knee.r[0]-knee.r0[0];
  if(g.id==='trex'&&!special){
   hip.r[0]=hip.r0[0]+swing*.72;
   knee.r[0]=Math.min(knee.r0[0]+bend*.41,1.94,1.19-pitch-hip.r[0])
  }else if(g.id==='cheetah'){
   hip.r[0]=hip.r0[0]+swing*.69;
   knee.r[0]=i<2?knee.r0[0]+bend*.66:Math.min(knee.r0[0]+bend*.58,1.94,1.16-pitch-hip.r[0])
  }else if(g.id==='bear'&&!special){
   // The broad shin guards need clearance under the rear hip plates.
   hip.r[0]=hip.r0[0]+swing*.82;
   knee.r[0]=Math.min(knee.r0[0]+bend*.68,1.23-pitch-hip.r[0])
  }
  ank.r[0]=-(pitch+hip.r[0]+knee.r[0])-o[ZNB+8+i]*ZD;
  boltLink(boltRoot,hip);
  boltLink(boltLeg,knee);
  boltLink(boltLeg,ank);
  // Support points on boltPaw, normalized by depth, sole height and width.
  const h=L.sole,d=L.depth,x=Math.abs(boltLeg[1])*L.width,y=boltLeg[5]*h,z=boltLeg[9]*d;
  lowest=Math.min(lowest,boltLeg[13]+Math.min(
   -.191*z-.984*y, -.108*z-.996*y, -.108*z-.983*y-.235*x,
   .142*z-y, .142*z-.987*y-.256*x, .587*z-.998*y-.353*x, .62*z-.998*y-.051*x))
 }
 const ground=-lowest*g.S;
 root.p[1]=special&&g.id==='trex'?Math.max(root.p[1],ground):ground
}
Object.assign(RSP.trex,{
 apply:(g,o)=>{
  boltStance(g,o);
  // Limit the tail's downward slope in world space during the roar.
  const base=g.tail[0];
  base.r[0]=Math.max(base.r[0],-12*ZD-g.root.r[0])
 },
 vr:-27,
 // The hinged jaw, teeth and visor inherit the skull scale.
 extra:g=>{g.head.s=[1.2,1.2,1.2]},
 torso:(g,p)=>{rs(g,RNV,Z3,[.885,.918,1.478],{e:2.6});rs(g,p.R,[0,.179,.015],[1.04,.712,1.5],{tf:.82,hb:.8,yb:-.2});rs(g,p.BS,[0,-.302,.06],[.885,.403,1.31],{tf:.85,tb:.8});
  for(let i=0;i<3;i++)rgl(g,p.C,[0,.112-i*.09,.63],[.18,.025,.02]);for(const s of [-1,1]){boltHub(g,p,s*.642,-.19,-.15,s,.57);
   rdk(g,RNV,[s*.466,.067,.495],.343,.15);
   rdk(g,RWH,[s*.539,.067,.495],.287,.135);
   rdk(g,p.R,[s*.609,.067,.495],.151,.052)}},
 neck:{p:[0,.20,.45],r:5,m:(g,p)=>{rs(g,RJT,[0,.122,.126],[.47,.462,.47],{e:2.4});rs(g,p.R,[0,.262,.277],[.564,.428,.609],{tf:.85})}},
 head:{p:[0,.316,.583],r:34,m:(g,p)=>{
  // A level bite line and a heavier brow over a tapered nose.
  g.add(loftP([[-.47,0,.085,.223,.158,3],[-.353,0,.122,.345,.235,3],
   [-.091,0,.128,.374,.251,3.5],[.145,0,.122,.349,.244,3.6],
   [.49,0,.057,.278,.179,4],[.574,0,.052,.229,.146,4],[.599,0,.042,.186,.108,4]],20),col(p.R),Z3,O3,Z3,PANEL);
  rs(g,p.R,[0,.013,-.34],[.686,.512,.35],{tb:.82,e:3.4});
  rs(g,RMO,[0,-.135,.118],[.516,.118,.814],{tf:.81,p:4});
  boltVisor(g,p,.36,.189,.029,.265,.14,-.08);
  for(const side of [-1,1]){
   rs(g,REH,[side*.247,.137,.51],[.044,.051,.091],{m:6,n:10},[-.54,side*.48,0]);
   for(let i=0;i<5;i++)rtooth(g,[side*(.27-i*.011),-.14,.012+i*.112],0)
  }
 }},
 jaw:{p:[0,-.151,-.271],r:1,m:(g,p)=>{
  rs(g,RWH,[0,-.117,.383],[.63,.226,.87],{tf:.77,hf:.83,p:4.6,e:3.25});
  for(const s of [-1,1])for(let i=0;i<4;i++)rtooth(g,[s*(.257-i*.011),-.003,.336+i*.112],1)
 }},
 arms:Object.assign(RSP.trex.arms,{p:[.518,.067,.495],rs:18,re:-36,up:(g,p)=>{rlimb(g,p.R,[0,.03,0],.27,.17,.2)},fo:(g,p)=>{rlimb(g,p.B,[0,.02,0],.27,.144,.16);rs(g,RJT,[0,-.273,-.017],[.172,.149,.182],{tf:.8});
  for(const s of [-1,0,1])rs(g,RNV,[s*.055,-.322,-.098],[.047,.069,.138],{tb:.58,hb:.55,m:6,n:10},[-.29,0,0])}}),
 hind:Object.assign(RSP.trex.hind,{width:.521,depth:.763,r:13,kr:65,ul:.539,ll:.48,up:(g,p,s)=>{
   rlimb(g,p.R,[0,.034,0],.617,.49,.569,.79);
   rs(g,p.R,[s*.012,.067,-.034],[.522,.941,1.018],{e:2.05,p:2.14,tb:.89,m:10,n:16});
   rs(g,p.B,[s*.064,-.025,0],[.476,.776,.805],{e:2.08,p:2.15})
  },lo:(g,p)=>{zjoint(g,[0,0,0],1,.24,p.C,RJT);zjoint(g,[0,0,0],-1,.24,p.C,RJT);rlimb(g,p.R,[0,.024,0],.524,.325,.378,.8)},
  ft:(g,p)=>{
   rs(g,RNV,[0,-.061,-.027],[.343,.196,.34],{e:2.4});
   boltPaw(g,p,RSP.trex.hind,true)
  },sole:.284}),
 tail:Object.assign(RSP.trex.tail,{p:[0,-.04,-.661],segs:[[.81,20,(g,p)=>{rs(g,p.R,[0,0,-.405],[.732,.702,1.033],{tb:.7,hb:.72,p:2.8});rs(g,RWH,[0,-.232,-.405],[.676,.274,.951],{tb:.68,hb:.65,yb:.54,m:8,n:14});for(const s of [-1,1])rgl(g,p.C,[s*.348,-.112,-.405],[.045,.102,.535],[0,s*.245,0])}],
  [.70,-1,(g,p)=>{rs(g,p.R,[0,0,-.35],[.497,.494,.853],{tb:.75,hb:.78});rs(g,RWH,[0,-.172,-.35],[.467,.211,.793],{tb:.7,hb:.7,yb:.45,m:8,n:14});for(const s of [-1,1])rgl(g,p.C,[s*.23,-.079,-.35],[.04,.081,.406],[0,s*.16,0])}],[.57,-6,(g,p)=>rs(g,p.R,[0,0,-.285],[.308,.292,.69],{tb:.65,hb:.64,p:2.5})],[.27,0,(g,p)=>rs(g,p.R,[0,0,-.135],[.157,.15,.36],{tb:.18,hb:.2,p:2.2})]]})});
// Keep the white shoulder and hip shells legible in shadow. Partial fill
// retains the panel texture and fades at night.
function whiteGuard(g,pos,d,shape,rot){
 g.add(zarm(d[0],d[1],d[2],shape),col(RWH,.46),pos,O3,rot||Z3,PANEL)
}
Object.assign(RSP.cheetah,{
 extra:g=>{g.head.s=[1.09,1.09,1.09]},
 apply:(g,o)=>{
  boltStance(g,o);
  // A sideways sweep keeps the tip clear of the hocks as the legs extend.
  for(const t of g.tail)t.r[1]*=.48;
  g.tail[0].r[1]-=.48
 },
 torso:(g,p)=>{rs(g,RNV,[0,-.042,0],[.434,.466,1.73],{e:2.45,hb:.73,yb:.20});rs(g,p.R,[0,-.012,.544],[.544,.715,.873],{e:2.29,tf:.85,p:2.45});rs(g,p.R,[0,.05,-.612],[.502,.542,.714],{e:2.4,tb:.85});rs(g,p.R,[0,.087,.039],[.509,.582,1.803],{e:2.28,p:2.32,yf:.12,yb:-.14,hb:.72});rs(g,RWH,[0,-.246,.237],[.354,.177,1.09],{tf:.8,tb:.61,yb:.83,yf:-.18});
  for(const s of [-1,1]){rgl(g,p.C,[s*.251,.047,-.02],[.031,.077,.358]);rdk(g,RNV,[s*.216,-.06,.68],.408,.136);rdk(g,RNV,[s*.194,-.07,-.69],.351,.145)}},
 neck:{p:[0,.06,.8],r:0,m:(g,p)=>{rs(g,RJT,[0,.05,.06],[.24,.27,.27],{e:2.4});rs(g,p.R,[0,.1,.13],[.3,.25,.33],{tf:.8})}},
 head:{p:[0,.031,.303],r:9,m:(g,p)=>{
  rs(g,p.R,[0,.019,0],[.391,.321,.489],{tf:.7,hf:.68,yf:-.21,e:3.1,p:3.3});
  rs(g,RWH,[0,-.076,.178],[.327,.207,.354],{tf:.61,hf:.71,e:2.41});
  rs(g,RNV,[0,-.015,.33],[.123,.081,.078],{e:2.35,m:8,n:14});
  boltVisor(g,p,.181,.055,.107,.16,.33,-.17);
  rs(g,RWH,[0,.122,.107],[.272,.064,.257],{tf:.69,m:8,n:14},[.23,0,0])
 }},
 jaw:{p:[0,-.099,-.094],r:0,m:(g,p)=>rs(g,RWS,[0,-.037,.256],[.234,.092,.309],{tf:.7})},
 ears:{p:[.119,.124,-.112],back:48,out:14,m:(g,p,s)=>{
  rs(g,RNV,[0,.029,0],[.099,.135,.174],{e:2.2,m:7,n:12});
  rdk(g,p.R,[s*.046,.038,0],.081,.021)
 }},
 front:Object.assign(RSP.cheetah.front,{width:.205,depth:.298,p:[.22,-.06,.68],r:-17,kr:-56,ul:.494,ll:.491,up:(g,p,s)=>{
   rlimb(g,RNV,[0,.027,0],.537,.25,.293,.85);
   whiteGuard(g,[s*.066,-.06,0],[.302,.536,.465],{e:2.14,p:2.3});
   rdk(g,RWS,[s*.218,0,0],.176,.028);rdk(g,RWH,[s*.233,0,0],.142,.017,.34)
  },lo:(g,p,s)=>{rdk(g,RJT,Z3,.205,.244);rdk(g,p.C,[s*.126,0,0],.091,.016,1);rlimb(g,p.R,[0,.02,0],.518,.182,.203,.86)},
  ft:(g,p)=>{
   rdk(g,RJT,Z3,.13,.151);
   boltPaw(g,p,RSP.cheetah.front,true)
  },sole:.127}),
 hind:Object.assign(RSP.cheetah.hind,{width:.191,depth:.286,p:[.20,-.07,-.69],sole:.127,r:11,kr:47,ul:.487,ll:.514,ft:(g,p)=>{rdk(g,RJT,Z3,.112,.125);boltPaw(g,p,RSP.cheetah.hind,true)},up:(g,p,s)=>{
   rlimb(g,RNV,[0,.038,0],.546,.248,.304);
   whiteGuard(g,[s*.078,-.193,0],[.274,.377,.575],{tf:.74,hf:.74,e:2.6,p:3},[Math.PI/2,0,0]);
   boltHub(g,p,s*.21,-.014,0,s,.29)
  },lo:(g,p,s)=>{rdk(g,RJT,Z3,.174,.236);rdk(g,p.C,[s*.122,0,0],.078,.016,1);rlimb(g,p.B,[0,.025,0],.548,.159,.17,.88)}}),
 tail:Object.assign(RSP.cheetah.tail,{p:[0,.104,-.825],segs:[
  [.402,-21,(g,p)=>rs(g,p.R,[0,0,-.201],[.169,.18,.455],{tb:.8})],
  [.398,-15,(g,p)=>{rs(g,p.R,[0,0,-.199],[.149,.149,.449],{tb:.8});rgl(g,p.C,[0,.07,-.15],[.028,.02,.158])}],
  [.363,10,(g,p)=>rs(g,p.R,[0,0,-.181],[.127,.127,.416],{tb:.75})],
  [.301,31,(g,p)=>{rs(g,p.B,[0,0,-.147],[.144,.151,.345],{tb:.7});rgl(g,p.C,[0,.012,-.183],[.151,.143,.28])}]
 ]})});
Object.assign(RSP.bear,{
 apply:boltStance,
 torso:(g,p)=>{rs(g,RNV,Z3,[1.15,.847,1.62],{e:3.05,p:3.5});rs(g,p.R,[0,.153,0],[1.365,.786,1.838],{hb:.9,tb:.95,yb:-.09,e:3.12,p:3.65});rs(g,p.B,[0,-.3,0],[.8,.34,1.16],{e:2.4});rs(g,RWH,[0,.02,.67],[.86,.68,.44],{e:2.3,tf:.9});
  for(const s of [-1,1]){rgl(g,p.C,[s*.68,.13,-.115],[.046,.098,.379]);whiteGuard(g,[s*.582,-.167,-.558],[.38,.565,.57],{e:2.64,p:2.6});boltHub(g,p,s*.766,-.165,-.558,s,.242)}},
 neck:{p:[0,.09,.76],r:0,m:(g,p)=>rs(g,RJT,[0,.05,.08],[.5,.38,.4],{e:2.4})},
 head:{p:[0,.046,.325],r:6,m:(g,p)=>{
  rs(g,p.R,Z3,[.774,.665,.748],{e:2.39,p:2.8,tf:.84});
  rs(g,RWH,[0,-.12,.334],[.506,.341,.44],{e:2.38,tf:.87,hf:.89});
  rs(g,RNV,[0,-.021,.505],[.203,.129,.133],{e:2.48});
  boltVisor(g,p,.34,.086,.195,.246,.46,.06);
  for(const s of [-1,1])rs(g,p.R,[s*.269,-.112,.102],[.162,.31,.394],{tf:.84,m:8,n:14},[.08,s*.22,0])
 }},
 jaw:{p:[0,-.184,-.118],r:0,m:(g,p)=>rs(g,RWS,[0,-.058,.377],[.446,.161,.437],{tf:.85})},
 ears:{p:[.252,.265,-.09],out:16,m:(g,p)=>{
  rs(g,RNV,[0,.066,0],[.195,.221,.157],{e:2.1,m:8,n:14});
  rpl(g,RJT,OROUND(.119,.126,12),.034,[0,.066,.065],Z3,.009)
 }},
 front:Object.assign(RSP.bear.front,{width:.506,depth:.60,p:[.495,-.15,.51],ul:.35,ll:.32,r:9,kr:-9,up:(g,p,s)=>{rlimb(g,RNV,[0,.05,0],.399,.34,.4);whiteGuard(g,[s*.127,.166,0],[.47,.78,.776],{e:2.49,p:2.6});boltHub(g,p,s*.344,-.045,0,s,.407)},
  lo:(g,p)=>{rdk(g,RJT,Z3,.24,.36);rlimb(g,p.B,[0,.032,0],.387,.443,.51,.891,{e:3.8,p:5.6})},
  ft:(g,p)=>boltPaw(g,p,RSP.bear.front,false),sole:.211}),
 hind:Object.assign(RSP.bear.hind,{width:.472,depth:.555,p:[.46,-.199,-.565],ul:.34,ll:.305,r:-3,kr:12,up:(g,p)=>rlimb(g,RNV,[0,.05,0],.39,.33,.36),lo:(g,p)=>{rdk(g,RJT,Z3,.23,.33);rlimb(g,p.B,[0,.032,0],.371,.41,.476,.91,{e:3.7,p:5.2})},
  ft:(g,p)=>boltPaw(g,p,RSP.bear.hind,false),sole:.196}),
 tail:Object.assign(RSP.bear.tail,{segs:[[.24,10,(g,p)=>rs(g,p.R,[0,0,-.1],[.19,.19,.26],{tb:.6,e:2.3})]]})});
Object.assign(RSP.elephant,{
 apply(g,o){
  boltStance(g,o);
  // The raised spray pose extends the curled links in line with the first one.
  const lift=clamp((o[ZCI.K1]-12)/46,0,1);
  if(lift>0){
   const keys=[ZCI.K1,ZCI.K2,ZCI.K3,ZCI.K4];
   for(let i=1;i<4;i++)o[keys[i]]+=(this.trunk.r[i]-o[keys[i]])*lift;
   o[ZCI.NZ]+=(this.trunk.nz-o[ZCI.NZ])*lift
  }
  // boltStance leaves specials alone. Brace the feet during spray recoil.
  if(ANI&&ANI.rg===g&&ANI.cl===RCL.elephant.sp){
   const pitch=g.root.r[0];
   let low=Infinity;
   for(const {hip,knee,L} of g.legs){
    const a=pitch+hip.r[0],b=a+knee.r[0];
    low=Math.min(low,hip.p[1]*Math.cos(pitch)-hip.p[2]*Math.sin(pitch)-L.ul*Math.cos(a)-L.ll*Math.cos(b)-L.sole)
   }
   g.root.p[1]=-low*g.S
  }
 },
 torso:(g,p)=>{
  rs(g,RNV,Z3,[1.29,1.27,2.08],{e:2.7});
  rs(g,p.B,[0,-.408,0],[1.23,.52,1.86],{e:2.5});
  rs(g,p.R,[0,.22,-.06],[1.56,1.03,2.27],{p:4,e:3,hb:.86,tb:.92,yb:-.13});
  for(const s of [-1,1]){
   rs(g,p.R,[s*.624,.265,-.705],[.383,.685,.889],{e:2.65,hb:.65,yb:-.19});
   whiteGuard(g,[s*.696,-.123,-.72],[.403,.732,.844],{e:3.1,p:3.5,hb:.8});
   rs(g,RNV,[s*.769,.24,-.71],[.16,.225,.626],{p:4});
   rgl(g,p.C,[s*.846,.24,-.71],[.037,.084,.434]);
   boltHub(g,p,s*.885,-.351,-.716,s,.39);
   whiteGuard(g,[s*.634,-.22,.654],[.407,.644,.744],{e:2.7,p:3});
   boltHub(g,p,s*.874,-.318,.655,s,.51)}},
 neck:{p:[0,.23,.90],r:3,m:(g,p)=>rs(g,RJT,[0,.05,.1],[.8,.6,.5],{e:2.4})},
 head:{p:[0,.088,.473],r:2,m:(g,p)=>{
  rs(g,RNV,Z3,[1.02,.983,1.08],{e:2.5});
  rs(g,p.B,[0,.278,-.09],[1.048,.544,.88],{e:2.4});
  rs(g,RWH,[0,.057,.235],[1.106,.849,.928],{tf:.72,hf:.69,yf:-.21,e:3,p:3.6});
  boltVisor(g,p,.511,.103,.386,.318,.34,.24);
  for(const s of [-1,1]){
   rdk(g,p.B,[s*.47,-.249,.373],.319,.209);
   ztube(g,col(RIV,.52),[[s*.476,-.251,.399],[s*.512,-.529,.45],[s*.539,-.757,.629],
    [s*.547,-.863,.899],[s*.538,-.795,1.125]],[.151,.135,.105,.069,.02],{seg:12,sub:4,dt:PANEL})}}},
 jaw:{p:[0,-.254,-.187],r:0,m:(g,p)=>rs(g,RJT,[0,-.05,.289],[.636,.247,.54],{tf:.8})},
 ears:{p:[.619,.312,-.066],flap:20,m:(g,p,s)=>{
  const rim=[[-.49,.342],[-.42,.442],[.153,.611],[.298,.574],[.547,.286],[.298,-.342],[-.226,-.649],[-.349,-.633],[-.496,-.47]].reverse();
  const rot=[0,Math.PI/2,0],at=d=>[s*d,-.202,-.318];
  rdk(g,RJT,Z3,.267,.245);
  rpl(g,p.R,rim,.23,at(.028),rot,.061);
  rpl(g,RWH,rim.map(([x,y])=>[.965*x,.946*y-.051]),.133,at(.158),rot,.043);
  rpl(g,p.B,rim.map(([x,y])=>[.766*x-.032,.763*y-.025]),.104,at(.215),rot,.032);
  ztube(g,col(p.C,1),[[.301,.177],[.196,-.119],[.126,-.23],[-.195,-.434]].map(([x,y])=>[s*.268,y-.202,-.318-x]),[.018,.03,.031,.018],{seg:8,sub:3})}},
 trunk:Object.assign(RSP.elephant.trunk,{p:[0,-.19,.48],r:[-18,10,24,39],nz:48,segs:[[.507,.409,.488],[.452,.365,.446],[.389,.318,.392],[.312,.265,.338]],
  m:(g,p,s,i)=>{rdk(g,RNV,Z3,s[0]*.8,s[2]*.6,0,'x');rlimb(g,p.B,[0,.044,0],s[1]+.107,s[0],s[2],.935,{p:4});if(i<3)g.add(zloft([[-.03,0,0,s[0]*.514,s[2]*.514,2.62],[.03,0,0,s[0]*.514,s[2]*.514,2.62]],2,20),col(p.C,1),[0,-s[1]*.5,0],O3,[Math.PI/2,0,0])}}),
 tail:Object.assign(RSP.elephant.tail,{p:[0,.187,-1.069],segs:[
  [.45,-21,(g,p)=>rs(g,p.B,[0,0,-.21],[.132,.144,.523],{tb:.78})],
  [.316,-46,(g,p)=>rs(g,RNV,[0,0,-.153],[.105,.113,.39])],
  [.166,-14,(g,p)=>rs(g,RJT,[0,0,-.072],[.176,.226,.302],{tb:.45,hb:.42})]]}),
 front:Object.assign(RSP.elephant.front,{ul:.452,ll:.408,
  up:g=>whiteGuard(g,[0,-.213,0],[.676,.723,.581],{tf:.85,hf:.86,e:2.7,p:3.2},[Math.PI/2,0,0]),
  lo:(g,p)=>{
   zjoint(g,Z3,1,.3,p.C,p.B);zjoint(g,Z3,-1,.3,p.C,p.B);
   whiteGuard(g,[0,-.195,0],[.691,.705,.579],{tf:1.04,hf:1.04,e:2.8,p:3.6},[Math.PI/2,0,0])
  },
  ft:(g,p)=>{rs(g,p.B,[0,-.042,.064],[.742,.396,.854],{e:3.4,p:4,tf:.95});for(let i=-1;i<=1;i++)rs(g,i?RWH:RJT,[i*.256,-.143,i?.271:.403],[.238,.188,.234],{tf:.69,e:2.6,m:9,n:14});
   for(const s of [-1,1])rgl(g,p.C,[s*.115,-.131,.465],[.032,.121,.043],[.353,0,0])},sole:.24}),
 hind:Object.assign(RSP.elephant.hind,{p:[.539,-.35,-.716],ul:.442,ll:.406,
  up:g=>whiteGuard(g,[0,-.213,0],[.653,.702,.568],{tf:.85,hf:.86,e:2.7,p:3.2},[Math.PI/2,0,0]),
  lo:(g,p)=>{
   zjoint(g,Z3,1,.3,p.C,p.B);zjoint(g,Z3,-1,.3,p.C,p.B);
   whiteGuard(g,[0,-.195,0],[.669,.688,.567],{tf:1.04,hf:1.04,e:2.8,p:3.6},[Math.PI/2,0,0])
  },ft:null,sole:.24})});
Object.assign(RSP.kangaroo,{
 vr:13,
 apply:(g,o)=>{
  // Fold the forearms up as the long feet swing under the chest.
  for(let i=0;i<2;i++){
   const leg=g.legs[i],swing=leg.hip.r0[0]-leg.hip.r[0];
   const tuck=Math.max(0,swing-18*ZD);
   g.arms[i].el.r[0]-=tuck*.94;
   leg.hip.r[0]+=tuck*.39
  }
  boltStance(g,o);
  // The long toes and short heel have different contact edges from the paws.
  const toe=-o[ZNB+8]*ZD,L=g.legs[0].L;
  g.root.p[1]+=g.S*Math.sin(toe)*(toe>0?.632-2.05*L.sole:-.043+.58*L.sole);
  // Rest the underside of the red tip on the floor, but let hops lift it.
  // Project world up into the tail hinge frame after body roll and tail yaw.
  const t=g.tail[0],pitch=g.root.r[0],roll=g.root.r[2],yaw=t.r[1];
  const side=Math.cos(pitch)*Math.sin(roll),up=Math.cos(pitch)*Math.cos(roll),back=-Math.sin(pitch);
  const across=side*Math.cos(yaw)-back*Math.sin(yaw),along=side*Math.sin(yaw)+back*Math.cos(yaw);
  const height=g.root.p[1]/g.S+up*t.p[1]+back*t.p[2];
  // Each contact traces a circle. Lift only as far as the lowest plate needs.
  let cr=Math.cos(t.r[0]),sr=Math.sin(t.r[0]);
  for(const [link,points] of g.q.tail.contacts){
   const m=skRel(t,g.tail[link]);
   for(const point of points){
    const [x,y,z]=skX(m,point);
    const a=up*y+along*z,b=along*y-up*z;
    if(height+across*x+a*cr+b*sr>=0)continue;
    const angle=Math.asin(clamp(-(height+across*x)/Math.hypot(a,b),-1,1))-Math.atan2(a,b);
    t.r[0]=angle;cr=Math.cos(angle);sr=Math.sin(angle)
   }
  }
 },
 torso:(g,p)=>{
  rs(g,RNV,Z3,[.557,.85,.61],{m:8,n:14});
  rlimb(g,p.R,[0,.504,.046],.765,.752,.79,.91,{m:8,n:14});
  rs(g,RWH,[0,.067,.223],[.426,.424,.203],{m:7,n:12});
  rs(g,p.B,[0,-.226,.045],[.545,.421,.526],{m:8,n:14});
  rs(g,p.R,[0,-.151,-.093],[.78,.46,.774],{e:2.7,m:9,n:16})},
 arms:Object.assign(RSP.kangaroo.arms,{p:[.376,.327,.162],rs:26,re:-70,ul:.25,
  up:(g,p)=>{rlimb(g,RWH,[0,.087,0],.382,.215,.248,.70,{m:7,n:10});rdk(g,RWH,Z3,.257,.189);rdk(g,RWS,Z3,.153,.20)},
  fo:(g,p)=>{rdk(g,RJT,Z3,.165,.185);rdk(g,RWS,Z3,.092,.198);
   rlimb(g,p.R,[0,-.012,0],.286,.191,.207,.91,{m:6,n:10});rs(g,RWH,[0,-.292,0],[.198,.107,.167],{m:6,n:10});
   for(const x of [-.095,0,.095]){
    const y=x ? -.426 : -.461;
    ztube(g,col(RNV),[[x*.65,-.316,0],[x,y+.04,.018],[x,y,-.048],[x*1.12,y+.039,x ? -.133 : -.149]],[.049,.059,.046,.019],{seg:9,sub:3,dt:PANEL})
   }}}),
 neck:{p:[0,.408,.084],r:-1,m:(g,p)=>rlimb(g,RJT,[0,.38,.043],.476,.229,.24,1.11,{m:7,n:12})},
 head:{p:[0,.362,.065],r:-2,m:(g,p)=>{
  rs(g,p.R,[0,.021,0],[.434,.389,.51],{tf:.76,hf:.71,m:9,n:14});
  rs(g,RWH,[0,-.057,.152],[.423,.235,.625],{tf:.53,hf:.68,yf:-.21,m:9,n:14});
  rs(g,p.R,[0,.03,.26],[.255,.129,.33],{tf:.51,hf:.57,yf:-.5,m:6,n:10});
  rs(g,RNV,[0,-.012,.413],[.138,.109,.116],{m:6,n:10});
  boltVisor(g,p,.184,.065,.124,.16,.42,.34)}},
 jaw:{p:[0,-.089,.036],r:0,m:(g,p)=>rs(g,RWS,[0,-.051,.206],[.227,.103,.346],{tf:.7,m:6,n:10})},
 ears:{p:[.115,.153,-.11],back:55,out:12,m:(g,p,s)=>{
  const leaf=[[-.047,0],[.047,0],[.096,.181],[.083,.327],[.021,.513],[0,.543],[-.046,.451],[-.103,.243]];
  rpl(g,p.R,leaf,.125,Z3,[0,Math.PI/2,0],.041);
  rpl(g,RNV,leaf.map(([x,y])=>[x*.74,y*.79+.04]),.031,[s*.06,0,0],[0,Math.PI/2,0],.011);
  g.add(zplate(leaf.map(([x,y])=>[x*.52,y*.61+.081]),.019,.006),col(p.C,1),[s*.076,0,0],O3,[0,Math.PI/2,0])}},
 hind:Object.assign(RSP.kangaroo.hind,{r:42,kr:44,ul:.53,ll:.534,sole:.206,
  up:(g,p,s)=>{
   rlimb(g,p.B,[0,.175,0],.82,.522,.682,.78,{m:9,n:14});
   rs(g,RWH,[s*.235,-.182,0],[.307,.594,.661],{m:12,n:16,e:2.15,p:2.16});
   boltHub(g,p,s*.263,.131,0,s,.235)},
  lo:(g,p)=>{
   rdk(g,RNV,Z3,.246,.261);
   rlimb(g,p.R,[0,.037,0],.572,.229,.258,.7,{m:7,n:12});
   rlimb(g,RJT,[0,-.277,-.082],.28,.104,.102,.76,{m:6,n:10})},
  ft:(g,p,s)=>{
   boltHub(g,p,s*.116,.015,0,s,.16);rdk(g,RJT,Z3,.136,.184);
   rs(g,RWH,[0,-.099,.227],[.335,.214,.747],{tf:.88,hf:.69,yf:-.31,e:3.8,p:5,m:9,n:14});
   for(let i=-1;i<=1;i++)rs(g,RNV,[i*.092,-.135,.541],[.102,.142,.278],{tf:.74,hf:.65,yf:-.35,m:6,n:10});
   for(const x of [-.046,.046])rgl(g,p.C,[x,-.091,.576],[.022,.03,.174],[.32,0,0])}}),
 tail:(()=>{
  // Cache the underside of each terminal shell once, including the outer
  // edges that can touch first when the tail swings away from center.
  const contacts=[];
  const shell=(link,w,h,l,z,tb)=>{
   const mesh=zarm(w,h,l,{m:8,n:12,tb,hb:link===3?.36:1,e:2.8,p:3}),points=new Map();
   for(let i=0;i<mesh.p.length;i+=3){
    const [x,y,d]=mesh.p.slice(i,i+3);
    if(y<-.04&&(link===3||d<0))points.set(x+','+d,[x,y,z+d])
   }
   contacts.push([link,[...points.values()]]);
   return (g,color)=>g.add(mesh,col(color),[0,0,z],O3,Z3,PANEL)
  };
  const cuff=shell(2,.328,.35,.56,-.217,.7),tip=shell(3,.225,.224,.565,-.222,.24);
  return Object.assign(RSP.kangaroo.tail,{contacts,segs:[
   [.448,-87,(g,p)=>rs(g,p.R,[0,0,-.213],[.55,.57,.56],{m:8,n:12,tb:.75,hb:.75})],
   [.45,6,(g,p)=>{rs(g,p.R,[0,0,-.218],[.434,.469,.563],{m:8,n:12,tb:.75});rdk(g,RNV,Z3,.273,.277)}],
   [.445,24,(g,p)=>{cuff(g,p.B);for(const s of [-1,1])rgl(g,p.C,[s*.158,.031,-.196],[.032,.05,.262])}],
   [.445,14,(g,p)=>tip(g,p.R)]]})
 })()});
Object.assign(RSP.eagle,{
 torso:(g,p)=>{rs(g,RNV,Z3,[.4,.46,.83],{e:2.5});rs(g,p.R,[0,.15,-.02],[.5,.3,.82],{tb:.8,e:2.5});rs(g,p.R,[0,.062,.23],[.57,.577,.487],{e:2.2,p:2.4});rs(g,RWH,[0,-.17,-.02],[.36,.24,.66],{tf:.85,tb:.75});rs(g,p.B,[0,.0,-.36],[.32,.3,.38],{tb:.7});
  for(const s of [-1,1]){
   rdk(g,RNV,[s*.317,.112,.202],.252,.166);
   boltHub(g,p,s*.393,.112,.202,s,.32)
  }},
 neck:{p:[0,.19,.32],r:-8,m:(g,p)=>{
  rs(g,RNV,[0,.085,.058],[.302,.31,.31],{e:2.6});
  rs(g,RJT,[0,.185,.113],[.33,.155,.302],{e:2.5},[.32,0,0])
 }},
 head:{p:[0,.25,.22],r:36,m:(g,p)=>{
  rs(g,RWH,[0,.049,-.01],[.398,.31,.476],{tf:.77,e:2.35,p:2.55});
  for(const s of [-1,1]){
   rs(g,RWH,[s*.124,.13,-.04],[.152,.113,.53],{hb:.32,tb:.4,yb:.55},[.065,-s*.08,0]);
   rs(g,RWH,[s*.131,-.031,-.058],[.151,.131,.471],{hb:.38,tb:.43,yb:.47},[-.11,-s*.1,0])
  }
  boltVisor(g,p,.178,.064,.092,.178,-.25,.08);
  // Sweep the gold bill down to a narrow hook beyond the movable lower beak.
  g.add(loftP([[.145,0,.019,.113,.085],[.23,0,.011,.121,.085],
   [.295,0,-.003,.101,.073],[.344,0,-.032,.079,.065],[.369,0,-.076,.052,.06],
   [.378,0,-.107,.029,.064],[.382,0,-.131,.009,.032]],16),col(RGOLD),Z3,O3,Z3,PANEL)
 }},
 jaw:{p:[0,-.061,.131],r:0,m:(g,p)=>rs(g,RGOLD2,[0,-.02,.069],[.187,.065,.215],{tf:.5,hf:.46})},
 hind:Object.assign(RSP.eagle.hind,{p:[.16,-.112,-.03],r:-48,kr:-43,ul:.309,ll:.168,sole:.128,
  up:(g,p,s)=>{
   rdk(g,RJT,Z3,.194,.188);
   rlimb(g,RNV,[0,.061,0],.387,.18,.24);
   rs(g,RWH,[s*.101,-.116,0],[.17,.305,.447],{e:2.55,tf:.72,hf:.54},[Math.PI/2,0,0]);
   rdk(g,RWS,[s*.184,-.043,0],.124,.022)
  },
  lo:(g,p,s)=>{
   rlimb(g,RJT,[0,.027,0],.212,.123,.132);
   boltHub(g,p,s*.101,0,0,s,.149)
  },
  ft:(g,p)=>{
   rs(g,RGOLD,[0,-.057,.051],[.274,.144,.358],{p:4.2,e:3.1});
   for(const s of [-1,1]){
    const x=s*.064;
    rs(g,RGOLD,[x,-.056,.164],[.142,.135,.22],{tf:.85,m:8,n:12});
    rs(g,RNV,[x,-.077,.259],[.092,.12,.159],{tf:.34,hf:.34,yf:-.7,e:2.4,m:8,n:12})
   }
  }}),
 tail:Object.assign(RSP.eagle.tail,{segs:[[.3,-10,(g,p)=>{
  rs(g,RJT,[0,0,-.08],[.275,.171,.33],{tb:.77});
  for(const s of [-1,1]){
   rs(g,p.B,[s*.09,0,-.35],[.205,.139,.676],{tb:.59,hb:.53,m:9,n:14},[0,-s*.095,0]);
   rs(g,RWH,[s*.105,.044,-.539],[.154,.104,.736],{hb:.46,tb:.59,m:9,n:14},[0,-s*.23,0])
  }
  rs(g,p.R,[0,.091,-.208],[.26,.092,.474],{tb:.51,hb:.65})
 }]]}),
 extra:(g,root,M,p,R0)=>{
  g.wings=[];
  for(const s of [1,-1]){
   const sw=kid(root,null,[s*.272,.109,.042]);
   const we=kid(sw,M(gg=>{
    rs(gg,RNV,[s*.25,0,0],[.25,.16,.57],{tf:.78},[0,s*Math.PI/2,0]);
    rs(gg,p.R,[s*.26,-.064,.044],[.23,.16,.55],{tf:.8},[0,s*Math.PI/2,0]);
    gg.add(CYL20,col(RJT),[s*.04,-.046,0],[.106,.118,.106],Z3,PANEL)
   }),Z3.slice());
   const el=kid(we,M(gg=>{
    // Rounded flight feathers and shorter white coverts, both fixed to the wrist.
    const feather=(hex,x,y,z,w,len,sweep)=>{
     const outline=OFEATHER(w,len).map(([u,v])=>[s*(u-v*sweep),v]);
     if(s>0)outline.reverse();
     rpl(gg,hex,outline,.083,[s*x,y,z],[Math.PI/2,0,0],.029)
    };
    for(let i=0;i<4;i++){
     feather(p.B,.006+i*.173,-.026-i*.026,-.05,.344,.624-i*.084,.57+i*.512);
     feather(RWH,.011+i*.165,-.13-i*.023,-.02,.302,.404-i*.065,.55+i*.596)
    }
    rs(gg,RNV,[s*.508,-.049,.006],[.218,.205,1.17],{tf:.65,m:10,n:16},[0,s*Math.PI/2,0]);
    rs(gg,p.R,[s*.54,-.136,.079],[.209,.19,1.29],{tf:.62,hf:.81},[0,s*Math.PI/2,0]);
    rgl(gg,p.C,[s*.49,-.224,.013],[.55,.033,.05]);
    for(const [y,r,d,c,lit] of [[-.121,.152,.23,p.R,0],[-.232,.122,.047,RNV,0],[-.26,.091,.022,RJT,0],[-.273,.066,.012,p.C,1]])
     gg.add(CYL20,col(c,lit),[0,y,0],[r,d,r],Z3)
   }),[s*.55,0,0]);
   g.wings.push({sw,we,el,s})
  }
 }});
Object.assign(RSP.shark,{
 cy:.84,
 torso:(g,p)=>{rs(g,RNV,Z3,[.816,.89,1.48],{e:2.2,p:2.4});rs(g,p.R,[0,.179,0],[.944,.641,1.49],{e:2.4,tb:.8,hb:.8});rs(g,RWH,[0,-.235,0],[.885,.495,1.43],{e:2.3,tb:.8});rs(g,p.B,[0,0,-.55],[.52,.5,.52],{tb:.7,hb:.75,e:2.3});rs(g,RJT,[0,0,.58],[.48,.44,.26],{e:2.3});
  for(const s of [-1,1]){
   rs(g,p.R,[s*.351,.157,-.009],[.263,.452,.918],{e:3.5,p:4,tb:.67,hb:.66},[0,s*.064,0]);
   rs(g,RWH,[s*.308,-.242,-.044],[.288,.326,.932],{tb:.66,hb:.71,p:3.6});
   boltHub(g,p,s*.49,.014,.302,s,.515)
  }},
 head:{p:[0,.015,.827],r:0,m:(g,p)=>{
  // Both shells share the sloping nose seam. The hinge sits behind the teeth.
  g.add(loftP([[-.405,0,.134,.32,.213],[-.31,0,.198,.4,.266,3.4],
   [-.18,0,.184,.419,.252,3.4],[.09,0,.144,.39,.205,3.6],[.32,0,.097,.296,.14,3.4],
   [.51,0,.047,.182,.074],[.612,0,.012,.093,.042],[.637,0,.001,.033,.018]],22),col(p.R),Z3,O3,Z3,PANEL);
  g.add(loftP([[-.334,0,-.093,.337,.107],[-.16,0,-.122,.377,.103,3.4],
   [.09,0,-.104,.363,.077,3.6],[.32,0,-.091,.294,.067,3.2],[.51,0,-.064,.19,.049],
   [.61,0,-.029,.085,.024]],20),col(RWH),Z3,O3,Z3,PANEL);
  rs(g,RMO,[0,-.189,.06],[.57,.109,.54],{tf:.55});
  boltVisor(g,p,.369,.101,.112,.325,-.24,.21);
  for(const s of [-1,1])for(let j=0;j<5;j++)rtooth(g,[s*(.308-j*.027),-.186+j*.003,.022+j*.086],0)
 }},
 jaw:{p:[0,-.125,-.235],r:3,m:(g,p)=>{
  g.add(loftP([[-.092,0,-.011,.289,.127],[.015,0,-.066,.38,.2,3.2],
   [.133,0,-.096,.38,.187,3.4],[.264,0,-.14,.332,.12,3.1],
   [.465,0,-.148,.249,.07],[.594,0,-.133,.18,.036],[.647,0,-.12,.092,.013]],20),col(RWH),Z3,O3,Z3,PANEL);
  for(const s of [-1,1])for(let j=0;j<4;j++)rtooth(g,[s*(.299-j*.032),-.06-j*.005,.28+j*.082],1)
 }},
 tail:Object.assign(RSP.shark.tail,{segs:[
  [.36,0,(g,p)=>{
   rs(g,RNV,[0,0,-.15],[.621,.625,.596],{tb:.72,hb:.8});
   rs(g,p.R,[0,.212,-.168],[.608,.303,.58],{tb:.76,hb:.66,yb:-.33});
   rs(g,RWH,[0,-.21,-.16],[.613,.309,.566],{tb:.74,hb:.71,yb:.41})
  }],
  [.31,0,(g,p)=>{
   rs(g,RNV,[0,0,-.15],[.45,.418,.456],{tb:.71,hb:.79,e:2.4});
   rs(g,p.R,[0,.162,-.113],[.445,.19,.447],{tb:.68,hb:.69,yb:-.42});
   for(const s of [-1,1])rs(g,RWH,[s*.172,-.03,-.148],[.187,.344,.453],{tb:.6,hb:.68,p:4.8,e:3.3},[0,s*.16,0])
  }],
  [.25,0,(g,p)=>rs(g,p.B,[0,0,-.114],[.309,.277,.373],{tb:.64,hb:.68,e:2.3})],
  [.3,0,(g,p)=>{
   rs(g,p.R,[0,0,-.083],[.236,.259,.365],{tb:.65});
   // Each lobe shares a root with the last tail pivot. The red rim
   // follows the forward edge of the blue blade.
   for(const sign of [-1,1]){
    const rows=[[0,.125,.159],[.14,.237,.25],[.305,.479,.34],[.482,.728,.235],[.617,.923,.121],[.66,1.036,.014]];
    const lobe=(hex,shift,width,depth,x)=>{
     const profile=rows.map(([y,z,r])=>[y,x*r,sign*(z+shift*r),depth*r,r*width,2.5]);
     g.add(loftP(profile,16),col(hex),Z3,O3,[-sign*Math.PI/2,0,0],PANEL)
    };
    lobe(p.R,0,1,.37,0);
    for(const side of [-1,1]){
     lobe(p.B,.21,.815,.31,side*.34);
     // Follow the blade crown across its widest station, on both faces.
     const strip=[];
     for(const [i,t,w] of [[1,.28,.008],[1,.45,.027],[2,0,.032],[2,.52,.026],[2,.71,.006]]){
      const [y,z,r]=rows[i].map((v,j)=>v+(rows[i+1][j]-v)*t);
      strip.push([y,side*r*.65,sign*(z+r*.17),.02,w*1.55])
     }
     g.add(loftP(strip,10),col(p.C,1),Z3,O3,[-sign*Math.PI/2,0,0])
    }
   }
  }]]}),
 extra:(g,root,M,p,R0)=>{
  g.fins=[];
  for(const s of [1,-1]){
   // The two halves meet across the moving outer-fin pivot.
   // Bank the cross sections around the span without moving the hinge line.
   const bank=s*31*ZD,c=Math.cos(bank),b=Math.sin(bank);
   const blade=(gg,rows)=>gg.add(loftP(rows.map(([x,y,z,r])=>
    [x,-s*z*c+y*b,s*z*b+y*c,r*1.32,.037+r*.19,2.4]),16),
    col(p.B),Z3,O3,[0,s*Math.PI/2,bank],PANEL);
   const f=R0(kid(root,M(gg=>{
    rdk(gg,RNV,Z3,.26,.15);
    rs(gg,RJT,[s*.034,-.014,-.02],[.201,.164,.372],{e:2.5});
    rgl(gg,p.C,[s*.251,-.058,.003],[.259,.038,.046],[.5,s*.37,-s*.36]);
    blade(gg,[[-.045,0,0,.18],[.04,-.015,0,.237],[.22,-.087,-.08,.227],[.415,-.157,-.164,.19],[.475,-.173,-.19,.148]])
   }),[s*.386,-.236,.314],[0,s*28*ZD,-s*12*ZD]));
   const ou=R0(kid(f,M(gg=>blade(gg,[[-.035,.014,.012,.182],[.095,-.023,-.07,.166],[.203,-.044,-.091,.124],[.292,-.063,-.144,.061],[.336,-.066,-.194,.009]])),
    [s*.43,-.165,-.177],[0,0,-s*8*ZD]));
   g.fins.push({f,ou,s})
  }
  g.dorsal=kid(root,M(gg=>{
   gg.add(loftP([[0,0,0,.107,.415],[.13,0,.048,.096,.333],[.28,0,.155,.083,.233],
    [.42,0,.293,.067,.142],[.514,0,.42,.045,.076],[.55,0,.49,.016,.017]].map(([y,x,z,w,d])=>[y*1.22,x,z,w,d*1.1]),18),col(p.B),Z3,O3,[-Math.PI/2,0,0],PANEL);
   for(const s of [-1,1])rgl(gg,p.C,[s*.081,.306,-.184],[.036,.365,.047],[-.52,0,0])
  }),[0,.403,-.11]);
  g.stab=[1,-1].map(s=>R0(kid(root,M(gg=>rpl(gg,p.B,OFIN(.28,.25,.12).map(([a,c])=>[c*s,a]),.06,[0,0,-.12],[Math.PI/2,0,0])),[s*.22,-.14,-.47],[-8*ZD,0,0])));
  kid(root,M(gg=>rpl(gg,p.B,OFIN(.24,.22,.1).map(([x,y])=>[x,-y]),.06,[0,-.27,-.5],[0,Math.PI/2,0])),[0,0,0])}});

let ANI=null;
function buildAnimal(){if(!F.animal)return;for(const k of F.animal.kids)freeTree(k);F.animal.kids.length=0;ANI=RSP[S.animal||'trex']?rRig(S.animal||'trex',S.colors):animalModel(S.animal||'trex',S.colors);F.animal.kids.push(ANI.root);try{panelize(F.animal,{a:ANI.root,l:ANI.legs,w:ANI.wings,t:ANI.tail,j:ANI.jaw,h:ANI.head,k:ANI.trunk})}catch(e){console.warn('animal panels',e)}F.animal._tfp=0}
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
 else{const g0=H(P.x,P.z),water=g0<-.6&&!onDeck(P.x,P.z,P.y);
  if(water&&P.y<=-.25){P.yaw-=ix*2*dt;P.spd+=(iy*26*boost-P.spd)*Math.min(1,dt*2);const tv=inp.up?9:inp.dn?-9:0;P.vy+=(tv-P.vy)*Math.min(1,dt*3);move(P.spd*dt);
   if(P.y>-.9&&inp.up&&P.vy>6){P.vy=11;P.y=-.2;emit(P.x,.2,P.z,20,SPLASH,6,.6,.6,6,2);SFX.splash()}
   if(Math.random()<dt*4&&P.y<-1)emit(P.x,P.y+1,P.z,1,BUB,1,.3,1.5,-4)}
  else if(water){P.yaw-=ix*2*dt;P.spd+=(iy*26*boost-P.spd)*Math.min(1,dt*2);move(P.spd*dt);P.vy-=30*dt;if(P.y<=-.25&&P.vy<0){P.vy*=.3;emit(P.x,.2,P.z,14,SPLASH,5,.6,.5,6,2)}}
  else{P.yaw-=ix*1.5*dt;P.spd+=(iy*3-P.spd)*Math.min(1,dt*3);move(P.spd*dt);P.vy-=30*dt;if(!once.sharkland){once.sharkland=1;toast('Sharks need water! Flop back into the sea.',3)}}}
 if(inp.a1p&&P.a1cd<=0)animalAction(a);if(inp.a2p)openAnimals()}
function animalAction(a){const f=fwd(0);P.a1cd=1;if(ANI&&ANI.rg){if(a.a1==='Spray'){if(ANI.spT==null)ANI.spT=0;else if(ANI.spT>1.4)ANI.spT=.5}else if(a.a1==='Mega hop'){if(P.onG&&ANI.mega==null){ANI.mega=0;ANI.launched=0;P.a1cd=3;SFX.hop()}return}else if(a.a1!=='Swoop')ANI.spT=0}
 if(a.a1==='Roar'){P.a1cd=2;SFX.roar();P.roarT=1;emit(P.x+f[0]*4,P.y+5,P.z+f[2]*4,30,DUST,10,1,1,2);for(const p of peds)if(dist2(p.x,p.z,P.x,P.z)<30){p.vy=6;p.off=2.4}for(const t of targets)if(t.alive&&dist2(t.x,t.z,P.x,P.z)<22)hitTarget(t);for(const q of ANIMALS)if(dist2(q.x,q.z,P.x,P.z)<40){q.scare=3;q.tx=q.cx;q.tz=q.cz}}
 else if(a.a1==='Dash'){P.dashT=1.2;P.a1cd=4;SFX.boost()}
 else if(a.a1==='Swoop'){P.dashT=1.2;P.a1cd=2.5;SFX.boost()}
 else if(a.a1==='Mega hop'){if(P.onG){P.vy=34;P.onG=false;SFX.jump();emit(P.x,P.y,P.z,20,DUST,6,.8,.6,6,2)}}
 else if(a.a1==='Spray'){P.a1cd=.15;const o=l2w(0,2.4,3.2);shots.push({k:'bubble',x:o[0],y:o[1],z:o[2],vx:f[0]*60,vy:4,vz:f[2]*60,life:1.4,r:1.6,g:6});emit(o[0],o[1],o[2],6,SPLASH,5,.5,.5,6)}
 else{SFX.bump();const hx=P.x+f[0]*3,hz=P.z+f[2]*3;emit(hx,P.y+1.5,hz,12,SPARK,6,.5,.4,2);for(const t of targets)if(t.alive&&Math.hypot(t.x-hx,t.y-P.y-1.5,t.z-hz)<5+t.r)hitTarget(t)}}
function animAnimal(dt){if(!ANI)return;if(ANI.rg){P.roarT=Math.max(0,(P.roarT||0)-dt);rAnim(dt);return}const a=ANIM[S.animal]||ANIM.trex,sp=Math.abs(P.spd);P.walk+=sp*dt*(a.cat==='walk'?1.1:1.5);const sw=Math.sin(P.walk)*.6*Math.min(1,sp/4);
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
 {id:'hq',name:'Robot HQ',desc:'Frang, Shauncie and the crew',x:-699,z:120,need:UNLOCK.hq,face:[-750,120]},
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
function hurt(dmg,src){if(!HPS.on||HPS.inv>0||state!=='play'||KO.on)return false;if(SHLD.hits>0){SHLD.hits--;HPS.inv=.8;if(SHX.inst)SHX.block();tone(1200,1600,.12,'triangle',.05);if(!SHLD.hits)toast('Your shield is used up.',2.5);return false}HPS.hp-=dmg;HPS.inv=1.2;CAMKICK=Math.max(CAMKICK,.5);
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
const GALM1=build(g=>g.add(CYL20,col(0xd8c6ff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALM2=build(g=>g.add(CYL20,col(0x2b62ff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALM3=build(g=>g.add(CYL20,col(0x8a4dff,1),Z3,[1,1,1],[Math.PI/2,0,0])),GALF=build(g=>g.add(cylP(1,.12,20),col(0x3f74ff,1),Z3,[1,1,1],[Math.PI/2,0,0]));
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
 GAL.t+=dt;const tip=l2w(-.84,2.08,2.1),f=fwd(0),Lb=2900,yb=tip[1],gr=Math.min(1,GAL.t/.3),w=(2.3+.35*Math.sin(time*41))*gr;
 const R0=[0,P.yaw,0],FL=34,mid=(a,L)=>[tip[0]+f[0]*(a+L/2),yb,tip[2]+f[2]*(a+L/2)];GAL.n.p=mid(0,Lb);GAL.n.r=R0;GAL.n.s=[w,w,Lb];
 const pb=(10+1.2*Math.sin(time*23))*gr,po=(16+2*Math.sin(time*9))*gr;GAL.b.p=mid(FL,Lb-FL);GAL.b.r=R0;GAL.b.s=[pb,pb,Lb-FL];GAL.c.p=mid(FL,Lb-FL);GAL.c.r=R0;GAL.c.s=[po,po*(1+.08*Math.cos(time*7)),Lb-FL];GAL.c.alpha=.17+.07*Math.sin(time*13);
 GAL.f.p=mid(0,FL);GAL.f.r=R0;GAL.f.s=[po*.8,po*.8,FL];
 const px=-f[2],pz=f[0];
 if(BFX.ok())BFX.galaxy(tip,f,time);else for(let i=0;i<22;i++){const s=20+Math.random()*320,a=time*7+s*.06+i*.52,r=7+Math.random()*9;emit(tip[0]+f[0]*s+px*Math.cos(a)*r,yb+Math.sin(a)*r,tip[2]+f[2]*s+pz*Math.cos(a)*r,1,GALC,2,.7,.5,0)}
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

// ---------- Eight-second stadium merge ----------
const CGT={t:0,gy:0,yaw:0,merged:false};
function cougarStart(){
 if(state!=='play')return;
 galStop();releaseAll();state='cutscene';CUT='cougar';cine(true);
 const [x,z]=STAD;
 Object.assign(CGT,{t:0,merged:false,gy:H(x,z),yaw:Math.atan2(P.x-x,P.z-z)});
 for(const c of CUBS.splice(0))removeRoot(c.n);
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,c=makeCub(x+28*Math.sin(a),z+28*Math.cos(a));
  // Permute the order so successive jumps come from opposite stands.
  c.k=i*7%16;c.a=a
 }
 SFX.mew()
}
function mergeGlow(x,y,z,a,size,gold){
 if(!BFX.ok())return;
 const c=BFX.C(gold?0xffb64a:0x18deff,2);
 BFX.P({x,y,z,vx:-Math.sin(a)*size,vy:size,vz:Math.cos(a)*size,L:.32,s0:size,s1:0,c0:c,a:.78,f:0});
 BFX.P({x,y,z,vx:Math.cos(a)*size*4,vy:size*3,vz:Math.sin(a)*size*4,L:.42,s0:size*.47,s1:0,c0:c,a:1,f:4})
}
function stepCougarCut(dt){
 const prev=CGT.t,t=CGT.t+=dt,[x,z]=STAD,y=CGT.gy,B=BOSS;
 const beat=u=>prev<u&&t>=u;
 const ease=(a,b)=>{const k=clamp((t-a)/(b-a),0,1);return k*k*(3-2*k)};
 const grow=ease(3.5,5),pull=ease(7.18,8);
 YG.vis=true;
 for(const c of CUBS){
  const k=c.k,h=k<8?0:k<13?1:2,start=1+.058*k,jump=ease(start,start+.61);
  const melt=ease(3.5+.021*k,4.47+.021*k),a=c.a+1.8*melt;
  const radius=lerp(28-18*Math.min(t,1),5.8-h*2.14,jump)*(1-melt);
  c.x=x+Math.sin(a)*radius;c.z=z+Math.cos(a)*radius;
  c.y=y+jump*h*2.48+Math.sin(jump*Math.PI)*(4+h)+melt*(5+4*h);
  c.yaw=a+Math.PI*(1-jump);c.st=jump===1?'stack':'run';c.size=1-.995*melt;
  c.n.s.fill(2.3*c.size);cubPose(c,dt,c.st==='run');
  if(melt>0&&melt<1)mergeGlow(c.x,c.y+1,c.z,a,2,false)
 }
 if(t>=2.5&&t<5){
  for(let i=0;i<24;i++){
   const u=i/24,a=t*6+u*12.57,r=(8-3*u)*(1+grow*6);
   mergeGlow(x+Math.cos(a)*r,y+u*(11+grow*59),z+Math.sin(a)*r,a,2+grow*6,false)
  }
  if(Math.floor(t*9)!==Math.floor(prev*9))BFX.flash(x,y+6,z,0x22deff,4)
 }
 if(!CGT.merged&&t>=3.5){
  CGT.merged=true;
  if(!B.m)B.m=makeMega();
  Object.assign(B,{x,y,z,yaw:CGT.yaw,st:'intro',ph:0,spdNow:0,did:false});
  B.m.root.vis=true;SFX.boom()
 }
 if(beat(4.84))for(const c of CUBS.splice(0))removeRoot(c.n);
 if(CGT.merged){
  B.sc=.14+.86*grow;B.at=t-6.2;bossPose(dt);
  for(let i=0;i<8;i++)if(beat(5.26+i*.123)){
   const p=bossLocal(i%2?2.4:-2.4,i<4?2:5.6,i&2?-5:.4);
   BFX.flash(...p,0xffb84d,3);
   for(let j=0;j<20;j++)mergeGlow(...p,j,6,true)
  }
  if(beat(6.32)){SFX.roar();CAMKICK=1;BFX.flash(...bossLocal(0,7.2,3),0x54faff,4)}
  if(beat(7.37)){
   const p=bossLocal(2.4,.16,1.3);
   SFX.boom();CAMKICK=1.4;
   if(BFX.ok())BFX.ring(...p,0,1,0,2,158,.88,BFX.C(0x12deff,3),1.45,.085,true);
   for(let j=0;j<64;j++)mergeGlow(...p,j,12,false)
  }
 }
 const orbit=CGT.yaw-2.48+1.53*ease(0,4.95)+.45*ease(5,7)-.72*pull;
 const d=28-6*ease(0,2)+135*grow-34*ease(5.9,7.1)+96*pull;
 camOv=[x+Math.sin(orbit)*d,y+5+9*ease(.5,2.65)+44*grow+27*ease(5.72,6.52)+59*pull,z+Math.cos(orbit)*d,
        x,y+2+2*ease(1,2.5)+39*grow+16*ease(6,7)-23*pull,z];
 if(t>=8){CUT='';cine(false);camOv=null;state='play';B.sc=1;bossFight()}
}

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
// With "Always night" or "Always day" the sky stops, so a hidden clock keeps the
// days (volcano countdown, Y-light nights) moving at the same 8-minute pace.
function stepDays(dt){const a=V12.lastTod,b=ENV.tod,fx=S.tmode==='night'||S.tmode==='day';
 if(S.tmode==='cycle'&&a!=null&&a<.25&&b>=.25&&b-a<.2)newDay();V12.lastTod=b;
 if(fx&&dt>0){const g0=Number.isFinite(S.gday)?S.gday:.34,g1=(g0+dt/DAYLEN)%1;S.gday=g1;if(g0<.25&&g1>=.25)newDay()}
 const dayNow=fx?(Number.isFinite(S.gday)?S.gday:.34):ENV.tod;
 if(!VOL.er&&(S.dayN||0)>=(S.vNext||7)&&dayNow>.36&&dayNow<.72)erupt()}

// ---------- the per-frame bits ----------
function stepV12(dt){V12.t+=dt;if(V12.lp){const k=Math.min(1,dt*4);for(let i=0;i<3;i++)V12.pv[i]+=(([P.x,P.y,P.z][i]-V12.lp[i])/Math.max(dt,1e-3)-V12.pv[i])*k}V12.lp=[P.x,P.y,P.z];
 HPS.inv=Math.max(0,HPS.inv-dt);if(V12.kb){P.x+=V12.kb[0]*dt;P.z+=V12.kb[1]*dt;const f=Math.max(0,1-dt*3);V12.kb[0]*=f;V12.kb[1]*=f;if(Math.abs(V12.kb[0])+Math.abs(V12.kb[1])<.3)V12.kb=null}
 stepGalaxy(dt);stepBoss(dt);stepRocks(dt);stepRings(dt);stepHearts(dt);stepCubsHome(dt);stepErupt(dt);stepDays(dt);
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
  if(BFX.ok())BFX.muzzle('water',tip,f);else emit(tip[0],tip[1],tip[2],2,SPLASH,4,.35,.4,4);if(Math.random()<.35)noise(.18,2400,900,.05);return true}
 if(ck==='fire'){P.fireCD=.06;for(let i=0;i<2;i++){const sp=34+Math.random()*6,j=(Math.random()-.5)*.08;shots.push({k:'flame',x:tip[0],y:tip[1],z:tip[2],vx:(f[0]+j)*sp,vy:1.5,vz:(f[2]-j)*sp,life:.7,r:1,g:-2})}
  if(BFX.ok())BFX.muzzle('fire',tip,f);else emit(tip[0],tip[1],tip[2],3,FLAME,4,.5,.35,-3,2);if(Math.random()<.35)noise(.2,700,200,.07);return true}
 if(ck==='missile'){P.fireCD=.85;const t=nearestTarget(tip[0],tip[1],tip[2],f,240,.75);shots.push({k:'missile',x:tip[0],y:tip[1]+.3,z:tip[2],vx:f[0]*45,vy:6,vz:f[2]*45,life:5,r:1.2,g:0,tgt:t,blast:6});SFX.missile();BFX.muzzle('missile',tip,f);return true}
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
// ---------- v25 transformation styles ----------
window.TFX={style:+((location.hash.match(/tfx=(\d+)/)||[])[1]||3),start:-9,dur:1.05,from:0,to:0,gen:0,fx:{},cam:{back:0,up:0},lastU:null,trig:{},
 DUR:[1.05,1.25,1.2,1.5,1.4,1.3,.95,1.0,1.4,1.3,1.25],
 NAMES:['Current fold','Mechanical Overdrive','Energy Core Explosion','Magnetic Assembly','Holographic Reconstruction','Rocket-Powered Flip','Rapid-Fire Mechanical Cascade','Neon Velocity Shift','Cybernetic Portal','Expanding Battle Armor','Snap-Together Action Figure']};
const tfC=x=>x<0?0:x>1?1:x,tfS=(a,b,x)=>{const t=tfC((x-a)/(b-a));return t*t*(3-2*t)},tfEo=x=>1-Math.pow(1-tfC(x),3),tfEi=x=>Math.pow(tfC(x),3),
 tfBk=x=>{x=tfC(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)},tfH=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)},
 tfBump=(u,a,b)=>{const x=tfC((u-a)/(b-a));return Math.sin(x*Math.PI)};
const CYAN=[[.3,.95,1.3],[.8,1.1,1.3],[.2,.6,1.4]],PINKN=[[1.4,.3,1.1],[1.2,.5,1.3]],WHITE=[[1.3,1.3,1.3]],BLUEA=[[.35,.6,1.5],[.7,.85,1.5],[1.2,1.2,1.4]],ORNG=[[1.5,.6,.15],[1.5,.9,.3],[1.4,1.3,1]];
function tfPart(x,y,z,vx,vy,vz,life,c,sz,g){if(parts.length<MAXP)parts.push({x,y,z,vx,vy,vz,life,max:life,c,s:sz,g:g||0})}
function tfV(v){const c=Math.cos(P.yaw),sn=Math.sin(P.yaw);return[v[0]*c+v[2]*sn,v[1],-v[0]*sn+v[2]*c]}
function tfW(v){return l2w(v[0],v[1],v[2],0)}
function tfPn(pn,off,rot,sc){const q=pn.q,b0=pn.base0||[0,0,0],Rq=eulerYXZ(rot,[q[0]*sc,q[1]*sc,q[2]*sc]);
 pn.p=[b0[0]+q[0]+off[0]-Rq[0],b0[1]+q[1]+off[1]-Rq[1],b0[2]+q[2]+off[2]-Rq[2]];pn.r=rot;pn.s=[sc,sc,sc];pn.vis=sc>.003;if(pn.morph)pn.morph.k=0}
function tfPrep(n,fi){if(n._tfp||!n.panels)return;n._tfp=1;const P=n.panels;let z0=1e9,z1=-1e9,y0=1e9,y1=-1e9;
 for(const pn of P){z0=Math.min(z0,pn.q[2]);z1=Math.max(z1,pn.q[2]);y0=Math.min(y0,pn.q[1]);y1=Math.max(y1,pn.q[1])}
 P.forEach((pn,i)=>{const c=pn.core||[0,1,0],d=[pn.q[0]-c[0],pn.q[1]-c[1],pn.q[2]-c[2]],L=Math.hypot(d[0],d[1],d[2]),h=tfH(i+fi*101);
  pn._d=L>.05?[d[0]/L,d[1]/L,d[2]/L]:[0,1,0];const lx=Math.hypot(d[0],d[2]);pn._x=lx>.05?[d[0]/lx,0,d[2]/lx]:[Math.cos(h*6.28),0,Math.sin(h*6.28)];
  pn._z=(z1-pn.q[2])/Math.max(.01,z1-z0);pn._y=(pn.q[1]-y0)/Math.max(.01,y1-y0);pn._h=h;pn._h2=tfH(i*7.3+fi*31+5);pn._h3=tfH(i*3.1+fi*17+9)})}
const tfAll=(n,fn)=>{if(n.panels)n.panels.forEach((pn,i)=>{const r=fn(pn,i);tfPn(pn,r[0],r[1],r[2])})};
const tfRest=n=>{if(n.panels)for(const pn of n.panels)tfPn(pn,[0,0,0],[0,0,0],1)};
const tfOnce=(pn,key)=>{if(pn._g!==TFX.gen){pn._g=TFX.gen;pn._k={}}if(pn._k[key])return false;pn._k[key]=1;return true};
function tfPW(pn,off){return tfW([pn.q[0]+(off?off[0]:0),pn.q[1]+(off?off[1]:0),pn.q[2]+(off?off[2]:0)])}
// ---- each style: role 'old' or 'new', t = 0..1 transform progress, u = time since start / duration (runs past 1), R = form root offset/rotation/scale ----
const TFS=[null,
 // 1 Mechanical Overdrive
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.6){R.show=false;return}const k=tfS(0,.55,t);animPanels(n,k,false);n.mk=k;R.sc=[1+.06*tfBump(u,0,.3),1-.12*tfBump(u,0,.3),1+.06*tfBump(u,0,.3)]}
  else{if(t<.36){R.show=false;return}const k=1-tfS(.36,.95,t);animPanels(n,k,true);n.mk=k;const b=tfC((u-.9)/.32);R.sc=[1+.07*Math.sin(b*Math.PI)*(1-b*.5),1-.13*Math.sin(b*Math.PI)*(1-b*.5),1]}},
 // 2 Energy Core Explosion
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.5){R.show=false;return}tfRest(n);const k=tfEi(tfC((t-.28)/.22));const j=.04*tfS(.1,.4,t)*Math.sin(u*90);R.sc=[1-k,1-k,1-k];R.rot=[0,j,0]}
  else{if(t<.48){R.show=false;return}tfRest(n);const k=tfBk(tfC((t-.48)/.32));R.sc=[k,k,k]}},
 // 3 Magnetic Assembly
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.5){R.show=false;return}const k=tfEo(t/.42),f=1-tfC((t-.42)/.08);
   tfAll(n,pn=>[[pn._d[0]*2.6*k+Math.sin(u*5+pn._h*6)*.3*k,pn._d[1]*1.2*k+1.4*k,pn._d[2]*2.6*k],[(pn._h-.5)*7*k,(pn._h2-.5)*9*k,(pn._h3-.5)*5*k],(1-.25*k)*f])}
  else{if(t<.4){R.show=false;return}tfAll(n,pn=>{const ta=.52+.38*pn._h,a=tfC((t-.4)/.1),S=[pn._d[0]*3.1+(pn._h2-.5),pn._d[1]*1.4+1.7+pn._h3*.6,pn._d[2]*3.1+(pn._h-.5)];
   if(t>=ta){if(tfOnce(pn,'snap')){if(time-(TFX._ck||0)>.05){TFX._ck=time;SFX.magClick()}const w=tfPW(pn);for(let i=0;i<5;i++)tfPart(w[0],w[1],w[2],(Math.random()-.5)*7,Math.random()*5,(Math.random()-.5)*7,.3,BLUEA[i%3],.22,8)}return[[0,0,0],[0,0,0],1]}
   const m=tfEi(tfC((t-(ta-.14))/.14)),dr=1-m,sp=(1-m)*(u*6+pn._h*9);
   return[[S[0]*dr+Math.sin(sp)*.25*dr,S[1]*dr,S[2]*dr+Math.cos(sp)*.25*dr],[(pn._h-.5)*6*dr+sp*.3*dr,(pn._h2-.5)*8*dr,0],(.75*a)+(.25*m)]})}},
 // 4 Holographic Reconstruction
 (role,n,t,u,R,i)=>{const Y=formH(i,S.boatK)[1];if(role==='old'){if(t>=.47){R.show=false;return}const h=Y-(Y+.4)*tfS(0,.45,t);
   tfAll(n,pn=>{const dd=pn.q[1]-h,g=Math.abs(dd)<.35?(pn._h-.5)*.25:0;return[[g,0,0],[0,0,0],1-tfC(dd/.3)]})}
  else{if(t<.47){R.show=false;return}const h=-.3+(Y+.7)*tfS(.5,.95,t);tfAll(n,pn=>{const dd=h-pn.q[1],g=dd>0&&dd<.4?(pn._h-.5)*.2:0;return[[g,0,0],[0,0,0],dd<=0?0:tfBk(tfC(dd/.4))]})}},
 // 5 Rocket-Powered Flip
 (role,n,t,u,R)=>{const a=tfC((u-.15)/.7),hy=u>.15&&u<.85?2.8*4*a*(1-a):0,rx=-2*Math.PI*tfS(.22,.78,u),c=1.5;
  if(role==='old'?t>=.5:t<.5){R.show=false;return}tfRest(n);R.off=[0,hy+c-c*Math.cos(rx),-c*Math.sin(rx)];R.rot=[rx,0,0];
  if(u<.15){const k=Math.sin(Math.PI*u/.15);R.sc=[1+.1*k,1-.18*k,1+.1*k]}else if(u>.85){const b=tfC((u-.85)/.3),k=Math.sin(b*Math.PI)*(1-b*.4);R.sc=[1+.12*k,1-.22*k,1+.12*k]}},
 // 6 Rapid-Fire Mechanical Cascade
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.62){R.show=false;return}tfAll(n,pn=>{const e=tfC((t-(.02+.42*pn._z))/.13);return[[0,.25*Math.sin(e*Math.PI),0],[-Math.PI*e*(pn.sg||1),0,0],1-e]})}
  else{if(t<.3){R.show=false;return}tfAll(n,pn=>{const e=tfC((t-(.3+.5*pn._z))/.15);if(e>=1&&tfOnce(pn,'c')){const w=tfPW(pn);for(let k=0;k<2;k++)tfPart(w[0],w[1],w[2],(Math.random()-.5)*6,Math.random()*4,(Math.random()-.5)*6,.25,GOLD[k%3],.16,10);if(pn._h<.35)CAMKICK=Math.max(CAMKICK,.05)}
   return[[0,.3*Math.sin(e*Math.PI),0],[Math.PI*(1-tfEo(e))*(pn.sg||1),0,0],e<=0?0:Math.min(1,tfBk(e))]})}},
 // 7 Neon Velocity Shift
 (role,n,t,u,R)=>{if(role==='old'?t>=.42:t<.42){R.show=false;return}tfRest(n);const s1=tfBump(u,.2,.55);
  const oz=u<.55?2.6*tfEo((u-.2)/.35):2.6*(1-tfBk((u-.55)/.45));R.off=[0,0,u<.2?-.35*tfS(0,.2,u):oz];R.rot=[u<.2?.18*tfS(0,.2,u):-.28*s1,0,0];R.sc=[1-.08*s1,1-.15*s1,1+.45*s1]},
 // 8 Cybernetic Portal
 (role,n,t,u,R)=>{const Zf=3.4,pz=t<.2?Zf:t>.8?-Zf:Zf-2*Zf*tfS(.2,.8,t);if(role==='old'){if(t>=.8){R.show=false;return}tfAll(n,pn=>[[0,0,0],[0,0,0],t<.2?1:tfC((pz-pn.q[2])/.3)])}
  else{if(t<.2){R.show=false;return}tfAll(n,pn=>[[0,0,0],[0,0,0],t>.8?1:tfC((pn.q[2]-pz)/.3)])}},
 // 9 Expanding Battle Armor
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.47){R.show=false;return}const k1=tfEo(tfC(t/.32)),k2=tfEi(tfC((t-.32)/.14));
   tfAll(n,pn=>{const d=1.1*k1-1.7*k2;return[[pn._d[0]*d,pn._d[1]*d*.6+.15*k1,pn._d[2]*d],[(pn._h-.5)*.5*k1*(1-k2),(pn._h2-.5)*.4*k1*(1-k2),0],1+.3*k1-.85*k2]});R.sc=[1,1+.08*k1*(1-k2),1]}
  else{if(t<.46){R.show=false;return}const k3=tfC((t-.46)/.4),b=tfBk(k3);tfAll(n,pn=>{const d=-.6+.6*b;return[[pn._d[0]*d,pn._d[1]*d*.6,pn._d[2]*d],[0,0,0],.45+.55*b]})}},
 // 10 Snap-Together Action Figure
 (role,n,t,u,R)=>{if(role==='old'){if(t>=.5){R.show=false;return}if(t<.12){tfRest(n);const k=Math.sin(Math.PI*.5*t/.12);R.sc=[1+.15*k,1-.22*k,1+.15*k];return}
   const v=tfC((t-.12)/.38);tfAll(n,pn=>[[pn._x[0]*2.6*v,3*Math.sin(Math.PI*v*.8)-1.4*v*v,pn._x[2]*2.6*v],[(pn._h-.5)*10*v,(pn._h2-.5)*8*v,(pn._h3-.5)*6*v],1-tfC((v-.7)/.3)])}
  else{if(t<.3){R.show=false;return}tfAll(n,pn=>{const ts=.3+.42*pn._h,v=tfC((t-ts)/.18);if(v>=1&&tfOnce(pn,'s')){const w=tfPW(pn);for(let k=0;k<3;k++)tfPart(w[0],w[1],w[2],(Math.random()-.5)*5,2+Math.random()*4,(Math.random()-.5)*5,.35,GOLD[k%3],.2,9)}
   const S=[pn._x[0]*2.8,0,pn._x[2]*2.8];return[[S[0]*(1-v),S[1]*(1-v)-pn.q[1]*(1-v)*.6+1.8*Math.sin(Math.PI*v),S[2]*(1-v)],[(1-v)*(pn._h-.5)*6,(1-v)*(pn._h2-.5)*6,0],v<=0?0:.55+.45*v]});
   const b=tfC((u-.92)/.38),k=Math.sin(b*Math.PI*2)*(1-b);R.sc=[1-.12*k,1+.25*k,1-.12*k]}}];
// ---- effects per style (u = time since start / duration; fx = what the 3D layer draws this frame) ----
const tfX=(u,pu,a)=>pu<a&&u>=a;
const TFF=[null,
 (u,pu,fx)=>{const c=tfW([0,1.6,0]);if(u>.12&&u<.9)for(let i=0;i<3;i++){const w=tfW([(Math.random()-.5)*2.2,.4+Math.random()*2.6,(Math.random()-.5)*2.2]);tfPart(w[0],w[1],w[2],(Math.random()-.5)*6,Math.random()*5,(Math.random()-.5)*6,.28,i%2?GOLD[0]:SPARK[2],.14,12)}
  for(const a of [.1,.55])if(tfX(u,pu,a))for(const sd of [-1,1]){const w=tfW([sd*1.1,1.8,-.2]),v=tfV([sd*5,1.5,-1]);for(let i=0;i<10;i++)tfPart(w[0],w[1],w[2],v[0]+(Math.random()-.5)*2,v[1]+Math.random()*2,v[2]+(Math.random()-.5)*2,.6,SMOKE[i%2],.55,-1.5)}
  if(tfX(u,pu,.93))CAMKICK=Math.max(CAMKICK,.22);if(u>.93&&u<1.45){const k=tfC((u-.93)/.5);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+5*tfEo(k),a:.9*(1-k),c:[1,1,1]}}
  if(u>.88&&u<1.3){const k=tfBump(u,.88,1.3),w=tfW([0,1,2.4]);fx.light={x:w[0],y:w[1],z:w[2],i:120*k,c:[.6,.95,1]}}},
 (u,pu,fx)=>{const c=tfW([0,1.8,.3]);if(u<.5){const k=tfS(0,.45,u)*(.75+.25*Math.sin(u*60));fx.light={x:c[0],y:c[1],z:c[2],i:90*k,c:[.3,.9,1]};
   for(let i=0;i<4;i++){const a=Math.random()*6.28,e=Math.random()*1.6-.4,r=3.6,x=c[0]+Math.cos(a)*r,y=c[1]+e*1.4,z=c[2]+Math.sin(a)*r;tfPart(x,y,z,(c[0]-x)*2.6,(c[1]-y)*2.6,(c[2]-z)*2.6,.36,CYAN[i%3],.16,0)}}
  if(u>.22&&u<.5){const k=tfS(.22,.48,u);fx.sphere={x:c[0],y:c[1],z:c[2],r:.4+2.6*k,a:.25+.85*k*(.8+.2*Math.sin(u*70)),c:[.35,.9,1.2]}}
  if(u>=.5&&u<.78){const k=tfC((u-.5)/.28);fx.sphere={x:c[0],y:c[1],z:c[2],r:3+4*tfEo(k),a:1.1*(1-k),c:[.6,1,1.2]}}
  if(tfX(u,pu,.5)){CAMKICK=Math.max(CAMKICK,.35);for(let i=0;i<70;i++){const a=Math.random()*6.28,e=Math.random()*2-1,sp=8+Math.random()*9,q=Math.sqrt(1-e*e);tfPart(c[0],c[1],c[2],Math.cos(a)*q*sp,e*sp+2,Math.sin(a)*q*sp,.55,i%3?CYAN[i%3]:GOLD[0],.22,6)}}
  if(u>=.5&&u<.68)fx.light={x:c[0],y:c[1],z:c[2],i:260*(1-tfC((u-.5)/.18)),c:[.7,1,1]};
  if(u>=.5&&u<1.25){const k=tfC((u-.5)/.75);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+9*tfEo(k),a:1.3*(1-k),c:[.3,.9,1.3]}}},
 (u,pu,fx)=>{const c=tfW([0,1.7,0]);if(u>.12&&u<.95){fx.light={x:c[0],y:c[1],z:c[2],i:70*(.7+.3*Math.sin(u*50))*tfBump(u,.1,1),c:[.35,.6,1.2]};
   for(let a=0;a<3;a++){const tg=tfW([(Math.random()-.5)*5,.5+Math.random()*3.4,(Math.random()-.5)*5]);let x=c[0],y=c[1],z=c[2];const N=8;
    for(let k=1;k<=N;k++){const f=k/N,j=k<N?.35:0;const nx=c[0]+(tg[0]-c[0])*f+(Math.random()-.5)*j,ny=c[1]+(tg[1]-c[1])*f+(Math.random()-.5)*j,nz=c[2]+(tg[2]-c[2])*f+(Math.random()-.5)*j;
     for(let m=0;m<2;m++){const g=m/2;tfPart(x+(nx-x)*g,y+(ny-y)*g,z+(nz-z)*g,0,0,0,.05,BLUEA[(k+m)%3],.1,0)}x=nx;y=ny;z=nz}}}
  TFX.cam.back=.22*tfS(.05,.35,u)*(1-tfS(.9,1.2,u));if(tfX(u,pu,.9))SFX.magLock();if(u>.9&&u<1.4){const k=tfC((u-.9)/.5);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+5*tfEo(k),a:1*(1-k),c:[.35,.6,1.3]}}},
 (u,pu,fx)=>{const Y=formH(u<.47?TFX.from:TFX.to,S.boatK)[1],h=u<.47?Y-(Y+.4)*tfS(0,.45,u):-.3+(Y+.7)*tfS(.5,.95,u),R=TFX.to===1?3:2.4;
  if(u<1.05){fx.scan={x:P.x,y:P.y+h,z:P.z,r:R,a:1.1*(u<.47?1:tfC(1-(u-.95)/.1)),c:[.3,1,1.3]};const w=tfW([0,h,0]);fx.light={x:w[0],y:w[1],z:w[2],i:80,c:[.3,1,1.1]};
   for(let i=0;i<7;i++){const a=Math.random()*6.28;tfPart(P.x+Math.cos(a)*R,P.y+h,P.z+Math.sin(a)*R,0,(Math.random()-.5)*1.5,0,.3,CYAN[i%3],.13,0)}}
  if(u<1.25)fx.grid={x:P.x,y:P.y+.06,z:P.z,r:3.6,a:.55*tfS(0,.12,u)*(1-tfS(1,1.25,u)),c:[.3,1,1.2]}},
 (u,pu,fx)=>{const a=tfC((u-.15)/.7),hy=u>.15&&u<.85?2.8*4*a*(1-a):0;if(u>.04&&u<.45)for(const sd of [-.5,.5]){const w=tfW([sd,hy+.1,-.1]);for(let i=0;i<3;i++)tfPart(w[0],w[1],w[2],(Math.random()-.5)*1.5,-9-Math.random()*5,(Math.random()-.5)*1.5,.28,FLAME[i%2],.3,-2);tfPart(w[0],w[1],w[2],(Math.random()-.5)*2,-3,(Math.random()-.5)*2,.7,SMOKE[0],.5,-1)}
  if(tfX(u,pu,.5)){const w=tfW([0,hy+1.5,0]);for(let i=0;i<30;i++)tfPart(w[0],w[1],w[2],(Math.random()-.5)*12,(Math.random()-.5)*12,(Math.random()-.5)*12,.4,i%2?SPARK[0]:WHITE[0],.18,4)}
  if(u>=.5&&u<.62){const w=tfW([0,hy+1.5,0]);fx.light={x:w[0],y:w[1],z:w[2],i:200*(1-tfC((u-.5)/.12)),c:[1,1,1]}}
  if(tfX(u,pu,.85)){CAMKICK=Math.max(CAMKICK,.3);emit(P.x,P.y+.2,P.z,30,DUST,7,.5,.6,4,2)}if(u>.85&&u<1.4){const k=tfC((u-.85)/.55);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+6*tfEo(k),a:.9*(1-k),c:[1,.95,.85]}}TFX.cam.up=hy*.75},
 (u,pu,fx)=>{if(u<1)fx.light={x:P.x,y:P.y+2.2,z:P.z,i:40*(.6+.4*Math.sin(u*80))*tfBump(u,0,1),c:[1,.8,.4]};if(u>.9&&u<1.3){const k=tfC((u-.9)/.4);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+4*tfEo(k),a:.8*(1-k),c:[1,.85,.4]}}},
 (u,pu,fx)=>{const oz=u<.55?2.6*tfEo((u-.2)/.35):2.6*(1-tfBk((u-.55)/.45)),z=u<.2?0:oz;
  if(u>.15&&u<.8)for(let i=0;i<10;i++){const w=tfW([(Math.random()-.5)*3,.3+Math.random()*2.8,z+(Math.random()-.5)*2.5]),v=tfV([0,0,-24-Math.random()*10]);tfPart(w[0],w[1],w[2],v[0],v[1],v[2],.22,i%2?PINKN[i%2]:CYAN[i%3],.17,0)}
  if(u>.42&&u<.56){const w=tfW([0,1.6,z]);fx.light={x:w[0],y:w[1],z:w[2],i:220*(1-tfC((u-.42)/.14)),c:[1,.35,.9]}}
  if(u>.42&&u<1.05){const k=tfC((u-.42)/.6),w=tfW([0,.08,z]);fx.ring={x:w[0],y:P.y+.08,z:w[2],r:1+6*tfEo(k),a:1.2*(1-k),c:[1.3,.3,1.1]}}
  if(u>.5&&u<1.15){const k=tfC((u-.5)/.65),w=tfW([0,.08,z]);fx.ring2={x:w[0],y:P.y+.1,z:w[2],r:.8+4.5*tfEo(k),a:1.2*(1-k),c:[.3,1,1.3]}}TFX.cam.back=.3*tfBump(u,.12,.9)},
 (u,pu,fx)=>{const Zf=3.4,pz=u<.2?Zf:u>.8?-Zf:Zf-2*Zf*tfS(.2,.8,u),op=u<.2?tfBk(u/.2):u>.8?1-tfS(.8,1.05,u):1;if(u<1.05){const w=tfW([0,1.7,pz]);fx.portal={x:w[0],y:w[1],z:w[2],yaw:P.yaw,r:2.5*Math.max(.01,op),a:1,c:[1.2,.3,1.2],c2:[.4,.8,1.3]};
   fx.light={x:w[0],y:w[1],z:w[2],i:110*op,c:[1,.4,1]};for(let i=0;i<6;i++){const a=Math.random()*6.28,R=2.5*op,lp=[Math.cos(a)*R,1.7+Math.sin(a)*R,pz],tv=tfV([-Math.sin(a)*6,Math.cos(a)*6,0]),q=tfW(lp);tfPart(q[0],q[1],q[2],tv[0],tv[1],tv[2],.3,i%2?PINKN[0]:CYAN[0],.16,0)}}
  if(u>.95&&u<1.4){const k=tfC((u-.95)/.45);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+4*tfEo(k),a:.9*(1-k),c:[1.1,.4,1.2]}}},
 (u,pu,fx)=>{const c=tfW([0,1.6,0]);if(u<.47)fx.light={x:c[0],y:c[1],z:c[2],i:100*tfS(0,.32,u),c:[1,.55,.15]};
  if(tfX(u,pu,.46)){CAMKICK=Math.max(CAMKICK,.45);emit(c[0],c[1],c[2],50,BOOM,11,.4,.6,2);emit(P.x,P.y+.4,P.z,20,SMOKE,5,.8,1,-1.5,1)}
  if(u>=.46&&u<.62)fx.light={x:c[0],y:c[1],z:c[2],i:280*(1-tfC((u-.46)/.16)),c:[1,.8,.5]};
  if(u>=.46&&u<1.15){const k=tfC((u-.46)/.69);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+10*tfEo(k),a:1.4*(1-k),c:[1.5,.6,.15]}}
  if(u>=.46&&u<1){const k=tfC((u-.46)/.54);fx.ring2={x:P.x,y:P.y+.1,z:P.z,r:.5+6.5*tfEo(k),a:1.2*(1-k),c:[1.3,1.3,1.2]}}TFX.cam.back=.15*tfBump(u,.4,.75)},
 (u,pu,fx)=>{if(tfX(u,pu,.12)){const c=tfW([0,1.5,0]);for(let i=0;i<30;i++)tfPart(c[0],c[1],c[2],(Math.random()-.5)*7,(Math.random()-.2)*5,(Math.random()-.5)*7,.8,[[1.3,1.3,1.3],[1.1,1.1,1.15]][i%2],.75,-1);emit(c[0],c[1],c[2],25,CONF,9,.25,.9,6,3)}
  if(u>.92&&u<1.3){const k=tfC((u-.92)/.38);fx.ring={x:P.x,y:P.y+.08,z:P.z,r:1+3.5*tfEo(k),a:.8*(1-k),c:[1.3,1.2,.6]}}}];
(()=>{const _tf=transform;transform=function(m,force){const before=P.mode;TFD=TFX.style?TFX.DUR[TFX.style]:1.05;_tf(m,force);
  if(P.mode!==before){TFX.start=time;TFX.from=before;TFX.to=P.mode;TFX.dur=TFD;TFX.lastU=null;TFX.gen++}};
 const _mf=morphForms;morphForms=function(list,mode,prev,tr,x,y,z,seed,boatK){const st=TFX.style;
  if(list!==F.list||!st||!TFS[st]){if(TFX.dirty){TFX.dirty=false;for(const n of list){if(n._pB){n.p=n._pB.slice();n.r=[n._rB[0],0,n._rB[2]]}if(n.panels)tfRest(n)}}return _mf(list,mode,prev,tr,x,y,z,seed,boatK)}
  const t=tr>0?1-tr/TFD:1,u=(time-TFX.start)/TFX.dur,anim=u<1.6&&TFX.to===mode&&TFX.from!==mode;
  list.forEach((n,i)=>{n.morph=null;n.mk=0;tfPrep(n,i);if(n._pB==null){n._pB=n.p.slice();n._rB=n.r.slice()}
   const role=anim?(i===mode?'new':i===TFX.from?'old':null):(i===mode?'idle':null);if(!role){n.vis=false;return}n.vis=true;
   const R={off:[0,0,0],rot:[0,0,0],sc:[1,1,1],show:true};if(role==='idle'){if(TFX.dirty){tfRest(n);n.p=n._pB.slice();n.r=[n._rB[0],0,n._rB[2]]}n.s=[1,1,1];n.r[1]=0;return}
   TFS[st](role,n,t,u,R,i);if(!R.show){n.vis=false;return}n.p=[n._pB[0]+R.off[0],n._pB[1]+R.off[1],n._pB[2]+R.off[2]];n.r=[n._rB[0]+R.rot[0],R.rot[1],n._rB[2]+R.rot[2]];n.s=R.sc.slice()});
  if(anim)TFX.dirty=true;if(!anim&&TFX.wasAnim){for(const n of list)if(n.panels&&n!==list[mode])tfRest(n);tfRest(list[mode])}TFX.wasAnim=anim;return t};
 const _mx=morphFX;morphFX=function(list,mode,prev,t,t0,x,y,z,big){if(list!==F.list||!TFX.style)return _mx(list,mode,prev,t,t0,x,y,z,big);
  const fx=TFX.fx;for(const k in fx)fx[k]=null;TFX.cam.back=0;TFX.cam.up=0;const u=(time-TFX.start)/TFX.dur;if(u<0||u>1.7){TFX.lastU=null;return}
  const pu=TFX.lastU==null?-.001:TFX.lastU;TFX.lastU=u;if(TFF[TFX.style])TFF[TFX.style](u,pu,fx)};
 const _cm=camera;camera=function(dt){_cm(dt);if(!TFX.style||state!=='play')return;const c=TFX.cam;if(c.back||c.up){for(let i=0;i<3;i++)eye[i]=tgt[i]+(eye[i]-tgt[i])*(1+c.back);eye[1]+=c.up;tgt[1]+=c.up*.9}}})();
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
 if(rp.root){removeRoot(rp.root);freeTree(rp.root)}rp.key=key;rp.c=c;const root=addRoot(node());root.ol=true;rp.root=root;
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
// ===== Animal studio: add ?studio to the address (or ?studio=z_giraffe, ?studio=r_eagle) =====
// Shows one animal at a time in a plain gray room with fixed cameras, for art reviews.
// Buttons along the bottom pick the animal and the view. For scripts: window.STUDIO.show('z_lion'), .view('side'|'q34'|'front'|'spin'), .ready
if(/[?&]studio/.test(location.search)){(()=>{
 // studio never writes to the real save game (same site as the game), and skips the tutorial offer
 save=function(){};S.tutAsked=true;
 const ZOO=['lion','tiger','elephant','giraffe','zebra','hippo','bear','penguin','monkey'],ROB=['trex','cheetah','bear','elephant','kangaroo','eagle','shark'];
 const KEYS=ZOO.map(k=>'z_'+k).concat(ROB.map(k=>'r_'+k),['f_cow','f_pig','f_sheep','f_hen']);
 const FR={f_cow:[3.28,1.08],f_pig:[1.74,.49],f_sheep:[2.1,.66],f_hen:[1.98,.74],z_lion:[4.3,1.1],z_tiger:[4.2,.95],z_elephant:[7.3,2.1],z_giraffe:[8.6,3.0],z_zebra:[5.0,1.45],z_hippo:[4.7,1.05],z_bear:[4.8,1.25],z_penguin:[2.9,.75],z_monkey:[3.0,.7],
  r_trex:[9,2.6],r_cheetah:[5.2,1.1],r_bear:[6.2,1.6],r_elephant:[9.2,2.5],r_kangaroo:[5.6,1.8],r_eagle:[4.6,1.1],r_shark:[5.4,1]};
 const RN={trex:'T-Rex',cheetah:'Cheetah',bear:'Bear',elephant:'Elephant',kangaroo:'Kangaroo',eagle:'Eagle',shark:'Shark'};
 const label=k=>k[0]==='r'?'Robo-'+RN[k.slice(2)]:k[2].toUpperCase()+k.slice(3);
 const VIEWS={sheet:-1.13,side:-Math.PI/2,q34:-.807,front:0};// same sides as the character sheet: the animal faces right
 const SX=4000,SZ=4000,Y=.3;let sub=null,tick=null,cur=null,view='sheet',spin=0,lastTs=-1,clipN='idle';
 const ST=window.STUDIO={ready:false,keys:KEYS,show:k=>show(k),view:v=>{view=v;spin=0;mark()},clip:c=>{clipN=c;if(cur)show(cur)},current:()=>cur};
 const ui=document.createElement('div');ui.id='studioUI';
 ui.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:999;display:flex;flex-wrap:wrap;gap:4px;padding:6px;background:rgba(20,26,40,.82);font:600 13px system-ui,sans-serif;justify-content:center';
 const ttl=document.createElement('div');ttl.style.cssText='position:fixed;left:10px;top:8px;z-index:999;font:700 20px system-ui,sans-serif;color:#172038';
 const btn=(txt,fn)=>{const b=document.createElement('button');b.textContent=txt;b.style.cssText='border:0;border-radius:8px;padding:6px 9px;background:#2b3b5c;color:#fff;font:inherit;cursor:pointer';
  b.addEventListener('pointerdown',e=>e.stopPropagation());b.addEventListener('click',e=>{e.stopPropagation();fn()});ui.appendChild(b);return b};
 const kb={},vb={};KEYS.forEach(k=>kb[k]=btn(label(k),()=>show(k)));['sheet','side','q34','front','spin'].forEach(v=>vb[v]=btn(v==='q34'?'3/4':v==='sheet'?'Sheet':v[0].toUpperCase()+v.slice(1),()=>ST.view(v)));const cb={};['idle','walk','run'].forEach(c=>cb[c]=btn(c[0].toUpperCase()+c.slice(1),()=>ST.clip(c)));
 function mark(){for(const k in kb)kb[k].style.background=k===cur?'#00a8c8':'#2b3b5c';for(const v in vb)vb[v].style.background=v===view?'#00a8c8':'#46506a';for(const c in cb)cb[c].style.background=c===clipN?'#e0a020':'#5a4a2a';ttl.textContent=cur?label(cur):''}
 function show(k){if(!FR[k])return;if(sub)removeRoot(sub);sub=null;tick=null;cur=k;const id=k.slice(2);
  if(k[0]==='z'){const g=zRig(id),a={g,ly:0,lp:0,lr:0,kind:id};g.n.p=[SX,Y,SZ];g.n.r=[0,0,0];const C=ZCL[id][clipN]||ZCL[id].idle,o=new Float32Array(ZNO);let t=0;
   tick=dt=>{t+=dt;zEval(C,t,o,a);zApply(a,o,C);g.n.p=[SX,Y,SZ]};sub=g.n}
  else if(k[0]==='f'){
   const a=farmRig(id,true);sub=a.root;sub.p=[SX,Y,SZ];
   // Frame the hen beyond the near plane, including at the front of a spin.
   if(id==='hen')sub.s=sub.s.map(v=>2*v);
   let t=0;
   tick=dt=>{t+=dt;poseFarm(a,t,clipN==='run'?1.75:clipN==='walk'?1:0,dt)}
  }
  else{const R=rRig(id,S.colors),hold=addRoot(node());hold.ol=true;hold.kids.push(R.root);hold.p=[SX,Y,SZ];const C=RCL[id][clipN]||RCL[id].idle,o=new Float32Array(ZNO),q=RSP[id],fake={g:{L:{td:q.tail.d,tm:q.tail.m}}};let t=0;
   tick=dt=>{t+=dt;zEval(C,t,o,fake);rApply(R.rg,o,0,0)};sub=hold}
  tick(0);mark();try{history.replaceState(null,'','?studio='+k+location.hash)}catch(e){}}
 function cam(dt){if(!cur)return;const[D,h]=FR[cur];if(view==='spin')spin+=dt*.4;const a=(view==='spin'?VIEWS.q34+spin:VIEWS[view])*(cur[0]==='r'&&view!=='front'?-1:1);camOv=[SX+D*Math.sin(a),Y+h*1.25,SZ+D*Math.cos(a),SX,Y+h,SZ]}
 const raf=window.requestAnimationFrame.bind(window);let prev=0;
 window.requestAnimationFrame=cb=>raf(ts=>{if(ts!==lastTs){lastTs=ts;const dt=prev?Math.min(.1,(ts-prev)/1000):0;prev=ts;if(tick){tick(dt);cam(dt)}}cb(ts)});
 setTimeout(()=>{startGame();if(state==='modal'&&typeof closeTop==='function')closeTop();
  const fast=/gfx=fast/.test(location.search);S.gfx=fast?'fast':'fancy';S.gfxSet=true;S.tmode='fixed';applyGfx();ENV.tod=.38;state='play';S.animalCore=true;
  if(typeof TUTS!=='undefined')TUTS.style.display='none';if(typeof YBTN!=='undefined')YBTN.style.display='none';
  const st=document.createElement('style');st.textContent='#hud,#forms,#keys,#toast,#tuts,#obj,#mgo,#acts,#padHint,#dbg,#splHud,.tut,#tutS,#ybtn,#banner{display:none!important}';document.head.appendChild(st);
  // the room: floor, walls and ceiling all face inward; self-lit so the sun can't tint it
  {const R=26,Hh=18,p=[],n=[];const q=(a,b,c,d,nn)=>{pushT(p,n,[a,b,c],[nn,nn,nn]);pushT(p,n,[a,c,d],[nn,nn,nn])};
   q([-R,0,-R],[R,0,-R],[R,0,R],[-R,0,R],[0,1,0]);q([-R,Hh,-R],[-R,Hh,R],[R,Hh,R],[R,Hh,-R],[0,-1,0]);
   q([-R,0,-R],[-R,Hh,-R],[R,Hh,-R],[R,0,-R],[0,0,1]);q([-R,0,R],[R,0,R],[R,Hh,R],[-R,Hh,R],[0,0,-1]);
   q([-R,0,-R],[-R,0,R],[-R,Hh,R],[-R,Hh,-R],[1,0,0]);q([R,0,-R],[R,Hh,-R],[R,Hh,R],[R,0,R],[-1,0,0]);
   const room=addRoot(node(ownMesh(g=>g.add({p,n,half:[R,Hh/2,R]},col(0xb4b8c0,.7),Z3,O3,Z3))));room.p=[SX,Y,SZ];room.noShadow=true}
  document.body.appendChild(ui);document.body.appendChild(ttl);
  const w=(new URLSearchParams(location.search).get('studio')||'');show(FR[w]?w:'z_lion');ST.ready=true},1200);
})()}

window.__bi={REVX,MISSG,GLBR,GLBV,SHLD,MSCH,SHX,missShield,missShow:i=>{MSCH.on=i;MSCH.t=999},MISS,rePatch,makeVIsland,openVBuy,vBuy,bossDmg,stepDays,newDay,bossNow,ENVX:()=>ENV,closeModal,setTmode:m=>{S.tmode=m},erupt,cougarStart,bossFight,pressY,BOSS,HPS,GAL,YF,VSLOT,VOL,hurt,knockedOut,yLitNow,R3:()=>R3,buildForms:()=>buildForms(),cam:a=>{camOv=a},spawnFriends:()=>spawnFriends(),FRS:()=>FRS,HELP:()=>HELP,fireGuns:()=>fireGuns(),transformF:(m)=>transform(m,true),SHARKS,stepSharks,sharkSpawn,teleportTo,openTeleport,setState:v=>{state=v},jst:()=>[jOn,jI,!!AC],hookAction,buildForms,mapBase,fireCannon,BLOCKS,FRIENDS,spawnFriends,fr:()=>FRS[0],frs:()=>FRS,CREW,talkTo,setGPS,clearGPS,ANIMALS,MISS,openAnimals,getAnimalCore,ROOMS,ZC,BEAR,TIGER,fireTurrets,launchStart,enterSpace,exitSpace,openConsole,lookAt3,stopLook,BODIES,SPACE,WRECK,tryDive,omegaStart,toggleOmega,BEAMS,OM,buyItem,boxes,solids,hqQ,setCam:v=>{camOv=v},worldSet,destroyAt,digAt,flushDestruction,P,S,cores,rings,MISSIONS,startMission,endMission,goMission,targets,lifts,shots,transform,keys,state:()=>state,act:()=>act,nearM:()=>nearM,addXP,addCoins,openShop,openPanel,hookAction,placeItem,level,H,BEACONS,PLOTS,closePanel,closeModal,hud,curPlot:()=>curPlot,inp,FX,traffic,peds,applyGfx,ENV};
})();
