{
const $=i=>document.getElementById(i), NS='http://www.w3.org/2000/svg';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const klemm=(v,a,b)=>Math.max(a,Math.min(b,v));
const KURZKAT={aus:'Ausgehen',bar:'Bars',essen:'Essen',kauf:'Läden',frei:'Freizeit',hotel:'Hotels',konz:'Konzerne',sicht:'Sehenswertes',verk:'Verkehr',sonst:'Sonstiges'};
const KAT={aus:'Ausgehen',bar:'Bar oder Kneipe',essen:'Restaurant',kauf:'Einkaufen',frei:'Freizeit',hotel:'Hotel',konz:'Konzern',sicht:'Sehenswürdigkeit',verk:'Verkehr',sonst:'Sonstiges'};
// Im Foundry-Fenster setzt das Modul eine BRUECKE: eigener Speicher in der Welt, ein Vorsatz je Welt für diesen Browser und für Spieler nur die Spielansicht
const BRUECKE=window.BRUECKE, WIRT=BRUECKE??window.claude, VOR=BRUECKE?.vor??'', NACKT=!!BRUECKE&&!BRUECKE.paket; // NACKT: das Paket mit Texten und Bildern ist noch nicht geladen
const BZ=Object.keys(BEZIRKE), lies=(k,f)=>{try{return JSON.parse(localStorage.getItem(VOR+k))??f}catch{return f}}, merk=(k,v)=>{try{localStorage.setItem(VOR+k,JSON.stringify(v));return true}catch{return false}};
// Eine Kartennummer kann mehrere Standorte haben. Der zweite heißt dann zum Beispiel 119-2.
const ORT=PLAETZE.map(([nr,n,kat,geb,x,y],i,L)=>{const k=L.slice(0,i).filter(p=>p[0]===nr).length;return{id:k?`${nr}-${k+1}`:nr,nr,n,kat,geb,x,y}});
const ortVon=new Map(ORT.map(o=>[o.id,o])), personVon=new Map(LEUTE.map(p=>[p.n,p])), themaVon=new Map(STADT.map(s=>[s.n,s]));
const gebiet=g=>BEZIRKE[g]?.n??ZONEN[g]?.[0]??'', gebArt=g=>BEZIRKE[g]?'bezirk':'zone';
const chef=b=>Object.entries(BEZIRKE[b].m).filter(([k])=>MAECHTE[k]).sort((x,y)=>y[1]-x[1])[0]?.[0];

/* ---------- Gespeichertes: Datum und Notizen ---------- */
const NOTIZ_MAX=6000;
const neu=()=>({v:2,datum:'2080-12-24',notiz:{}});
const lesbar=x=>{ // auch Stände der ersten Fassung, die noch in Nächten zählte
  if(!x||typeof x!=='object')return null;
  const s=neu(), alt=x.notiz&&typeof x.notiz==='object'?x.notiz:{};
  if(x.v===1){if(+x.nacht>0)s.datum=new Date(Date.UTC(2080,11,23+klemm(+x.nacht,1,5000))).toISOString().slice(0,10);for(const b of BZ)if(alt[b])s.notiz['bezirk:'+b]=String(alt[b])}
  else if(x.v===2){s.datum=/^\d{4}-\d\d-\d\d$/.test(x.datum)?x.datum:'';for(const k in alt)if(alt[k])s.notiz[k]=String(alt[k])}
  else return null;
  return s;
};
// Jede Notiz liegt in einem eigenen Dokument, damit sich zwei Geräte nicht gegenseitig überschreiben.
// Was noch nicht im gemeinsamen Speicher steht, wartet in „offen“ und übersteht auch das Neuladen.
const zuNeu=x=>x?.v>2, NEUER='Diese Notizen stammen aus einer neueren Fassung der Karte. Bitte lade die Seite neu.';
let S=neu(), db=null, bereit=false, schreibt=false, nurLesen=false, versuch=0, gemerkt=true, weggeklickt='';
const offen=new Map(Object.entries(lies('sb-offen',{})??{}).filter(([,o])=>typeof o?.v==='string')); // Schlüssel → {v: neuer Text, b: Text davor}
const merkOffen=k=>{const o=lies('sb-offen',{})??{};if(offen.has(k))o[k]=offen.get(k);else delete o[k];return merk('sb-offen',o)}; // einzeln, damit ein zweites Fenster seine Einträge behält
let alte=[]; // Notizen, die noch gemeinsam mit dem Datum in einem Dokument liegen und beim ersten Schreiben umziehen
const hinweis=t=>{const h=$('hinweis');h.hidden=!t||t===weggeklickt;h.innerHTML=t?`<span>${esc(t)}</span><button data-tu="weg">Schließen</button>`:''};
const lege=(k,v)=>{if(k==='datum')S.datum=v;else if(v)S.notiz[k]=v;else delete S.notiz[k]};
const dokument=k=>'stadt/'+(k==='datum'?'stand':'n-'+k.replace(/[^A-Za-z0-9]/g,c=>'_'+c.codePointAt(0).toString(16)+'.'));
function aendern(k,v){
  const b=offen.get(k)?.b??(k==='datum'?S.datum:S.notiz[k]||''), warte=(k,v,b)=>{offen.delete(k);offen.set(k,{v,b});gemerkt=merkOffen(k)};
  lege(k,v);
  if(WIRT?.use){
    if(alte.length){for(const a of alte)if(a!==k&&!offen.has(a)&&S.notiz[a])warte(a,S.notiz[a],S.notiz[a]);warte(k,v,b);warte('datum',S.datum,S.datum);alte=[]}else warte(k,v,b);
    if(!gemerkt&&!db)hinweis('Dieser Browser speichert nichts. Datum und Notizen gelten nur, bis du die Seite schließt.');senden();
  }
  else if(!merk('sb-stand',S))hinweis('Dieser Browser speichert nichts. Datum und Notizen gelten nur, bis du die Seite schließt.');
}
async function senden(){
  if(!db||schreibt||nurLesen)return;schreibt=true;let warten=0;
  try{
    while(offen.size){const [k,o]=[...offen].find(([k,o])=>k!=='datum'&&!o.v)??offen.entries().next().value,{v}=o,d=db.doc(dokument(k)); // Löschen zuerst, das schafft Platz
      if(k==='datum')await d.set({v:2,datum:v});else if(v)await d.set({k,t:v});else await d.delete();
      if(offen.get(k)===o){offen.delete(k);merkOffen(k)}}
    versuch=0;gemerkt=true;weggeklickt='';hinweis('');
  }catch(e){
    if(e?.code==='invalid_argument'){nurLesen=true;for(const k of[...offen.keys()]){offen.delete(k);merkOffen(k)}hinweis('Du kannst diese Karte nur ansehen. Datum und Notizen ändert nur, wer die Seite bearbeiten darf.');zeichne()}
    else if(e?.code==='quota_exceeded')hinweis('Der Speicher ist voll. Die letzte Änderung ist nicht gespeichert. Bitte lösche eine Notiz.');
    else{warten=[2,5,15,30][Math.min(versuch++,3)];hinweis('Die letzte Änderung ist noch nicht gespeichert. Ich versuche es gleich noch einmal.')}
  }
  schreibt=false;if(warten)setTimeout(senden,warten*1000);
}
async function laden(){
  const lokal=t=>{if(bereit)return;if(zuNeu(lies('sb-stand',null))){nurLesen=true;t=NEUER}const x=lesbar(lies('sb-stand',null))??lesbar(lies('sbh-stand',null));if(x)S=x;for(const [k,o] of offen)lege(k,o.v);bereit=true;hinweis(t);zeichne()};
  if(!WIRT?.use){lokal('');return}
  const NUR_HIER='Datum und Notizen werden nur in diesem Browser gemerkt.';
  const wecker=setTimeout(()=>lokal('Der gemeinsame Speicher antwortet noch nicht. Änderungen bleiben in diesem Browser und werden nachgetragen.'),10000);
  try{
    const D=await WIRT.use('db');if(!D){clearTimeout(wecker);lokal(NUR_HIER);return}
    D.collection('stadt').onSnapshot(s=>{
      if(s.metadata.fromCache&&!s.metadata.hasPendingWrites)return;
      const erst=!db;clearTimeout(wecker);
      let x=neu();const einzeln={};
      for(const d of s.docs){const v=JSON.parse(JSON.stringify(d.data()));if(d.id==='stand'){if(zuNeu(v)){nurLesen=true;setTimeout(()=>hinweis(NEUER))}x=lesbar(v)??x}else if(typeof v.k==='string'&&typeof v.t==='string')einzeln[v.k]=v.t}
      alte=Object.keys(x.notiz).filter(k=>!(k in einzeln));Object.assign(x.notiz,einzeln);
      // Hat ein anderes Gerät dieselbe Notiz geändert, während sie hier noch wartete, bleiben beide Texte stehen
      if(erst)for(const [k,o] of offen){const da=x.notiz[k];if(k!=='datum'&&da&&o.v&&da!==o.b&&da!==o.v){o.v=(da+'\n\n--- von diesem Gerät ---\n'+o.v).slice(0,NOTIZ_MAX);o.b=da;merkOffen(k)}}
      const alt=JSON.stringify([S.datum,Object.entries(S.notiz).sort()]);
      S=x;for(const [k,o] of offen)lege(k,o.v);db=D;bereit=true;
      if(erst){hinweis('');senden()}
      if(erst||alt!==JSON.stringify([S.datum,Object.entries(S.notiz).sort()]))zeichne();
    },()=>{clearTimeout(wecker);db=null;if(!bereit)lokal(NUR_HIER);else hinweis('Die Verbindung zum Speicher ist weg. Änderungen bleiben in diesem Browser und werden nach dem Neuladen nachgetragen.')});
  }catch{clearTimeout(wecker);lokal(NUR_HIER)}
}
// Ein zweites Fenster mit derselben Seite zieht nach, statt den Stand zu überschreiben.
addEventListener('storage',e=>{if(e.key!=='sb-stand'||WIRT?.use)return;const x=lesbar(lies('sb-stand',null));if(x){S=x;zeichne()}});
addEventListener('beforeunload',e=>{notizSichern();if(offen.size&&!gemerkt)e.preventDefault()});
let entwurf=null, uhr=0;
const notizSichern=()=>{clearTimeout(uhr);if(!entwurf||!bereit)return;const [k,t]=entwurf;entwurf=null;if(!nurLesen&&(S.notiz[k]||'')!==t)aendern(k,t)};
if(BRUECKE)BRUECKE.sichern=notizSichern;
if(BRUECKE?.kopf){document.body.classList.add('ohnekopf');BRUECKE.klick=w=>{const b=document.querySelector('body>header '+w);b?.click();return b?.textContent}} // Titel, Datum und Ansicht stehen dort in der Leiste des Fensters

/* ---------- Ansicht ---------- */
// Mit ?spiel in der Adresse gibt es nur die Spielansicht. Sonst merkt sich jedes Fenster seine eigene.
const NUR_SPIEL=BRUECKE?.spiel??new URLSearchParams(location.search).has('spiel');
const V={modus:!NUR_SPIEL&&BRUECKE?.start?.modus==='leit'?'leit':'spiel',ebene:lies('sb-ebene','status'),aus:new Set(lies('sb-aus',[])),q:'',kat:''};
if(!['status','macht','si','astral'].includes(V.ebene))V.ebene='status';
const leit=()=>V.modus==='leit';

/* ---------- Wege: jede Seite hat eine Adresse wie #ort/044 ---------- */
const START='liste/bezirke';
const teile=k=>{const i=k.indexOf('/');return[k.slice(0,i),k.slice(i+1)]};
const hat=(o,k)=>Object.hasOwn(o,k);
const gibt={liste:id=>hat(LISTEN,id),bezirk:id=>hat(BEZIRKE,id),zone:id=>hat(ZONEN,id),ort:id=>ortVon.has(id),person:id=>personVon.has(id),macht:id=>hat(MAECHTE,id),thema:id=>themaVon.has(id),gruppe:id=>id.split(',').every(o=>ortVon.has(o)),stadt:id=>['geschichte','plaene','bilder','notizen','ueber'].includes(id)};
const gueltig=k=>{const [a,id]=teile(k||'');return Object.hasOwn(gibt,a)&&gibt[a](id)};
const adresse=k=>{const [a,id]=teile(k);return`#${a}/${encodeURIComponent(id)}`};
const ausAdresse=()=>{try{const [a,id]=teile(location.hash.slice(1)),k=`${a}/${decodeURIComponent(id)}`;return gueltig(k)?k:hat(BEZIRKE,location.hash.slice(1))?`bezirk/${location.hash.slice(1)}`:null}catch{return null}};
let pfad=[], stelle=0, verlauf=!BRUECKE, verirrt=location.hash.length>1&&!ausAdresse();
const hier=()=>pfad[stelle]??START;
// Zu jeder Stelle im Verlauf: Suchwort, Leseposition und aufgeklappte Listen
const merker={}, behalte=()=>{merker[stelle]={q:V.q,y:$('tafel').scrollTop,auf:offene()}};
const offene=()=>[...$('tafel').querySelectorAll('details[open]>summary>b')].map(b=>b.textContent);
const setzVerlauf=(art,z,k)=>{if(verlauf)try{history[art](z,'',k&&adresse(k))}catch{verlauf=false}}; // eingebettete Vorschauen erlauben das nicht
function geh(k,{karte=true}={}){
  if(!gueltig(k))return;const such=!!V.q||!$('zuletzt').hidden;notizSichern();behalte();verirrt=false;leeren();const reiter=!!document.activeElement?.closest?.('#tabs');
  const zeigen=!leit()&&document.body.classList.contains('zu');if(!zeigen)falten(false);zeigZuletzt(false);if(schmal()&&(hoch==='klein'||such))hoehe('mitte'); // wer groß liest, liest beim nächsten Link groß weiter
  if(k!==hier()){pfad.length=stelle+1;pfad.push(k);stelle++;delete merker[stelle];setzVerlauf('pushState',{stelle},k)}
  zeichne(true);if(karte)zeigAufKarte(k);if(zeigen)schild(k);
  if(document.activeElement===document.body||!document.activeElement)(reiter&&document.querySelector('#tabs [aria-current=true]')||$('tafel')).focus({preventScroll:true});
}
function ankommen(){const m=merker[stelle];V.q=m?.q||'';$('suche').value=V.q;zeichne(true,m);if(!V.q)zeigAufKarte(hier());if(!leit()&&document.body.classList.contains('zu'))schild(hier())}
function zurueck(){if(stelle<1)return;if(verlauf)history.back();else{notizSichern();behalte();stelle--;ankommen()}}
addEventListener('popstate',e=>{
  const k=ausAdresse(),n=e.state?.stelle;
  if($('plan').open){$('plan').close('verlauf');if(n===stelle&&k===hier())return}
  if(e.state?.plan&&n===stelle){history.back();return} // „Vor“ zu einem geschlossenen Grundriss
  if(n===stelle&&k===hier())return;
  if($('kalender').open)$('kalender').close('zu');
  notizSichern();behalte();
  if(n===undefined){verirrt=!k;if((k??START)!==hier()||verirrt)stelle++;pfad.length=stelle;delete merker[stelle];pfad[stelle]=k??START;setzVerlauf('replaceState',{stelle},pfad[stelle])} // Adresse von Hand geändert
  else{stelle=n;pfad[stelle]=k??pfad[stelle]??START}
  ankommen();
});

/* ---------- Karte ---------- */
const BAHN=NETZ.bahn, svg=$('svg'), el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p?.append(e);return e};
let sicht={x:0,y:0,w:GEO.w,h:GEO.h,z:1,cx:GEO.w/2,cy:GEO.h/2}, eb={}, flug=0, ziel=null, rad=null, takt=0, druckt=false, spaeter=false, stufe=null, haufen=[];
const ZMIN=.012;
const mass=()=>{const r=svg.getBoundingClientRect();return{w:r.width||800,h:r.height||600,l:r.left,t:r.top}};
const eng=m=>m.w<500||m.h<360;
const zmax=m=>eng(m)?Math.max(GEO.w/(m.w-16),GEO.h/(m.h-96)):Math.max(GEO.w/(m.w-24),GEO.h/(m.h-88)); // auf kleinen Bildschirmen passt die Stadt zwischen die Knöpfe
// Astral-Ansicht: nur Orte, deren offener Text im Quellenbuch Magie, Spuk oder Belastung nennt. Die Gedenkorte der NS-Zeit bleiben bewusst ohne Zeichen.
const ASTRAL={magie:['061','106','201','292','321','338','366','372','389','395'],spuk:['277','288','316','335','337','379']};
function bauKarte(){
  const d=el('defs',{},svg);for(const k in SYMBOLE){const [,w,h,p]=SYMBOLE[k];el('path',{d:p},el('symbol',{id:'s-'+k,viewBox:`0 0 ${w} ${h}`},d))}
  const sch=el('pattern',{id:'schraff',width:9,height:9,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'},d);el('rect',{width:9,height:9,fill:'#232127'},sch);el('rect',{width:4,height:9,fill:'#6b6670'},sch);
  const g=el('g',{},svg);
  for(const id in ZONEN)eb[id]=el('path',{d:GEO.d[id].p,class:'bz zone','data-geh':'zone/'+id},g);
  for(const b of BZ)eb[b]=el('path',{d:GEO.d[b].p,class:'bz','data-geh':'bezirk/'+b},g);
  // Jeder Bezirk bekommt innen an der Grenze eine Linie in seiner Farbe, außen steht die schwarze Tuschekante
  for(const id of [...Object.keys(ZONEN),...BZ]){el('path',{d:GEO.d[id].p},el('clipPath',{id:'in-'+id},d));const n=eb['n-'+id]=el('g',{class:id in ZONEN?'roehre eigen':'roehre','clip-path':`url(#in-${id})`},g);el('path',{d:GEO.d[id].p},n)}
  el('path',{d:NETZ.wasser,class:'was'},g);
  // Schienennetz: oberirdisch als Gleis, im Tunnel gestrichelt, stillgelegte Strecken fast unsichtbar
  // in Kacheln, damit der Browser nur die sichtbaren Stücke zeichnet
  const gl=[{},{},{}],lege=(k,P)=>{for(let i=0;i+3<P.length;){let d='M'+P[i]+' '+P[i+1],l=0;const c=(P[i]/40|0)+'/'+(P[i+1]/40|0);while(i+3<P.length&&l<20){l+=Math.hypot(P[i+2]-P[i],P[i+3]-P[i+1]);i+=2;d+='L'+P[i]+' '+P[i+1]}gl[k][c]=(gl[k][c]||'')+d}};
  for(const l of BAHN.linien)for(const w of l[3])for(const [t,P] of w)lege(t,P);for(const w of BAHN.still)for(const [,P] of w)lege(2,P);
  eb.bahn=el('g',{class:'bahnnetz'},g);for(const [k,c] of[[2,'gl still'],[1,'gl tunnel'],[0,'gl damm'],[0,'gl']]){const q=el('g',{class:c},eb.bahn);for(const z in gl[k])el('path',{d:gl[k][z]},q)}
  const hp=BAHN.st.map(s=>`M${s[1]} ${s[2]}h.01`).join('');for(const k of['h1','h0'])el('path',{d:hp,class:'halt '+k},eb.bahn);
  // Orte als Lichter: ein Pfad je Art, jeder Punkt ein Strich ohne Länge
  eb.orte=el('g',{class:'ortslichter'},g);bauLichter();
  for(const [k,F] of[['magie',['#e6ffe9','#b4f5c6','#6fd69a','#3f9b74']],['spuk',['#f6e6ff','#dcb4ff','#a56fe0','#5b3f9b']]]){const v=el('radialGradient',{id:'aura-'+k},d);[[0,.95],[.12,.6],[.45,.22],[1,0]].forEach(([o,t],n)=>el('stop',{offset:o,'stop-color':F[n],'stop-opacity':t},v))}
  eb.astral=el('g',{class:'astral'},g);for(const k in ASTRAL)ASTRAL[k].forEach((nr,i)=>{const o=ORT.find(o=>o.nr===nr),q=el('g',{class:'aura '+k,'data-geh':'ort/'+o.id},eb.astral);setz(q,o.x,o.y);el('circle',{r:46,class:'hof',style:`animation-delay:${-i*1.3}s`},q);el('circle',{r:2.6,class:'kern'},q);el('text',{y:-12},q).textContent=o.n.replace(/ \(.*/,'')});
  eb.an=el('g',{},g);eb.an2=el('g',{},g);
  for(const n of['bn','hst','pt','txt','wahl','deut','funk'])eb[n]=el('g',{class:'e-'+n},svg);
}
function bauLichter(){eb.orte.textContent='';for(const k in KAT){const d=ORT.filter(o=>o.kat===k).map(o=>`M${o.x} ${o.y}h.01`).join('');for(const s of['l2','l1','l0'])el('path',{d,class:'ol '+s,'data-k':k,style:`--c:${SYMBOLE[k][0]}`},eb.orte)}}
function setzSicht(x,y,z){ // z = Karteneinheiten je Pixel, x und y = Mitte
  const m=mass();z=klemm(z,ZMIN,zmax(m));
  const w=m.w*z,h=m.h*z,luft=eng(m)?60*z:46*z;x=w>=GEO.w?klemm(x,GEO.w/2-luft,GEO.w/2+luft):klemm(x,w/2-40,GEO.w-w/2+40);y=h>=GEO.h?klemm(y,GEO.h/2-luft,GEO.h/2+luft):klemm(y,h/2-40,GEO.h-h/2+40);
  sicht={x:x-w/2,y:y-h/2,w,h,z,cx:x,cy:y};
  svg.setAttribute('viewBox',`${sicht.x} ${sicht.y} ${w} ${h}`);svg.style.setProperty('--z',z);svg.style.setProperty('--f',(.04+.15*Math.min(1,Math.sqrt(z/.6))).toFixed(3));svg.classList.toggle('nah',z<.42);svg.classList.toggle('fern',z>2.2);svg.classList.toggle('ueberblick',ueberblick());
  zuegeWeg();if(!lichtTakt)lichtTakt=requestAnimationFrame(schiebe);
  if(!takt)takt=requestAnimationFrame(()=>{takt=0;KARTE.beiSicht?.();if(druckt)spaeter=true;else{punkte();beschriften()}});
}
// Die Lichter liegen als Bild unter der Karte, rundum etwas größer als der Ausschnitt. In Bewegung wird das Bild nur mitgeschoben und selten neu gemalt, im Stillstand scharf.
let lichtTakt=0, lichtRuhe=0, minuten=0, lbild=null, gemalt=0, geschoben=0;const LRAND=90;
function leuchte(){cancelAnimationFrame(lichtTakt);lichtTakt=0;clearTimeout(lichtRuhe);if(!LICHT.da)return;const s=!!flug||druckt||svg.classList.contains('zieht'),{x,y,w,h,z}=sicht,u=LRAND*z,c=$('licht');
  LICHT.male(c,{x:x-u,y:y-u,w:w+2*u,h:h+2*u,z},{astral:V.ebene==='astral',zeit:minuten,schnell:s});c.style.transform='';lbild=sicht;gemalt=performance.now();if(s)lichtRuhe=setTimeout(leuchte,140)}
function schiebe(){lichtTakt=0;if(!lbild)return leuchte();const t=performance.now();if(t-geschoben>150)gemalt=t;geschoben=t;const s=sicht,k=lbild.z/s.z,dx=(lbild.x-s.x)/s.z,dy=(lbild.y-s.y)/s.z,r=LRAND*k,B=s.w/s.z,H=s.h/s.z;
  if(lbild.w/lbild.z!==B||k>1.8||k<.6||t-gemalt>300||dx>r||dy>r||dx+B*k+r<B||dy+H*k+r<H)return leuchte();
  $('licht').style.transform=`translate(${dx}px,${dy}px) scale(${k})`;clearTimeout(lichtRuhe);lichtRuhe=setTimeout(leuchte,110)}
// Züge fahren als kleine Lichterketten auf den festen Strecken der M-Bahn. Im Tunnel sind sie nicht zu sehen. Jeder Zug bewegt nur ein kleines Element, die Karte wird dafür nicht neu gemalt.
const zuege=new Set(), STRECKEN=BAHN.linien.flatMap(([nr,,f,W])=>W.map(w=>{const P=[];for(const [t,L] of w)for(let i=P.length?2:0;i<L.length;i+=2)P.push([L[i],L[i+1],t]);return{nr,f,P}}));
const zuegeWeg=()=>{for(const a of[...zuege])a.cancel()};
function zugfaehrt(){
  if(zuege.size>3||flug||druckt||document.hidden||ruhig.matches||V.ebene==='astral')return;const s=sicht,drin=p=>p[0]>s.x-3*s.z&&p[0]<s.x+s.w+3*s.z&&p[1]>s.y-3*s.z&&p[1]<s.y+s.h+3*s.z;
  // Stücke, die im Bild liegen: lange Kanten werden geteilt, damit auch von nahem genug Punkte da sind
  const kand=[];for(const l of STRECKEN){let T=[];const zu=()=>{if(T.length>1&&T.some(p=>!p[2])){const w=T.reduce((a,p,i)=>i?a+Math.hypot(p[0]-T[i-1][0],p[1]-T[i-1][1]):0,0)/s.z;if(w>90)kand.push({l,T,w})}T=[]};
    for(let i=0;i<l.P.length;i++){const p=l.P[i];if(i){const a=l.P[i-1],n=Math.min(60,Math.ceil(Math.hypot(p[0]-a[0],p[1]-a[1])/s.z/60));for(let k=1;k<n;k++){const q=[a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n,p[2]];drin(q)?T.push(q):zu()}}drin(p)?T.push(p):zu()}zu()}
  if(!kand.length)return;const k=kand[Math.floor(Math.random()*kand.length)],T=k.T.slice();if(Math.random()<.5)T.reverse();
  const wagen=klemm(1.9/s.z,6,54),dick=klemm(.1/s.z,2.2,7),e=document.createElement('div');e.className='bahnzug';e.style.cssText=`width:${wagen.toFixed(1)}px;height:${dick.toFixed(1)}px;margin:${(-dick/2).toFixed(1)}px ${(-wagen/2).toFixed(1)}px;--c:${k.l.f}`;$('zuege').append(e);
  let a=0,w0=0;const F=T.map((p,i)=>{const q=T[Math.min(i+1,T.length-1)],o=T[Math.max(0,i-1)];if(i)a+=Math.hypot(p[0]-o[0],p[1]-o[1])/s.z;let w=Math.atan2(q[1]-o[1],q[0]-o[0]);while(w-w0>Math.PI)w-=2*Math.PI;while(w-w0<-Math.PI)w+=2*Math.PI;w0=w;
    return{offset:Math.min(1,a/k.w),opacity:!i||i===T.length-1||p[2]?0:1,transform:`translate(${((p[0]-s.x)/s.z).toFixed(1)}px,${((p[1]-s.y)/s.z).toFixed(1)}px) rotate(${w.toFixed(3)}rad)`}});
  const f=e.animate(F,{duration:klemm(k.w*(s.z<.1?15:24),2500,26000)});zuege.add(f);f.onfinish=f.oncancel=()=>{zuege.delete(f);e.remove()};
}
window.KARTE={flieg:(...a)=>flieg(...a),setz:(...a)=>setzSicht(...a),zug:()=>zugfaehrt(),get sicht(){return sicht},
  // Für die Figuren im Foundry-Fenster: gewählter Ort, Ansicht und zwei Rufe, wenn sich Ausschnitt oder Seite ändern
  get ort(){const [a,id]=teile(hier());return a==='ort'?ortVon.get(id):null},get orte(){return ORT},get leit(){return leit()},beiSicht:null,beiSeite:null,
  // Für eigene Orte und Notizen: welche Seite offen ist, und die Orte, die zur Karte dazukommen
  get seite(){return V.q?null:hier()},get teil(){return teilVon},get datum(){return S.datum},geh:k=>geh(k),gibt:k=>gueltig(k),name:k=>name(k),text:t=>tx(t),arten:KAT,eigene:L=>eigeneOrte(L),neu:()=>zeichne(),belegt:null,beschrifte:()=>beschriften()}; // belegt: Flächen, die Namen auf der Karte freihalten
// Eigene Orte der Spielleitung treten an die Stelle der bisherigen eigenen. Danach stehen sie wie alle anderen auf der Karte, in den Listen und in der Suche.
function eigeneOrte(L){
  const weg=(A,f)=>{for(let i=A.length;i--;)if(f(A[i]))A.splice(i,1)};
  weg(ORT,o=>{if(o.eigen)ortVon.delete(o.id);return o.eigen});weg(NAMEN,e=>e.eigen);weg(TEXTE,t=>t[3]);
  for(const e of L){const o={...e,nr:e.id,eigen:true,kat:hat(KAT,e.kat)?e.kat:'sonst'},k='ort/'+o.id;ORT.push(o);ortVon.set(o.id,o);NAMEN.push({...eintrag([k,o.n,artUndGebiet(o),SUCHWORT[o.kat]+' eigener Ort']),eigen:true});if(o.t)TEXTE.push([k,o.t,false,true]);if(o.g)TEXTE.push([k,o.g,true,true])}
  normTexte=netz=null;bauLichter();stufe=null;filter();lichterAn();punkte();zeichne();
}
const halt=()=>{cancelAnimationFrame(flug);flug=0;ziel=rad=null};
const ruhig=matchMedia('(prefers-reduced-motion:reduce)'); // wer weniger Bewegung will, bekommt keine
function flieg(x,y,z){
  halt();const m=mass();z=klemm(z,ZMIN,zmax(m));const a={...sicht};
  if(ruhig.matches)return setzSicht(x,y,z);
  ziel={cx:x,cy:y,z};const t0=performance.now(),dauer=klemm(300+90*Math.abs(Math.log2(z/a.z))+Math.hypot(x-a.cx,y-a.cy)/Math.max(z,a.z)*.12,320,800),los=t=>{const u=klemm((t-t0)/dauer,0,1),s=u*u*(3-2*u),zz=a.z*(z/a.z)**s,q=Math.abs(z-a.z)<1e-6?s:(zz-a.z)/(z-a.z);setzSicht(a.cx+(x-a.cx)*q,a.cy+(y-a.cy)*q,zz);if(u<1)flug=requestAnimationFrame(los);else halt()};
  flug=requestAnimationFrame(los);
}
const ganz=()=>flieg(GEO.w/2,GEO.h/2-(eng(mass())?0:26*zmax(mass())),99);
function rahmen(x0,y0,x1,y1,rand=60){const m=mass();return[(x0+x1)/2,(y0+y1)/2,Math.max((x1-x0)/Math.max(60,m.w-2*rand),(y1-y0)/Math.max(60,m.h-2*rand),ZMIN)]}
function zoome(f,px,py){const m=mass();px??=m.l+m.w/2;py??=m.t+m.h/2;const u=sicht.x+(px-m.l)*sicht.z,v=sicht.y+(py-m.t)*sicht.z,a=sicht.z,z=klemm(a*f,ZMIN,zmax(m));setzSicht(u+(sicht.cx-u)*z/a,v+(sicht.cy-v)*z/a,z)}
// Das Mausrad gibt nur ein Ziel vor, die Karte gleitet dorthin
function radZoom(f,px,py){
  if(ruhig.matches){halt();return zoome(f,px,py)}
  if(!rad){halt();rad={z:sicht.z,t:performance.now()};
    const los=t=>{const w=rad.z/sicht.z,dt=klemm(t-rad.t,1,50);rad.t=t;if(Math.abs(Math.log(w))<.004){zoome(w,rad.x,rad.y);halt();return}zoome(w**(1-Math.exp(-dt/65)),rad.x,rad.y);leuchte();flug=requestAnimationFrame(los)};
    flug=requestAnimationFrame(los)}
  rad.z=klemm(rad.z*f,ZMIN,zmax(mass()));rad.x=px;rad.y=py;
}
// Nach dem Loslassen rollt die Karte kurz aus
function ausrollen(vx,vy){
  if(ruhig.matches||Math.hypot(vx,vy)<.15)return;halt();let t0=performance.now();
  const los=t=>{const dt=klemm(t-t0,1,50);t0=t;setzSicht(sicht.cx-vx*dt*sicht.z,sicht.cy-vy*dt*sicht.z,sicht.z);const b=Math.exp(-dt/170);vx*=b;vy*=b;if(Math.hypot(vx,vy)>.03)flug=requestAnimationFrame(los);else halt()};
  flug=requestAnimationFrame(los);
}
const kasten={};
// Welche Bezirke und Orte gehören zu einer Seite? Leute stehen in ihrem Bezirk, Mächte dort, wo sie stark sind.
const kartenZiel=k=>{const [a,id]=teile(k);return a==='person'&&personVon.get(id).b?'bezirk/'+personVon.get(id).b:['ort','bezirk','zone'].includes(a)?k:null};
const gebieteVon=k=>{const [a,id]=teile(k),z=kartenZiel(k);if(a==='macht'){const L=BZ.filter(b=>BEZIRKE[b].m[id]),m=Math.max(0,...L.map(b=>BEZIRKE[b].m[id]));return L.filter(b=>BEZIRKE[b].m[id]>=Math.min(5,m))}return z&&!z.startsWith('ort/')?[teile(z)[1]]:[]};
function zeigGanz(k){ // auf Knopfdruck, auch wenn das Ziel schon halb zu sehen ist
  const [a,id]=teile(kartenZiel(k)||k);
  if(a==='ort'){const o=ortVon.get(id);flieg(o.x,o.y,Math.min(sicht.z,o.geb==='mitte'||o.geb==='renrakusan'?.09:.22))}
  else{const r=gebieteVon(k).map(b=>kasten[b]);if(r.length)flieg(...rahmen(Math.min(...r.map(b=>b.x)),Math.min(...r.map(b=>b.y)),Math.max(...r.map(b=>b.x+b.width)),Math.max(...r.map(b=>b.y+b.height)),40))}
}
function zeigAufKarte(k){
  if(k.startsWith('person/')){const g=gebieteVon(k)[0],r=kasten[g];if(r&&(r.x>sicht.x+sicht.w||r.x+r.width<sicht.x||r.y>sicht.y+sicht.h||r.y+r.height<sicht.y))zeigGanz(k);return}
  const [a,id]=teile(k);
  if(a==='bezirk'||a==='zone'){const r=kasten[id],f=rahmen(r.x,r.y,r.x+r.width,r.y+r.height,40);if(sicht.z>f[2]*1.25||sicht.z<f[2]*.3||!imBild(...GEO.d[id].c))flieg(...f)}
  else if(a==='ort'){const o=ortVon.get(id),z=o.geb==='mitte'||o.geb==='renrakusan'?.09:.22;if(sicht.z>z*1.6||!imBild(o.x,o.y))flieg(o.x,o.y,Math.min(sicht.z,z))}
}
const imBild=(x,y)=>x>sicht.x+sicht.w*.12&&x<sicht.x+sicht.w*.88&&y>sicht.y+sicht.h*.15&&y<sicht.y+sicht.h*.85;
const sichtbar=()=>ORT.filter(o=>!V.aus.has(o.kat));
// Nahe beieinander liegende Orte werden zu einem Haufen mit Zahl. Neu gerechnet wird nur, wenn sich die Zoomstufe ändert.
function haeufen(){
  const s=Math.round(Math.log2(sicht.z)*2)/2;if(s===stufe)return false;stufe=s;
  const z=2**s,r=(z>.7?44:z>.35?34:z>.02?26:16)*z,L=sichtbar(),frei=new Set(L);haufen=[];
  for(const o of L){if(!frei.has(o))continue;frei.delete(o);const h=[o];for(const p of frei)if(Math.hypot(p.x-o.x,p.y-o.y)<r){h.push(p);frei.delete(p)}
    haufen.push({o:h,x:h.reduce((s,p)=>s+p.x,0)/h.length,y:h.reduce((s,p)=>s+p.y,0)/h.length})}
  return true;
}
const umrande=(wo,L)=>{wo.textContent='';for(const s of['u3','u2','u1','u0'])for(const b of L)el('path',{d:GEO.d[b].p,class:'um '+s},wo)};
// Wird etwas ausgewählt, schlägt kurz Strom über: am Bezirk entlang der Grenze, am Ort rund um das Schild
let funken=0, unterStrom='';
const zacken=(P,s)=>P.map(([x,y],i)=>`${i&&!P[i].neu?'L':'M'}${(x+(Math.random()-.5)*s).toFixed(2)} ${(y+(Math.random()-.5)*s).toFixed(2)}`).join('');
function blitz(k){
  clearInterval(funken);eb.funk.textContent='';if(k===unterStrom)return;unterStrom=k;if(ruhig.matches||V.q)return;
  const [a,id]=teile(k),G=a==='ort'?[]:gebieteVon(k);if(a!=='ort'&&(!G.length||G.length>3))return;let n=0;
  const L=G.map(g=>{const p=eb[g],l=p.getTotalLength(),N=Math.min(170,Math.ceil(l/3)),Q=[];for(let i=0;i<=N;i++){const q=p.getPointAtLength(l*i/N),v=[q.x,q.y];v.neu=i&&Math.hypot(q.x-Q[i-1][0],q.y-Q[i-1][1])>l/N*1.5;Q.push(v)}return Q});
  const los=()=>{eb.funk.textContent='';if(n++>8){clearInterval(funken);return}if(n===4||n===6)return; // zwei Aussetzer
    const z=sicht.z;let d='';
    if(a==='ort'){const o=ortVon.get(id);for(let i=0;i<5;i++){const w=Math.random()*6.283,P=[];for(let j=0;j<6;j++)P.push([o.x+Math.cos(w+j*.09)*(20+j*7)*z,o.y+Math.sin(w+j*.09)*(20+j*7)*z]);d+=zacken(P,9*z)}}
    else for(const Q of L){const v=Math.floor(Math.random()*Q.length*.5);d+=zacken(Q.slice(v,v+Math.ceil(Q.length*.5)),13*z)}
    for(const s of['f1','f0'])el('path',{d,class:'funke '+s},eb.funk)};
  los();funken=setInterval(los,60);
}
function setz(g,x,y){g.setAttribute('style',`--x:${x};--y:${y}`)}
const ueberblick=()=>sicht.z>.62;
function lichterAn(){for(const p of eb.orte.children)p.style.display=V.aus.has(p.dataset.k)?'none':'';eb.orte.classList.toggle('gefiltert',V.aus.size>0)}
function marke(o,p,gross){
  const [f]=SYMBOLE[o.kat],g=el('g',{class:(gross?'mk an':'mk')+(o.eigen?' eigen':'')+(o.verborgen?' verborgen':''),'data-geh':'ort/'+o.id},p),r=gross?17:11;setz(g,o.x,o.y);
  el('circle',{r:Math.max(r,15),class:'griff'},g);el('rect',{x:-r,y:-r,width:2*r,height:2*r,style:o.eigen?`--c:${f}`:`fill:${misch(f,'#4a4038',.2)}`},g);el('use',{href:'#s-'+o.kat,x:-r*.58,y:-r*.58,width:r*1.16,height:r*1.16},g);return g}
function punkte(){
  if(!haeufen())return;eb.pt.textContent='';
  haufen.forEach((h,i)=>{if(h.o.length===1){marke(h.o[0],eb.pt);return}
    const g=el('g',{class:'hf','data-hf':i},eb.pt),n=h.o.length;setz(g,h.x,h.y);const w=n>99?17:n>29?15:n>9?13:11;el('circle',{r:w+3,class:'griff'},g);el('rect',{x:-w,y:-w*.86,width:2*w,height:1.72*w},g);el('text',{y:4.5},g).textContent=n});
}
function wahl(){
  const [a,id]=teile(hier());eb.wahl.textContent='';
  if(V.q){for(const e of fund.filter(e=>e.k.startsWith('ort/')).slice(0,40))marke(ortVon.get(teile(e.k)[1]),eb.wahl).classList.add('fund');return}
  if(a!=='ort')return;const o=ortVon.get(id);
  const g=marke(o,eb.wahl,true);el('text',{y:-24,class:'wn'},g).textContent=o.n;
}
// Zeigt die Maus in der Tafel auf einen Namen, leuchtet er auf der Karte auf
let gezeigt=null;
function deute(k){
  if(k===gezeigt)return;gezeigt=k;eb.deut.textContent='';eb.an2.textContent='';if(!k)return;
  if(k.startsWith('ort/')){const o=ortVon.get(teile(k)[1]),g=el('g',{class:'zeiger'},eb.deut);setz(g,o.x,o.y);el('path',{d:'M-22-12V-22H-12M12-22H22V-12M22 12V22H12M-12 22H-22V12'},g);el('text',{y:-28,class:'wn'},g).textContent=o.n}
  else umrande(eb.an2,gebieteVon(k));
}
const STELLEN=[0,7,-7,14,-14,20,-20,26,-26,38,-38,50,-50].flatMap(y=>[0,10,-10,20,-20,30,-30,40,-40,60,-60].map(x=>[x,y])).sort((a,b)=>Math.abs(a[0])*.7+Math.abs(a[1])-Math.abs(b[0])*.7-Math.abs(b[1]));
// Kürzer beschriftet wird nur in der Übersicht
const KURZ={charlottenburg:'Chawi',tempelhof:'Tempelhof',siemensstadt:'Siemensstadt',schoenwalde:'Schönwalde',strausberg:'Strausberg',tegel:'Tegel'}, groesse={};
function beschriften(){const H0=ueberblick()?[]:haufen;
  const z=sicht.z,box=[],frei=(x,y,w,h)=>{const a=[x-w/2,y-h/2,x+w/2,y+h/2];if(box.some(b=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]))return false;box.push(a);return true};
  eb.bn.textContent=eb.txt.textContent=eb.hst.textContent='';const [a,id]=teile(hier());box.push(...KARTE.belegt?.(z)??[]);
  if(z>1){const r=$('farben').getBoundingClientRect(),s=svg.getBoundingClientRect(),X=v=>sicht.x+(v-s.left)*z,Y=v=>sicht.y+(v-s.top)*z;box.push([X(r.left),Y(r.top),X(r.right),Y(r.bottom)])} // in der Gesamtansicht liegt die Legende über dem Südwesten
  if(z>.16){
    const P=svg.createSVGPoint(), setze=folge=>{const belegt=[...box], L=[], fehlt=[];for(const b of folge){
      const G=BEZIRKE[b],[x,y]=GEO.d[b].c,n=!G?ZONEN[b][0]:z>.5?KURZ[b]||BEZIRKE[b].n:BEZIRKE[b].n,sub=z>2.2?'':V.ebene==='si'?BEZIRKE[G?b:ZU[b]]?.si:V.ebene==='macht'&&G?MAECHTE[chef(b)]?.n:'';
      const w=Math.max(n.length*(z>2.2?7:9.3),(sub||'').length*6.6)*z+4*z,h=(sub?36:z>2.2?15:20)*z;
      // Freie Stelle im Bezirk suchen, notfalls die mit der kleinsten Überdeckung durch einen Haufen
      let best=null,wenig=1e9;for(const [dx,dy] of STELLEN){const X=x+dx*z,Y=y+dy*z;if(belegt.some(q=>X-w/2<q[2]&&X+w/2>q[0]&&Y-h/2<q[3]&&Y+h/2>q[1]))continue;
        let u=0;for(const H of H0){const R=(H.o.length>29?18:H.o.length>9?15:12.5)*z;u+=Math.max(0,Math.min(X+w/2,H.x+R)-Math.max(X-w/2,H.x-R))*Math.max(0,Math.min(Y+h/2,H.y+R)-Math.max(Y-h/2,H.y-R))}
        if(u>=wenig)continue;P.x=X;P.y=Y;if((dx||dy)&&!eb[b].isPointInFill(P))continue;best=[X,Y];wenig=u;if(!u)break}
      if(!best||wenig>w*h*.3){fehlt.push(b);continue}const [X,Y]=best;belegt.push([X-w/2,Y-h/2,X+w/2,Y+h/2]);L.push({b,n,sub,X,Y})}return{belegt,L,fehlt}};
    // Der gewählte Bezirk kommt zuerst dran, dann die kleinen. Findet einer keinen Platz, darf er beim nächsten Versuch vor.
    let folge=[...BZ,...z<1?Object.keys(ZONEN):[]].sort((x,y)=>(y===id)-(x===id)||groesse[x]-groesse[y]),gut=null;
    for(let i=0;i<12&&gut?.fehlt.length!==0;i++){const r=setze(folge);if(!gut||r.fehlt.length<gut.fehlt.length)gut=r;folge=[...r.fehlt,...folge.filter(b=>!r.fehlt.includes(b))]}
    box.push(...gut.belegt.slice(box.length));
    for(const {b,n,sub,X,Y} of gut.L){const g=el('g',{class:'sch','data-geh':(b in ZONEN?'zone/':'bezirk/')+b},eb.bn);setz(g,X,Y);el('text',{y:sub?-2:6,class:'bn'},g).textContent=n;if(sub)el('text',{y:14,class:'bs'},g).textContent=sub}}
  if(z<.42){
    for(const h of H0)box.push([h.x-13*z,h.y-13*z,h.x+13*z,h.y+13*z]);
    for(const h of H0){const o=h.o[0];if(h.o.length>1||(a==='ort'&&o.id===id)||o.x<sicht.x||o.x>sicht.x+sicht.w||o.y<sicht.y||o.y>sicht.y+sicht.h)continue;
      const w=(o.n.length*6.6+6)*z;for(const s of[1,-1])if(frei(o.x+s*(15*z+w/2),o.y,w,17*z)){const g=el('g',{class:'sch','data-geh':'ort/'+o.id},eb.txt);setz(g,o.x,o.y);el('text',{x:s*15,y:5,class:s>0?'pn':'pn li'},g).textContent=o.n;break}}}
  if(z<.15)for(const [n,x,y,l] of BAHN.st){if(!l||x<sicht.x||x>sicht.x+sicht.w||y<sicht.y||y>sicht.y+sicht.h)continue;const w=(Math.max(n.length*6.2,l.length*6)+8)*z;for(const [s,dy] of[[1,0],[-1,0],[1,18],[-1,18]])if(frei(x+s*(9*z+w/2),y+dy*z,w,26*z)){const g=el('g',{class:'sch hn'},eb.hst);setz(g,x,y);if(n)el('text',{x:s*9,y:dy+1,class:s>0?'pn':'pn li'},g).textContent=n;el('text',{x:s*9,y:dy+(n?13:5),class:s>0?'hl':'hl li'},g).textContent=l;break}}
}
const misch=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),x=p(a),y=p(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const STUFEN=['AAA','AA','A','B','C','D','E','Z'], siWert=b=>{const l=BEZIRKE[b].si.split(' bis ').map(s=>STUFEN.indexOf(s));return l.reduce((a,c)=>a+c,0)/l.length}, siFarbe=w=>w<3.5?misch('#4fa59a','#d6a532',w/3.5):misch('#d6a532','#b3202f',(w-3.5)/3.5);
const inDem=g=>g in ZONEN?'im':'in';
const LAGE={jewuehl:'Industrieviertel zwischen Spandau und Siemensstadt',westhafen:'Hafen in Mitte, Ortsteil Moabit'}, ZU={jewuehl:'siemensstadt',westhafen:'mitte'}; // Gebiete der offiziellen Karte, keine eigenen Bezirke (Berlin 2080, S. 49, 107 und 116)
const LACK={konzern:'#d9902a',norm:'#c4298f',alternativ:'#6f7f8c'}, stFarbe=s=>LACK[s];
function faerben(){
  const an=gebieteVon(hier());
  for(const b of BZ){const c=chef(b),f=V.ebene==='astral'?'#56615c':V.ebene==='status'?stFarbe(BEZIRKE[b].s):V.ebene==='macht'?misch(misch('#2a272b',MAECHTE[c]?.f||'#777777',.45+.055*BEZIRKE[b].m[c]),'#ffffff',.12):siFarbe(siWert(b));
    eb[b].style.fill=f;eb['n-'+b].style.stroke=f}
  for(const g in ZONEN)eb[g].style.fill=V.ebene==='si'&&ZU[g]?siFarbe(siWert(ZU[g])):''; // für die Sicherheit zählt der Bezirk, in dem das Gebiet liegt
  umrande(eb.an,V.q?[]:an);if(!V.q)blitz(hier());
  for(const g of[...BZ,...Object.keys(ZONEN)])eb[g].classList.toggle('an',!V.q&&an.includes(g));
  const kurz=svg.clientWidth<500, NAME={konzern:'Konzernbezirk',norm:'Normbezirk',alternativ:'Alternativbezirk'};
  const f=(c,t)=>`<span><i style="--c:${c}"></i>${t}</span>`, zone=`<span><i class="eigen"></i>${Object.values(ZONEN).map(z=>z[0]).join(' und ')}</span>`;
  $('key').innerHTML=V.ebene==='status'?Object.keys(STATUS).map(s=>f(stFarbe(s),NAME[s])).join('')+zone:V.ebene==='astral'?f('#a8f0c0','Magie')+f('#c79bff','Spuk oder Belastung'):V.ebene==='si'?STUFEN.map((s,i)=>f(siFarbe(i),s)).join(''):'<span>Stärkste Macht je Bezirk, Einfluss geschätzt</span>';
  document.querySelectorAll('[data-tu=ebene]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===V.ebene));
  document.documentElement.dataset.ebene=V.ebene;lichterAn();leuchte();wahl();beschriften();
}
function filter(){
  const n={},alle=!V.aus.size,keine=V.aus.size===Object.keys(KAT).length;for(const o of ORT)n[o.kat]=(n[o.kat]||0)+1;
  $('kats').innerHTML=`<button data-tu="katalle" aria-pressed="${alle}" title="${alle?'Alle Orte ausblenden':'Alle Orte zeigen'}">Alle</button>`+Object.keys(KAT).map(k=>`<button data-tu="kat" data-v="${k}" style="--c:${SYMBOLE[k][0]}" aria-pressed="${!alle&&!V.aus.has(k)}" title="${KAT[k]}, ${n[k]} Orte"><svg viewBox="0 0 ${SYMBOLE[k][1]} ${SYMBOLE[k][2]}" aria-hidden="true"><use href="#s-${k}"/></svg>${KURZKAT[k]}</button>`).join('');
  $('kats').classList.toggle('keine',keine);
}
const neuFiltern=()=>{merk('sb-aus',[...V.aus]);stufe=null;const x=$('kats').scrollLeft;filter();lichterAn();$('kats').scrollLeft=x;punkte();beschriften();const [a,id]=teile(hier());if(!V.q&&(k=>k==='orte'||(a==='bezirk'&&teilVon==='orte'))(id))zeichne()};
{ // Ziehen, Zoomen, Anklicken
  // In Foundry verschiebt wie auf jeder Szene die rechte Maustaste die Karte, im Browser die linke. Finger und Stift ziehen immer
  const RECHTS=!!BRUECKE, P=new Map();let weg=0,ab=0,vor=null,spur=[],links=null,gesagt=false;
  const nachholen=()=>{druckt=false;if(spaeter){spaeter=false;punkte();beschriften()}};
  const los=e=>{if(!P.delete(e.pointerId))return;setTimeout(nachholen);if(P.size<2)ab=0;if(!P.size){svg.classList.remove('zieht');const a=spur[0],b=spur.at(-1);if(a&&e.type==='pointerup'&&weg>8&&b[0]-a[0]>15&&e.timeStamp-b[0]<60)ausrollen((b[1]-a[1])/(b[0]-a[0]),(b[2]-a[2])/(b[0]-a[0]))}};
  svg.addEventListener('pointerdown',e=>{links=RECHTS&&e.pointerType==='mouse'&&!e.button?[e.clientX,e.clientY]:null;if(links)weg=0;if(links||e.button!==(RECHTS&&e.pointerType==='mouse'?2:0))return;halt();spur=[];druckt=true;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)weg=0;svg.classList.add('zieht')});
  addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a){if(links&&e.pointerType==='mouse'){if(!e.buttons)links=null;else if((weg=Math.max(weg,Math.hypot(e.clientX-links[0],e.clientY-links[1])))>40&&!gesagt){gesagt=true;hinweis('Verschieben geht wie auf jeder Szene mit gedrückter rechter Maustaste.')}}if(e.pointerType==='mouse')tip(e);return}if(e.pointerType==='mouse'&&!e.buttons){los(e);return}
    const dx=e.clientX-a[0],dy=e.clientY-a[1];weg+=Math.abs(dx)+Math.abs(dy);if(druckt&&weg>4)nachholen();$('tip').hidden=true;
    if(P.size===1){const t=e.timeStamp;spur.push([t,e.clientX,e.clientY]);while(t-spur[0][0]>90)spur.shift()}else spur=[];
    if(P.size===1&&weg>4)setzSicht(sicht.cx-dx*sicht.z,sicht.cy-dy*sicht.z,sicht.z);P.set(e.pointerId,[e.clientX,e.clientY]);
    if(P.size===2){const [p,q]=[...P.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(ab&&d)zoome(ab/d,(p[0]+q[0])/2,(p[1]+q[1])/2);ab=d}});
  addEventListener('pointerup',los);addEventListener('pointercancel',los);
  if(RECHTS)for(const x of[$('karte'),$('plan-b').parentNode])x.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,a'))e.preventDefault()});
  svg.addEventListener('wheel',e=>{e.preventDefault();$('tip').hidden=true;radZoom(Math.exp(klemm(e.deltaY*(e.deltaMode?30:1)*(e.ctrlKey?5:1),-120,120)*.0022),e.clientX,e.clientY)},{passive:false});
  svg.addEventListener('dblclick',e=>{if(!vor||vor.auf)return;const m=mass(),f=[vor.x+(e.clientX-m.l)*vor.z,vor.y+(e.clientY-m.t)*vor.z];flieg(f[0]+(vor.cx-f[0])/2,f[1]+(vor.cy-f[1])/2,vor.z/2)});
  svg.addEventListener('click',e=>{if(weg>8||e.detail>1)return;$('tip').hidden=true;vor={...sicht,auf:e.target.closest('.mk,.hf')};
    const h=e.target.closest('[data-hf]'),t=e.target.closest('[data-geh]');
    if(h){const o=haufen[h.dataset.hf].o,xs=o.map(p=>p.x),ys=o.map(p=>p.y),f=rahmen(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),70);
      if(sicht.z<=ZMIN*1.3||Math.max(...xs)-Math.min(...xs)+Math.max(...ys)-Math.min(...ys)<.3)geh('gruppe/'+o.map(p=>p.id).join(','));else flieg(f[0],f[1],Math.min(f[2],sicht.z*.6))}
    else if(t)geh(t.dataset.geh,{karte:!t.closest('.mk')})});
  svg.addEventListener('keydown',e=>{const s=80*sicht.z,t={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];
    if(t){e.preventDefault();halt();setzSicht(sicht.cx+t[0],sicht.cy+t[1],sicht.z)}else if(e.key==='+')zoome(.7);else if(e.key==='-')zoome(1.4);else if(e.key==='0')ganz()});
  function tip(e){
    const T=$('tip'),h=e.target.closest?.('#svg [data-hf]'),t=!h&&e.target.closest?.('#svg [data-geh]');if(!h&&!t){T.hidden=true;return}
    if(h){const o=haufen[h.dataset.hf]?.o;if(!o){T.hidden=true;return}T.innerHTML=`<b>${o.length} Orte</b>${o.slice(0,6).map(p=>esc(p.n)).join('<br>')}${o.length>6?`<br>und ${o.length-6} weitere`:''}`}
    else if(!t.dataset.geh.startsWith('ort/')){const g=teile(t.dataset.geh)[1],n=sichtbar().filter(o=>o.geb===g).length;T.innerHTML=`<b>${esc(name(t.dataset.geh))}</b>${n?n+(n>1?' Orte':' Ort'):''}`}
    else{const o=ortVon.get(t.dataset.geh.slice(4));T.innerHTML=`${daumen('ort/'+o.nr)}<b>${esc(o.n)}</b>${KAT[o.kat]}${o.eigen?'<br>'+EIGEN(o):''}`}
    T.hidden=false;const r=$('karte').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    T.style.left=(x+T.offsetWidth+24>r.width?x-T.offsetWidth-14:x+14)+'px';T.style.top=klemm(y+14,4,r.height-T.offsetHeight-4)+'px';
  }
  svg.addEventListener('pointerleave',()=>{$('tip').hidden=true});
}

