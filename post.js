// Nachrichten und Anrufe im Commlink. Alles, was eine Figur betrifft, steht als Flagge an ihrem Benutzer:
//   faeden.<Kennung>={n:Name,b:Bild,m:{<id>:{v:'er'|'ich'|'sys',t,d,z,c,r,f}}}, ruf={id,k,r:'ein'|'aus',s,z}, gelesen={<Kennung>:Zeit}
// So gelten Foundrys eigene Rechte: Spieler ändern nur ihre Flaggen, der GM kann allen schreiben. Die Welt speichert mit, ein eigener Sender ist nicht nötig.
// Schreiben sich zwei Spieler, steht jede Hälfte beim Absender (Kennung u-<Benutzer>), gelesen werden beide zusammen.
const TEXT=1000, NAME=60, MAX=150, KLINGELN=25000, ALT=60000, LANGE=12*3600e3;
const kennung=n=>'k'+[...n.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()].map(c=>/[a-z0-9]/.test(c)?c:'_'+c.codePointAt(0).toString(36)+'_').join('');
const SYS={ein:{verpasst:'Verpasster Anruf',abgelehnt:'Anruf abgelehnt',beendet:'Anruf beendet'},aus:{verpasst:'Niemand ging ran',abgelehnt:'Anruf weggedrückt',beendet:'Anruf beendet'}};

