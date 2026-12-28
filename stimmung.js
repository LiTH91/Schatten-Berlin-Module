// Stimmungsbilder: Für Orte ohne Battlemap wird ein Bild zur Szene, ohne Raster, Wände, Sichtlinien und Token. Es kommt aus dem Paket, oder der GM wählt sein eigenes.
// Eine solche Szene trägt die Flaggen `stimmung` (Kennung des Orts) und `bild` (Adresse des Bilds oder paket:Nummer des Orts).
const HOCH=1080, FARBE='#000000'; // Jede Szene ist gleich hoch, egal wie groß das Bild ist

/** paket: das geladene Paket, ordner: Ordner für Szenen, lage: Ort → {n, x, y} oder nichts, dort: Verknüpfung → wer da ist, name: Akteur → Name,
    stadt: öffnet die Stadtkarte am Ort, wechsel: (Ort, zum Kampf?) fragt den GM und wechselt die Szene, kampf: hat der Ort eine Kampfkarte?,
    bild: Szene → Ort, wenn sie die Kampfkarte zu einem Stimmungsbild ist */
export function stimmung(ID,{paket,ordner,lage,dort,name,stadt,wechsel,kampf,bild}){
  const ist=s=>s?.getFlag(ID,'stimmung')??null, melde=e=>{console.error(ID,e);ui.notifications.error(e.message)};
  let inhalt=null; // {kennung, bilder}
  async function bilder(){ // Nummer des Orts → {src, hinweis}
    const P=paket();if(!P?.dateien?.['stimmung.json'])return{};
    if(inhalt?.kennung!==P.kennung){
      const r=await fetch(new URL(P.dateien['stimmung.json'],document.baseURI)).catch(()=>null);if(!r?.ok)throw new Error('Das Paket mit den Stimmungsbildern ist nicht mehr lesbar. Bitte lade es noch einmal.');
      const da=Object.entries(await r.json()).map(([nr,b])=>[nr,{src:P.dateien[`stimmung/${b.bild}`],hinweis:b.hinweis??''}]).filter(([,b])=>b.src);inhalt={kennung:P.kennung,bilder:Object.fromEntries(da)};
    }
    return inhalt.bilder;
  }
  const vonOrt=ort=>game.scenes.filter(s=>ist(s)===ort), ausPaket=nr=>game.scenes.find(s=>s.getFlag(ID,'bild')===`paket:${nr}`);

  // Aus einem Bild wird die Szene des Orts. Gibt es sie mit diesem Bild schon, bleibt es bei der einen.
  async function anlegen(o,src,kennung=src){
    const S=vonOrt(o.id), da=S.find(s=>s.getFlag(ID,'bild')===kennung);if(da)return{szene:da,neu:false};
    const b=new Image;b.src=new URL(src,document.baseURI).href;await b.decode().catch(()=>{});if(!b.naturalWidth||!b.naturalHeight)throw new Error('Das Bild ließ sich nicht laden.');
    const d={name:`${o.n} (Stimmungsbild${S.length?` ${S.length+1}`:''})`,navName:o.n, // so heißt sie in der Navigation der Spieler
      folder:(await ordner()).id,active:false,navigation:false,width:Math.round(b.naturalWidth/b.naturalHeight*HOCH),height:HOCH,padding:0,tokenVision:false,
      grid:{type:CONST.GRID_TYPES.GRIDLESS,size:100,distance:1,units:'m'},flags:{[ID]:{stimmung:o.id,bild:kennung}}};
    return{neu:true,szene:await getDocumentClass('Scene').create(game.release.generation>=14?{...d,levels:[{name:'Bild',background:{src,color:FARBE}}]}:{...d,backgroundColor:FARBE,background:{src}})};
  }

  /* ---------- Das Bild füllt den Bildschirm, oben steht eine kleine Leiste ---------- */
  function einpassen(){
    const {canvas}=globalThis, s=canvas?.scene, d=canvas?.dimensions;if(!ist(s)||!canvas.ready)return; // canvas gibt es erst spät beim Laden, das Fenster kann vorher schon seine Größe ändern
    const b=d?.sceneWidth??s.width, h=d?.sceneHeight??s.height;canvas.pan({x:(d?.sceneX??0)+b/2,y:(d?.sceneY??0)+h/2,scale:Math.min(innerWidth/b,innerHeight/h)});
  }
  let leiste=null, stand='';
  const weg=()=>{leiste?.remove();leiste=null;stand=''};
  function zeige(){
    const s=globalThis.canvas?.scene, im=ist(s), ort=im??(game.user.isGM?bild(s):null);if(!ort)return weg(); // auf der Kampfkarte sieht nur der GM die Leiste, für den Rückweg
    const v=lage(ort), L=v&&im?dort(v).map(name):[], da=L.length?`Hier: ${L.join(', ')}`:'', K=!v?[]:!im?[['bild','Zum Stimmungsbild']]:[['stadt','Stadtkarte'],...(game.user.isGM&&kampf(ort)?[['kampf','Kampfkarte']]:[])];
    const neu=JSON.stringify([ort,v?.n,da,K]);if(leiste?.isConnected&&neu===stand)return;
    weg();stand=neu;leiste=Object.assign(document.createElement('div'),{id:'sb-ort'});leiste.setAttribute('role','group');leiste.setAttribute('aria-label','Ort');
    const teil=(art,textContent,mehr)=>{const e=Object.assign(document.createElement(art),{textContent,...mehr});leiste.append(e);return e};
    teil('strong',v?.n??s.name);if(da)teil('span',da,{title:da});for(const [tu,t] of K)teil('button',t,{type:'button'}).dataset.tu=tu;
    leiste.addEventListener('click',e=>{const tu=e.target.closest('button')?.dataset.tu;if(tu)(async()=>tu==='stadt'?stadt(ort):wechsel(ort,tu==='kampf'))().catch(melde)});document.body.append(leiste);
  }
  let warte;addEventListener('resize',()=>{clearTimeout(warte);warte=setTimeout(einpassen,200)}); // nach Foundry, das beim Ändern der Größe selbst schiebt
  Hooks.on('canvasReady',()=>{zeige();setTimeout(einpassen,0)}); // auch hier zuletzt
  Hooks.on('canvasTearDown',weg);
  return{ist,bilder,vonOrt,ausPaket,anlegen,zeige};
}
