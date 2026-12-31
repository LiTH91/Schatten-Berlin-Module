// Spielbare Karten: aus dem Kartenpaket des GM wird eine Szene mit einer Ebene je Etage, mit Wänden, Türen und Licht, dazu ein Journal
// mit Originalplan und Legende, das zuerst nur der GM sieht, und bei manchen ein zweites mit kurzen Erklärungen für die Spieler. Mehrere Ebenen in einer Szene kann Foundry ab Fassung 14.
import {ausgaenge} from './ausgaenge.js';
import {lager as lagerhaus} from './lager.js';

// Vorhänge sind Türen, deren Blatt sich beim Öffnen zur Angel hin zusammenschiebt. Ohne das Modul zeigt Foundry sie als Schwenktür.
export const RAFFEN='schatten-berlin-raffen';
export const vorhaenge=()=>{const A=CONFIG.Wall?.animationTypes;if(A)A[RAFFEN]={label:'Vorhang (Schatten-Berlin)',duration:750,animate(offen){
  const {scaleX,scaleY}=this._closedPosition, parent=this._animatedPosition;return[{parent,attribute:'scaleX',to:scaleX*(offen?.24:1)},{parent,attribute:'scaleY',to:scaleY*(offen?1.1:1)}]}}};
const BAUART=1; // erhöhen, wenn szene() aus demselben Paket etwas anderes baut. Dann gelten vorhandene Szenen als veraltet.
export const stempel=L=>{let h=0;for(const c of JSON.stringify(L))h=Math.imul(h,31)+c.charCodeAt(0)|0;return(h>>>0).toString(36)}; // woran Journale, Szenen und Figuren erkennen, ob sie noch der Stand des Pakets sind
// Was der GM an einer Szene geändert haben kann und beim Erneuern verlöre: Größe, Wände und Lampen. Ob eine Tür gerade offen ist, zählt nicht.
export const abdruck=d=>stempel([d.width,d.height,d.grid.size,[...d.walls].map(w=>`${[...w.c].map(Math.round)} ${w.door||0} ${w.animation?.type===RAFFEN?1:0} ${w.sight??20} ${w.light??20} ${w.move??20}`).sort(),[...d.lights].map(l=>`${Math.round(l.x)} ${Math.round(l.y)} ${Math.round((l.config?.dim??0)*10)} ${String(l.config?.color??'').toLowerCase()}`).sort()]);
const fassung=k=>stempel([BAUART,k.breite,k.hoehe,k.raster,k.start,k.uebergaenge,k.ebenen.map(({pins,...E})=>E)]), felder=k=>stempel(k.ausgaenge??0); // ohne Journal und Bücher, die ersetzt frageTexte. Die Ausgänge zählen einzeln, weil nachtragen() sie auch allein setzt
export function karten(ID,{paket}){
  const AUS=ausgaenge(ID);
  // Neben dem Hauptpaket mit den Berliner Karten können Zusatzpakete liegen. Jedes steht unter seiner Kennung in `zusatz` und ersetzt nur sich selbst.
  const geladen=new Map(), beklagt=new Set(), stand=()=>game.settings.get(ID,'karten')??{};
  const lager=()=>{const {zusatz,...H}=stand();return[H,...Object.values(zusatz??{})].filter(P=>P?.dateien?.['karten.json'])};
  const ablegen=P=>{const {zusatz:Z,...H}=stand();return game.settings.set(ID,'karten',P.zusatz?{...H,zusatz:{...Z,[P.zusatz]:P}}:Z?{...P,zusatz:Z}:P)};
  const datei=(P,n)=>{const p=P.dateien[n];if(!p)throw new Error('Im Kartenpaket fehlt eine Datei. Bitte lade es noch einmal.');return p};
  // Schlüssel → {k: Karte, P: ihr Paket}. Ist eines von mehreren Paketen nicht mehr lesbar, gehen die übrigen weiter.
  async function alle(){
    const A={};let fehler=null;
    for(const P of lager())try{
      if(!geladen.has(P.kennung)){const r=await fetch(new URL(P.dateien['karten.json'],document.baseURI));if(!r.ok)throw Error(r.status);geladen.set(P.kennung,await r.json())}
      for(const [id,k] of Object.entries(geladen.get(P.kennung)))A[id]={k,P};
    }catch(e){
      console.error(ID,e);fehler=new Error(P.zusatz?`Das Zusatzpaket „${P.zusatz}“ ist nicht mehr lesbar. Bitte lade es noch einmal.`:'Das Kartenpaket ist nicht mehr lesbar. Bitte lade es noch einmal.');
      if(!beklagt.has(P.kennung)){beklagt.add(P.kennung);ui.notifications.warn(fehler.message)}
    }
    if(fehler&&!Object.keys(A).length)throw fehler;return A;
  }
  const kennung=(ort,ebene)=>`sb${ort}${ebene}`.replace(/\W/g,'').slice(0,16).padEnd(16,'0');
  async function ordner(typ){const O=getDocumentClass('Folder');return game.folders.find(f=>f.type===typ&&f.getFlag(ID,'ordner'))??O.create({name:'Schatten-Berlin',type:typ,flags:{[ID]:{ordner:true}}})}

  const heft=(ort,gast=false)=>game.journal.find(j=>j.getFlag(ID,'karte')===ort&&!!j.getFlag(ID,'gast')===gast);
  const seiten=L=>L.map(([name,html],i)=>({name,type:'text',sort:(i+2)*1000,title:{show:true,level:1},text:{format:1,content:html}}));
  // Je Raum gibt es ein Buch. Was darin nur der GM lesen soll, steht als viertes in k.gast und wird ein geheimer Abschnitt, den Foundry Spielern nicht zeigt.
  const gastseiten=L=>seiten(L.map(([name,html,,gm])=>[name,gm?`${html}\n<section class="secret" id="secret-${stempel([name,gm]).padEnd(16,'0')}"><p><em>Nur für die Spielleitung</em></p>\n${gm}</section>`:html]));
  async function journal(k,ort,P){
    const da=heft(ort);if(da)return da;
    const plan=P.dateien[`karten/${k.plan}`]??paket()?.dateien[`plaene/${k.plan}`], S=seiten(k.journal); // ein Zusatzpaket bringt seinen Plan selbst mit
    if(plan)S.unshift({name:'Originalplan',type:'image',src:plan,sort:1000,title:{show:false,level:1}});
    (k.bilder??[]).forEach(([name,d],i)=>{const src=P.dateien[`karten/${d}`];if(src)S.push({name,type:'image',src,sort:(k.journal.length+i+2)*1000,title:{show:true,level:1}})}); // Porträts am Ende
    return getDocumentClass('JournalEntry').create({name:k.name,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:S,flags:{[ID]:{karte:ort,texte:stempel(k.journal)}}});
  }
  // Das Journal der Spieler: k.gast = [[Name, Text, [[Ebene, x, y], …], Text nur für den GM], …]. Angelegt wird es verborgen, damit niemand den Ort vorher in der Seitenleiste liest.
  // Freigegeben wird es, wenn die Spielleitung die Szene für die Spieler öffnet, und nur für die, die dorthin kommen.
  async function gastheft(k,ort){
    return heft(ort,true)??getDocumentClass('JournalEntry').create({name:`${k.name} (für Spieler)`,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:gastseiten(k.gast),flags:{[ID]:{karte:ort,gast:true,texte:stempel(k.gast)}}});
  }
  const gastpins=(k,ort,j)=>k.gast.flatMap(([name,,wo])=>{
    const s=j.pages.find(p=>p.name===name);
    return s?wo.map(([e,x,y])=>({entryId:j.id,pageId:s.id,x,y,levels:[kennung(ort,e)],elevation:k.ebenen.find(E=>E.id===e).unten,iconSize:40,fontSize:24,text:name,texture:{src:'icons/svg/book.svg'},flags:{[ID]:{buch:true}}})):[];
  });
  // Die Bücher des GM: E.pins = [[x, y, Name der Seite oder ihre Nummer aus der Legende], …]
  const gmpins=(k,ort,j)=>k.ebenen.flatMap(E=>E.pins.flatMap(([x,y,nr])=>{
    const s=j.pages.find(p=>p.name===nr)??j.pages.find(p=>p.name.startsWith(nr+' '));
    return s?[{entryId:j.id,pageId:s.id,x,y,levels:[kennung(ort,E.id)],elevation:E.unten,iconSize:40,fontSize:24,text:s.name,texture:{src:'icons/svg/book.svg'},flags:{[ID]:{buch:true}}}]:[];
  }));
  async function freigeben(s,wer){
    const ort=s?.getFlag(ID,'karte'), j=ort&&heft(ort,true);if(!j)return;
    const neu=Object.fromEntries((wer??['default']).filter(u=>(j.ownership[u]??0)<2).map(u=>[u,2]));
    if(Object.keys(neu).length)await j.update({ownership:{...j.ownership,...neu}});
  }
  const freigabe=(s,wer)=>freigeben(s,wer).catch(e=>console.error(ID,e));
  Hooks.on('updateScene',(s,d)=>{if(d.active&&game.users.activeGM?.id===game.user.id)freigabe(s)});
  const STOFF=/^(vorhang|streifen)/; // Türen aus Stoff: raffen sich zur Angel hin, statt zu schwenken
  const TUER={latte:'woodCreaky',innen:'woodBasic',stahl:'metal',feuer:'industrial',glas:'slidingModern',edel:'woodBasic',weiss:'woodBasic',milch:'slidingModern'};
  // Treppen, Leitern und Aufzüge sind am Boden leicht eingefärbt und beschriftet: je Ebene eine Zeichnung, die unter den Figuren liegt und erst mit dem Raum
  // sichtbar wird. Bei einem verborgenen Zugang sieht sie nur der GM.
  const zonen=(regionen,ebenen)=>[...regionen].filter(r=>[...r.behaviors].some(b=>b.type==='changeLevel')).flatMap(r=>{
    const text=/aufzug/i.test(r.name)?'Aufzug':/^(?:leiter|seil)\b/i.test(r.name)?r.name.split(' ')[0]:'Treppe', farbe=text==='Aufzug'?'#2be4f0':'#ffb02e', gilt=new Set(r.levels), {x,y,width,height}=r.shapes[0];
    return[...ebenen].filter(l=>gilt.has(l._id)).map(l=>({name:r.name,x,y,shape:{type:'r',width,height},levels:[l._id],elevation:l.elevation.bottom,interface:false,locked:true,hidden:!!r.flags?.[ID]?.geheim,
      fillType:CONST.DRAWING_FILL_TYPES.SOLID,fillColor:farbe,fillAlpha:.2,strokeWidth:3,strokeColor:farbe,strokeAlpha:.7,
      text,fontSize:Math.round(Math.max(14,Math.min(30,width/4))),textColor:'#ffffff',textAlpha:.85,flags:{[ID]:{zone:true}}}));
  });
  // Grundlicht: Eine Figur sieht den ganzen Raum bis zu den Wänden, nicht nur den Schein der Lampen. Ohne Grundlicht sind Umrisse und Türen kaum zu erkennen.
  const STUFEN={heller:[.25,true,false],hell:[0,true,true],dunkel:[.5,false,false]};
  const helligkeit=stufe=>{const [darknessLevel,enabled,bright]=STUFEN[stufe];return{darknessLevel,globalLight:{enabled,bright,darkness:{min:0,max:1}}}};
  // Auf jeder Türschwelle liegt ein grüner Streifen. Er ragt auf beiden Seiten in den Raum, denn eine Figur sieht die Wand nur bis zur Mitte. Geheimtüren bekommen keinen.
  const streifen=(waende,ebenen,raster)=>{
    const boden=new Map([...ebenen].map(l=>[l._id,l.elevation.bottom]));
    return[...waende].filter(w=>w.door===1).map(w=>{
      const [a,b,c,d]=w.c, l=Math.hypot(c-a,d-b)||1, h=raster*.32, nx=(b-d)/l*h, ny=(c-a)/l*h, P=[a+nx,b+ny,c+nx,d+ny,c-nx,d-ny,a-nx,b-ny].map(Math.round), levels=[...w.levels],
        X=P.filter((_,i)=>i%2===0), Y=P.filter((_,i)=>i%2), x=Math.min(...X), y=Math.min(...Y), width=Math.max(...X)-x, height=Math.max(...Y)-y, gerade=Math.abs(a-c)<2||Math.abs(b-d)<2;
      return{x,y,shape:gerade?{type:'r',width,height}:{type:'p',width,height,points:[...P,P[0],P[1]].map((v,i)=>v-(i%2?y:x))},levels,elevation:boden.get(levels[0])??0,interface:false,locked:true,
        fillType:CONST.DRAWING_FILL_TYPES.SOLID,fillColor:'#9dff6a',fillAlpha:.4,strokeWidth:2,strokeColor:'#9dff6a',strokeAlpha:.85,flags:{[ID]:{tuer:true}}};
    });
  };
  async function tueren(s,an){
    const alt=[...s.drawings].filter(d=>d.flags?.[ID]?.tuer).map(d=>d.id), neu=an?streifen(s.walls,s.levels,s.grid.size):[];
    if(alt.length)await s.deleteEmbeddedDocuments('Drawing',alt);
    if(neu.length)await s.createEmbeddedDocuments('Drawing',neu);
  }
  function szene(k,ort,j,g,mappe,P){
    const e=id=>kennung(ort,id), waende=[], lichter=[], notizen=gmpins(k,ort,j), W=(c,levels,mehr={})=>waende.push({c,levels,...mehr});
    for(const E of k.ebenen){
      const L=[e(E.id)];
      for(const c of E.waende)W(c,L);
      for(const c of E.fenster)W(c,L,{sight:0,light:0,sound:0}); // Glas: durchsehen ja, durchgehen nein
      for(const c of E.gelaender)W(c,L,{sight:0,light:0,sound:0});
      for(const c of E.vorhaenge??[])W(c,L,{move:0,sound:0}); // Vorhang: durchgehen ja, durchsehen nein
      // Geheimtür: verschlossen, ohne Türblatt, Foundry zeigt sie nur dem GM
      for(const t of E.tueren)W(t.c,L,{door:t.geheim?2:1,ds:t.zu?2:0,doorSound:TUER[t.art],...(t.art==='glas'?{sight:0,light:0}:t.art==='milch'?{light:0}:{}),...(t.geheim?{}:{animation:{type:STOFF.test(t.art)?RAFFEN:'swing',texture:datei(P,`tueren/${t.art}.webp`),direction:t.dreh}})});
      for(const [x,y,r,color,s] of E.lichter)lichter.push({x,y,levels:L,elevation:E.unten,config:{dim:r,bright:Math.round(r*40)/100,color,alpha:Math.round(s*45)/100,luminosity:.5,attenuation:.6}});
    }
    if(g)notizen.push(...gastpins(k,ort,g));
    const ebenen=k.ebenen.map((E,i)=>({_id:e(E.id),name:E.name,sort:i*1000,elevation:{bottom:E.unten,top:E.oben},background:{src:datei(P,E.bild),color:'#0c0c10'}}));
    const regionen=k.uebergaenge.map(u=>({name:u.name,flags:{[ID]:{geheim:!!u.geheim}},color:'#2be4f0',levels:u.ebenen.map(e),shapes:[{type:'rectangle',x:u.x,y:u.y,width:u.b,height:u.h}],behaviors:[{name:'Ebene wechseln',type:'changeLevel',system:{movementActions:Object.keys(CONFIG.Token?.movement?.actions??{}).filter(a=>a!=='displace')}}]}));
    return{name:`${k.name} (spielbar)`,folder:mappe,active:false,navigation:false,width:k.breite,height:k.hoehe,padding:0,tokenVision:true,journal:j.id,flags:{[ID]:{karte:ort,zonen:true,licht:true,...(k.ausgaenge?{ausgaenge:true}:{})}},
      grid:{type:CONST.GRID_TYPES.SQUARE,size:k.raster,distance:1,units:'m',alpha:.15,color:'#ffffff'},environment:helligkeit('heller'),
      initialLevel:e(k.start),levels:ebenen,walls:waende,lights:lichter,notes:notizen,regions:regionen,drawings:[...zonen(regionen,ebenen),...streifen(waende,ebenen,k.raster),...ausgangsfelder(k,ort)]};
  }
  const ausgangsfelder=(k,ort)=>AUS.zeichnungen(k.ausgaenge,e=>kennung(ort,e),e=>k.ebenen.find(E=>E.id===e).unten);
  async function setzeAusgaenge(s,k){
    const alt=[...s.drawings].filter(AUS.flagge).map(d=>d.id), da=new Set([...s.levels].map(l=>l._id)), neu=k?ausgangsfelder(k,s.getFlag(ID,'karte')).filter(d=>da.has(d.levels[0])):[];
    if(alt.length)await s.deleteEmbeddedDocuments('Drawing',alt);
    if(neu.length)await s.createEmbeddedDocuments('Drawing',neu);
    if(!s.getFlag(ID,'ausgaenge'))await s.setFlag(ID,'ausgaenge',true);
    const f=s.getFlag(ID,'stand');if(k&&f&&f[2]!==felder(k))await s.setFlag(ID,'stand',[f[0],f[1],felder(k)]);
  }
  // Szenen aus Fassungen bis 3.7.1 bekommen die Markierung der Treppen einmal nachträglich, die bis 3.12.0 das Licht und die Türstreifen; löscht der GM sie, bleiben sie weg.
  // Das Licht ändert sich nur, wo noch das alte des Moduls eingestellt ist.
  async function nachtragen(){
    if(!(game.release.generation>=14)||game.users.activeGM?.id!==game.user.id)return;
    for(const s of game.scenes)if(s.getFlag(ID,'karte'))await doppelte(s);
    for(const s of game.scenes)if(s.getFlag(ID,'karte')&&!s.getFlag(ID,'zonen')){
      const z=zonen(s.regions,s.levels);if(z.length)await s.createEmbeddedDocuments('Drawing',z);await s.setFlag(ID,'zonen',true);
    }
    const alt=game.scenes.filter(s=>s.getFlag(ID,'karte')&&!s.getFlag(ID,'licht'));
    for(const s of alt){
      if(s.environment?.darknessLevel===.5&&!s.environment.globalLight?.enabled)await s.update({environment:helligkeit('heller')});
      await tueren(s,true);await s.setFlag(ID,'licht',true);
    }
    if(alt.length)ui.notifications.info(`${alt.length===1?'Eine spielbare Karte ist':alt.length+' spielbare Karten sind'} jetzt heller und ${alt.length===1?'hat':'haben'} grüne Streifen an den Türen. Ändern kannst du das in der Karte unter „Leitung“ und „Stadt“.`);
    // Ausgänge stehen im Kartenpaket seit Fassung 3.14.0
    // Karten, für die das Paket keine Ausgänge kennt, merkt sich dieser Browser je Paketstand. Sonst läse er bei jeder Anmeldung alle Pakete neu.
    const FACH=`${ID}.ohneAusgang.${game.world.id}`, paketstand=lager().map(P=>P.kennung).join(' ');let kennt={};try{kennt=JSON.parse(localStorage.getItem(FACH))??{}}catch{}
    const bekannt=new Set(kennt.stand===paketstand?kennt.szenen:[]), ohne=game.scenes.filter(s=>s.getFlag(ID,'karte')&&!s.getFlag(ID,'ausgaenge')&&!bekannt.has(s.id));let n=0;if(!ohne.length||!lager().length)return;
    const A=await alle();for(const s of ohne){const k=A[s.getFlag(ID,'karte')]?.k;if(k?.ausgaenge){await setzeAusgaenge(s,k);n++}else bekannt.add(s.id)}
    if(lager().every(P=>geladen.has(P.kennung)))try{localStorage.setItem(FACH,JSON.stringify({stand:paketstand,szenen:[...bekannt].filter(id=>game.scenes.get(id))}))}catch{} // nur wenn jedes Paket lesbar war
    if(n)ui.notifications.info(`${n===1?'Eine spielbare Karte hat':n+' spielbare Karten haben'} jetzt pinke Felder an den Ausgängen. Geht die Figur eines Spielers darauf, wird er gefragt, ob sie den Ort verlässt.`);
  }
  // Bringt die Bücher einer Szene auf den Stand der Journale, auch wenn deren Seiten inzwischen ersetzt sind
  const unser=s=>[...s.notes].some(n=>n.flags?.[ID]?.buch)?n=>n.flags?.[ID]?.buch:()=>true; // Bücher tragen seit 3.32.0 eine Flagge, eigene Pins des GM auf dieselben Seiten bleiben dann stehen
  // 3.32.0 ließ beim Ersetzen der Texte in älteren Szenen die bisherigen Bücher der Spieler unter den neuen liegen
  async function doppelte(s){
    const wo=n=>[n.entryId,n.pageId,n.x,n.y,...n.levels??[]].join(), neu=new Set([...s.notes].filter(n=>n.flags?.[ID]?.buch).map(wo));if(!neu.size)return;
    const weg=[...s.notes].filter(n=>!n.flags?.[ID]?.buch&&neu.has(wo(n))).map(n=>n.id);if(weg.length)await s.deleteEmbeddedDocuments('Note',weg);
  }
  async function buecher(s,id,k){
    const j=heft(id), g=heft(id,true), eigene=new Set([...k.journal.map(([n])=>n),...(k.entfallen??[])]);
    const alt=[...s.notes].filter(unser(s)).filter(n=>j&&n.entryId===j.id&&(!j.pages.get(n.pageId)||eigene.has(j.pages.get(n.pageId).name))||g&&n.entryId===g.id).map(n=>n.id), neu=[...(j?gmpins(k,id,j):[]),...(g&&k.gast?gastpins(k,id,g):[])];
    if(alt.length)await s.deleteEmbeddedDocuments('Note',alt);if(neu.length)await s.createEmbeddedDocuments('Note',neu);
  }
  const LAGER=lagerhaus(ID,{texte:s=>{const id=s.getFlag(ID,'karte');return`${heft(id)?.getFlag(ID,'texte')??''} ${heft(id,true)?.getFlag(ID,'texte')??''}`}});
  async function hole(id){
    const {szene:s,texte:t}=await LAGER.hole(id), karte=s.getFlag(ID,'karte');await doppelte(s);if(t==null||!karte||t===`${heft(karte)?.getFlag(ID,'texte')??''} ${heft(karte,true)?.getFlag(ID,'texte')??''}`)return s;
    const k=(await alle())[karte]?.k;if(k)await buecher(s,karte,k);return s; // die Texte sind neu, seit die Karte im Lager liegt
  }
  const laufend=new Map(); // Kommen zwei zugleich an, entsteht trotzdem nur eine Szene
  let reihe=Promise.resolve();const nachholen=()=>reihe=reihe.then(nachtragen).catch(e=>console.error(ID,e)); // nie zweimal zugleich
  Hooks.once('ready',nachholen);
  // Von einer Allzweck-Karte gibt es je Ort eine eigene Szene mit der Flagge `kopie`. Journale und Texte teilen sich alle Szenen einer Karte.
  const vonKarte=id=>game.scenes.filter(s=>s.getFlag(ID,'karte')===id);
  return{
    LAGER, hole, lager, ablegen, alle, kennung, freigabe, nachholen, vergiss(){geladen.clear();beklagt.clear()}, szene:id=>vonKarte(id).find(s=>!s.getFlag(ID,'kopie')),
    async benenne({id,name}){const s=this.szene(id);if(s?.name===name)await s.update({name:`${name} (spielbar)`})}, // hieß bis 3.7.0 wie der Grundriss
    // Fragt nach Helligkeit, Türstreifen und Ausgängen, für die Karte, die gerade offen ist, oder für alle
    async einstellen(){
      if(!game.user.isGM)return ui.notifications.warn('Licht, Türen und Ausgänge kann nur die Spielleitung einstellen.');
      const alle=game.scenes.filter(s=>s.getFlag(ID,'karte')), jetzt=alle.find(s=>s.id===canvas?.scene?.id);if(!alle.length)return ui.notifications.warn('Es gibt noch keine spielbaren Karten in dieser Welt.');
      const wahl=(name,text,O)=>`<div class="form-group"><label>${text}</label><select name="${name}">${O.map(([w,t])=>`<option value="${w}">${t}</option>`).join('')}</select></div>`, D=foundry.applications.api.DialogV2;
      await foundry.applications.instances.get('sb-licht')?.close({animate:false});
      await new D({id:'sb-licht',window:{title:'Licht, Türen und Ausgänge',icon:'fa-solid fa-lightbulb'},position:{width:440},
        content:wahl('licht','Licht',[['','Lassen, wie es ist'],['heller','Heller (so legt das Modul Karten an)'],['hell','Sehr hell'],['dunkel','Dunkel, nur der Schein der Lampen']])
          +wahl('tueren','Türen',[['','Lassen, wie es ist'],['an','Grüne Streifen auf der Schwelle'],['aus','Ohne Streifen']])
          +wahl('ausgaenge','Ausgänge',[['','Lassen, wie es ist'],['an','Pinke Felder, wie das Modul sie anlegt'],['aus','Ohne Ausgänge']])
          +wahl('wo','Gilt für',[...(jetzt?[['hier','Nur die offene Karte']]:[]),['alle','Alle Karten, die gerade als Szene da sind']]),
        buttons:[{action:'ja',label:'Anwenden',icon:'fa-solid fa-check',default:true,callback:(_,knopf)=>{
          const {licht,tueren:t,ausgaenge:g,wo}=knopf.form.elements, stufe=licht.value, an=t.value, aus=g.value, S=wo.value==='hier'?[jetzt]:alle;if(!stufe&&!an&&!aus)return;
          (async()=>{const A=aus==='an'?await this.alle():{};if(aus==='an'&&!S.some(s=>A[s.getFlag(ID,'karte')]?.k.ausgaenge))throw new Error('Im geladenen Kartenpaket stehen noch keine Ausgänge. Bitte lade ein neueres.');
            for(const s of S){if(aus){const k=A[s.getFlag(ID,'karte')]?.k;if(aus==='aus'||k?.ausgaenge)await setzeAusgaenge(s,k)}if(stufe)await s.update({environment:helligkeit(stufe)});if(an)await tueren(s,an==='an')}ui.notifications.info(S.length===1?'Die Karte ist umgestellt.':`${S.length} Karten sind umgestellt.`)})().catch(e=>{console.error(ID,e);ui.notifications.error(e.message)});
        }},{action:'nein',label:'Abbrechen'}]}).render({force:true});
    },
    // Welche Karten es gibt. nr ist die Nummer des Orts, bei Karten außerhalb Berlins passt sie zu keinem.
    // Allzweck-Karten haben keine, dafür in `vorlage` die Arten von Orten, zu denen sie passen
    liste:async()=>Object.entries(await alle()).map(([id,{k,P}])=>({id,nr:k.ort??null,name:k.name,vorlage:k.vorlage??null,eigen:k.eigenerOrt?{...k.eigenerOrt,bild:P.dateien[`karten/${k.eigenerOrt.bild}`]??''}:null})),
    // Für neustand.js: wie die Szene aus dem geladenen Paket aussähe. echt: mit den Büchern, dafür legt es fehlende Journale an
    setzeAusgaenge,
    async bauplan(id,echt=false){
      const {k,P}=(await alle())[id]??{};if(!k)return null;const j=echt?await journal(k,id,P):{pages:[]}, g=echt&&k.gast?await gastheft(k,id):null;
      let d;return{k,stand:fassung(k),felder:felder(k),paket:P.kennung,get d(){return d??=szene(k,id,j,g,null,P)},buecher:s=>buecher(s,id,k)};
    },
    // Vorhandene Journale, deren Texte nicht die des geladenen Pakets sind
    veraltet:async()=>Object.entries(await alle()).filter(([id,{k}])=>{const j=heft(id);return j&&(j.getFlag(ID,'texte')!==stempel(k.journal)||k.gast&&heft(id,true)?.getFlag(ID,'texte')!==stempel(k.gast))}).map(([id,{k}])=>({id,name:k.name})),
    // Gleichnamige Seiten behalten ihre Kennung, damit eigene Pins des GM weiter stimmen. Gelöscht wird nur, was das Paket als entfallen nennt, eigene Seiten des GM bleiben.
    // Die Bücher zu den Seiten des Pakets setzt das Modul neu, denn ein Paket kann Einträge zusammenlegen.
    async erneuere(id){
      const k=(await alle())[id]?.k, j=heft(id), S=vonKarte(id);if(!k||!j)return;
      const U=new Map(S.map(s=>[s,unser(s)])); // vor dem ersten neuen Buch festhalten, danach gälten die alten ohne Flagge als Pins des GM
      const abgleich=async(j,L,entfallen,neu=seiten(L))=>{
        const da=new Map([...j.pages].filter(p=>p.type==='text').map(p=>[p.name,p.id])), weg=[...j.pages].filter(p=>p.type==='text'&&entfallen.includes(p.name)).map(p=>p.id); // auch, wenn ein Name mehrmals vorkommt
        const aendern=neu.filter(p=>da.has(p.name)).map(p=>({_id:da.get(p.name),...p})), dazu=neu.filter(p=>!da.has(p.name));
        if(aendern.length)await j.updateEmbeddedDocuments('JournalEntryPage',aendern);
        if(dazu.length)await j.createEmbeddedDocuments('JournalEntryPage',dazu);
        if(weg.length){
          for(const s of S){const pins=[...s.notes].filter(n=>weg.includes(n.pageId)).map(n=>n.id);if(pins.length)await s.deleteEmbeddedDocuments('Note',pins)}
          await j.deleteEmbeddedDocuments('JournalEntryPage',weg);
        }
        await j.setFlag(ID,'texte',stempel(L));
      };
      const paketseiten=new Set([...k.journal.map(([n])=>n),...(k.entfallen??[])]);
      for(const s of S){const alt=[...s.notes].filter(U.get(s)).filter(n=>n.entryId===j.id&&paketseiten.has(j.pages.get(n.pageId)?.name)).map(n=>n.id);if(alt.length)await s.deleteEmbeddedDocuments('Note',alt)}
      await abgleich(j,k.journal,k.entfallen??[]);
      for(const s of S)await s.createEmbeddedDocuments('Note',gmpins(k,id,j));
      if(!k.gast)return;
      // Die Bücher der Spieler setzt das Modul neu, in älteren Szenen also zum ersten Mal
      const g=await gastheft(k,id);await abgleich(g,k.gast,k.gastEntfallen??[],gastseiten(k.gast));
      for(const s of S){
        const alt=[...s.notes].filter(U.get(s)).filter(n=>n.entryId===g.id).map(n=>n.id);if(alt.length)await s.deleteEmbeddedDocuments('Note',alt);
        await s.createEmbeddedDocuments('Note',gastpins(k,id,g));if(s.active)await freigeben(s);
      }
    },
    // o: Ort {id, n}, für den eine Allzweck-Karte ihre eigene Szene bekommt. Hat er sie schon, bleibt es bei der einen.
    anlegen(id,o){
      const wo=`${id} ${o?.id??''}`, p=laufend.get(wo)??this.neu(id,o).finally(()=>laufend.delete(wo));laufend.set(wo,p);return p;
    },
    async neu(id,o){
      if(!(game.release.generation>=14))throw new Error('Die spielbaren Karten brauchen Foundry 14, weil sie mehrere Ebenen in einer Szene nutzen.');
      const suche=()=>o?vonKarte(id).find(s=>s.getFlag(ID,'kopie')===o.id):this.szene(id), da=suche();if(da)return{szene:da,neu:false};await LAGER.bereit();
      const fort=LAGER.finde(id,o?.id??null);if(fort)return{szene:await hole(fort.id),neu:false};
      const {k,P}=(await alle())[id]??{};if(!k)throw new Error('Diese Karte ist nicht im geladenen Kartenpaket.');
      const r=await LAGER.allein(async()=>{ // ein zweiter Browser der Spielleitung kann schneller gewesen sein
      const da=suche();if(da)return{szene:da,neu:false};await LAGER.bereit();if(LAGER.finde(id,o?.id??null))return null;
      ui.notifications.info(`„${k.name}“ wird angelegt.`);const j=await journal(k,id,P), g=k.gast?await gastheft(k,id):null;const d=szene(k,id,j,g,(await ordner('Scene')).id,P);
      if(o){d.name=`${o.n}: ${k.name}`;d.flags[ID].kopie=o.id}
      d.flags[ID].stand=[fassung(k),abdruck(d),felder(k)];
      return{szene:await getDocumentClass('Scene').create(d),neu:true};
      });return r??this.neu(id,o);
    }
  };
}
