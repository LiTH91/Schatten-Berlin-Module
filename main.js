// Schatten-Berlin in Foundry: ein Knopf für alle öffnet die Karte in einem Fenster. Die Karte läuft für sich in einem iframe.
import {figuren} from './figuren.js';
import {szenen} from './szenen.js';
import {karten,vorhaenge} from './karten.js';
import {runde} from './runde.js';
import {commlink} from './commlink.js';
import {post} from './post.js';
import {ansichten} from './ansichten.js';
import {mitsicht} from './mitsicht.js';
import {empfang} from './empfang.js';
import {eigeneTasten,klartext,klage} from './klartext.js';
import {hol} from './spaeter.js';
// Von hier aus gerufen, laden alle Teile für den Start gleichzeitig statt einer nach dem anderen. Was erst später gebraucht wird, holt spaeter.js:
// heim.js, vorrat.js und seite.js, sobald der Browser nach dem Anmelden Luft hat, emojis.js kurz danach, ansichtbild.js mit Astral und Matrix, paket.js, akteure.js und beleben.js nur beim GM.
import './gruppen.js';import './nummern.js';import './standort.js';import './reaktionen.js';import './aufraeumen.js';import './aendern.js';import './uhr.js';import './lauf.js';
import './gebiete.js';import './ausgaenge.js';import './lager.js';import './stimmung.js';

const ID='schatten-berlin-karte', ORT=new URL('.',import.meta.url).href; // so stimmt der Pfad auch hinter einem Vorsatz oder bei einem Anbieter
const {ApplicationV2}=foundry.applications.api, NETZ='netz.js';
// Zeitmarken für messen.js, nur wenn sie in diesem Browser eingeschaltet sind
const MISST=(()=>{try{return localStorage.getItem(ID+'.messen')==='1'}catch{return false}})(), marke=n=>{if(MISST&&!performance.getEntriesByName(`${ID}.${n}`).length)performance.mark(`${ID}.${n}`)};
if(MISST){hol('./messen.js').then(m=>m.beginne()).catch(()=>{});for(const[h,n]of[['init','init'],['setup','setup'],['ready','ready'],['canvasReady','szene']])Hooks.once(h,()=>marke(n))}
const messen=(an=true)=>{an?localStorage.setItem(ID+'.messen','1'):localStorage.removeItem(ID+'.messen');return an?'Eingeschaltet, nur in diesem Browser. Lade Foundry mit F5 neu, danach zeigt api.messwerte() die Zahlen.':'Ausgeschaltet.'}, messwerte=async()=>(await hol('./messen.js')).bericht(ID);

/* ---------- Speicher: Datum für alle, Notizen nur für die Leitung. Die Karte spricht ihn an wie ihren eigenen. ---------- */
const hoerer=new Set();
const stand=()=>{
  const docs=[], dazu=(id,d)=>docs.push({id,data:()=>d}), datum=game.settings.get(ID,'datum');
  dazu('stand',{v:2,datum});
  if(game.user.isGM)for(const [id,d] of Object.entries(game.settings.get(ID,'notizen')??{}))dazu(id,d);
  return{docs,metadata:{fromCache:false,hasPendingWrites:false}};
};
const melde=()=>{for(const f of hoerer)f(stand())};
let reihe=Promise.resolve(); // nacheinander, damit sich zwei schnelle Änderungen nicht überholen
const schreibe=f=>{
  if(!game.user.isGM)return Promise.reject({code:'invalid_argument'});
  const p=reihe.then(f);reihe=p.catch(()=>{});return p;
};
const notiz=(id,d)=>schreibe(()=>{const N={...game.settings.get(ID,'notizen')};if(d)N[id]=d;else delete N[id];return game.settings.set(ID,'notizen',N)});
const speicher={
  collection:()=>({onSnapshot(f){hoerer.add(f);queueMicrotask(()=>f(stand()));return()=>hoerer.delete(f)}}),
  doc(pfad){const id=pfad.split('/')[1];return{set:d=>id==='stand'?schreibe(()=>game.settings.set(ID,'datum',d.datum)):notiz(id,d),delete:()=>notiz(id,null)}}
};

