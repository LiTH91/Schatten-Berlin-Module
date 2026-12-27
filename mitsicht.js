// Gemeinsame Sicht: Auf einer Battlemap sehen alle Spieler, was die Figuren ihrer Mitspieler sehen. An den Rechten ändert sich nichts, die Bögen bleiben zu.
// Szenenflagge `gemeinsam`: true oder false. Ohne Flagge gilt sie auf den Karten des Moduls als an, auf allen anderen Szenen als aus.
// Das gilt auch, wenn eine eigene Figur ausgewählt ist, sonst sähe jeder mit eigenem Token nur für sich. Astral und Matrix sieht jeder nur mit der eigenen Figur.
export const gemeinsam=(ID,s)=>!!s?.tokenVision&&(s.getFlag(ID,'gemeinsam')??!!s.getFlag(ID,'karte'));

/** Wer einer Figur nur zusieht, kommt mit, wenn sie auf die nächste Karte geht. Bleibt noch jemand aus der Runde zurück, bleiben auch die Zuschauer. T: die Token, die gehen */
export function zuschauer(ID,s,nach,T){ // nach fehlt: hinaus auf die Stadtkarte. Zurückgelassene Drohnen, Geister und Tiere halten niemanden auf.
  if(!gemeinsam(ID,s)||nach&&!gemeinsam(ID,nach))return[];const geht=new Set(T.map(t=>t.id)), da=[...s.tokens].filter(t=>!geht.has(t.id)&&!t.hidden&&t.actor?.hasPlayerOwner&&!['Spirit','Critter','Vehicle'].includes(t.actor.type));
  return da.length?[]:game.users.filter(u=>u.active&&!u.isGM&&u.viewedScene===s.id).map(u=>u.id);
}

