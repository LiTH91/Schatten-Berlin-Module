// Figuren und Entfernungen auf der Karte. Läuft nur im Foundry-Fenster; was eine Figur ist und wer sie bewegen darf, weiß das Modul (BRUECKE.figuren).
{
const F=BRUECKE.figuren, K=window.KARTE, METER=60; // eine Karteneinheit sind 60 Meter
const $=i=>document.getElementById(i), svg=$('svg'), karte=$('karte');
const el=(n,a,p)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',n);for(const k in a)e.setAttribute(k,a[k]);p?.append(e);return e};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ruhig=matchMedia('(prefers-reduced-motion:reduce)'), klemm=(v,a,b)=>Math.max(a,Math.min(b,v));
const setz=(g,x,y)=>{g.style.setProperty('--x',x);g.style.setProperty('--y',y)};
const laenge=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*METER;
const weite=m=>m<950?`${Math.round(m/10)*10} m`:m<9950?`${(m/1000).toFixed(1).replace('.',',')} km`:`${Math.round(m/1000)} km`;
const punktBei=e=>{const r=svg.getBoundingClientRect(),s=K.sicht;return{x:s.x+(e.clientX-r.left)*s.z,y:s.y+(e.clientY-r.top)*s.z}};
const drin=p=>({x:klemm(p.x,0,GEO.w),y:klemm(p.y,0,GEO.h)});
const naechster=(p,grenze)=>{let b=null,d=grenze;for(const o of K.orte){const e=Math.hypot(o.x-p.x,o.y-p.y);if(e<d){d=e;b=o}}return b&&{...b,d}};
// Von nahem rastet eine Figur an Orten ein, damit sie genau dort steht
const rasten=p=>K.sicht.z<.42?naechster(p,12*K.sicht.z):null;
function gebiet(p){const q=svg.createSVGPoint();q.x=p.x;q.y=p.y;return[...svg.querySelectorAll('path.bz')].find(b=>b.isPointInFill(q))?.dataset.geh.split('/')[1]}
function wo(p){ // „Alexanderplatz, Mitte“ oder „nahe Alexanderplatz, Mitte“
  const b=gebiet(p), g=b?BEZIRKE[b]?.n??ZONEN[b]?.[0]:'außerhalb der Stadt', o=naechster(p,700/METER);
  return[o&&(o.d*METER<60?o.n:'nahe '+o.n),g].filter(Boolean).join(', ')}
// Strecke zwischen zwei Punkten: normalerweise auf der Straße, mit gedrückter Umschalttaste Luftlinie. Fehlt das Netz noch oder
// liegt keine Straße dazwischen, bleibt es bei der Luftlinie. Von jedem Startpunkt aus wird das Netz nur einmal durchsucht.
let umschalt=false;const netze=new WeakMap();
function wegVon(von,nach,luft=umschalt){
  if(!luft&&WEGE.bereit&&laenge(von,nach)){let n=netze.get(von);if(!n)netze.set(von,n=WEGE.ab(von));const w=WEGE.nach(n,nach);if(w.P.length>2)return{m:w.l*METER,P:w.P,luft:false,zeit:REISE.zeiten(von,nach,w)}}
  const m=laenge(von,nach);return{m,P:[von,nach],luft:true,zeit:luft?REISE.luft(m):{fuss:m/1000/5*60}}}
const zeiten=W=>REISE.text(REISE.summe(W.map(w=>w.zeit))); // ungefähre Reisezeiten für das Schild am Ende
const fehler=e=>{if(!e?.klar)console.error(e);F.sag(e?.klar?e.message:'Das hat nicht geklappt. Versuch es gleich noch einmal. '+(F.leitung?'Einzelheiten stehen in der Konsole des Browsers (F12).':'Klappt es wieder nicht, sag der Spielleitung Bescheid.'));zeichne()};

/* ---------- Zeichnen ---------- */
const E=el('g',{},svg), eWeg=el('g',{},E), eFig=el('g',{},E), eMarke=el('g',{},E);
el('path',{d:'M-18-52H12L18-46V-16H-18Z'},el('clipPath',{id:'figurform'},E));
const KANTE='M-20-54H13L20-47V-14H-20Z';
let L=[], zug=null, an=null, zStand=0;const steht=new Map(); // steht: wo eine Figur gerade gezeichnet ist
const ort=f=>zug?.weit&&zug.f.id===f.id?zug.p:steht.get(f.id)??f;
const unterwegs=new Map(); // gerade losgelassen, aber noch nicht in der Welt angekommen
const sichtbare=()=>F.liste().filter(f=>!f.verborgen||K.leit||!F.leitung).map(f=>({...f,...unterwegs.get(f.id)})); // in „Spiel“ sieht auch der GM nichts Verborgenes
function zeichne(){
  L=sichtbare();const da=new Set(L.map(f=>f.id));for(const k of[...steht.keys()])if(!da.has(k))steht.delete(k);
  eFig.textContent='';
  for(const f of L){
    if(!steht.has(f.id))steht.set(f.id,{x:f.x,y:f.y});
    const g=el('g',{class:`fig${f.mein?' mein':''}${f.verborgen?' verborgen':''}${an===f.id?' an':''}`,'data-fig':f.id,style:`--f:${/^#[0-9a-f]{6}$/i.test(f.farbe)?f.farbe:'#cfc8cb'}`},eFig),k=el('g',{class:'fk'});
    el('path',{class:'fz'},g);g.append(k);el('path',{class:'fr',d:KANTE},k);
    const buchstaben=()=>el('text',{class:'fb',y:-27},k).textContent=kurz(f);
    if(f.bild)el('image',{href:f.bild,x:-18,y:-52,width:36,height:36,'clip-path':'url(#figurform)',preserveAspectRatio:'xMidYMin slice'},k).addEventListener('error',e=>{e.target.remove();buchstaben()});else buchstaben();
    if(f.name)el('text',{class:'fn',y:-61},k).textContent=f.name.length>26?f.name.slice(0,25)+'…':f.name;
  }
  ordne();gleite();if(!$('figtafel').hidden)tafel();
}
// Stehen Figuren eng beieinander, rücken die Bilder nebeneinander. Die Spitze zeigt weiter auf den genauen Ort.
function ordne(){
  zStand=K.sicht.z;const z=zStand*(zStand>.62?.66:1),R=[...eFig.children].map(g=>({g,f:L.find(f=>f.id===g.dataset.fig)})),frei=new Set(R);
  for(const r of R){r.p=ort(r.f);setz(r.g,r.p.x,r.p.y)}
  for(const r of R){if(!frei.has(r))continue;const T=[r];frei.delete(r);if(!(zug?.weit&&zug.f.id===r.f.id))for(let i=0;i<T.length;i++)for(const q of frei)if(!(zug?.weit&&zug.f.id===q.f.id)&&Math.abs(q.p.x-T[i].p.x)<44*z&&Math.abs(q.p.y-T[i].p.y)<44*z){T.push(q);frei.delete(q)}
    const mx=T.reduce((s,q)=>s+q.p.x,0)/T.length,my=T.reduce((s,q)=>s+q.p.y,0)/T.length,n=Math.min(5,Math.ceil(Math.sqrt(T.length*2)));
    T.sort((a,b)=>a.p.x-b.p.x).forEach((q,i)=>{const zeile=Math.floor(i/n),m=Math.min(n,T.length-zeile*n),x=T.length>1?(mx-q.p.x)/z+(i%n-(m-1)/2)*45:0,y=T.length>1?(my-q.p.y)/z-zeile*46:0;
      q.g.children[1].setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)})`);q.g.children[0].setAttribute('d',`M${(x-6).toFixed(1)} ${(y-14).toFixed(1)}L0 0L${(x+6).toFixed(1)} ${(y-14).toFixed(1)}Z`);q.g.classList.toggle('eng',T.length>1)})}
}
// Bewegt jemand anderes eine Figur, gleitet sie an ihren neuen Platz
let lauf=0;
function gleite(){
  cancelAnimationFrame(lauf);const W=L.map(f=>({f,a:{...steht.get(f.id)}})).filter(({f,a})=>a.x!==f.x||a.y!==f.y);if(!W.length)return;
  const t0=performance.now(),los=t=>{const u=ruhig.matches?1:klemm((t-t0)/500,0,1),s=u*u*(3-2*u);for(const {f,a} of W)steht.set(f.id,{x:a.x+(f.x-a.x)*s,y:a.y+(f.y-a.y)*s});ordne();if(u<1)lauf=requestAnimationFrame(los)};los(t0);
}
// Wege mit Punkten und einem Schild am Ende. Straßenwege sind durchgezogen, Luftlinien gestrichelt.
function strecke(P,W=[],zeilen){
  eWeg.textContent='';eMarke.textContent='';if(!P.length)return;
  for(const k of['w1','w0'])for(const w of W)el('path',{d:w.P.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(''),class:`fweg ${k}${w.luft?' luft':''}`},eWeg);
  for(const p of P)setz(el('circle',{r:4},el('g',{class:'fmarke'},eMarke)).parentNode,p.x,p.y);
  if(!zeilen)return;const p=P.at(-1),s=K.sicht,g=el('g',{class:'fmarke'},eMarke),T=zeilen.filter(Boolean).map((t,i)=>{const e=el('text',{class:i?'fo':'fm',y:0},null);e.textContent=t;return e});setz(g,p.x,p.y);
  const r=el('rect',{},g);g.append(...T);const w=Math.max(...T.map(t=>t.getComputedTextLength()))+16,h=11+T.length*17,links=(p.x-s.x)/s.z+w+24>s.w/s.z,unten=(p.y-s.y)/s.z+h+20<s.h/s.z,x=links?-w-14:14,y=unten?10:-h-64;
  for(const k in{x,y,width:w,height:h})r.setAttribute(k,{x,y,width:w,height:h}[k]);T.forEach((t,i)=>{t.setAttribute('x',x+8);t.setAttribute('y',y+20+i*17)});
}

/* ---------- Ziehen ---------- */
let klickWeg=false, unten=null;
svg.addEventListener('pointerdown',e=>{
  karte.classList.add('maus'); // sonst rahmt der Browser die Karte ein, sobald man die Umschalttaste drückt
  klickWeg=false;unten=[e.clientX,e.clientY];if(e.button||mess)return;const g=e.target.closest?.('.fig');if(!g||zug)return;
  e.stopPropagation();const f=L.find(f=>f.id===g.dataset.fig),r=svg.getBoundingClientRect(),s=K.sicht,p=ort(f);$('tip').hidden=true;
  zug={f,zeiger:e.pointerId,x0:e.clientX,y0:e.clientY,ab:[e.clientX-(r.left+(p.x-s.x)/s.z),e.clientY-(r.top+(p.y-s.y)/s.z)],von:{x:f.x,y:f.y},p:{x:f.x,y:f.y},weit:false};
  try{svg.setPointerCapture(e.pointerId)}catch{}
},true);
addEventListener('pointermove',e=>{
  umschalt=e.shiftKey;if(mess&&e.pointerType==='mouse'&&!e.buttons)return messBild(messPunkt(e));
  if(!zug||e.pointerId!==zug.zeiger)return;e.stopImmediatePropagation();
  if(!zug.weit){if(Math.hypot(e.clientX-zug.x0,e.clientY-zug.y0)<6)return;if(!zug.f.mein){if(!zug.gesagt)F.sag('Diese Figur bewegt nur, wem sie gehört.');zug.gesagt=true;return}zug.weit=true;karte.classList.add('figzug');eFig.querySelector(`[data-fig="${CSS.escape(zug.f.id)}"]`)?.classList.add('zug')}
  const p=drin(punktBei({clientX:e.clientX-zug.ab[0],clientY:e.clientY-zug.ab[1]})),o=rasten(p);zug.p=o?{x:o.x,y:o.y}:p;
  ordne();zugBild();
},true);
function zugBild(){const w=wegVon(zug.von,zug.p);strecke([zug.von,zug.p],[w],[...w.luft?[weite(w.m)+' Luftlinie']:[weite(w.m)+' Straße',weite(laenge(zug.von,zug.p))+' Luftlinie'],wo(zug.p),...zeiten([w])])}
const lass=e=>{
  if(!zug||(e.pointerId!==undefined&&e.pointerId!==zug.zeiger))return;e.stopImmediatePropagation?.();const {f,p,weit,gesagt}=zug;klickWeg=true;karte.classList.remove('figzug');strecke([]);
  if(weit&&e.type==='pointerup'){steht.set(f.id,p);unterwegs.set(f.id,p);zug=null;const an=()=>{if(unterwegs.get(f.id)===p)unterwegs.delete(f.id)};F.setze(f.id,p).then(()=>{an();zeichne()},e=>{an();fehler(e)});zeichne()}
  else{zug=null;zeichne();if(e.type==='pointerup'&&!gesagt){an=f.id;oeffne(true);zeichne();T.querySelector('.an')?.scrollIntoView({block:'nearest'})}}
};
addEventListener('pointerup',lass,true);addEventListener('pointercancel',lass,true);
svg.addEventListener('click',e=>{
  if(klickWeg){klickWeg=false;e.stopPropagation();return}
  if(!mess)return;e.stopPropagation();if(unten&&Math.hypot(e.clientX-unten[0],e.clientY-unten[1])>6)return;
  if(e.detail>1){mess.fertig=mess.P.length>1;messBild();return}if(mess.fertig)mess=leer();const p=messPunkt(e),l=mess.P.at(-1);if(l&&Math.hypot(p.x-l.x,p.y-l.y)<6*K.sicht.z){mess.fertig=mess.P.length>1;messBild();return} // noch einmal auf den letzten Punkt: fertig, kein Stück von 0 m
  if(mess.P.length)mess.W.push(wegVon(mess.P.at(-1),p,e.shiftKey));mess.P.push(p);messBild();
},true);
svg.addEventListener('dblclick',e=>{if(mess||e.target.closest?.('.fig'))e.stopPropagation()},true);

/* ---------- Messen ---------- */
let mess=null;const leer=()=>({P:[],W:[],maus:null}); // P: angeklickte Punkte, W: die Wege dazwischen
const messPunkt=e=>{const g=e.target.closest?.('.fig'),f=g&&L.find(f=>f.id===g.dataset.fig);if(f)return{x:f.x,y:f.y};const p=drin(punktBei(e)),o=rasten(p);return o?{x:o.x,y:o.y}:p};
function messBild(maus){
  if(!mess)return strecke([]);mess.maus=maus;const vor=maus&&!mess.fertig&&mess.P.length,P=vor?[...mess.P,maus]:mess.P,W=vor?[...mess.W,wegVon(mess.P.at(-1),maus)]:mess.W;if(!W.length)return strecke(P);
  const summe=weite(W.reduce((a,w)=>a+w.m,0)),l=W.at(-1),art=w=>w.luft?'Luftlinie':'Straße';
  strecke(P,W,W.length>1?[W.every(w=>w.luft===l.luft)?`${summe} ${art(l)}`:`${summe} gesamt`,`letztes Stück ${weite(l.m)} ${art(l)}`,...zeiten(W)]:[...l.luft?[summe+' Luftlinie']:[summe+' Straße',weite(laenge(...P))+' Luftlinie'],...zeiten(W)])}
// Umschalttaste gedrückt oder losgelassen: die Vorschau wechselt sofort, auch wenn die Maus stillsteht
for(const t of['keydown','keyup'])addEventListener(t,e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))karte.classList.remove('maus');if(e.key!=='Shift'||e.repeat)return;umschalt=t==='keydown';if(zug?.weit)zugBild();else if(mess?.maus)messBild(mess.maus)});
function messen(ein){if(ein)oeffne(false);mess=ein?leer():null;karte.classList.toggle('misst',ein);werk.querySelector('[data-fig-tu=messen]').setAttribute('aria-pressed',ein);messBild();if(ein)F.sag('Klicke auf der Karte zwei oder mehr Punkte an. Mit gedrückter Umschalttaste misst du Luftlinie. Die Reisezeiten sind ungefähr. Escape beendet das Messen.','info')}
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(zug)lass({type:'abbruch'});else if(mess)mess.P.length?(mess=leer(),messBild()):messen(false);else if(!$('figtafel').hidden)oeffne(false)});

/* ---------- Tafel mit allen Figuren ---------- */
const werk=document.createElement('div');werk.id='werk';werk.innerHTML='<button data-fig-tu="tafel" aria-pressed="false" aria-controls="figtafel">Figuren</button><button data-fig-tu="messen" aria-pressed="false" title="Entfernungen messen">Messen</button>';karte.append(werk);
const T=document.createElement('section');T.id='figtafel';T.hidden=true;T.setAttribute('aria-label','Figuren');
T.innerHTML=`<header><b>Figuren</b><button data-fig-tu="zu">Schließen</button></header>${F.leitung?'<div id="figneu" hidden><h3>NSC dazusetzen</h3><input id="figsuche" type="search" placeholder="Name des Akteurs oder freier Name" aria-label="NSC suchen oder benennen" autocomplete="off"><div id="figtreffer"></div></div>':''}<div id="figliste"></div>`;karte.append(T);
const kurz=f=>(f.name||'?').trim().slice(0,2).toUpperCase(), bild=f=>f.bild?`<img src="${esc(f.bild)}" alt="" data-kurz="${esc(kurz(f))}">`:`<i>${esc(kurz(f))}</i>`;
T.addEventListener('error',e=>{if(!e.target.dataset?.kurz)return;const i=document.createElement('i');i.textContent=e.target.dataset.kurz;e.target.replaceWith(i)},true);
const knopf=(tu,id,t)=>`<button data-fig-tu="${tu}" data-id="${esc(id)}">${esc(t)}</button>`;
function zeile(f){
  const o=K.ort, dort=o&&f.da&&Math.hypot(o.x-f.x,o.y-f.y)<.02, name=esc(f.name||'Unbekannt');
  const text=f.da?`<button class="fw" data-fig-tu="hin" data-id="${esc(f.id)}" title="Auf der Karte zeigen"><b>${name}</b><small>${esc(wo(f))}</small></button>`:`<span class="fw"><b>${name}</b><small>Nicht auf der Karte</small></span>`;
  const tu=!f.mein?'':(f.da?'':knopf('setze',f.id,'Auf die Karte'))+(o&&!dort?knopf('dorthin',f.id,`Zu: ${o.n.length>22?o.n.slice(0,21)+'…':o.n}`):'')+(f.da&&F.leitung&&K.leit?knopf(f.verborgen?'zeige':'verbirg',f.id,f.verborgen?'Spielern zeigen':'Verbergen'):'')+(f.da?knopf('weg',f.id,'Entfernen'):'');
  return`<div class="fzeile${an===f.id?' an':''}"${f.mein?` draggable="true" data-zug="${esc(f.id)}"`:''}>${bild(f)}${text}${tu?`<div class="ft">${tu}</div>`:''}</div>`}
function tafel(){
  const A=F.eigene(),ich=new Set(A.map(f=>f.id)),B=L.filter(f=>!ich.has(f.id)&&f.spieler),N=L.filter(f=>!ich.has(f.id)&&!f.spieler);
  $('figliste').innerHTML=(A.length?`<h3>${F.leitung?'Charaktere der Spieler':'Deine Figuren'}</h3>${A.map(zeile).join('')}`:`<p>${F.leitung?'Noch hat kein Spieler einen Charakter. Das stellst du in Foundry in der Benutzerkonfiguration des Spielers ein.':'Dir ist noch kein Charakter zugewiesen. Das stellt die Spielleitung in Foundry in deiner Benutzerkonfiguration ein.'}</p>`)
    +(B.length?`<h3>${F.leitung?'Weitere Figuren von Spielern':'Andere aus dem Team'}</h3>${B.map(zeile).join('')}`:'')+(N.length?`<h3>${F.leitung?'NSCs':'Sonst auf der Karte'}</h3>${N.map(zeile).join('')}`:'')
    +(A.length||F.leitung?'<p>Zieh eine Figur aus dieser Liste oder einen Akteur aus der Seitenleiste von Foundry auf die Karte.</p>':'')+(F.leitung?'<p>NSCs, die du in „Leitung“ ablegst, sind erst verborgen. In „Spiel“ sehen alle sie sofort.</p>':'')+(L.some(f=>f.mein)?'<p>Mit gedrückter Umschalttaste siehst du beim Bewegen die Luftlinie statt der Straße. Die Reisezeiten sind ungefähr, ohne Kontrollen und Pannen.</p>':'');
  if(F.leitung){$('figneu').hidden=!K.leit;treffer()}
}
function treffer(){const q=$('figsuche').value.trim(),A=F.suche(q);$('figtreffer').innerHTML=q?A.map(f=>`<div class="fzeile" draggable="true" data-zug="${esc(f.id)}">${bild(f)}<span class="fw"><b>${esc(f.name)}</b></span><div class="ft">${knopf('nsc',f.id,'Verborgen dazusetzen')}</div></div>`).join('')+`<p>${knopf('frei','',`„${q.slice(0,40)}“ ohne Akteur dazusetzen`)}</p>`:''}
function oeffne(ein){T.hidden=!ein;karte.classList.toggle('figoffen',ein);if(ein&&mess)messen(false);werk.children[0].setAttribute('aria-pressed',ein);if(ein)tafel();else if(an){an=null;zeichne()}}
// Versatz in Pixeln von der Kartenmitte zur Mitte dessen, was die Tafel frei lässt
function versatz(){if(T.hidden)return[0,0];const r=svg.getBoundingClientRect(),t=T.getBoundingClientRect(),l=t.left-r.left,o=t.top-r.top;return l>150?[(l-r.width)/2,0]:o>150?[0,(o-r.height)/2]:[0,0]}
const fliege=(x,y)=>{const z=Math.min(K.sicht.z,.2),[a,b]=versatz();K.flieg(x-a*z,y-b*z,z)};
const mitte=()=>{if(K.ort)return{x:K.ort.x,y:K.ort.y};const s=K.sicht,[a,b]=versatz(),p={x:s.cx+a*s.z,y:s.cy+b*s.z};return gebiet(p)?p:naechster(p,1/0)}; // neue Figuren stehen am gewählten Ort oder in der Mitte des sichtbaren Ausschnitts. Liegt dort nur Umland, beim nächsten Ort
const TU={
  tafel(){if(T.hidden)K.zettelZu?.();oeffne(T.hidden)}, zu(){oeffne(false)}, messen(){if(!mess)K.zettelZu?.();messen(!mess)},
  hin(id){const f=L.find(f=>f.id===id);if(!f)return;an=id;zeichne();fliege(f.x,f.y)},
  setze(id){an=id;return F.setze(id,drin(mitte()))}, dorthin(id){const o=K.ort;an=id;return F.setze(id,o).then(()=>fliege(o.x,o.y))},
  verbirg(id){return F.verbirg(id,true)}, zeige(id){return F.verbirg(id,false)}, weg(id){if(an===id)an=null;return F.weg(id)},
  nsc(id){$('figsuche').value='';an=id;return F.setze(id,drin(mitte()),true)}, frei(){const n=$('figsuche').value;$('figsuche').value='';return F.neu(n,drin(mitte()),true)}
};
karte.addEventListener('click',async e=>{const b=e.target.closest('[data-fig-tu]');if(!b)return;const tastatur=!e.detail,id=b.dataset.id;try{await TU[b.dataset.figTu](id);zeichne();if(tastatur&&id&&!b.isConnected)T.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true})}catch(e){fehler(e)}});
$('figsuche')?.addEventListener('input',treffer);

/* ---------- Auf die Karte ziehen: Akteure aus der Seitenleiste von Foundry oder Zeilen aus der Tafel ---------- */
T.addEventListener('dragstart',e=>{const id=e.target.closest?.('[data-zug]')?.dataset.zug;if(id)e.dataTransfer.setData('text/plain',JSON.stringify(id.startsWith('a-')?{type:'Actor',uuid:'Actor.'+id.slice(2)}:{type:'SchattenBerlinFigur',id}))});
const nimmt=an=>karte.classList.toggle('nimmt',an);
karte.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('text/plain')){e.preventDefault();e.dataTransfer.dropEffect='copy';nimmt(!e.target.closest('#figtafel'))}});
karte.addEventListener('dragleave',e=>{if(!karte.contains(e.relatedTarget))nimmt(false)});addEventListener('dragend',()=>nimmt(false));
karte.addEventListener('drop',async e=>{
  nimmt(false);let d;try{d=JSON.parse(e.dataTransfer.getData('text/plain'))}catch{return}if(!['Actor','SchattenBerlinFigur'].includes(d?.type))return;e.preventDefault();if(e.target.closest('#figtafel'))return;
  const m=/^Actor\.(\w+)$/.exec(d.uuid??''),f=d.type==='Actor'?m&&F.kenne(m[1]):L.find(f=>f.id===d.id);if(!f)return F.sag('Dieser Akteur liegt nicht in der Welt. Bitte importiere ihn zuerst aus dem Kompendium.');
  if(!f.mein)return F.sag('Dieser Akteur gehört dir nicht.');
  // Ein neuer NSC ist verborgen, wenn der GM ihn in „Leitung“ ablegt. In „Spiel“ sehen ihn alle, denn das ist die Ansicht der Spieler.
  const neu=!f.da&&!f.spieler&&F.leitung,p=drin(punktBei(e)),o=rasten(p);an=f.id;
  try{await F.setze(f.id,o??p,neu?K.leit:!f.da?false:undefined);zeichne();if(neu)F.sag(K.leit?`${f.name} steht verborgen auf der Karte.`:`${f.name} steht auf der Karte, alle können die Figur sehen.`,'info')}catch(e){fehler(e)}
});

K.beiSicht=()=>{if(K.sicht.z!==zStand)ordne()};K.beiSeite=zeichne;
F.hoere(zeichne);zeichne();window.WERKZEUG={el,setz,esc,punktBei,naechster,drin,gebiet,wo,karte,werk,ebene:E,ruhe(){oeffne(false);if(mess)messen(false)}}; // für szenen.js und runde.js
setTimeout(()=>WEGE.lade().catch(e=>F.sag(e.message+' Entfernungen sind solange Luftlinie.')),1500); // erst soll die Karte stehen
}
