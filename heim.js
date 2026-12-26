// Startbildschirm des Commlinks und die Apps Notizen, Kontakte und Gerät (beim GM: Empfang). Sie liegen über der Karte, die darunter geladen bleibt.
// Gemalt wird nur, was gerade zu sehen ist, und nur, wenn sich etwas geändert hat. Alle Texte von Menschen kommen als Text hinein, nie als HTML.
import {BEZIRKE,KEINS,stelle} from './empfang.js';
const BILD={karte:'M4 10l12-5 12 5 12-5v29l-12 5-12-5-12 5zM16 5v29M28 10v29',post:'M4 7h36v24H20l-9 8v-8H4z',notizen:'M8 4h28v36H8zM14 14h16M14 22h16M14 30h9',kontakte:'M22 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM6 40c0-9 7-14 16-14s16 5 16 14z',geraet:'M12 3h20v38H12zM12 33h20M20 37h4',empfang:'M22 40V22M12 30a14 14 0 0 1 0-18M32 12a14 14 0 0 1 0 18M6 36a22 22 0 0 1 0-30M38 6a22 22 0 0 1 0 30M22 24a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'};
const APPS=['karte','post','notizen','kontakte','geraet'], TEXT=4000;

export function heim(ID,{COMMLINK,EMPFANG,POST,runde,figuren,karte,geladen}){
  const{el,knopf,kachel,name,spieler}=POST.teile, gm=()=>game.user.isGM, titel=k=>({karte:'Karte',post:'Nachrichten',notizen:'Notizen',kontakte:'Kontakte',geraet:gm()?'Empfang':'Gerät'})[k];
  const klage=e=>{console.error(ID,e);ui.notifications.error('Das hat nicht geklappt: '+e.message)};
  let B=null, jetzt='karte', alt='', wartet=false, filter='alle', suche='', E={t:'',id:null,ich:false}; // E: die Notiz, an der gerade geschrieben wird, übersteht das Schließen
  const kurzTag=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d.split('-').reverse().join('.'):'';
  const zweimal=(b,f)=>{if(b.dataset.sicher)return f();const t=b.textContent;b.dataset.sicher='1';b.textContent='Wirklich löschen?';setTimeout(()=>{delete b.dataset.sicher;b.textContent=t},3000)};

  // Wo die Figuren der Runde stehen. Verborgene kommen hier gar nicht erst an, so wie auf der Karte.
  const ortVon=f=>{const o=stelle(f.x,f.y);return o.punkt||BEZIRKE[o.bez]?.[0]||'außerhalb der Stadt'};
  const gruppe=()=>{const L=figuren.liste(), ich=game.user.character?.id;return spieler().map(u=>COMMLINK.figur(u)).filter((a,i,A)=>a&&a.id!==ich&&A.indexOf(a)===i).map(a=>{const f=L.find(f=>f.id==='a-'+a.id&&f.da);return{n:a.name,ort:f?ortVon(f):'nicht auf der Karte'}})};
  const eigene=a=>a&&figuren.liste().find(f=>f.id==='a-'+a.id&&f.da);
  /* ---------- Startbildschirm ---------- */
  function start(d){
    const g=COMMLINK.geraet(), l=EMPFANG.lage(), a=COMMLINK.figur(game.user), n=POST.letzte(3), z=notizen().slice(0,3), offen=POST.offen();
    const oben=el(d,'div','sb-wer1'), t=el(d,'div');t.append(el(d,'b','',g.wer));for(const x of[g.n,gm()?'Spielleitung':l.ort])if(x)t.append(el(d,'span','',x));oben.append(kachel(d,g.wer,a?.img),t);
    const neu=el(d,'div','sb-neues'), kasten=(k,h,X,tu)=>{const b=knopf(d,'sb-kasten','',tu);b.dataset.k=k;b.append(el(d,'b','',h),...X.map(x=>el(d,'span','',x)));neu.append(b)};
    kasten('post','Letzte Nachrichten',n.length?n.map(n=>`${n.ich?'An ':''}${n.n}: ${n.t}`):['Noch keine. Hier meldet sich zum Beispiel dein Schmidt.'],()=>{if(n[0])POST.waehle(n[0].id);zeige('post')});
    kasten('notizen','Letzte Notizen',z.length?z.map(z=>z.t.replace(/\s+/g,' ')):['Noch keine. Schreib auf, was ihr euch merken wollt.'],()=>zeige('notizen'));
    const f=eigene(a), G=gruppe(), hin=f=>()=>{zeige('karte');try{karte()?.flieg(f.x,f.y,.2)}catch(e){klage(e)}};
    if(!gm())kasten('ort','Standort',f?[ortVon(f),l.r>=KEINS?'Kein Signal':l.r?`Rauschen ${l.r}, Gerätestufe ${l.s}`:'Voller Empfang',l.r>l.s?'Keine Matrixproben möglich':l.r?`Matrixproben: ${l.r} Würfel weniger`:'Matrixproben ohne Abzug']:['Deine Figur steht noch nicht auf der Karte. Setz sie an einen Ort, dann siehst du hier Gegend und Empfang.'],f?hin(f):()=>zeige('karte'));
    kasten('runde','Runde',G.length?G.map(g=>`${g.n}: ${g.ort}`):['Noch niemand sonst da'],()=>zeige('kontakte'));
    const A=el(d,'div','sb-apps');for(const k of APPS){const b=knopf(d,'sb-app','',()=>zeige(k));b.dataset.app=k;b.innerHTML=`<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${BILD[k==='geraet'&&gm()?'empfang':k]}"/></svg>`;b.append(el(d,'span','',titel(k)));if(k==='post'&&offen)b.append(el(d,'span','sb-zahl',offen>99?'99+':offen));A.append(b)}
    return[...l.da?[]:[el(d,'p','sb-ohne','Kein Netz. Nachrichten und Anrufe kommen erst wieder durch, wenn du Empfang hast. Karte und Notizen gehen weiter.')],oben,neu,A];
  }

  /* ---------- Notizen ---------- */
  // Eigene private Notizen zeigt der GM nur in „Leitung“, weil in „Spiel“ vielleicht alle auf seinen Schirm schauen
  const notizen=()=>runde.notizen().filter(z=>!z.ich||!gm()||COMMLINK.modus()==='leit').reverse();
  const woZu=z=>{const K=karte();try{if(z.o==='frei')return null;if(z.o)return K?.gibt(z.o)?K.name(z.o):null;return Number.isFinite(z.x)?'Stecknadel':null}catch{return null}};
  function notizListe(d){
    const q=suche.trim().toLowerCase(), A=notizen(), L=A.filter(z=>(filter==='alle'||(filter==='ich')===z.ich)&&(!q||`${z.t} ${z.name} ${woZu(z)??''}`.toLowerCase().includes(q)));
    if(!L.length)return[el(d,'p','sb-hinweis',A.length?'Dazu gibt es keine Notiz.':'Noch keine Notizen. Schreib oben die erste, oder setz auf der Karte eine Stecknadel.')];
    return L.slice(0,200).map(z=>{
      const n=el(d,'article','sb-notiz'), f=el(d,'footer'), o=woZu(z);if(/^#[0-9a-f]{6}$/i.test(z.farbe))n.style.setProperty('--f',z.farbe);n.append(el(d,'p','',z.t));
      f.append(el(d,'span','',[z.mein&&!gm()?'Du':z.name,kurzTag(z.d),z.ich?'nur für dich':''].filter(Boolean).join(', ')));
      if(o)f.append(knopf(d,'sb-mini',o==='Stecknadel'?'Auf der Karte zeigen':`${o} auf der Karte`,()=>{zeige('karte');try{karte()?.zeigNotiz(z)}catch(e){klage(e)}}));
      if(z.mein)f.append(knopf(d,'sb-mini','Bearbeiten',()=>{E={t:z.t,id:z.id,ich:z.ich};schreibfeld();B.feld.focus()}));
      if(z.weg){const b=knopf(d,'sb-mini','Löschen',()=>zweimal(b,()=>runde.wirfWeg(z.von,z.id).catch(klage)));f.append(b)}
      n.append(f);return n});
  }
  function schreibfeld(){B.feld.value=E.t;B.form.querySelector('[data-tu=ab]').hidden=!E.id;B.form.querySelector('[data-ich=""]').textContent=E.id?'Speichern für die Runde':'Für die Runde';B.form.querySelector('[data-ich="1"]').textContent=E.id?'Speichern nur für mich':'Nur für mich'}
  async function speichere(ich){
    if(B.geht)return;const b=B;b.geht=true;
    try{const z=E.id&&runde.notizen().find(z=>z.id===E.id&&z.mein);await runde.schreibe(z?z.id:null,z?{o:z.o,x:z.x,y:z.y,t:E.t,ich,d:z.d,z:z.z}:{o:'frei',t:E.t,ich,d:game.settings.get(ID,'datum')});E={t:'',id:null,ich:false};if(B)schreibfeld();
      if(ich&&gm()&&COMMLINK.modus()!=='leit')ui.notifications.info('Gespeichert. Deine privaten Notizen siehst du nur in „Leitung“.')}
    catch(e){ui.notifications.warn(e.message)}finally{b.geht=false}
  }
  function notizSeite(d){
    const kopf=el(d,'div','sb-filter');for(const[k,t]of[['alle','Alle'],['runde','Runde'],['ich','Nur für mich']]){const b=knopf(d,'',t,()=>{filter=k;for(const x of kopf.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));liste()});b.setAttribute('aria-pressed',String(filter===k));kopf.append(b)}
    const s=el(d,'input');s.type='search';s.placeholder='Suchen';s.setAttribute('aria-label','Notizen durchsuchen');s.value=suche;s.addEventListener('input',()=>{suche=s.value;liste()});kopf.append(s);
    const F=B.form=el(d,'form','sb-notizform');B.feld=el(d,'textarea');B.feld.rows=3;B.feld.maxLength=TEXT;B.feld.placeholder='Neue Notiz';B.feld.setAttribute('aria-label','Notiz');B.feld.addEventListener('input',()=>{E.t=B.feld.value});
    const w=el(d,'div','sb-reihe'), r=knopf(d,'sb-sende','',()=>speichere(false)), i=knopf(d,'','',()=>speichere(true)), ab=knopf(d,'','Abbrechen',()=>{E={t:'',id:null,ich:false};schreibfeld()});r.dataset.ich='';i.dataset.ich='1';ab.dataset.tu='ab';w.append(r,i,ab);F.append(B.feld,w);F.addEventListener('submit',e=>e.preventDefault());schreibfeld();
    const L=B.liste=el(d,'div','sb-notizen');function liste(){L.replaceChildren(...notizListe(d))}liste();return[F,kopf,L];
  }

  /* ---------- Kontakte ---------- */
  function kontakte(d){
    const werte=c=>c.einfluss||c.treue?`Einfluss ${c.einfluss}, Loyalität ${c.treue}`:'';
    const zeile=(c,was,...K)=>{const z=el(d,'div','sb-kontakt'), t=el(d,'div'), k=el(d,'div','sb-reihe');t.append(el(d,'b','',c.n));for(const x of was)if(x)t.append(el(d,'small','',x));k.append(...K);z.append(kachel(d,c.n,c.b),t,k);return z};
    if(gm()){const S=POST.adressen();return S.length?S.flatMap(s=>{const l=EMPFANG.lage(s.u);return[zeile(s,[`${l.ort||'nicht auf der Karte'}, ${l.da?l.r?'Rauschen '+l.r:'voller Empfang':'kein Netz'}`]),...s.L.map(c=>{const z=zeile(c,[c.was,werte(c)],knopf(d,'','Schreiben',()=>POST.alsConnection(s.u,c)));z.classList.add('sb-unter');return z})]}):[el(d,'p','sb-hinweis','In dieser Welt gibt es noch keine Spieler.')]}
    const L=POST.adressen(), T=[['connection','Connections'],['runde','Runde'],['andere','Haben dir geschrieben']];
    if(!L.length)return[el(d,'p','sb-hinweis','Noch keine Kontakte. Connections aus deinem Charakterbogen stehen hier von selbst.')];
    return T.flatMap(([a,t])=>{const l=L.filter(c=>c.art===a);return l.length?[el(d,'h3','',t),...l.map(c=>zeile(c,[c.art==='connection'?c.was:'',werte(c)],knopf(d,'','Schreiben',()=>{POST.waehle(c.id);zeige('post')}),...c.o?[]:[knopf(d,'','Anrufen',()=>POST.ruf(c.id))]))]:[]});
  }

  /* ---------- Gerät der eigenen Figur ---------- */
  function geraet(d){
    const g=COMMLINK.geraet(), l=EMPFANG.lage(), D=el(d,'dl'), dazu=(t,w)=>D.append(el(d,'dt','',t),el(d,'dd','',w));
    if(g.n){dazu('Gerätestufe',g.s||'nicht eingetragen');if(g.d||g.f2)dazu('Datenverarbeitung/Firewall',`${g.d}/${g.f2}`);if(g.slots)dazu('Programmslots',g.slots)}
    if(l.ort)dazu('Gegend',l.ort);dazu('Rauschen',l.r>=KEINS?'kein Signal':String(l.r));dazu('Matrixproben',l.r>l.s?'nicht möglich':l.r?`${l.r} Würfel weniger`:'ohne Abzug');
    const farben=el(d,'div','sb-reihe');for(const[k,[n]]of Object.entries(COMMLINK.GLAS)){const b=knopf(d,'',n,()=>COMMLINK.setzeGlas(k));b.setAttribute('aria-pressed',String(COMMLINK.glas()===k));farben.append(b)}
    const schalter=(t,k)=>{const w=el(d,'label','sb-schalter'), i=el(d,'input');i.type='checkbox';i.checked=game.settings.get(ID,k);i.addEventListener('change',()=>game.settings.set(ID,k,i.checked));w.append(i,t);return w};
    const quelle=l.fest?'Den Wert hat die Spielleitung für dich festgelegt.':!l.ort&&!l.r?'Deine Figur steht nicht auf der Karte, darum gibt es kein Rauschen.':EMPFANG.regel()==='zier'?'Der Empfang ist in dieser Runde nur Anzeige.':'Rauschen kommt aus der Gegend, in der deine Figur auf der Karte steht. Die Werte je Bezirk sind eine Hausregel. Ist das Rauschen höher als die Gerätestufe, hast du kein Netz (Grundregelwerk, S. 177).';
    return[el(d,'h3','',g.n||'Kein Kommlink im Charakterbogen'),...g.n?[]:[el(d,'p','sb-hinweis','Trag im Bogen ein Kommlink ein, dann zeigt das Fenster dein Modell. Bis dahin zählt Gerätestufe 1.')],D,el(d,'p','sb-hinweis',quelle),el(d,'h3','','Glasfarbe'),farben,schalter('Rahmen um die Karte','rahmen'),schalter('Klingelt hörbar','ton')];
  }
  /* ---------- Empfang, nur für den GM ---------- */
  function empfang(d){
    const wahl=(jetzt,auto,tu,was)=>{const s=el(d,'select');s.setAttribute('aria-label',was);for(const[v,t]of[['',auto],...[0,1,2,3,4,5,6].map(n=>[n,n?'Rauschen '+n:'Kein Rauschen']),[KEINS,'Kein Signal']]){const o=el(d,'option','',t);o.value=v;s.append(o)}s.value=jetzt??'';s.addEventListener('change',()=>tu(s.value===''?NaN:+s.value).catch(klage));return s};
    const W=game.settings.get(ID,'empfang')??{}, zeile=(b,k,s)=>{const z=el(d,'div','sb-kontakt sb-wertzeile'), t=el(d,'div');t.append(el(d,'b','',b),...k?[el(d,'small','',k)]:[]);z.append(t,s);return z};
    const S=spieler().filter(u=>COMMLINK.figur(u)), r=el(d,'div','sb-reihe');for(const[k,t]of[['gegend','Auch in schlechten Gegenden'],['buch','Nur wo es im Buch steht'],['zier','Nur Anzeige, ohne Folgen']]){const b=knopf(d,'',t,()=>game.settings.set(ID,'empfangregel',k));b.setAttribute('aria-pressed',String(EMPFANG.regel()===k));r.append(b)}
    return[el(d,'h3','','Wo rauscht es?'),r,el(d,'h3','','Figuren'),...S.length?S.map(u=>{const l=EMPFANG.lage(u), a=COMMLINK.figur(u);return zeile(a.name,`${l.ort||'nicht auf der Karte'}, Gerätestufe ${l.s}, ${l.r>=KEINS?'kein Signal':'Rauschen '+l.r}: ${l.r<=l.s?'Netz ist da':'kein Netz'}`,wahl(W.fig?.[a.id],'Nach der Gegend',v=>EMPFANG.setze('fig',a.id,v),'Rauschen für '+a.name))}):[el(d,'p','sb-hinweis','Noch hat kein Spieler einen Charakter.')],
      el(d,'h3','','Bezirke'),el(d,'p','sb-hinweis','Hausregel nach der Sicherheitsstufe: C gibt 1, D gibt 2, E gibt 3, Z gibt 4. Gemischte Bezirke sind geschätzt, das Buch nennt keine Werte. Brunnenkiez und Schlüters haben kein Signal, Kanazuri-dori und Q-Mall sind Spamzonen.'),
      ...Object.entries(BEZIRKE).map(([k,[n,v]])=>zeile(n,'',wahl(W.bez?.[k],v?'Rauschen '+v+' (Vorgabe)':'Kein Rauschen (Vorgabe)',x=>EMPFANG.setze('bez',k,x),'Rauschen in '+n)))];
  }

  /* ---------- Rahmen der Apps ---------- */
  const SEITEN={start,notizen:notizSeite,kontakte,geraet:d=>gm()?empfang(d):geraet(d)};
  const einstellungen=['rahmen','glas','ton','empfang','empfangregel','datum'];
  // Woran man merkt, dass die offene Seite neu gemalt werden muss
  const stand=()=>jetzt==='notizen'?JSON.stringify([notizen(),!!karte()]):jetzt==='start'?JSON.stringify([COMMLINK.geraet(),EMPFANG.lage(),COMMLINK.figur(game.user)?.img,POST.letzte(3),POST.offen(),notizen().slice(0,3).map(z=>z.t),gruppe()]):jetzt==='kontakte'?JSON.stringify(POST.adressen().map(({u,o,L,...r})=>[r,L,u&&EMPFANG.lage(u)])):JSON.stringify([COMMLINK.geraet(),gm()?spieler().map(u=>[name(u),EMPFANG.lage(u)]):EMPFANG.lage(),einstellungen.map(k=>game.settings.get(ID,k))]);
  function male(neu){
    wartet=false;if(!B||B.E.hidden)return;const s=stand();if(!neu&&s===alt)return;alt=s;const d=B.E.ownerDocument;
    if(!neu&&jetzt==='notizen')return B.liste.replaceChildren(...notizListe(d)); // das Schreibfeld bleibt, wie es ist
    const oben=neu?0:B.E.scrollTop, F=B.E.contains(d.activeElement)?[...B.E.querySelectorAll('button,select,input')].indexOf(d.activeElement):-1;
    B.E.replaceChildren(...jetzt==='start'?SEITEN.start(d):[el(d,'h2','',titel(jetzt)),...SEITEN[jetzt](d)]);B.E.scrollTop=oben;if(F>=0&&!neu)B.E.querySelectorAll('button,select,input')[F]?.focus({preventScroll:true});
  }
  const sicher=f=>(...a)=>{try{return f(...a)}catch(e){console.error(ID,e)}}, malen=sicher(male);
  const bald=()=>{if(!wartet&&B&&!B.E.hidden){wartet=true;queueMicrotask(()=>malen())}};
  function zeige(k){
    if(!B)return;if(k!=='start'&&!APPS.includes(k))k='start';jetzt=k;B.E.hidden=k==='karte'||k==='post';B.E.dataset.app=k;B.name.textContent=k==='start'||k==='karte'||k==='post'?'':titel(k);B.wurzel.dataset.app=k;POST.schalte(k==='post');malen(true);
    if(game.settings.get(ID,'app')!==k)game.settings.set(ID,'app',k);
  }
  function baue(app){
    const L=app.element?.querySelector('.sb-leiste');if(!L)return;const d=L.ownerDocument, H=el(d,'div','sb-heim');H.hidden=true;B={app,E:H,wurzel:app.element,name:el(d,'span','sb-appname')};
    L.querySelector('.sb-start-knopf').addEventListener('click',()=>zeige('start'));L.querySelector('.sb-start-knopf').after(B.name);haenge(app.element.querySelector('.window-content'));
    zeige(gm()&&!geladen()?'karte':game.settings.get(ID,'app')); // ohne Paket zeigt die Karte dem GM, wie er es lädt
  }
  const haenge=I=>{if(B&&I)I.prepend(B.E)};
  function anmelden(){
    game.settings.register(ID,'app',{scope:'client',config:false,type:String,default:'start'}); // zuletzt benutzte App
    for(const h of['updateUser','updateActor','createItem','updateItem','deleteItem'])Hooks.on(h,bald);Hooks.on('clientSettingChanged',k=>{if(String(k).startsWith(ID+'.'))bald()});
  }
  return{anmelden,baue:sicher(baue),haenge,zeige:sicher(zeige),bald,fort(){B=null;alt=''}};
}
