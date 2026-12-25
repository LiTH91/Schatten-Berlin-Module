// Passanten, Arbeiter, Gäste: aus dem Figurenpaket des GM wird je Token ein NPC-Akteur mit Bild und einfachen Werten. Auf Karten stellt sie nur der GM selbst.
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
  async function ordner(){
    const O=getDocumentClass('Folder');
    return game.folders.find(f=>f.type==='Actor'&&f.getFlag(ID,'akteure'))??O.create({name:'Schatten-Berlin Passanten',type:'Actor',flags:{[ID]:{akteure:true}}});
  }
  return{
    geladen:()=>!!stand().dateien?.['akteure.json'],
    ablegen:P=>game.settings.set(ID,'akteure',P),
    // Erkannt wird ein Akteur an seiner Flagge. Was der GM umbenannt, verschoben oder geändert hat, bleibt so.
    fehlen:async()=>Object.keys(await alle()).filter(id=>!da(id)),
    async anlegen(){
      if(game.system.id!==SYSTEM)throw new Error('Die Figuren brauchen das Spielsystem Shadowrun 6th Edition.');
      const A=await alle(), D=stand().dateien, neu=Object.entries(A).filter(([id])=>!da(id));if(!neu.length)return 0;
      const folder=(await ordner()).id;
      const daten=neu.map(([id,a])=>{const src=D[`akteure/${a.bild}`];return{
        name:`${a.name} (${a.metatyp})`,type:'NPC',img:src,folder,ownership:{default:0},system:a.system,flags:{[ID]:{akteur:id}},
        // Nicht verknüpft: Jeder Token auf einer Karte hat seinen eigenen Zustand, so geht dieselbe Figur auch mehrmals
        prototypeToken:{name:a.name,actorLink:false,appendNumber:false,lockRotation:true,disposition:CONST.TOKEN_DISPOSITIONS.NEUTRAL,texture:{src,scaleX:a.gross??1,scaleY:a.gross??1}}};
      });
      return(await getDocumentClass('Actor').createDocuments(daten)).length;
    }
  };
}