const FIGUREN=figuren(ID,schreibe), KARTEN=karten(ID,{paket:()=>paket()}), SZENEN=szenen(ID,schreibe,{figuren:FIGUREN,karten:KARTEN,paket:()=>paket(),bildpaket:()=>game.settings.get(ID,'stimmung'),fenster:()=>offen(),stadt:ort=>zeigeOrt(ort),vorrat:{figurenFehlen:async()=>{await figurenpaket();return AKTEURE.geladen()?AKTEURE.fehlen():null},figurenAnlegen:()=>alleAkteure(),veraltetes:()=>frageNeustand(true)}}), RUNDE=runde(ID,schreibe,{folge:(...a)=>SZENEN.folge(...a)}), COMMLINK=commlink(ID,{netz:()=>EMPFANG.lage()}), EMPFANG=empfang(ID,{figur:u=>COMMLINK.figur(u),geraet:u=>COMMLINK.geraet(u)}), POST=post(ID,{leitung:()=>COMMLINK.modus()==='leit',figur:COMMLINK.figur,farbe:COMMLINK.farbe,oeffnen:()=>oeffnen(),netz:u=>EMPFANG.lage(u),gehe:k=>HEIM?.zeige(k),karte:()=>offen()?.karte,ladeKarte:()=>ladeKarte(),decke:(id,zu)=>RUNDE.fuerKarte.verbirg(id,zu),eigene:()=>RUNDE.fuerKarte.orte(),position:()=>{const a=COMMLINK.figur(game.user);return a&&FIGUREN.fuerKarte.liste().find(f=>f.id==='a-'+a.id&&f.da)}}), ANSICHTEN=ansichten(ID,{karten:KARTEN,gewechselt:()=>MITSICHT.wechsel()}), MITSICHT=mitsicht(ID,{normal:()=>ANSICHTEN.jetzt()==='normal'});

// Startbildschirm und Apps, erst mit dem Fenster
let HEIM=null;
async function apps(){
  hol('./emojis.js').catch(()=>{});const {heim}=await hol('./heim.js'); // die Bilder der Reaktionen dürfen etwas später kommen
  if(!HEIM){HEIM=heim(ID,{COMMLINK,EMPFANG,POST,runde:RUNDE.fuerKarte,figuren:FIGUREN.fuerKarte,karte:()=>offen()?.karte,ladeKarte:()=>ladeKarte(),geladen:()=>!!paket()});HEIM.anmelden()}
}
// Figuren aus dem Paket und „Karte beleben“, nur für die Spielleitung
let AKTEURE=null, BELEBEN=null;
const figurenpaket=async()=>AKTEURE??=(await hol('./akteure.js')).akteure(ID);
// Veraltete Szenen und Figuren, nach jedem Laden und auf Knopfdruck
let NEUSTAND=null;
async function frageNeustand(alles=false){
  try{const [A,{neustand}]=await Promise.all([figurenpaket(),hol('./neustand.js')]);NEUSTAND??=neustand(ID,{karten:KARTEN,akteure:A,nacheinander:schreibe});return await NEUSTAND(alles)}catch(e){klage(ID,e);return 0}
}
async function belebe(...a){
  try{const [A,{beleben}]=await Promise.all([figurenpaket(),hol('./beleben.js')]);BELEBEN??=beleben(ID,{karten:KARTEN,akteure:A})}catch(e){return void klage(ID,e)}
  return BELEBEN(...a);
}

/* ---------- Paket mit Texten und Bildern. Es liegt bei der Welt, nicht im Modul, und übersteht so jede Aktualisierung. ---------- */
const paket=()=>{const P=game.settings.get(ID,'paket');return P?.dateien?.['spiel.json']?P:null};
const adresse=p=>new URL(p,document.baseURI).href;
let laedt=false;
const FACH={'schatten-berlin-figuren':'akteure','schatten-berlin-logos':'logos','schatten-berlin-stimmung':'stimmung','schatten-berlin':'paket'}; // Art des Pakets → Einstellung der Welt, die Karten verwaltet KARTEN
const schonDa=P=>(P.art==='schatten-berlin-karten'?KARTEN.lager().find(L=>L.zusatz===P.zusatz):game.settings.get(ID,FACH[P.art]))?.dateien; // gleichartiges Paket, das diese Welt schon hat
async function figurenDa(P){
  await figurenpaket();await AKTEURE.ablegen(P);const n=await AKTEURE.bilder();if(n)ui.notifications.info(`${n===1?'Eine Figur, die du schon hast, hat':n+' Figuren, die du schon hast, haben'} ein neues Porträt.`);
}
async function lade(datei,sag){
  if(!game.user.isGM)return;if(laedt)throw new Error('Das Paket wird gerade schon geladen.');
  if(game.user.can?.('FILES_UPLOAD')===false)throw new Error('Dir fehlt in dieser Welt das Recht „Dateien hochladen“. Du findest es unter „Benutzerrechte konfigurieren“.');
  laedt=true;
  try{const {ladePakete}=await hol('./paket.js'), L=await ladePakete(datei,`worlds/${game.world.id}/${ID}`,sag,schonDa), [P]=L;
    if(L.length>1){
      for(const P of L)await(P.art==='schatten-berlin-figuren'?figurenDa(P):P.art==='schatten-berlin-karten'?KARTEN.ablegen(P):game.settings.set(ID,FACH[P.art],P));
      ui.notifications.info('Das Sammelpaket ist geladen.');frageAlles().catch(e=>{console.error(ID,e);ui.notifications.error(e.message)});return;
    }
    if(P.art==='schatten-berlin-figuren'){await figurenDa(P);ui.notifications.info('Das Figurenpaket ist geladen.');frageAkteure().catch(e=>{console.error(ID,e);ui.notifications.error(e.message)});return}
    if(P.art==='schatten-berlin-logos'){await game.settings.set(ID,'logos',P);ui.notifications.info('Die Logos sind geladen. Du findest sie im Kommlink unter „Nachrichten“ bei „Neu“.');return}
    if(P.art==='schatten-berlin-stimmung'){await game.settings.set(ID,'stimmung',P);ui.notifications.info('Die Stimmungsbilder sind geladen.');frageBilder().catch(e=>{console.error(ID,e);ui.notifications.error(e.message)});return}
    const K=P.art==='schatten-berlin-karten';await(K?KARTEN.ablegen(P):game.settings.set(ID,'paket',P));ui.notifications.info(!K?'Texte und Bilder sind geladen.':P.zusatz?'Das Zusatzpaket mit Karten ist geladen.':'Die spielbaren Karten sind geladen.');if(K)frageKarten().catch(e=>console.error(ID,e))}
  finally{laedt=false}
}

