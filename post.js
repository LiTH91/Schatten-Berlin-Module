// Nachrichten und Anrufe im Kommlink. Alles, was eine Figur betrifft, steht als Flagge an ihrem Benutzer:
//   faeden.<Kennung>={n:Name,b:Bild,m:{<id>:{v:'er'|'ich'|'sys',t,d,z,c,r,f,w,l,e,erst,alt}}}, ruf={id,k,r:'ein'|'aus',s,z}, gelesen={<Kennung>:Zeit}
// So gelten Foundrys eigene Rechte: Spieler ändern nur ihre Flaggen, der GM kann allen schreiben. Die Welt speichert mit, ein eigener Sender ist nicht nötig.
// Schreiben sich zwei Spieler, steht jede Hälfte beim Absender (Kennung u-<Benutzer>), gelesen werden beide zusammen.
// Wer kein Netz hat, bekommt nichts und schickt nichts: Solche Zeilen tragen w und warten, bis die Figur wieder Empfang hat. da=Zeit der letzten, die schon durch ist.
import {klage as sageFehler,klartext,eigeneTasten,rein} from './klartext.js';
import {gruppen} from './gruppen.js';
import {nummern} from './nummern.js';
import {standort} from './standort.js';
import {reaktionen} from './reaktionen.js';
import {aufraeumen} from './aufraeumen.js';
import {aendern,fassung,felder,markiert,markiere,kopierbar} from './aendern.js';
import {zeit,stelleUhr,folge} from './uhr.js';
import {proLauf} from './lauf.js';
const TEXT=1000, NAME=60, MAX=150, KLINGELN=25000, ALT=60000, LANGE=12*3600e3, ENG=820; // ENG: Unter dieser Breite steht die Liste oder der Verlauf da, nicht beides
const kennung=n=>'k'+[...n.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()].map(c=>/[a-z0-9]/.test(c)?c:'_'+c.codePointAt(0).toString(36)+'_').join('');
const RISS={abgerissen:'Die Verbindung ist abgerissen'}, SYS={ein:{...RISS,verpasst:'Verpasster Anruf',abgelehnt:'Anruf abgelehnt',beendet:'Anruf beendet'},aus:{...RISS,verpasst:'Anruf fehlgeschlagen',abgelehnt:'Anruf fehlgeschlagen',beendet:'Anruf beendet'}};

