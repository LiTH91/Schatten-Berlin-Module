// Spielbare Karten: aus dem Kartenpaket des GM wird eine Szene mit einer Ebene je Etage, mit Wänden, Türen und Licht, dazu ein Journal
// mit Originalplan und Legende, das zuerst nur der GM sieht. Mehrere Ebenen in einer Szene kann Foundry ab Fassung 14.
export function karten(ID,{paket}){
  let geladen=null;
  const lager=()=>{const P=game.settings.get(ID,'karten');return P?.dateien?.['karten.json']?P:null};
  const datei=n=>{const p=lager()?.dateien[n];if(!p)throw new Error('Im Kartenpaket fehlt eine Datei. Bitte lade es noch einmal.');return p};
  async function alle(){
    const P=lager();if(!P)return{};if(geladen?.stand===P.kennung)return geladen.K;
    const r=await fetch(new URL(P.dateien['karten.json'],document.baseURI));if(!r.ok)throw new Error('Das Kartenpaket ist nicht mehr lesbar. Bitte lade es noch einmal.');
    geladen={stand:P.kennung,K:await r.json()};return geladen.K;
  }
  const kennung=(ort,ebene)=>`sb${ort}${ebene}`.replace(/\W/g,'').slice(0,16).padEnd(16,'0');
  async function ordner(typ){const O=getDocumentClass('Folder');return game.folders.find(f=>f.type===typ&&f.getFlag(ID,'ordner'))??O.create({name:'Schatten-Berlin',type:typ,flags:{[ID]:{ordner:true}}})}

  async function journal(k,ort){
    const da=game.journal.find(j=>j.getFlag(ID,'karte')===ort);if(da)return da;
    const plan=paket()?.dateien[`plaene/${k.plan}`], P=k.journal.map(([name,html],i)=>({name,type:'text',sort:(i+2)*1000,title:{show:true,level:1},text:{format:1,content:html}}));
    if(plan)P.unshift({name:'Originalplan',type:'image',src:plan,sort:1000,title:{show:false,level:1}});
    return getDocumentClass('JournalEntry').create({name:k.name,folder:(await ordner('JournalEntry')).id,ownership:{default:0},pages:P,flags:{[ID]:{karte:ort}}});
  }
  const TUER={latte:'woodCreaky',innen:'woodBasic',stahl:'metal',feuer:'industrial',glas:'slidingModern',edel:'woodBasic',weiss:'woodBasic',milch:'slidingModern'};
  function szene(k,ort,j,mappe){
    const e=id=>kennung(ort,id), waende=[], lichter=[], notizen=[], W=(c,levels,mehr={})=>waende.push({c,levels,...mehr});
    for(const E of k.ebenen){
      const L=[e(E.id)];
      for(const c of E.waende)W(c,L);
      for(const c of E.fenster)W(c,L,{sight:0,light:0,sound:0}); // Glas: durchsehen ja, durchgehen nein
      for(const c of E.gelaender)W(c,L,{sight:0,light:0,sound:0});
      for(const c of E.vorhaenge??[])W(c,L,{move:0,sound:0}); // Vorhang: durchgehen ja, durchsehen nein
      // Geheimtür: verschlossen, ohne Türblatt, Foundry zeigt sie nur dem GM
      for(const t of E.tueren)W(t.c,L,{door:t.geheim?2:1,ds:t.zu?2:0,doorSound:TUER[t.art],...(t.art==='glas'?{sight:0,light:0}:t.art==='milch'?{light:0}:{}),...(t.geheim?{}:{animation:{type:'swing',texture:datei(`tueren/${t.art}.webp`),direction:t.dreh}})});
      for(const [x,y,r,color,s] of E.lichter)lichter.push({x,y,levels:L,elevation:E.unten,config:{dim:r,bright:Math.round(r*40)/100,color,alpha:Math.round(s*45)/100,luminosity:.5,attenuation:.6}});
      for(const [x,y,nr] of E.pins){const s=j.pages.find(p=>p.name===nr||p.name.startsWith(nr+' '));if(s)notizen.push({entryId:j.id,pageId:s.id,x,y,levels:L,elevation:E.unten,iconSize:40,fontSize:24,text:s.name,texture:{src:'icons/svg/book.svg'}})}
    }
    return{name:`${k.name} (spielbar)`,folder:mappe,active:false,navigation:false,width:k.breite,height:k.hoehe,padding:0,tokenVision:true,journal:j.id,flags:{[ID]:{karte:ort}},
      grid:{type:CONST.GRID_TYPES.SQUARE,size:k.raster,distance:1,units:'m',alpha:.15,color:'#ffffff'},environment:{darknessLevel:.5,globalLight:{enabled:false}},
      initialLevel:e(k.start),levels:k.ebenen.map((E,i)=>({_id:e(E.id),name:E.name,sort:i*1000,elevation:{bottom:E.unten,top:E.oben},background:{src:datei(E.bild),color:'#0c0c10'}})),
      walls:waende,lights:lichter,notes:notizen,
      regions:k.uebergaenge.map(u=>({name:u.name,color:'#2be4f0',levels:u.ebenen.map(e),shapes:[{type:'rectangle',x:u.x,y:u.y,width:u.b,height:u.h}],behaviors:[{name:'Ebene wechseln',type:'changeLevel',system:{movementActions:Object.keys(CONFIG.Token?.movement?.actions??{}).filter(a=>a!=='displace')}}]}))};
  }
  return{
    lager, vergiss(){geladen=null}, szene:id=>game.scenes.find(s=>s.getFlag(ID,'karte')===id),
    async benenne({id,name}){const s=this.szene(id);if(s?.name===name)await s.update({name:`${name} (spielbar)`})}, // hieß bis 3.7.0 wie der Grundriss
    // Welche Orte eine spielbare Karte haben: Nummer des Orts → Schlüssel und Name
    liste:async()=>Object.entries(await alle()).map(([id,k])=>({id,nr:k.ort,name:k.name})),
    async anlegen(id){
      if(!(game.release.generation>=14))throw new Error('Die spielbaren Karten brauchen Foundry 14, weil sie mehrere Ebenen in einer Szene nutzen.');
      const k=(await alle())[id];if(!k)throw new Error('Diese Karte ist nicht im geladenen Kartenpaket.');
      const da=this.szene(id);if(da)return{szene:da,neu:false};
      const j=await journal(k,id);return{szene:await getDocumentClass('Scene').create(szene(k,id,j,(await ordner('Scene')).id)),neu:true};
    }
  };
}
