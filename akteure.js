// Passanten und Gegner: aus dem Figurenpaket des GM wird je Token ein Akteur mit Bild, Werten und Ausrüstung. Auf Karten stellt sie nur der GM selbst.
// Gegner haben im Paket ein Feld gruppe, Passanten nicht. typ ist der Akteurtyp (ohne Angabe NPC), haltung die Farbe des Tokenrahmens in Foundry.
const GEGNER={gang:'Gangs und Syndikate',konzern:'Konzernsicherheit',polizei:'Polizei',drohne:'Drohnen',critter:'Critter'};
export function akteure(ID){
  const SYSTEM='shadowrun6-eden';let gelesen=null;
  const stand=()=>game.settings.get(ID,'akteure')??{}, da=id=>!!game.actors.find(a=>a.getFlag(ID,'akteur')===id);
  async function alle(){
    const P=stand(), p=P.dateien?.['akteure.json'];if(!p)return{};
    if(gelesen?.kennung!==P.kennung){
      const r=await fetch(new URL(p,document.baseURI)).catch(()=>null);
      if(!r?.ok)throw new Error('Das Figurenpaket ist nicht mehr lesbar. Bitte lade es noch einmal.');
      gelesen={kennung:P.kennung,A:await r.json()};
    }
    return gelesen.A;
  }
  // Ein Ordner je Schlüssel, erkannt an der Flagge. true gehört den Passanten, so hieß er schon in der ersten Fassung
  async function ordner(key,name,folder=null){
    return(game.folders.find(f=>f.type==='Actor'&&f.getFlag(ID,'akteure')===key)??await getDocumentClass('Folder').create({name,type:'Actor',folder,flags:{[ID]:{akteure:key}}})).id;
  }
  const ablage=async g=>GEGNER[g]?ordner(g,GEGNER[g],await ordner('gegner','Schatten-Berlin Gegner')):ordner(true,'Schatten-Berlin Passanten');
  // Akteure aus einer älteren Fassung des Pakets, die ihre Ausrüstung noch nicht bekommen haben. Jeder bekommt sie nur einmal, was der GM danach löscht, bleibt weg
  const ohneAusruestung=A=>game.actors.filter(a=>{const x=A[a.getFlag(ID,'akteur')];return x?.items?.length&&!a.getFlag(ID,'ausruestung')});
  return{
    geladen:()=>!!stand().dateien?.['akteure.json'],
    ablegen:P=>game.settings.set(ID,'akteure',P),
    // Erkannt wird ein Akteur an seiner Flagge. Was der GM umbenannt, verschoben oder geändert hat, bleibt so.
    fehlen:async()=>Object.keys(await alle()).filter(id=>!da(id)),
    offen:async()=>ohneAusruestung(await alle()).length,
    async ausruesten(){
      if(game.system.id!==SYSTEM)throw new Error('Die Figuren brauchen das Spielsystem Shadowrun 6th Edition.');
      const A=await alle(), L=ohneAusruestung(A);
      for(const a of L){
        const x=A[a.getFlag(ID,'akteur')], hat=new Set([...a.items].map(i=>i.name)), neu=x.items.filter(i=>!hat.has(i.name));
        if(neu.length)await a.createEmbeddedDocuments('Item',structuredClone(neu));
        await a.update({[`flags.${ID}.ausruestung`]:true,...(x.notizAlt&&a.system.notes===x.notizAlt?{'system.notes':x.system.notes}:{})});
      }
      return L.length;
    },
    // Bringt ein neueres Paket ein anderes Porträt für eine Figur, die es schon gibt, bekommt sie es. Hat der GM ihr ein eigenes Bild gegeben, bleibt das.
    async bilder(){
      const A=await alle(), D=stand().dateien??{};let n=0;
      for(const a of game.actors){
        const x=A[a.getFlag(ID,'akteur')], neu=x&&D[`akteure/${x.bild}`], alt=src=>neu&&src!==neu&&src?.includes(`/${ID}/akteure/`)&&src.endsWith(`/${x.bild}`), wert={};
        if(alt(a.img))wert.img=neu;if(alt(a.prototypeToken?.texture?.src))wert['prototypeToken.texture.src']=neu;if(x&&a.prototypeToken?.prependAdjective)wert['prototypeToken.prependAdjective']=false; // sonst hieße der Token „Sad Koch“
        const bild=wert.img||wert['prototypeToken.texture.src'];if(Object.keys(wert).length){await a.update(wert);if(bild)n++}
      }
      return n;
    },
    async anlegen(){
      if(game.system.id!==SYSTEM)throw new Error('Die Figuren brauchen das Spielsystem Shadowrun 6th Edition.');
      const A=await alle(), D=stand().dateien, neu=Object.entries(A).filter(([id])=>!da(id));if(!neu.length)return 0;
      const O={};for(const [,a] of neu)O[a.gruppe??'']??=await ablage(a.gruppe);
      const daten=neu.map(([id,a])=>{const src=D[`akteure/${a.bild}`];return{
        name:a.gruppe?a.name:`${a.name} (${a.metatyp})`,type:a.typ??'NPC',img:src,folder:O[a.gruppe??''],ownership:{default:0},system:a.system,items:a.items??[],flags:{[ID]:{akteur:id,...(a.items?.length?{ausruestung:true}:{})}},
        // Nicht verknüpft: Jeder Token auf einer Karte hat seinen eigenen Zustand, so geht dieselbe Figur auch mehrmals
        prototypeToken:{name:a.name,actorLink:false,appendNumber:false,prependAdjective:false,lockRotation:true,disposition:CONST.TOKEN_DISPOSITIONS[a.haltung==='feindlich'?'HOSTILE':'NEUTRAL'],texture:{src,scaleX:a.gross??1,scaleY:a.gross??1}}};
      });
      return(await getDocumentClass('Actor').createDocuments(daten)).length;
    }
  };
}
