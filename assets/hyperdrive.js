/* Hyperdrive intro for the dashboard: city, warp through the mountains, flash into the real scene,
   "Set. Close. Ascend." for 2s, then the dashboard panels slide in. Plays once per browser session.
   Add ?intro to the URL to force it. Tap, click or press any key to skip. */
(function(){
const root=document.documentElement;
if(!root.classList.contains('hd-intro'))return;
const TAU=Math.PI*2,cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const eio=t=>t<.5?4*t*t*t:1-((-2*t+2)**3)/2;
const esin=t=>-(Math.cos(Math.PI*t)-1)/2;
const sm=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t)};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hsh=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
const mix=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;

/* world */
const B=[];
for(let i=0;i<170;i++){
  const side=rnd()<.5?-1:1,z=240+rnd()*460,x=side*(30+(rnd()**1.3)*520),w=14+rnd()*40;
  const back=(z-240)/460,h=(25+rnd()*(60+back*200))*(1-Math.min(1,Math.abs(x)/700)*.5);
  const win=[],cols=Math.max(2,Math.floor(w/5)),rows=Math.floor(h/6);
  for(let r=1;r<rows;r++)for(let c=0;c<cols;c++)if(rnd()<.3)win.push([(c+.5)/cols,r/rows,rnd()<.7]);
  B.push({x,z,w,h,win,spire:rnd()<.15});
}
const L=[];for(let i=0;i<520;i++)L.push({x:(rnd()-.5)*1400,z:30+rnd()*660,c:rnd()<.75});
const S=[];for(let i=0;i<150;i++)S.push({x:rnd(),y:rnd(),s:rnd()});
const M0=720,MD=36,MC=10,MX=30,RH=46,CARD=45;
const ramp=k=>sm(0,7,k);
const mh=(i,k,sd)=>{if(!i)return 0;const t=i/MC;const n=.55+.45*Math.sin(k*.31+i*1.7+sd*2)*Math.cos(k*.11-i*.9+sd)+.3*hsh(i+sd*50,k);return Math.max(0,t**.9*175*n)*ramp(k)};

/* camera paths */
const V=[
 {id:'warp',name:'Hyperdrive',desc:'A beat on the skyline, then it punches to warp speed with light streaks and a flash, and you snap in behind the car.',D:5.6,
  cam(t,p,cz){const h=1.3;if(t<h)return{z:t*12,y:32,pitch:0,roll:0,warp:0,flash:0};
   const q=cl((t-h)/(this.D-h)),a=.86;let e,w;
   if(q<a){e=(q/a)**3*.985;w=sm(0,.5,q/a)}else{const r=(q-a)/(1-a);e=.985+.015*(1-(1-r)**3);w=1-sm(0,.6,r)}
   return{z:lerp(h*12,cz-CARD,e),y:lerp(32,10,sm(.5,1,q)),pitch:0,roll:0,warp:w,flash:q>a?Math.max(0,1-(q-a)/(1-a)*2.2):0}}}
];

