// Szenen an Orten, nur für den GM im Foundry-Fenster. Verknüpft wird auf der Seite eines Orts in „Leitung“ oder indem man eine Szene
// aus der Seitenleiste von Foundry auf den Ort zieht.
if(BRUECKE.szenen){
const S=BRUECKE.szenen, K=window.KARTE, {el,setz,esc,punktBei,naechster,karte,ebene}=window.WERKZEUG, T=document.getElementById('tafel');
let karten=[]; // spielbare Karten aus dem Kartenpaket und den Zusatzpaketen
let fehlen=null, ohneOrt=[], gezaehlt=false; // Figuren und eigene Orte aus den Paketen, die es in der Welt nicht gibt, fehlen ist null ohne Figurenpaket. Gezählt wird, sooft „Stadt“ aufgeht
const zaehle=()=>{gezaehlt=true;Promise.all([S.figurenFehlen(),S.ohneOrt()]).then(([n,L])=>{fehlen=n;ohneOrt=L;zeichne()},()=>{})};
let bilder={}; // Nummer des Orts → Stimmungsbild aus dem Paket: {src, hinweis}
const marken=el('g',{});ebene.prepend(marken);
const knopf=(tu,t,v='')=>`<button data-sz="${tu}" data-v="${esc(v)}">${esc(t)}</button>`;
// Große Gelände haben mehrere Karten: je Zeile eine, der gemeinsame Anfang des Namens steht nicht jedes Mal davor
let auf=false; // bleibt offen, wenn sich etwas ändert
const zeilen=(L,name)=>`<ul>${L.map(k=>`<li><span>${esc(name(k))}</span>${knopf('karteIch','Für mich',k.id)+knopf('karteAlle','Für alle',k.id)}</li>`).join('')}</ul>`;
const mehrere=L=>`<details${auf?' open':''}><summary>${L.length} spielbare Karten</summary>${zeilen(L,k=>k.name.replace(/^[^:]+: /,''))}</details>`;
// Allzweck-Karten für einen Ort ohne eigene Karte, die zu seiner Art passenden zuerst
function vorlagen(o,kampf){
  const L=karten.filter(k=>k.vorlage), P=L.filter(k=>k.vorlage.includes(o.kat)), W=L.filter(k=>!P.includes(k)), gruppe=(name,L)=>L.length?`<optgroup label="${name}">${L.map(k=>`<option value="${esc(k.id)}">${esc(k.name)}</option>`).join('')}</optgroup>`:'';if(!L.length)return'';
  return`<b>${kampf?'Karte für einen Kampf':'Allzweck-Karte'}</b><p>${kampf?'Bricht hier ein Kampf aus, wechselst du mit „Kampfkarte“ oben im Bild auf diese Karte.':'Der Ort bekommt eine eigene Kopie. Was dort passiert, bleibt dort.'}</p><select id="vorlagenwahl" aria-label="Allzweck-Karte für diesen Ort">${gruppe('Passt zum Ort',P)}${gruppe(P.length?'Weitere':'Alle',W)}</select><div>${knopf('vorlage','Für diesen Ort anlegen')}</div>`;
}
// Stimmungsbild: eines aus dem Paket oder ein eigenes des GM
function stimmungsbild(o,v){
  const B=bilder[o.nr], hat=v?.bild||S.weitere(o.id).some(s=>s.bild);
  return`<b>Stimmungsbild</b><p>${hat?'Mit einem anderen Bild bekommt der Ort eine weitere Szene. Sie geht dann bei der Ankunft auf.':'Ein Bild, das als Szene den ganzen Bildschirm füllt, ohne Raster und Token. Gut für Orte, an denen vor allem geredet wird.'}</p><div>${B&&v?.bild!=='paket:'+o.nr?knopf('bild','Mitgeliefertes Bild nehmen'):''}${knopf('eigenes',hat?'Anderes Bild wählen':'Eigenes Bild wählen')}</div>`;
}
const weitere=o=>{const W=S.weitere(o.id);return W.length?`<b>Weitere Szenen hier</b><ul>${W.map(s=>`<li><span>${esc(s.name)}</span>${knopf('szeneIch','Für mich',s.id)+knopf('szeneAlle','Für alle',s.id)}</li>`).join('')}</ul>`:''};
function zeichne(){
  const A=S.alle();marken.textContent='';if(K.leit)for(const v of A)setz(el('path',{d:'M-17-17H13L17-13V17H-17Z'},el('g',{class:'fmarke szmarke'},marken)).parentNode,v.x,v.y);
  document.getElementById('szene')?.remove();const o=K.ort, h=T.querySelector('h2');if(!K.leit)return;
  if(!o){
    const frei=karten.filter(k=>k.vorlage), eigen=karten.filter(k=>!k.vorlage), da=karten.filter(k=>S.hatKarte(k.id)).length, fort=S.verstaute(), lager=fort.length, fern=eigen.filter(k=>!K.orte.some(o=>o.nr===k.nr)); // fern: außerhalb Berlins, also ohne Ort
    const B=Object.keys(bilder), offen=B.filter(nr=>!S.hatBild(nr)).length;
    if(h?.textContent==='Stadt'&&!gezaehlt)zaehle();
    if(h?.textContent==='Stadt'&&(karten.length||B.length||fehlen!==null)){const s=document.createElement('section');s.id='szene';s.innerHTML=`${karten.length?`<b>Spielbare Karten in Foundry</b><p>${eigen.length===1?'Eine Karte steht':eigen.length+' Karten stehen'} bereit. Als Szene kommt eine Karte erst in die Welt, wenn du sie öffnest oder eine Figur dort ankommt. ${S.raeumtAuf()?'Fünf Minuten, nachdem alle weg sind, wird sie verstaut, mit allem, was dort steht. So bleibt das Anmelden schnell.':'Von selbst wird gerade nichts verstaut. Das schaltest du in den Einstellungen von Schatten-Berlin ein.'}</p><p>Löschst du eine Karte in der Seitenleiste, entsteht sie beim nächsten Öffnen neu, ohne das, was dort passiert ist.</p><p>Gerade als Szene da: ${da}. Verstaut: ${lager}.</p><div>${da?knopf('raeumen','Verlassene jetzt verstauen'):''}${da||S.alle().some(v=>v.spielbar&&v.da)?knopf('licht','Licht, Türen, Ausgänge'):''}</div>${lager?`<details><summary>Verstaute Karten</summary><ul>${fort.map(s=>`<li><span>${esc(s.name)}</span>${knopf('szeneIch','Für mich',s.id)}</li>`).join('')}</ul></details>`:''}${fern.length?`<b>Karten außerhalb Berlins</b>${zeilen(fern,k=>k.name)}`:''}${frei.length?`<b>Allzweck-Karten</b><p>Auf der Seite eines Orts, der noch keine Szene hat, legst du davon eine eigene Kopie an. Ohne Ort öffnest du sie hier.</p>${zeilen(frei,k=>k.name)}`:''}`:''}${B.length?`<b>Stimmungsbilder</b><p>${B.length-offen} von ${B.length} ${B.length===1?'ist':'sind'} als Szene angelegt.</p>${offen?`<div>${knopf('bilder','Alle Stimmungsbilder anlegen')}</div>`:''}`:''}${fehlen?.length?`<b>Figuren aus dem Paket</b><p>${fehlen.length<4?`${fehlen.map(esc).join(', ')} ${fehlen.length>1?'fehlen':'fehlt'}`:fehlen.length+' Figuren fehlen'} noch in dieser Welt.</p><div>${knopf('figuren',fehlen.length===1?'Figur anlegen':'Figuren anlegen')}</div>`:''}${ohneOrt.length?`<b>Eigene Orte aus dem Paket</b><p>Nicht mehr auf der Stadtkarte: ${ohneOrt.map(esc).join(', ')}.</p><div>${knopf('orte','Wieder auf die Karte setzen')}</div>`:''}<b>Neue Fassungen</b><p>Vergleicht Karten und Figuren in deiner Welt mit den geladenen Paketen. Du entscheidest, was erneuert wird.</p><div>${knopf('veraltet','Nach Veraltetem suchen')}</div>`;h.after(s)}
    if(h?.textContent==='Grundrisse'){const s=document.createElement('section');s.id='szene';s.innerHTML=`<b>Szenen in Foundry</b><p>Legt jeden Plan im richtigen Maßstab als Szene an und verknüpft ihn mit seinem Ort.</p><div>${knopf('alle','Alle Grundrisse als Szenen anlegen')}</div>`;h.after(s)}return}
  const v=A.find(v=>v.ort===o.id), plan=Object.keys(PLAENE).find(k=>PLAENE[k][2]===o.nr), spiel=karten.filter(k=>k.nr!=null&&k.nr===o.nr), eine=spiel.length===1?spiel[0]:null, s=document.createElement('section');s.id='szene';
  s.innerHTML=`<b>Szene in Foundry</b>${v?`<p>${v.szene?esc(v.szene):'Die verknüpfte Szene gibt es nicht mehr.'}</p>${v.szene&&!v.da?`<p>${v.verstaut?'Verstaut, mit allem, was dort steht. Beim Öffnen kommt sie nach ein paar Sekunden zurück.':'Wird angelegt, sobald du sie öffnest oder eine Figur hier ankommt.'}</p>`:''}<div>${v.szene?knopf('ansehen','Nur für mich öffnen')+knopf('oeffne','Für alle öffnen'):''}${v.da&&v.spielbar?knopf('schliesse','Schließen und verstauen'):''}${v.verstaut?knopf('zurueck','Zurücksetzen'):''}${knopf('loese','Verknüpfung lösen')}${eine&&!v.spielbar?knopf('spielbar','Spielbare Karte anlegen',eine.id):''}</div>`
    :`<p>Kommt hier die Figur eines Spielers an, fragt dich Foundry, ob die Szene aufgehen soll.</p><select id="szenenwahl" aria-label="Szene für diesen Ort"><option value="">Szene wählen</option>${S.liste().map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>${plan||eine?`<div>${eine?knopf('spielbar','Spielbare Karte anlegen',eine.id):''}${plan?knopf('plan','Grundriss als Szene anlegen',plan):''}</div>`:''}`}${v?.bild&&bilder[o.nr]?.hinweis&&v.bild==='paket:'+o.nr?`<p>${esc(bilder[o.nr].hinweis)}</p>`:''}${spiel.length>1?mehrere(spiel):''}${weitere(o)}${spiel.length||v&&!v.bild&&!v.kopie?'':stimmungsbild(o,v)}${spiel.length||v&&(!v.bild||S.weitere(o.id).some(s=>!s.bild))?'':vorlagen(o,!!v)}`;
  (T.querySelector('.titel+p')??T.querySelector('.titel')??T.firstElementChild).after(s);
}
const versuch=async f=>{try{await f();zeichne()}catch(e){S.sag(e?.message||'Das hat nicht geklappt.','error');zeichne()}};
const verbinde=(o,id)=>versuch(async()=>{await S.setze(o,id);S.sag(`${o.n} öffnet jetzt die Szene „${S.liste().find(s=>s.id===id).name}“.`)});
const TU={
  alle:()=>S.grundrisse(), raeumen:()=>S.raeumen(), schliesse:o=>S.schliesse(o.id), zurueck:o=>S.zuruecksetzen(o.id), licht:()=>S.licht(),
  ansehen:o=>S.ansehen(o.id), oeffne:o=>S.oeffne(o.id), loese:o=>S.loese(o.id),
  async spielbar(o,k){const {name,neu}=await S.spielbar(o,k);S.sag(neu?`Die Szene „${name}“ ist angelegt, mit Wänden, Türen, Licht und einem Journal, das nur du siehst.`:`Die Szene „${name}“ gibt es schon.`)},
  async bild(o){const {name,neu}=await S.bild(o);S.sag(`Die Szene „${name}“ ${neu?'ist angelegt und':'gab es schon, sie ist wieder'} mit ${o.n} verknüpft.`)},
  async eigenes(o){const p=await window.BRUECKE.runde.waehleBild();if(!p)return;const {name}=await S.bild(o,p);S.sag(`Die Szene „${name}“ zeigt jetzt dein Bild und ist mit ${o.n} verknüpft.`)},
  bilder:()=>S.alleBilder(), figuren:async()=>{await S.figurenAnlegen();gezaehlt=false}, orte:async()=>{await S.holeOrte();gezaehlt=false}, veraltet:()=>S.veraltetes(), szeneIch:(o,id)=>S.szeneAnsehen(id), szeneAlle:(o,id)=>S.szeneOeffnen(o.id,id),
  async vorlage(o){const {name,neu,kampf}=await S.vorlage(o,document.getElementById('vorlagenwahl').value);S.sag(kampf?`Die Szene „${name}“ ist als Kampfkarte da. Bei der Ankunft geht weiter das Stimmungsbild auf.`:neu?`Die Szene „${name}“ ist angelegt und mit ${o.n} verknüpft.`:`Die Szene „${name}“ gab es schon, sie ist wieder mit ${o.n} verknüpft.`)},
  karteIch:(o,k)=>S.karteAnsehen(k), karteAlle:(o,k)=>S.karteOeffnen(k),
  async plan(o,k){const n=await S.plan(o,PLAENE[k][1],PLAENE[k][0]);S.sag(`Die Szene „${n}“ ist angelegt und mit ${o.n} verknüpft. Auf dem Plan stehen auch Legende und Beschriftung, sieh ihn dir an, bevor die Spieler ihn sehen.`)}
};
T.addEventListener('click',e=>{const b=e.target.closest('[data-sz]'),o=K.ort;if(!b)return;b.disabled=b.dataset.sz!=='eigenes';/* den Bildwähler kann man wortlos schließen */versuch(()=>TU[b.dataset.sz](o,b.dataset.v))});
T.addEventListener('click',e=>{const d=e.target.closest('#szene summary')?.parentNode;if(d)auf=!d.open});
T.addEventListener('change',e=>{if(e.target.id==='szenenwahl'&&e.target.value&&K.ort)verbinde(K.ort,e.target.value)});
// Szene aus der Seitenleiste von Foundry auf einen Ort oder auf seine Seite ziehen
T.addEventListener('dragover',e=>{if(K.ort&&e.dataTransfer?.types.includes('text/plain')&&!e.target.closest('textarea'))e.preventDefault()});
for(const wo of[karte,T])wo.addEventListener('drop',e=>{
  let d;try{d=JSON.parse(e.dataTransfer.getData('text/plain'))}catch{return}if(d?.type!=='Scene')return;e.preventDefault();
  const m=/^Scene\.(\w+)$/.exec(d.uuid??'');if(!m)return S.sag('Diese Szene liegt nicht in der Welt. Bitte importiere sie zuerst aus dem Kompendium.','warn');
  const o=wo===T?K.ort:naechster(punktBei(e),20*K.sicht.z);if(!o)return S.sag('Lass die Szene direkt auf einem Ort los. Am besten zoomst du vorher näher heran.','warn');verbinde(o,m[1]);
});
const vorher=K.beiSeite;K.beiSeite=()=>{vorher?.();gezaehlt=false;zeichne()};S.hoere(zeichne);zeichne();
S.plaene(Object.values(PLAENE).map(([name,datei,nr])=>({name,datei,o:K.orte.find(o=>o.nr===nr)})),K.orte);
for(const f of[async()=>{karten=await S.karten()},async()=>{bilder=await S.bilder()}])f().then(zeichne,e=>S.sag(e.message,'warn'));
}
