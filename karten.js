// Spielbare Karten: aus dem Kartenpaket des GM wird eine Szene mit einer Ebene je Etage, mit Wänden, Türen und Licht, dazu ein Journal
// mit Originalplan und Legende, das zuerst nur der GM sieht, und bei manchen ein zweites mit kurzen Erklärungen für die Spieler. Mehrere Ebenen in einer Szene kann Foundry ab Fassung 14.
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

  const heft=(ort,gast=false)=>game.journal.find(j=>j.getFlag(ID,'karte')===ort&&!!j.getFlag(ID,'gast')===gast);
  const seiten=L=>L.map(([name,html],i)=>({name,type:'text',sort:(i+2)*1000,title:{show:true,level:1},text:{format:1,content:html}}));
  const stempel=L=>{let h=0;for(const c of JSON.stringify(L))h=Math.imul(h,31)+c.charCodeAt(0)|0;return(h>>>0).toString(36)}; // woran ein Journal erkennt, ob seine Texte noch die des Pakets sind
  async function journal(k,ort,P){
    const da=heft(ort);if(da)return da;
    const plan=P.dateien[`karten/${k.plan}`]??paket()?.dateien[`plaene/${k.plan}`], S=seiten(k.journal); // ein Zusatzpaket bringt seinen Plan selbst mit
    if(plan)S.unshift({name:'Originalplan',type:'image',src:plan,sort:1000,title:{show:false,level:1}});
    (k.bilder??[]).forEach(([name,d],i)=>{const src=P.dateien[`karten/${d}`];if(src)S.push({name,type:'image',src,sort:(k.journal.length+i+2)*1000,title:{show:true,level:1}})}); // Porträts am Ende
    return getDocumentClass('JournalEntry').create({name:k.name,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:S,flags:{[ID]:{karte:ort,texte:stempel(k.journal)}}});
  }
  // Das Journal der Spieler: k.gast = [[Name, Text, [[Ebene, x, y], …]], …]. Angelegt wird es verborgen, damit niemand den Ort vorher in der Seitenleiste liest.
  // Freigegeben wird es, wenn die Spielleitung die Szene für die Spieler öffnet, und nur für die, die dorthin kommen.
  async function gastheft(k,ort){
    return heft(ort,true)??getDocumentClass('JournalEntry').create({name:`${k.name} (für Spieler)`,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:seiten(k.gast),flags:{[ID]:{karte:ort,gast:true,texte:stempel(k.gast)}}});
  }
  const gastpins=(k,ort,j)=>k.gast.flatMap(([name,,wo])=>{
    const s=j.pages.find(p=>p.name===name);
    return s?wo.map(([e,x,y])=>({entryId:j.id,pageId:s.id,x,y,levels:[kennung(ort,e)],elevation:k.ebenen.find(E=>E.id===e).unten,iconSize:40,fontSize:24,text:name,texture:{src:'icons/svg/book.svg'}})):[];
  });
  // Die Bücher des GM: E.pins = [[x, y, Name der Seite oder ihre Nummer aus der Legende], …]
  const gmpins=(k,ort,j)=>k.ebenen.flatMap(E=>E.pins.flatMap(([x,y,nr])=>{
    const s=j.pages.find(p=>p.name===nr)??j.pages.find(p=>p.name.startsWith(nr+' '));
    return s?[{entryId:j.id,pageId:s.id,x,y,levels:[kennung(ort,E.id)],elevation:E.unten,iconSize:40,fontSize:24,text:s.name,texture:{src:'icons/svg/book.svg'}}]:[];
  }));
  async function freigeben(s,wer){
    const ort=s?.getFlag(ID,'karte'), j=ort&&heft(ort,true);if(!j)return;
    const neu=Object.fromEntries((wer??['default']).filter(u=>(j.ownership[u]??0)<2).map(u=>[u,2]));
    if(Object.keys(neu).length)await j.update({ownership:{...j.ownership,...neu}});
  }
  const freigabe=(s,wer)=>freigeben(s,wer).catch(e=>console.error(ID,e));
  Hooks.on('updateScene',(s,d)=>{if(d.active&&game.users.activeGM?.id===game.user.id)freigabe(s)});
  const TUER={latte:'woodCreaky',innen:'woodBasic',stahl:'metal',feuer:'industrial',glas:'slidingModern',edel:'woodBasic',weiss:'woodBasic',milch:'slidingModern'};
  // Treppen, Leitern und Aufzüge sind am Boden leicht eingefärbt und beschriftet: je Ebene eine Zeichnung, die unter den Figuren liegt und erst mit dem Raum
  // sichtbar wird. Bei einem verborgenen Zugang sieht sie nur der GM.
  const zonen=(regionen,ebenen)=>[...regionen].filter(r=>[...r.behaviors].some(b=>b.type==='changeLevel')).flatMap(r=>{
    const text=/aufzug/i.test(r.name)?'Aufzug':/^(?:leiter|seil)\b/i.test(r.name)?r.name.split(' ')[0]:'Treppe', farbe=text==='Aufzug'?'#2be4f0':'#ffb02e', gilt=new Set(r.levels), {x,y,width,height}=r.shapes[0];
    return[...ebenen].filter(l=>gilt.has(l._id)).map(l=>({name:r.name,x,y,shape:{type:'r',width,height},levels:[l._id],elevation:l.elevation.bottom,interface:false,locked:true,hidden:!!r.flags?.[ID]?.geheim,
      fillType:CONST.DRAWING_FILL_TYPES.SOLID,fillColor:farbe,fillAlpha:.2,strokeWidth:3,strokeColor:farbe,strokeAlpha:.7,
      text,fontSize:Math.round(Math.max(14,Math.min(30,width/4))),textColor:'#ffffff',textAlpha:.85,flags:{[ID]:{zone:true}}}));
  });
  function szene(k,ort,j,g,mappe,P){
    const e=id=>kennung(ort,id), waende=[], lichter=[], notizen=gmpins(k,ort,j), W=(c,levels,mehr={})=>waende.push({c,levels,...mehr});
    for(const E of k.ebenen){
      const L=[e(E.id)];
      for(const c of E.waende)W(c,L);
      for(const c of E.fenster)W(c,L,{sight:0,light:0,sound:0}); // Glas: durchsehen ja, durchgehen nein
      for(const c of E.gelaender)W(c,L,{sight:0,light:0,sound:0});
      for(const c of E.vorhaenge??[])W(c,L,{move:0,sound:0}); // Vorhang: durchgehen ja, durchsehen nein
      // Geheimtür: verschlossen, ohne Türblatt, Foundry zeigt sie nur dem GM
      for(const t of E.tueren)W(t.c,L,{door:t.geheim?2:1,ds:t.zu?2:0,doorSound:TUER[t.art],...(t.art==='glas'?{sight:0,light:0}:t.art==='milch'?{light:0}:{}),...(t.geheim?{}:{animation:{type:'swing',texture:datei(P,`tueren/${t.art}.webp`),direction:t.dreh}})});
      for(const [x,y,r,color,s] of E.lichter)lichter.push({x,y,levels:L,elevation:E.unten,config:{dim:r,bright:Math.round(r*40)/100,color,alpha:Math.round(s*45)/100,luminosity:.5,attenuation:.6}});
    }
    if(g)notizen.push(...gastpins(k,ort,g));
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
    lager, ablegen, freigabe, vergiss(){geladen.clear();beklagt.clear()}, szene:id=>game.scenes.find(s=>s.getFlag(ID,'karte')===id),
    async benenne({id,name}){const s=this.szene(id);if(s?.name===name)await s.update({name:`${name} (spielbar)`})}, // hieß bis 3.7.0 wie der Grundriss
    // Welche Karten es gibt. nr ist die Nummer des Orts, bei Karten außerhalb Berlins passt sie zu keinem
    liste:async()=>Object.entries(await alle()).map(([id,{k}])=>({id,nr:k.ort,name:k.name})),
    // Vorhandene Journale, deren Texte nicht die des geladenen Pakets sind
    veraltet:async()=>Object.entries(await alle()).filter(([id,{k}])=>{const j=heft(id);return j&&(j.getFlag(ID,'texte')!==stempel(k.journal)||k.gast&&heft(id,true)?.getFlag(ID,'texte')!==stempel(k.gast))}).map(([id,{k}])=>({id,name:k.name})),
    // Gleichnamige Seiten behalten ihre Kennung, damit eigene Pins des GM weiter stimmen. Gelöscht wird nur, was das Paket als entfallen nennt, eigene Seiten des GM bleiben.
    // Die Bücher zu den Seiten des Pakets setzt das Modul neu, denn ein Paket kann Einträge zusammenlegen.
    async erneuere(id){
      const k=(await alle())[id]?.k, j=heft(id), s=this.szene(id);if(!k||!j)return;
      const abgleich=async(j,L,entfallen)=>{
        const da=new Map([...j.pages].filter(p=>p.type==='text').map(p=>[p.name,p.id])), neu=seiten(L), weg=[...j.pages].filter(p=>p.type==='text'&&entfallen.includes(p.name)).map(p=>p.id); // auch, wenn ein Name mehrmals vorkommt
        const aendern=neu.filter(p=>da.has(p.name)).map(p=>({_id:da.get(p.name),...p})), dazu=neu.filter(p=>!da.has(p.name));
        if(aendern.length)await j.updateEmbeddedDocuments('JournalEntryPage',aendern);
        if(dazu.length)await j.createEmbeddedDocuments('JournalEntryPage',dazu);
        if(weg.length){
          const pins=[...s?.notes??[]].filter(n=>weg.includes(n.pageId)).map(n=>n.id);
          if(pins.length)await s.deleteEmbeddedDocuments('Note',pins);
          await j.deleteEmbeddedDocuments('JournalEntryPage',weg);
        }
        await j.setFlag(ID,'texte',stempel(L));
      };
      const paketseiten=new Set([...k.journal.map(([n])=>n),...(k.entfallen??[])]), alteBuecher=[...s?.notes??[]].filter(n=>n.entryId===j.id&&paketseiten.has(j.pages.get(n.pageId)?.name)).map(n=>n.id);
      if(alteBuecher.length)await s.deleteEmbeddedDocuments('Note',alteBuecher);
      await abgleich(j,k.journal,k.entfallen??[]);
      if(s)await s.createEmbeddedDocuments('Note',gmpins(k,id,j));
      if(!k.gast)return;
      // Die Bücher der Spieler setzt das Modul neu, in älteren Szenen also zum ersten Mal
      const g=await gastheft(k,id);await abgleich(g,k.gast,k.gastEntfallen??[]);if(!s)return;
      const alt=[...s.notes].filter(n=>n.entryId===g.id).map(n=>n.id);if(alt.length)await s.deleteEmbeddedDocuments('Note',alt);
      await s.createEmbeddedDocuments('Note',gastpins(k,id,g));if(s.active)await freigeben(s);
    },
    async anlegen(id){
      if(!(game.release.generation>=14))throw new Error('Die spielbaren Karten brauchen Foundry 14, weil sie mehrere Ebenen in einer Szene nutzen.');
      const {k,P}=(await alle())[id]??{};if(!k)throw new Error('Diese Karte ist nicht im geladenen Kartenpaket.');
      const da=this.szene(id);if(da)return{szene:da,neu:false};
      const j=await journal(k,id,P), g=k.gast?await gastheft(k,id):null;return{szene:await getDocumentClass('Scene').create(szene(k,id,j,g,(await ordner('Scene')).id,P)),neu:true};
    }
  };
}
