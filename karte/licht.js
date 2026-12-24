// Die Stadt bei Nacht. Das Straßennetz kommt aus netz.js: echte Straßen von Berlin, angepasst an das Jahr 2080. Entlang jeder Straße
// stehen Häuser, deren Bauart aus der echten Bebauung stammt. Jedes Haus hat eine feste Reihenfolge seiner Fenster. Weit weg brennt
// nur das erste Fenster mancher Häuser, beim Heranzoomen kommen die nächsten dazu. Es geht also nie ein Licht aus, nur weil man näher kommt.
const LICHT=(()=>{
const misch32=h=>{h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return(h^h>>>15)>>>0};
const AB=0,HS=1,NS=2,SA=3,WO=4,FU=5,MAUER=6,MALL=7,BAU=8,PISTE=9,WEG=10,LEER=11; // Arten von Linien
const BREIT=[.2,.15,.13,.11,.085,.08,.05,.3,.2,.05,.05,.2], DS=NETZ.schritt, ZELLE=24, F=2;
/* ---------- Farben der Fenster: je Gegend 256 Lose ---------- */
const los=(...T)=>{const L=[];for(const [f,n] of T)for(let i=0;i<n;i++)L.push([1,3,5].map(k=>parseInt(f.slice(k,k+2),16)));while(L.length<256)L.push(L[L.length%7]);const o=new Uint8Array(768);for(let i=0;i<256;i++)o.set(L[i],i*3);return o};
const GEGEND=[
  los(['#ff9d42',150],['#ffbe78',56],['#ffe3b8',22],['#9fc4ff',12],['#ff4fbf',9],['#4fe0ff',7]), // Osten
  los(['#cfe0ff',96],['#fff0d6',74],['#ffd9a0',50],['#9fc4ff',18],['#ff4fbf',9],['#4fe0ff',9]), // Westen
  los(['#ffd9a0',86],['#fff0d6',62],['#ffb765',52],['#cfe0ff',32],['#ff4fbf',14],['#4fe0ff',10]), // Zentrum
  los(['#e8f0ff',84],['#ff4fbf',62],['#4fe0ff',56],['#ffd9a0',30],['#b58cff',24]), // Renrakusan
  los(['#eaf2ff',120],['#ffcf8a',84],['#ffb04a',34],['#ff5a4a',8],['#6fe6ff',10])]; // Werke
const OST='pankow lichtenberg marzahn koepenick strausberg oranienburg schoenefeld potsdam falkensee'.split(' ');
let W,H,ort,namen,B=null,start,liste,ZX,ZY,MEGA=[];
function gebiete(GEO){ // Bezirke als Raster, damit jede Abfrage ein Griff in ein Feld ist
  W=Math.ceil(GEO.w*F);H=Math.ceil(GEO.h*F);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.scale(F,F);
  namen=Object.keys(GEO.d);namen.forEach((k,i)=>{x.fillStyle=`rgb(${(i+1)*9},0,0)`;x.fill(new Path2D(GEO.d[k].p),'evenodd')});const d=x.getImageData(0,0,W,H).data;ort=new Uint8Array(W*H);
  for(let i=0;i<ort.length;i++){const r=d[i*4];if(d[i*4+3]===255&&r%9===0)ort[i]=r/9}}
const wo=(x,y)=>{const a=x*F|0,b=y*F|0;return a<0||b<0||a>=W||b>=H?0:ort[b*W+a]};
async function entpackt(){const b=Uint8Array.from(atob(NETZ.daten),c=>c.charCodeAt(0));return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
async function bau(GEO,BEZIRKE){
  const roh=await entpackt(),kopf=new DataView(roh.buffer).getUint32.bind(new DataView(roh.buffer)),n=kopf(0,true),kl=kopf(4,true),pl=kopf(8,true);let k=16,p=16+kl;const s0=p+pl;gebiete(GEO);
  const art=new Uint8Array(n),gasse=new Uint8Array(n),ri=new Uint8Array(n),P0=new Uint32Array(n+1),S0=new Uint32Array(n+1),w=new Float32Array(n),farbe=new Uint8Array(n),tot=new Uint8Array(n),rand=new Float32Array(n),mx=new Float32Array(n),my=new Float32Array(n),R=1/NETZ.raster;
  let anz=0;{let q=k;for(let i=0;i<n;i++){q++;let v=0,s=0,b;do{b=roh[q++];v|=(b&127)<<s;s+=7}while(b>127);anz+=v}}
  const X=new Float32Array(anz),Y=new Float32Array(anz),zahl=()=>{let v=0,s=0,b;do{b=roh[p++];v|=(b&127)<<s;s+=7}while(b>127);return v&1?-(v>>>1)-1:v>>>1};let lx=0,ly=0,o=0,st=0;
  for(let i=0;i<n;i++){const a=roh[k++];art[i]=a&15;gasse[i]=a>>4&1;ri[i]=a>>5&3;let v=0,s=0,b;do{b=roh[k++];v|=(b&127)<<s;s+=7}while(b>127);P0[i]=o;let l=0;
    for(let j=0;j<v;j++){lx+=zahl();ly+=zahl();X[o]=lx*R;Y[o]=ly*R;if(j)l+=Math.hypot(X[o]-X[o-1],Y[o]-Y[o-1]);o++}
    S0[i]=st;st+=Math.floor(l/DS+1e-6);const m=P0[i]+(v>>1);mx[i]=(X[P0[i]]+X[o-1])/2;my[i]=(Y[P0[i]]+Y[o-1])/2;
    // Wie hell es hier ist: Stand des Bezirks und Nähe zur Mitte
    const g=wo(X[m],Y[m]),nm=namen[g-1],B=BEZIRKE[nm]?.s,rr=(mx[i]-515)**2+(my[i]-520)**2;
    w[i]=(.5+1.15*Math.exp(-rr/14000))*(nm==='renrakusan'?1.15:nm==='mitte'?1.25:B==='konzern'?1.2:B==='norm'?1:B==='alternativ'?.82:g?.4:.45);
    farbe[i]=nm==='renrakusan'?3:nm==='siemensstadt'||nm==='jewuehl'||nm==='tegel'||nm==='westhafen'?4:rr<4200||nm==='kreuzhain'?2:OST.includes(nm)?0:1;tot[i]=B==='alternativ'?30:0;const e=Math.min(mx[i],my[i],GEO.w-mx[i],GEO.h-my[i]);rand[i]=g?1:Math.max(0,Math.min(1,(e-6)/70))**1.5;w[i]*=rand[i]}
  P0[n]=o;S0[n]=st;
  ZX=Math.ceil(GEO.w/ZELLE);ZY=Math.ceil(GEO.h/ZELLE);const z=i=>Math.max(0,Math.min(ZY-1,my[i]/ZELLE|0))*ZX+Math.max(0,Math.min(ZX-1,mx[i]/ZELLE|0));start=new Uint32Array(ZX*ZY+1);for(let i=0;i<n;i++)start[z(i)+1]++;for(let i=0;i<ZX*ZY;i++)start[i+1]+=start[i];
  const f=start.slice();liste=new Uint32Array(n);for(let i=0;i<n;i++)liste[f[z(i)]++]=i;
  B={n,art,gasse,ri,P0,S0,w,farbe,tot,rand,X,Y,S:roh.subarray(s0)};MEGA=NETZ.mega.map(grossbau);
}
/* ---------- Große Bauten: Grundriss in Stufen und viele Fenster ---------- */
function grossbau([nr,typ,x,y,r,rot]){
  const w=rot*Math.PI/180,eck=(n,r,a=0)=>Array.from({length:n},(_,i)=>{const t=w+a+i/n*2*Math.PI;return[x+r*Math.cos(t),y+r*Math.sin(t)]}),q=r=>eck(4,r*1.414,Math.PI/4),S=[],L=[];let farbe=1,hell=1;
  if(typ==='stufen'){for(const f of[1,.8,.6,.4,.2])S.push(q(r*f));farbe=4}
  else if(typ==='pyramide'){for(const f of[1,.72,.44,.16])S.push(q(r*f));farbe=3;hell=1.4}
  else if(typ==='smaragd'){S.push(q(r*.55));S.push(eck(8,r*1.25,Math.PI/8));S.push(q(r*.8));farbe=2;hell=1.3}
  else if(typ==='stern'){for(const f of[1,.7,.4])S.push(Array.from({length:16},(_,i)=>{const t=w+i/16*2*Math.PI,k=r*f*(i%2?.72:1);return[x+k*Math.cos(t),y+k*Math.sin(t)]}));farbe=2;hell=1.7}
  else if(typ==='rund'){S.push(eck(24,r*.62));for(let i=0;i<5;i++){const t=i/5*2*Math.PI,cx=x+r*.55*Math.cos(t),cy=y+r*.55*Math.sin(t);S.push(Array.from({length:18},(_,j)=>[cx+r*.42*Math.cos(j/18*6.283),cy+r*.42*Math.sin(j/18*6.283)]))}farbe=1;hell=1.3}
  else if(typ==='kreis'){for(const f of[1,.62,.25])S.push(eck(28,r*f));farbe=2;hell=1.2}
  else if(typ==='platte'){S.push(q(r));for(const [a,b,f] of[[1,1,.34],[1,-1,.27],[-1,1,.22],[-1,-1,.3]]){const c=Math.cos(w),s=Math.sin(w),u=a*r*.72,v=b*r*.72;S.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([m,n])=>{const g=u+m*r*f*.8,h=v+n*r*f*.8;return[x+g*c-h*s,y+g*s+h*c]}))}farbe=1}
  else{S.push(q(r));S.push(q(r*.66).map(([a,b],i)=>i===2?[x,y]:[a,b]));farbe=0;hell=.45}
  const n=Math.round(90*r*Math.sqrt(S.length)*(typ==='ruine'?.6:1));
  for(let i=0;i<n;i++){const h=misch32(nr*9973+i*7919|0),P=S[h%S.length],u=(h>>>8&1023)/1023*P.length,j=u|0,t=u-j,a=P[j%P.length],b=P[(j+1)%P.length],e=.985-(h>>>20&7)*.012,X=a[0]+(b[0]-a[0])*t,Y=a[1]+(b[1]-a[1])*t;L.push([x+(X-x)*e,y+(Y-y)*e,h])}
  return{nr,x,y,r,S,L,farbe,hell,typ}}
/* ---------- Malen ---------- */
let puffer=null,pix=null,grund=null;
const kerne=new Map();
function kern(r){ // weicher Lichtschein als kleines Raster
  r=Math.max(1,Math.round(r));let k=kerne.get(r);if(!k){k=[];for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const d=Math.hypot(x,y)/(r+.5);if(d<1)k.push([x,y,(1-d)**2.2])}kerne.set(r,k)}return k}