const SKY=[[13,2,33],[59,10,90],[196,32,122]];
function draw(s,t){
  const{c,W,H,v}=s,d=s.d||1,cz=1500+60*t,p=cl(t/v.D);
  const k=p<1?v.cam(t,p,cz):{z:cz-CARD,y:10,pitch:0,roll:0,warp:0,flash:0};
  const st=p<1?0:sm(0,1.5,t-v.D);const cx=Math.sin(t*.7)*2.2*st;k.y+=Math.sin(t*1.9)*.25*st;
  const BS=Math.min(H,W*1.15),tall=H>W*1.2;
  const f=BS*.95*(1-.42*k.warp),hor=H*(tall?.6:.56)-k.pitch*H*.38;
  const P=(x,y,z)=>{const dz=z-k.z;if(dz<2)return null;const q=f/dz;return[W/2+(x-cx)*q,hor-(y-k.y)*q,q,dz]};
  c.save();c.translate(W/2,hor);c.rotate(k.roll);c.translate(-W/2,-hor);
  let g=c.createLinearGradient(0,hor-H*1.1,0,hor);SKY.forEach((col,i)=>g.addColorStop(i/2,`rgb(${col})`));
  c.fillStyle=g;c.fillRect(-W*.3,hor-H*2,W*1.6,H*2);
  for(const a of S){const tw=.5+.5*Math.sin(t*2+a.s*40);c.fillStyle=`rgba(255,240,255,${(.25+.6*a.s)*tw*(1-a.y*.3)})`;const r=(a.s>.85?2:1)*d;c.fillRect(a.x*W*1.4-W*.2,hor-H*.15-a.y*H*1.2,r,r)}
  const R=BS*.3,sy=hor-R*.28;
  g=c.createRadialGradient(W/2,sy,R*.6,W/2,sy,R*2.1);g.addColorStop(0,'rgba(255,60,170,.55)');g.addColorStop(1,'rgba(255,60,170,0)');c.fillStyle=g;c.fillRect(W/2-R*2.2,sy-R*2.2,R*4.4,R*4.4);
  c.save();c.beginPath();c.arc(W/2,sy,R,0,TAU);c.clip();
  g=c.createLinearGradient(0,sy-R,0,sy+R);g.addColorStop(0,'#fff3a0');g.addColorStop(.45,'#ffb347');g.addColorStop(1,'#ff2d95');c.fillStyle=g;
  let yy=sy-R;const gapStart=sy-R*.05;
  while(yy<sy+R){if(yy<gapStart){c.fillRect(W/2-R,yy,R*2,gapStart-yy);yy=gapStart}else{const n=(yy-gapStart)/(R*1.05);const band=R*(.1-.06*n),gap=R*(.015+.05*n);c.fillRect(W/2-R,yy,R*2,band);yy+=band+gap}}
  c.restore();
  g=c.createLinearGradient(0,hor,0,hor+H);g.addColorStop(0,'#2a0636');g.addColorStop(.25,'#100320');g.addColorStop(1,'#04010a');c.fillStyle=g;c.fillRect(-W*.3,hor,W*1.6,H*2);
  // haze line
  g=c.createLinearGradient(0,hor-H*.06,0,hor+H*.05);g.addColorStop(0,'rgba(255,45,149,0)');g.addColorStop(.6,'rgba(255,45,149,.35)');g.addColorStop(1,'rgba(255,45,149,0)');c.fillStyle=g;c.fillRect(-W*.3,hor-H*.06,W*1.6,H*.11);
  // city ground lights
  for(const l of L){const a=P(l.x,0,l.z);if(!a||a[1]>H*1.1)continue;const sz=Math.min(5*d,Math.max(d,1.6*a[2]));const al=cl(1-a[3]/900)*.9;c.fillStyle=l.c?`rgba(255,200,110,${al})`:`rgba(255,110,220,${al})`;c.fillRect(a[0],a[1]-sz,sz,sz)}
  // valley grid
  const zA=Math.max(M0-10,k.z+3),zB=k.z+1700;
  if(zB>zA){
    const a1=P(-RH,0,zA),a2=P(RH,0,zA),b1=P(-RH,0,zB),b2=P(RH,0,zB);
    if(a1&&b1){g=c.createLinearGradient(0,b1[1],0,a1[1]);g.addColorStop(0,'rgba(120,20,160,.1)');g.addColorStop(1,'rgba(190,40,200,.45)');c.fillStyle=g;c.beginPath();c.moveTo(a1[0],a1[1]);c.lineTo(a2[0],a2[1]);c.lineTo(b2[0],b2[1]);c.lineTo(b1[0],b1[1]);c.fill()}
    c.lineWidth=Math.max(1,1.2*d);
    for(let z=Math.ceil(zA/28)*28;z<zB;z+=28){const l=P(-420,0,z),r=P(420,0,z);if(!l)continue;c.strokeStyle=`rgba(255,60,210,${cl(1-(z-k.z)/1500)*.9})`;c.beginPath();c.moveTo(l[0],l[1]);c.lineTo(r[0],r[1]);c.stroke()}
    for(let m=-16;m<=16;m++){const n=P(m*24,0,zA),fa=P(m*24,0,zB);if(!n)continue;g=c.createLinearGradient(n[0],n[1],fa[0],fa[1]);g.addColorStop(0,'rgba(255,60,210,.9)');g.addColorStop(1,'rgba(255,60,210,0)');c.strokeStyle=g;c.beginPath();c.moveTo(n[0],n[1]);c.lineTo(fa[0],fa[1]);c.stroke()}
  }
  // depth-sorted items
  const items=[];
  for(const b of B)if(b.z>k.z+3)items.push([b.z,0,b]);
  const k0=Math.max(0,Math.floor((k.z+4-M0)/MD));for(let r=k0;r<k0+48;r++)items.push([M0+r*MD,1,r]);
  items.sort((a,b)=>b[0]-a[0]);
  c.lineWidth=Math.max(1,1.1*d);
  for(const[z,type,o]of items){
    if(type===0){const b=o,tl=P(b.x-b.w/2,b.h,b.z),br=P(b.x+b.w/2,0,b.z);if(!tl||br[0]<-W*.3||tl[0]>W*1.3)continue;
      const q=cl((tl[3]-40)/650),fade=cl(tl[3]/30);const sw=br[0]-tl[0],sh=br[1]-tl[1];
      c.globalAlpha=fade;c.fillStyle=mix([22,3,24],[150,30,105],q*.75);c.fillRect(tl[0],tl[1],sw,sh);
      if(b.spire){c.beginPath();c.moveTo(tl[0]+sw*.2,tl[1]);c.lineTo(tl[0]+sw*.5,tl[1]-sh*.12);c.lineTo(tl[0]+sw*.8,tl[1]);c.fill()}
      if(sh>26*d){const ww=Math.max(d,sw/b.w*1.8),wh=Math.max(d,sh/b.h*2.4);
        for(const w of b.win){c.fillStyle=w[2]?`rgba(255,214,130,${.95-q*.5})`:`rgba(255,120,220,${.9-q*.5})`;c.fillRect(tl[0]+w[0]*sw-ww/2,tl[1]+w[1]*sh,ww,wh)}}
      c.globalAlpha=1}
    else if(type===1){const r=o,z0=M0+r*MD,z1=z0+MD,fog=cl(1-(z0-k.z-150)/1500);
      for(const sd of[-1,1]){const A=[],Bp=[];for(let i=0;i<=MC;i++){A.push(P(sd*(RH+i*MX),mh(i,r,sd),z0));Bp.push(P(sd*(RH+i*MX),mh(i,r+1,sd),z1))}
        for(let i=MC-1;i>=0;i--){const a=A[i],b=A[i+1],e=Bp[i+1],h=Bp[i];if(!a||!b||!e||!h)continue;
          c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(e[0],e[1]);c.lineTo(h[0],h[1]);c.closePath();
          c.fillStyle='#0a0519';c.fill();c.strokeStyle=`rgba(45,226,230,${.15+.85*fog})`;c.stroke()}}}
  }
  // warp streaks
  if(k.warp>.02){c.lineCap='round';for(let i=0;i<90;i++){const ang=hsh(i,3)*TAU,sp=(t*2.2+hsh(i,9))%1,r0=H*(.05+sp*.9),len=H*(.08+.5*k.warp)*sp;
    c.strokeStyle=i%3?`rgba(45,226,230,${k.warp*.7*sp})`:`rgba(255,255,255,${k.warp*.8*sp})`;c.lineWidth=d*(1+2*sp);
    c.beginPath();c.moveTo(W/2+Math.cos(ang)*r0,hor+Math.sin(ang)*r0*.7);c.lineTo(W/2+Math.cos(ang)*(r0+len),hor+Math.sin(ang)*(r0+len)*.7);c.stroke()}}
  c.restore();
  if(k.flash>0){c.fillStyle=`rgba(255,235,250,${k.flash*.85})`;c.fillRect(0,0,W,H)}
  // vignette
  g=c.createRadialGradient(W/2,H*.55,Math.max(W,H)*.4,W/2,H*.55,Math.max(W,H)*.8);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.5)');c.fillStyle=g;c.fillRect(0,0,W,H);
}


