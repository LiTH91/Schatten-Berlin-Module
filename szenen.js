// Szenen an Orten. Der GM verknüpft einen Ort der Karte mit einer Szene seiner Welt. Kommt dort die Figur eines Spielers an, wird er
// gefragt, ob die Szene aufgehen soll, und für wen. Die Verknüpfungen stehen in einer Einstellung der Welt, die Szenen gehören dem GM.
import {ausgaenge} from './ausgaenge.js';
import {stimmung} from './stimmung.js';
import {tokenVon} from './klartext.js';
import {gemeinsam,zuschauer} from './mitsicht.js';
import {nurWerte} from './lauf.js';

const NAH=.5; // so weit darf eine Figur vom Ort entfernt stehen, in Karteneinheiten zu 60 Metern
// Wie viele Bildpunkte auf den Grundrissen einem Meter entsprechen, abgemessen am aufgedruckten Maßstab
const MASS={babylon:21.5,engel:52.5,funpark:6.45,hauergasse:13.4,kasbah:36.5,keller:13.4,osram:5.6,schrapnell:43.5,schule:11.3,vesuv:21.75};
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`), und=L=>L.length<2?L.join():`${L.slice(0,-1).join(', ')} und ${L.at(-1)}`;

export function szenen(ID,nacheinander,{figuren,karten,paket,bildpaket,fenster,stadt,vorrat}){
  const AUS=ausgaenge(ID);
  const hoerer=new Set(), stand=new Map(); // stand: wo jede Figur zuletzt war, damit nur eine Ankunft zählt und nicht jede Änderung am Akteur
  const alle=()=>game.settings.get(ID,'szenen')??{};
  const setzen=(ort,v)=>nacheinander(()=>{const A={...alle()};if(v)A[ort]=v;else delete A[ort];return game.settings.set(ID,'szenen',A)});
  // Eine spielbare Karte ist nur dann eine Szene, wenn sie jemand braucht. Sonst liegt sie im Lager oder ist noch gar nicht angelegt.
  // Darum steht in der Verknüpfung neben der Szene `s` auch die Karte `k` mit dem Namen `kn`, bei der eigenen Kopie einer Allzweck-Karte dazu `kopie`.
  const LAGER=karten.LAGER, bereit14=()=>game.release.generation>=14, fuehrt=()=>game.users.activeGM?.id===game.user.id;
  const kette=(o,s)=>{const k=s.getFlag(ID,'karte'), kopie=s.getFlag(ID,'kopie');return{s:s.id,n:o.n,x:o.x,y:o.y,...(k&&(!kopie||kopie===o.id)?{k,kn:s.name,...(kopie?{kopie:true}:{})}:{})}};
  const hier=id=>LAGER.brauche(id)&&game.scenes.get(id)||(LAGER.hat(id)?karten.hole(id):szene(id)); // Szene oder Versprechen
  async function da(ort){
    await LAGER.bereit();const v=alle()[ort];if(!v?.k||game.scenes.get(v.s)||LAGER.hat(v.s))return hier(v?.s);
    const {szene:s}=await karten.anlegen(v.k,v.kopie?{id:ort,n:v.n}:undefined);await setzen(ort,kette({...v,id:ort},s));return s;
  }
  // Dasselbe für eine bestimmte Karte, etwa die hinter einem Ausgang. Nichts, wenn es sie nirgends gibt.
  async function karte(id){
    const s=karten.szene(id);if(s){LAGER.brauche(s.id);return s}await LAGER.bereit();const ort=Object.entries(alle()).find(([,v])=>v.k===id&&!v.kopie)?.[0];if(ort)return da(ort);
    return LAGER.finde(id)||(await karten.liste()).some(k=>k.id===id)?(await karten.anlegen(id)).szene:null;
  }
  const titel=v=>game.scenes.get(v.s)?.name??LAGER.liste().find(e=>e.id===v.s)?.name??v.kn??''; // der GM kann die Szene umbenannt haben
  const melde=()=>{for(const f of hoerer)f();STIMMUNG.zeige()};
  const szene=id=>{const s=game.scenes.get(id);if(!s)throw new Error('Diese Szene gibt es nicht mehr.');return s};
  const dort=v=>game.actors.filter(a=>{const f=figuren.lage(a);return f.da&&f.spieler&&!f.verborgen&&Math.hypot(f.x-v.x,f.y-v.y)<=NAH});

  // Ein Ruf geht über eine Einstellung der Welt an alle. Die kann nur ein GM ändern, also kann auch nur er jemanden in eine Szene holen.
  const ruf=(s,wer,zeig,still=false)=>{karten.freigabe(game.scenes.get(s),wer);return nacheinander(()=>game.settings.set(ID,'ruf',{s,wer,zeig,still,t:Date.now()}))}; // still: das Fenster mit der Stadtkarte bleibt offen
  const rufStadt=(ort,wer)=>nacheinander(()=>game.settings.set(ID,'ruf',{stadt:true,ort,wer,t:Date.now()}));
  function gerufen({s,wer,zeig,still,stadt:hinaus,ort}){
    if(s&&!still)merke(game.scenes.get(s)); // auch ein Stimmungsbild, das nur die sehen, die dort sind
    if(wer&&!wer.includes(game.user.id))return;
    if(hinaus){if(ort)stadt(ort).catch(meldeFehler);else ui.notifications.info('Der Ort ist verlassen. Auf der Karte von Berlin ist er nicht eingetragen.');return}
    const z=game.scenes.get(s);if(!z)return;
    if(!still)fenster()?.minimize();if(zeig&&game.scenes.viewed?.id!==s)z.view();
  }
  const fuerAlle=async s=>{const schon=s.active;if(!schon)await s.activate();return ruf(s.id,null,schon)}; // eine schon aktive Szene holt Foundry nicht noch einmal nach vorn
  async function oeffne(ort,nurDort,s=null){ // s: eine andere Szene des Orts statt der verknüpften
    const v=alle()[ort];if(!v)return;s??=await da(ort);await hinein(s,dort(v));
    return nurDort?ruf(s.id,[...new Set([game.user.id,...dort(v).flatMap(a=>figuren.nutzer(a).map(u=>u.id))])],true):fuerAlle(s);
  }
  const meldeFehler=e=>{console.error(ID,e);ui.notifications.error(e.message)};
  // Spielt gerade jemand auf einer anderen Karte weiter, ist „Alle“ nicht vorgewählt, sonst holt ein schnelles Enter ihn dort weg
  const anderswo=(s,A)=>game.users.some(u=>{const z=u.active&&!u.isGM&&u.viewedScene!==s.id&&game.scenes.get(u.viewedScene), T=z?[...z.tokens].filter(t=>!t.hidden&&t.actor?.testUserPermission?.(u,'OWNER')):[];return T.length>0&&!T.some(t=>A.some(a=>a.id===t.actorId))});
  async function frage(ort){
    const v=alle()[ort], fertig=v&&laeuft(ort), s=fertig??(v?.k?{id:v.s,name:titel(v),tokenVision:true,getFlag:(_,f)=>f==='karte'?v.k:undefined}:null), id=`sb-ankunft-${ort}`, mit=s&&gemeinsam(ID,s), vor=mit&&!anderswo(s,dort(v)), D=foundry.applications.api.DialogV2, L=v&&dort(v).map(a=>figuren.lage(a).name);if(!L?.length||!s)return;
    await foundry.applications.instances.get(id)?.close({animate:false}); // kommt noch jemand an, gilt nur die neue Frage
    new D({id,window:{title:'Schatten-Berlin',icon:'fa-solid fa-city'},position:{width:440},content:`<p>${esc(und(L))} ${L.length>1?'sind':'ist'} hier angekommen: <strong>${esc(v.n)}</strong>. ${s.id===v.s?'Szene öffnen?':`Dort läuft gerade „${esc(s.name)}“. Diese Szene öffnen?`}</p>${!fertig||AUS.eingang(s)?'<p>Wer dort noch kein Token hat, bekommt eines am Eingang.</p>':''}${mit?'<p>Bei „Alle“ sehen auch die Spieler zu, deren Figur woanders ist.</p>':''}`,buttons:[
      {action:'dort',label:'Nur wer dort ist',icon:'fa-solid fa-user',default:!vor,callback:()=>{oeffne(ort,true,fertig).catch(meldeFehler)}},
      {action:'alle',label:'Alle',icon:'fa-solid fa-users',default:vor,callback:()=>{oeffne(ort,false,fertig).catch(meldeFehler)}},
      {action:'nein',label:'Nicht jetzt',callback:()=>{}}]}).render({force:true});
  }
  /* ---------- Stimmungsbilder und die Kampfkarte dazu ---------- */
  // Zu einem Ort können mehrere Szenen gehören: Stimmungsbilder und die eigene Kopie einer Allzweck-Karte. Bei der Ankunft geht die verknüpfte auf.
  const kopien=ort=>[...game.scenes.filter(s=>s.getFlag(ID,'kopie')===ort),...LAGER.liste().filter(e=>e.kopie===ort)]; // auch die im Lager, die haben nur id und name
  const ordner=async()=>game.folders.find(f=>f.type==='Scene'&&f.getFlag(ID,'ordner'))??getDocumentClass('Folder').create({name:'Schatten-Berlin',type:'Scene',flags:{[ID]:{ordner:true}}});
  const STIMMUNG=stimmung(ID,{paket:bildpaket,ordner,lage:ort=>alle()[ort],dort,name:a=>figuren.lage(a).name,stadt,wechsel,kampf:ort=>kopien(ort).length>0,bild:s=>{const ort=s?.getFlag(ID,'kopie');return ort&&STIMMUNG.ist(game.scenes.get(alle()[ort]?.s))?ort:null}});
  // Kommt jemand nach, geht die Szene auf, in der es an diesem Ort gerade weitergeht: die, die der GM vor sich hat, sonst die aktive, sonst die verknüpfte
  const laeuft=ort=>[game.scenes.viewed,game.scenes.find(s=>s.active)].find(s=>s&&(STIMMUNG.ist(s)===ort||s.getFlag(ID,'kopie')===ort))??game.scenes.get(alle()[ort].s);
  // Wird aus dem Gespräch ein Kampf, geht es vom Bild auf die Allzweck-Karte des Orts, und danach zurück
  async function wechsel(ort,zumKampf){
    const v=alle()[ort], K=zumKampf?kopien(ort):[game.scenes.get(v?.s)].filter(Boolean), D=foundry.applications.api.DialogV2, id='sb-wechsel';if(!v||!K.length)return;
    await foundry.applications.instances.get(id)?.close({animate:false});
    const los=nurDort=>(_,knopf)=>{(async()=>oeffne(ort,nurDort,await hier(K.length>1?knopf.form.elements.karte.value:K[0].id)))().catch(meldeFehler)};
    new D({id,window:{title:zumKampf?'Zur Kampfkarte':'Zurück zum Stimmungsbild',icon:'fa-solid fa-city'},position:{width:440},content:`${K.length>1?`<div class="form-group"><label>Karte</label><select name="karte">${K.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>`:`<p><strong>${esc(K[0].name)}</strong> öffnen?</p>`}<p>${zumKampf?'Wer an diesem Ort ist und dort noch kein Token hat, bekommt eines am Eingang.':'Die Token auf der Kampfkarte bleiben stehen.'}</p>`,buttons:[
      {action:'dort',label:'Nur wer dort ist',icon:'fa-solid fa-user',default:true,callback:los(true)},{action:'alle',label:'Alle',icon:'fa-solid fa-users',callback:los(false)},{action:'nein',label:'Abbrechen',callback:()=>{}}]}).render({force:true});
  }
  // Das Bild wird die Szene, die bei der Ankunft aufgeht. Eine Allzweck-Karte des Orts bleibt daneben als Kampfkarte.
  async function bild(o,src){
    const P=src?null:(await STIMMUNG.bilder())[o.nr];if(!src&&!P)throw new Error('Für diesen Ort ist kein Stimmungsbild im geladenen Paket.');
    const {szene:s,neu}=await(src?STIMMUNG.anlegen(o,src):STIMMUNG.anlegen(o,P.src,`paket:${o.nr}`));await setzen(o.id,kette(o,s));return{name:s.name,neu};
  }
  const neueBilder=async()=>Object.keys(await STIMMUNG.bilder()).filter(nr=>!STIMMUNG.ausPaket(nr));
  // Alle auf einmal: verknüpft wird nur, wo der GM noch keine Szene gewählt hat
  async function alleBilder(){
    const L=(await neueBilder()).map(nr=>orte.find(o=>o.nr===nr)).filter(Boolean), B=await STIMMUNG.bilder();
    for(const o of L){const {szene:s}=await STIMMUNG.anlegen(o,B[o.nr].src,`paket:${o.nr}`);if(!alle()[o.id]?.k&&!game.scenes.get(alle()[o.id]?.s))await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y})}
    ui.notifications.info(L.length?`${L.length===1?`Das Stimmungsbild für ${L[0].n} ist`:`${L.length} Stimmungsbilder sind`} als Szene angelegt. Kommt dort die Figur eines Spielers an, fragt dich Foundry, ob es aufgehen soll.`:'Alle Stimmungsbilder sind schon als Szenen da.');return L.length;
  }
  /* ---------- Hinein und hinaus ---------- */
  // Wer am Ort steht und in der Szene noch kein Token hat, bekommt eines am Eingang. Vorhandene Token bleiben, wo sie sind.
  async function hinein(s,A){
    const neu=AUS.eingang(s)?A.filter(a=>![...s.tokens].some(t=>t.actorId===a.id)):[];if(!neu.length)return;
    await AUS.stelle(s,await Promise.all(neu.map(a=>tokenVon(a,{hidden:false},{parent:s}))));
  }
  // Der Ort auf der Stadtkarte zu einer Szene. Verknüpft ist bei Geländen nur die Übersicht, die übrigen Karten haben dieselbe Nummer.
  async function ortVon(s){
    const V=Object.entries(alle()), hier=V.find(([,v])=>v.s===s.id)??V.find(([ort])=>ort===s.getFlag(ID,'kopie')), id=s.getFlag(ID,'karte');if(hier||!id)return hier??null; // eine Kampfkarte neben einem Stimmungsbild ist nicht selbst verknüpft
    const L=await karten.liste(), nr=L.find(k=>k.id===id)?.nr;if(nr==null)return null; // eine Allzweck-Karte gehört zu keinem Ort, bis der GM sie verknüpft
    const K=L.filter(k=>k.nr===nr).map(k=>k.id), G=K.map(id=>karten.szene(id)?.id).filter(Boolean), o=orte.find(o=>o.nr===nr);
    return V.find(([,v])=>G.includes(v.s)||!v.kopie&&K.includes(v.k))??(o?[o.id,o]:null);
  }
  // Erst wegnehmen, dann drüben hinstellen: Ist die Spielleitung in zwei Browsern angemeldet, führen beide den Wunsch aus, aber nur einer kann das Token wegnehmen.
  async function hinaus(s,feld,T,rufer){
    const {ziel}=AUS.flagge(feld), da=ziel&&karten.szene(ziel[0]), nach=da??(ziel?await karte(ziel[0]):null);
    if(nach&&!da)T=T.filter(t=>s.tokens.get(t.id)&&AUS.unter(t)?.id===feld.id);if(!T.length)return; // das Anlegen dauert, wer inzwischen weitergelaufen ist, bleibt hier
    const A=[...new Set(T.map(t=>game.actors.get(t.actorId)))], wer=[...new Set([rufer,...A.flatMap(a=>figuren.nutzer(a).map(u=>u.id))])];
    const namen=und(T.map(t=>t.name)), weg=()=>s.deleteEmbeddedDocuments('Token',T.map(t=>t.id)).then(()=>true,e=>{if(T.some(t=>s.tokens.get(t.id)))throw e;return false}), melden=t=>{if(!wer.includes(game.user.id))ui.notifications.info(t)};
    if(nach&&!AUS.eingang(nach))throw new Error(`Auf „${nach.name}“ gibt es keinen Ausgang, an dem ${namen} ankommen könnte. Die Figur bleibt hier.`); // sonst stünde sie auf keiner Karte mehr
    if(nach){wer.push(...zuschauer(ID,s,nach,T).filter(u=>!wer.includes(u)));const D=T.map(t=>t.toObject());if(!await weg())return;try{await AUS.stelle(nach,D,ziel[1])}catch(e){await s.createEmbeddedDocuments('Token',D,{keepId:true});throw e}melden(`${namen}: weiter nach „${nach.name}“.`);await ruf(nach.id,wer,true);return weiterziehen(s,nach)}
    const [ort,v]=await ortVon(s)??[];wer.push(...zuschauer(ID,s,null,T).filter(u=>!wer.includes(u)));
    if(v)for(const a of A){
      const f=figuren.lage(a), nah=f.da&&!f.verborgen&&Math.hypot(f.x-v.x,f.y-v.y)<=NAH, p=nah?f:v;stand.set(a.id,`${p.x} ${p.y}`); // wer hinausgeht, kommt nicht gerade an
      if(!nah)await a.update({[`flags.${ID}.figur`]:{x:p.x,y:p.y,verborgen:!!(f.da&&f.verborgen)}},{render:false});
    }
    if(!await weg())return;melden(`${namen} ${T.length>1?'haben':'hat'} „${s.name}“ verlassen.`);await rufStadt(ort??null,wer);if(verlassen(s))frageZu(s).catch(meldeFehler);
  }
  // Ist die letzte Figur der Spieler weg, soll die Karte nicht aktiv bleiben, sonst lädt sie Foundry weiter bei jeder Anmeldung
  const verlassen=s=>bereit14()&&!!s.getFlag(ID,'karte')&&!!game.scenes.get(s.id)&&![...s.tokens].some(t=>game.actors.get(t.actorId)&&figuren.lage(game.actors.get(t.actorId)).spieler);
  async function weiterziehen(s,nach){ // aktiv wird die neue Karte nur, wenn das niemanden von anderswo herholt
    if(s.active&&verlassen(s)&&!game.users.some(u=>u.active&&!u.isGM&&u.viewedScene&&![s.id,nach.id].includes(u.viewedScene)))await nach.activate();
  }
  // Nach einer Karte wird die Szene davor wieder aktiv, meist ein Stimmungsbild. Gemerkt werden die letzten aktiven Szenen, die keine spielbare Karte sind,
  // damit es auch weitergeht, wenn der GM eine davon löscht. Gibt es keine, kommt eine leere Startszene. Ohne aktive Szene sähen alle eine leere Fläche.
  const merke=s=>{if(!bereit14()||!fuehrt()||!s||s.getFlag(ID,'karte')||game.settings.get(ID,'davor')[0]===s.id)return;nacheinander(()=>game.settings.set(ID,'davor',[s.id,...game.settings.get(ID,'davor').filter(id=>id!==s.id&&game.scenes.get(id))].slice(0,8))).catch(e=>console.error(ID,e))};
  Hooks.once('ready',()=>merke(game.scenes.find(s=>s.active)));Hooks.on('updateScene',(s,d)=>{if(d.active)merke(s)});
  // Gehört die Karte als Kampfkarte zu einem Stimmungsbild, geht es dorthin zurück
  const bildVon=s=>{const b=game.scenes.get(alle()[s.getFlag(ID,'kopie')]?.s);return STIMMUNG.ist(b)?b:null};
  const davor=()=>game.settings.get(ID,'davor').map(id=>game.scenes.get(id)).find(s=>s&&!s.getFlag(ID,'karte'))??game.scenes.find(s=>s.getFlag(ID,'start'));
  const startszene=async()=>getDocumentClass('Scene').create({name:'Schatten-Berlin: Start',folder:(await ordner()).id,active:false,navigation:false,flags:{[ID]:{start:true}},width:1920,height:1080,padding:0,tokenVision:false,grid:{type:CONST.GRID_TYPES.GRIDLESS,size:100,distance:1,units:'m'},levels:[{name:'Start',background:{color:'#0b0d12'}}]});
  // Wohin es nach dem Schließen geht. fern: Ein Spieler sieht gerade eine dritte Szene. Foundry holt beim Aktivieren alle nach, dann wechseln nur die Zuschauer der Karte.
  const danach=s=>{const z=bildVon(s)??(s.active?null:game.scenes.find(s=>s.active))??davor(), da=id=>game.users.filter(u=>u.active&&u.viewedScene===id);return{z,zuschauer:da(s.id),fern:game.users.filter(u=>u.active&&!u.isGM&&u.viewedScene&&![s.id,z?.id].includes(u.viewedScene))}};
  const satz=s=>{const {z}=danach(s);return z?`Danach sehen alle, die dort sind, „${esc(z.name)}“.`:'Danach erscheint eine leere Startszene, weil noch keine andere Szene aktiv war.'};
  async function zurueck(s){
    const {z:ziel,zuschauer:Z,fern}=danach(s);if(!s.active&&!Z.length)return;const z=ziel??await startszene();
    if(s.active&&!fern.length){
      const G=game.users.filter(u=>u.active&&u.isGM&&u.viewedScene&&![s.id,z.id].includes(u.viewedScene)).map(u=>[u.id,u.viewedScene]);await z.activate();
      for(const [u,wo] of G)await ruf(wo,[u],true,true); // eine Spielleitung, die woanders vorbereitet, soll dort bleiben
    }else{
      if(Z.length)await ruf(z.id,Z.map(u=>u.id),true,true);
      if(s.active)ui.notifications.info(`Gerade ist keine Szene aktiv, weil ${und(fern.map(u=>u.name))} noch woanders ${fern.length>1?'spielen':'spielt'}. Aktiviere später „${z.name}“ oder eine andere Szene.`);
    }
    for(let i=0;i<25&&game.users.some(u=>u.active&&u.viewedScene===s.id);i++)await new Promise(ja=>setTimeout(ja,200)); // beim Verlassen speichert jeder Browser seinen Nebel
    if(Z.length)await new Promise(ja=>setTimeout(ja,600));
  }
  async function schliesse(s){
    if(LAGER.kampf(s))throw new Error(`Auf „${s.name}“ läuft noch ein Kampf. Beende ihn zuerst, dann lässt sich die Karte verstauen.`);
    if(!LAGER.eindeutig(s))throw new Error(`Von „${s.name}“ gibt es mehrere Szenen. Damit keine verloren geht, bleiben alle in der Welt. Lösch die, die du nicht mehr brauchst.`);
    if(LAGER.gesperrt())throw new Error('Das Kompendium „Schatten-Berlin: verstaute Karten“ ist gesperrt. Bitte entsperre es, dann lässt sich die Karte schließen.');
    await zurueck(s);if(await LAGER.verstaue(s,true))ui.notifications.info(`„${s.name}“ ist geschlossen und verstaut.`);
    else ui.notifications.warn(`„${s.name}“ ist geschlossen, liegt aber noch bei den Szenen, weil sich dort gerade etwas geändert hat.`);
  }
  // Über den Knopf auf der Seite des Orts: Sieht gerade noch jemand zu, fragt das Modul nach
  async function schliesseOrt(s){
    const U=game.users.filter(u=>u.active&&u.id!==game.user.id&&u.viewedScene===s.id).map(u=>u.name);if(!U.length||LAGER.kampf(s)||!LAGER.eindeutig(s))return schliesse(s);
    const D=foundry.applications.api.DialogV2, id='sb-zu';await foundry.applications.instances.get(id)?.close({animate:false});
    await new D({id,window:{title:'Szene schließen?',icon:'fa-solid fa-box-archive'},position:{width:440},content:`<p>${esc(und(U))} ${U.length>1?'sehen':'sieht'} gerade <strong>${esc(s.name)}</strong>. Beim Schließen verschwindet die Karte dort. ${satz(s)}</p>`,buttons:[
      {action:'ja',label:'Schließen',icon:'fa-solid fa-box-archive',callback:()=>{schliesse(s).catch(meldeFehler)}},{action:'nein',label:'Offen lassen',default:true,callback:()=>{}}]}).render({force:true});
  }
  async function frageZu(s){
    if(!game.settings.get(ID,'verstauen')||!s.active&&!game.users.some(u=>u.active&&u.viewedScene===s.id))return;
    const D=foundry.applications.api.DialogV2, id='sb-zu';await foundry.applications.instances.get(id)?.close({animate:false});
    await new D({id,window:{title:'Szene schließen?',icon:'fa-solid fa-box-archive'},position:{width:440},content:`<p>Alle Figuren der Spieler haben <strong>${esc(s.name)}</strong> verlassen.</p><p>Geschlossen wird die Szene verstaut, samt Figuren, Türen und Nebel. ${satz(s)} So bleibt das Anmelden schnell. Zurück kommt sie, sobald du sie öffnest oder wieder jemand dort ankommt.</p>`,buttons:[
      {action:'ja',label:'Schließen',icon:'fa-solid fa-box-archive',default:true,callback:()=>{if(verlassen(s))schliesse(s).catch(meldeFehler)}},{action:'nein',label:'Offen lassen',callback:()=>{}}]}).render({force:true});
  }
  // Ein Spieler darf keine Token löschen und keine Szene ändern. Er schreibt seinen Wunsch an den eigenen Akteur, die Spielleitung führt ihn aus.
  const wuensche=new Map(), erledigt=new Set();
  function wunsch(a){
    const w=a.getFlag(ID,'raus');if(!w||erledigt.has(a.id+w.z))return;erledigt.add(a.id+w.z);a.unsetFlag(ID,'raus').catch(meldeFehler);
    const s=game.scenes.get(w.s), t=s?.tokens.get(w.t), feld=t&&AUS.unter(t);if(t?.actorId!==a.id||feld?.id!==w.f)return;
    const k=`${w.s} ${w.f}`, da=wuensche.get(k);if(da)return void da.push(t); // wer zusammen geht, geht zusammen
    const T=[t];wuensche.set(k,T);setTimeout(()=>{wuensche.delete(k);hinaus(s,feld,T,w.u).catch(meldeFehler)},300);
  }
  async function gehe(s,feld,T){
    const da=T.filter(t=>s.tokens.get(t.id)&&AUS.unter(t)?.id===feld.id);if(!da.length)return;
    if(game.users.activeGM?.id===game.user.id)return hinaus(s,feld,da,game.user.id);
    if(!game.users.activeGM)return ui.notifications.warn('Gerade ist keine Spielleitung angemeldet. Ohne sie kann niemand den Ort verlassen.');
    const {ziel}=AUS.flagge(feld);if(ziel&&!karten.szene(ziel[0])&&karten.lager().length)ui.notifications.info('Der nächste Ort wird vorbereitet. Bleib einen Moment stehen.');
    const z=Date.now();for(const t of da)await game.actors.get(t.actorId).update({[`flags.${ID}.raus`]:{s:s.id,t:t.id,f:feld.id,u:game.user.id,z}},{render:false});
  }
  // Gefragt wird, wer das Token auf den Ausgang zieht. Wer nur darüber läuft oder schon darauf steht, wird nicht gefragt.
  let offen=null;const vorher=new Map(), FRAGE='sb-ausgang', WEG=['x','y','elevation','level'];
  async function frageHinaus(){
    await foundry.applications.instances.get(FRAGE)?.close({animate:false});if(!offen?.T.size)return void(offen=null);
    const {s,feld,T}=offen, L=[...T.values()], {name,ziel}=AUS.flagge(feld), weiter=ziel&&(karten.szene(ziel[0])||karten.lager().length), D=foundry.applications.api.DialogV2, wir=esc(und(L.map(t=>t.name))), n=L.length>1;
    const zu=ja=>{offen=null;if(ja)gehe(s,feld,L).catch(meldeFehler)};
    new D({id:FRAGE,window:{title:weiter?'Weitergehen?':'Ort verlassen?',icon:'fa-solid fa-person-walking-arrow-right'},position:{width:400},
      content:weiter?`<p><strong>${wir}</strong> ${n?'gehen':'geht'} weiter: <strong>${esc(name)}</strong>.</p>`:`<p><strong>${wir}</strong> ${n?'verlassen':'verlässt'} den Ort. ${n?'Die Token verschwinden':'Das Token verschwindet'} dann hier, und weiter geht es auf der Stadtkarte.</p>`,buttons:[
      {action:'ja',label:weiter?'Weitergehen':'Ort verlassen',icon:'fa-solid fa-check',default:true,callback:()=>zu(true)},{action:'nein',label:'Hier bleiben',callback:()=>zu(false)}]}).render({force:true});
  }
  Hooks.on('preUpdateToken',(t,d,o)=>{if(o?.movement?.[t.id]||WEG.some(k=>k in(d??{})))vorher.set(t.id,AUS.unter(t)?.id??null)}); // Schaden, Name oder Licht bewegen niemanden
  Hooks.on('updateToken',async(t,d,o,wer)=>{
    if(wer!==game.user.id||!WEG.some(k=>k in d))return;
    const war=vorher.get(t.id)??null, feld=AUS.unter(t);vorher.delete(t.id);
    if(offen?.T.has(t.id)&&offen.feld.id!==feld?.id){offen.T.delete(t.id);await frageHinaus()} // weitergelaufen, ohne zu antworten
    if(!feld||feld.id===war)return;const a=game.actors.get(t.actorId);if(!a||!figuren.lage(a).spieler)return;
    await t.object?.movementAnimationPromise;if(AUS.unter(t)?.id!==feld.id||!t.parent?.tokens.get(t.id))return; // erst ankommen lassen
    if(offen?.feld.id!==feld.id)offen={s:t.parent,feld,T:new Map};offen.T.set(t.id,t);frageHinaus().catch(meldeFehler);
  });

  const punkt=a=>{const f=figuren.ort(a);return f&&!f.verborgen?`${f.x} ${f.y}`:''};
  Hooks.once('ready',()=>{const leitung=game.users.activeGM?.id===game.user.id;for(const a of game.actors){stand.set(a.id,punkt(a));if(leitung&&a.getFlag(ID,'raus'))a.unsetFlag(ID,'raus')}}); // liegengebliebene Wünsche gelten nicht mehr
  Hooks.on('updateActor',(a,d)=>{
    if(nurWerte(d))return; // Schaden, Geld und Ausrüstung ändern weder Ort noch Szene
    if(game.users.activeGM?.id===game.user.id)wunsch(a);
    STIMMUNG.zeige();
    const p=punkt(a), alt=stand.get(a.id)??'';stand.set(a.id,p);if(!p||p===alt||game.users.activeGM?.id!==game.user.id)return; // bei mehreren GMs wird nur einer gefragt
    const f=figuren.lage(a), nah=([,v])=>Math.hypot(f.x-v.x,f.y-v.y);if(!f.spieler)return;
    const ziel=Object.entries(alle()).filter(e=>nah(e)<=NAH).sort((a,b)=>nah(a)-nah(b))[0];if(ziel)frage(ziel[0]).catch(meldeFehler);
  });
  // Jede Karte aus dem Paket wird einmal an ihrem Ort vorgemerkt. Löst der GM die Verknüpfung, bleibt sie gelöst. Hat er die Szene gelöscht, entsteht sie beim nächsten Öffnen neu.
  async function vormerken(){
    if(!bereit14()||!fuehrt())return;await LAGER.bereit();const L=(await karten.liste()).filter(k=>!k.vorlage&&k.nr!=null), W=new Set(game.settings.get(ID,'vorgemerkt')), A=alle(), neu={}, fort=id=>karten.szene(id)??LAGER.finde(id);
    for(const [ort,v] of Object.entries(A)){const s=game.scenes.get(v.s);if(!v.k&&s?.getFlag(ID,'karte'))neu[ort]=kette({...v,id:ort},s)} // Verknüpfungen aus Fassungen bis 3.26.1
    for(const k of L){
      const o=orte.find(o=>o.nr===k.nr);if(!o)continue;const kennt=W.has(k.id);W.add(k.id);if(neu[o.id])continue;
      const v=A[o.id], s=game.scenes.get(v?.s), tot=v&&!s&&!v.k&&!LAGER.hat(v.s), frei=!kennt&&(!v||s?.getFlag(ID,'plan'))&&!L.some(b=>b.nr===k.nr&&fort(b.id));
      if(tot||frei)neu[o.id]={n:o.n,x:o.x,y:o.y,k:k.id,kn:`${k.name} (spielbar)`};
    }
    if(Object.keys(neu).length)await nacheinander(()=>game.settings.set(ID,'szenen',{...alle(),...neu}));
    if(W.size>game.settings.get(ID,'vorgemerkt').length)await nacheinander(()=>game.settings.set(ID,'vorgemerkt',[...W]));
  }
  // Ein Kartenpaket kann einen eigenen Ort der Runde mitbringen: eigenerOrt = {n, k, x, y, b, t, g, bild, alt?: {t: [frühere Texte], g: […]}}. Er kommt einmal von selbst auf die Stadtkarte.
  // Steht seine Karte schon in vorgemerkt, hat der GM ihn gelöscht, dann bleibt er weg, bis er ihn unter „Stadt“ zurückholt. Was der GM an ihm ändert, bleibt.
  async function eigeneOrte(nochmal=false){
    if(!bereit14()||!game.user.isGM)return;const L=(await karten.liste()).filter(k=>k.eigen);if(!L.length)return;
    const neu=[], setze=(k,v)=>JSON.stringify(v)===JSON.stringify(game.settings.get(ID,k))?null:game.settings.set(ID,k,v);
    await nacheinander(async()=>{
      const O={...game.settings.get(ID,'orte')}, V={...alle()}, W=new Set(game.settings.get(ID,'vorgemerkt'));
      for(const {id,nr,name,eigen:{alt={},...e}} of L){
        const da=O[nr];
        if(da){const D=O[nr]={...da};for(const f of['t','g'])if(alt[f]?.includes(da[f]))D[f]=e[f];if(e.bild&&da.bild?.includes(`/${ID}/karten/`)&&da.bild.split('/').pop()===e.bild.split('/').pop())D.bild=e.bild;continue}
        if(W.has(id)&&!nochmal)continue;
        O[nr]={...e,v:false};W.add(id);V[nr]??={n:e.n,x:e.x,y:e.y,k:id,kn:`${name} (spielbar)`};neu.push(e.n);
      }
      await setze('orte',O);await setze('szenen',V);await setze('vorgemerkt',[...W]); // vorgemerkt zuletzt: Bricht es vorher ab, kommt der Ort beim nächsten Mal
    });
    if(neu.length)ui.notifications.info(`${und(neu)} ${neu.length>1?'stehen':'steht'} jetzt als eigener Ort auf der Stadtkarte. Alle Spieler sehen den Ort, sein Bild und den Text für alle. Mit „Verbergen“ auf seiner Seite nimmst du ihn wieder weg.`,{permanent:true});
  }
  // Wirft weg, was auf einer verstauten Karte passiert ist
  async function zuruecksetzen(ort){
    const v=alle()[ort];if(!v||!LAGER.hat(v.s))return;const D=foundry.applications.api.DialogV2, id='sb-neu';await foundry.applications.instances.get(id)?.close({animate:false});
    await new D({id,window:{title:'Karte zurücksetzen?',icon:'fa-solid fa-rotate-left'},position:{width:420},content:`<p>Alles, was auf <strong>${esc(titel(v))}</strong> passiert ist, geht verloren: Figuren, Türen, Nebel und deine Änderungen. Beim nächsten Öffnen ist die Karte wie neu.</p>`,buttons:[
      {action:'ja',label:'Zurücksetzen',icon:'fa-solid fa-rotate-left',callback:()=>{LAGER.verwirf(v.s).then(melde).catch(meldeFehler)}},{action:'nein',label:'Abbrechen',default:true,callback:()=>{}}]}).render({force:true});
  }
  for(const h of['createScene','updateScene','deleteScene'])Hooks.on(h,()=>queueMicrotask(melde));

  // Aus einem Grundriss wird eine Szene im richtigen Maßstab, ohne Wände. Foundry 14 legt den Hintergrund in eine Ebene der Szene.
  // Gibt es die Szene zu diesem Plan schon, bleibt es bei der einen. active:false, weil Foundry sonst die erste Szene einer Welt sofort allen zeigt.
  // „(Grundriss)“ und „(spielbar)“ im Namen halten die beiden Szenen eines Orts auseinander. Ältere Fassungen haben beide gleich genannt.
  // Der Zusatz kommt nur an Namen, die noch so heißen, wie das Modul sie angelegt hat.
  const grundriss=datei=>game.scenes.find(s=>s.getFlag(ID,'plan')===datei), benenne=async(s,name)=>{if(s?.name===name)await s.update({name:`${name} (Grundriss)`})};
  async function namen(){ // räumt beim Öffnen der Karte die gleichen Namen aus älteren Fassungen auf
    if(game.users.activeGM?.id!==game.user.id)return;for(const p of plaene)await benenne(grundriss(p.datei),p.name);for(const k of await karten.liste())await karten.benenne(k);
  }
  async function ausPlan(datei,name){
    const da=grundriss(datei);if(da){await benenne(da,name);return da}
    const pfad=paket()?.dateien[`plaene/${datei}`];if(!pfad)throw new Error('Dieser Grundriss ist nicht im geladenen Paket.');
    const bild=new Image;bild.src=new URL(pfad,document.baseURI).href;await bild.decode().catch(()=>{throw new Error('Der Grundriss ließ sich nicht laden.')});
    const m=MASS[datei.replace(/\.\w+$/,'')]??20, feld=bild.naturalWidth/m*50>8000?25:50, k=feld/m;
    const grund={src:pfad}, d={name:`${name} (Grundriss)`,folder:(await ordner()).id,active:false,navigation:false,flags:{[ID]:{plan:datei}},width:Math.round(bild.naturalWidth*k),height:Math.round(bild.naturalHeight*k),padding:0,tokenVision:false,grid:{type:CONST.GRID_TYPES.GRIDLESS,size:feld,distance:1,units:'m'}};
    return getDocumentClass('Scene').create(game.release.generation>=14?{...d,levels:[{name:'Grundriss',background:grund}]}:{...d,background:grund});
  }

  // Alle Grundrisse auf einmal, für den Knopf in der Karte und für ein Makro. Welche es gibt und wo, weiß nur die offene Karte.
  let plaene=[], orte=[], fertig=null;
  async function grundrisse(){
    if(!plaene.length)throw new Error('Die Grundrisse gehören zum Paket. Bitte lade zuerst in der Karte das Paket.');
    let neu=0;for(const {o,datei,name} of plaene){const vorher=game.scenes.size;const s=await ausPlan(datei,name);if(game.scenes.size>vorher)neu++;if(!alle()[o.id]?.k&&!game.scenes.get(alle()[o.id]?.s))await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y})}
    ui.notifications.info(neu?`${neu} Grundrisse liegen jetzt als Szenen im Ordner „Schatten-Berlin“ und sind mit ihren Orten verknüpft.`:'Alle Grundrisse sind schon als Szenen da.');return neu;
  }
  // Spielbare Karten: Szene und Journal anlegen und den Ort damit verknüpfen. Hängt dort noch der bloße Grundriss, tritt die Karte an seine Stelle.
  // Karten außerhalb Berlins haben keinen Ort (o fehlt) und bleiben ohne Verknüpfung.
  async function spielbar(o,id){
    const {szene:s,neu}=await karten.anlegen(id);if(!o)return{name:s.name,neu};
    const v=alle()[o.id], jetzt=v&&game.scenes.get(v.s);if(!jetzt||jetzt.getFlag(ID,'plan'))await setzen(o.id,kette(o,s));return{name:s.name,neu};
  }
  // Eine Allzweck-Karte für diesen Ort: eigene Szene, damit Token, offene Türen und Notizen bei ihm bleiben
  // Hängt am Ort ein Stimmungsbild, bleibt das verknüpft, und die Karte ist für den Kampf da.
  async function vorlage(o,id){const {szene:s,neu}=await karten.anlegen(id,o), kampf=!!STIMMUNG.ist(game.scenes.get(alle()[o.id]?.s));if(!kampf)await setzen(o.id,kette(o,s));return{name:s.name,neu,kampf}}
  // Allzweck-Karten sind nicht dabei, die entstehen erst an einem Ort
  async function alleKarten(){
    const L=(await karten.liste()).filter(k=>!k.vorlage);if(!L.length)throw new Error('Es ist noch kein Kartenpaket geladen. Lade „schatten-berlin-karten.zip“ in der Karte unter „Leitung“ und „Stadt“.');
    const M=L.map(k=>({k,o:orte.find(o=>o.nr===k.nr)})), n=M.filter(m=>!karten.szene(m.k.id)).length, b=n>1?ui.notifications.info(`${n} Karten werden angelegt.`,{progress:true}):null; // Balken, denn viele Karten dauern
    let neu=0,fern=0;try{for(const {k,o} of M){if(!karten.szene(k.id))b?.update?.({pct:neu/n,message:`Karte ${neu+1} von ${n} wird angelegt: ${k.name}`});if((await spielbar(o,k.id)).neu){neu++;if(!o)fern++}}}finally{b?.update?.({pct:1})}
    ui.notifications.info(neu?`${neu===1?'Eine spielbare Karte ist':neu+' spielbare Karten sind'} angelegt${neu>fern?' und am Ort auf der Karte verknüpft':''}. Im Ordner „Schatten-Berlin“ steht hinter dem Namen „(spielbar)“.${fern?` Karten außerhalb Berlins öffnest du auch in „Leitung“ unter „Stadt“.`:''}`:'Alle spielbaren Karten sind schon da.');return neu;
  }
  const bereit=()=>new Promise((ja,nein)=>{if(plaene.length)return ja();const z=setTimeout(()=>nein(new Error('Die Karte ist nicht rechtzeitig fertig geworden. Bitte versuch es noch einmal.')),30000);fertig=()=>{clearTimeout(z);ja()}});

  // Ein eigener Ort wurde umbenannt, versetzt oder gelöscht: die Verknüpfung zieht mit
  const folge=(id,o)=>{const v=alle()[id];if(v&&(!o||v.n!==o.n||v.x!==o.x||v.y!==o.y))return setzen(id,o?{...v,n:o.n,x:o.x,y:o.y}:null)};
  return{melde,gerufen,bereit,folge,grundrisse,alleKarten,alleBilder,neueBilder,eigeneOrte,leeren(){hoerer.clear();plaene=[]},fuerKarte:{
    ...vorrat, holeOrte:()=>eigeneOrte(true), ohneOrt:()=>{const O=game.settings.get(ID,'orte');return karten.liste().then(L=>L.filter(k=>k.eigen&&!O[k.nr]).map(k=>k.eigen.n))},
    plaene(P,O){plaene=P;orte=O;fertig?.();fertig=null;namen().then(()=>eigeneOrte()).then(vormerken).catch(e=>console.error(ID,e))}, grundrisse, raeumen:async()=>{const n=await LAGER.raeume(true);ui.notifications.info(n?`${n===1?'Eine Karte ist':n+' Karten sind'} verstaut.`:'Es gibt gerade nichts zu verstauen.')},
    karten:()=>karten.liste(), hatKarte:id=>!!karten.szene(id), verstaut:id=>!!LAGER.finde(id), verstaute:()=>LAGER.liste().map(e=>({id:e.id,name:e.name})).sort((a,b)=>a.name.localeCompare(b.name,'de')), raeumtAuf:()=>game.settings.get(ID,'verstauen')&&game.settings.get(ID,'verstautGefragt'), schliesse:ort=>schliesseOrt(szene(alle()[ort].s)), zuruecksetzen, licht:()=>karten.einstellen(), alleKarten, spielbar, vorlage,
    bild, alleBilder, bilder:()=>STIMMUNG.bilder(), hatBild:nr=>!!STIMMUNG.ausPaket(nr),
    // Weitere Szenen eines Orts neben der verknüpften
    weitere:ort=>[...STIMMUNG.vonOrt(ort),...kopien(ort)].filter(s=>s.id!==alle()[ort]?.s).map(s=>({id:s.id,name:s.name,bild:!!s.getFlag&&!!STIMMUNG.ist(s)})),
    async szeneAnsehen(id){await(await hier(id)).view();fenster()?.minimize()}, szeneOeffnen:async(ort,id)=>oeffne(ort,false,await hier(id)),
    async karteAnsehen(id){await(await karte(id)).view();fenster()?.minimize()}, async karteOeffnen(id){const s=await karte(id), v=(await ortVon(s))?.[1];if(v)await hinein(s,dort(v));return fuerAlle(s)},
    hoere(f){hoerer.add(f)}, sag:(t,art='info')=>ui.notifications[art](t),
    alle:()=>Object.entries(alle()).map(([ort,v])=>({ort,...v,szene:titel(v),da:!!game.scenes.get(v.s),verstaut:LAGER.hat(v.s),spielbar:!!v.k||!!game.scenes.get(v.s)?.getFlag(ID,'karte'),kopie:!!v.kopie||!!game.scenes.get(v.s)?.getFlag(ID,'kopie'),bild:STIMMUNG.ist(game.scenes.get(v.s))?game.scenes.get(v.s).getFlag(ID,'bild'):null})),
    liste:()=>game.scenes.map(s=>({id:s.id,name:s.name})).sort((a,b)=>a.name.localeCompare(b.name,'de')),
    setze:(o,id)=>setzen(o.id,kette(o,szene(id))), loese:ort=>setzen(ort,null),
    async plan(o,datei,name){const s=await ausPlan(datei,name);await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y});return s.name},
    async ansehen(ort){await(await da(ort)).view();fenster()?.minimize()}, oeffne:ort=>oeffne(ort,false),
  }};
}
