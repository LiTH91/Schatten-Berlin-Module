// Astral- und Matrixansicht für Karten. Jeder schaltet nur bei sich um, die Szene selbst bleibt unverändert.
// Der GM legt je Figur fest, wer was kann, und deckt je Karte auf. Vorher ist der Knopf gesperrt.
// Szenenflagge `ansicht`: {astral, matrix: aufgedeckt, geraete: [[Ebene, x, y, Art], …], zeichen: [{id, art, ebene, x, y, b?, h?, offen}, …]}. Tokenflagge `sicht`: {aura, cyber, matrix}.
import {hol} from './spaeter.js';
// Das Zeichnen kommt erst, wenn jemand eine Ansicht einschaltet oder der GM das Fenster dazu öffnet
let boden,aura,persona,zeichen,AUREN,ZEICHEN,PERSONAS,FARBE,FELD;
const zeichner=async()=>{({boden,aura,persona,zeichen,AUREN,ZEICHEN,PERSONAS,FARBE,FELD}=await hol('./ansichtbild.js'))};

const NAME={normal:'Normal',astral:'Astral',matrix:'Matrix'}, ZEICHENSATZ={normal:'fa-eye',astral:'fa-hat-wizard',matrix:'fa-network-wired'}, ARTEN=['astral','matrix'];
const MATRIX={an:'Persona',leise:'Schleichfahrt, unentdeckt',entdeckt:'Schleichfahrt, entdeckt',aus:'Kein Signal',drohne:'Drohne oder Gerät'};
const gilt=(levels,e)=>!e||!levels||[...levels].length===0||[...levels].includes(e);