/* ---------- Texte ---------- */
const ART={off:'Offiziell',blog:'Vom Buchautor, nicht kanonisch',real:'Reales Vorbild',wiki:'Fan-Wiki, nicht offiziell'};
const link=(k,t,c='')=>`<a href="${esc(adresse(k))}" data-geh="${esc(k)}"${c?` class="${c}"`:''}>${t}</a>`;
let seite='', schon=new Set(); // Jedes Ziel wird je Seite nur einmal verlinkt
const tx=t=>verweise(t,seite,schon).map(s=>typeof s==='string'?esc(s):link(`${s.a}/${s.id}`,esc(s.t))).join('');
const geheim=(t,art='')=>t&&leit()?`<div class="geheim"><b>Nur für die Leitung${art}</b><p>${tx(t)}</p></div>`:'';
const beleg=(q,s)=>{const [n,a,u]=QUELLEN[q],t=(q==='buch'?'Quellenbuch':esc(n))+(s?`, S. ${esc(s)}`:'');return a==='real'?'':`<cite>${u?`<a href="${u}" target="_blank" rel="noopener">${t}</a>`:t}</cite>`};
const marke2=(k,t)=>`<p class="marke ${k}">${t}</p>`, spielNamen={'Gerücht, erfunden':'Gerücht','Eindruck, erfunden':'Eindruck','Spielidee, erfunden':'','Erfunden':'Man erzählt sich'}, erfunden=(t,was='Erfunden')=>{if(!t)return'';
  if(!leit()){was=spielNamen[was]??was;if(!was)return''}
  return`<div class="forum"><p>${tx(t)}</p><p class="wer">${was}</p></div>`};
