// Neue Fassungen: vergleicht nach dem Laden eines Pakets die Szenen und Figuren der Welt damit und bietet an, Veraltetes zu erneuern. Nur für die Spielleitung.
// Erneuert wird an Ort und Stelle. Szene, Figur, Token und eigene Zeichnungen bleiben, es ändert sich nur, was das Modul angelegt hat.
// Seit Fassung 3.32.0 trägt alles Angelegte die Flagge stand = [Fassung im Paket, Abdruck beim Anlegen], bei Szenen dazu die Fassung der Ausgänge. Ohne sie zählt der Vergleich mit dem Paket, und weil eigene Änderungen dann nicht zu erkennen sind, bleibt der Haken weg.
import {abdruck} from './karten.js';
import {klartext,rein} from './klartext.js';

const HALB='offen'; // steht als Stand an einer Szene, solange sie erneuert wird
const klar=h=>String(h??'').replace(/<[^>]*>|\s+|&\w+;/g,''), wenn=(...L)=>L.filter(Boolean);
export function neustand(ID,{karten,akteure,nacheinander}){
  const sag=(t,art='info',mehr={})=>ui.notifications[art](rein(t),mehr), LAGER=karten.LAGER;let beschaeftigt=false;
  const alt=(d,seit)=>!!seit&&Number.isFinite(d._stats?.createdTime)&&d._stats.createdTime<Date.parse(seit); // sicher aus einer früheren Fassung
  const herkunft=(d,k)=>alt(d,k.neuSeit)?'aus einer früheren Fassung, eigene Änderungen sind nicht zu erkennen':'weicht vom Paket ab, vielleicht von dir geändert';
  const offen=s=>s.active||game.users.some(u=>u.active&&u.viewedScene===s.id), unseres=src=>!src||src.includes(`/${ID}/`);
  const tokenVon=a=>game.scenes.map(s=>[s,[...s.tokens].filter(t=>t.actorId===a.id)]).filter(([,T])=>T.length);

  /* ---------- Szenen ---------- */
  const groesse=new Map(), laenge=p=>{if(!groesse.has(p))groesse.set(p,fetch(new URL(p,document.baseURI),{method:'HEAD'}).then(r=>r.ok?r.headers.get('content-length'):null,()=>null));return groesse.get(p)};
  // Dasselbe Bild kann nach einem neuen Paket unter einer anderen Adresse liegen
  async function andereBilder(s,d){
    const L=[];for(const l of d.levels){const da=[...s.levels].find(x=>(x.id??x._id)===l._id)?.background?.src;if(!da||da===l.background.src||!da.includes(`/${ID}/karten/`))continue; // ein eigenes Bild des GM bleibt
      const [a,b]=await Promise.all([laenge(da),laenge(l.background.src)]);if(b&&a!==b)L.push(l)}
    return L;
  }
  // Verstaute Karten liest das Modul nur, wenn ihr Verzeichniseintrag nicht reicht. Welche schon auf dem Stand dieses Pakets sind, merkt sich der Browser
  const FACH=`${ID}.geprueft.${game.world?.id}`, stempelVon=B=>`${B.stand} ${B.felder} ${B.paket}`;
  async function szenen(alles){
    const P=new Map(), L=[], plan=async id=>{if(!P.has(id))P.set(id,await karten.bauplan(id).catch(e=>{console.warn(ID,e);return null}));return P.get(id)};
    await LAGER.bereit();
    let G={};try{G=JSON.parse(localStorage.getItem(FACH))??{}}catch{}
    const liegt=LAGER.liste().filter(e=>e.karte), lesen=[];for(const e of liegt){const B=await plan(e.karte);if(B&&G[e.id]!==stempelVon(B)&&(alles||!behalten()[e.id]?.startsWith(`${B.stand} ${B.felder} `)))lesen.push(e.id)}
    const b=lesen.length>3?ui.notifications.info(`${lesen.length} verstaute Karten werden verglichen. Du kannst weiterspielen.`,{progress:true}):null;
    const alle=async function*(){yield*game.scenes.filter(s=>s.getFlag(ID,'karte'));for(const [i,id] of lesen.entries()){b?.update?.({pct:i/lesen.length});const s=await LAGER.lies(id);if(s?.getFlag(ID,'karte'))yield s}};
    for await(const s of alle()){
      const id=s.getFlag(ID,'karte'), B=await plan(id);if(!B)continue; // zu dieser Szene ist gerade kein Paket geladen
      const {k,d,stand}=B, f=s.getFlag(ID,'stand'), jetzt=abdruck(s), neu=f?f[0]!==stand:jetzt!==abdruck(d)||alt(s,k.neuSeit), bilder=await andereBilder(s,d);
      const wege=!neu&&!!f?.[2]&&f[2]!==B.felder&&[...s.drawings].some(z=>z.flags?.[ID]?.ausgang);if(!neu&&!wege&&!bilder.length){if(LAGER.hat(s.id))G[s.id]=stempelVon(B);continue} // ohne ein einziges Feld hat der GM die Ausgänge abgeschaltet
      const halb=f?.[0]===HALB, sicher=halb||f?.[1]===jetzt, da=game.scenes.get(s.id), auf=!!da&&offen(da), n=[...s.tokens].length, groesse=neu&&(s.width!==d.width||s.height!==d.height||s.grid.size!==d.grid.size);
      L.push({id:s.id,was:`${stand} ${B.felder} ${bilder.map(l=>l.background.src).join(' ')}`,text:`Karte „${s.name}“`,an:!neu||sicher&&!auf&&!groesse,
        info:neu?wenn(halb&&'beim letzten Mal nicht fertig geworden',!sicher&&(f?'von dir geändert':herkunft(s,k)),auf&&'gerade offen',!da&&'verstaut',groesse&&'andere Größe, Token und Nebel danach prüfen',n&&(n>1?`${n} Token bleiben stehen`:'ein Token bleibt stehen')):wenn(bilder.length&&'nur ein neues Kartenbild',wege&&'nur andere Ausgänge'),
        tu:()=>daheim(s.id,async S=>{if(neu)return LAGER.allein(()=>erneuere(S,id));if(bilder.length)await S.updateEmbeddedDocuments('Level',bilder.map(l=>({_id:l._id,background:{src:l.background.src}})));if(wege)await karten.setzeAusgaenge(S,k)})});
    }
    b?.update?.({pct:1});try{localStorage.setItem(FACH,JSON.stringify(Object.fromEntries(Object.entries(G).filter(([id])=>liegt.some(e=>e.id===id)))))}catch{}
    return L;
  }
  // Holt eine verstaute Karte und legt sie danach gleich zurück, sonst bekämen alle Spieler bei vielen Haken jede Szene geschickt
  async function daheim(id,f){
    const da=game.scenes.get(id), s=da??await karten.hole(id), h=await f(s);
    if(!da)await LAGER.verstaue(s).catch(e=>console.warn(ID,e)); // klappt es nicht, bleibt sie als Szene da
    return h;
  }
  // Läuft unter der Sperre des Lagers, also nie in zwei Browsern zugleich
  async function erneuere(s,id){
    if(LAGER.kampf(s))throw klartext('Dort läuft gerade ein Kampf. Beende ihn zuerst.');
    const {k,d:N,stand,felder,buecher}=await karten.bauplan(id,true), kid=x=>x.id??x._id, eigen=x=>x.flags?.[ID], ohne=L=>L.map(({_id,...x})=>x), hinweis=[];
    const f=s.getFlag(ID,'stand');if(f?.[0]===stand&&f[2]===felder&&f[1]===abdruck(s))return hinweis; // eine andere Spielleitung war schneller
    await s.setFlag(ID,'stand',[HALB,'','']); // bricht es ab, ist die Karte beim nächsten Vergleich wieder dabei
    // Ebenen des Moduls erkennt man an ihrer Kennung, eigene des GM bleiben
    const soll=new Set(N.levels.map(l=>l._id)), da=new Set([...s.levels].map(kid)), vor=karten.kennung(id,'').replace(/0+$/,''), fort=[...da].filter(e=>e.startsWith(vor)&&!soll.has(e)), dazu=N.levels.filter(l=>!da.has(l._id));
    if(dazu.length)await s.createEmbeddedDocuments('Level',dazu,{keepId:true});
    await s.updateEmbeddedDocuments('Level',N.levels.filter(l=>da.has(l._id)).map(({background,...l})=>unseres([...s.levels].find(x=>kid(x)===l._id).background?.src)?{...l,background}:l)); // ein eigenes Kartenbild bleibt
    if(s.width!==N.width||s.height!==N.height||s.grid.size!==N.grid.size){await s.update({width:N.width,height:N.height,initialLevel:N.initialLevel,...(s.grid.size!==N.grid.size?{grid:N.grid}:{})});hinweis.push('Die Karte hat eine andere Größe. Prüf, ob die Token richtig stehen, und setz den Nebel zurück.')}
    else if(s.initialLevel!==N.initialLevel)await s.update({initialLevel:N.initialLevel});
    if(fort.length){const T=[...s.tokens].filter(t=>fort.includes(t.level)).map(t=>({_id:t.id,level:N.initialLevel}));if(T.length)await s.updateEmbeddedDocuments('Token',T)}
    // Hat der GM Türstreifen oder Ausgänge abgeschaltet, bleiben sie weg
    const Z=[...s.drawings], hat=f=>Z.some(z=>eigen(z)?.[f]), an=f=>hat(f)||!s.getFlag(ID,f==='tuer'?'licht':'ausgaenge');
    const zeichnungen=N.drawings.filter(z=>(!eigen(z)?.tuer||an('tuer'))&&(!eigen(z)?.ausgang||an('ausgang')));
    // Türen an derselben Stelle bleiben offen, zu oder abgeschlossen
    const ecken=w=>[...w.c].map(Math.round).join(), tuer=new Map([...s.walls].filter(w=>w.door).map(w=>[ecken(w),w.ds]));
    N.walls=N.walls.map(w=>w.door&&tuer.has(ecken(w))?{...w,ds:tuer.get(ecken(w))}:w);
    // Erst das Neue, dann das Alte weg. Bricht es dazwischen ab, räumt der nächste Versuch auf
    for(const [typ,L,weg] of [['Wall',N.walls,[...s.walls]],['AmbientLight',N.lights,[...s.lights]],['Drawing',zeichnungen,Z.filter(eigen)],['Region',N.regions,[...s.regions].filter(eigen)]]){
      const W=weg.map(kid);if(L.length)await s.createEmbeddedDocuments(typ,ohne(L));if(W.length)await s.deleteEmbeddedDocuments(typ,W);
    }
    if(fort.length)await s.deleteEmbeddedDocuments('Level',fort);
    await buecher(s);
    const A=s.getFlag(ID,'ansicht');if(A?.geraete&&k.ansicht)await s.setFlag(ID,'ansicht',{...A,geraete:k.ansicht.map(([e,...r])=>[karten.kennung(id,e),...r])}); // was für Astral und Matrix aufgedeckt ist, bleibt
    await s.setFlag(ID,'stand',[stand,abdruck(s),felder]);if(s.active)await karten.freigabe(s);return hinweis;
  }

  /* ---------- Figuren ---------- */
  const gross=(t,g)=>({scaleX:Math.sign(t.texture.scaleX||1)*g,scaleY:Math.sign(t.texture.scaleY||1)*g}), zuGross=(t,p)=>Math.abs(t.texture?.scaleX)===1.15&&(p.gross??1.15)!==1.15; // Zwerge waren anfangs so groß wie alle
  const vomModul=src=>!src||src.includes(`/${ID}/akteure/`)||/\/nsc\/[a-z]+(-token(-neon)?)?\.webp(\?|$)/.test(src); // auch die Bilder der früheren Makros
  const VERBRAUCH=['ammocount','count','usedForPool'], imKampf=a=>[...game.combats??[]].some(c=>[...c.combatants??[]].some(k=>k.actorId===a.id));
  async function setzeToken(a,wahl,daten){ // Namen von Token rührt das Modul nie an
    const p=a.prototypeToken;
    for(const [s,T] of tokenVon(a)){const L=T.filter(wahl).map(t=>({_id:t.id,...daten(t)}));if(L.length)await s.updateEmbeddedDocuments('Token',L)}
    if(wahl(p))await a.update({prototypeToken:daten(p)});
  }
  async function figur(a,id,p){
    if(imKampf(a))throw klartext('Diese Figur ist gerade in einem Kampf. Beende ihn zuerst.');
    const rest=[...a.items].filter(akteure.eigen), da=[], neu=[], src=akteure.bild(p), kopf=akteure.bild({bild:p.portraet??p.bild});
    for(const i of p.items??[]){
      const k=rest.findIndex(x=>x.name===i.name&&x.type===i.type);if(k<0){neu.push(i);continue}
      const d=structuredClone(i);for(const f of VERBRAUCH)delete d.system?.[f];da.push({...d,_id:rest.splice(k,1)[0].id}); // Munition, Vorräte und Angelegtes bleiben
    }
    if(da.length)await a.updateEmbeddedDocuments('Item',da);if(neu.length)await a.createEmbeddedDocuments('Item',structuredClone(neu));
    await setzeToken(a,t=>vomModul(t.texture.src),t=>({texture:{src,...gross(t,p.gross??1)}}));
    const system=structuredClone(p.system);delete system.edge?.value;delete system.attributes?.edg?.current; // ausgegebenes Edge bleibt ausgegeben
    await a.update({system,...(vomModul(a.img)?{img:kopf}:{})});
    const F=`flags.${ID}.`;await a.update({[F+'akteur']:id,[F+'ausruestung']:true,[F+'stand']:[akteure.fassung(p),akteure.abdruck(a)]});
    return rest.length?[`Behält zusätzlich: ${rest.map(i=>i.name).join(', ')}. Sieh nach, ob davon etwas doppelt ist.`]:[];
  }
  async function figuren(){
    if(!akteure.geladen())return[];const A=await akteure.alle(), L=[];
    for(const a of game.actors){
      const makro=a.flags?.world?.sbNsc, id=a.getFlag(ID,'akteur')??(makro&&Object.keys(A).find(k=>A[k].makro===makro)), p=A[id];if(!id)continue; // Leute mit Namen aus dem früheren Makro gehören dazu
      if(!p){const n=tokenVon(a).reduce((x,[,T])=>x+T.length,0);L.push({id:a.id,was:'weg',weg:true,text:`Figur „${a.name}“`,info:wenn(n&&(n>1?`${n} Token auf Karten verlieren ihre Figur`:'ein Token auf einer Karte verliert seine Figur'),LAGER.liste().length&&'verstaute Karten nicht mitgezählt'),an:false,tu:()=>a.delete()});continue}
      const f=a.getFlag(ID,'stand'), was=akteure.fassung(p), neu=f?f[0]!==was:klar(a.system.notes)!==klar(p.system.notes)&&a.system.notes!==p.notizAlt||alt(a,p.neuSeit);
      if(neu){const sicher=f?.[1]===akteure.abdruck(a), k=imKampf(a);L.push({id:a.id,was,text:`Figur „${a.name}“`,info:wenn(!sicher&&(f?'von dir geändert':herkunft(a,p)),k&&'gerade im Kampf'),an:sicher&&!k,tu:()=>figur(a,id,p)})}
      else if([a.prototypeToken,...tokenVon(a).flatMap(([,T])=>T)].some(t=>zuGross(t,p)))L.push({id:a.id,was:'groesse',text:`Figur „${a.name}“`,info:['nur ein kleineres Token'],an:true,tu:()=>setzeToken(a,t=>zuGross(t,p),t=>({texture:gross(t,p.gross)}))});
    }
    return L;
  }

  /* ---------- Frage ---------- */
  // Was der GM nicht anhakt, merkt sich die Welt. Danach fragt das Modul erst wieder bei der nächsten Fassung.
  const behalten=()=>game.settings.get(ID,'behalten')??{};
  const merke=(L,ja)=>nacheinander(()=>{
    const B=Object.fromEntries(Object.entries(behalten()).filter(([id])=>game.scenes.get(id)||game.actors.get(id)||LAGER.hat(id)));for(const x of L)if(ja.has(x))delete B[x.id];else B[x.id]=x.was;
    return JSON.stringify(B)===JSON.stringify(behalten())?null:game.settings.set(ID,'behalten',B);
  });
  async function los(L,ja){
    if(beschaeftigt)return void sag('Es wird gerade schon etwas erneuert.','warn');beschaeftigt=true;let n=0;
    const b=ja.length>1?ui.notifications.info(`${ja.length} Einträge werden erneuert. Bitte lade Foundry so lange nicht neu.`,{progress:true}):null;
    try{
      await merke(L,new Set(ja));if(!ja.length)return void sag('Es bleibt alles, wie es ist.');
      for(const [i,x] of ja.entries()){
        b?.update?.({pct:i/ja.length,message:`${i+1} von ${ja.length}: ${x.text}`});
        try{const h=await x.tu();n++;if(Array.isArray(h))for(const t of h)if(typeof t==='string')sag(`${x.text}: ${t}`,'warn',{permanent:true})}
        catch(e){console.error(ID,e);sag(`${x.text}: ${e.klar?e.message:'Das hat nicht geklappt. Such unter „Leitung“ und „Stadt“ noch einmal nach Veraltetem und versuch es erneut.'}`,'error',{permanent:true})}
      }
      sag(n===ja.length?'Alles Ausgewählte ist auf dem neuen Stand.':`${n} von ${ja.length} sind auf dem neuen Stand.`,n<ja.length?'warn':'info');
    }finally{b?.update?.({pct:1});beschaeftigt=false}
  }
  /** Sucht Veraltetes und fragt. alles: auch, was der GM schon einmal behalten wollte, und mit Meldung, wenn es nichts gibt */
  return async function frage(alles=false){
    if(!(game.release.generation>=14)||!game.user.isGM)return 0;
    if(alles)sag('Szenen und Figuren werden mit den Paketen verglichen.');
    const B=alles?{}:behalten(), L=[...await szenen(alles),...await figuren()].filter(x=>B[x.id]!==x.was);if(!L.length){if(alles)sag('Alle Karten und Figuren sind auf dem neuen Stand.');return 0}
    const kiste=W=>{ // die Zeilen mit Haken, name ist die Stelle in L
      const d=document.createElement('div');d.style.cssText='max-height:35vh;overflow:auto';
      for(const x of W){const l=document.createElement('label'), b=document.createElement('input');l.style.display='block';b.type='checkbox';b.name=`neu${L.indexOf(x)}`;b.toggleAttribute('checked',x.an);l.append(b,` ${x.text}${x.info.length?` (${x.info.join(', ')})`:''}`);d.append(l)}
      return d.outerHTML;
    };
    const E=L.filter(x=>!x.weg), W=L.filter(x=>x.weg);
    const inhalt=(E.length?`<p>Das geladene Paket hat neue Fassungen für ${E.length===1?'einen Eintrag':E.length+' Einträge'} in deiner Welt. Was soll auf den neuen Stand?</p>${kiste(E)}${E.length>3?'<p><button type="button" data-alle>Alle anhaken</button></p>':''}
      <p><strong>Karten:</strong> Alle Wände, Türen und Lampen werden ersetzt, auch selbst gesetzte, ebenso die Felder an Treppen und Ausgängen. Token, Türzustände, eigene Zeichnungen, Kacheln und eigene Kartenbilder bleiben.</p>
      <p><strong>Figuren:</strong> Werte, Ausrüstung aus dem Paket und die Notiz im Bogen werden ersetzt. Schaden, ausgegebenes Edge, Munition, Namen, eigene Bilder und zusätzliche Ausrüstung bleiben.</p>
      <p>Zurück geht das nicht, mach also vorher am besten eine Sicherung der Welt.</p>`:'')
      +(W.length?`<p><strong>Endgültig löschen?</strong> ${W.length===1?'Diese Figur gibt':'Diese Figuren gibt'} es im Paket nicht mehr. Mit Haken ${W.length===1?'wird sie':'werden sie'} aus der Welt gelöscht.</p>${kiste(W)}`:'')
      +'<p>Was nach „Übernehmen“ ohne Haken bleibt, meldet das Modul erst bei der nächsten Fassung wieder. „Später“ ändert nichts und fragt, wenn du das nächste Mal ein Paket lädst. Selbst nachsehen kannst du jederzeit in „Leitung“ unter „Stadt“.</p>';
    const D=foundry.applications.api.DialogV2, id='sb-neustand';await foundry.applications.instances.get(id)?.close({animate:false});
    const fenster=new D({id,window:{title:'Neue Fassungen',icon:'fa-solid fa-arrows-rotate'},position:{width:560},content:inhalt,buttons:[
      {action:'ja',label:'Übernehmen',icon:'fa-solid fa-check',callback:(_,knopf)=>{const E=knopf.form.elements;los(L,L.filter((x,i)=>E[`neu${i}`].checked)).catch(e=>{console.error(ID,e);sag(e.message,'error')})}},
      {action:'nein',label:'Später',default:true,callback:()=>{}}]});await fenster.render({force:true});
    fenster.element?.querySelector('[data-alle]')?.addEventListener('click',()=>{for(const [i,x] of L.entries())if(!x.weg)fenster.element.querySelector(`[name=neu${i}]`).checked=true});return L.length;
  };
}
