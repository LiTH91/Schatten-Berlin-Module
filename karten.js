// Spielbare Karten: aus dem Kartenpaket des GM wird eine Szene mit einer Ebene je Etage, mit Wänden, Türen und Licht, dazu ein Journal
// mit Originalplan und Legende, das zuerst nur der GM sieht. Mehrere Ebenen in einer Szene kann Foundry ab Fassung 14.
export function karten(ID,{paket}){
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

  const heft=ort=>game.journal.find(j=>j.getFlag(ID,'karte')===ort);
  const seiten=k=>k.journal.map(([name,html],i)=>({name,type:'text',sort:(i+2)*1000,title:{show:true,level:1},text:{format:1,content:html}}));
  const stempel=k=>{let h=0;for(const c of JSON.stringify(k.journal))h=Math.imul(h,31)+c.charCodeAt(0)|0;return(h>>>0).toString(36)}; // woran ein Journal erkennt, ob seine Texte noch die des Pakets sind
  async function journal(k,ort,P){
    const da=heft(ort);if(da)return da;
    const plan=P.dateien[`karten/${k.plan}`]??paket()?.dateien[`plaene/${k.plan}`], S=seiten(k); // ein Zusatzpaket bringt seinen Plan selbst mit
    if(plan)S.unshift({name:'Originalplan',type:'image',src:plan,sort:1000,title:{show:false,level:1}});
    (k.bilder??[]).forEach(([name,d],i)=>{const src=P.dateien[`karten/${d}`];if(src)S.push({name,type:'image',src,sort:(k.journal.length+i+2)*1000,title:{show:true,level:1}})}); // Porträts am Ende
    return getDocumentClass('JournalEntry').create({name:k.name,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:S,flags:{[ID]:{karte:ort,texte:stempel(k)}}});
  }
  const TUER={latte:'woodCreaky',innen:'woodBasic',stahl:'metal',feuer:'industrial',glas:'slidingModern',edel:'woodBasic',weiss:'woodBasic',milch:'slidingModern'};
  // Treppen, Leitern und Aufzüge sind am Boden leicht eingefärbt und beschriftet: je Ebene eine Zeichnung, die unter den Figuren liegt und erst mit dem Raum
  // sichtbar wird. Bei einem verborgenen Zugang sieht sie nur der GM.
  const zonen=(regionen,ebenen)=>[...regionen].filter(r=>[...r.behaviors].some(b=>b.type==='changeLevel')).flatMap(r=>{
    const text=/aufzug/i.test(r.name)?'Aufzug':/^(?:leiter|seil)\b/i.test(r.name)?r.name.split(' ')[0]:'Treppe', farbe=text==='Aufzug'?'#2be4f0':'#ffb02e', gilt=new Set(r.levels), {x,y,width,height}=r.shapes[0];
    return[...ebenen].filter(l=>gilt.has(l._id)).map(l=>({name:r.name,x,y,shape:{type:'r',width,height},levels:[l._id],elevation:l.elevation.bottom,interface:false,locked:true,hidden:!!r.flags?.[ID]?.geheim,
      fillType:CONST.DRAWING_FILL_TYPES.SOLID,fillColor:farbe,fillAlpha:.2,strokeWidth:3,strokeColor:farbe,strokeAlpha:.7,
      text,fontSize:Math.round(Math.max(14,Math.min(30,width/4))),textColor:'#ffffff',textAlpha:.85,flags:{[ID]:{zone:true}}}));
  });
  function szene(k,ort,j,mappe,P){
    const e=id=>kennung(ort,id), waende=[], lichter=[], notizen=[], W=(c,levels,mehr={})=>waende.push({c,levels,...mehr});
    for(const E of k.ebenen){
      const L=[e(E.id)];
      for(const c of E.waende)W(c,L);
      for(const c of E.fenster)W(c,L,{sight:0,light:0,sound:0}); // Glas: durchsehen ja, durchgehen nein
      for(const c of E.gelaender)W(c,L,{sight:0,light:0,sound:0});
      for(const c of E.vorhaenge??[])W(c,L,{move:0,sound:0}); // Vorhang: durchgehen ja, durchsehen nein
      // Geheimtür: verschlossen, ohne Türblatt, Foundry zeigt sie nur dem GM
      for(const t of E.tueren)W(t.c,L,{door:t.geheim?2:1,ds:t.zu?2:0,doorSound:TUER[t.art],...(t.art==='glas'?{sight:0,light:0}:t.art==='milch'?{light:0}:{}),...(t.geheim?{}:{animation:{type:'swing',texture:datei(P,`tueren/${t.art}.webp`),direction:t.dreh}})});
      for(const [x,y,r,color,s] of E.lichter)lichter.push({x,y,levels:L,elevation:E.unten,config:{dim:r,bright:Math.round(r*40)/100,color,alpha:Math.round(s*45)/100,luminosity:.5,attenuation:.6}});
      for(const [x,y,nr] of E.pins){const s=j.pages.find(p=>p.name===nr||p.name.startsWith(nr+' '));if(s)notizen.push({entryId:j.id,pageId:s.id,x,y,levels:L,elevation:E.unten,iconSize:40,fontSize:24,text:s.name,texture:{src:'icons/svg/book.svg'}})}
    }
    const ebenen=k.ebenen.map((E,i)=>({_id:e(E.id),name:E.name,sort:i*1000,elevation:{bottom:E.unten,top:E.oben},background:{src:datei(P,E.bild),color:'#0c0c10'}}));
    const regionen=k.uebergaenge.map(u=>({name:u.name,flags:{[ID]:{geheim:!!u.geheim}},color:'#2be4f0',levels:u.ebenen.map(e),shapes:[{type:'rectangle',x:u.x,y:u.y,width:u.b,height:u.h}],behaviors:[{name:'Ebene wechseln',type:'changeLevel',system:{movementActions:Object.keys(CONFIG.Token?.movement?.actions??{}).filter(a=>a!=='displace')}}]}));
    return{name:`${k.name} (spielbar)`,folder:mappe,active:false,navigation:false,width:k.breite,height:k.hoehe,padding:0,tokenVision:true,journal:j.id,flags:{[ID]:{karte:ort,zonen:true}},
      grid:{type:CONST.GRID_TYPES.SQUARE,size:k.raster,distance:1,units:'m',alpha:.15,color:'#ffffff'},environment:{darknessLevel:.5,globalLight:{enabled:false}},
      initialLevel:e(k.start),levels:ebenen,walls:waende,lights:lichter,notes:notizen,regions:regionen,drawings:zonen(regionen,ebenen)};
  }
  // Szenen aus Fassungen bis 3.7.1 bekommen die Markierung einmal nachträglich; löscht der GM sie, bleibt sie weg
  async function nachtragen(){
    if(!(game.release.generation>=14)||game.users.activeGM?.id!==game.user.id)return;
    for(const s of game.scenes)if(s.getFlag(ID,'karte')&&!s.getFlag(ID,'zonen')){
      const z=zonen(s.regions,s.levels);if(z.length)await s.createEmbeddedDocuments('Drawing',z);await s.setFlag(ID,'zonen',true);
    }
  }
  Hooks.once('ready',()=>nachtragen().catch(e=>console.error(ID,e)));
  return{
    lager, ablegen, vergiss(){geladen.clear();beklagt.clear()}, szene:id=>game.scenes.find(s=>s.getFlag(ID,'karte')===id),
    async benenne({id,name}){const s=this.szene(id);if(s?.name===name)await s.update({name:`${name} (spielbar)`})}, // hieß bis 3.7.0 wie der Grundriss
    // Welche Karten es gibt. nr ist die Nummer des Orts, bei Karten außerhalb Berlins passt sie zu keinem
    liste:async()=>Object.entries(await alle()).map(([id,{k}])=>({id,nr:k.ort,name:k.name})),
    // Vorhandene Journale, deren Texte nicht die des geladenen Pakets sind
    veraltet:async()=>Object.entries(await alle()).filter(([id,{k}])=>{const j=heft(id);return j&&j.getFlag(ID,'texte')!==stempel(k)}).map(([id,{k}])=>({id,name:k.name})),
    // Gleichnamige Seiten behalten ihre Kennung, damit die Pins weiter stimmen. Gelöscht wird nur, was das Paket als entfallen nennt, eigene Seiten des GM bleiben.
    async erneuere(id){
      const k=(await alle())[id]?.k, j=heft(id);if(!k||!j)return;
      const da=new Map([...j.pages].filter(p=>p.type==='text').map(p=>[p.name,p.id])), neu=seiten(k), weg=(k.entfallen??[]).filter(n=>da.has(n)).map(n=>da.get(n));
      const aendern=neu.filter(p=>da.has(p.name)).map(p=>({_id:da.get(p.name),...p})), dazu=neu.filter(p=>!da.has(p.name));
      if(aendern.length)await j.updateEmbeddedDocuments('JournalEntryPage',aendern);
      if(dazu.length)await j.createEmbeddedDocuments('JournalEntryPage',dazu);
      if(weg.length){
        const s=this.szene(id), pins=[...s?.notes??[]].filter(n=>weg.includes(n.pageId)).map(n=>n.id);
        if(pins.length)await s.deleteEmbeddedDocuments('Note',pins);
        await j.deleteEmbeddedDocuments('JournalEntryPage',weg);
      }
      await j.setFlag(ID,'texte',stempel(k));
    },
    async anlegen(id){
      if(!(game.release.generation>=14))throw new Error('Die spielbaren Karten brauchen Foundry 14, weil sie mehrere Ebenen in einer Szene nutzen.');
      const {k,P}=(await alle())[id]??{};if(!k)throw new Error('Diese Karte ist nicht im geladenen Kartenpaket.');
      const da=this.szene(id);if(da)return{szene:da,neu:false};
      const j=await journal(k,id,P);return{szene:await getDocumentClass('Scene').create(szene(k,id,j,(await ordner('Scene')).id,P)),neu:true};
    }
  };
}