function belege(I){let art='';return I.map(([q,t,g,s])=>{const a=QUELLEN[q][1],kopf=a===art?'':marke2(a==='off'?'off':'quelle',ART[a]);art=a;return`${kopf}<p>${tx(t)} ${beleg(q,s)}</p>${geheim(g)}`}).join('')}
const wiki=t=>t?marke2('quelle','Nicht offiziell, nach Fan-Wiki und Autoren-Blog')+`<p>${tx(t)}</p>`:'';
const bezirkZu=p=>p.b&&!p.r.includes(BEZIRKE[p.b].n.replace(/^(Aztech-|\S+ )/,''))?BEZIRKE[p.b].n:''; // nur, wenn die Rolle ihn nicht schon nennt
// zettel zählt im Foundry-Fenster die Notizen der Runde zu einer Seite
const mitNotiz=k=>{const n=(leit()&&S.notiz[k.replace('/',':')]?1:0)+(KARTE.zettel?.(k)??0);return n?`<em>${n>1?n+' Notizen':'Notiz'}</em>`:''};
const EIGEN=o=>o.verborgen?'Eigener Ort eurer Runde, nicht offiziell, für Spieler verborgen':'Eigener Ort eurer Runde, nicht offiziell', artUndGebiet=o=>KAT[o.kat]+(o.geb?', '+gebiet(o.geb):'');
const zeile=(k,n,sub='',fund='',such)=>link(k,`${daumen(k)}${mitNotiz(k)}<b>${such?hell(n):esc(n)}</b>${sub?`<span>${such?hell(sub):esc(sub)}</span>`:''}${fund?`<small>${fund}</small>`:''}`,'zeile');
const ortZeile=(o,mitGebiet=true)=>zeile('ort/'+o.id,o.n,(mitGebiet?artUndGebiet(o):KAT[o.kat])+(o.eigen?' · '+EIGEN(o):''));
const personZeile=(p,mitBezirk=true)=>zeile('person/'+p.n,p.n,p.r+(mitBezirk&&bezirkZu(p)?' · '+bezirkZu(p):''));
const abc=(a,b)=>a.n.replace(/^[„(]/,'').localeCompare(b.n.replace(/^[„(]/,''),'de');
const klapp=(t,n,i,auf)=>`<details${auf?' open':''}><summary><b>${esc(t)}</b><span>${n}</span></summary>${i}</details>`;
const notiz=k=>leit()?`<h3><label for="notiz">Eigene Notizen</label></h3><textarea id="notiz" data-k="${esc(k)}" maxlength="${NOTIZ_MAX}" placeholder="${bereit?'Was ist hier in eurer Runde passiert?':'Notizen werden geladen'}"${nurLesen||!bereit?' readonly':''}>\n${esc(entwurf?.[0]===k?entwurf[1]:S.notiz[k]||'')}</textarea>`:'';
const balken=L=>L.map(([k,n,v,f])=>`<div class="bar">${link(k,esc(n))}<span>${v}</span><i style="--w:${v*10}%;--c:${f}"></i></div>`).join('');

/* ---------- Bilder aus den Büchern ---------- */
const abbDatei=f=>typeof BILDER==='object'?BILDER[f]:'bilder/'+f;
const abbs=k=>(ABB[k.replace('/',':')]||[]).filter(b=>b[3]!=='g'||leit());
const abbQuelle=([,t,s,,q])=>`${esc(t)} <cite>${q==='grw'?'Grundregelwerk':'Quellenbuch'}, S. ${s}</cite>`;
const abbild=(b,c='')=>`<figure class="abb ${b[3]}${c}"><button data-tu="abb" data-v="${esc(b[0])}" data-t="${esc(b[1])}" aria-label="Bild vergrößern: ${esc(b[1])}"><img src="${esc(abbDatei(b[0]))}" loading="lazy" alt="${esc(b[1])}"></button><figcaption>${abbQuelle(b)}${b[3]==='g'?' <b>Nur für die Leitung</b>':''}</figcaption></figure>`;
// Das erste Bild steht oben auf der Seite, weitere folgen unter dem Text
const bildOben=k=>{const b=abbs(k)[0];return b?abbild(b,' oben'):''};
const bildMehr=k=>{const L=abbs(k).slice(1);return L.length?`<h3>${L.length>1?'Weitere Bilder':'Noch ein Bild'}</h3><div class="abbs">${L.map(b=>abbild(b)).join('')}</div>`:''};
const daumen=k=>{const o=k.startsWith('ort/')&&ortVon.get(k.slice(4));if(o?.eigen)return o.b?`<img class="daumen b" src="${esc(o.b)}" loading="lazy" alt="">`:'';const b=abbs(k)[0];return b&&b[3]!=='k'&&b[3]!=='g'?`<img class="daumen ${b[3]}" src="${esc(abbDatei(b[0]))}" loading="lazy" alt="">`:''};

/* ---------- Wo wird was erwähnt? ---------- */
const TEXTE=alleTexte({nummern:[...new Set(ORT.map(o=>o.nr))],INFO,ORTE,BEZIRKE,ZONEN,LEUTE,MAECHTE,STADT}).map(([k,t,g])=>[k.replace(':','/'),t,g]);
let netz=null;
function erwaehnt(k){
  netz??=verweisNetz(TEXTE.map(([k,t,g])=>[k.replace('/',':'),t,g]));
  return[...(netz.get(k.replace('/',':'))||[])].filter(([,g])=>!g||leit()).map(([s])=>s.replace(':','/'));
}
const name=k=>{const [a,id]=teile(k);return a==='ort'?ortVon.get(id).n:a==='bezirk'||a==='zone'?gebiet(id):a==='macht'?MAECHTE[id].n:id};
const ARTEN={person:'Leute',ort:'Orte',macht:'Mächte',bezirk:'Bezirke',zone:'Gebiete',thema:'Stadt'};
function siehe(k,ohne=[]){
  const L=erwaehnt(k).filter(s=>!ohne.includes(s));if(!L.length)return'';
  return`<h3>Kommt auch vor bei</h3>${Object.entries(ARTEN).map(([a,t])=>{const l=L.filter(s=>teile(s)[0]===a).map(s=>({k:s,n:name(s)})).sort(abc);return l.length?`<p class="kette"><b>${t}:</b> ${l.map(s=>link(s.k,esc(s.n))).join(', ')}</p>`:''}).join('')}`;
}

const eigene=()=>Object.entries(S.notiz).map(([k,t])=>[k.replace(':','/'),t]).filter(([k])=>gueltig(k)).sort((a,b)=>name(a[0]).localeCompare(name(b[0]),'de'));

/* ---------- Seiten ---------- */
// Titel bleibt beim Lesen oben stehen, der Knopf daneben führt zurück zur Stelle auf der Karte
const kopfzeile=(k,t)=>`<div class="titel"><h2>${esc(t)}</h2>${kartenZiel(k)||gebieteVon(k).length?`<button data-tu="zeig" title="Auf der Karte zeigen" aria-label="Auf der Karte zeigen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/></svg></button>`:''}</div>`;
const orteNach=(L,mit)=>(V.aus.size?`<p class="leise">Gefiltert wie auf der Karte. <button data-tu="katalle">Alle Arten zeigen</button></p>`:'')+Object.keys(KAT).filter(k=>!V.aus.has(k)).map(k=>{const l=L.filter(o=>o.kat===k).sort(abc);return l.length?klapp(KAT[k],l.length,l.map(o=>ortZeile(o,mit)).join(''),L.length<16):''}).join('')+(L.some(o=>!V.aus.has(o.kat))?'':'<p>Hier gibt es keinen Ort dieser Art.</p>');
let teilVon='kurz';
// Ohne das private Paket kennt die Karte nur Namen, Lage und Farben
const FEHLT=NACKT?`<p class="leise">${NUR_SPIEL?'Texte und Bilder fehlen noch. Die Spielleitung muss dafür erst ihr Paket laden.':'Texte und Bilder fehlen noch. Sie kommen mit dem Paket, das du als eigene Datei bekommen hast.'}</p>${NUR_SPIEL?'':'<p><button data-tu="paket">Paket laden</button></p>'}`:'';
const LISTEN={
  bezirke(){return`${verirrt?'<p class="geheim">Diese Seite gibt es nicht. Hier ist die Startansicht.</p>':''}<h2>Bezirke</h2><p class="leise">Tippe auf die Karte oder wähle hier.</p><div class="reihe sprung"><button data-tu="ausschnitt" data-v="mitte">Zur Innenstadt</button><button data-tu="ausschnitt" data-v="dreamland">Zum Dreamland</button></div>${Object.keys(STATUS).map(s=>`<h3>${{konzern:'Konzernbezirke',norm:'Normbezirke',alternativ:'Alternative Bezirke'}[s]}</h3>`+BZ.filter(b=>BEZIRKE[b].s===s).map(b=>zeile('bezirk/'+b,BEZIRKE[b].n,`Sicherheit ${BEZIRKE[b].si}, stärkste Macht: ${MAECHTE[chef(b)]?.n}`)).join('')).join('')}<h3>Weitere Gebiete</h3>${Object.keys(ZONEN).map(z=>zeile('zone/'+z,ZONEN[z][0])).join('')}`},
  orte(){return`<h2>Orte</h2><p class="leise">${ORT.length} Punkte auf der Karte, sortiert nach Art.</p>${orteNach(ORT,true)}`},
  leute(){return`<h2>Leute</h2><p class="leise">${LEUTE.length} Personen, sortiert nach Bezirk.</p>${[...BZ,null].map(b=>{const l=LEUTE.filter(p=>p.b===b).sort(abc);return l.length?klapp(b?BEZIRKE[b].n:'Ohne festen Bezirk',l.length,l.map(p=>personZeile(p,false)).join('')):''}).join('')}`},
  maechte(){const n=k=>BZ.reduce((s,b)=>s+(BEZIRKE[b].m[k]||0),0),L=Object.keys(MAECHTE).map(k=>[k,n(k)]).sort((a,b)=>b[1]-a[1]);
    return`<h2>Mächte</h2><p class="leise">Konzerne, Syndikate, Gangs und Bündnisse. Die stärksten stehen oben, der Einfluss ist geschätzt.</p>${L.map(([k])=>{const o=BZ.filter(b=>BEZIRKE[b].m[k]>4).map(b=>BEZIRKE[b].n);return zeile('macht/'+k,MAECHTE[k].n,o.length?'Stark in '+o.join(', '):'')}).join('')}`},
  stadt(){if(NACKT)return`<h2>Stadt</h2>${FEHLT}${leit()?zeile('stadt/notizen','Eigene Notizen',`${Object.keys(S.notiz).length||'Noch keine'} vorhanden`):''}${zeile('stadt/ueber','Über diese Karte','Bedienung und Quellen')}`;
    return`<h2>Stadt</h2><p class="leise">Was für ganz Berlin gilt.</p>${STADT.map(s=>zeile('thema/'+s.n,s.n)).join('')}<h3>Nachschlagen</h3>${zeile('stadt/geschichte','Wie Berlin so wurde','Zeitleiste')}${zeile('stadt/bilder','Bilder','Porträts, Zeichen und Ansichten aus dem Quellenbuch')}${leit()?zeile('stadt/plaene','Grundrisse',`${Object.keys(PLAENE).length} offizielle Pläne`):''}${leit()?zeile('stadt/notizen','Eigene Notizen',`${Object.keys(S.notiz).length||'Noch keine'} vorhanden`):''}${zeile('stadt/ueber','Über diese Karte','Bedienung und Quellen')}${BRUECKE&&leit()?`<h3>Texte und Bilder</h3><p class="leise">Geladen ist das Paket vom ${esc(BRUECKE.paket.split('-').reverse().join('.'))}. Eine neuere Fassung ersetzt es. Hier lädst du auch die spielbaren Karten, die Datei heißt „schatten-berlin-karten.zip“. Zusatzpakete mit weiteren Karten kommen neben die schon geladenen.</p><p><button data-tu="paket">Neues Paket laden</button></p>`:''}`}
};
const TABS={bezirke:'Bezirke',orte:'Orte',leute:'Leute',maechte:'Mächte',stadt:'Stadt'};if(NACKT)delete TABS.leute;
const SEITE={
  liste:id=>LISTEN[id](),
  bezirk(b){const B=BEZIRKE[b],k='bezirk/'+b,orte=ORT.filter(o=>o.geb===b),leute=LEUTE.filter(p=>p.b===b).sort(abc),m=Object.entries(B.m).filter(([k])=>MAECHTE[k]).sort((x,y)=>y[1]-x[1]);
    const fakten=NACKT?FEHLT:`<dl class="fakt"><dt>Im Rat</dt><dd>${tx(B.v)} <cite>S. ${esc(B.vs)}</cite></dd><dt>Sicherheit</dt><dd>${esc(B.si)} <cite>S. 116, außerhalb der Anlagen</cite></dd></dl>`;
    const kopf=`${kopfzeile(k,B.n)}<p class="leise">${STATUS[B.s].n}</p>${bildOben(k)}`;
    const eindruck=()=>erfunden(B.e,'Eindruck, erfunden'), geruecht=()=>`${erfunden(B.g,'Gerücht, erfunden')}${leit()&&B.g2?`<div class="geheim"><b>Was dahintersteckt, erfunden</b><p>${tx(B.g2)}</p></div>`:''}`;
    const macht=(n=99)=>`<h3>Wer hier das Sagen hat</h3><p class="leise klein">Einfluss von 0 bis 10, geschätzt</p>${balken(m.slice(0,n).map(([k,v])=>['macht/'+k,MAECHTE[k].n,v,MAECHTE[k].f]))}`;
    const oL=()=>orteNach(orte,false), lL=()=>leute.map(p=>personZeile(p,false)).join('');
    const R=NACKT?{kurz:'Kurz',orte:`Orte ${orte.length}`}:{kurz:'Kurz',text:'Alles lesen',orte:`Orte ${orte.length}`,leute:`Leute ${leute.length}`};
    return`${kopf}<div class="unter" role="group" aria-label="Teile dieser Seite">${Object.entries(R).map(([x,t])=>`<button data-tu="teil" data-v="${x}" aria-pressed="${teilVon===x}">${t}</button>`).join('')}</div>
      ${teilVon==='kurz'?fakten+eindruck()+belege(B.o.slice(0,2))+(B.o.length>2?`<p><button data-tu="teil" data-v="text">Alle ${B.o.length} Abschnitte lesen</button></p>`:'')+macht(4)+geruecht():teilVon==='text'?belege(B.o)+wiki(B.k)+bildMehr(k)+macht():teilVon==='orte'?oL():lL()}${teilVon==='kurz'?notiz('bezirk:'+b):''}`},
  zone(z){const orte=ORT.filter(o=>o.geb===z);return`${kopfzeile('zone/'+z,ZONEN[z][0])}<p class="leise">${LAGE[z]??'Gebiet'}</p>${NACKT?FEHLT:`${marke2('off',ART.off)}<p>${tx(ZONEN[z][1])} ${beleg('buch',ZONEN[z][2])}</p>`}<h3>Orte</h3>${orte.sort(abc).map(o=>ortZeile(o,false)).join('')}${notiz('zone:'+z)}`},
  ort(id){const o=ortVon.get(id);if(o.eigen){const absatz=t=>String(t??'').split(/\n+/).filter(z=>z.trim());
      return`${kopfzeile('ort/'+id,o.n)}<p class="leise"><i class="punkt" style="--c:${SYMBOLE[o.kat][0]}"></i>${KAT[o.kat]}${o.geb?` ${inDem(o.geb)} ${link(`${gebArt(o.geb)}/${o.geb}`,esc(gebiet(o.geb)))}`:''}. ${EIGEN(o)}.</p>${o.b?`<figure class="abb b oben eigenbild"><button data-tu="eigenbild" aria-label="Bild vergrößern: ${esc(o.n)}"><img src="${esc(o.b)}" alt="${esc(o.n)}"></button></figure>`:''}
      ${absatz(o.t).map(z=>`<p>${tx(z)}</p>`).join('')}${o.g&&leit()?`<div class="geheim"><b>Nur für die Leitung</b>${absatz(o.g).map(z=>`<p>${tx(z)}</p>`).join('')}</div>`:''}${siehe('ort/'+id)}`}
    const I=INFO[o.nr]||[],pl=leit()&&Object.keys(PLAENE).find(k=>PLAENE[k][2]===o.nr),mehr=ORT.filter(p=>p.nr===o.nr&&p!==o);
    return`${kopfzeile('ort/'+id,o.n)}<p class="leise"><i class="punkt" style="--c:${SYMBOLE[o.kat][0]}"></i>${KAT[o.kat]} ${inDem(o.geb)} ${link(`${gebArt(o.geb)}/${o.geb}`,esc(gebiet(o.geb)))}, Kartennummer ${o.nr}${BEZIRKE[o.geb]?`. Stärkste Macht im Bezirk: ${link('macht/'+chef(o.geb),esc(MAECHTE[chef(o.geb)].n))}`:''}</p>${bildOben('ort/'+o.nr)}
    ${I.length?belege(I):NACKT?FEHLT:'<p>Dieser Ort steht auf der offiziellen Karte. Näheres sagen die ausgewerteten Quellen nicht.</p>'}${erfunden(ORTE[o.nr],'Spielidee, erfunden')}
    ${bildMehr('ort/'+o.nr)}${pl?`<h3>Grundriss</h3>${planBild(pl)}`:''}${mehr.length?`<h3>Weitere Standorte</h3>${mehr.map(p=>ortZeile(p)).join('')}`:''}${siehe('ort/'+o.nr)}${notiz('ort:'+id)}`},
  person(n){const p=personVon.get(n);
    return`${kopfzeile('person/'+n,n)}<p class="leise">${tx(p.r)}${bezirkZu(p)?' · '+link('bezirk/'+p.b,esc(BEZIRKE[p.b].n)):''}</p>${bildOben('person/'+n)}${p.w||p.x?marke2('off',ART.off):''}${p.w?`<p>${tx(p.w)} ${beleg(p.q,p.ws)}</p>`:''}${(p.x||[]).map(([q,t])=>`<p>${tx(t)} ${beleg(q)}</p>`).join('')}${wiki(p.w2)}${erfunden(p.e)}${geheim(p.s,p.q?', offiziell':', erfunden')}${bildMehr('person/'+n)}${siehe('person/'+n,p.b?['bezirk/'+p.b]:[])}${notiz('person:'+n)}`},
  macht(k){const m=MAECHTE[k],L=BZ.filter(b=>BEZIRKE[b].m[k]).sort((a,b)=>BEZIRKE[b].m[k]-BEZIRKE[a].m[k]);
    return`${kopfzeile('macht/'+k,m.n)}${bildOben('macht/'+k)}${FEHLT}${belege(m.o)}${wiki(m.k)}${erfunden(m.e)}${bildMehr('macht/'+k)}${L.length?`<h3>Einfluss</h3><p class="leise klein">Von 0 bis 10, geschätzt</p>${balken(L.map(b=>['bezirk/'+b,BEZIRKE[b].n,BEZIRKE[b].m[k],m.f]))}`:''}${siehe('macht/'+k)}${notiz('macht:'+k)}`},
  thema(n){return`${kopfzeile('thema/'+n,n)}${bildOben('thema/'+n)}${belege(themaVon.get(n).o)}${bildMehr('thema/'+n)}${siehe('thema/'+n)}`},
  gruppe(id){const L=id.split(',').map(o=>ortVon.get(o)).sort(abc);return`<h2>${L.length} Orte an dieser Stelle</h2>${L.map(o=>ortZeile(o)).join('')}`},
  stadt:id=>({geschichte:()=>`<h2>Wie Berlin so wurde</h2>${GESCHICHTE.map(([j,t,q,o])=>`<h3>${esc(j)}</h3><p>${tx(t)} <cite>${o?'':'Nicht offiziell: '}${esc(q)}</cite></p>`).join('')}`,
    plaene:()=>`<h2>Grundrisse</h2>${leit()?`<p class="leise">Der Plan „Berliner Kellerclubs“ steht für viele Clubs dieser Art, hier hängt er am Kiez Walhalla.</p>${Object.entries(PLAENE).map(([k,p])=>`<h3>${esc(p[0])}</h3>${planBild(k)}<p>${link('ort/'+p[2],'Zum Ort '+esc(ortVon.get(p[2]).n))}</p>`).join('')}`:'<p>Die Grundrisse gibt es nur in der Leitungsansicht.</p>'}`,
    bilder:()=>{const da=new Map();for(const k in ABB)for(const b of abbs(k)){if(!da.has(b[0]))da.set(b[0],{b,z:[]});da.get(b[0]).z.push(k.replace(':','/'))}
      return`<h2>Bilder</h2>${[['p','Porträts'],['b','Ansichten und Werbung'],['l','Zeichen der Gangs'],['k','Karten und Übersichten'],['g','Nur für die Leitung']].map(([a,t])=>{const L=[...da.values()].filter(x=>x.b[3]===a);return L.length?`<h3>${t}</h3><div class="abbs">${L.map(({b,z})=>`<div>${abbild(b)}<p class="klein">${z.map(k=>link(k,esc(name(k)))).join(', ')}</p></div>`).join('')}</div>`:''}).join('')}`},
    notizen:()=>{const L=eigene();return`<h2>Eigene Notizen</h2>${!leit()?'<p>Notizen gibt es nur in der Leitungsansicht.</p>':L.length?L.map(([k,t])=>zeile(k,name(k),'',esc(t.length>140?t.slice(0,140)+'…':t))).join(''):'<p>Hier sammeln sich deine Notizen. Das Notizfeld steht unten auf jeder Seite zu einem Ort, Bezirk, einer Person oder Macht.</p>'}`},
    ueber:()=>UEBER}[id]())
};
const UEBER=`<h2>Über diese Karte</h2>
<h3>Bedienung</h3><ul><li>${BRUECKE?'Ziehen mit der rechten Maustaste':'Ziehen'} verschiebt die Karte, Mausrad oder zwei Finger zoomen. In der Übersicht ist jeder Ort ein Licht. Beim Heranzoomen werden daraus Schilder. Ein Schild mit Zahl fasst mehrere Orte zusammen, ein Klick darauf zoomt hinein.</li><li>Alles auf der Karte lässt sich anklicken: Bezirke, Gebiete, Orte und ihre Namen.</li><li>Die Knöpfe über der Karte wählen, welche Orte sie zeigt. Ein Klick auf „Bars“ zeigt nur Bars, jeder weitere Knopf nimmt etwas dazu, „Alle“ zeigt wieder alles. Der Filter gilt auch in den Listen. Unten links stellst du ein, was die Farben der Bezirke bedeuten. „Astral“ zeigt Orte, für die das Quellenbuch Magie, Spuk oder astrale Belastung nennt. Die Gedenkorte der NS-Zeit sind dort bewusst nicht markiert.</li><li>Zeigst du in der Tafel auf einen Namen, leuchtet er auf der Karte auf. Die Stecknadel neben dem Titel bringt dich zur Stelle auf der Karte.</li><li>Die Karte öffnet immer in „Spiel“, als Schauansicht ohne Tafel. „Suche und Listen“ holt die Tafel dazu.${NUR_SPIEL?'':' Zur „Leitung“ kommst du erst mit einem zweiten Tippen.'} Der schmale Knopf am Kartenrand blendet die Tafel aus. Auf dem Handy ziehst du sie am Balken größer oder kleiner.</li><li>Die Suche findet Namen, Kartennummern und Wörter in den Texten. Die Taste / springt hinein, Enter öffnet den ersten Treffer, die Pfeiltasten gehen durch die Liste.${NUR_SPIEL?'':` In der Leitungsansicht stehen im leeren Feld die zuletzt angesehenen Seiten.</li><li>Das Datum oben und die Notizen ändert nur die Leitungsansicht. Alle Notizen stehen gesammelt unter „Stadt“.</li><li>${BRUECKE?'Spieler haben nur die Ansicht „Spiel“, ohne Geheimnisse, Notizen und Grundrisse. Wer gezielt in den Dateien des Moduls sucht, findet sie trotzdem. Das Datum sehen alle, die Notizen teilen sich alle Spielleitungen dieser Welt.':'„Spiel“ blendet Geheimnisse, Notizen und Grundrisse nur aus. Wer den Quelltext liest, findet die Geheimnisse trotzdem. Zeig der Runde deshalb deinen Bildschirm, statt ihr die Karte zu schicken.'}`}</li></ul>
<h3>Was ist offiziell?</h3><p>Über jedem Abschnitt steht, ob er offiziell ist oder vom Buchautor stammt. Erfundenes ist eingerückt wie ein Kommentar im Schattenforum. In „Leitung“ steht „erfunden“ darunter, in „Spiel“ nicht, damit Gerüchte Gerüchte bleiben. Am Ende jedes offiziellen Absatzes stehen Quelle und Seite. Das Quellenbuch ist in eigenen Worten zusammengefasst.</p>
<h3>Quellen</h3><p>Hauptquelle ist das Quellenbuch „Berlin 2080“, dazu kommen die offiziellen Karten und Grundrisse. Die Bilder stammen aus dem Quellenbuch und dem Grundregelwerk, Seite und Buch stehen darunter. Weitere Quellen sind das Grundregelwerk der 6. Edition (Seiten 308 bis 313), die <a href="https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/288823-sample.pdf" target="_blank" rel="noopener">Leseprobe</a>, mehrere Hefte der Reihe <a href="https://shadowrun6.de/downloads/schattenload/schattenload_2019-12.pdf" target="_blank" rel="noopener">Schattenload</a> und das Nachrichtenarchiv <a href="https://shadowrun6.de/ingame-material-2/novapuls.html" target="_blank" rel="noopener">Novapuls</a> von 2076 bis 2081. Meldungen nach dem 24. Dezember 2080 erkennst du am Datum der Quelle. Manche Ortsbeschreibungen fassen den <a href="https://shadowrunberlin.wordpress.com/" target="_blank" rel="noopener">Berlin-Blog</a> von Andreas „AAS“ Schroth in eigenen Worten zusammen (Lizenz CC BY-NC-SA 3.0). Schroth hat am Quellenbuch mitgeschrieben, nennt den Blog aber ausdrücklich nicht kanonisch. Einzelnes steht nur im Fan-Wiki <a href="https://shadowhelix.de/Berlin" target="_blank" rel="noopener">Shadowhelix</a>.</p>
<p>Inoffizielles Fanprojekt für die eigene Runde. Bilder, Karten und Grundrisse gehören dem Verlag, bitte gib sie nicht weiter. Grenzen und Orte nach den offiziellen Karten, Straßen, Gewässer und Gleise von OpenStreetMap-Mitwirkenden über Overture Maps (ODbL), Bahnlinien nach dem offiziellen Liniennetzplan, Symbole von Font Awesome Free (CC BY 4.0). Das Straßennetz ist das des heutigen Berlin, angepasst an die offiziellen Karten und an das Quellenbuch: Wo beide etwas anderes zeigen als die Wirklichkeit, gelten sie. Der Einfluss der Mächte ist geschätzt. Häuser, Fenster und Laternen sind aus der Bebauungsdichte errechnet und zeigen keine einzelnen echten Gebäude.</p>`;

/* ---------- Suche ---------- */
const norm=s=>String(s).toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f’'„“"]/g,'');
// Was man sucht, heißt auf der Karte manchmal anders: heutige Stadtteile und Mehrzahlen
const AUCH={'bezirk/kreuzhain':'Friedrichshain Kreuzberg Xhain','bezirk/charlottenburg':'Chawi','bezirk/renrakusan':'Prenzlauer Berg','bezirk/mitte':'Wedding Tiergarten Moabit'}, SUCHWORT={aus:'Ausgehen Clubs Disko',bar:'Bars Kneipen',essen:'Restaurants Essen Imbiss',kauf:'Läden Geschäfte Shops',frei:'Freizeit Sport',hotel:'Hotels',konz:'Konzerne Firmen',sicht:'Sehenswürdigkeiten',verk:'Bahnhöfe Flughäfen',sonst:''};
const eintrag=([k,n,s,x=''])=>({k,n:norm(n),alles:norm([n,s,x,AUCH[k]||''].join(' ')),s});
const NAMEN=[...BZ.map(b=>['bezirk/'+b,BEZIRKE[b].n+' '+(KURZ[b]||''),'Bezirk']),...Object.keys(ZONEN).map(z=>['zone/'+z,ZONEN[z][0],'Gebiet']),...ORT.map(o=>['ort/'+o.id,`${o.n} ${o.nr}`,KAT[o.kat]+', '+gebiet(o.geb),SUCHWORT[o.kat]]),...LEUTE.map(p=>['person/'+p.n,p.n,p.r+(bezirkZu(p)?' · '+bezirkZu(p):'')]),...Object.keys(MAECHTE).map(k=>['macht/'+k,MAECHTE[k].n,'Macht']),...STADT.map(s=>['thema/'+s.n,s.n,'Stadt'])].map(eintrag);
let normTexte=null, fund=[];
const hell=t=>{ // Suchwörter in den Treffern hervorheben
  const w=[...new Set(norm(V.q).split(/\s+/).filter(x=>x.length>1))];if(!w.length)return esc(t);
  let n='',wo=[];[...String(t)].forEach((z,i)=>{for(const x of norm(z)){n+=x;wo.push(i)}});
  const Z=[...String(t)],an=new Set();for(const x of w)for(let p=n.indexOf(x);p>=0;p=n.indexOf(x,p+x.length))for(let i=p;i<p+x.length;i++)an.add(wo[i]);
  return Z.map((z,i)=>`${an.has(i)&&!an.has(i-1)?'<mark>':''}${esc(z)}${an.has(i)&&!an.has(i+1)?'</mark>':''}`).join('')};
function treffer(q){
  const w=norm(q).split(/\s+/).filter(Boolean);if(!w.length)return{namen:[],texte:[]};
  const rang=e=>e.n===w.join(' ')?0:w.every(x=>e.n.split(/[\s-]/).includes(x))?.5:e.n.startsWith(w[0])?1:w.every(x=>e.n.split(/[\s-]/).some(t=>t.startsWith(x)))?2:3;
  const namen=NAMEN.filter(e=>w.every(x=>e.n.includes(x))).map((e,i)=>[rang(e),i,e]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
  const da=new Set(namen.map(e=>e.k)), rolle=NAMEN.filter(e=>!da.has(e.k)&&w.every(x=>e.alles.includes(x)));rolle.forEach(e=>da.add(e.k));
  normTexte??=TEXTE.map(t=>norm(t[1]));const texte=[];
  if(leit())for(const [k,t] of eigene())if(w.every(x=>norm(t).includes(x))){da.add(k);const p=Math.max(0,norm(t).indexOf(w[0])-35);texte.push({k,fund:'Eigene Notiz: '+(p?'…':'')+t.slice(p,p+100)+(t.length>p+100?'…':'')})}
  if(w.join('').length>2)TEXTE.forEach(([k,t,g],i)=>{if(da.has(k)||(g&&!leit())||!w.every(x=>normTexte[i].includes(x)))return;da.add(k);const p=Math.max(0,normTexte[i].indexOf(w[0])-35);texte.push({k,fund:(p?'…':'')+t.slice(p,p+100).trim()+(t.length>p+100?'…':'')})});
  rolle.sort((x,y)=>(AUCH[y.k]&&w.every(z=>norm(AUCH[y.k]).includes(z)))-(AUCH[x.k]&&w.every(z=>norm(AUCH[x.k]).includes(z)))||0);
  return{namen:[...namen,...rolle],texte};
}
const zusatz=k=>NAMEN.find(e=>e.k===k)?.s;
function suchen(q){
  const {namen,texte}=treffer(q),n=namen.length+texte.length,MAX=60;fund=namen;
  if(!n)return'<h2>Nichts gefunden</h2><p>Versuch es mit einem Teil des Namens, einem Stichwort oder der Nummer von der offiziellen Karte.</p>';
  return`<h2>${n} Treffer</h2>${namen.slice(0,MAX).map(e=>zeile(e.k,name(e.k),e.s,'',true)).join('')}${texte.length?`<h3>In den Texten</h3>${texte.slice(0,MAX).map(e=>zeile(e.k,name(e.k),zusatz(e.k),hell(e.fund),true)).join('')}`:''}${Math.max(namen.length,texte.length)>MAX?`<p class="leise">Gezeigt werden je höchstens ${MAX}. Ein weiteres Wort grenzt die Suche ein.</p>`:''}`;
}

// Beim Klick ins leere Suchfeld stehen die zuletzt angesehenen Seiten bereit, aber nur für die Leitung: Die Runde schaut in der Spielansicht vielleicht mit
const zuletzt=lies('sb-zuletzt',[]);
const gesehen=k=>{if(/^(liste|gruppe|stadt)\//.test(k))return;const i=zuletzt.indexOf(k);if(i>=0)zuletzt.splice(i,1);zuletzt.unshift(k);zuletzt.length=Math.min(zuletzt.length,9);merk('sb-zuletzt',zuletzt)};
function zeigZuletzt(an){const L=an&&!V.q&&leit()?zuletzt.filter(k=>gueltig(k)&&k!==hier()).slice(0,6):[],Z=$('zuletzt');Z.hidden=!L.length;Z.innerHTML=L.length?`<p>Zuletzt angesehen</p>${L.map(k=>zeile(k,name(k),zusatz(k))).join('')}`:''}

/* ---------- Tafel ---------- */
const planBild=k=>`<button class="planb" data-tu="plan" data-v="${k}" aria-label="Grundriss ${esc(PLAENE[k][0])} öffnen"><img src="${esc(planDatei(k))}" loading="lazy" alt="Grundriss ${esc(PLAENE[k][0])}"></button>`;
const planDatei=k=>typeof BILDER==='object'?BILDER['plaene/'+PLAENE[k][1]]:'plaene/'+PLAENE[k][1];
const reiter=()=>{const [a,id]=teile(hier());return a==='liste'?id:{bezirk:'bezirke',zone:'bezirke',ort:'orte',gruppe:'orte',person:'leute',macht:'maechte',thema:'stadt',stadt:'stadt'}[a]};
function zeichne(oben,m){
  if(!gueltig(hier()))pfad[stelle]='liste/orte'; // ein eigener Ort wurde gelöscht oder wieder verborgen
  const T=$('tafel'),[a,id]=teile(hier()),auf=new Set(m?m.auf:oben?[]:offene()),y=m?m.y:T.scrollTop;
  const n=document.activeElement?.id==='notiz'?document.activeElement:null,sel=n&&!oben&&[n.selectionStart,n.selectionEnd];
  if(n&&!n.readOnly&&entwurf&&!oben&&!V.q&&n.dataset.k===hier().replace('/',':')){kopf();faerben();return} // beim Tippen nichts neu bauen
  seite=hier().replace('/',':');if(a==='ort')seite='ort:'+ortVon.get(id).nr;schon=new Set();
  $('tabs').innerHTML=Object.entries(TABS).map(([k,n])=>`<button data-geh="liste/${k}" aria-current="${!V.q&&reiter()===k}">${n}</button>`).join('');
  deute(null);T.innerHTML=V.q?suchen(V.q):SEITE[a](id);if(!V.q)gesehen(hier());
  if(oben&&!V.q&&!ruhig.matches)T.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
  T.querySelectorAll('details').forEach(d=>{if(auf.has(d.querySelector('b').textContent))d.open=true});
  if(!oben||m){T.scrollTop=y;if(sel){const x=$('notiz');x?.focus({preventScroll:true});x?.setSelectionRange(...sel)}}else T.scrollTop=0;
  kopf();faerben();KARTE.beiSeite?.();
}
const tagText=d=>new Date(d+'T00:00:00Z').toLocaleDateString('de-DE',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
function kopf(){
  const d=$('datum');d.hidden=!S.datum&&!leit();d.innerHTML=S.datum?`<span class="lang">${tagText(S.datum)}</span><span class="kurz" aria-hidden="true">${S.datum.split('-').reverse().join('.')}</span>`:'Datum';d.disabled=!leit()||nurLesen||!bereit;d.title=d.disabled?'':'Datum ändern';d.setAttribute('aria-label',S.datum?tagText(S.datum)+(d.disabled?'':', ändern'):'Datum setzen');
  $('ansicht').hidden=NUR_SPIEL;document.querySelectorAll('[data-tu=modus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===V.modus));
  BRUECKE?.kopf?.({text:d.hidden?'':S.datum?tagText(S.datum):'Datum setzen',fest:d.disabled,modus:V.modus});
  $('zurueck').disabled=stelle<1&&!V.q;document.title=(hier()===START?'':name2(hier())+' · ')+'Schatten-Berlin 2080';
}
const name2=k=>{const [a,id]=teile(k);return a==='liste'?TABS[id]:a==='gruppe'?'Orte':a==='stadt'?{geschichte:'Geschichte',plaene:'Grundrisse',bilder:'Bilder',notizen:'Eigene Notizen',ueber:'Über diese Karte'}[id]:name(k)};
function schild(k){const S=$('schild'),[a,id]=teile(k);if(a==='gruppe'){falten(false);return}if(!['ort','bezirk','zone'].includes(a)){S.hidden=true;return}
  const o=a==='ort'&&ortVon.get(id),b=abbs(a==='ort'?'ort/'+o.nr:k)[0],bild=o?.eigen?o.b:b&&abbDatei(b[0]);
  S.innerHTML=`${bild?`<img src="${esc(bild)}" alt="">`:''}<div><b>${esc(name(k))}</b><span>${a==='ort'?`${KAT[o.kat]}${o.geb?` ${inDem(o.geb)} ${esc(gebiet(o.geb))}`:''}`:a==='bezirk'?STATUS[BEZIRKE[id].s].n:LAGE[id]??'Gebiet'}</span><p><button data-tu="schildlesen">Mehr dazu</button><button data-tu="schildzu">Schließen</button></p></div>`;S.hidden=false}
const leeren=()=>{V.q='';$('suche').value=''};

/* ---------- Grundriss: ziehen und zoomen ---------- */
const bild={x:0,y:0,z:1};
{const rand=$('plan-b').parentNode,P=new Map();let ab=0;
  const min=()=>Math.min(1,rand.clientHeight/($('plan-b').offsetHeight||1));
  const setze=()=>{const m=rand.getBoundingClientRect(),i=$('plan-b');bild.z=klemm(bild.z,min(),8);const w=i.offsetWidth*bild.z,h=i.offsetHeight*bild.z;
    bild.x=w<=m.width?(m.width-w)/2:klemm(bild.x,m.width-w,0);bild.y=h<=m.height?(m.height-h)/2:klemm(bild.y,m.height-h,0);i.style.transform=`translate(${bild.x}px,${bild.y}px) scale(${bild.z})`};
  bild.zoom=(f,px,py)=>{const m=rand.getBoundingClientRect(),x=px===undefined?m.width/2:px-m.left,y=py===undefined?m.height/2:py-m.top,z=klemm(bild.z*f,min(),8);bild.x=x-(x-bild.x)*z/bild.z;bild.y=y-(y-bild.y)*z/bild.z;bild.z=z;setze()};
  bild.neu=()=>{Object.assign(bild,{x:0,y:0,z:min()});setze()};$('plan-b').addEventListener('load',bild.neu);new ResizeObserver(()=>{if($('plan').open)setze()}).observe(rand);
  rand.addEventListener('keydown',e=>{const t={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]}[e.key];if(t){e.preventDefault();bild.x+=t[0];bild.y+=t[1];setze()}else if(e.key==='+')bild.zoom(1.5);else if(e.key==='-')bild.zoom(.667);else if(e.key==='0')bild.neu()});
  rand.addEventListener('wheel',e=>{e.preventDefault();bild.zoom(Math.exp(-klemm(e.deltaY*(e.deltaMode?30:1)*(e.ctrlKey?5:1),-120,120)*.0025),e.clientX,e.clientY)},{passive:false});
  rand.addEventListener('dblclick',e=>bild.z>min()*1.05?bild.neu():bild.zoom(3,e.clientX,e.clientY));
  rand.addEventListener('pointerdown',e=>{rand.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY])});
  rand.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;if(P.size===1){bild.x+=e.clientX-a[0];bild.y+=e.clientY-a[1];setze()}P.set(e.pointerId,[e.clientX,e.clientY]);
    if(P.size===2){const [p,q]=[...P.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(ab&&d)bild.zoom(d/ab,(p[0]+q[0])/2,(p[1]+q[1])/2);ab=d}});
  for(const t of['pointerup','pointercancel'])rand.addEventListener(t,e=>{P.delete(e.pointerId);if(P.size<2)ab=0});
}

/* ---------- Größe der Tafel ---------- */
const schmal=()=>getComputedStyle($('griff')).display!=='none';
let hoch='mitte', gezogen=false;
const KLEIN=128; // Suchfeld und Reiter bleiben immer sichtbar
function hoehe(h){hoch=h;$('karte').style.flexBasis='';document.body.classList.toggle('gross',h==='gross');document.body.classList.toggle('klein',h==='klein');$('griff').setAttribute('aria-expanded',h==='gross')}
function falten(zu){if(!zu)$('schild').hidden=true;if(document.body.classList.contains('zu')===zu)return;document.body.classList.toggle('zu',zu);const f=$('falte'),t=zu?'Tafel einblenden':'Tafel ausblenden';f.title=t;f.setAttribute('aria-label',t);f.setAttribute('aria-expanded',!zu)}
{const g=$('griff'),K=$('karte');let z=null;
  g.addEventListener('pointerdown',e=>{gezogen=false;z={y:e.clientY,h:K.offsetHeight,ganz:K.parentNode.offsetHeight,t:e.timeStamp};g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!z)return;const d=e.clientY-z.y;if(Math.abs(d)>6)gezogen=true;if(gezogen){document.body.classList.add('zug');K.style.flexBasis=klemm(z.h+d,0,z.ganz-KLEIN)+'px'}});
  const los=e=>{if(!z)return;const {y,h,ganz,t}=z;z=null;document.body.classList.remove('zug');if(!gezogen)return;
    const d=e.clientY-y,v=d/Math.max(1,e.timeStamp-t),ort=(h+d)/ganz+klemm(v,-1.5,1.5)*.2;hoehe(ort<.25?'gross':ort>.66?'klein':'mitte')};
  g.addEventListener('pointerup',los);g.addEventListener('pointercancel',los);
}

/* ---------- Knöpfe ---------- */
const AUSSCHNITT={mitte:[466.78, 511.38, 594.54, 559.3],dreamland:[557,452,587,467]}; // wie die offiziellen Detailkarten
function gross(titel,datei,art=''){$('plan-t').textContent=titel;$('plan-b').alt=art+titel;$('plan').classList.toggle('foto',!art);$('plan').showModal();$('plan-b').src=datei;$('plan-b').parentNode.focus();if(!history.state?.plan)setzVerlauf('pushState',{stelle,plan:1})}
const A={
  teil(v){teilVon=v;const y=$('tafel').scrollTop;zeichne();$('tafel').scrollTop=Math.min(y,document.querySelector('.unter').offsetTop-70);document.querySelector(`.unter [data-v=${v}]`)?.focus({preventScroll:true})},
  // Nur in Foundry: Texte und Bilder liegen in einer eigenen Datei, die Spielleitung wählt sie aus und das Modul legt sie auf den Server
  paket(){
    const i=document.createElement('input');i.type='file';i.accept='.zip';i.hidden=true;document.body.append(i);
    i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;$('paketkarte')?.remove();weggeklickt='';try{await BRUECKE.lade(f,hinweis)}catch(e){hinweis(e.message);paketKarte()}};i.click()},
  paketspaeter(){$('paketkarte').remove()},
  schildzu(){$('schild').hidden=true}, schildlesen(){$('schild').hidden=true;falten(false)},
  start(){geh(START);ganz()}, zurueck(){if(V.q){leeren();zeichne(true)}else zurueck()},
  modus(v,t){
    if(v==='leit'&&V.modus==='spiel'&&t&&!t.dataset.sicher){t.dataset.sicher='1';t.textContent='Nochmal tippen';clearTimeout(t.sbUhr);t.sbUhr=setTimeout(()=>{delete t.dataset.sicher;t.textContent='Leitung'},2500);return}
    if(t?.dataset.sicher){delete t.dataset.sicher;t.textContent='Leitung'}
    if(v==='spiel')falten(true);else{$('schild').hidden=true;falten(false)}
    notizSichern();V.modus=v;zeichne()},
  ebene(v){V.ebene=v;merk('sb-ebene',v);faerben()},
  ausschnitt(v){flieg(...rahmen(...AUSSCHNITT[v],30))},
  rein(){const s=ziel||sicht;flieg(s.cx,s.cy,s.z*.55)}, raus(){const s=ziel||sicht;flieg(s.cx,s.cy,s.z*1.8)}, alles(){ganz()},
  kat(v){ // der erste Klick zeigt nur diese Art, jeder weitere nimmt eine dazu oder weg
    const alle=Object.keys(KAT);if(!V.aus.size)V.aus=new Set(alle.filter(k=>k!==v));else V.aus.has(v)?V.aus.delete(v):V.aus.add(v);
    if(V.aus.size===alle.length)V.aus.clear();neuFiltern();document.querySelector(`#kats [data-v=${v}]`).focus({preventScroll:true})},
  katalle(){V.aus=new Set(V.aus.size?[]:Object.keys(KAT));neuFiltern();$('kats').firstElementChild.focus({preventScroll:true})},
  griff(){hoehe(hoch==='mitte'?'gross':'mitte')}, falte(){falten(!document.body.classList.contains('zu'))},
  zeig(){if(schmal()&&hoch==='gross')hoehe('mitte');zeigGanz(hier())},
  datum(){$('tag').value=S.datum||'2080-12-24';$('kalender').returnValue='';$('kalender').showModal()},
  plan(v){gross(PLAENE[v][0],planDatei(v),'Grundriss ')}, abb(v,t){gross(t.dataset.t,abbDatei(v))}, eigenbild(){const o=KARTE.ort;if(o?.b)gross(o.n,o.b)},
  planzoom(v){v==='0'?bild.neu():bild.zoom(+v)}, planzu(){$('plan').close()},
  kalzu(v){if(v==='ok'&&!$('tag').reportValidity())return;$('kalender').close(v)},
  weg(){weggeklickt=$('hinweis').firstElementChild.textContent;hinweis('')}
};
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tu]');if(t){if(t.id==='griff'&&gezogen){gezogen=false;return}A[t.dataset.tu](t.dataset.v,t);return}
  const g=e.target.closest('#seite [data-geh]');if(g&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();geh(g.dataset.geh)}
  if(e.target===$('plan')||e.target===$('kalender')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close('zu')}
});
$('kalender').addEventListener('close',()=>{const r=$('kalender').returnValue,v=$('tag').value;if(!bereit||nurLesen||(r==='ok'&&!v)||!['ok','leer'].includes(r))return;aendern('datum',r==='ok'?v:'');kopf()});
$('tag').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();A.kalzu('ok')}});
$('plan').addEventListener('close',()=>{const p=$('plan');$('plan-b').removeAttribute('src');if(p.returnValue!=='verlauf'&&verlauf&&history.state?.plan)history.back();p.returnValue=''});
// Steht die Eingabe kurz still, rückt die Karte die gefundenen Orte ins Bild, falls keiner zu sehen ist
let suchUhr=0;
$('suche').addEventListener('input',e=>{V.q=e.target.value.trim();zeichne(true);zeigZuletzt(true);clearTimeout(suchUhr);suchUhr=setTimeout(()=>{if(!V.q)return;$('ansage').textContent=$('tafel').querySelector('h2')?.textContent||'';
  const L=fund.filter(e=>e.k.startsWith('ort/')).slice(0,40).map(e=>ortVon.get(teile(e.k)[1]));if(!L.length||L.some(o=>imBild(o.x,o.y)&&sicht.z<.62))return;const X=L.map(o=>o.x),Y=L.map(o=>o.y);const [x,y,z]=rahmen(Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y));flieg(x,y,Math.max(z,.12))},500)});
