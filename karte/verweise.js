// Verweise zwischen den Texten. Die Tabelle VERWEISE kommt mit dem Paket.
const VERWEIS_SUCHE=(()=>{
  const liste=new Map();for(const v of VERWEISE){if(!liste.has(v[0]))liste.set(v[0],[]);liste.get(v[0]).push(v)}
  const muster=[...liste.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/[sxzß]$/.test(s)?'':'(?:s(?![\\p{L}\\d]))?'));
  return{liste,regex:muster.length?new RegExp(`(?<![\\p{L}\\d-])(?:${muster.join('|')})(?![\\p{L}\\d])`,'gu'):null};
})();
// Zerlegt einen Text in Stücke: reiner Text oder {t:Beschriftung, a:Art, id}. Jedes Ziel wird je Seite nur einmal verlinkt.
function verweise(text,seite='',schon=new Set()){
  const {liste,regex}=VERWEIS_SUCHE,aus=[];let ab=0;if(!regex)return[text];
  for(const m of text.matchAll(regex)){
    const wort=liste.has(m[0])?m[0]:m[0].slice(0,-1), vor=text.slice(0,m.index), nach=text.slice(m.index+m[0].length);
    const v=(liste.get(wort)||[]).find(([,a,id,c])=>`${a}:${id}`!==seite&&(!c||(!c.vor||new RegExp(`(?:${c.vor})$`,'u').test(vor))&&(!c.nach||new RegExp(`^(?:${c.nach})`,'u').test(nach))&&(!c.nichtVor||!new RegExp(`(?:${c.nichtVor})$`,'u').test(vor))&&(!c.nichtNach||!new RegExp(`^(?:${c.nichtNach})`,'u').test(nach))&&(!c.nurIn||c.nurIn.includes(seite))&&(!c.nichtIn||!c.nichtIn.includes(seite))));
    if(!v)continue;const ziel=`${v[1]}:${v[2]}`;if(schon.has(ziel))continue;schon.add(ziel);
    if(m.index>ab)aus.push(text.slice(ab,m.index));aus.push({t:m[0],a:v[1],id:v[2]});ab=m.index+m[0].length;
  }
  if(ab<text.length)aus.push(text.slice(ab));return aus;
}
// Alle Texte als [Seite, Text, 1 = nur Leitung]
function alleTexte({nummern,INFO,ORTE,BEZIRKE,ZONEN,LEUTE,MAECHTE,STADT}){
  const L=[],f=(k,t,g=0)=>{if(t)L.push([k,t,g])},e=(k,I)=>(I||[]).forEach(([,t,g])=>{f(k,t);f(k,g,1)});
  for(const n of nummern){e('ort:'+n,INFO[n]);f('ort:'+n,ORTE[n])}
  for(const [b,B] of Object.entries(BEZIRKE)){const k='bezirk:'+b;f(k,B.v);e(k,B.o);f(k,B.k);f(k,B.e);f(k,B.g);f(k,B.g2,1)}
  for(const z in ZONEN)f('zone:'+z,ZONEN[z][1]);
  for(const p of LEUTE){const k='person:'+p.n;f(k,p.r);f(k,p.w);(p.x||[]).forEach(x=>f(k,x[1]));f(k,p.w2);f(k,p.e);f(k,p.s,1)}
  for(const [m,M] of Object.entries(MAECHTE)){e('macht:'+m,M.o);f('macht:'+m,M.k);f('macht:'+m,M.e)}
  for(const s of STADT)e('thema:'+s.n,s.o);
  return L;
}
// Rückverweise: Ziel → Seite → 0 (offen erwähnt) oder 1 (nur in Leitungstexten)
function verweisNetz(texte){
  const netz=new Map();
  for(const [s,t,g] of texte)for(const v of verweise(t,s))if(v.a){const z=`${v.a}:${v.id}`;if(!netz.has(z))netz.set(z,new Map());const m=netz.get(z);m.set(s,Math.min(m.get(s)??1,g))}
  return netz;
}