const HOLD=2,FLASH_AT=1.3+(V[0].D-1.3)*.86;
const ov=document.createElement('div');ov.className='hd-ov';ov.setAttribute('aria-hidden','true');
ov.innerHTML='<canvas></canvas>';
const tag=document.createElement('div');tag.className='hd-tag';tag.setAttribute('aria-hidden','true');
tag.innerHTML='<b>Set. Close. Ascend.</b><span>Aescendex Sales Training</span>';
document.body.append(ov,tag);
const cv=ov.firstChild,s={v:V[0],cv,c:cv.getContext('2d'),W:1,H:1,d:1};
const size=()=>{const d=Math.min(2,devicePixelRatio||1);s.d=d;s.W=cv.width=Math.max(1,Math.round(innerWidth*d));s.H=cv.height=Math.max(1,Math.round(innerHeight*d))};
size();addEventListener('resize',size);
let t0=null,stage=0,done=false;const timers=[];
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
function reveal(){root.classList.add('hd-in');later(()=>root.classList.remove('hd-intro','hd-in'),1600)}
function finish(){if(done)return;done=true;timers.forEach(clearTimeout);ov.remove();tag.remove();reveal()}
function frame(now){if(done)return;if(t0==null)t0=now;const t=(now-t0)/1000;
  if(stage===0){draw(s,Math.min(t,FLASH_AT+.05));
    if(t>=FLASH_AT){stage=1;ov.classList.add('out');later(()=>ov.remove(),900);
      later(()=>tag.classList.add('on'),300);
      later(()=>{tag.classList.remove('on');tag.classList.add('gone')},300+HOLD*1000);
      later(()=>{reveal();tag.remove();done=true},300+HOLD*1000+500);return}}
  requestAnimationFrame(frame)}
requestAnimationFrame(frame);
const skip=()=>{if(!done)finish()};addEventListener("pointerdown",skip);
addEventListener('keydown',skip,{once:true});ov.addEventListener('pointerdown',skip);tag.addEventListener('pointerdown',skip);
})();