export function ansichten(ID,{karten,gewechselt}){
  let jetzt='normal', lauf=0, boeden=new Map(), figuren=new Map(), marken=new Map(), blatt=null, stand='', szene=null, leiste=null, halt=null;
  const nimm=art=>{const war=jetzt;jetzt=art;if(war!==art)sicher(()=>gewechselt?.())()}; // astral und in der Matrix sieht niemand durch die Augen der anderen
  const gm=()=>!!game.user?.isGM, flagge=(s=canvas?.scene)=>s?.getFlag(ID,'ansicht')??{}, ebene=()=>canvas?.level?.id??canvas?.level?._id??null, meldung=(t,art='info')=>ui.notifications[art](t);
  const wer=u=>u.character?.id??u.id, kann=(u,art)=>u.isGM||!!game.settings.get(ID,'sicht')?.[wer(u)]?.[art], offen=art=>gm()||!!flagge()[art];
  const sicher=f=>(...a)=>{try{const p=f(...a);p?.catch?.(e=>console.error(ID,e));return p}catch(e){console.error(ID,e)}}; // ein Fehler hier darf Foundry nie aufhalten
  const lebt=t=>t&&!t.baseTexture?.destroyed&&t.baseTexture;

  /* ---------- Boden ---------- */
  const lade=src=>new Promise(ja=>{if(!src||/\.(webm|mp4|m4v|ogv)(\?|$)/i.test(src))return ja(null);const i=new Image;i.crossOrigin='anonymous';i.onload=()=>ja(i);i.onerror=()=>ja(null);i.src=src});
  const quelle=()=>canvas.level?.background?.src??canvas.scene.background?.src??null;
  async function grund(art){
    await zeichner();    const s=canvas.scene, e=ebene(), k=`${s.id} ${e} ${art}`;if(lebt(boeden.get(k)))return boeden.get(k);
    const d=canvas.dimensions, X=d.sceneX??0, Y=d.sceneY??0, r=canvas.grid?.size??s.grid.size, waende=[], glas=[], tueren=[], dinge=[], bild=await lade(quelle());
    for(const w of s.walls){
      if(!gilt(w.levels,e))continue;const [a,b,c,f]=w.c, c0=[a-X,b-Y,c-X,f-Y];
      if(w.door===1){tueren.push(c0);if(/metal|industrial|slidingModern/.test(w.doorSound??'')&&Math.hypot(a-c,b-f)>r*.6)dinge.push([(c0[0]+c0[2])/2,(c0[1]+c0[3])/2,'schloss'])} // ob abgeschlossen ist, verrät das Zeichen nicht
      else if((w.sight??20)===0)glas.push(c0);else if((w.move??20)>0)waende.push(c0); // Geheimtüren sehen aus wie Wand
    }
    // Doppeltüren bekommen ein Schloss, nicht zwei
    for(let i=dinge.length;i--;)if(dinge.some((q,j)=>j<i&&Math.hypot(q[0]-dinge[i][0],q[1]-dinge[i][1])<r*1.6))dinge.splice(i,1);
    for(const [l,x,y,a] of (gm()?await ausstattung(s):null)??flagge(s).geraete??[])if(gilt([l],e))dinge.push([x,y,a]);
    const c=boden(art,{bild,b:d.sceneWidth??s.width,h:d.sceneHeight??s.height,raster:r,waende,glas,tueren,dinge}), t=PIXI.Texture.from(c);boeden.set(k,t);return t;
  }
  // Was fest zur Karte gehört und jeder Decker oder Magier sieht, steht im Kartenpaket: k.ansicht = [[Ebene, x, y, Art], …]
  async function ausstattung(s){
    const ort=s.getFlag(ID,'karte');if(!ort||!karten.lager().length)return null;
    try{const k=(await karten.alle())[ort]?.k;return k?.ansicht?.map(([e,...r])=>[karten.kennung(ort,e),...r])??null}catch{return null}
  }
  const vergiss=()=>{for(const t of boeden.values())if(lebt(t))t.destroy(true);boeden=new Map};
  const aufPrimary=(t,unter)=>{const p=new PIXI.Sprite(t);Object.assign(p,{eventMode:'none',elevation:canvas.level?.elevation?.bottom??0,sortLayer:650,sort:unter,zIndex:0});canvas.primary.addChild(p);canvas.primary.sortChildren?.();return p};
  const weg=p=>{if(p&&!p.destroyed){p.parent?.removeChild(p);p.destroy()}};

  /* ---------- Figuren ---------- */
  function kleid(t){
    const d=t.document, f=d.getFlag?.(ID,'sicht')??{}, typ=t.actor?.type, maschine=typ==='Vehicle';
    if(jetzt==='astral'){const a=f.aura??(maschine?'keine':'neutral');return[`a ${a} ${!!f.cyber}`,()=>aura(a,f.cyber)]}
    const m=f.matrix??(maschine?'drohne':typ==='Critter'||typ==='Spirit'?'aus':'an'), eigen=d.actor?.hasPlayerOwner??t.actor?.hasPlayerOwner, z=[...(d.actorId??d.id??'')].reduce((h,c)=>h*31+c.charCodeAt(0)>>>0,7);
    if(m==='aus'||m==='leise'&&!gm()&&!t.isOwner)return['m aus',()=>persona('aus')];
    const art=m==='drohne'?'drohne':PERSONAS[z%PERSONAS.length], farbe=m==='leise'||m==='entdeckt'?FARBE.am:eigen?FARBE.gn:FARBE.cy, l=farbe===FARBE.am;return[`m ${art} ${farbe} ${l}`,()=>persona(art,farbe,l)];
  }
  function kleide(t){
    if(!t||t.destroyed)return;const alt=t.sbSicht;
    if(jetzt==='normal'||!blatt){if(alt){weg(alt);delete t.sbSicht}return}
    const [k,male]=kleid(t);let x=figuren.get(k);if(!lebt(x))figuren.set(k,x=PIXI.Texture.from(male()));
    const p=alt&&!alt.destroyed&&alt.parent===t?alt:t.addChildAt(new PIXI.Sprite(x),0);t.sbSicht=p;p.texture=x;p.eventMode='none';p.anchor.set(.5);
    const b=t.w||canvas.grid.size, h=t.h||b, g=Math.max(1,Math.abs(t.document.texture?.scaleX??1))*Math.max(b,h)/FELD;p.scale.set(g);p.position.set(b/2,h/2);
  }
  const alleFiguren=()=>{for(const t of canvas.tokens?.placeables??[])kleide(t)};

  /* ---------- Zeichen ---------- */
  function stelle(){
    const da=new Set, r=canvas.grid?.size??100;
    if(blatt)for(const z of flagge().zeichen??[]){
      const Z=ZEICHEN[z.art];if(!Z||Z[1]!==jetzt||!gilt([z.ebene].filter(Boolean),ebene())||!z.offen&&!gm())continue;
      const k=`${z.id} ${z.art} ${z.b} ${z.h}`;da.add(k);let p=marken.get(k);
      if(!p||p.destroyed){p=aufPrimary(PIXI.Texture.from(zeichen(z.art,z.b/r,z.h/r)),1);p.sbEigen=true;marken.set(k,p)}
      if(Z[2]){p.anchor.set(.5);p.width=p.height=Z[2]*r;p.position.set(z.x,z.y)}else{p.width=z.b;p.height=z.h;p.position.set(z.x,z.y)}
      p.alpha=z.offen?1:.45;p.sbZ=z;
    }
    for(const [k,p] of marken)if(!da.has(k)){if(!p.destroyed){const t=p.texture;weg(p);if(lebt(t))t.destroy(true)}marken.delete(k)}
    blick();
  }
  // Schon erkundete Räume bleiben im Nebel blass sichtbar. Ein Geist darin nicht, solange ihn gerade niemand sieht.
  const blick=()=>{for(const p of marken.values())if(!p.destroyed&&ZEICHEN[p.sbZ.art][2])p.visible=gm()||(canvas.visibility?.testVisibility?.({x:p.sbZ.x,y:p.sbZ.y,elevation:p.elevation},{tolerance:canvas.grid.size/4})??true)};

  /* ---------- Umschalten ---------- */
  const lichter=an=>{const c=canvas.effects?.coloration;if(c&&!c.destroyed)c.visible=an}; // buntes Lampenlicht gibt es weder astral noch in der Matrix
  function raeume(){weg(blatt);blatt=null;if(canvas?.ready){lichter(true);alleFiguren();stelle()}}
  async function schalte(art,still=false){
    if(art!=='normal'){
      if(!canvas?.ready)return;if(!kann(game.user,art))return still||meldung(`Deine Figur hat keine ${NAME[art]}ansicht.`,'warn');
      if(!offen(art))return still||meldung(`Die ${NAME[art]}ansicht dieser Karte ist noch nicht aufgedeckt.`,'warn');
    }
    const nr=++lauf;nimm(art);zeigeLeiste();
    if(art!=='normal'&&!still&&!gm()&&canvas.scene.tokenVision&&![...canvas.scene.tokens].some(t=>!t.hidden&&t.testUserPermission?.(game.user,'OBSERVER')))meldung(`Die ${NAME[art]}ansicht siehst du nur mit deiner eigenen Figur. Hier steht gerade keine.`);
    if(art==='normal')return raeume();
    try{
      const t=await grund(art);if(nr!==lauf||!canvas.ready)return; // inzwischen anders geschaltet oder die Szene gewechselt
      weg(blatt);const d=canvas.dimensions;blatt=aufPrimary(t,0);blatt.position.set(d.sceneX??0,d.sceneY??0);blatt.width=d.sceneWidth??canvas.scene.width;blatt.height=d.sceneHeight??canvas.scene.height;
      lichter(false);alleFiguren();stelle();
    }catch(e){console.error(ID,e);if(nr!==lauf)return;nimm('normal');raeume();zeigeLeiste();meldung('Diese Ansicht ließ sich nicht zeichnen. Die Karte bleibt normal.','warn')}
  }
  // Nach jeder Änderung an Rechten oder Szene: wer nicht mehr darf, sieht wieder normal
  function pruefe(){
    if(jetzt!=='normal'&&!(kann(game.user,jetzt)&&offen(jetzt))){meldung(`Die ${NAME[jetzt]}ansicht ist wieder zu.`);schalte('normal')}
    zeigeLeiste();tafel()?.render();
  }

  /* ---------- Leiste der Spieler ---------- */
  function zeigeLeiste(){
    const A=!gm()&&canvas?.ready&&canvas.scene?ARTEN.filter(a=>kann(game.user,a)):[];if(!A.length){leiste?.remove();leiste=null;return}
    if(!leiste?.isConnected){leiste=document.createElement('div');leiste.id='sb-sicht';leiste.setAttribute('role','group');leiste.setAttribute('aria-label','Ansicht der Karte');document.body.append(leiste);leiste.addEventListener('click',e=>{const b=e.target.closest('button');if(b)schalte(b.dataset.art)})}
    leiste.replaceChildren(...['normal',...A].map(a=>{
      const zu=a!=='normal'&&!offen(a), b=document.createElement('button');b.type='button';b.dataset.art=a;b.setAttribute('aria-pressed',a===jetzt);b.setAttribute('aria-disabled',zu);b.title=zu?`${NAME[a]}: vom GM noch nicht aufgedeckt`:`${NAME[a]}ansicht`;b.innerHTML=`<i class="fa-solid ${zu?'fa-lock':ZEICHENSATZ[a]}"></i> <span>${NAME[a]}</span>`;return b;
    }));
  }

  /* ---------- Fenster des GM ---------- */
  const tafel=()=>foundry.applications.instances.get('sb-ansichten'), sauber=t=>{const d=document.createElement('i');d.textContent=t??'';return d.innerHTML.replaceAll('"','&quot;')};
  let Fenster;
  const setze=async neu=>{const s=canvas.scene;await s.setFlag(ID,'ansicht',{...flagge(s),...neu})};
  function klasse(){
    const {ApplicationV2}=foundry.applications.api;
    return Fenster??=class extends ApplicationV2{
      static DEFAULT_OPTIONS={id:'sb-ansichten',window:{title:'Astral und Matrix',icon:'fa-solid fa-eye'},position:{width:440,height:'auto'}};
      async _renderHTML(){
        const f=flagge(), S=canvas?.scene, wahl=(name,O,w)=>`<select name="${name}">${O.map(([v,t])=>`<option value="${v}"${v===w?' selected':''}>${t}</option>`).join('')}</select>`;
        const an=(tu,was,text,ist,icon)=>`<button type="button" data-tu="${tu}" data-was="${was}" aria-pressed="${ist}"><i class="fa-solid ${icon}"></i> ${text}</button>`, T=(canvas?.tokens?.controlled??[]).map(t=>t.document), t0=T[0], q=t0?.getFlag?.(ID,'sicht')??{};
        const typ=t0?.actor?.type, spieler=game.users.filter(u=>!u.isGM);
        return`${!S?'<p>Öffne zuerst eine Szene.</p>':`<fieldset><legend>Diese Karte</legend>
<div class="sb-z"><span>Für die Spieler</span>${ARTEN.map(a=>an('auf',a,`${NAME[a]} ${f[a]?'offen':'verdeckt'}`,!!f[a],f[a]?'fa-lock-open':'fa-lock').replace('<button',`<button title="${f[a]?'Klick deckt wieder zu':'Klick deckt für die Spieler auf'}"`)).join('')}</div>
<div class="sb-z"><span>Nur bei dir</span>${['normal',...ARTEN].map(a=>an('sicht',a,NAME[a],a===jetzt,ZEICHENSATZ[a])).join('')}</div></fieldset>
<fieldset><legend>Geheimes auf dieser Karte</legend>${(f.zeichen??[]).map(z=>`<div class="sb-z"><span>${ZEICHEN[z.art]?.[0]??'?'} <small>${NAME[ZEICHEN[z.art]?.[1]]??''}</small></span>${an('zeig',z.id,z.offen?'Offen':'Verdeckt',!!z.offen,z.offen?'fa-eye':'fa-eye-slash')}<button type="button" data-tu="rueck" data-was="${z.id}" title="Versetzen" aria-label="Versetzen"><i class="fa-solid fa-up-down-left-right"></i></button><button type="button" data-tu="weg" data-was="${z.id}" title="Löschen" aria-label="Löschen"><i class="fa-solid fa-trash"></i></button></div>`).join('')||'<p>Noch nichts. Geister, Hüter oder IC setzt du hier dazu. Spieler sehen sie erst, wenn du sie einzeln aufdeckst.</p>'}
<div class="sb-z"><select name="neu">${ARTEN.map(a=>`<optgroup label="${NAME[a]}">${Object.entries(ZEICHEN).filter(([,z])=>z[1]===a).map(([k,z])=>`<option value="${k}">${z[0]}</option>`).join('')}</optgroup>`).join('')}</select><button type="button" data-tu="neu"><i class="fa-solid fa-plus"></i> Auf die Karte setzen</button></div></fieldset>
<fieldset><legend>Ausgewählte Figur${T.length>1?'en':''}</legend>${t0?`<p><strong>${T.map(t=>sauber(t.name)).slice(0,4).join(', ')}${T.length>4?` und ${T.length-4} weitere`:''}</strong></p><div class="sb-z"><label>Aura ${wahl('aura',Object.entries(AUREN).map(([k,[n]])=>[k,n]),q.aura??(typ==='Vehicle'?'keine':'neutral'))}</label><label><input type="checkbox" name="cyber"${q.cyber?' checked':''}> Cyberware</label></div><div class="sb-z"><label>Matrix ${wahl('matrix',Object.entries(MATRIX),q.matrix??(typ==='Vehicle'?'drohne':typ==='Critter'||typ==='Spirit'?'aus':'an'))}</label></div><p>Das sehen Magier und Decker sofort. Nur „unentdeckt“ sieht für sie aus wie „Kein Signal“.</p>`:'<p>Wähle eine Figur auf der Karte aus, um ihre Aura oder ihr Icon einzustellen.</p>'}</fieldset>`}
<fieldset><legend>Wer kann was?</legend>${spieler.map(u=>`<div class="sb-z"><span>${sauber(u.character?.name??u.name)}${u.character?` <small>${sauber(u.name)}</small>`:''}</span>${ARTEN.map(a=>`<label><input type="checkbox" data-wer="${wer(u)}" name="${a}"${kann(u,a)?' checked':''}> ${NAME[a]}</label>`).join('')}</div>`).join('')||'<p>Es gibt noch keine Spieler in dieser Welt.</p>'}</fieldset>`;
      }
      _replaceHTML(html,inhalt){const n=inhalt.querySelector('[name=neu]')?.value;inhalt.innerHTML=html;if(n){const s=inhalt.querySelector('[name=neu]');if(s)s.value=n}}
      async _onFirstRender(...a){
        await super._onFirstRender?.(...a);const E=this.element.querySelector('.window-content');
        E.addEventListener('click',e=>{const b=e.target.closest('button[data-tu]');if(b)tu(b.dataset.tu,b.dataset.was,E).catch(e=>{console.error(ID,e);meldung(e.message,'error')})});
        E.addEventListener('change',e=>aendere(e.target,E).catch(e=>{console.error(ID,e);meldung(e.message,'error')}));
      }
      async close(o){halt?.();return super.close(o)}
    };
  }
  async function tu(was,wert,E){
    const f=flagge(), Z=f.zeichen??[];
    if(was==='sicht'){await schalte(wert);tafel()?.render()}
    else if(was==='auf'){const g=!f[wert]?await ausstattung(canvas.scene):null;await setze({[wert]:!f[wert],...(g?{geraete:g}:{})})}
    else if(was==='zeig')await setze({zeichen:Z.map(z=>z.id===wert?{...z,offen:!z.offen}:z)});
    else if(was==='weg')await setze({zeichen:Z.filter(z=>z.id!==wert)});
    else if(was==='neu'){const art=E.querySelector('[name=neu]').value, o=await ort(art);if(o)await setze({zeichen:[...flagge().zeichen??[],{id:foundry.utils.randomID(16),art,ebene:ebene(),...o,offen:false}]})}
    else if(was==='rueck'){const z=Z.find(z=>z.id===wert), o=z&&await ort(z.art);if(o)await setze({zeichen:(flagge().zeichen??[]).map(z=>z.id===wert?{...z,ebene:ebene(),...o}:z)})}
  }
  async function aendere(e,E){
    if(e.dataset.wer){const S={...game.settings.get(ID,'sicht')};S[e.dataset.wer]={...S[e.dataset.wer],[e.name]:e.checked};return game.settings.set(ID,'sicht',S)}
    if(!['aura','cyber','matrix'].includes(e.name))return;const w=e.name==='cyber'?e.checked:e.value;for(const t of canvas.tokens.controlled)await t.document.setFlag(ID,'sicht',{...t.document.getFlag(ID,'sicht'),[e.name]:w});
  }
  // Wartet auf einen Klick auf die Karte, beim Hüter auf zwei gegenüberliegende Ecken. Esc bricht ab.
  async function ort(art){
    halt?.();const Z=ZEICHEN[art], r=canvas.grid.size, s=canvas.scene.id;if(jetzt!==Z[1])await schalte(Z[1]);tafel()?.render();
    meldung(Z[2]?`${Z[0]}: Klick auf die Karte. Mit Esc brichst du ab.`:`${Z[0]}: Klick auf zwei gegenüberliegende Ecken. Mit Esc brichst du ab.`);const P=[];
    return new Promise(ja=>{
      const ende=o=>{removeEventListener('pointerdown',klick,true);removeEventListener('keydown',taste,true);halt=null;ja(o)}, taste=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();ende(null)}};
      const klick=e=>{
        if(e.target!==(canvas.app?.view??document.getElementById('board'))||e.button)return;e.stopPropagation();e.preventDefault();if(canvas.scene?.id!==s)return ende(null);
        const p=canvas.canvasCoordinatesFromClient?.({x:e.clientX,y:e.clientY})??canvas.mousePosition;P.push([Math.round(p.x),Math.round(p.y)]);
        if(Z[2])return ende({x:P[0][0],y:P[0][1]});if(P.length<2)return;
        const [a,b]=P, x=Math.min(a[0],b[0]), y=Math.min(a[1],b[1]);ende({x,y,b:Math.max(r,Math.abs(a[0]-b[0])),h:Math.max(r,Math.abs(a[1]-b[1]))});
      };
      halt=()=>ende(null);addEventListener('pointerdown',klick,true);addEventListener('keydown',taste,true);
    });
  }

  /* ---------- Anmeldung ---------- */
  Hooks.on('canvasReady',sicher(()=>{
    const s=canvas.scene?.id??null;blatt=null;marken=new Map;vergiss();stand=JSON.stringify(flagge());
    if(s===szene&&jetzt!=='normal')schalte(jetzt,true);else{lauf++;nimm('normal')}szene=s;zeigeLeiste();tafel()?.render(); // eine andere Etage derselben Szene behält die Ansicht
  }));
  Hooks.on('canvasTearDown',sicher(()=>{lauf++;halt?.();weg(blatt);blatt=null;for(const p of marken.values()){const t=p.destroyed?null:p.texture;weg(p);if(lebt(t))t.destroy(true)}marken=new Map}));
  Hooks.on('drawToken',sicher(kleide));
  Hooks.on('updateToken',sicher(d=>{if(jetzt!=='normal')kleide(d.object);if(d.object?.controlled)tafel()?.render()}));
  Hooks.on('controlToken',sicher(()=>tafel()?.render()));
  Hooks.on('sightRefresh',sicher(()=>{if(blatt)blick()}));
  Hooks.on('lightingRefresh',sicher(()=>{if(blatt)lichter(false)}));
  Hooks.on('updateScene',sicher(s=>{
    if(s.id!==canvas?.scene?.id)return;const neu=JSON.stringify(flagge());if(neu===stand)return;const alt=JSON.parse(stand||'{}'), f=flagge();stand=neu;
    if(!gm())for(const a of ARTEN)if(f[a]&&!alt[a]&&kann(game.user,a))meldung(`Die ${NAME[a]}ansicht dieser Karte ist jetzt offen.`);
    if(JSON.stringify(f.geraete)!==JSON.stringify(alt.geraete)){vergiss();if(blatt)schalte(jetzt,true)}
    if(blatt)stelle();pruefe();
  }));
  let warte;const wand=sicher(()=>{clearTimeout(warte);warte=setTimeout(()=>{vergiss();if(jetzt!=='normal')schalte(jetzt,true)},400)});
  Hooks.on('createWall',wand);Hooks.on('deleteWall',wand);Hooks.on('updateWall',(w,d)=>{if('c' in d||'door' in d)wand()}); // Auf- und Zumachen einer Tür ändert nichts
  Hooks.on('updateUser',sicher((u,d)=>{if('character' in (d??{}))pruefe()}));
  return{
    anmelden:()=>game.settings.register(ID,'sicht',{scope:'world',config:false,type:Object,default:{},onChange:sicher(pruefe)}), // Figur oder Benutzer → {astral, matrix}
    jetzt:()=>jetzt, schalte, async oeffnen(){if(!gm())return meldung('Das Fenster gehört der Spielleitung.','warn');const da=tafel();if(da)return da.close();try{await zeichner()}catch(e){return meldung(e.message,'error')}return new(klasse())().render({force:true})}
  };
}