$('suche').addEventListener('focus',()=>{if(schmal())hoehe('gross');zeigZuletzt(true)});
$('suche').addEventListener('click',()=>zeigZuletzt(true));
document.addEventListener('focusin',e=>{if(!e.target.closest('.suchfeld'))zeigZuletzt(false)});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.suchfeld'))zeigZuletzt(false)});
// Mit Pfeil runter und hoch durch Treffer und Listen
$('seite').addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key)||e.target.closest('textarea,#griff'))return;const ab=e.key==='ArrowDown',feld=e.target===$('suche');
  const L=[...(feld&&!$('zuletzt').hidden||e.target.closest('#zuletzt')?$('zuletzt'):$('tafel')).querySelectorAll('.zeile')].filter(z=>z.checkVisibility()),i=L.indexOf(e.target.closest('.zeile'));
  if(!L.length||(!feld&&i<0)||(feld&&!ab))return;e.preventDefault();const n=L[i+(ab?1:-1)];if(n)n.focus();else if(!ab)$('suche').focus()});
for(const [n,f] of[['pointerover',e=>e.pointerType==='mouse'],['focusin',()=>true]])$('seite').addEventListener(n,e=>{if(f(e))deute(e.target.closest('#tafel [data-geh],#zuletzt [data-geh]')?.dataset.geh??null)});
$('seite').addEventListener('pointerleave',()=>deute(null));$('seite').addEventListener('focusout',()=>deute(null));
$('suche').addEventListener('keydown',e=>{if(e.key==='Enter'){const {namen,texte}=treffer(V.q),k=(namen[0]||texte[0])?.k;if(k){geh(k);e.target.blur()}}else if(e.key==='Escape'){if(V.q){leeren();zeichne(true)}else e.target.blur();zeigZuletzt(false)}});
addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();falten(false);$('suche').focus()}});
document.addEventListener('input',e=>{if(e.target.id!=='notiz')return;entwurf=[e.target.dataset.k,e.target.value.slice(0,NOTIZ_MAX)];clearTimeout(uhr);uhr=setTimeout(notizSichern,800)});
document.addEventListener('change',e=>{if(e.target.id==='notiz')notizSichern();});
addEventListener('pagehide',notizSichern);
// Auf kleinen Bildschirmen klappt der Kasten zu, damit die Karte frei bleibt
const platz=matchMedia('(min-width:821px) and (min-height:501px)');platz.addEventListener('change',()=>{$('farben').open=platz.matches});