/* ---------- Fenster ---------- */
class Karte extends ApplicationV2{
  static DEFAULT_OPTIONS={id:ID,window:{title:'Schatten-Berlin 2080',icon:'fa-solid fa-city',resizable:true},position:{width:1200,height:800}};
  bruecke=null;stand=null;laedt=null; // laedt: ein Versprechen, solange die Karte lädt oder da ist
  #arbeitet=false;#tausch=null;#brich=null;
  get rahmen(){return this.element?.querySelector('iframe')}
  get karte(){return this.rahmen?.contentWindow?.KARTE}
  async _renderHTML(){return null}
  // Das Fenster steht sofort. Der Rahmen für die Karte bleibt leer, bis jemand sie braucht.
  _replaceHTML(_,inhalt){
    if(this.rahmen)return; // einmal geladen, bleibt sie, wie sie ist
    const i=inhalt.ownerDocument.createElement('iframe');i.title='Karte von Berlin 2080';
    inhalt.replaceChildren(i);HEIM.haenge(inhalt);POST.haenge(inhalt);COMMLINK.haenge(inhalt);
  }
  /** Lädt die Karte, wenn sie noch nicht da ist, und liefert sie. Beliebig oft aufrufbar. null: Das Fenster ging inzwischen zu. Nach einem Fehler versucht der nächste Aufruf es noch einmal. */
  laden(){return this.laedt??=this.#lade().catch(e=>{this.laedt=this.bruecke=null;throw e})}
  async #lade(){
    this.#arbeitet=true;marke('karte-los');
    try{for(;;){
      const i=this.rahmen;if(!i||!this.element.isConnected)return null;
      const halt=new Promise(ja=>{this.#brich=ja});await Promise.race([this.#fuelle(i),halt]);await this.#tausch;
      if(!this.element?.isConnected)return null;if(this.rahmen!==i)continue; // ein neues Paket hat den Rahmen inzwischen ersetzt
      if(!this.karte)throw klartext('Die Karte ließ sich nicht laden. Versuch es gleich noch einmal.');COMMLINK.kleideKarte();marke('karte-da');return this.karte;
    }}finally{this.#arbeitet=false}
  }
  // Spieler laden nur die Datei ohne Geheimnisse
  async #texte(){
    const P=paket();if(!P)return{P:null};
    try{const r=await fetch(adresse(P.dateien[game.user.isGM?'leitung.json':'spiel.json']));if(!r.ok)throw Error(r.status);return{P,daten:await r.text()}}
    catch(e){console.error(ID,e);if(game.user.isGM)ui.notifications.warn('Texte und Bilder der Karte sind nicht mehr lesbar. Bitte lade das Paket noch einmal.');return{P:null}}
  }
  async #fuelle(i){
    const teile=Promise.all([hol('./karte/seite.js'),hol('./vorrat.js')]), texte=this.#texte(), [{SEITE,SKRIPTE},{hole}]=await teile, netz=hole(NETZ).catch(e=>{console.warn(ID,e);return null});if(this.rahmen!==i)return;
    let P=null;const B=this.bruecke={spiel:!game.user.isGM,vor:`${game.world.id}.`,use:async n=>n==='db'?speicher:null,paket:null,start:this.stand,daten:undefined,hole,lade,figuren:FIGUREN.fuerKarte,szenen:game.user.isGM?SZENEN.fuerKarte:null,runde:RUNDE.fuerKarte,teile:o=>POST.teileOrt(o),kopf:k=>{COMMLINK.kopf(k);HEIM?.bald();POST.bald()},
      verdeckt:()=>{const a=this.element?.dataset.app;return!!this.minimized||!!a&&a!=='karte'}};
    i.sbBruecke=B;
    i.sbBilder=new Proxy({},{get:(_,f)=>typeof f==='string'&&P?adresse(P.dateien[f.includes('/')?f:'bilder/'+f]??''):undefined});
    await new Promise((ja,nein)=>{
      // Die Seite und ihre kleinen Skripte laden, während die Straßen noch unterwegs sind. Danach laufen alle Skripte in ihrer Reihenfolge.
      // Die Straßen kommen als Text hinein, wenn der Browser sie schon hat. Fehlen sie, lädt die Seite die Datei wie jede andere.
      B.los=async d=>{
        try{
          const [T,text]=await Promise.all([texte,netz]);if(!d.defaultView)return;P=T.P;B.paket=P?.stand??null;B.daten=T.daten;
          let letztes;for(const f of SKRIPTE){const s=d.createElement('script');if(f===NETZ&&text)s.textContent=text;else{s.async=false;s.src=`${ORT}karte/${f}`;letztes=s}d.body.append(s);if(f===NETZ&&text)s.remove()}
          letztes.onload=letztes.onerror=()=>ja(); // Bilder dürfen danach noch kommen
        }catch(e){nein(e)}
      };
      i.srcdoc=SEITE.replaceAll('{{ORT}}',`${ORT}karte/`).replace('</head>',()=>SKRIPTE.filter(f=>f!==NETZ).map(f=>`<link rel="preload" as="script" href="${ORT}karte/${f}">`).join('')+'</head>').replace('{{SKRIPTE}}',()=>'<script>window.BRUECKE=frameElement.sbBruecke;window.BILDER=frameElement.sbBilder;BRUECKE.los(document)<\/script>');
    });
  }
  // Nach einem neuen Paket: dieselbe Karte noch einmal, jetzt mit Texten. Ansicht (Spiel oder Leitung) und Seite bleiben. War die Karte noch nicht offen, gibt es nichts zu tun.
  // Bei mehreren Paketen kurz nacheinander ist die Karte dazwischen noch nicht fertig, dann gilt der zuletzt gemerkte Stand.
  async neu(){
    if(!this.laedt)return;
    this.sichern();try{this.stand=this.bruecke?.stand?.()??this.stand}catch{}hoerer.clear();FIGUREN.leeren();SZENEN.leeren();RUNDE.leeren();
    if(!this.#arbeitet)this.laedt=null;this.rahmen?.remove();await(this.#tausch=this.render({force:true}));if(!this.element?.isConnected)return;
    COMMLINK.schalteEin(this.element.querySelector('.window-content'),this);this.#brich?.();await this.laden().catch(e=>klage(ID,e));
  }
  // Datum und Ansicht stehen in der Leiste, auch wenn die Karte noch nicht geladen ist
  kopfOhneKarte(){if(this.laedt)return;const d=game.settings.get(ID,'datum');COMMLINK.kopf({text:d?tagText(d):'',fest:true,modus:'spiel'})}
  sichern(){try{this.bruecke?.sichern?.()}catch{}}
  async _onFirstRender(...a){
    await super._onFirstRender?.(...a);const E=this.element, W=E.ownerDocument.defaultView;COMMLINK.baue(this);this.kopfOhneKarte();POST.baue(this);HEIM.baue(this);eigeneTasten(E);
    E.addEventListener('pointerdown',e=>{
      if(!e.target.closest('.window-header,.window-resize-handle'))return;
      // „blur“ kommt hier auch von jedem Feld und Knopf im Fenster, der beim Anfassen den Fokus verliert. Nur wenn das ganze Browserfenster ihn verliert, ist das Ziehen vorbei.
      E.classList.add('sb-zieht');const los=a=>{if(a.type==='blur'&&a.target!==W)return;E.classList.remove('sb-zieht');for(const t of['pointerup','pointercancel','blur'])W.removeEventListener(t,los,true)};
      for(const t of['pointerup','pointercancel','blur'])W.addEventListener(t,los,true);
    },true);
  }
  async close(o){this.sichern();hoerer.clear();FIGUREN.leeren();SZENEN.leeren();RUNDE.leeren();COMMLINK.fort();POST.fort();HEIM.fort();const r=await super.close(o);this.#brich?.();return r}
}
const offen=()=>foundry.applications.instances.get(ID), ladeKarte=async()=>offen()?.laden()??null;
const tagText=d=>new Date(d+'T00:00:00Z').toLocaleDateString('de-DE',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}); // wie in karte/app.js
let oeffnet=null; // solange es aufgeht, kennt Foundry das Fenster noch nicht: Ein zweiter Klick wartet auf dasselbe, statt ein zweites zu bauen
async function oeffnen(){
  if(oeffnet)return oeffnet;
  const da=offen();if(da){if(da.minimized)await da.maximize();da.bringToFront?.();return da}
  if(!game.user.isGM&&!game.settings.get(ID,'spieler')){ui.notifications.info('Die Spielleitung hat die Karte von Berlin noch nicht freigegeben.');return null}
  const w=Math.round(Math.min(1500,innerWidth*.78)),h=Math.round(Math.min(1000,innerHeight*.86));
  marke('fenster-los');return oeffnet=apps().then(()=>new Karte({position:{width:w,height:h}}).render({force:true})).then(k=>{marke('fenster-da');return k}).finally(()=>{oeffnet=null});
}
// Holt die Karte nach vorn und zeigt darauf einen Ort
async function zeigeOrt(ort){
  if(!await oeffnen())return;HEIM.zeige('karte');
  for(let i=0;i<150;i++){const K=offen()?.rahmen?.contentWindow?.KARTE;if(K?.gibt('ort/'+ort))return K.geh('ort/'+ort);await new Promise(r=>setTimeout(r,100))} // bis sie geladen ist, eigene Orte kommen etwas später
}
// Der Knopf öffnet und schließt. Ein eingeklapptes Fenster holt er zurück.
const knopf=async()=>{
  if(oeffnet)return;
  try{const da=offen();await(da&&!da.minimized?da.close():oeffnen())}
  catch(e){console.error(ID,e);ui.notifications.error(`Die Karte von Berlin ließ sich nicht öffnen: ${e.message}`)}
};

// Für ein Makro der Spielleitung: game.modules.get('schatten-berlin-karte').api.grundrisse()
async function grundrisse(){
  return makro(()=>SZENEN.grundrisse());
}
// Ebenso für die spielbaren Karten: api.karten()
const alleKarten=()=>makro(()=>SZENEN.alleKarten());
// Fragen nach dem Laden eines Pakets
async function frage(id,text,ja,nein,tu,danach){
  const D=foundry.applications.api.DialogV2;await foundry.applications.instances.get(id)?.close({animate:false});
  let gewaehlt=false;const d=new D({id,window:{title:'Schatten-Berlin',icon:'fa-solid fa-city'},position:{width:440},content:text,buttons:[
    {action:'ja',label:ja,icon:'fa-solid fa-map',default:true,callback:()=>{gewaehlt=true;tu().then(()=>danach?.())}},{action:'nein',label:nein,callback:()=>{gewaehlt=true;danach?.()}}]});
  d.addEventListener?.('close',()=>{if(!gewaehlt)danach?.()});d.render({force:true}); // auch das Kreuz oben ist ein Nein
}
const neueKarten=async()=>(await KARTEN.liste()).filter(k=>!k.vorlage&&!KARTEN.szene(k.id)&&!KARTEN.LAGER.finde(k.id)).length;
// Spielbare Karten werden erst zur Szene, wenn jemand sie öffnet oder dort ankommt, sonst dauert das Anmelden für alle länger
async function hinweisKarten(){const n=await neueKarten();if(n)ui.notifications.info(`${n===1?'Eine spielbare Karte steht':n+' spielbare Karten stehen'} bereit. Als Szene kommt eine Karte erst in die Welt, wenn du sie an ihrem Ort öffnest oder eine Figur dort ankommt.`)}
// Allzweck-Karten werden nicht auf Vorrat angelegt. Bis der GM die erste benutzt, sagt ihm das Modul nach dem Laden, wo es sie gibt.
async function hinweisVorlagen(){
  const V=(await KARTEN.liste()).filter(k=>k.vorlage).map(k=>k.id);if(!V.length||game.scenes.find(s=>V.includes(s.getFlag(ID,'karte'))))return;
  ui.notifications.info(`${V.length} Allzweck-Karten stehen bereit. In „Leitung“ legst du sie auf der Seite eines Orts an, jeder Ort bekommt seine eigene.`,{permanent:true});
}
async function frageKarten(){
  if(!(game.release.generation>=14))return;
  await SZENEN.eigeneOrte();
  if(paket()){await hinweisKarten();await hinweisVorlagen();return frageTexte()}
}
// Danach geht es mit veralteten Szenen und Figuren weiter
async function frageTexte(){
  const V=await KARTEN.veraltet();if(!V.length)return frageNeustand();
  await frage('sb-texte',`<p>Das Paket bringt andere Texte für ${V.length===1?'das Journal':V.length>5?V.length+' Journale':'die Journale'} ${V.length>5?'':new Intl.ListFormat('de').format(V.map(v=>v.name))+' '}mit. Sollen sie ersetzt werden?</p><p>Die Bücher auf den Karten werden dabei neu gesetzt. Was du in diesen Seiten selbst geändert hast, geht verloren. Eigene zusätzliche Seiten und ihre Bücher bleiben, ebenso Figuren, Wände und Licht.</p>`,'Texte ersetzen','Behalten',
    async()=>{try{if(V.length>5)ui.notifications.info(`Die Texte von ${V.length} Karten werden ersetzt. Das dauert einen Moment.`);for(const v of V)await KARTEN.erneuere(v.id);ui.notifications.info('Die Texte der Karten sind auf dem neuen Stand.')}catch(e){console.error(ID,e);ui.notifications.error(e.message)}},frageNeustand);
}
const alleBilder=()=>makro(()=>SZENEN.alleBilder()), BILD=n=>n===1?'ein Stimmungsbild':n+' Stimmungsbilder', FRAGT='<p>Kommt an so einem Ort die Figur eines Spielers an, fragt dich Foundry, ob das Bild aufgehen soll. Wo du schon eine Szene gewählt hast, bleibt sie.</p>';
async function frageBilder(){
  if(!paket())return ui.notifications.warn('Für die Stimmungsbilder fehlt noch das Paket mit Texten und Bildern. Lade es in der Karte, danach findest du sie unter „Stadt“.',{permanent:true});
  const n=(await SZENEN.neueBilder()).length;if(!n)return void ui.notifications.info('Alle Stimmungsbilder sind schon als Szenen da.');
  await frage('sb-bilder',`<p>Neu ${n===1?'ist':'sind'} ${BILD(n)}. Jetzt als Szene anlegen und mit dem Ort verknüpfen?</p>${FRAGT}`,n===1?'Anlegen':'Alle anlegen','Später',alleBilder,()=>{});
}
// Nach dem Laden des Figurenpakets: ein Klick legt die Akteure an, die es in dieser Welt noch nicht gibt
const ORTE_AKTEURE='Passanten kommen in den Ordner „Schatten-Berlin Passanten“, Gegner in „Schatten-Berlin Gegner“, Leute mit Namen in „Schatten-Berlin NSC“.', AUSRUESTUNG=o=>o?`<p>${o===1?'Eine Figur, die du schon hast, bekommt':o+' Figuren, die du schon hast, bekommen'} außerdem ihre Ausrüstung aus dem Buch. Deine Änderungen daran bleiben.</p>`:'';
async function frageAkteure(danach=frageNeustand){
  await figurenpaket();  const n=(await AKTEURE.fehlen()).length, o=await AKTEURE.offen();if(!n&&!o){ui.notifications.info('Alle Figuren aus dem Paket gibt es in dieser Welt schon.');return danach()}
  if(!n)return frage('sb-akteure',`<p>${o===1?'Für eine Figur':'Für '+o+' Figuren'} in dieser Welt bringt das Paket Ausrüstung aus dem Buch mit. Soll sie ergänzt werden?</p><p>Was du an den Figuren geändert hast, bleibt.</p>`,'Ergänzen','Später',alleAkteure,danach);
  await frage('sb-akteure',`<p>${n===1?'Eine Figur aus dem Paket fehlt':n+' Figuren aus dem Paket fehlen'} noch in dieser Welt. ${n===1?'Soll sie':'Sollen sie alle'} jetzt als Akteur angelegt werden, mit Bild und Werten?</p>${AUSRUESTUNG(o)}<p>${ORTE_AKTEURE} Auf den Karten stehen sie noch nicht, und Spieler sehen sie dort nicht.</p>`,n===1?'Anlegen':'Alle anlegen','Später',alleAkteure,danach);
}
// Nach einem Sammelpaket: eine Frage für alles, was es in dieser Welt noch nicht gibt
async function frageAlles(){
  await figurenpaket();await SZENEN.eigeneOrte();const V14=game.release.generation>=14, bereit=!!paket(), b=bereit?(await SZENEN.neueBilder()).length:0, a=(await AKTEURE.fehlen()).length, o=await AKTEURE.offen(), texte=()=>V14&&bereit?frageTexte().catch(e=>console.error(ID,e)):frageNeustand();
  if(!bereit)ui.notifications.warn('Für die Karten fehlt noch das Paket mit Texten und Bildern. Lade es in der Karte, danach stehen sie an ihren Orten bereit.',{permanent:true});
  else if(!V14)ui.notifications.warn('Die spielbaren Karten brauchen Foundry 14.');
  else{await hinweisKarten();await hinweisVorlagen()}
  if(!a&&!b)return o?frageAkteure(texte):texte();
  const was=[b&&BILD(b),a&&(a===1?'eine Figur':a+' Figuren')].filter(Boolean), eins=a+b===1;
  await frage('sb-alles',`<p>Neu ${eins?'ist':'sind'} ${new Intl.ListFormat('de').format(was)}. Soll jetzt ${eins?'das':'alles'} angelegt werden?</p>${b?FRAGT:''}${a?`<p>Aus Figuren werden Akteure mit Bild und Werten. ${ORTE_AKTEURE} Auf den Karten stehen sie noch nicht.</p>`:''}${AUSRUESTUNG(o)}`,eins?'Anlegen':'Alles anlegen','Später',
    async()=>{if(b)await alleBilder();if(a||o)await alleAkteure()},texte);
}
// Auch als Makro: api.akteure()
async function alleAkteure(){
  if(!game.user.isGM){ui.notifications.warn('Akteure aus dem Paket kann nur die Spielleitung anlegen.');return 0}
  try{
    await figurenpaket();if(!AKTEURE.geladen()){ui.notifications.warn('Das Figurenpaket fehlt noch. Bitte lade es zuerst in der Karte.');return 0}
    const o=await AKTEURE.ausruesten(), n=await AKTEURE.anlegen();
    if(n||!o)ui.notifications.info(!n?'Alle Figuren aus dem Paket gibt es in dieser Welt schon.':n===1?'Ein Akteur ist angelegt.':`${n} Akteure sind angelegt. ${ORTE_AKTEURE}`);
    if(o)ui.notifications.info(o===1?'Eine Figur hat ihre Ausrüstung bekommen.':`${o} Figuren haben ihre Ausrüstung bekommen.`);
    return n;
  }catch(e){console.error(ID,e);ui.notifications.error(e.message);return 0}
}
async function makro(f){
  const halt=!game.user.isGM?'Szenen kann nur die Spielleitung anlegen.':!paket()?'Die Grundrisse gehören zum Paket. Bitte lade zuerst in der Karte das Paket.':'';
  if(halt){ui.notifications.warn(halt);return 0}
  try{
    if(!offen())await oeffnen();if(!await ladeKarte())return 0;await SZENEN.bereit();return await f();
  }catch(e){console.error(ID,e);ui.notifications.error(e.message);return 0}
}

/* ---------- Anmeldung bei Foundry ---------- */
Hooks.once('init',()=>{
  vorhaenge();
  COMMLINK.anmelden();ANSICHTEN.anmelden();POST.anmelden();EMPFANG.anmelden();EMPFANG.hoere(()=>{POST.bald();COMMLINK.kleide();HEIM?.bald()});
  game.settings.register(ID,'app',{scope:'client',config:false,type:String,default:'start'}); // zuletzt benutzte App, für heim.js
  game.settings.register(ID,'spieler',{name:'Spieler dürfen die Karte öffnen',hint:'Spieler sehen nie die Geheimnisse, deine Notizen in der Leitung oder die Grundrisse.',scope:'world',config:true,type:Boolean,default:true,onChange:an=>{if(!an&&!game.user.isGM)offen()?.close()}});
  game.settings.register(ID,'datum',{scope:'world',config:false,type:String,default:'2080-12-24',onChange:()=>{melde();offen()?.kopfOhneKarte()}});
  game.settings.register(ID,'notizen',{scope:'world',config:false,type:Object,default:{},onChange:melde});
  game.settings.register(ID,'figuren',{scope:'world',config:false,type:Object,default:{},onChange:()=>FIGUREN.melde()}); // nur die ohne Akteur
  game.settings.register(ID,'szenen',{scope:'world',config:false,type:Object,default:{},onChange:()=>SZENEN.melde()}); // Ort: Szene
  game.settings.register(ID,'orte',{scope:'world',config:false,type:Object,default:{},onChange:()=>{RUNDE.melde();POST.bald()}}); // eigene Orte der Spielleitung
  game.settings.register(ID,'vorgemerkt',{scope:'world',config:false,type:Array,default:[]}); // Karten, die schon einmal an ihrem Ort vorgemerkt waren
  game.settings.register(ID,'behalten',{scope:'world',config:false,type:Object,default:{}}); // Szene oder Figur → Fassung, bei der der GM sie nicht erneuern wollte
  game.settings.register(ID,'verstauen',{name:'Verlassene Karten verstauen',hint:'Spielbare Karten, auf denen niemand mehr ist, wandern nach fünf Minuten in ein Kompendium. So bleibt das Anmelden schnell. Beim Öffnen am Ort kommen sie zurück, mit allem, was dort steht.',scope:'world',config:true,type:Boolean,default:true,onChange:an=>{if(an)KARTEN.LAGER.frage().catch(e=>console.error(ID,e))}});
  game.settings.register(ID,'sperre',{scope:'world',config:false,type:Object,default:{}}); // welcher Browser gerade Karten verstaut oder holt, und bis wann das gilt
  game.settings.register(ID,'davor',{scope:'world',config:false,type:Array,default:[]}); // die letzten aktiven Szenen, die keine spielbare Karte sind, neueste zuerst
  game.settings.register(ID,'verstautGefragt',{scope:'world',config:false,type:Boolean,default:false}); // hat die Spielleitung zugestimmt, vorhandene Szenen zu verstauen?
  game.settings.register(ID,'ruf',{scope:'world',config:false,type:Object,default:{},onChange:r=>SZENEN.gerufen(r)}); // wer jetzt in welche Szene kommt
  game.settings.register(ID,'paket',{scope:'world',config:false,type:Object,default:{},onChange:()=>{offen()?.neu()}});
  game.settings.register(ID,'karten',{scope:'world',config:false,type:Object,default:{},onChange:()=>{KARTEN.vergiss();offen()?.neu();KARTEN.nachholen()}}); // Paket mit den spielbaren Karten, Zusatzpakete darin unter zusatz
  game.settings.register(ID,'akteure',{scope:'world',config:false,type:Object,default:{}}); // Paket mit den Figuren
  game.settings.register(ID,'stimmung',{scope:'world',config:false,type:Object,default:{},onChange:()=>{offen()?.neu()}}); // Paket mit Stimmungsbildern
  game.settings.register(ID,'logos',{scope:'world',config:false,type:Object,default:{},onChange:()=>POST.neueLogos()}); // Paket mit Logos für Absender
  game.keybindings?.register(ID,'oeffnen',{name:'Schatten-Berlin öffnen oder schließen',editable:[],onDown:()=>{knopf();return true}});
});
// Der Knopf steht bei den Token-Werkzeugen, die auch Spieler sehen
Hooks.on('getSceneControlButtons',c=>{
  const T=c.tokens?.tools;if(T)T.schattenBerlin={name:'schattenBerlin',title:'Schatten-Berlin öffnen',icon:'fa-solid fa-city',order:Object.keys(T).length,button:true,visible:true,onChange:()=>{knopf()}};
  if(T&&game.user?.isGM)T.schattenBerlinBeleben={name:'schattenBerlinBeleben',title:'Karte beleben: Gäste und Passanten verteilen oder wegräumen',icon:'fa-solid fa-people-group',order:Object.keys(T).length,button:true,visible:true,onChange:()=>{belebe()}};
  if(T&&game.user?.isGM)T.schattenBerlinAnsichten={name:'schattenBerlinAnsichten',title:'Astral und Matrix: Ansichten aufdecken und einstellen',icon:'fa-solid fa-hat-wizard',order:Object.keys(T).length,button:true,visible:true,onChange:()=>{ANSICHTEN.oeffnen()}};
  if(T&&game.user?.isGM)MITSICHT.knopf(T);
});
// Ohne geladene Szene verwirft Foundry jeden Klick in dieser Leiste. Die Karte braucht keine Szene, also hört der Knopf dann selbst zu.
Hooks.on('renderSceneControls',(app,el)=>{
  const b=(el?.querySelector?el:el?.[0])?.querySelector('[data-tool="schattenBerlin"]');if(!b||b.sbHoert)return;
  b.sbHoert=true;b.addEventListener('click',()=>{if(!globalThis.canvas?.ready)knopf()});
});
// Ein zweites Mal steht der Knopf oben in der Seitenleiste bei den Journalen
Hooks.on('renderJournalDirectory',(app,el)=>{
  const E=el?.querySelector?el:el?.[0];if(!E||E.querySelector('.sb-knopf'))return;
  const b=E.ownerDocument.createElement('button');b.type='button';b.className='sb-knopf';b.innerHTML='<i class="fa-solid fa-city"></i> <span>Schatten-Berlin</span>';b.addEventListener('click',()=>{knopf()});
  const ziel=E.querySelector('.directory-header .header-actions, .directory-header .action-buttons')??E.querySelector('.directory-header');if(ziel)ziel.append(b);else E.prepend(b);
});
// Foundry lässt Akteure in der Seitenleiste nur ziehen, wer Token anlegen darf, also meist nur den GM. Für die Karte reicht der eigene Akteur.
// Auf einer Szene ändert das nichts, dort prüft Foundry das Recht beim Ablegen noch einmal.
Hooks.on('renderActorDirectory',(app,el)=>{
  for(const li of(el?.querySelectorAll?el:el?.[0])?.querySelectorAll('[data-entry-id]')??[]){
    const a=game.actors?.get(li.dataset.entryId);if(!a?.isOwner||li.draggable)continue;
    li.draggable=true;li.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',JSON.stringify({type:'Actor',uuid:a.uuid})));
  }
});
// Acht Sekunden später, wenn der Browser nichts zu tun hat, liegt das Fenster schon bereit
// Kleine Teile für das Fenster, sobald der Browser nach dem Anmelden Luft hat. So geht es auch beim ersten Mal sofort auf.
const vorweg=(...F)=>(globalThis.requestIdleCallback??setTimeout)(()=>{for(const f of F)hol(f).catch(()=>{})});
Hooks.once('ready',()=>{try{EMPFANG.start()}catch(e){console.error(ID,e)}POST.start();vorweg('./heim.js','./karte/seite.js','./vorrat.js');setTimeout(vorweg,3000,'./emojis.js');KARTEN.LAGER.start().then(()=>SZENEN.melde()).catch(e=>console.error(ID,e));const m=game.modules.get(ID);if(m)m.api={oeffnen,messen,messwerte,grundrisse,karten:alleKarten,akteure:alleAkteure,licht:()=>KARTEN.einstellen(),verstauen:()=>makro(()=>KARTEN.LAGER.raeume(true)),beleben:belebe,ansicht:ANSICHTEN.schalte,gemeinsam:MITSICHT.schalte}});
