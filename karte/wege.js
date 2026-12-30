// Wege auf der Straße. Das Netz dafür steht in wegenetz.js und wird erst geladen, wenn die Karte steht.
// Gesucht wird der schnellste Weg wie bei einem Navi: große Straßen sind schneller. Einbahnstraßen und Sperren kennt das Netz nicht.
// Zu Fuß ist jede Straße gleich schnell, und die Autobahn kommt nicht in Frage.
const WEGE=(()=>{
const TEMPO=[70,50,46,40,28,14], ZUFUSS=[.1,5,5,5,5,5], RASTER=32, ZELLE=4, ort=new URL('.',document.currentScript.src).href; // Tempo je Art: Autobahn bis Wohnstraße, zuletzt Fußgängerzone
let N=null, laedt=null;
const lade=()=>laedt??=(async()=>{
  const text=await window.BRUECKE?.hole?.('wegenetz.js').catch(()=>null);
  if(!document.defaultView)return new Promise(()=>{}); // das Fenster ist inzwischen zu, niemand wartet mehr
  if(text){const s=document.createElement('script');s.textContent=text;document.head.append(s);s.remove()}
  else await new Promise((gut,schlecht)=>{const s=document.createElement('script');s.src=ort+'wegenetz.js';s.onload=gut;s.onerror=()=>schlecht(Error('Das Straßennetz ließ sich nicht laden.'));document.head.append(s)});
  const b=Uint8Array.from(atob(window.WEGENETZ),c=>c.charCodeAt(0));delete window.WEGENETZ;
  N=lies(new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
})().catch(e=>{laedt=null;throw e});
function lies(r){
  const D=new DataView(r.buffer),[n,m,zp,la,lb]=[0,4,8,12,16].map(i=>D.getUint32(i,true));let a=20,b=20+la,c=b+lb;
  const zahl=()=>{let v=0,s=0,q;do{q=r[a++];v|=(q&127)<<s;s+=7}while(q>127);return v},za=()=>{const v=zahl();return v&1?-(v>>>1)-1:v>>>1};
  const KX=new Float32Array(n),KY=new Float32Array(n);let x=0,y=0;for(let i=0;i<n;i++){x+=za();y+=za();KX[i]=x/RASTER;KY[i]=y/RASTER}
  // Kanten: von U nach V, Art, Länge, und alle Punkte samt Enden ab P0 in X und Y
  const U=new Uint32Array(m),V=new Uint32Array(m),art=new Uint8Array(m),lang=new Float32Array(m),P0=new Uint32Array(m+1),X=new Float32Array(zp+2*m),Y=new Float32Array(zp+2*m);let e=0,o=0;
  const lb_=()=>{let v=0,s=0,q;do{q=r[b++];v|=(q&127)<<s;s+=7}while(q>127);return v},lc=()=>{let v=0,s=0,q;do{q=r[c++];v|=(q&127)<<s;s+=7}while(q>127);return v&1?-(v>>>1)-1:v>>>1};
  for(let i=0;i<n;i++){let v=i;for(let k=r[b++];k--;e++){
    v+=lb_();const q=r[b++];let z=q>>3;if(z===31)z+=lb_();U[e]=i;V[e]=v;art[e]=q&7;P0[e]=o;X[o]=KX[i];Y[o++]=KY[i];let px=Math.round(KX[i]*RASTER),py=Math.round(KY[i]*RASTER);
    while(z--){px+=lc();py+=lc();X[o]=px/RASTER;Y[o++]=py/RASTER}X[o]=KX[v];Y[o++]=KY[v];let l=0;for(let j=P0[e]+1;j<o;j++)l+=Math.hypot(X[j]-X[j-1],Y[j]-Y[j-1]);lang[e]=l}}
  P0[m]=o;
  // Nachbarn je Knoten
  const A0=new Uint32Array(n+1),A=new Uint32Array(2*m);for(let i=0;i<m;i++){A0[U[i]+1]++;A0[V[i]+1]++}for(let i=0;i<n;i++)A0[i+1]+=A0[i];const f=A0.slice();for(let i=0;i<m;i++){A[f[U[i]]++]=i;A[f[V[i]]++]=i}
  // Raster, um die nächste Straße zu finden: jede Zelle kennt die Teilstücke, die sie berühren
  const ZX=Math.ceil(GEO.w/ZELLE)+1,ZY=Math.ceil(GEO.h/ZELLE)+1,k=(v,g)=>Math.max(0,Math.min(g-1,Math.floor(v/ZELLE))),Z0=new Uint32Array(ZX*ZY+1);let S,G;
  for(const fuell of[false,true]){if(fuell){for(let i=0;i<ZX*ZY;i++)Z0[i+1]+=Z0[i];S=new Uint32Array(Z0[ZX*ZY]);G=Z0.slice()}
    for(let e=0;e<m;e++)if(art[e])for(let j=P0[e];j<P0[e+1]-1;j++){const x0=k(Math.min(X[j],X[j+1]),ZX),x1=k(Math.max(X[j],X[j+1]),ZX),y0=k(Math.min(Y[j],Y[j+1]),ZY),y1=k(Math.max(Y[j],Y[j+1]),ZY);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const z=y*ZX+x;if(fuell)S[G[z]++]=j;else Z0[z+1]++}}}
  const kante=new Uint32Array(o);for(let e=0;e<m;e++)kante.fill(e,P0[e],P0[e+1]);
  return{n,m,U,V,art,lang,P0,X,Y,A0,A,ZX,ZY,Z0,S,kante};
}
// Nächste Straße zu einem Punkt. Auf Autobahnen steigt niemand ein, die zählen hier nicht.
function anStrasse({x,y}){
  const {X,Y,ZX,ZY,Z0,S,kante,P0,lang}=N,cx=Math.max(0,Math.min(ZX-1,Math.floor(x/ZELLE))),cy=Math.max(0,Math.min(ZY-1,Math.floor(y/ZELLE)));let d=1/0,j0=-1,t0=0;
  for(let r=0;r<Math.max(ZX,ZY)&&d>(r-1)*ZELLE;r++)for(let b=Math.max(0,cy-r);b<=Math.min(ZY-1,cy+r);b++)for(let a=Math.max(0,cx-r);a<=Math.min(ZX-1,cx+r);a+=Math.abs(b-cy)===r||a===cx+r||!r?1:Math.max(1,cx+r-a)){
    const z=b*ZX+a;for(let i=Z0[z];i<Z0[z+1];i++){const j=S[i],dx=X[j+1]-X[j],dy=Y[j+1]-Y[j],q=dx*dx+dy*dy,t=q?Math.max(0,Math.min(1,((x-X[j])*dx+(y-Y[j])*dy)/q)):0,e=Math.hypot(X[j]+dx*t-x,Y[j]+dy*t-y);if(e<d){d=e;j0=j;t0=t}}}
  const e=kante[j0];let s=0;for(let j=P0[e]+1;j<=j0;j++)s+=Math.hypot(X[j]-X[j-1],Y[j]-Y[j-1]);s+=Math.hypot(X[j0+1]-X[j0],Y[j0+1]-Y[j0])*t0;
  return{e,j:j0,s:Math.min(s,lang[e]),x:X[j0]+(X[j0+1]-X[j0])*t0,y:Y[j0]+(Y[j0+1]-Y[j0])*t0,d};
}
// Einmal von einem Punkt aus zu allen Kreuzungen (Dijkstra). Danach ist jedes Ziel sofort da, auch während man zieht.
function ab(p,TEMPO=WEGE.TEMPO){
  const {n,U,V,art,lang,A0,A}=N,a=anStrasse(p),zeit=new Float64Array(n).fill(1/0),durch=new Int32Array(n).fill(-1),H=[],T=[];
  const rein=(k,t)=>{let i=H.length;H.push(k);T.push(t);while(i){const v=i-1>>1;if(T[v]<=t)break;H[i]=H[v];T[i]=T[v];i=v}H[i]=k;T[i]=t};
  const raus=()=>{const k=H[0],t=T[0],h=H.pop(),u=T.pop(),l=H.length;if(l){let i=0;for(;;){let c=2*i+1;if(c>=l)break;if(c+1<l&&T[c+1]<T[c])c++;if(T[c]>=u)break;H[i]=H[c];T[i]=T[c];i=c}H[i]=h;T[i]=u}return[k,t]};
  const tempo=TEMPO[art[a.e]];zeit[U[a.e]]=a.s/tempo;rein(U[a.e],zeit[U[a.e]]);const tv=(lang[a.e]-a.s)/tempo;if(tv<zeit[V[a.e]]){zeit[V[a.e]]=tv;rein(V[a.e],tv)}
  while(H.length){const [k,t]=raus();if(t>zeit[k])continue;for(let i=A0[k];i<A0[k+1];i++){const e=A[i],v=U[e]===k?V[e]:U[e],w=t+lang[e]/TEMPO[art[e]];if(w<zeit[v]){zeit[v]=w;durch[v]=e;rein(v,w)}}}
  return{p,a,zeit,durch,TEMPO};
}
// Der Weg zu einem Ziel: Länge in Karteneinheiten, Punkte für die Linie und Zeit auf der Straße in Karteneinheiten je Tempo.
// Liegt keine Straße dazwischen, bleibt die gerade Strecke, und die Zeit fehlt.
function nach(W,p){
  const {U,V,art,lang,P0,X,Y}=N,TEMPO=W.TEMPO,a=W.a,z=anStrasse(p),gerade=Math.hypot(p.x-W.p.x,p.y-W.p.y);if(a.d+z.d>=gerade)return{l:gerade,P:[W.p,p]};
  const stueck=(e,von,bis)=>{ // Teil einer Kante zwischen zwei Lagen darauf, in Laufrichtung
    const o=[],r=von>bis,A=Math.min(von,bis),B=Math.max(von,bis);let s=0;const bei=(j,t)=>({x:X[j]+(X[j+1]-X[j])*t,y:Y[j]+(Y[j+1]-Y[j])*t});
    for(let j=P0[e];j<P0[e+1]-1;j++){const l=Math.hypot(X[j+1]-X[j],Y[j+1]-Y[j]);if(l&&s+l>=A&&s<=B){if(!o.length)o.push(bei(j,Math.max(0,(A-s)/l)));o.push(bei(j,Math.min(1,(B-s)/l)))}s+=l}
    return r?o.reverse():o};
  const t=TEMPO[art[z.e]],zu=W.zeit[U[z.e]]+z.s/t,zv=W.zeit[V[z.e]]+(lang[z.e]-z.s)/t;let l=a.d+z.d,M,dauer=Math.min(zu,zv);
  if(a.e===z.e&&Math.abs(a.s-z.s)/t<=dauer){dauer=Math.abs(a.s-z.s)/t;l+=Math.abs(a.s-z.s);M=stueck(a.e,a.s,z.s)}
  else{const T=[];let k;if(zu<=zv){k=U[z.e];T.push(stueck(z.e,0,z.s));l+=z.s}else{k=V[z.e];T.push(stueck(z.e,lang[z.e],z.s));l+=lang[z.e]-z.s}
    while(W.durch[k]>=0){const e=W.durch[k],v=U[e]===k;T.push(stueck(e,v?lang[e]:0,v?0:lang[e]));l+=lang[e];k=v?V[e]:U[e]}
    const anfang=U[a.e]===k&&(V[a.e]!==k||a.s<=lang[a.e]/2);T.push(stueck(a.e,a.s,anfang?0:lang[a.e]));l+=anfang?a.s:lang[a.e]-a.s;M=T.reverse().flat()}
  return{l:Math.max(l,gerade),P:[W.p,...M,p],dauer:dauer+(a.d+z.d)/TEMPO[5]};
}
return{lade,ab,nach,TEMPO,ZUFUSS,get bereit(){return!!N}};
})();
