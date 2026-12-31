// Das Lager für spielbare Karten. Foundry schickt bei jeder Anmeldung alle Szenen der Welt an alle, von einem Kompendium nur das Verzeichnis.
// Darum liegen Karten, auf denen gerade niemand ist, in einem Kompendium der Welt. Dort bleibt alles: Figuren, Türen, Licht, Notizen, eigene Änderungen und der aufgedeckte Nebel.
// Wird die Karte wieder gebraucht, kommt sie mit derselben Kennung zurück. Gelöscht wird das eine erst, wenn das andere geprüft daliegt. Gibt es beide, gilt die Szene in der Welt.
const NAME='schatten-berlin-lager', TAKT=20000, RUHE=300000, PACHT=60000; // RUHE: so lange muss eine Szene verlassen sein

export function lager(ID,{texte}){
  const SC=()=>getDocumentClass('Scene'), FC=()=>getDocumentClass('FogExploration'), pack=()=>game.packs.get('world.'+NAME), fuehrt=()=>game.users.activeGM?.id===game.user.id;
  // Zeitstempel zählen nicht, alles andere schon
  const glatt=o=>Array.isArray(o)?o.map(glatt):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).filter(k=>k!=='_stats').sort().map(k=>[k,glatt(o[k])])):o;
  const gleich=(a,b)=>JSON.stringify(glatt(a))===JSON.stringify(glatt(b));
  const frisch=async id=>(await SC().database.get(SC(),{query:{_id:id},pack:pack().collection}))[0]??null; // vom Server, nicht aus dem Speicher des Browsers
  const nebel=async id=>(await FC().database.get(FC(),{query:{scene:id}})).map(d=>d.toObject());

  let bau=null;
  const oeffne=()=>pack()??(bau??=(async()=>{
    const P=await foundry.documents.collections.CompendiumCollection.createCompendium({type:'Scene',label:'Schatten-Berlin: verstaute Karten',name:NAME});
    await P.configure({ownership:{PLAYER:'NONE',TRUSTED:'NONE',ASSISTANT:'OWNER',GAMEMASTER:'OWNER'}}); // Spieler sollen dort keine Orte lesen
    await verzeichnis();return P;
  })().finally(()=>{bau=null}));
  const verzeichnis=()=>pack()?.getIndex({fields:['karte','kopie','stand'].map(f=>`flags.${ID}.${f}`)});
  const liste=()=>[...pack()?.index??[]].filter(e=>!game.scenes.get(e._id)).map(e=>({id:e._id,name:e.name,karte:e.flags?.[ID]?.karte??null,kopie:e.flags?.[ID]?.kopie??null,stand:e.flags?.[ID]?.stand??null}));

  // Immer nur einer: im eigenen Browser über eine Reihe, zwischen mehreren Browsern der Spielleitung über eine Sperre in der Welt.
  // Sonst löscht der eine die Kopie, auf die sich der andere gerade verlässt. Die Sperre läuft ab, falls ein Browser mittendrin zugeht.
  const FACH=`${ID}.sperre`, ICH=sessionStorage.getItem(FACH)??Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('');
  sessionStorage.removeItem(FACH);addEventListener('pagehide',()=>sessionStorage.setItem(FACH,ICH)); // nach F5 mittendrin gilt die eigene Sperre weiter, ein duplizierter Tab bekommt sie nicht
  const uhr=()=>game.time?.serverTime??Date.now(), warte=ms=>new Promise(ja=>setTimeout(ja,ms));
  const halter=()=>game.settings.get(ID,'sperre'), meine=(rest=0)=>{const h=halter();return h?.wer===ICH&&h.bis-uhr()>rest};
  async function sperre(){
    for(let i=0;!meine(PACHT/2);i++){
      const h=halter();
      if(!h?.wer||h.wer===ICH||h.bis<=uhr()||h.bis-uhr()>2*PACHT){ // nach einem Neustart der Welt beginnt Foundrys Uhr von vorn
        const neu=h?.wer!==ICH;await game.settings.set(ID,'sperre',{wer:ICH,bis:uhr()+PACHT});if(neu)await warte(500);if(meine())return} // greifen zwei zugleich zu, gilt der letzte Eintrag
      if(i===4)ui.notifications.info('In einem anderen Browser der Spielleitung wird gerade eine Karte verstaut oder geholt. Einen Moment noch.');
      await warte(300+Math.random()*300);
    }
  }
  let reihe=Promise.resolve(), wartend=0;const fertig=()=>{if(!--wartend&&halter()?.wer===ICH)return game.settings.set(ID,'sperre',{}).catch(e=>console.error(ID,e))};
  const allein=f=>{
    wartend++;
    const p=reihe.then(async()=>{
      const z=setTimeout(()=>ui.notifications.warn('Eine Karte braucht ungewöhnlich lange. Falls nichts mehr passiert, lade Foundry mit F5 neu. Verloren geht dabei nichts.',{permanent:true}),90000);
      try{await sperre();return await f()}finally{clearTimeout(z);await fertig()}
    });
    reihe=p.catch(()=>{});return p;
  };
  const zuletzt=new Map(); // Szene → wann sie zuletzt gebraucht wurde
  const kampf=s=>[...game.combats??[]].some(c=>c.scene?.id===s.id||[...c.combatants??[]].some(k=>k.sceneId===s.id));
  const gebraucht=s=>s.active||game.users.some(u=>u.active&&u.viewedScene===s.id)||kampf(s);
  // Hat der GM eine Karte dupliziert, fände der Ort nur eine davon wieder. Dann bleiben alle als Szenen da.
  const schluessel=s=>`${s.getFlag(ID,'karte')} ${s.getFlag(ID,'kopie')??''}`;
  const eindeutig=s=>!game.scenes.some(x=>x.id!==s.id&&x.getFlag(ID,'karte')&&schluessel(x)===schluessel(s))&&!liste().some(e=>`${e.karte} ${e.kopie??''}`===schluessel(s));
  const bekannt=n=>!n.user||game.users.get(n.user), KOPF=['active','ownership','flags','folder','sort','navigation','navOrder','navName','thumb']; // darf beim Zurückholen abweichen, etwa weil ein anderes Modul etwas dazuschreibt

  /** Verstaut eine Szene. zu: auch, wenn sie noch offen ist, dann geht sie bei allen zu. Liefert, ob sie jetzt im Lager liegt. */
  const verstaue=(s,zu=false,seit=Date.now())=>allein(async()=>{
    const belegt=()=>!zu&&(gebraucht(s)||zuletzt.get(s.id)>seit);if(!game.scenes.get(s.id)||belegt()||!eindeutig(s))return false;const P=await oeffne();if(P.locked)throw new Error('Das Kompendium „Schatten-Berlin: verstaute Karten“ ist gesperrt. Bitte entsperre es, sonst lassen sich keine Karten verstauen.');
    await verzeichnis();if(!eindeutig(s))return false; // ein anderer Browser kann inzwischen etwas verstaut haben
    const alt=P.index.has(s.id)?await frisch(s.id):null;let N=await nebel(s.id);
    if(alt){ // ein Rest, falls beim Zurückholen die Verbindung abgerissen ist: erst seinen Nebel in die Welt, dann weg damit
      const da=new Set(N.map(n=>`${n.user} ${n.level}`)), R=(alt.flags?.[ID]?.lager?.nebel??[]).filter(n=>bekannt(n)&&!da.has(`${n.user} ${n.level}`));
      if(R.length){await FC().createDocuments(R,{keepId:true});N=await nebel(s.id)}await alt.delete();
    }
    const vorher=s.toObject(), d={...vorher,active:false,flags:{...vorher.flags,[ID]:{...vorher.flags?.[ID],lager:{nebel:N,texte:texte(s)}}}};
    await SC().create(d,{pack:P.collection,keepId:true,keepEmbeddedIds:true});
    const c=await frisch(s.id);if(!c||!gleich(c.toObject(),d)){await c?.delete();throw new Error(`„${s.name}“ ließ sich nicht vollständig verstauen und bleibt deshalb als Szene da.`)}
    const N2=await nebel(s.id);if(!gleich(N,N2)){const F={...d.flags[ID].lager,nebel:N2};await c.update({[`flags.${ID}.lager`]:F});if(!gleich((await frisch(s.id))?.flags?.[ID]?.lager,F))return false} // jemand hat inzwischen weiter aufgedeckt
    if(!game.scenes.get(s.id)||!meine())return false; // die Kopie ist dann vielleicht die einzige und bleibt auf jeden Fall liegen
    if(!gleich(s.toObject(),vorher)||belegt()){await c.delete();return false} // inzwischen ist dort etwas passiert
    await s.delete();return true;
  });
  /** Holt eine Szene zurück in die Welt. Liefert {szene, texte: Stand der Texte beim Verstauen}, texte fehlt, wenn sie schon da war. */
  const hole=id=>allein(async()=>{
    const da=game.scenes.get(id);zuletzt.set(id,Date.now());if(da)return{szene:da};
    const c=pack()?await frisch(id):null;if(!c)throw new Error('Diese Karte ist nicht mehr verstaut.');
    const d=c.toObject(), {nebel:N=[],texte:t=null}=d.flags[ID]?.lager??{};if(d.flags[ID])delete d.flags[ID].lager;if(d.folder&&!game.folders.get(d.folder))d.folder=null;
    ui.notifications.info(`„${d.name}“ wird geholt.`);
    const s=await SC().create(d,{keepId:true,keepEmbeddedIds:true});
    const o=s?.toObject(), anders=o?Object.keys(d).filter(k=>!KOPF.includes(k)&&k!=='_stats'&&!gleich(o[k],d[k])):[];
    if(!s||anders.some(k=>Array.isArray(d[k])&&d[k].some(x=>x?._id&&!o[k]?.some(y=>y._id===x._id)))){await s?.delete();throw new Error(`„${d.name}“ ließ sich nicht vollständig zurückholen. Sie liegt unverändert im Kompendium „Schatten-Berlin: verstaute Karten“.`)}
    const n=N.filter(bekannt);if(n.length)await FC().createDocuments(n,{keepId:true});
    if(anders.length)console.warn(ID,`„${d.name}“ weicht nach dem Zurückholen ab: ${anders.join(', ')}. Die Kopie im Kompendium bleibt zur Sicherheit liegen.`);else if(meine())await c.delete();
    zuletzt.set(id,Date.now());return{szene:s,texte:t};
  });
  const verwirf=id=>allein(async()=>{const c=pack()&&!game.scenes.get(id)?await frisch(id):null;if(c)await c.delete()});

  const an=()=>game.release.generation>=14&&fuehrt()&&game.settings.get(ID,'verstauen')&&game.settings.get(ID,'verstautGefragt');
  // Für die Auswahl wird einmal gezählt. Vor dem Verstauen selbst prüft eindeutig() jede Karte noch einmal frisch.
  const karten=()=>{
    const S=game.scenes.filter(s=>s.getFlag(ID,'karte')), Z=new Map(), zaehle=k=>Z.set(k,(Z.get(k)??0)+1);if(!S.length)return S;
    for(const s of S)zaehle(schluessel(s));for(const e of liste())zaehle(`${e.karte} ${e.kopie??''}`);return S.filter(s=>Z.get(schluessel(s))===1);
  };
  const beklagt=new Set();
  let laeuft=false;
  /** Verstaut alle verlassenen Karten. sofort: ohne die Wartezeit */
  async function raeume(sofort=false){
    if(laeuft)return 0;laeuft=true;wartend++;let n=0;if(sofort)beklagt.clear();
    try{
      const jetzt=Date.now(), L=[];
      for(const s of karten()){if(gebraucht(s))zuletzt.set(s.id,jetzt);else if(!zuletzt.has(s.id)&&!sofort)zuletzt.set(s.id,jetzt);else if(sofort||jetzt-zuletzt.get(s.id)>=RUHE)L.push(s)}
      const b=L.length>2?ui.notifications.info(`${L.length} Karten werden verstaut. Du kannst weiterspielen.`,{progress:true}):null;
      for(const [i,s] of L.entries()){
        b?.update?.({pct:i/L.length,message:`Karte ${i+1} von ${L.length} wird verstaut: ${s.name}`});
        try{if(await verstaue(s,false,jetzt)){n++;if(!sofort&&!b)ui.notifications.info(`„${s.name}“ ist verstaut. Du findest sie an ihrem Ort auf der Karte oder in „Leitung“ unter „Stadt“.`)}}catch(e){console.error(ID,e);zuletzt.set(s.id,Date.now());if(!beklagt.has(s.id)){beklagt.add(s.id);ui.notifications.warn(e.message)}}
      }
      b?.update?.({pct:1});
    }finally{laeuft=false;await fertig()} // die Sperre bleibt so lange beim selben Browser
    return n;
  }
  // Welten, in denen schon Karten als Szenen liegen, fragt das Modul vorher
  async function frage(){
    if(!(game.release.generation>=14)||!fuehrt()||game.settings.get(ID,'verstautGefragt')||!game.settings.get(ID,'verstauen'))return;
    const n=karten().length, ja=()=>game.settings.set(ID,'verstautGefragt',true);if(!n)return ja();
    const D=foundry.applications.api.DialogV2, tu=f=>()=>{f().catch(e=>{console.error(ID,e);ui.notifications.error(e.message)})};
    await new D({id:'sb-lager',window:{title:'Schneller anmelden',icon:'fa-solid fa-box-archive'},position:{width:480},
      content:`<p>Foundry lädt bei jeder Anmeldung alle Szenen, für jeden in der Runde. ${n===1?'Eine davon ist eine spielbare Karte':n+' davon sind spielbare Karten'} von Schatten-Berlin.</p><p>Das Modul kann Karten verstauen, auf denen gerade niemand ist. Sie liegen dann im Kompendium „Schatten-Berlin: verstaute Karten“ statt bei den Szenen. Figuren, Türen, Nebel und deine Änderungen bleiben erhalten. Öffnest du eine Karte am Ort oder kommt dort eine Figur an, ist sie nach ein paar Sekunden wieder da.</p><p>Beim ersten Mal dauert das einige Minuten. Mach vorher am besten eine Sicherung der Welt. Ein- und ausschalten kannst du das jederzeit in den Einstellungen von Schatten-Berlin.</p>`,
      buttons:[{action:'ja',label:'Verstauen',icon:'fa-solid fa-box-archive',default:true,callback:tu(async()=>{await ja();const n=await raeume(true);ui.notifications.info(`${n===1?'Eine Karte ist':n+' Karten sind'} verstaut. Ab der nächsten Anmeldung geht es schneller.`)})},
        {action:'spaeter',label:'Später fragen',callback:()=>{}},{action:'nein',label:'Nie verstauen',callback:tu(()=>game.settings.set(ID,'verstauen',false))}]}).render({force:true});
  }
  async function start(){
    if(!game.user.isGM)return;await verzeichnis();setInterval(()=>{if(an())raeume().catch(e=>console.error(ID,e))},TAKT);await frage();
  }
  const lies=id=>frisch(id).catch(()=>null); // eine verstaute Karte samt Inhalt, nur zum Ansehen. Das dauert je Karte spürbar, also nie alle auf Verdacht
  return{start,lies,frage,verstaue,hole,verwirf,raeume,liste,allein,kampf,eindeutig,bereit:verzeichnis,gesperrt:()=>!!pack()?.locked,brauche:id=>zuletzt.set(id,Date.now()),hat:id=>liste().some(e=>e.id===id),finde:(karte,kopie=null)=>liste().find(e=>e.karte===karte&&e.kopie===kopie)??null};
}