export function post(ID,{figur,farbe,oeffnen}){
  const zeit=()=>game.time?.serverTime??Date.now(), gm=()=>game.user.isGM, zufall=()=>foundry.utils.randomID(8);
  const name=u=>u.character?.name??u.name, spieler=()=>game.users.filter(u=>!u.isGM);
  const bild=p=>{try{const u=p?new URL(p,document.baseURI):null;return u&&/^https?:$/.test(u.protocol)?u.href:''}catch{return''}};
  const tag=d=>{const t=new Date(d+'T12:00');return isNaN(t)?'':t.toLocaleDateString('de-DE',{day:'numeric',month:'long'})};
  const el=(d,art,klasse,text)=>{const e=d.createElement(art);if(klasse)e.className=klasse;if(text!=null)e.textContent=text;return e};
  const knopf=(d,klasse,text,tu)=>{const b=el(d,'button','sb-b '+klasse,text);b.type='button';b.addEventListener('click',tu);return b};
  const kachel=(d,n,b)=>{const k=el(d,'span','sb-kachel',[...(n||'?').trim()][0]?.toUpperCase()??'?'), u=bild(b);k.setAttribute('aria-hidden','true');if(u){const i=el(d,'img');i.alt='';i.addEventListener('error',()=>i.remove());i.src=u;k.append(i)}return k};
  const klage=e=>{console.error(ID,e);ui.notifications.error('Das ging nicht raus: '+e.message)};

  /* ---------- Lesen ---------- */
  const flagge=(u,k)=>u.getFlag(ID,k)??{};
  const zeilen=(f,ich)=>Object.entries(f?.m??{}).filter(([,m])=>m&&(typeof m.t==='string'||m.v==='sys')).map(([id,m])=>({id,z:+m.z||0,d:m.d??'',t:m.v==='sys'?SYS[m.r]?.[m.c]??'Anruf':m.t,art:m.v==='sys'?'sys':m.v===ich?'ich':'er',neu:m.v==='sys'?m.f===(gm()?'g':'s'):m.v!==ich}));
  // Alle Verläufe aus der Sicht dieses Browsers, der jüngste zuerst
  function faeden(){
    const L=[], ich=game.user, G=flagge(ich,'gelesen');
    const dazu=(id,u,k,n,b,zu,Z,o)=>{if(!Z.length)return;Z.sort((a,b)=>a.z-b.z);const g=+G[id]||0;L.push({id,u,k,n:String(n??'Unbekannt').slice(0,NAME),b,zu,Z,o,offen:Z.filter(m=>m.neu&&m.z>g).length,z:Z.at(-1).z})};
    if(gm()){for(const u of spieler())for(const[k,f]of Object.entries(flagge(u,'faeden')))if(f&&!k.startsWith('u-'))dazu(u.id+'_'+k,u,k,f.n,f.b,name(u),zeilen(f,'er'));
      // Was sich zwei Spieler schreiben, liest der GM nur mit: ohne Meldung und ohne Zähler
      const S=spieler();S.forEach((a,i)=>S.slice(i+1).forEach(b=>{
        const H=(x,y,art)=>zeilen(flagge(x,'faeden')['u-'+y.id],'').map(m=>({...m,id:x.id+m.id,art,neu:false,wer:name(x)}));
        dazu(`p_${a.id}_${b.id}`,a,'u-'+b.id,`${name(a)} und ${name(b)}`,'','',[...H(a,b,'er'),...H(b,a,'ich')],b);
      }))}
    else{
      const F=flagge(ich,'faeden');for(const[k,f]of Object.entries(F))if(f&&!k.startsWith('u-'))dazu(k,ich,k,f.n,f.b,'',zeilen(f,'ich'));
      for(const o of spieler())if(o.id!==ich.id){const k='u-'+o.id;dazu(k,ich,k,name(o),o.character?.img,'',[...zeilen(F[k],'ich'),...zeilen(flagge(o,'faeden')['u-'+ich.id],'').map(m=>({...m,art:'er',neu:true}))],o)}
    }
    return L.sort((a,b)=>b.z-a.z);
  }
  const connections=a=>[...(a?.items??[])].filter(i=>i.type==='contact'&&i.name).map(i=>({n:i.name.slice(0,NAME),b:/^icons\/svg\/|\/compendium\//.test(i.img??'')?'':i.img??'',was:i.system?.type??''}));
  // Wen ein Spieler anschreiben kann, ohne dass es schon einen Verlauf gibt
  const kontakte=da=>[...connections(figur(game.user)).map(c=>({id:kennung(c.n),k:kennung(c.n),u:game.user,...c})),...spieler().filter(o=>o.id!==game.user.id).map(o=>({id:'u-'+o.id,k:'u-'+o.id,u:game.user,n:name(o),b:o.character?.img,was:'Runde',o}))].filter((c,i,A)=>!da.has(c.id)&&A.findIndex(x=>x.id===c.id)===i).map(c=>({...c,Z:[],offen:0,z:0,zu:''}));

  /* ---------- Schreiben ---------- */
  const pfad=(k,r)=>`flags.${ID}.faeden.${k}.${r}`, kopf=(k,n,b)=>({[pfad(k,'n')]:n,...b?{[pfad(k,'b')]:b}:{}});
  async function schreibe({u,k,n,b},t){
    t=t.trim().slice(0,TEXT);if(!t)return false;
    await u.update({...kopf(k,n,b),[pfad(k,'m.'+zufall())]:{v:gm()?'er':'ich',t,d:game.settings.get(ID,'datum'),z:zeit()}});
    const M=Object.entries(flagge(u,'faeden')[k]?.m??{}).sort((a,b)=>a[1].z-b[1].z); // sehr lange Verläufe verlieren vorn, was am ältesten ist
    for(const[id]of M.slice(0,Math.max(0,M.length-MAX)))await u.unsetFlag(ID,`faeden.${k}.m.${id}`);
    return true;
  }
  const lese=f=>{const z=Math.max(0,...f.Z.filter(m=>m.neu).map(m=>m.z));if(f.offen)game.user.update({[`flags.${ID}.gelesen.${f.id}`]:z}).catch(e=>console.error(ID,e))};

  /* ---------- Anrufe ---------- */
  const lebt=r=>!!r?.id&&(r.s==='klingelt'?zeit()-r.z<ALT:r.s==='an'&&zeit()-r.z<LANGE);
  async function rufe({u,k,n,b}){
    const r=flagge(u,'ruf');if(lebt(r)){ui.notifications.warn(gm()?`${name(u)} ist schon in einem Anruf.`:'Du bist schon in einem Anruf.');return false}
    const neu={id:zufall(),k,r:gm()?'ein':'aus',s:'klingelt',z:zeit()};
    if(gm()&&u.active===false){await u.update({...kopf(k,n,b),...vermerk(neu,'verpasst')});ui.notifications.info(`${name(u)} ist nicht da und sieht den Anruf später als verpasst.`);return true}
    await u.update({...kopf(k,n,b),[`flags.${ID}.ruf`]:neu});return true;
  }
  // Die Zeile im Verlauf trägt die Kennung des Anrufs: Reagieren zwei zugleich, entsteht trotzdem nur eine
  const vermerk=(r,c)=>({[pfad(r.k,'m.r'+r.id)]:{v:'sys',c,r:r.r,f:c==='verpasst'?(r.r==='ein'?'s':'g'):'',d:game.settings.get(ID,'datum'),z:zeit()}});
  async function stelle(u,id,s){
    const r=flagge(u,'ruf');if(r.id!==id||!['klingelt','an'].includes(r.s)||r.s===s)return;
    await u.update({[`flags.${ID}.ruf.s`]:s,...s==='an'?{}:vermerk(r,s)});
  }

  /* ---------- Meldungen über Foundry, auch bei geschlossener Karte ---------- */
  let ac=null, takt=null;const uhren=new Map(), karten=new Map();let zettel=null, zettelUhr=0;
  function ton(lang){
    try{if(!game.settings.get(ID,'ton'))return;ac??=new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{});
      let laut=.5;try{laut=game.settings.get('core','globalInterfaceVolume')??.5}catch{}
      for(const[t,f]of lang?[[0,880],[.16,1175],[.32,880],[.48,1175]]:[[0,1175],[.12,1568]]){const o=ac.createOscillator(),g=ac.createGain(),z=ac.currentTime+t;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.16*laut+.0001,z);g.gain.exponentialRampToValueAtTime(.0001,z+.14);o.connect(g).connect(ac.destination);o.start(z);o.stop(z+.15)}
    }catch(e){console.warn(ID,e)}
  }
  function ecke(){
    let E=document.getElementById('sb-meldung');if(!E){E=el(document,'div');E.id='sb-meldung';E.setAttribute('role','status');document.body.append(E)}
    const s=document.getElementById('sidebar')?.getBoundingClientRect(), r=s&&s.width&&s.left>innerWidth/2?innerWidth-s.left+12:12;E.style.right=(innerWidth-r<340?12:r)+'px';E.style.setProperty('--sb-akz',farbe());return E;
  }
  const leerEcke=()=>{const E=document.getElementById('sb-meldung');if(E&&!E.children.length)E.remove()};
  const zettelWeg=()=>{clearTimeout(zettelUhr);zettel?.remove();zettel=null;leerEcke()};
  // Beim GM steht vorn, wer schreibt, also die Figur, und dahinter, an welchen seiner Absender
  function melde(f,text){
    const von=f?.zu||f?.n||'Nachrichten', klein=f?.zu?`an ${f.n}`:'';
    zettelWeg();const d=document, b=zettel=knopf(d,'sb-zettel','',()=>{zettelWeg();zeige(f?.id)}), t=el(d,'span');t.append(el(d,'b','',von),...klein?[el(d,'small','',klein)]:[],el(d,'span','sb-text',text));b.append(kachel(d,von,f?.zu?f.u.character?.img:f?.b),t);
    if(!gm()&&!game.settings.get(ID,'spieler'))b.classList.add('sb-ganz');ecke().append(b);zettelUhr=setTimeout(zettelWeg,9000);
  }
  function anrufe(){
    const da=new Set();let laeutet=false;
    for(const u of gm()?spieler():[game.user]){
      const r=flagge(u,'ruf');if(!lebt(r))continue;da.add(u.id);
      const fuerMich=r.s==='klingelt'&&(r.r==='ein')!==gm();laeutet||=fuerMich;
      const alt=karten.get(u.id), stand=r.id+r.s;if(alt?.stand===stand)continue;
      alt?.e.remove();clearTimeout(uhren.get(u.id));
      const f=flagge(u,'faeden')[r.k]??{}, n=String(f.n??'Unbekannt').slice(0,NAME), wer=name(u), d=document, e=el(d,'div','sb-ruf'+(fuerMich?' sb-laeutet':'')), o=el(d,'div','sb-wer'), t=el(d,'div'), tu=s=>()=>stelle(u,r.id,s).catch(klage);
      const[a,b]=r.s==='an'?[n,gm()?`im Gespräch mit ${wer}`:'im Gespräch']:gm()?(r.r==='aus'?[wer,`ruft ${n} an`]:[n,`klingelt bei ${wer}`]):[n,r.r==='ein'?'ruft an':'es klingelt'];
      t.append(el(d,'b','',a),el(d,'span','',b));o.append(gm()&&r.r==='aus'&&r.s!=='an'?kachel(d,wer,u.character?.img):kachel(d,n,f.b),t);e.append(o);
      const w=el(d,'div','sb-wahl2');w.append(...fuerMich?[knopf(d,'sb-ja','Annehmen',tu('an')),knopf(d,'sb-nein',gm()?'Nicht rangehen':'Ablehnen',tu('abgelehnt'))]:[knopf(d,'sb-nein','Auflegen',tu(r.s==='an'?'beendet':'verpasst'))]);e.append(w);
      ecke().prepend(e);karten.set(u.id,{e,stand});
      // Geht niemand ran, legt der Browser des Spielers auf. Ist der weg, übernimmt etwas später der GM.
      if(r.s==='klingelt')uhren.set(u.id,setTimeout(()=>{stelle(u,r.id,'verpasst').catch(x=>console.error(ID,x))},KLINGELN+(gm()?5000:0)));
    }
    for(const[id,k]of karten)if(!da.has(id)){k.e.remove();clearTimeout(uhren.get(id));karten.delete(id);uhren.delete(id)}
    if(laeutet&&!takt){ton(true);takt=setInterval(()=>ton(true),2000)}else if(!laeutet&&takt){clearInterval(takt);takt=null}
    leerEcke();
  }

  /* ---------- Neues bemerken ---------- */
  const bekannt=new Set();let wartet=false, bereit=false;
  const sichtbar=()=>!!B&&!B.E.hidden&&B.app.element?.isConnected&&!B.app.minimized;
  function sieh(){
    wartet=false;if(!bereit)return;anrufe();
    const L=faeden();let frisch=null;
    for(const f of L){let n=null;for(const m of f.Z){const s=f.id+'/'+m.id;if(bekannt.has(s))continue;bekannt.add(s);if(m.neu)n=m}
      if(!n||!f.offen)continue;if(sichtbar()&&wahl===f.id)continue;if(!frisch||n.z>frisch.m.z)frisch={f,m:n}}
    if(frisch){melde(frisch.f,frisch.m.t);if(frisch.m.art!=='sys')ton(false)}
    male(L);
  }
  const bald=()=>{if(!wartet){wartet=true;queueMicrotask(sieh)}};

  /* ---------- Ansicht im Commlink ---------- */
  let B=null, wahl=null, liste='';const entwurf=new Map();
  const suche=(L=faeden())=>L.find(f=>f.id===wahl)??(gm()?null:kontakte(new Set(L.map(f=>f.id))).find(f=>f.id===wahl))??null;
  const FORM=`<div class="sb-liste"></div><section class="sb-faden"><header class="sb-fk"></header><div class="sb-verlauf" tabindex="0"></div><form class="sb-antwort"><textarea rows="1" maxlength="${TEXT}" aria-label="Nachricht" placeholder="Nachricht schreiben"></textarea><button type="submit" class="sb-b sb-sende">Senden</button></form></section>
<form class="sb-neu" hidden><h3>Neue Nachricht oder Anruf</h3><label>Als<input name="als" maxlength="${NAME}" list="sb-absender" autocomplete="off" placeholder="zum Beispiel Herr Schmidt"></label><datalist id="sb-absender"></datalist><div class="sb-bildwahl"><span class="sb-probe"></span><button type="button" class="sb-b" data-tu="bild">Bild wählen</button><button type="button" class="sb-b" data-tu="ohne" hidden>Bild entfernen</button></div><div class="sb-logos" role="group" aria-label="Logos" hidden></div><fieldset><legend>An</legend><div class="sb-an"></div></fieldset><label>Nachricht<textarea name="text" rows="4" maxlength="${TEXT}"></textarea></label><div class="sb-wahl2"><button type="submit" class="sb-b sb-sende">Nachricht senden</button><button type="button" class="sb-b sb-ja" data-tu="ruf">Klingeln lassen</button></div></form><p class="sb-leer" hidden></p>`;
  function waehle(id){if(B&&wahl)entwurf.set(wahl,B.feld.value);wahl=id;if(B){B.feld.value=entwurf.get(id)??'';hoch()}male()}
  const hoch=()=>{const t=B.feld;t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight+2)+'px'};
  function male(L=faeden()){
    if(!B)return;const n=L.reduce((s,f)=>s+f.offen,0);B.zahl.textContent=n>99?'99+':n;B.zahl.hidden=!n;B.knopf.setAttribute('aria-label',n?`Nachrichten, ${n} neu`:'Nachrichten');
    if(B.E.hidden)return;const d=B.E.ownerDocument, da=new Set(L.map(f=>f.id)), A=gm()?L:[...L,...kontakte(da)];
    if(wahl!=='neu'&&!A.some(f=>f.id===wahl))wahl=L[0]?.id??(gm()?'neu':A[0]?.id??null);
    const f=A.find(f=>f.id===wahl);if(f?.offen&&sichtbar()){lese(f);f.offen=0}
    const s=JSON.stringify([wahl,A.map(f=>[f.id,f.n,f.b,f.zu,f.offen,f.Z.at(-1)?.t,f.was])]);
    if(s!==liste){liste=s;const oben=B.liste.scrollTop, fokus=B.liste.contains(d.activeElement)?d.activeElement.dataset.id:null;
      B.liste.replaceChildren(...gm()?[Object.assign(knopf(d,'sb-neuknopf','Neu',()=>waehle('neu')),{ariaPressed:String(wahl==='neu')})]:[],...A.map(f=>{
        const b=knopf(d,'sb-eintrag','',()=>waehle(f.id)), t=el(d,'span'), l=f.Z.at(-1);b.dataset.id=f.id;b.setAttribute('aria-pressed',String(f.id===wahl));t.append(el(d,'b','',f.n),el(d,'small','',f.zu?'an '+f.zu:gm()?'zum Mitlesen':l?.t??f.was??''));b.title=f.n;b.append(kachel(d,f.n,f.b),t,...f.offen?[el(d,'span','sb-zahl',f.offen)]:[]);return b}));
      B.liste.scrollTop=oben;if(fokus)[...B.liste.children].find(b=>b.dataset.id===fokus)?.focus()}
    B.neu.hidden=wahl!=='neu';B.faden.hidden=!f;B.leer.hidden=!!f||wahl==='neu';B.leer.textContent='Noch keine Nachrichten. Trag im Bogen Connections ein, dann kannst du ihnen hier schreiben.';
    if(wahl==='neu')return absender();if(!f)return;
    const k=JSON.stringify([f.id,f.n,f.b,f.zu,f.Z.map(m=>m.id)]);if(k===B.stand)return;const anders=B.fuer!==f.id;B.stand=k;B.fuer=f.id;
    const rufen=f.k.startsWith('u-')?[]:[knopf(d,'','Anrufen',()=>rufe(suche()).catch(klage))];
    if(gm()){const w=knopf(d,'','Löschen',()=>{if(w.dataset.sicher){f.u.unsetFlag(ID,'faeden.'+f.k).then(()=>f.o?.unsetFlag(ID,'faeden.u-'+f.u.id)).catch(klage);return}w.dataset.sicher='1';w.textContent='Wirklich löschen?';setTimeout(()=>{delete w.dataset.sicher;w.textContent='Löschen'},3000)});rufen.push(w)}
    const t=el(d,'div');t.append(el(d,'b','',f.n),...f.zu||gm()?[el(d,'small','',f.zu?'an '+f.zu:'Nur zum Mitlesen')]:[]);B.antwort.hidden=gm()&&!!f.o;B.fk.replaceChildren(kachel(d,f.n,f.b),t,...rufen);B.feld.placeholder=gm()?`Als ${f.n} an ${f.zu}`:`An ${f.n}${f.o?' (die Spielleitung kann mitlesen)':''}`;
    const V=B.verlauf, unten=anders||V.scrollHeight-V.scrollTop-V.clientHeight<60||f.Z.at(-1)?.art==='ich';let tagAlt='';
    V.replaceChildren(...f.Z.flatMap(m=>{const T=[];if(m.d&&m.d!==tagAlt){tagAlt=m.d;T.push(el(d,'p','sb-tag',tag(m.d)))}const p=el(d,'p','sb-n sb-'+m.art,m.t);if(m.wer)p.prepend(el(d,'small','sb-werda',m.wer));T.push(p);return T}));if(unten)V.scrollTop=V.scrollHeight;
  }
  // Neue Nachricht des GM: Vorschläge aus Verläufen, Connections der Figuren und Akteuren
  let bildJetzt='', vonHand=false;
  function vorschlaege(){const M=new Map(), dazu=(n,b)=>{n=n?.trim().slice(0,NAME);if(!n)return;const k=kennung(n);if(!M.get(k)?.b)M.set(k,{n:M.get(k)?.n??n,b:b??''})};for(const f of faeden())dazu(f.n,f.b);for(const u of spieler())for(const c of connections(figur(u)))dazu(c.n,c.b);for(const a of game.actors)if(a.type!=='Player'&&!spieler().some(u=>u.character===a))dazu(a.name,/^icons\/svg\//.test(a.img??'')?'':a.img);return M}
  function probe(){const d=B.E.ownerDocument, n=B.neu.elements.als.value;if(!vonHand)bildJetzt=vorschlaege().get(kennung(n))?.b??'';B.probe.replaceChildren(kachel(d,n,bildJetzt));B.neu.querySelector('[data-tu=ohne]').hidden=!bildJetzt;logos()}
  function absender(){
    const d=B.E.ownerDocument, S=spieler(), s=S.map(u=>u.id+name(u)+u.active).join();if(B.an.dataset.stand!==s){const an=new Set([...B.an.querySelectorAll(':checked')].map(i=>i.value));B.an.dataset.stand=s;B.an.replaceChildren(...S.map(u=>{const l=el(d,'label'), i=el(d,'input');i.type='checkbox';i.value=u.id;i.checked=an.has(u.id)||S.length===1;l.append(i,name(u)+(u.active===false?' (nicht da)':''));return l}))}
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
    const fehlt=!n?'Von wem kommt es? Trag bei „Als“ einen Namen ein.':!U.length?'Wähle aus, bei wem es ankommt.':!ruf&&!t.trim()?'Die Nachricht ist noch leer.':'';if(fehlt){ui.notifications.warn(fehlt);return}
    const k=kennung(n);let raus=0;for(const u of U)if(await(ruf?rufe({u,k,n,b:bildJetzt}):schreibe({u,k,n,b:bildJetzt},t)))raus++;
    if(!raus)return;if(!ruf){E.text.value='';ui.notifications.info(`Die Nachricht ist raus an ${new Intl.ListFormat('de').format(U.map(name))}.`)}
  }
  function schalte(an){if(!B)return;B.E.hidden=!an;B.knopf.setAttribute('aria-pressed',String(an));if(an)B.stand='';male()}
  async function zeige(id){try{await oeffnen();if(!B)return;if(id)waehle(id);schalte(true)}catch(e){console.error(ID,e)}}
  function baue(app){
    const L=app.element?.querySelector('.sb-leiste');if(!L)return;const d=L.ownerDocument, E=el(d,'div','sb-post');E.hidden=true;E.innerHTML=FORM;liste='';
    const b=el(d,'button','header-control sb-k sb-postknopf');b.type='button';b.setAttribute('aria-pressed','false');b.innerHTML='<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 3h14v10H8l-4 3v-3H2z"/></svg>';const zahl=el(d,'span','sb-zahl');zahl.hidden=true;b.append(el(d,'span','sb-wort','Nachrichten'),zahl);b.title='Nachrichten';
    const $=q=>E.querySelector(q);B={app,E,knopf:b,zahl,liste:$('.sb-liste'),faden:$('.sb-faden'),fk:$('.sb-fk'),verlauf:$('.sb-verlauf'),antwort:$('.sb-antwort'),feld:$('.sb-antwort textarea'),neu:$('.sb-neu'),an:$('.sb-an'),probe:$('.sb-probe'),leer:$('.sb-leer'),stand:'',fuer:''};
    b.addEventListener('click',()=>schalte(B.E.hidden));L.querySelector('.sb-start-knopf')?.addEventListener('click',()=>schalte(false));L.querySelector('.sb-luecke').before(b);
    const sende=async()=>{const f=suche(), t=B.feld.value;if(!f||gm()&&f.o||!t.trim()||B.faden.dataset.geht)return;const F=B.faden;F.dataset.geht='1';try{if(await schreibe(f,t)){entwurf.delete(f.id);if(B&&wahl===f.id&&B.feld.value===t){B.feld.value='';hoch()}}}catch(e){klage(e)}finally{delete F.dataset.geht}};
    $('.sb-antwort').addEventListener('submit',e=>{e.preventDefault();sende()});B.feld.addEventListener('input',hoch);B.feld.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sende()}});
    const F=B.neu;let geht=false;const los=async r=>{if(geht)return;geht=true;try{await ab(r)}catch(e){klage(e)}finally{geht=false}};F.addEventListener('submit',e=>{e.preventDefault();los(false)});F.elements.als.addEventListener('input',()=>{vonHand=false;probe()});F.querySelector('[data-tu=ruf]').addEventListener('click',()=>los(true));
    F.querySelector('[data-tu=ohne]').addEventListener('click',()=>{vonHand=true;bildJetzt='';probe()});
    F.querySelector('[data-tu=bild]').addEventListener('click',()=>{const FP=foundry.applications.apps.FilePicker.implementation;new FP({type:'image',current:bildJetzt||`worlds/${game.world.id}`,callback:p=>{vonHand=true;bildJetzt=p;if(B)probe()}}).render({force:true})});
    B.feld.value=entwurf.get(wahl)??'';haenge(app.element.querySelector('.window-content'));male();
  }
  const haenge=I=>{if(B&&I)I.append(B.E)};

  function anmelden(){
    game.settings.register(ID,'ton',{name:'Commlink klingelt hörbar',hint:'Spielt bei Anrufen und neuen Nachrichten im Commlink einen kurzen Ton, so laut wie Foundrys Oberfläche. Gilt nur für dich.',scope:'client',config:true,type:Boolean,default:true});
    Hooks.on('updateUser',(u,c)=>{if(!bereit||c?.flags&&!c.flags[ID]&&!('character' in c))return;bald()});
  }
  function start(){
    bereit=true;const L=faeden();for(const f of L)for(const m of f.Z)bekannt.add(f.id+'/'+m.id);
    // Ein Anruf, der beim Schließen des Browsers offen blieb
    for(const u of gm()?spieler():[game.user]){const r=flagge(u,'ruf');if(['klingelt','an'].includes(r.s)&&!lebt(r))stelle(u,r.id,r.s==='an'?'beendet':'verpasst').catch(e=>console.error(ID,e))}
    const O=L.filter(f=>f.offen), n=O.reduce((s,f)=>s+f.offen,0);if(n)melde(n===1||O.length===1?O[0]:null,n===1?O[0].Z.filter(m=>m.neu).at(-1).t:`${n} neue Nachrichten`);anrufe();
  }
  const sicher=f=>(...a)=>{try{return f(...a)}catch(e){console.error(ID,e)}}; // eine Störung hier darf weder die Karte noch Foundry aufhalten
  return{anmelden,start:sicher(start),baue:sicher(baue),haenge,neueLogos:sicher(()=>{if(B&&gm())probe()}),fort(){if(B&&wahl)entwurf.set(wahl,B.feld.value);B=null}};
}
