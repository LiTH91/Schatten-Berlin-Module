// Szenen an Orten. Der GM verknüpft einen Ort der Karte mit einer Szene seiner Welt. Kommt dort die Figur eines Spielers an, wird er
// gefragt, ob die Szene aufgehen soll, und für wen. Die Verknüpfungen stehen in einer Einstellung der Welt, die Szenen gehören dem GM.
const NAH=.5; // so weit darf eine Figur vom Ort entfernt stehen, in Karteneinheiten zu 60 Metern
// Wie viele Bildpunkte auf den Grundrissen einem Meter entsprechen, abgemessen am aufgedruckten Maßstab
const MASS={babylon:21.5,engel:52.5,funpark:6.45,hauergasse:13.4,kasbah:36.5,keller:13.4,osram:5.6,schrapnell:43.5,schule:11.3,vesuv:21.75};
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`), und=L=>L.length<2?L.join():`${L.slice(0,-1).join(', ')} und ${L.at(-1)}`;

export function szenen(ID,nacheinander,{figuren,karten,paket,fenster}){
  const hoerer=new Set(), stand=new Map(); // stand: wo jede Figur zuletzt war, damit nur eine Ankunft zählt und nicht jede Änderung am Akteur
  const alle=()=>game.settings.get(ID,'szenen')??{};
  const setzen=(ort,v)=>nacheinander(()=>{const A={...alle()};if(v)A[ort]=v;else delete A[ort];return game.settings.set(ID,'szenen',A)});
  const melde=()=>{for(const f of hoerer)f()};
  const szene=id=>{const s=game.scenes.get(id);if(!s)throw new Error('Diese Szene gibt es nicht mehr.');return s};
  const dort=v=>game.actors.filter(a=>{const f=figuren.lage(a);return f.da&&f.spieler&&!f.verborgen&&Math.hypot(f.x-v.x,f.y-v.y)<=NAH});

  // Ein Ruf geht über eine Einstellung der Welt an alle. Die kann nur ein GM ändern, also kann auch nur er jemanden in eine Szene holen.
  const ruf=(s,wer,zeig)=>{karten.freigabe(game.scenes.get(s),wer);return nacheinander(()=>game.settings.set(ID,'ruf',{s,wer,zeig,t:Date.now()}))};
  function gerufen({s,wer,zeig}){
    if(wer&&!wer.includes(game.user.id))return;const z=game.scenes.get(s);if(!z)return;
    fenster()?.minimize();if(zeig&&game.scenes.viewed?.id!==s)z.view();
  }
  const fuerAlle=async s=>{const schon=s.active;if(!schon)await s.activate();return ruf(s.id,null,schon)}; // eine schon aktive Szene holt Foundry nicht noch einmal nach vorn
  async function oeffne(ort,nurDort){
    const v=alle()[ort];if(!v)return;const s=szene(v.s);
    return nurDort?ruf(s.id,[...new Set([game.user.id,...dort(v).flatMap(a=>figuren.nutzer(a).map(u=>u.id))])],true):fuerAlle(s);
  }
  const meldeFehler=e=>{console.error(ID,e);ui.notifications.error(e.message)};
  async function frage(ort){
    const v=alle()[ort], id=`sb-ankunft-${ort}`, D=foundry.applications.api.DialogV2, L=v&&dort(v).map(a=>figuren.lage(a).name);if(!L?.length||!game.scenes.get(v.s))return;
    await foundry.applications.instances.get(id)?.close({animate:false}); // kommt noch jemand an, gilt nur die neue Frage
    new D({id,window:{title:'Schatten-Berlin',icon:'fa-solid fa-city'},position:{width:440},content:`<p>${esc(und(L))} ${L.length>1?'sind':'ist'} hier angekommen: <strong>${esc(v.n)}</strong>. Szene öffnen?</p>`,buttons:[
      {action:'dort',label:'Nur wer dort ist',icon:'fa-solid fa-user',default:true,callback:()=>{oeffne(ort,true).catch(meldeFehler)}},
      {action:'alle',label:'Alle',icon:'fa-solid fa-users',callback:()=>{oeffne(ort,false).catch(meldeFehler)}},
      {action:'nein',label:'Nicht jetzt',callback:()=>{}}]}).render({force:true});
  }
  const punkt=a=>{const f=figuren.lage(a);return f.da&&!f.verborgen?`${f.x} ${f.y}`:''};
  Hooks.once('ready',()=>{for(const a of game.actors)stand.set(a.id,punkt(a))});
  Hooks.on('updateActor',a=>{
    const p=punkt(a), alt=stand.get(a.id)??'';stand.set(a.id,p);if(!p||p===alt||game.users.activeGM?.id!==game.user.id)return; // bei mehreren GMs wird nur einer gefragt
    const f=figuren.lage(a), nah=([,v])=>Math.hypot(f.x-v.x,f.y-v.y);if(!f.spieler)return;
    const ziel=Object.entries(alle()).filter(e=>nah(e)<=NAH).sort((a,b)=>nah(a)-nah(b))[0];if(ziel)frage(ziel[0]).catch(meldeFehler);
  });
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
    const O=getDocumentClass('Folder'), ordner=game.folders.find(f=>f.type==='Scene'&&f.getFlag(ID,'ordner'))??await O.create({name:'Schatten-Berlin',type:'Scene',flags:{[ID]:{ordner:true}}});
    const grund={src:pfad}, d={name:`${name} (Grundriss)`,folder:ordner.id,active:false,navigation:false,flags:{[ID]:{plan:datei}},width:Math.round(bild.naturalWidth*k),height:Math.round(bild.naturalHeight*k),padding:0,tokenVision:false,grid:{type:CONST.GRID_TYPES.GRIDLESS,size:feld,distance:1,units:'m'}};
    return getDocumentClass('Scene').create(game.release.generation>=14?{...d,levels:[{name:'Grundriss',background:grund}]}:{...d,background:grund});
  }

  // Alle Grundrisse auf einmal, für den Knopf in der Karte und für ein Makro. Welche es gibt und wo, weiß nur die offene Karte.
  let plaene=[], orte=[], fertig=null;
  async function grundrisse(){
    if(!plaene.length)throw new Error('Die Grundrisse gehören zum Paket. Bitte lade zuerst in der Karte das Paket.');
    let neu=0;for(const {o,datei,name} of plaene){const vorher=game.scenes.size;const s=await ausPlan(datei,name);if(game.scenes.size>vorher)neu++;if(!alle()[o.id]||!game.scenes.get(alle()[o.id].s))await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y})}
    ui.notifications.info(neu?`${neu} Grundrisse liegen jetzt als Szenen im Ordner „Schatten-Berlin“ und sind mit ihren Orten verknüpft.`:'Alle Grundrisse sind schon als Szenen da.');return neu;
  }
  // Spielbare Karten: Szene und Journal anlegen und den Ort damit verknüpfen. Hängt dort noch der bloße Grundriss, tritt die Karte an seine Stelle.
  // Karten außerhalb Berlins haben keinen Ort (o fehlt) und bleiben ohne Verknüpfung.
  async function spielbar(o,id){
    const {szene:s,neu}=await karten.anlegen(id);if(!o)return{name:s.name,neu};
    const v=alle()[o.id], jetzt=v&&game.scenes.get(v.s);if(!jetzt||jetzt.getFlag(ID,'plan'))await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y});return{name:s.name,neu};
  }
  async function alleKarten(){
    const L=await karten.liste();if(!L.length)throw new Error('Es ist noch kein Kartenpaket geladen. Lade „schatten-berlin-karten.zip“ in der Karte unter „Leitung“ und „Stadt“.');
    const M=L.map(k=>({k,o:orte.find(o=>o.nr===k.nr)})), n=M.filter(m=>!karten.szene(m.k.id)).length, b=n>1?ui.notifications.info(`${n} Karten werden angelegt.`,{progress:true}):null; // Balken, denn viele Karten dauern
    let neu=0,fern=0;try{for(const {k,o} of M){if(!karten.szene(k.id))b?.update?.({pct:neu/n,message:`Karte ${neu+1} von ${n} wird angelegt: ${k.name}`});if((await spielbar(o,k.id)).neu){neu++;if(!o)fern++}}}finally{b?.update?.({pct:1})}
    ui.notifications.info(neu?`${neu===1?'Eine spielbare Karte ist':neu+' spielbare Karten sind'} angelegt${neu>fern?' und am Ort auf der Karte verknüpft':''}. Im Ordner „Schatten-Berlin“ steht hinter dem Namen „(spielbar)“.${fern?' Karten außerhalb Berlins öffnest du auch in „Leitung“ unter „Stadt“.':''}`:'Alle spielbaren Karten sind schon da.');return neu;
  }
  const bereit=()=>new Promise((ja,nein)=>{if(plaene.length)return ja();const z=setTimeout(()=>nein(new Error('Die Karte ist nicht rechtzeitig fertig geworden. Bitte versuch es noch einmal.')),30000);fertig=()=>{clearTimeout(z);ja()}});

  // Ein eigener Ort wurde umbenannt, versetzt oder gelöscht: die Verknüpfung zieht mit
  const folge=(id,o)=>{const v=alle()[id];if(v&&(!o||v.n!==o.n||v.x!==o.x||v.y!==o.y))return setzen(id,o?{...v,n:o.n,x:o.x,y:o.y}:null)};
  return{melde,gerufen,bereit,folge,grundrisse,alleKarten,leeren(){hoerer.clear();plaene=[]},fuerKarte:{
    plaene(P,O){plaene=P;orte=O;fertig?.();fertig=null;namen().catch(e=>console.error(ID,e))}, grundrisse,
    karten:()=>karten.liste(), hatKarte:id=>!!karten.szene(id), licht:()=>karten.einstellen(), alleKarten, spielbar,
    async karteAnsehen(id){await karten.szene(id).view();fenster()?.minimize()}, karteOeffnen:id=>fuerAlle(karten.szene(id)),
    hoere(f){hoerer.add(f)}, sag:(t,art='info')=>ui.notifications[art](t),
    alle:()=>Object.entries(alle()).map(([ort,v])=>({ort,...v,szene:game.scenes.get(v.s)?.name??'',spielbar:!!game.scenes.get(v.s)?.getFlag(ID,'karte')})),
    liste:()=>game.scenes.map(s=>({id:s.id,name:s.name})).sort((a,b)=>a.name.localeCompare(b.name,'de')),
    setze:(o,id)=>setzen(o.id,{s:szene(id).id,n:o.n,x:o.x,y:o.y}), loese:ort=>setzen(ort,null),
    async plan(o,datei,name){const s=await ausPlan(datei,name);await setzen(o.id,{s:s.id,n:o.n,x:o.x,y:o.y});return s.name},
    async ansehen(ort){await szene(alle()[ort].s).view();fenster()?.minimize()}, oeffne:ort=>oeffne(ort,false),
  }};
}