const LAMPE=[[255,196,120],[255,178,92],[255,172,84],[255,168,80],[255,164,78],[235,230,255],[150,205,255],[255,214,240],[240,246,255],[225,240,255],[0,0,0],[0,0,0]], KRAFT=[1.9,1.55,1.05,.7,.36,.36,.5,.8,1.1,1,0,0], NEON=[[255,96,190],[96,220,255],[210,190,255]];
function male(c,sicht,{astral=false,zeit=0,schnell=false}={}){
  if(!B)return 0;const dpr=schnell?1:Math.min(devicePixelRatio||1,2),bw=Math.round(c.clientWidth*dpr),bh=Math.round(c.clientHeight*dpr);if(bw<8||bh<8)return 0;
  if(c.width!==bw||c.height!==bh){c.width=bw;c.height=bh;puffer=null}
  const x=c.getContext('2d',{willReadFrequently:true,alpha:false}),z=sicht.z/dpr,ox=sicht.x,oy=sicht.y,zc=sicht.z,x1=ox+sicht.w,y1=oy+sicht.h; // z = Karteneinheiten je Bildpunkt
  const ia=Math.max(0,(ox-8)/ZELLE|0),ib=Math.min(ZX-1,(x1+8)/ZELLE|0),ja=Math.max(0,(oy-8)/ZELLE|0),jb=Math.min(ZY-1,(y1+8)/ZELLE|0),sichtbar=[];
  for(let j=ja;j<=jb;j++)for(let q=start[j*ZX+ia],e=start[j*ZX+ib+1];q<e;q++){const i=liste[q];let a=B.P0[i],b=B.P0[i+1]-1;const r=.8;let x0=1e9,xx=-1e9,y0=1e9,yy=-1e9;for(let t=a;t<=b;t++){const u=B.X[t],v=B.Y[t];if(u<x0)x0=u;if(u>xx)xx=u;if(v<y0)y0=v;if(v>yy)yy=v}if(xx>=ox-r&&x0<=x1+r&&yy>=oy-r&&y0<=y1+r)sichtbar.push(i)}
  const nahe=zc<.09,streifen=zc<.3;let bildd;
  if(streifen){if(nahe)haeuser(x,sicht,dpr,bw,bh,sichtbar,astral);else{x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle='#07080b';x.fillRect(0,0,bw,bh);const k=dpr/zc;x.setTransform(k,0,0,k,-ox*k,-oy*k);band(x,sicht,buendel(sichtbar),astral);x.setTransform(1,0,0,1,0,0)}bildd=x.getImageData(0,0,bw,bh);pix=bildd.data;puffer=null}
  else{if(!puffer){puffer=x.createImageData(bw,bh);grund=new Uint32Array(puffer.data.buffer)}grund.fill(0xff0b0807);bildd=puffer;pix=puffer.data}
  const licht=(px,py,r,g,b,s)=>{const X=px|0,Y=py|0;if(px<0||py<0||X>=bw-1||Y>=bh-1)return;const fx=px-X,fy=py-Y,i=(Y*bw+X)*4,j=i+bw*4;let q=s*(1-fx)*(1-fy);pix[i]+=r*q;pix[i+1]+=g*q;pix[i+2]+=b*q;q=s*fx*(1-fy);pix[i+4]+=r*q;pix[i+5]+=g*q;pix[i+6]+=b*q;q=s*(1-fx)*fy;pix[j]+=r*q;pix[j+1]+=g*q;pix[j+2]+=b*q;q=s*fx*fy;pix[j+4]+=r*q;pix[j+5]+=g*q;pix[j+6]+=b*q};
  const schein=(px,py,r,g,b,s,K)=>{const X=px|0,Y=py|0;for(const k of K){const a=X+k[0],e=Y+k[1];if(a<0||e<0||a>=bw||e>=bh)continue;const i=(e*bw+a)*4,q=s*k[2];pix[i]+=r*q;pix[i+1]+=g*q;pix[i+2]+=b*q}};
  const lampe=(px,py,r,g,b,s,K,h)=>{licht(px,py,r,g,b,s);if(zc<.2)licht(px+.7*dpr,py,r,g,b,s*.7);if(K)schein(px,py,r,g*.86,b*.7,s*h,K)};
  // Laternen: Weit weg verschmelzen sie zu leuchtenden Straßen, von nahem steht alle 25 Meter eine.
  const matt=astral?.2:1,nah=Math.min(1,Math.max(0,(.5-zc)/.42)),lk=zc<.02?kern(15*dpr):zc<.05?kern(9*dpr):zc<.11?kern(5*dpr):zc<.3?kern(2.4*dpr):null,lh=zc<.02?.2:zc<.05?.2:zc<.11?.18:.2,fern=zc>=.3?kern(2.2*dpr):null;
  // Fenster: so viele, dass die Dichte auf dem Bildschirm beim Heranzoomen nie sinkt
  const nahL=Math.min(1,Math.max(0,(.05-zc)/.03)),nahN=Math.min(1,Math.max(0,(.05-zc)/.026)),voll=1+.6*Math.min(1,Math.max(0,(.034-zc)/.018)),dichte=(zc>.5?.02:zc>.12?.009+.011*(zc-.12)/.38:.009)/(zc*zc),mitte=Math.max(0,1-Math.abs(Math.log(zc/.055))/1.05),stark=matt*(zc>.5?1.5:zc>.12?.95+.55*(zc-.12)/.38:.95)*(1-.2*mitte),dick=zc<.3?Math.min(1,(.3-zc)/.24):0,hof=zc<(schnell?.03:.16)?kern((zc<.016?9:zc<.023?7:zc<.035?5:zc<.07?3:2)*dpr):null,hofN=kern((zc<.03?13:6)*dpr),hs=zc<.03?.3:zc<.07?.24:.16*Math.min(1,(.16-zc)/.06);
  let zahl=0;const {art,gasse,P0,S0,X,Y,S,w,farbe,tot,rand}=B;
  const fenster=(lx,ly,g,ein,G,kraft)=>{const px=(lx-ox)/z,py=(ly-oy)/z;if(px<-6||py<-6||px>bw+6||py>bh+6)return;
    if(zeit&&(g>>>4)%100<9&&misch32(g+Math.floor((zeit+g%40)/40)|0)%3===0)return; // ab und zu geht jemand ins Bett oder kommt heim
    const f=(g>>>24)*3,t=(g>>>12&255)/255,s=stark*kraft*ein*(.3+t*t*.95);let r=G[f],gg=G[f+1],bb=G[f+2];if(astral)r=gg=bb=170;
    if(dick>0){const s2=s*(.55+.45*dick);licht(px,py,r,gg,bb,s);licht(px+dpr*.9*dick,py,r,gg,bb,s2*dick);licht(px,py+dpr*.9*dick,r,gg,bb,s2*dick);if(zc<.06)licht(px+dpr*.9,py+dpr*.9,r,gg,bb,s2);if(zc<.026)for(const [a,b] of[[1.8,0],[1.8,.9],[1.8,1.8],[0,1.8],[.9,1.8]])licht(px+a*dpr,py+b*dpr,r,gg,bb,s2*Math.min(1,(.026-zc)/.008))}else licht(px,py,r,gg,bb,s*(dpr>1.4?1.6:1));
    const neon=f&&G[f]*G[f+1]<20500&&G[f+2]>150;if(hof&&(t>.35||neon))schein(px,py,r,gg,bb,s*hs*(neon?1.7-1.1*nahN:1),neon&&zc<.08?hofN:hof);zahl++};
  for(const i of sichtbar){const a=art[i],p1=P0[i+1]-1,sn=S0[i+1]-S0[i];if(!sn||a===WEG||a===LEER)continue;
    let p=P0[i],dx=X[p+1]-X[p],dy=Y[p+1]-Y[p],l=Math.hypot(dx,dy)||1e-6,rest=DS/2;const G=GEGEND[farbe[i]],wi=w[i],neon=farbe[i]===3,soll=dichte*wi,F0=BREIT[a]+.07,haus=a>=HS&&a<=FU;
    // jede wievielte Laterne: Abstand auf dem Bildschirm mindestens gut ein Bildpunkt, in Wohnstraßen etwas mehr. Große Straßen stehen weit draußen so dicht, dass sie eine Linie ergeben und keine Perlenkette
    const enge=a<=NS&&zc>=.3?.55/dpr:a<=NS||a===MALL||a===BAU?1.15:a===SA?1.5:a===MAUER?3.2:a===PISTE?2.6:2.1,rang=Math.max(0,Math.ceil(Math.log2(enge*zc/DS))),jede=1<<rang,weit=jede*DS/zc,grundk=KRAFT[a]*matt*rand[i]*(a<=NS?.62+.38*Math.min(1.3,wi):.45+.5*Math.min(1.4,wi))*(gasse[i]?.6:1)*(zc>=.3?Math.min(1,weit/2.1)*(a>=SA?1.05:dpr**.7):a<=SA?.1+.45*nahL:a===WO||a===FU?.95-.25*nahL:a===MALL?.55+.5*nah:.8+1.5*nah);
    for(let q=0;q<sn;q++){
      while(rest>l&&p<p1-1){rest-=l;p++;dx=X[p+1]-X[p];dy=Y[p+1]-Y[p];l=Math.hypot(dx,dy)||1e-6}
      const t=rest/l,cx=X[p]+dx*t,cy=Y[p]+dy*t,c=S[S0[i]+q];rest+=DS;
      if(cx<ox-1||cx>x1+1||cy<oy-1||cy>y1+1)continue;const tx=dx/l,ty=dy/l,h0=misch32(i*7919+q*104729|0);
      if((c&64)&&q%jede===0&&!(streifen&&a<=SA&&zc>.09)){const h=h0,kaputt=(tot[i]&&a>HS&&h%100<tot[i])||(c&128&&h%100<88);
        if(!kaputt){let F=LAMPE[a];if(neon&&a>AB&&a<=FU)F=h%7<3?NEON[h%3]:F;let s=grundk*(.62+(h>>>9&255)/255*.76);
          if(a===BAU){if((q>>4)%5===4)continue;s*=h%9===0?1.9:.55}
          const seite=zc<.12&&a<=FU?(q>>rang&1?1:-1)*BREIT[a]*.8:0,px=(cx-ty*seite-ox)/z,py=(cy+tx*seite-oy)/z;let r=F[0],g=F[1],b=F[2];if(astral)r=g=b=150;
          lampe(px,py,r,g,b,s*(zc<.3?.95:1),lk||(a<=NS&&(q>>rang)%2===0?fern:null),lk?lh*(a<=SA?.5:1):a===AB?.24:a===HS?.17:.1);zahl++}}
      if(haus&&(c&63))for(let sd=0;sd<2;sd++){const k=sd?c>>3&7:c&7;if(!k)continue;const h=misch32(h0+sd*77773|0);
        if(tot[i]&&misch32((i*31+(q>>3))*131+sd|0)%100<24)continue; // ganze Häuserzeilen ohne Strom
        if(c&128&&h%100<90)continue;
        const typ=k===1?.42:k===2?1.15:k===3?1.75:k===4?1.7:.9,max=k===1?4:k===2?11:k===3?17:k===4?20:7,n=Math.min(soll*typ*(neon?.72-.27*nahN:1)*(.45+(h>>>8&127)/115)+(h>>>16&255)/256,max*Math.min(.85,.25+wi*.4)*voll);if(n<1)continue;
        const v=sd?-1:1,nx=-ty*v,ny=tx*v,m=Math.ceil(n),tf=k===1?.18:k===5?.5:.24,u0=k===1?.1:.19,f0=F0+(k===1?.05+(h&7)*.008:0);
        for(let e=0;e<m;e++){const g=misch32(h+e*0x9e3779b1|0),lage=g%16;let u=((g>>>5&255)/255-.5)*2*u0,d;
          if(k===3&&lage<5){u=.12*(h&1?1:-1);d=f0+tf+.04+(g>>>13&127)/127*.24}else if(k===5&&lage<7)d=f0+(g>>>13&127)/127*tf;else d=lage<11?f0-.012:f0+tf+.012;
          fenster(cx+tx*u+nx*d,cy+ty*u+ny*d,g,e+1>n?n-e:1,G,1)}}
    }}
  // Arkologien und andere große Bauten
  for(const M of MEGA){if(M.x<ox-M.r*2||M.x>x1+M.r*2||M.y<oy-M.r*2||M.y>y1+M.r*2)continue;const G=GEGEND[M.farbe],n=Math.min(M.L.length,14+M.L.length*Math.min(1,.05/(zc*zc)));
    if(zc>.1){const px=(M.x-ox)/z,py=(M.y-oy)/z,F=M.farbe===3?[255,120,215]:M.farbe===1||M.farbe===4?[205,225,255]:[255,214,150];schein(px,py,...(astral?[120,120,120]:F),M.hell*matt*.5,kern(Math.max(4,M.r*1.5/zc)*dpr))}
    for(let i=0;i<n;i++){const [a,b,h]=M.L[i];fenster(a,b,h,1,G,M.hell*(zc>.3?.8:1))}}
  x.putImageData(bildd,0,0);return zahl;
}
const GLUT=['255,186,112','255,170,96','255,164,92','255,160,92'];
function band(x,sicht,wege,astral){ // Straßen als matter Lichtschein auf dem Asphalt: ein weicher, breiter Strich und ein schmaler Kern
  const zc=sicht.z,fern=Math.min(1,Math.max(0,(zc-.07)/.23)),nah=Math.min(1,Math.max(0,(.046-zc)/.022)),px=sicht.z;x.lineCap='round';x.lineJoin='round';
  for(const [a,hell] of[[SA,.34],[NS,.62],[HS,.88],[AB,1]])for(let h=0;h<3;h++){const g=(astral?'150,150,160':GLUT[a]),q=hell*(.55+h*.3),b=BREIT[a]*2,P=wege[a*3+h];
    x.strokeStyle=`rgba(${g},${(q*(.055+.12*fern)).toFixed(3)})`;x.lineWidth=Math.max(b*1.5,(4+2*fern)*px);x.stroke(P);
    const schmal=Math.max(b*.4,(a===AB?1.7:a===HS?1.45:1.1)*px);
    x.strokeStyle=`rgba(${g},${(q*((.33+.33*fern)*(1-nah)+.05*nah)).toFixed(3)})`;x.lineWidth=schmal+(b*.95-schmal)*nah;x.stroke(P)}
}
const buendel=sichtbar=>{const {art,P0,X,Y,w,rand}=B,W=Array.from({length:12},()=>new Path2D());for(const i of sichtbar){if(art[i]>SA||rand[i]<.12)continue;const v=w[i],p=W[art[i]*3+(v<.62?0:v<1.05?1:2)];p.moveTo(X[P0[i]],Y[P0[i]]);for(let q=P0[i]+1;q<P0[i+1];q++)p.lineTo(X[q],Y[q])}return W};
function haeuser(x,sicht,dpr,bw,bh,sichtbar,astral){ // Asphalt und Dächer, erst von nahem zu sehen
  x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle='#07080b';x.fillRect(0,0,bw,bh);const zc=sicht.z,ein=Math.min(1,(.09-zc)/.035),k=dpr/zc,{art,P0,S0,X,Y,S}=B;x.setTransform(k,0,0,k,-sicht.x*k,-sicht.y*k);x.lineCap='round';x.lineJoin='round';
  const wege=Array.from({length:12},()=>new Path2D());for(const i of sichtbar){const p=wege[art[i]];p.moveTo(X[P0[i]],Y[P0[i]]);for(let q=P0[i]+1;q<P0[i+1];q++)p.lineTo(X[q],Y[q])}
  x.globalAlpha=ein;for(const [a,f] of[[WEG,'#0d1015'],[FU,'#14161c'],[WO,'#10131a'],[SA,'#12161e'],[NS,'#151a23'],[HS,'#181d27'],[LEER,'#191a1d'],[BAU,'#1d1b18'],[AB,'#1c212c'],[MALL,'#20283a']]){x.strokeStyle=f;x.lineWidth=BREIT[a]*2;x.stroke(wege[a])}
  x.strokeStyle='#3a4152';x.lineWidth=.07;x.stroke(wege[MAUER]);x.globalAlpha=1;band(x,sicht,buendel(sichtbar),astral);x.globalAlpha=ein;
  const T=['#171a22','#1b1e27','#141720','#1e2029','#23262f'],rand=zc<.034;x.lineWidth=Math.max(1,dpr*.8)/k;x.strokeStyle='#2c303c';
  const dach=(f)=>{const p=daecher[f];if(!p.n)return;x.fillStyle=T[f];x.fill(p.p);if(rand)x.stroke(p.p);p.p=new Path2D();p.n=0},daecher=T.map(()=>({p:new Path2D(),n:0})),kiste=(u,v,b,t,cx,cy,tx,ty,nx,ny,f)=>{const ax=cx+tx*u+nx*v,ay=cy+ty*u+ny*v,d=daecher[f],p=d.p;p.moveTo(ax,ay);p.lineTo(ax+tx*b,ay+ty*b);p.lineTo(ax+tx*b+nx*t,ay+ty*b+ny*t);p.lineTo(ax+nx*t,ay+ny*t);p.closePath();if(++d.n>24)dach(f)};
  for(const i of sichtbar){const a=art[i];if(a<HS||a>FU)continue;const p1=P0[i+1]-1,sn=S0[i+1]-S0[i],F0=BREIT[a]+.07;let p=P0[i],dx=X[p+1]-X[p],dy=Y[p+1]-Y[p],l=Math.hypot(dx,dy)||1e-6,rest=DS/2;
    for(let q=0;q<sn;q++){while(rest>l&&p<p1-1){rest-=l;p++;dx=X[p+1]-X[p];dy=Y[p+1]-Y[p];l=Math.hypot(dx,dy)||1e-6}
      const t=rest/l,cx=X[p]+dx*t,cy=Y[p]+dy*t,c=S[S0[i]+q];rest+=DS;if(!(c&63)||cx<sicht.x-1||cx>sicht.x+sicht.w+1||cy<sicht.y-1||cy>sicht.y+sicht.h+1)continue;const tx=dx/l,ty=dy/l,h0=misch32(i*7919+q*104729|0);
      for(let sd=0;sd<2;sd++){const k=sd?c>>3&7:c&7;if(!k)continue;const h=misch32(h0+sd*77773|0),v=sd?-1:1,nx=-ty*v,ny=tx*v,f=h%4;
        if(k===1)kiste(-.1,F0+.05+(h&7)*.008,.2,.18,cx,cy,tx,ty,nx,ny,f);
        else if(k===5)kiste(-.205,F0,.41,.5,cx,cy,tx,ty,nx,ny,f);
        else{kiste(-.205,F0,.41,.24,cx,cy,tx,ty,nx,ny,f);if(k===3)kiste(h&1?.03:-.17,F0+.24,.14,.3,cx,cy,tx,ty,nx,ny,f);if(k===4&&h%3)kiste(-.1,F0+.03,.16,.14,cx,cy,tx,ty,nx,ny,4)}}}}
  T.forEach((_,i)=>dach(i));
  for(const M of MEGA){if(M.x<sicht.x-9||M.x>sicht.x+sicht.w+9||M.y<sicht.y-9||M.y>sicht.y+sicht.h+9)continue;M.S.forEach((P,i)=>{x.beginPath();P.forEach(([a,b],j)=>j?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.fillStyle=['#151922','#1b202b','#222836','#2a3142','#333b4f','#1f2431'][i%6];x.fill();x.strokeStyle='#4a5470';x.lineWidth=1.4*dpr/k;x.stroke()})}
  x.globalAlpha=1;x.setTransform(1,0,0,1,0,0);
}
return{bau,male,get da(){return!!B},get netz(){return B},get zahl(){return B&&[B.n,B.S.length]}};
})();