function paketKarte(){
  if(!NACKT||NUR_SPIEL||$('paketkarte'))return;
  const k=document.createElement('div');k.id='paketkarte';k.innerHTML='<b>Texte und Bilder fehlen noch</b><p>Sie kommen aus einer eigenen Datei, die du privat bekommen hast. Wähle sie so aus, wie sie ist, ohne sie zu entpacken.</p><div class="reihe"><button class="haupt" data-tu="paket">Paket laden</button><button data-tu="paketspaeter">Später</button></div>';
  $('karte').append(k)}

bauKarte();paketKarte();
for(const g of[...BZ,...Object.keys(ZONEN)]){const r=kasten[g]=eb[g].getBBox();groesse[g]=r.width*r.height}
filter();$('farben').open=platz.matches;
stelle=history.state?.stelle??0;pfad[stelle]=ausAdresse()??(BRUECKE?.start&&gueltig(BRUECKE.start.seite)?BRUECKE.start.seite:START);if(history.state?.plan)history.back();else setzVerlauf('replaceState',{stelle});
falten(true);setzSicht(GEO.w/2,GEO.h/2,99);zeichne(true);if(hier()!==START){zeigAufKarte(hier());schild(hier())}laden();
if(BRUECKE){if(BRUECKE.start&&!BRUECKE.start.zu)falten(false);BRUECKE.stand=()=>({modus:V.modus,seite:hier(),zu:document.body.classList.contains('zu')})} // fragt das Modul ab, bevor es die Karte nach einem neuen Paket neu lädt
let breit=0;new ResizeObserver(()=>{const m=mass();if(m.w<10||(m.w===breit&&!sicht))return;const voll=sicht.w>=GEO.w*.98||sicht.h>=GEO.h*.98;breit=m.w;voll?setzSicht(GEO.w/2,GEO.h/2,99):setzSicht(sicht.cx,sicht.cy,sicht.z)}).observe($('karte'));
document.fonts?.ready.then(beschriften);
// Erst steht die Karte, dann geht das Licht an. Danach wechseln alle paar Sekunden ein paar Fenster.
setTimeout(async()=>{await LICHT.bau(GEO,BEZIRKE);leuchte();if(!ruhig.matches)setInterval(()=>{if(document.hidden||flug||druckt||BRUECKE?.verdeckt?.())return;if(minuten++%2)leuchte();zugfaehrt()},3000)},30);
}