export function post(ID,{figur,farbe,oeffnen,netz,gehe,leitung,karte,ladeKarte,position,decke,eigene}){
  const gm=()=>game.user.isGM, zufall=()=>foundry.utils.randomID(8);
  const name=u=>figur(u)?.name??u.name, bildFigur=u=>u?figur(u)?.img:undefined, spieler=()=>game.users.filter(u=>!u.isGM);
  const bild=p=>{try{const u=p?new URL(p,document.baseURI):null;return u&&/^https?:$/.test(u.protocol)?u.href:''}catch{return''}};
  const tag=d=>{const t=new Date(d+'T12:00');return isNaN(t)?'':t.toLocaleDateString('de-DE',{day:'numeric',month:'long'})};
  const el=(d,art,klasse,text)=>{const e=d.createElement(art);if(klasse)e.className=klasse;if(text!=null)e.textContent=text;return e};
  const knopf=(d,klasse,text,tu)=>{const b=el(d,'button','sb-b '+klasse,text);b.type='button';b.addEventListener('click',tu);return b};
  const kachel=(d,n,b)=>{const k=el(d,'span','sb-kachel',[...(n||'?').trim()][0]?.toUpperCase()??'?'), u=bild(b);k.setAttribute('aria-hidden','true');if(u){const i=el(d,'img');i.alt='';i.addEventListener('error',()=>i.remove());i.src=u;k.append(i)}return k};
  const klage=e=>sageFehler(ID,e);

  const ORT=standort(ID,{el,knopf,karte,ladeKarte,eigene,gehe,oeffne:id=>waehle(id),leitung,decke,ich:()=>position(),name:()=>name(game.user),faden:()=>wahl,klage,geaendert:()=>{if(B){B.stand='';male()}}});
  /* ---------- Lesen ---------- */
  const flagge=(u,k)=>u.getFlag(ID,k)??{};
  const stumm=(u,z)=>!u.isGM&&!netz(u).da&&z>(+u.getFlag(ID,'da')||0);
  const zeilen=(f,ich,...U)=>folge(f?.m).filter(([,m])=>m?.v&&(typeof m.t==='string'||m.v==='sys')).map(([id,m])=>({m,id,wartet:!!m.w&&U.some(u=>stumm(u,+m.z||0))})).map(({m,id,wartet})=>({m,id,wartet,F:fassung(m,e=>m.v===ich||!stumm(game.user,e))})).map(({m,id,wartet,F})=>({id,rid:id,q:m,e:F.e,ez:m.alt?.length?F.e:0,w:!!m.w,wartet,z:+m.z||0,d:m.d??'',t:m.v==='sys'?m.r==='paar'?GR.paarzeile(m).t:(gm()&&m.r==='aus'?SYS.ein:SYS[m.r])?.[m.c]??'Anruf':F.t||(ORT.lies(m.l)?ORT.kurz(ORT.lies(m.l)):''),l:ORT.lies(m.l),nurOrt:!F.t,art:m.v==='sys'?'sys':m.v===ich?'ich':'er',neu:!wartet&&(m.v==='sys'?m.r==='paar'?GR.paarzeile(m).neu:m.f===(gm()?'g':'s'):m.v!==ich)}));
  const einmal=Z=>{const da=new Set();return Z.sort((a,b)=>a.z-b.z).filter(m=>{const neu=!da.has(m.id);da.add(m.id);return m.art!=='sys'||neu})};
  // Alle Verläufe aus der Sicht dieses Browsers, der jüngste zuerst. Im selben Durchlauf bekommen alle dieselbe Liste, darum verändert sie niemand.
  const faeden=proLauf(alleFaeden);
  function alleFaeden(){
    const L=[], ich=game.user, G=flagge(ich,'gelesen');
    const dazu=(id,u,k,n,b,zu,Z,o)=>{if(!Z.length)return;Z.sort((a,b)=>a.z-b.z);const g=+G[id]||0;L.push({id,u,k,n:String(n??'Unbekannt').slice(0,NAME),b,zu,Z,o,offen:Z.filter(m=>m.neu&&m.z>g).length,z:Z.at(-1).z})};
    if(gm()){for(const u of spieler())for(const[k,f]of Object.entries(flagge(u,'faeden')))if(f&&!k.startsWith('u-'))dazu(u.id+'_'+k,u,k,f.n,f.b,name(u),NR.von(u,k)?.ok===false?zeilen(f,'er',u).map(m=>({...m,neu:false})):zeilen(f,'er',u));
      // Was sich zwei Spieler schreiben, liest der GM nur mit: ohne Meldung und ohne Zähler
      const S=spieler();S.forEach((a,i)=>S.slice(i+1).forEach(b=>{
        const H=(x,y,art)=>zeilen(flagge(x,'faeden')['u-'+y.id],'',x,y).map(m=>({...m,id:/^r/.test(m.id)&&m.art==='sys'?m.id:x.id+m.id,art:m.art==='sys'?'sys':art,neu:false,wer:m.art==='sys'?'':name(x)}));
        dazu(`p_${a.id}_${b.id}`,a,'u-'+b.id,`${name(a)} und ${name(b)}`,'','',einmal([...H(a,b,'er'),...H(b,a,'ich')]),b);
      }))}
    else{
      const F=flagge(ich,'faeden');for(const[k,f]of Object.entries(F))if(f&&!k.startsWith('u-'))dazu(k,ich,k,GR.alias(k,f.n),f.b,'',zeilen(f,'ich',ich).filter(m=>m.art==='ich'||!m.wartet));
      for(const o of spieler())if(o.id!==ich.id){const k='u-'+o.id;dazu(k,ich,k,GR.alias(k,name(o)),bildFigur(o),'',einmal([...zeilen(F[k],'ich',ich),...zeilen(flagge(o,'faeden')['u-'+ich.id],'',ich,o).filter(m=>!m.wartet).map(m=>m.art==='sys'?m:({...m,art:'er',neu:true}))]),o)}
    }
    L.push(...GR.faeden());return L.sort((a,b)=>b.z-a.z);
  }
  const connections=a=>[...(a?.items??[])].filter(i=>i.type==='contact'&&i.name).map(i=>({n:i.name.slice(0,NAME),b:/^icons\/svg\/|\/compendium\//.test(i.img??'')?'':i.img??'',was:i.system?.type??'',einfluss:Number(i.system?.rating)||0,treue:Number(i.system?.loyalty)||0}));
  // Connections aus dem Bogen und Nummern, die der GM freigegeben hat
  const bekannte=u=>{const C=connections(figur(u)), K=new Set(C.map(c=>kennung(c.n)));return[...C,...NR.frei(u).filter(x=>!K.has(x.k)).map(x=>({n:x.n,b:'',was:x.was,einfluss:0,treue:0,nummer:true}))]};
  // Wen ein Spieler anschreiben kann, ohne dass es schon einen Verlauf gibt
  const kontakte=da=>[...bekannte(game.user).map(c=>({id:kennung(c.n),k:kennung(c.n),u:game.user,...c,n:GR.alias(kennung(c.n),c.n)})),...spieler().filter(o=>o.id!==game.user.id).map(o=>({id:'u-'+o.id,k:'u-'+o.id,u:game.user,n:GR.alias('u-'+o.id,name(o)),b:bildFigur(o),was:'Team',o}))].filter((c,i,A)=>!da.has(c.id)&&A.findIndex(x=>x.id===c.id)===i).map(c=>({...c,Z:[],offen:0,z:0,zu:''}));

  const RK=reaktionen(ID,{el,knopf,zeit,gm,flagge,netz,stumm,klage,warn:t=>{ui.notifications.warn(t)},geaendert:()=>{if(B){B.stand='';male()}}});
  // Unter welcher Kennung man in diesem Verlauf reagiert, und wie die anderen heißen
  // Hinter einem toten Kommcode oder einem, an den nie jemand geht, reagiert auch niemand
  const alsRk=(f,m)=>{const x=f.g||f.o?null:NR.von(f.u,f.k);if(!gm())return x?.tot&&x.weiss?null:'u-'+game.user.id;if(f.o||x?.ok===false)return null;if(!f.g)return'g';const a=GR.als(f);return a?GR.warDa(f,a,m.z)?a:null:GR.hatNsc(f)?'':null}, stimmtRk=async f=>{if(!gm())return;if(f.g)return GR.stimmtNsc(GR.als(f));const x=NR.stimmt(f.u,f.k);if(Object.keys(x).length)await f.u.update(x)}, werRk=f=>(w,u,m)=>f.g?GR.warDa(f,w,m.z)&&GR.nameVon(f,w):w==='g'?f.n:GR.alias(w,name(u));
  const AR=aufraeumen(ID,{flagge});
  /* ---------- Schreiben ---------- */
  const pfad=(k,r)=>`flags.${ID}.faeden.${k}.${r}`, kopf=(k,n,b)=>({[pfad(k,'n')]:n,...b==null?{}:{[pfad(k,'b')]:b}});
  const wirklich=(u,k,n)=>flagge(u,'faeden')[k]?.n??(k.startsWith('u-')?name(game.users.get(k.slice(2))):bekannte(u).find(c=>kennung(c.n)===k)?.n??n);
  const tot=(u,k)=>!gm()&&!!NR.von(u,k)?.tot&&(NR.merkeTot(k),ui.notifications.warn('Kein Anschluss unter diesem Kommcode.'),true); // erst beim Versuch merkt es der Spieler
  async function schreibe(f,t,als,l=null){
    if(f.g)return GR.sende(f,t.trim().slice(0,TEXT),als,l);const{u,k,b,o}=f, n=gm()?f.n:wirklich(u,k,f.n);
    t=t.trim().slice(0,TEXT);if(!t&&!l||tot(u,k))return false;const z=Math.max(zeit(),1+Math.max(0,...(f.Z??zeilen(flagge(u,'faeden')[k])).map(m=>m.z))); // Neues steht immer unten, auch wenn die Uhren zweier Rechner etwas auseinandergehen
    await u.update({...kopf(k,n,b),...NR.stimmt(u,k),[pfad(k,'m.'+zufall())]:{v:gm()?'er':'ich',t,...l?{l}:{},d:game.settings.get(ID,'datum'),z,...netz(u).da&&(!o||netz(o).da)?{}:{w:1}}});
    const M=folge(flagge(u,'faeden')[k]?.m).sort((a,b)=>a[1].z-b[1].z); // sehr lange Verläufe verlieren vorn, was am ältesten ist
    for(const[id]of M.slice(0,Math.max(0,M.length-MAX)))await u.unsetFlag(ID,`faeden.${k}.m.${id}`);
    return true;
  }
  // Ändert eine eigene Nachricht. Es zählt, was jetzt gilt: Inzwischen kann sie gelöscht oder zugestellt sein.
  async function aendere(fid,id,t,A){
    const f=faeden().find(f=>f.id===fid), m=f?.Z.find(m=>m.id===id&&m.art==='ich');if(!m||!darfAendern(f,m))throw klartext('Diese Nachricht lässt sich nicht mehr bearbeiten.');
    t=t.trim().slice(0,TEXT);if(!t&&!m.l){ui.notifications.warn('Die Nachricht ist leer.');return false}if(t===m.q.t)return true;
    // Bei zwei GMs kann der andere schneller gewesen sein. Beim zweiten Speichern gilt dann, was hier steht
    if(m.q.t!==A.von){A.von=m.q.t;ui.notifications.warn(`Inzwischen geändert zu: „${rein(m.q.t)}“. Speichere noch einmal, wenn dein Text gelten soll.`);return false}
    if(!gm()&&!m.wartet&&!netz(game.user).da){ui.notifications.warn('Du hast hier kein Netz.');return false}if(!f.g&&!f.o&&tot(f.u,f.k))return false;
    if(f.g)await GR.aendere(f,m,t);else{const an=f.o??(gm()?f.u:null), N=felder(m.q,t,Math.max(zeit(),1+(+m.q.e||0)),m.wartet,!!an&&!netz(an).da);await f.u.update(Object.fromEntries(Object.entries(N).map(([k,x])=>[pfad(f.k,`m.${id}.${k}`),x])))}
    return true;
  }
  const darfAendern=(f,m)=>{if(m.art!=='ich'||gm()&&f.o)return false;if(f.g)return f.drin&&(!gm()||GR.istDa(f,m.a));const x=f.o?null:NR.von(f.u,f.k);return gm()||!(x?.tot&&x.weiss)};
  // Was unter einer geänderten Nachricht steht. Wer den Text noch nicht hat und wie er zuerst lautete, erfährt nur die Leitung
  function bearbeitet(f,m){
    if(!m.e||m.art==='sys')return'';if(!gm()||!leitung())return'bearbeitet';const vomSpieler=f.o||(f.g?m.a?.startsWith('u-'):m.art==='er');
    const ohne=f.g?GR.ohneStand(f,m):f.o?[]:m.art==='ich'&&stumm(f.u,m.e)?[name(f.u)]:[];
    return'bearbeitet'+(ohne.length?`, noch nicht bei ${new Intl.ListFormat('de').format(ohne)} angekommen`:'')+(vomSpieler&&typeof m.q.erst==='string'?`, zuerst: „${m.q.erst.slice(0,TEXT)}“`:'');
  }
  const zuLang=a=>a.addEventListener('paste',e=>{const n=e.clipboardData?.getData('text').length??0;if(a.value.length-(a.selectionEnd-a.selectionStart)+n>TEXT)ui.notifications.warn(`Eine Nachricht fasst ${TEXT} Zeichen. Der Rest ist abgeschnitten.`)});
  const AE=aendern({el,knopf,klage,TEXT,zuLang,warn:t=>{ui.notifications.warn(t)},speichere:aendere,geaendert:()=>{if(B){B.stand='';male()}}});
  const lese=f=>{const z=Math.max(0,...f.Z.filter(m=>m.neu).map(m=>m.zn??m.z));if(f.offen)game.user.update({[`flags.${ID}.gelesen.${f.id}`]:z}).catch(e=>console.error(ID,e))};

  /* ---------- Anrufe ---------- */
  const lebt=r=>!!r?.id&&(r.s==='klingelt'?zeit()-r.z<ALT:r.s==='an'&&zeit()-r.z<LANGE);
  async function rufe(f){
    if(f.g||f.o)return GR.rufe(f);const{u,k,b}=f, n=gm()?f.n:wirklich(u,k,f.n);if(!gm()&&GR.imAnruf()){ui.notifications.warn('Du bist schon in einem Anruf.');return false}
    const r=flagge(u,'ruf');if(lebt(r)){ui.notifications.warn(gm()?`${rein(name(u))} ist schon in einem Anruf.`:'Du bist schon in einem Anruf.');return false}
    if(!gm()&&!netz(u).da){ui.notifications.warn('Du hast hier kein Netz.');return false}
    if(tot(u,k))return false;const neu={id:zufall(),k,r:gm()?'ein':'aus',s:'klingelt',z:zeit(),nein:0};
    if(gm()&&!netz(u).da){await u.update({...kopf(k,n,b),...NR.stimmt(u,k),...vermerk(neu,'verpasst',true)});ui.notifications.info(`${rein(name(u))} hat kein Netz und sieht den Anruf als verpasst, sobald wieder Empfang da ist.`);return true}
    if(gm()&&u.active===false){await u.update({...kopf(k,n,b),...NR.stimmt(u,k),...vermerk(neu,'verpasst')});ui.notifications.info(`${rein(name(u))} ist nicht da und sieht den Anruf später als verpasst.`);return true}
    await u.update({...kopf(k,n,b),...NR.stimmt(u,k),[`flags.${ID}.ruf`]:neu});return true;
  }
  // Die Zeile im Verlauf trägt die Kennung des Anrufs: Reagieren zwei zugleich, entsteht trotzdem nur eine
  const vermerk=(r,c,w)=>({[pfad(r.k,'m.r'+r.id)]:{v:'sys',c,r:r.r,f:c==='verpasst'?(r.r==='ein'?'s':'g'):'',d:game.settings.get(ID,'datum'),z:zeit(),...w?{w:1}:{}}});
  async function stelle(u,id,s){
    const r=flagge(u,'ruf');if(r.id!==id||!['klingelt','an'].includes(r.s)||r.s===s)return;if(s==='an'&&!gm()&&GR.imAnruf()){ui.notifications.warn('Du bist schon in einem Anruf. Leg erst auf.');return}
    // Geht der GM nicht ran, klingelt es beim Spieler bis zum Ende weiter. Sonst verriete die Dauer, dass jemand nicht wollte.
    if(gm()&&r.r==='aus'&&s==='abgelehnt')return u.update({[`flags.${ID}.ruf.nein`]:1});if(s==='verpasst'&&r.nein)return u.update({[`flags.${ID}.ruf.s`]:s,...vermerk(r,'abgelehnt')});
    await u.update({[`flags.${ID}.ruf.s`]:s,...s==='an'?NR.stimmt(u,r.k):flagge(u,'faeden')[r.k]?vermerk(r,s):{}}); // hat der GM den Verlauf inzwischen gelöscht, entsteht er dafür nicht neu
  }

  /* ---------- Meldungen über Foundry, auch bei geschlossener Karte ---------- */
  let ac=null, takt=null;const uhren=new Map(), karten=new Map();let geklickt=['',0]; // Ein Doppelklick auf „Annehmen“ soll nicht gleich wieder auflegen
  let zettel=null, zettelUhr=0;
  function ton(lang){
    try{if(!game.settings.get(ID,'ton'))return;ac??=new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{});
      let laut=.5;try{laut=game.settings.get('core','globalInterfaceVolume')??.5}catch{}
      for(const[t,f]of lang?[[0,880],[.16,1175],[.32,880],[.48,1175]]:[[0,1175],[.12,1568]]){const o=ac.createOscillator(),g=ac.createGain(),z=ac.currentTime+t;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.16*laut+.0001,z);g.gain.exponentialRampToValueAtTime(.0001,z+.14);o.connect(g).connect(ac.destination);o.start(z);o.stop(z+.15)}
    }catch(e){console.warn(ID,e)}
  }
  function ecke(){
    let E=document.getElementById('sb-meldung');if(!E){E=el(document,'div');E.id='sb-meldung';eigeneTasten(E);E.setAttribute('role','status');document.body.append(E)}
    const s=document.getElementById('sidebar')?.getBoundingClientRect(), r=s&&s.width&&s.left>innerWidth/2?innerWidth-s.left+12:12;E.style.right=(innerWidth-r<340?12:r)+'px';E.style.setProperty('--sb-akz',farbe());platz(E);return E;
  }
  function platz(E=document.getElementById('sb-meldung')){
    if(!E)return;const o=B&&B.E.ownerDocument===document?!B.E.hidden&&B.fk.offsetParent?B.fk:B.app.element.querySelector('.window-header'):null, k=o?.getBoundingClientRect(), b=E.getBoundingClientRect(), trifft=k&&k.width&&k.right>b.left&&k.left<b.right&&k.bottom>84&&k.top<84+Math.max(b.height,90);
    E.style.top=trifft?Math.min(k.bottom+8,Math.max(84,innerHeight-Math.max(b.height,90)-12))+'px':'';
  }
  const leerEcke=()=>{const E=document.getElementById('sb-meldung');if(E&&!E.children.length)E.remove()};
  const zettelWeg=()=>{clearTimeout(zettelUhr);zettel?.remove();zettel=null;leerEcke()};
  // Beim GM steht vorn, wer schreibt, also die Figur, und dahinter, an welchen seiner Absender
  function melde(f,text){
    const zu=gm()&&!leitung(), von=f?.zu||f?.n||'Nachrichten', klein=f?.zu&&!zu&&!f.seite?`an ${f.n}`:'';if((zu||f?.g&&gm()&&!leitung())&&f)text=f.seite?'Neuer Kommcode':'Neue Nachricht'; // in „Spiel“ schauen beim GM vielleicht alle zu
    zettelWeg();const d=document, b=zettel=knopf(d,'sb-zettel','',()=>{zettelWeg();zeige(f?.seite?null:f?.id,f?.seite)}), t=el(d,'span');t.append(el(d,'b','',von),...klein?[el(d,'small','',klein)]:[],el(d,'span','sb-text',text));b.append(f?.g?GR.zeichen(d):kachel(d,von,f?.zu?bildFigur(f.u):f?.b),t);
    if(!gm()&&!game.settings.get(ID,'spieler'))b.classList.add('sb-ganz');ecke().append(b);const warte=()=>{clearTimeout(zettelUhr);zettelUhr=setTimeout(zettelWeg,9000)};b.addEventListener('pointerenter',()=>clearTimeout(zettelUhr));b.addEventListener('pointerleave',warte);warte();
  }
  function anrufe(L){
    const da=new Set();let laeutet=false;
    for(const u of gm()?spieler():[game.user]){
      const r=flagge(u,'ruf');if(!lebt(r)||gm()&&r.s==='klingelt'&&r.r==='aus'&&(r.nein||NR.von(u,r.k)?.ok===false))continue;da.add(u.id);
      const fuerMich=r.s==='klingelt'&&(r.r==='ein')!==gm();laeutet||=fuerMich;
      const rauscht=r.s==='an'&&netz(u).r>0?', es rauscht':'', weg=gm()&&r.s==='an'&&u.active===false, alt=karten.get(u.id), stand=r.id+r.s+rauscht+weg;if(alt?.stand===stand)continue;
      alt?.e.remove();clearTimeout(uhren.get(u.id));
      const f=flagge(u,'faeden')[r.k]??{}, n=u===game.user?GR.alias(r.k,String(f.n??'Unbekannt').slice(0,NAME)):String(f.n??'Unbekannt').slice(0,NAME), wer=name(u), d=document, e=el(d,'div','sb-ruf'+(fuerMich?' sb-laeutet':'')), o=el(d,'div','sb-wer'), t=el(d,'div'), tu=s=>()=>{const eben=geklickt[0]===r.id&&Date.now()-geklickt[1]<500;geklickt=[r.id,Date.now()];if(!eben)stelle(u,r.id,s).catch(klage)};
      const[a,b]=r.s==='an'?[n,(gm()?`im Gespräch mit ${wer}`:'im Gespräch')+rauscht]:gm()?(r.r==='aus'?[wer,`ruft ${n} an`]:[n,`klingelt bei ${wer}`]):[n,r.r==='ein'?'ruft an':'es klingelt'];
      t.append(el(d,'b','',a),el(d,'span','',b));o.append(gm()&&r.r==='aus'&&r.s!=='an'?kachel(d,wer,bildFigur(u)):kachel(d,n,f.b),t);e.append(o);
      const w=el(d,'div','sb-wahl2');w.append(...fuerMich?[knopf(d,'sb-ja','Annehmen',tu('an')),knopf(d,'sb-nein',gm()?'Nicht rangehen':'Ablehnen',tu('abgelehnt'))]:[knopf(d,'sb-nein','Auflegen',tu(r.s==='an'?'beendet':'verpasst'))]);e.append(w);
      ecke().prepend(e);karten.set(u.id,{e,stand});
      // Geht niemand ran, legt der Browser des Spielers auf. Ist der weg, übernimmt etwas später der GM.
      if(r.s==='klingelt')uhren.set(u.id,setTimeout(()=>{stelle(u,r.id,'verpasst').catch(x=>console.error(ID,x))},KLINGELN+(gm()?5000:0)));
      // Hat der Spieler das Spiel verlassen, endet auch das Gespräch. Neu laden darf er zwischendurch.
      else if(weg&&game.users.activeGM===game.user)uhren.set(u.id,setTimeout(()=>{if(u.active===false)stelle(u,r.id,'beendet').catch(x=>console.error(ID,x))},15000));
    }
    for(const[id,k]of karten)if(!da.has(id)){k.e.remove();clearTimeout(uhren.get(id));karten.delete(id);uhren.delete(id)}
    if(GR.zeige(L))laeutet=true;
    if(laeutet&&!takt){ton(true);takt=setInterval(()=>ton(true),2000)}else if(!laeutet&&takt){clearInterval(takt);takt=null}
    leerEcke();
  }

  /* ---------- Neues bemerken ---------- */
  const bekannt=new Set(), merke=(f,m)=>f.id+'/'+m.id+(m.wartet?'~':'')+(m.laeuft?'~':'');let wartet=false, bereit=false, durch=0;
  // Reißt das Netz ab, endet ein laufender Anruf. Ist es da, gilt alles bis jetzt als angekommen und bleibt auch im nächsten Funkloch lesbar.
  function netzfolgen(L){
    if(gm())return;const u=game.user;
    if(!netz(u).da){const r=flagge(u,'ruf');if(lebt(r))stelle(u,r.id,r.s==='an'?'abgerissen':'verpasst').catch(e=>console.error(ID,e));return}
    const z=Math.max(0,...L.flatMap(f=>[...f.Z.filter(m=>m.w&&!m.wartet).map(m=>m.z),...f.Z.map(m=>m.ez??0),RK.neueste(f.Z,werRk(f))]));if(z>Math.max(durch,+u.getFlag(ID,'da')||0)){durch=z;u.update({[`flags.${ID}.da`]:z}).catch(e=>console.error(ID,e))}
  }
  const sichtbar=()=>!!B&&!B.E.hidden&&B.app.element?.isConnected&&!B.app.minimized;
  function sieh(){
    wartet=false;if(!bereit)return;const L=faeden();anrufe(L);netzfolgen(L);GR.zustellen(L);anfragen();let frisch=null;
    for(const f of L){let n=null;for(const m of f.Z){const s=merke(f,m);if(bekannt.has(s))continue;bekannt.add(s);if(m.neu)n=m}
      if(!n||!f.offen||f.still)continue;if(gesehen(f))continue;if(!frisch||n.z>frisch.m.z)frisch={f,m:n}}
    if(frisch){melde(frisch.f,frisch.f.g&&frisch.m.wer?`${frisch.m.wer}: ${frisch.m.t}`:frisch.m.t);if(frisch.m.art!=='sys')ton(false)}
    male(L);
  }
  const bald=()=>{if(!wartet){wartet=true;queueMicrotask(sieh)}};

  const GR=gruppen(ID,{ORT,zeit,gm,name,bildFigur,spieler,netz,figur,connections:()=>bekannte(game.user),kennung,flagge,stumm,el,knopf,kachel,ecke,ton,klage,leitung,rueck:d=>rueck(d),bald:()=>bald(),platz:()=>platz(),stimmt:(u,k)=>NR.stimmt(u,k),besetzt:()=>(r=>lebt(r)&&(r.s==='an'||r.r==='aus'))(flagge(game.user,'ruf')),vorschlaege:()=>vorschlaege(),bekannte:u=>bekannte(u),NAME,TEXT});
  const zweimal=(b,fn,frage)=>{if(b.dataset.sicher)return Date.now()-b.dataset.sicher>400?fn():undefined;const t=b.textContent;b.dataset.sicher=Date.now();b.textContent=frage;setTimeout(()=>{delete b.dataset.sicher;b.textContent=t},3500)};
  const NR=nummern(ID,{zeit,gm,name,spieler,kennung,flagge,el,knopf,zweimal,klage,NAME,imBogen:(u,k)=>connections(figur(u)).some(c=>kennung(c.n)===k),vorhanden:k=>connections(figur(game.user)).some(c=>kennung(c.n)===k)||!!flagge(game.user,'faeden')[k]?.n,gelesen:x=>game.user.update({[`flags.${ID}.gelesen.${x.u.id}_${x.k}`]:zeit()})});
  // Neue Nummern beim GM melden
  const gemeldet=new Set();
  function anfragen(erst){
    if(!gm())return;const neu=NR.offene().filter(x=>{const s=x.u.id+x.k+x.z;if(gemeldet.has(s))return false;gemeldet.add(s);return true});if(!neu.length)return;const x=neu[0];
    melde({n:'Kontakte',zu:name(x.u),u:x.u,b:'',seite:'kontakte'},neu.length>1?`${neu.length} neue Kommcodes`:`hat „${x.n}“ als Kommcode gespeichert`);if(!erst)ton(false);
  }

  /* ---------- Ansicht im Kommlink ---------- */
  const WARTE=20000; // so lange wartet das Senden auf die Bestätigung des Servers
  let B=null, wahl=null, liste='', sicht='liste', direkt=false, mitgl=false;const entwurf=new Map();let ausgang=Promise.resolve(), neuEntwurf=null; // ausgang: Nachrichten gehen in der Reihenfolge raus, in der sie abgeschickt wurden
  const istEng=()=>B.E.clientWidth<ENG&&B.app.element?.dataset.ui!=='hermes_ikon'; // die Bögen des Hermes stehen über dem Verlauf und passen immer daneben
  const imVerlauf=()=>!B.eng||sicht==='verlauf';
  // Gesehen ist eine Nachricht erst, wenn der Verlauf unten steht, der Browser-Tab vorn ist und kein anderes Fenster darüber liegt
  const frei=()=>{const d=B.E.ownerDocument, r=B.verlauf.getBoundingClientRect();return!d.hidden&&[.5,.96].every(h=>d.elementFromPoint(r.left+r.width/2,r.top+r.height*h)?.closest('#sb-meldung,#'+B.app.element.id))};
  const gesehen=f=>wahl===f.id&&sichtbar()&&imVerlauf()&&(B.fuer!==f.id||B.unten!==false)&&frei();
  const nachsehen=()=>{if(B&&!B.E.hidden&&faeden().some(f=>f.id===wahl&&f.offen))male()};
  const anrufen=d=>{const b=knopf(d,'sb-anruf','',()=>rufe(suche()).catch(klage));b.innerHTML='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M10 5h7l4 10-5 4c2 5 5 8 9 10l4-5 10 4v7c0 3-2 5-5 5C18 40 5 26 5 10c0-3 2-5 5-5z"/></svg><span>Anrufen</span>';b.setAttribute('aria-label','Anrufen');return b};
  const rueck=d=>{const b=knopf(d,'sb-rueck','',raus);b.innerHTML='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M27 8L13 22l14 14"/></svg>';b.title='Alle Nachrichten';b.setAttribute('aria-label','Alle Nachrichten');return b};
  const suche=(L=faeden())=>L.find(f=>f.id===wahl)??(gm()?null:kontakte(new Set(L.map(f=>f.id))).find(f=>f.id===wahl))??null;
  const FORM=`<div class="sb-liste"></div><section class="sb-faden"><header class="sb-fk"></header><div class="sb-verlauf" tabindex="0"></div><div class="sb-mitgl" hidden></div><div class="sb-alszeile" hidden></div><form class="sb-antwort"><div class="sb-ortfeld"></div><textarea rows="1" maxlength="${TEXT}" aria-label="Nachricht" placeholder="Nachricht schreiben"></textarea><button type="submit" class="sb-b sb-sende">Senden</button></form></section>
<form class="sb-neu" hidden><div class="sb-neukopf"><h3>Neue Nachricht oder Anruf</h3></div><label>Als<input name="als" maxlength="${NAME}" list="sb-absender" autocomplete="off" placeholder="zum Beispiel Herr Schmidt"></label><datalist id="sb-absender"></datalist><p class="sb-schonda" hidden></p><div class="sb-bildwahl"><span class="sb-probe"></span><button type="button" class="sb-b" data-tu="bild">Bild wählen</button><button type="button" class="sb-b" data-tu="ohne" hidden>Bild entfernen</button></div><div class="sb-logos" role="group" aria-label="Logos" hidden></div><fieldset><legend>An</legend><div class="sb-an"></div></fieldset><label>Nachricht<textarea name="text" rows="4" maxlength="${TEXT}"></textarea></label><div class="sb-ortfeld"></div><div class="sb-wahl2"><button type="submit" class="sb-b sb-sende">Nachricht senden</button><button type="button" class="sb-b sb-ja" data-tu="ruf">Klingeln lassen</button></div></form><form class="sb-neu sb-gneu" hidden></form><p class="sb-leer" hidden></p>`;
  function waehle(id){
    direkt=!B||B.E.hidden;const vonListe=B?.liste.contains(B.E.ownerDocument.activeElement);if(B&&wahl)entwurf.set(wahl,B.feld.value);if(id!==wahl){mitgl=false;GR.verlasse(wahl)}ORT.wechsel(wahl,id);wahl=id;sicht='verlauf';if(B){B.feld.value=entwurf.get(id)??'';B.stand=B.fuer=''}male();if(!B)return; // auch derselbe Verlauf springt nach unten zum Neuesten
    if(!B.E.hidden)hoch();if(B.eng&&vonListe)B.E.querySelector(wahl==='neu'||wahl==='gneu'?'.sb-neu:not([hidden]) .sb-rueck':'.sb-fk .sb-rueck')?.focus({preventScroll:true}); // der angeklickte Eintrag ist weg, die Tastatur macht oben weiter
  }
  // Im schmalen Fenster vom Verlauf zurück zur Liste. false heißt: Die Leiste geht eine App zurück, auch wenn der Verlauf gleich von dort geöffnet wurde.
  function raus(leiste){if(B&&!B.E.hidden&&mitgl&&(!B.eng||sicht==='verlauf')){mitgl=false;B.stand='';male();B.fk.querySelector('[aria-pressed]')?.focus();return true}if(!B||B.E.hidden||!B.eng||sicht!=='verlauf'||leiste===true&&direkt)return false;sicht='liste';male();[...B.liste.children].find(b=>b.dataset.id===wahl)?.focus();return true}
  const hoch=()=>{const t=B.feld;t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight+2)+'px'};
  function male(L){malen(L??faeden());platz()}
  const rgelesen=new Map(); // bis wann Reaktionen hier schon gesehen sind, solange die Flagge noch unterwegs ist
  function malen(L){
    if(!B)return;L=L.map(f=>({...f}));const n=L.reduce((s,f)=>s+f.offen,0);B.zahl.textContent=n>99?'99+':n;B.zahl.hidden=!n;B.knopf.setAttribute('aria-label',n?`Nachrichten, ${n} neu`:'Nachrichten');
    if(B.E.hidden)return;const eng=istEng();if(eng!==B.eng){B.eng=eng;B.E.toggleAttribute('data-eng',eng)}B.E.dataset.sicht=sicht;const d=B.E.ownerDocument, da=new Set(L.map(f=>f.id)), A=gm()?L:[...L,...kontakte(da)];
    if(wahl!=='neu'&&wahl!=='gneu'&&!A.some(f=>f.id===wahl)){const alt=wahl, tippt=d.activeElement===B.feld;if(alt)entwurf.set(alt,B.feld.value);wahl=L[0]?.id??(gm()?'neu':A[0]?.id??null);B.feld.value=entwurf.get(wahl)??'';B.stand=B.fuer='';if(tippt)B.verlauf.focus({preventScroll:true});if(eng)B.E.dataset.sicht=sicht='liste'} // der Verlauf ist weg: Was dafür getippt war, darf nicht an den nächsten gehen
    const RG=flagge(game.user,'reaktgelesen');for(const f of A){const z=f.o?0:RK.neueste(f.Z,werRk(f));f.rneu=z>Math.max(+RG[f.id]||0,rgelesen.get(f.id)??0)?z:0}
    const f=A.find(f=>f.id===wahl);if(f?.rneu&&gesehen(f)){rgelesen.set(f.id,f.rneu);game.user.update({[`flags.${ID}.reaktgelesen.${f.id}`]:f.rneu}).catch(e=>console.error(ID,e));f.rneu=0}B.neu.hidden=wahl!=='neu';B.faden.hidden=!f;if(f?.offen&&gesehen(f)){lese(f);f.offen=0}
    const s=JSON.stringify([wahl,eng,A.map(f=>[f.id,f.n,f.b,f.zu,f.offen,!!f.rneu,f.Z.at(-1)?.t,f.Z.at(-1)?.wer,f.was,leitung(),f.g&&GR.kurz(f)])]);
    if(s!==liste){liste=s;const oben=B.liste.scrollTop, fokus=B.liste.contains(d.activeElement)?d.activeElement.dataset.id:null;
      B.liste.replaceChildren(...gm()?[Object.assign(knopf(d,'sb-neuknopf','Neu',()=>waehle('neu')),{ariaPressed:String(!eng&&wahl==='neu')})]:[],Object.assign(knopf(d,'sb-neuknopf','Neue Gruppe',()=>waehle('gneu')),{ariaPressed:String(!eng&&wahl==='gneu')}),...A.map(f=>{
        const b=knopf(d,'sb-eintrag','',()=>waehle(f.id)), t=el(d,'span'), l=f.Z.at(-1);b.dataset.id=f.id;b.setAttribute('aria-pressed',String(!eng&&f.id===wahl));t.append(el(d,'b','',f.n),el(d,'small','',f.g?gm()&&!leitung()?GR.kurz(f):(l.art!=='sys'?(l.wer||'Du')+': ':'')+l.t:f.zu?'an '+f.zu:gm()?'zum Mitlesen':l?.t??f.was??''));b.title=f.n;b.append(f.g?GR.zeichen(d):kachel(d,f.n,f.b),t,...f.offen?[el(d,'span','sb-zahl',f.offen)]:f.rneu?[Object.assign(el(d,'span','sb-rpunkt'),{title:'Neue Reaktion',role:'img',ariaLabel:'Neue Reaktion'})]:[]);return b}));
      B.liste.scrollTop=oben;if(fokus)[...B.liste.children].find(b=>b.dataset.id===fokus)?.focus()}
    B.leer.hidden=!!f||wahl==='neu'||wahl==='gneu';B.gneu.hidden=wahl!=='gneu';B.leer.textContent='Noch keine Nachrichten. Trag im Bogen Connections ein, dann kannst du ihnen hier schreiben.';
    if(wahl==='neu'){ORT.male(d,B.neuort);return absender()}if(wahl==='gneu'){if(gm())absender();return GR.form(d,B.gneu,waehle)}if(!f)return;ORT.male(d,B.ort);
    const k=JSON.stringify([f.id,f.n,f.b,f.zu,f.Z.map(m=>[merke(f,m),m.t,m.e,bearbeitet(f,m)]),AE.stand(),netz(f.u).da,leitung(),mitgl,(x=>x&&[x.ok,x.tot,x.weiss,GR.notiz('wer',f.u.id+'_'+f.k)])(f.g||f.o?null:NR.von(f.u,f.k)),f.ruf,f.still,f.g&&[GR.als(f),GR.unter(f),[...f.g.M.values()].map(m=>[m.id,m.s]),f.g.chef,spieler().map(u=>[u.id,name(u)]),bekannte(game.user).map(c=>c.n)],flagge(gm()?f.u:game.user,'namen'),RK.stand(f.Z,werRk(f))]);if(k===B.stand)return;const anders=B.fuer!==f.id;B.stand=k;B.fuer=f.id;
    const neu=()=>{if(B){B.stand='';male()}}, dabei=!f.g||f.drin;mitgl&&=!!f.g&&dabei;const num=f.g||f.o?null:NR.von(f.u,f.k), rufen=f.g?GR.kopf(d,f,mitgl,()=>{mitgl=!mitgl;neu()}):gm()&&f.o||!gm()&&num?.tot&&num.weiss?[]:[anrufen(d)];
    if(gm()){const w=knopf(d,'','Löschen',()=>{if(w.dataset.sicher){if(Date.now()-w.dataset.sicher<500)return;if(f.g)return GR.loesche(f.id).catch(klage);f.u.unsetFlag(ID,'faeden.'+f.k).then(()=>f.o?.unsetFlag(ID,'faeden.u-'+f.u.id)).catch(klage);return}w.dataset.sicher=Date.now();w.textContent='Wirklich löschen?';setTimeout(()=>{delete w.dataset.sicher;w.textContent='Löschen'},3000)});rufen.push(w)}
    const t=el(d,'div');const echt=f.g||gm()?'':f.o?name(f.o):wirklich(f.u,f.k,f.n), genannt=gm()&&leitung()&&!f.g&&!f.o?GR.vonGM(f.u,f.k):'';t.append(el(d,'b','',f.n),...echt?[GR.stift(d,'post',f.k,echt,neu)]:[],...f.g?[el(d,'small','',GR.unter(f))]:echt&&echt!==f.n?[el(d,'small','','eingetragen als '+echt)]:[],...f.g?[]:f.zu||gm()?[el(d,'small','',f.zu?'an '+f.zu+(netz(f.u).da?'':', gerade ohne Netz')+(genannt?`, dort „${genannt}“`:''):'Nur zum Mitlesen')]:[]);const wer=gm()&&leitung()&&num?GR.notiz('wer',f.u.id+'_'+f.k):'';if(wer)t.append(el(d,'small','','Wirklich: '+wer));if(num?.tot&&(gm()?leitung():num.weiss))t.append(el(d,'small','',gm()?'Kommcode ist tot':'Kein Anschluss unter diesem Kommcode'));else if(gm()&&leitung()&&num?.ok===false)t.append(el(d,'small','','Geht nie ran, Neues wird dir nicht gemeldet'));const nf=echt&&GR.namensfeld(d,'post',f.k,echt,neu);if(nf)t.append(nf);const alsWer=f.g&&gm()?GR.als(f):null;B.antwort.hidden=gm()&&!!f.o||!gm()&&!!num?.tot&&num.weiss||mitgl||!dabei||!!f.g&&gm()&&!alsWer;const frage=gm()&&leitung()&&num?.ok===null;B.alszeile.hidden=!(f.g&&gm())&&!frage||mitgl;GR.mitFokus(d,B.alszeile,()=>B.alszeile.replaceChildren(...f.g&&gm()?GR.gmZeile(d,f,neu,()=>{mitgl=true;neu()}):frage?[(z=>{z.append(el(d,'span','','Neuer Kommcode'+(num.was?`, ${num.was}`:'')),...NR.knoepfe(d,num));return z})(el(d,'div','sb-als'))]:[]));ORT.male(d,B.ort);B.verlauf.hidden=mitgl;B.mitgl.hidden=!mitgl;if(mitgl){const o=anders?0:B.mitgl.scrollTop;GR.mitglieder(d,B.mitgl,f,neu);B.mitgl.scrollTop=o}GR.mitFokus(d,B.fk,()=>B.fk.replaceChildren(rueck(d),f.g?GR.zeichen(d):kachel(d,f.n,f.b),t,...rufen));B.feld.placeholder=!gm()&&!netz(f.u).da?'Kein Netz. Geht raus, sobald du wieder Empfang hast.':f.g?gm()?`Als ${alsWer&&f.g.M.get(alsWer).n} an die Gruppe`:'Nachricht an alle':gm()?`Als ${f.n} an ${f.zu}`:'Nachricht schreiben';B.fk.querySelector('b').title=f.n;
    const V=B.verlauf, unten=anders||V.scrollHeight-V.scrollTop-V.clientHeight<60||f.Z.at(-1)?.art==='ich'&&f.Z.at(-1).id!==B.letzte, oben=V.scrollTop;let tagAlt='';B.letzte=f.Z.at(-1)?.id;
    kopierbar(V.ownerDocument.defaultView);RK.merke(V);const M=markiert(V), schrieb=AE.merke(V);V.replaceChildren(...f.Z.flatMap(m=>{const T=[];if(m.d&&m.d!==tagAlt){tagAlt=m.d;const p=el(d,'p','sb-tag',tag(m.d));p.dataset.zeile='tag '+m.id;T.push(p)}const darf=darfAendern(f,m), auf=darf&&AE.offen(f,m), p=el(d,'p','sb-n sb-'+m.art+(auf?' sb-offen':''),auf||m.l&&m.nurOrt?'':m.t);p.dataset.zeile=m.id;if(auf)p.append(AE.feld());if(m.l)p.append(ORT.imVerlauf(d,m.l,m.wer||(m.art==='ich'?'Dir':f.n)));if(!m.wer&&m.art!=='sys')p.dataset.wer=m.art==='ich'?gm()?f.n:'Du':f.zu||f.n;if(m.wer)p.prepend(el(d,'small','sb-werda',m.wer));if(m.wartet&&!m.laeuft)p.append(el(d,'small','sb-werda','wartet auf Netz'));if(m.spaet)p.append(el(d,'small','sb-werda',m.art==='ich'?'vorhin ohne Netz geschrieben':'verspätet zugestellt'));if(m.e&&!auf)p.append(el(d,'small','sb-werda',bearbeitet(f,m)));T.push(p);if(darf&&!auf)AE.stift(d,p,f,m);if(m.art!=='sys'&&!m.wartet)T.push(...RK.male(d,p,m,auf||f.g&&!f.drin?null:alsRk(f,m),werRk(f),()=>stimmtRk(f)));return T}));V.scrollTop=unten?V.scrollHeight:oben;B.unten=unten;markiere(V,M);RK.fokus(V);AE.fokus(V,schrieb);
  }
  // Neue Nachricht des GM: Vorschläge aus Verläufen, Connections der Figuren und Akteuren
  let bildJetzt='', vonHand=false;
  function vorschlaege(){const M=new Map(), dazu=(n,b)=>{n=n?.trim().slice(0,NAME);if(!n)return;const k=kennung(n);if(!M.get(k)?.b)M.set(k,{n:M.get(k)?.n??n,b:b??''})};for(const f of faeden())dazu(f.n,f.b);for(const u of spieler())for(const c of connections(figur(u)))dazu(c.n,c.b);for(const a of game.actors)if(!spieler().some(u=>u.character===a))dazu(a.name,'');return M} // Akteure nur mit Namen: ihr Bild kann verraten, wer es wirklich ist
  function schonDa(){
    const p=B.neu.querySelector('.sb-schonda'), n=B.neu.elements.als.value.trim().replace(/\s+/g,' '), k=kennung(n), U=n?[...B.an.querySelectorAll(':checked')].map(i=>game.users.get(i.value)).filter(u=>u&&flagge(u,'faeden')[k]?.n):[];p.hidden=!U.length;if(!U.length)return;
    let i=2;while(spieler().some(u=>flagge(u,'faeden')[kennung(`${n} ${i}`)]?.n))i++;p.textContent=`Mit „${n}“ gibt es bei ${new Intl.ListFormat('de').format(U.map(name))} schon einen Verlauf, es geht dort weiter. Ist es jemand anderes, nimm zum Beispiel „${n} ${i}“.`;
  }
  function probe(){schonDa();const d=B.E.ownerDocument, n=B.neu.elements.als.value;if(!vonHand)bildJetzt=vorschlaege().get(kennung(n))?.b??'';B.probe.replaceChildren(kachel(d,n,bildJetzt));B.neu.querySelector('[data-tu=ohne]').hidden=!bildJetzt;logos()}
  function absender(){
    const d=B.E.ownerDocument, S=spieler(), s=S.map(u=>u.id+name(u)+u.active+netz(u).da).join();if(B.an.dataset.stand!==s){const an=new Set([...B.an.querySelectorAll(':checked')].map(i=>i.value));B.an.dataset.stand=s;B.an.replaceChildren(...S.map(u=>{const l=el(d,'label'), i=el(d,'input');i.type='checkbox';i.value=u.id;i.checked=an.has(u.id)||S.length===1;l.append(i,name(u)+(u.active===false?' (nicht da)':netz(u).da?'':' (ohne Netz)'));return l}))}
    B.neu.querySelector('datalist').replaceChildren(...[...vorschlaege().values()].slice(0,400).map(v=>{const o=el(d,'option');o.value=v.n;return o}));probe();
  }
  // Logos aus dem privaten Paket, falls der GM es geladen hat
  function logos(){
    const d=B.E.ownerDocument, G=B.E.querySelector('.sb-logos'), D=Object.entries(game.settings.get(ID,'logos')?.dateien??{}).filter(([n])=>n.startsWith('logos/')).sort();
    if(G.childElementCount!==D.length||G.dataset.stand!==D[0]?.[1]){G.dataset.stand=D[0]?.[1]??'';G.replaceChildren(...D.map(([n,p])=>{const t=n.slice(6,-5).replace(/(^|-)./g,c=>c.toUpperCase()), b=knopf(d,'sb-logowahl','',()=>{vonHand=true;bildJetzt=p;probe()});b.title=t;b.setAttribute('aria-label','Logo '+t);b.dataset.p=p;b.append(kachel(d,t,p));return b}))}
    G.hidden=!D.length;for(const b of G.children)b.setAttribute('aria-pressed',String(b.dataset.p===bildJetzt));
  }
  async function ab(ruf){
    const E=B.neu.elements, n=E.als.value.trim().replace(/\s+/g,' ').slice(0,NAME), U=[...B.an.querySelectorAll(':checked')].map(i=>game.users.get(i.value)).filter(Boolean), t=E.text.value;
    const fehlt=!n?'Von wem kommt es? Trag bei „Als“ einen Namen ein.':!U.length?'Wähle aus, bei wem es ankommt.':!ruf&&!t.trim()&&!ORT.mit?'Die Nachricht ist noch leer.':'';if(fehlt){ui.notifications.warn(fehlt);return}if(!ruf&&ORT.gesperrt())return;const l=ruf?null:ORT.heraus();
    const k=kennung(n), F=B, H=[...B.an.querySelectorAll('input')], allein=spieler().length<2;const bild=bildJetzt;let raus=0;try{await ORT.raus(l,async l=>{for(const u of U)if(await(ruf?rufe({u,k,n,b:bild}):schreibe({u,k,n,b:bild},t,null,l)))raus++;return raus>0})}catch(e){klage(e)}
    if(!raus){if(l)ORT.zurueck('neu',l);return}if(!ruf&&F!==B&&(B?B.neu.elements.text.value===t:neuEntwurf?.text===t)){if(B){B.neu.elements.text.value='';if(!allein)for(const i of B.an.querySelectorAll('input'))i.checked=false}else neuEntwurf=null} // das Fenster ging beim Senden zu: Das Gesendete soll nicht als Entwurf wiederkommen
    if(!allein)for(const i of H)i.checked=false; // die nächste Nachricht soll nicht aus Versehen an dieselben gehen
    if(!ruf){E.text.value='';const liste=U=>new Intl.ListFormat('de').format(U.map(u=>rein(name(u)))), da=U.filter(u=>netz(u).da), ohne=U.filter(u=>!netz(u).da);ui.notifications.info([da.length?`Die Nachricht ist raus an ${liste(da)}.`:'',ohne.length?`Sie wartet bei ${liste(ohne)}, bis dort wieder Netz ist.`:''].filter(Boolean).join(' '))}
  }
  const ganzUnten=()=>{if(B?.unten&&!B.E.hidden)B.verlauf.scrollTop=B.verlauf.scrollHeight};
  const uebersicht=()=>{sicht='liste';if(B)male()};
  function schalte(an){if(!B||B.E.hidden===!an)return;B.E.hidden=!an;if(an)B.stand=B.fuer='';male()}
  async function zeige(id,seite){try{await oeffnen();if(!B)return;if(id)waehle(id);gehe(seite??'post')}catch(e){console.error(ID,e)}}
  // Für die App „Kontakte“: beim Spieler alle, die er erreichen kann, beim GM die Connections je Spieler
  function adressen(){
    if(gm())return spieler().map(u=>({u,n:name(u),b:bildFigur(u),L:bekannte(u).filter(c=>!c.nummer).map(c=>({...c,genannt:GR.vonGM(u,kennung(c.n))}))}));
    const L=faeden().filter(f=>!f.g), C=new Map(bekannte(game.user).map(c=>[kennung(c.n),c])), alle=[...L,...kontakte(new Set(L.map(f=>f.id)))].map(f=>({id:f.id,n:f.n,b:f.b,o:f.o,offen:f.offen,...C.get(f.k)??{},n:f.n,k:f.k,echt:f.o?name(f.o):wirklich(f.u,f.k,f.n),art:f.o?'runde':C.get(f.k)?.nummer?'nummer':C.has(f.k)?'connection':'andere'}));
    return alle.sort((a,b)=>a.n.localeCompare(b.n,'de'));
  }
  const ruf=id=>{const L=faeden(), f=L.find(f=>f.id===id)??kontakte(new Set(L.map(f=>f.id))).find(f=>f.id===id);return f&&rufe(f).catch(klage)};
  // Der GM schreibt als Connection: vorhandener Verlauf oder das Formular, schon ausgefüllt
  function alsConnection(u,c){
    if(!B)return;const id=u.id+'_'+kennung(c.n);if(faeden().some(f=>f.id===id))waehle(id);else{waehle('neu');vonHand=false;B.neu.elements.als.value=c.n;absender();for(const i of B.an.querySelectorAll('input'))i.checked=i.value===u.id}
    gehe('post');
  }
  const letzte=n=>faeden().filter(f=>gm()?!f.o:true).slice(0,n).map(f=>({id:f.id,n:f.g&&f.Z.at(-1).wer?`${f.Z.at(-1).wer} (${f.n})`:f.zu&&f.Z.at(-1).art==='er'?f.zu:f.n,t:f.Z.at(-1).t,ich:f.Z.at(-1).art==='ich',neu:f.offen>0}));
  const offen=()=>faeden().reduce((s,f)=>s+f.offen,0);
  function baue(app){
    const L=app.element?.querySelector('.sb-leiste');if(!L)return;const d=L.ownerDocument, E=el(d,'div','sb-post');E.hidden=true;E.innerHTML=FORM;liste='';
    const b=knopf(d,'sb-tab sb-postknopf','',()=>{uebersicht();gehe('post')}), zahl=el(d,'span','sb-zahl');zahl.hidden=true; // heim.js hängt ihn in die Leiste unten und gibt ihm Bild und Namen
    const $=q=>E.querySelector(q);B={app,E,knopf:b,zahl,liste:$('.sb-liste'),faden:$('.sb-faden'),fk:$('.sb-fk'),verlauf:$('.sb-verlauf'),antwort:$('.sb-antwort'),feld:$('.sb-antwort textarea'),ort:$('.sb-antwort .sb-ortfeld'),neuort:$('.sb-neu .sb-ortfeld'),neu:$('.sb-neu'),gneu:$('.sb-gneu'),mitgl:$('.sb-mitgl'),alszeile:$('.sb-alszeile'),an:$('.sb-an'),probe:$('.sb-probe'),leer:$('.sb-leer'),stand:'',fuer:'',eng:false};$('.sb-neukopf').prepend(rueck(d));B.ort.after(ORT.knopf(d));B.neuort.before(ORT.knopf(d,true));
    // Das Feld ist sofort leer, damit niemand beim Weitertippen das Gesendete noch einmal schickt. Klappt es nicht, kommt der Text zurück.
    const zurueck=(id,t,l)=>{if(l)ORT.zurueck(id,l);if(!t)return;const mit=x=>x?.trim()?t+'\n'+x:t;if(B&&wahl===id){B.feld.value=mit(B.feld.value);hoch()}else entwurf.set(id,mit(entwurf.get(id)))};
    const sende=()=>{const f=suche(), t=B.feld.value;if(!f||gm()&&f.o||!t.trim()&&!ORT.mit||ORT.gesperrt())return;const l=ORT.heraus();B.feld.value='';entwurf.delete(f.id);hoch();
      const wer=f.g&&gm()?GR.als(f):null; // gilt beim Absenden, auch wenn der GM danach umstellt
      ausgang=ausgang.then(()=>{let uhr;const weg=(async()=>{let ok=false;try{ok=await ORT.raus(l,l=>schreibe(faeden().find(x=>x.id===f.id)??f,t,wer,l))}catch(e){klage(e)}clearTimeout(uhr);if(!ok)zurueck(f.id,t,l)})();
        // Reißt die Verbindung ab, meldet sich Foundry unter Umständen nie. Dann soll das Nächste nicht ewig warten, und der Text darf nicht still verschwinden.
        return Promise.race([weg,new Promise(ja=>{uhr=setTimeout(()=>{ui.notifications.warn(`Noch nicht bestätigt: „${rein(t.trim()||ORT.kurz(l))}“. Sieh im Verlauf nach, ob es ankam, bevor du es noch einmal schickst.`,{permanent:true});ja()},WARTE)})])})};
    $('.sb-antwort').addEventListener('submit',e=>{e.preventDefault();sende()});B.feld.addEventListener('input',hoch);zuLang(B.feld);B.feld.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sende()}});
    // Schrift und Oberfläche ändern die Höhe des Verlaufs nachträglich: Wer unten war, bleibt unten
    const V=B.verlauf;V.addEventListener('scroll',()=>{if(!B)return;const vorher=B.unten;B.unten=V.scrollHeight-V.scrollTop-V.clientHeight<60;if(B.unten&&!vorher)nachsehen()},{passive:true});
    E.addEventListener('pointerenter',nachsehen);new ResizeObserver(ganzUnten).observe(V);new ResizeObserver(()=>{if(B&&!B.E.hidden&&istEng()!==B.eng)male()}).observe(E);
    const F=B.neu;let geht=false;const los=async r=>{if(geht)return;geht=true;try{await ab(r)}catch(e){klage(e)}finally{geht=false}};F.addEventListener('submit',e=>{e.preventDefault();los(false)});F.elements.als.addEventListener('input',()=>{vonHand=false;probe()});F.querySelector('[data-tu=ruf]').addEventListener('click',()=>los(true));
    B.an.addEventListener('change',schonDa);F.querySelector('[data-tu=ohne]').addEventListener('click',()=>{vonHand=true;bildJetzt='';probe()});
    F.querySelector('[data-tu=bild]').addEventListener('click',()=>{const FP=foundry.applications.apps.FilePicker.implementation;new FP({type:'image',current:bildJetzt||`worlds/${game.world.id}`,callback:p=>{vonHand=true;bildJetzt=p;if(B)probe()}}).render({force:true})});
    {const N=neuEntwurf;if(N&&gm()){absender();F.elements.als.value=N.als;F.elements.text.value=N.text;vonHand=N.vonHand;bildJetzt=N.bild;for(const i of B.an.querySelectorAll('input'))i.checked=N.an.includes(i.value);probe()}neuEntwurf=null}
    B.feld.value=entwurf.get(wahl)??'';haenge(app.element.querySelector('.window-content'));male();
  }
  const haenge=I=>{if(B&&I)I.append(B.E)};

  function anmelden(){
    stelleUhr().catch(e=>console.warn(ID,e));
    document.fonts?.addEventListener('loadingdone',ganzUnten);document.addEventListener('pointerup',()=>platz());document.addEventListener('visibilitychange',()=>{if(!document.hidden)nachsehen()});for(const h of['closeApplication','closeApplicationV2'])Hooks.on(h,()=>setTimeout(nachsehen,400)); // das Fenster darüber ist erst nach dem Ausblenden weg
    game.settings.register(ID,'ton',{name:'Kommlink klingelt hörbar',hint:'Spielt bei Anrufen und neuen Nachrichten im Kommlink einen kurzen Ton, so laut wie Foundrys Oberfläche. Gilt nur für dich.',scope:'client',config:true,type:Boolean,default:true});
    Hooks.on('updateUser',(u,c)=>{if(!bereit||c?.flags&&!c.flags[ID]&&!('character' in c))return;bald();AR.bald()});Hooks.on('deleteUser',()=>AR.bald()); // erst danach, damit der GM vorher übernehmen kann, was ein gelöschter Benutzer in Gruppen hinterlässt
  }
  function start(){
    bereit=true;const L=faeden();for(const f of L)for(const m of f.Z)bekannt.add(merke(f,m));netzfolgen(L);
    // Ein Anruf, der beim Schließen des Browsers offen blieb
    for(const u of gm()?spieler():[game.user]){const r=flagge(u,'ruf');if(['klingelt','an'].includes(r.s)&&!lebt(r))stelle(u,r.id,r.s==='an'?'beendet':'verpasst').catch(e=>console.error(ID,e))}
    const O=L.filter(f=>f.offen&&!f.still), n=O.reduce((s,f)=>s+f.offen,0);if(n)melde(n===1||O.length===1?O[0]:null,n===1?(m=>O[0].g&&m.wer?`${m.wer}: ${m.t}`:m.t)(O[0].Z.filter(m=>m.neu).at(-1)):`${n} neue Nachrichten`);anrufe(L);GR.start();GR.zustellen(L);anfragen(true);AR.bald();
  }
  const sicher=f=>(...a)=>{try{return f(...a)}catch(e){console.error(ID,e)}}; // eine Störung hier darf weder die Karte noch Foundry aufhalten
  return{teileOrt(o){ORT.bring(o);sicht='liste';gehe('post');male()},nummern:NR,notiz:GR.notiz,notizfeld:GR.notizfeld,mitFokus:GR.mitFokus,stift:(d,k,alt,neu)=>GR.stift(d,'heim',k,alt,neu),namensfeld:(d,k,alt,neu)=>GR.namensfeld(d,'heim',k,alt,neu),teile:{el,knopf,kachel,tag,name,spieler},reiter:()=>B&&{b:B.knopf,zahl:B.zahl},adressen,ruf,alsConnection,letzte,offen,waehle,uebersicht,raus,schalte,bald,anmelden,start:sicher(start),baue:sicher(baue),haenge,neueLogos:sicher(()=>{if(B&&gm())probe()}),fort(){if(B&&wahl)entwurf.set(wahl,B.feld.value);if(B&&gm()){const E=B.neu.elements;neuEntwurf={als:E.als.value,text:E.text.value,vonHand,bild:bildJetzt,an:[...B.an.querySelectorAll(':checked')].map(i=>i.value)}}B=null;sicht='liste'}};
}