export function mitsicht(ID,{normal}){
  const NAME='schattenBerlinMitsicht', an=s=>gemeinsam(ID,s), sicher=f=>(...a)=>{try{const p=f(...a);p?.catch?.(e=>console.error(ID,e));return p}catch(e){console.error(ID,e)}};
  const sieht=d=>!d.hidden&&!!d.sight?.enabled, eigen=d=>!!d.testUserPermission?.(game.user,'OBSERVER');
  const STUMM=new Set(['Spirit','Critter']); // Geister übertragen keine Bilder (GRW S. 151), Tiere haben keine Kamera. Ihr Besitzer sieht wie immer durch sie.
  // Die Figur eines Mitspielers, mit deren Augen dieser Browser mitsehen darf
  const leiht=d=>!game.user.isGM&&normal()&&an(d.parent)&&sieht(d)&&!d.isSecret&&!!d.actor?.hasPlayerOwner&&!STUMM.has(d.actor.type);
  const neu=()=>{if(canvas?.ready)for(const t of canvas.tokens?.placeables??[])t.initializeVisionSource?.()};
  const wechsel=()=>{neu();if(normal()&&canvas?.scene)folge({parent:canvas.scene})}; // wer aus Astral oder Matrix zurückkommt, holt einen Etagenwechsel nach

  /* ---------- Drei Stellen in Foundry, die nur eigene Figuren kennen ---------- */
  Hooks.once('setup',sicher(()=>{
    const T=CONFIG.Token.objectClass?.prototype, alt=T?._isVisionSource;
    if(alt)T._isVisionSource=function(...a){
      if(alt.apply(this,a))return true;
      try{return!!canvas.visibility?.tokenVision&&!this.isPreview&&this.document.level===canvas.level?.id&&leiht(this.document)}catch(e){console.error(ID,e);return false}
    };
    // Türen öffnet nur, wer sie mit einer eigenen Figur sieht, nicht mit den Augen eines anderen
    const D=CONFIG.Canvas.doorControlClass?.prototype, tuer=D?._onMouseDown;
    if(tuer)D._onMouseDown=function(e,...a){
      let fremd=false;
      try{
        if(!game.user.isGM&&e.button===0&&an(canvas.scene)){
          const [x1,y1,x2,y2]=this.wall.document.c, n=3/(Math.hypot(x2-x1,y2-y1)||1), x=(x1+x2)/2, y=(y1+y2)/2, P=[1,-1].map(v=>[x-v*n*(y2-y1),y+v*n*(x2-x1)]);
          fremd=!canvas.tokens.placeables.some(t=>t.isOwner&&t.vision?.active&&P.some(p=>t.vision.los?.contains(...p)));
        }
      }catch(f){console.error(ID,f)}
      if(fremd){e.stopPropagation();ui.notifications.warn('Diese Tür siehst du nur mit den Augen deiner Mitspieler. Öffnen kann sie, wer dort ist.');return false}
      return tuer.call(this,e,...a);
    };
    // Foundry 14: Spieler kommen nur auf Ebenen, auf denen eine eigene Figur steht
    const S=CONFIG.Scene.documentClass?.prototype, ebenen=S?._getAvailableLevels;
    if(ebenen)S._getAvailableLevels=function(...a){
      const da=ebenen.apply(this,a);
      try{const dazu=[...this.tokens].filter(leiht).map(t=>this.levels.get(t._source.level)).filter(l=>l&&!da.has(l));return dazu.length?new Set([...da,...dazu].sort((a,b)=>a.index-b.index)):da}catch(e){console.error(ID,e);return da}
    };
  }));

  /* ---------- Wer nur zusieht, geht mit auf die andere Ebene ---------- */
  let warte;
  function folge(t){
    if(game.user.isGM||t.parent?.id!==canvas?.scene?.id)return;clearTimeout(warte);warte=setTimeout(sicher(async()=>{
      const s=canvas?.scene;if(!canvas?.ready||s?.id!==t.parent.id||!canvas.level||!an(s)||!normal())return;ui.nav?.render?.();
      const T=[...s.tokens];if(T.some(d=>sieht(d)&&eigen(d)))return; // mit eigener Figur führt Foundry selbst
      const L=T.filter(leiht);if(!L.length||L.some(d=>d._source.level===canvas.level.id))return;
      await s.view({level:(L.find(d=>d.id===t.id)??L[0])._source.level});
    }),600);
  }
  Hooks.on('createToken',sicher(folge));Hooks.on('deleteToken',sicher(folge));
  Hooks.on('updateToken',sicher((t,d)=>{if('level' in d||'hidden' in d)folge(t)}));

  /* ---------- Schalter des GM ---------- */
  let gezeigt=null; // so stand der Schalter zuletzt in der Leiste, null heißt: nicht da
  const soll=()=>game.user?.isGM&&canvas?.scene?.tokenVision?an(canvas.scene):null;
  const leiste=()=>{if(game.user.isGM&&soll()!==gezeigt)ui.controls?.render?.({reset:true})};
  async function schalte(ein=!an(canvas?.scene)){
    const s=canvas?.scene;if(!game.user.isGM)return ui.notifications.warn('Die gemeinsame Sicht schaltet die Spielleitung.');
    if(!s?.tokenVision)return ui.notifications.warn(s?'Auf dieser Szene sieht ohnehin jeder alles.':'Öffne zuerst eine Szene.');
    await s.setFlag(ID,'gemeinsam',!!ein);ui.notifications.info(ein?`Gemeinsame Sicht an: Auf „${s.name}“ sehen alle Spieler, was ihre Mitspieler sehen.`:`Gemeinsame Sicht aus: Auf „${s.name}“ sieht jeder nur mit der eigenen Figur.`);
  }
  Hooks.on('updateScene',sicher((s,d)=>{
    if(s.id!==canvas?.scene?.id||!('tokenVision' in d||d.flags?.[ID]&&'gemeinsam' in d.flags[ID]))return;neu();leiste();
    if(!game.user.isGM)ui.nav?.render?.();const t=[...s.tokens].find(leiht);if(t)folge(t);
  }));
  Hooks.on('canvasReady',sicher(leiste));
  return{wechsel,schalte,
    knopf(T){gezeigt=soll();if(gezeigt!==null)T[NAME]={name:NAME,title:'Gemeinsame Sicht: Spieler sehen auf dieser Karte, was ihre Mitspieler sehen',icon:'fa-solid fa-users-viewfinder',order:Object.keys(T).length,toggle:true,active:gezeigt,visible:true,onChange:(e,ein)=>{sicher(schalte)(ein)}}}
  };
}
