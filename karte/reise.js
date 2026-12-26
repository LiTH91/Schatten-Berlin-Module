// Ungefähre Reisezeiten zwischen zwei Punkten: zu Fuß, mit der M-Bahn, mit Auto oder Motorrad und durch die Luft. Alles von Tür zu Tür.
// Straßenwege kommen aus wege.js, das Netz der M-Bahn aus netz.js (NETZ.bahn). Ausgangssperren, Kontrollen und Pannen rechnet niemand ein, das macht die Spielleitung.
const REISE=(()=>{
const KM=.06, STUNDE=60; // eine Karteneinheit sind 60 Meter
// Auto: im Verkehr der Stadt gut halb so schnell wie auf freier Straße, dazu Losfahren und Parken. Ein Motorrad kommt am Stau vorbei.
const AUTO=[.55,4], MOTORRAD=[.78,2], LUFT=[120,7]; // Anteil am freien Tempo und feste Minuten; Tempo in der Luft und feste Minuten für Start und Landung
const BAHN={tempo:70,halt:.8,warten:4,umsteigen:3,hinaus:1,umweg:1.3,gehen:5}; // Minuten, Tempo in km/h; umweg: Fußweg zum Bahnhof gegenüber der Luftlinie
const zuFuss=e=>e*KM*BAHN.umweg/BAHN.gehen*STUNDE;
let G=null;
// Knoten: je Halt einer auf der Straße und je Linie einer am Bahnsteig
function netz(){
  if(G)return G;const {linien,st}=NETZ.bahn, H=st.map(s=>({x:s[1],y:s[2],L:s[3].split(' ').filter(Boolean)})), nr=new Map(), K=[], kante=(a,b,min,l='')=>{K[a].push([b,min,l])};
  H.forEach((h,i)=>{K[i]=[]});const steig=(i,l)=>{const k=`${i} ${l}`;let n=nr.get(k);if(n===undefined){nr.set(k,n=K.length);K[n]=[];kante(i,n,BAHN.warten);kante(n,i,BAHN.hinaus)}return n};
  for(const [l,,,W] of linien){
    const Z=W.map(w=>{const P=[];for(const [,L] of w)for(let i=P.length?2:0;i<L.length;i+=2)P.push([L[i],L[i+1]]);return{P,S:[]}});
    H.forEach((h,i)=>{ // jeder Halt liegt an der Strecke der Linie, die ihm am nächsten kommt; verzweigt sie sich erst später, an mehreren
      if(!h.L.includes(l))return;const D=Z.map(z=>lage(z.P,h)), d=Math.min(...D.map(q=>q[1]));if(d>14)return;D.forEach((q,j)=>{if(q[1]<=d+1)Z[j].S.push([q[0],i])});
    });
    for(const {P,S} of Z){
      S.sort((a,b)=>a[0]-b[0]);const fahrt=(a,b,e)=>{const min=e*KM/BAHN.tempo*STUNDE+BAHN.halt;kante(steig(a,l),steig(b,l),min,l);kante(steig(b,l),steig(a,l),min,l)};
      for(let i=1;i<S.length;i++)fahrt(S[i-1][1],S[i][1],S[i][0]-S[i-1][0]);
      if(S.length>2&&Math.hypot(P[0][0]-P.at(-1)[0],P[0][1]-P.at(-1)[1])<3){const ganz=P.reduce((s,p,i)=>i?s+Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]):0,0);fahrt(S.at(-1)[1],S[0][1],ganz-S.at(-1)[0]+S[0][0])} // Ringbahn
    }
  }
  for(let i=0;i<H.length;i++)for(let j=0;j<i;j++){const e=Math.hypot(H[i].x-H[j].x,H[i].y-H[j].y);if(e<9){kante(i,j,zuFuss(e));kante(j,i,zuFuss(e))}} // zwei Halte um die Ecke
  return G={H,K};
}
function lage(P,h){let d=1/0,s=0;for(let i=1,u=0;i<P.length;i++){const [ax,ay]=P[i-1],dx=P[i][0]-ax,dy=P[i][1]-ay,l=Math.hypot(dx,dy);if(!l)continue;const t=Math.max(0,Math.min(1,((h.x-ax)*dx+(h.y-ay)*dy)/l/l)),e=Math.hypot(ax+t*dx-h.x,ay+t*dy-h.y);if(e<d){d=e;s=u+t*l}u+=l}return[s,d]}
// Einmal von einem Punkt aus zu allen Halten, dann ist jedes Ziel sofort da
function bahnAb(p){
  const {H,K}=netz(), n=K.length, T=new Float64Array(n).fill(1/0), VON=new Int32Array(n).fill(-1), L=Array(n).fill(''), fertig=new Uint8Array(n);
  H.forEach((h,i)=>{if(h.L.length)T[i]=zuFuss(Math.hypot(h.x-p.x,h.y-p.y))});
  for(;;){let k=-1;for(let i=0;i<n;i++)if(!fertig[i]&&T[i]<(k<0?1/0:T[k]))k=i;if(k<0)break;fertig[k]=1;for(const [z,min,l] of K[k]){const t=T[k]+min+(z>=H.length&&VON[k]>=0&&!l?BAHN.umsteigen-BAHN.hinaus:0);if(t<T[z]){T[z]=t;VON[z]=k;L[z]=l}}}
  return q=>{
    let b=-1,t=1/0;H.forEach((h,i)=>{if(VON[i]<0)return;const e=T[i]+zuFuss(Math.hypot(h.x-q.x,h.y-q.y));if(e<t){t=e;b=i}});if(b<0)return null;
    const M=[];for(let k=b;k>=0;k=VON[k])if(L[k]&&M[0]!==L[k])M.unshift(L[k]);return M.length?{min:t,linien:M}:null;
  };
}
const ab=new WeakMap();
return{
  /** weg: Straßenweg aus wege.js mit `dauer`, oder null, wenn keine Straße dazwischen liegt. Liefert Minuten je Mittel. */
  zeiten(von,nach,weg){
    let A=ab.get(von);if(!A)ab.set(von,A={fuss:WEGE.ab(von,WEGE.ZUFUSS),bahn:bahnAb(von)});
    const f=WEGE.nach(A.fuss,nach), fuss=f.l*KM/BAHN.gehen*STUNDE;if(!weg?.dauer||fuss<4)return{fuss};
    const frei=weg.dauer*KM*STUNDE, b=A.bahn(nach);
    return{fuss,auto:frei/AUTO[0]+AUTO[1],motorrad:frei/MOTORRAD[0]+MOTORRAD[1],...(b&&b.min<fuss?{bahn:b.min,linien:b.linien}:{})};
  },
  luft:m=>({flug:m/1000/LUFT[0]*STUNDE+LUFT[1]}),
  /** Mehrere Strecken hintereinander. Ein Mittel zählt nur, wenn es auf jeder geht. */
  summe(Z){const S={};for(const k of['fuss','auto','motorrad','flug'])if(Z.every(z=>z[k]))S[k]=Z.reduce((s,z)=>s+z[k],0);
    if(Z.some(z=>z.bahn)&&Z.every(z=>z.bahn||z.fuss)){S.bahn=Z.reduce((s,z)=>s+(z.bahn??z.fuss),0);S.linien=Z.flatMap(z=>z.linien??[]).filter((l,i,A)=>l!==A[i-1])}return S},
  dauer(min){if(min<10)return`${Math.max(1,Math.round(min))} Min.`;const m=min<60?Math.round(min/5)*5:Math.round(min/10)*10, h=Math.floor(m/60);return h?`${h} Std.${m%60?` ${m%60} Min.`:''}`:`${m} Min.`},
  text(S){const d=this.dauer, L=S.linien??[];return[
    S.fuss&&`Zu Fuß etwa ${d(S.fuss)}`, S.bahn&&`M-Bahn etwa ${d(S.bahn)} (${L.length>4?L.slice(0,3).join(', ')+' …':L.join(', ')})`,
    S.auto&&`Auto etwa ${d(S.auto)}, Motorrad ${d(S.motorrad)}`, S.flug&&`Flugtaxi etwa ${d(S.flug)}`].filter(Boolean)}
};
})();
