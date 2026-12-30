// Startbildschirm des Kommlinks und die Apps Notizen, Kontakte und Gerät (beim GM: Empfang). Sie liegen über der Karte, die darunter geladen bleibt.
// Gemalt wird nur, was gerade zu sehen ist, und nur, wenn sich etwas geändert hat. Alle Texte von Menschen kommen als Text hinein, nie als HTML.
import {BEZIRKE,KEINS,stelle} from './empfang.js';
import {klage as sageFehler} from './klartext.js';
const BILD={karte:'M4 10l12-5 12 5 12-5v29l-12 5-12-5-12 5zM16 5v29M28 10v29',post:'M4 7h36v24H20l-9 8v-8H4z',notizen:'M8 4h28v36H8zM14 14h16M14 22h16M14 30h9',kontakte:'M22 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM6 40c0-9 7-14 16-14s16 5 16 14z',geraet:'M12 3h20v38H12zM12 33h20M20 37h4',empfang:'M22 40V22M12 30a14 14 0 0 1 0-18M32 12a14 14 0 0 1 0 18M6 36a22 22 0 0 1 0-30M38 6a22 22 0 0 1 0 30M22 24a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'};
const PFEIL='M27 8L13 22l14 14', HAUS='M6 21L22 7l16 14M11 18v19h22V18M18 37V26h8v11';
const KARTE={x:104,y:133,k:1.6129}; // Ausschnitt von bilder/stadt.webp: linke obere Ecke in Karteneinheiten, Pixel je Einheit (stadtbild.js)
const APPS=['karte','post','notizen','kontakte','geraet'], TEXT=4000;

export function heim(ID,{COMMLINK,EMPFANG,POST,runde,figuren,karte,ladeKarte,geladen}){
  const{el,knopf,kachel,name,spieler}=POST.teile, gm=()=>game.user.isGM, titel=k=>({karte:'Karte',post:'Nachrichten',notizen:'Notizen',kontakte:'Kontakte',geraet:gm()?'Empfang':'Gerät'})[k];
  const klage=e=>sageFehler(ID,e);
  // Holt die Karte nach vorn und tut dort etwas, sobald sie da ist. Wer inzwischen woanders ist, wird nicht zurückgeholt.
  const aufKarte=f=>{zeige('karte');ladeKarte().then(K=>{if(K&&jetzt==='karte')f(K)},()=>{}).catch(klage)}; // dass die Karte nicht lädt, hat zeige() schon gemeldet
  let weg=[]; // zuletzt benutzte Apps, für „Zurück“
  let B=null, jetzt='karte', alt='', wartet=false, filter='alle', suche='', E={t:'',id:null,ich:false}; // E: die Notiz, an der gerade geschrieben wird, übersteht das Schließen
  const kurzTag=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d.split('-').reverse().join('.'):'';
  const zweimal=(b,f,frage='Wirklich löschen?')=>{if(b.dataset.sicher)return Date.now()-b.dataset.sicher<500?null:f();const t=b.textContent;b.dataset.sicher=Date.now();b.textContent=frage;setTimeout(()=>{delete b.dataset.sicher;b.textContent=t},3000)};

  // Wo die Figuren der Runde stehen. Verborgene kommen hier gar nicht erst an, so wie auf der Karte.
  const ortVon=f=>{const o=stelle(f.x,f.y);return o.punkt||BEZIRKE[o.bez]?.[0]||'außerhalb der Stadt'};
  // In „Spiel“ schauen beim GM vielleicht alle zu: Dort steht nichts, was die Spieler nicht auch sehen
  const offenbar=()=>!gm()||COMMLINK.modus()==='leit', ortBei=(a,l)=>!offenbar()&&figuren.liste().find(f=>f.id==='a-'+a?.id)?.verborgen?'':l.ort;
  const gruppe=()=>{const L=figuren.liste().filter(f=>offenbar()||!f.verborgen), ich=COMMLINK.figur(game.user)?.id;return spieler().map(u=>COMMLINK.figur(u)).filter((a,i,A)=>a&&a.id!==ich&&A.indexOf(a)===i).map(a=>{const f=L.find(f=>f.id==='a-'+a.id&&f.da);return{n:a.name,ort:f?ortVon(f):'nicht auf der Karte'}})};
  const eigene=a=>a&&figuren.liste().find(f=>f.id==='a-'+a.id&&f.da);
  // Das LCD des Meta Link kennt nur vier Stufen seiner eigenen Farbe. Das Bild wird dafür einmal klein nachgezeichnet, das Ergebnis gemerkt.
  const LCD=new Map();
  function lcd(k,src){
    const i=k.querySelector('img');if(!i)return;const f=COMMLINK.farbe(), s=src+f, zeig=u=>{i.src=u;i.classList.add('sb-lcd')};if(LCD.has(s))return zeig(LCD.get(s));
    i.addEventListener('load',()=>{try{
      const N=58, c=i.ownerDocument.createElement('canvas'), x=c.getContext('2d',{willReadFrequently:true}), m=Math.min(i.naturalWidth,i.naturalHeight)*.74, F=[1,3,5].map(n=>parseInt(f.slice(n,n+2),16));c.width=c.height=N;x.drawImage(i,(i.naturalWidth-m)/2,(i.naturalHeight-m)*.35,m,m,0,0,N,N);
      const D=x.getImageData(0,0,N,N), d=D.data, h=[...Array(N*N).keys()].map(p=>(.3*d[p*4]+.59*d[p*4+1]+.11*d[p*4+2])*d[p*4+3]/255), S=[...h].sort((a,b)=>a-b), lo=S[S.length*.04|0], hi=Math.max(lo+1,S[S.length*.96|0]), M=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
      h.forEach((v,p)=>{const g=Math.max(0,Math.min(3,Math.floor((v-lo)/(hi-lo)*3+M[(p/N|0)%4*4+p%N%4]/16)))/3*.92+.08;for(let n=0;n<3;n++)d[p*4+n]=F[n]*g;d[p*4+3]=255});
      x.putImageData(D,0,0);const u=c.toDataURL();if(LCD.size>12)LCD.clear();LCD.set(s,u);zeig(u)}catch(e){console.warn(ID,e)}},{once:true}); // fremde Bilder darf man nicht auslesen, dann bleibt das normale
  }
  /* ---------- Startbildschirm ---------- */
  function start(d){
    const ui=COMMLINK.ui(), g=COMMLINK.geraet(), l=EMPFANG.lage(), a=COMMLINK.figur(game.user), offen=POST.offen(), n=POST.letzte(99).filter(n=>n.neu||!offen).slice(0,3), z=notizen().slice(0,3);
    const oben=el(d,'div','sb-wer1'), t=el(d,'div');t.append(el(d,'b','',g.wer));for(const[x,k]of[[ui?`${g.n}, Gerätestufe ${g.s}`:g.n,''],[gm()?'Spielleitung':l.ort,'sb-gegend']])if(x)t.append(el(d,'span',k,x));oben.append(kachel(d,g.wer,a?.img),t);if(ui){if(/^karoshi\b/i.test(g.wer))oben.dataset.zeichen='';oben.style.setProperty('--n',Math.max(4,[...g.wer].length));if(ui==='meta_link')lcd(oben.firstChild,a?.img)}
    const neu=el(d,'div','sb-neues'), bildchen=k=>{const s=el(d,'span','sb-bildchen');s.innerHTML=`<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${BILD[k]}"/></svg>`;return s};
    // Eine Zeile ist ein Text oder [Name, Text, neu]
    const kasten=(k,h,X,tu,bild=k)=>{const b=knopf(d,'sb-kasten','',tu);b.dataset.k=k;b.append(el(d,'b','',h),...X.map(x=>{if(!Array.isArray(x))return el(d,'span','',x);const z=el(d,'span',x[2]?'sb-frisch':'');z.append(el(d,'i','',x[0]),el(d,'u','',': '),el(d,'q','',x[1]));return z}));if(ui)b.prepend(bildchen(bild));neu.append(b);return b};
    const pk=kasten('post',offen?offen===1?'1 neue Nachricht':`${offen} neue Nachrichten`:'Letzte Nachrichten',!offenbar()&&n.length?['Zum Lesen „Nachrichten“ öffnen.']:n.length?n.map(n=>[n.n,(n.ich&&!gm()?'Du: ':'')+n.t,n.neu]):['Noch keine. Hier meldet sich zum Beispiel dein Schmidt.'],()=>{if(n[0])POST.waehle(n[0].id);zeige('post')});if(offen){pk.classList.add('sb-frisch');if(ui)pk.append(el(d,'span','sb-zahl',offen>99?'99+':offen))}
    kasten('notizen','Letzte Notizen',z.length?z.map(z=>z.t.replace(/\s+/g,' ')):['Noch keine. Schreib auf, was ihr euch merken wollt.'],()=>zeige('notizen'));
    const f=eigene(a), G=gruppe(), hin=f=>()=>aufKarte(K=>K.flieg(f.x,f.y,.2));
    const ok=!gm()?kasten('ort','Standort',f?[ortVon(f),l.r>=KEINS?l.da?'Kaum Signal':'Kein Signal':l.r?`Rauschen ${l.r}, Gerätestufe ${l.s}`:'Voller Empfang',EMPFANG.regel()==='zier'?'Nur Anzeige, ohne Abzug':!l.da||l.r>=KEINS?'Matrixproben nur per Kabel':l.r?`Matrixproben: ${l.r} Würfel weniger`:'Matrixproben ohne Abzug']:[!a?'Dir ist noch kein Charakter zugewiesen. Das stellt die Spielleitung in Foundry ein.':'Deine Figur steht noch nicht auf der Karte. Setz sie an einen Ort, dann siehst du hier Gegend und Empfang.'],f?hin(f):()=>zeige('karte'),'karte'):ui?kasten('ort','Karte',['Ganz Berlin','In „Leitung“ auch mit Geheimnissen'],()=>zeige('karte'),'karte'):null;
    if(ok&&!f)ok.classList.add('sb-ortlos');if(ok&&f&&ui==='erika_elite'){const h=kachel(d,g.wer,a.img);h.classList.add('sb-hier');ok.append(h)}
    kasten('runde','Team',G.length?[...G.slice(0,G.length>4?3:4).map(g=>[g.n,g.ort]),...G.length>4?[`und ${G.length-3} weitere`]:[]]:['Noch niemand sonst da'],()=>zeige('kontakte'),'kontakte');
    if(ui)kasten('geraet',titel('geraet'),gm()?['Rauschen je Bezirk und Figur']:['Glasfarbe, Töne, Empfang'],()=>zeige('geraet'),gm()?'empfang':'geraet');
    const A=el(d,'div','sb-apps');for(const k of APPS){const b=knopf(d,'sb-app','',()=>{if(k==='post')POST.uebersicht();zeige(k)});b.dataset.app=k;b.innerHTML=`<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${BILD[k==='geraet'&&gm()?'empfang':k]}"/></svg>`;b.append(el(d,'span','',titel(k)));if(k==='post'&&offen)b.append(el(d,'span','sb-zahl',offen>99?'99+':offen));A.append(b)}
    const T=el(d,'div','sb-tafel');T.style.setProperty('--pegel',l.balken/4);if(f){T.style.setProperty('--mx',Math.round((f.x-KARTE.x)*KARTE.k)+'px');T.style.setProperty('--my',Math.round((f.y-KARTE.y)*KARTE.k)+'px')}T.append(oben,neu,A);
    return[...l.da?[]:[el(d,'p','sb-ohne','Kein Netz. Nachrichten und Anrufe kommen erst wieder durch, wenn du Empfang hast. Karte und Notizen gehen weiter.')],T];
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
      if(o)f.append(knopf(d,'sb-mini',o==='Stecknadel'?'Auf der Karte zeigen':`${o} auf der Karte`,()=>aufKarte(K=>K.zeigNotiz(z))));
      if(z.mein)f.append(knopf(d,'sb-mini','Bearbeiten',()=>{E={t:z.t,id:z.id,ich:z.ich};schreibfeld();B.feld.focus()}));
      if(z.weg){const b=knopf(d,'sb-mini','Löschen',()=>zweimal(b,()=>runde.wirfWeg(z.von,z.id).catch(klage)));f.append(b)}
      n.append(f);return n});
  }
  function schreibfeld(){B.feld.value=E.t;B.form.querySelector('[data-tu=ab]').hidden=!E.id;B.form.querySelector('[data-ich=""]').textContent='Fürs Team speichern';B.form.querySelector('[data-ich="1"]').textContent='Nur für mich speichern';
    // Eine private Notiz bleibt beim Bearbeiten privat, solange man es nicht ausdrücklich anders will
    const r=B.form.querySelector('[data-ich=""]'), i=B.form.querySelector('[data-ich="1"]'), privat=!!(E.id&&E.ich);r.classList.toggle('sb-sende',!privat);i.classList.toggle('sb-sende',privat);privat?r.before(i):i.before(r)}
  async function speichere(ich){
    if(B.geht)return;if(!E.t.trim()){ui.notifications.warn('Die Notiz ist noch leer.');return}const b=B;b.geht=true;
    try{const z=E.id&&runde.notizen().find(z=>z.id===E.id&&z.mein);await runde.schreibe(z?z.id:null,z?{o:z.o,x:z.x,y:z.y,t:E.t,ich,d:z.d,z:z.z}:{o:'frei',t:E.t,ich,d:game.settings.get(ID,'datum')});E={t:'',id:null,ich:false};if(B)schreibfeld();
      if(ich&&gm()&&COMMLINK.modus()!=='leit')ui.notifications.info('Gespeichert. Deine privaten Notizen siehst du nur in „Leitung“.')}
    catch(e){klage(e)}finally{b.geht=false}
  }
  function notizSeite(d){
    if(!karte()&&notizen().some(z=>z.o&&z.o!=='frei'))ladeKarte().then(()=>bald(),klage); // die Namen der Orte kennt nur die Karte
    const kopf=el(d,'div','sb-filter');for(const[k,t]of[['alle','Alle'],['runde','Team'],['ich','Nur für mich']]){const b=knopf(d,'',t,()=>{filter=k;for(const x of kopf.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));liste()});b.setAttribute('aria-pressed',String(filter===k));kopf.append(b)}
    const s=el(d,'input');s.type='search';s.placeholder='Suchen';s.setAttribute('aria-label','Notizen durchsuchen');s.value=suche;s.addEventListener('input',()=>{suche=s.value;liste()});kopf.append(s);
    const F=B.form=el(d,'form','sb-notizform');B.feld=el(d,'textarea');B.feld.rows=3;B.feld.maxLength=TEXT;B.feld.placeholder='Neue Notiz';B.feld.setAttribute('aria-label','Notiz');B.feld.addEventListener('input',()=>{E.t=B.feld.value});
    const w=el(d,'div','sb-reihe'), r=knopf(d,'sb-sende','',()=>E.id&&E.ich?zweimal(r,()=>speichere(false),'Wirklich für alle?'):speichere(false)), i=knopf(d,'','',()=>speichere(true)), ab=knopf(d,'','Abbrechen',()=>{E={t:'',id:null,ich:false};schreibfeld()});r.dataset.ich='';i.dataset.ich='1';ab.dataset.tu='ab';w.append(r,i,ab);F.append(B.feld,w);F.addEventListener('submit',e=>e.preventDefault());schreibfeld();
    const L=B.liste=el(d,'div','sb-notizen');function liste(){L.replaceChildren(...notizListe(d))}liste();return[F,el(d,'h3','','Gespeicherte Notizen'),kopf,L];
  }

  /* ---------- Kontakte ---------- */
  function kontakte(d){
    const werte=c=>c.einfluss||c.treue?`Einfluss ${c.einfluss}, Loyalität ${c.treue}`:'';
    const zeile=(c,was,...K)=>{const z=el(d,'div','sb-kontakt'), t=el(d,'div'), k=el(d,'div','sb-reihe');const b=el(d,'b','',c.n), neu=()=>{alt='';malen()};if(c.echt)b.append(POST.stift(d,c.k,c.echt,neu));t.append(b);for(const x of was)if(x)t.append(el(d,'small','',x));const f=c.echt&&POST.namensfeld(d,c.k,c.echt,neu);if(f)t.append(f);k.append(...K);z.append(kachel(d,c.n,c.b),t,k);return z};
    const N=POST.nummern;
    if(gm()){const S=POST.adressen(), O=N.offene(), nummer=(x,was)=>{const z=zeile({n:x.n,b:''},was,knopf(d,'','Schreiben',()=>POST.alsConnection(x.u,{n:x.n,b:''})),...offenbar()?N.knoepfe(d,x):[]);if(!offenbar())return z;z.children[1].append(POST.notizfeld(d,'wer',x.u.id+'_'+x.k,'Wer ist das wirklich?','nur für die Leitung'));return z};
      const frei=!O.length?[]:!offenbar()?[el(d,'p','sb-hinweis',O.length===1?'Ein Kommcode ist neu. In „Leitung“ siehst du ihn.':`${O.length} Kommcodes sind neu. In „Leitung“ siehst du sie.`)]:[el(d,'h3','','Neue Kommcodes'),...O.map(x=>nummer(x,[`bei ${name(x.u)}`,x.was])),el(d,'p','sb-hinweis','Der Spieler kann schon schreiben und anrufen. Bei „Geht nie ran“ klingelt es bei ihm ins Leere, du bekommst keine Meldung mehr. „Kommcode ist tot“ merkt er beim nächsten Versuch. Antwortest du selbst, stimmt der Kommcode.'),el(d,'h3','','Spieler')];return S.length?frei.concat(S.flatMap(s=>{const l=EMPFANG.lage(s.u);return[zeile(s,[`${ortBei(COMMLINK.figur(s.u),l)||'nicht auf der Karte'}, ${l.da?l.r?'Rauschen '+l.r:'voller Empfang':'kein Netz'}`]),...s.L.map(c=>{const z=zeile(c,[c.genannt&&offenbar()?`dort „${c.genannt}“`:'',c.was,werte(c)],knopf(d,'','Schreiben',()=>POST.alsConnection(s.u,c)));z.classList.add('sb-unter');return z}),...N.alle(s.u).filter(x=>offenbar()?x.ok!==null:x.ok).map(x=>{const z=nummer(x,['Kommcode',x.was]);z.classList.add('sb-unter');return z})]})):[el(d,'p','sb-hinweis','In dieser Welt gibt es noch keine Spieler.')]}
    const L=POST.adressen().filter(c=>!(x=>x?.tot&&x.weiss)(N.von(game.user,c.k))), T=[['connection','Connections'],['nummer','Gespeicherte Kommcodes'],['runde','Team'],['andere','Weitere']];
    const speichern=N.klappe(d,()=>{alt='';malen()}), tot=N.tote().map(x=>zeile({n:x.n,b:''},[x.was,'Kein Anschluss unter diesem Kommcode'],N.weg(d,x.k)));
    if(!L.length)return[...speichern,el(d,'p','sb-hinweis','Noch keine Kontakte. Connections aus deinem Charakterbogen stehen hier von selbst.')];
    return[...speichern,...T.flatMap(([a,t])=>{const l=L.filter(c=>c.art===a);return l.length?[el(d,'h3','',t),...l.map(c=>zeile(c,[c.echt!==c.n?(c.art==='connection'?'im Bogen: ':'eingetragen als ')+c.echt:'',['connection','nummer'].includes(c.art)?c.was:'',werte(c)],knopf(d,'','Schreiben',()=>{POST.waehle(c.id);zeige('post')}),knopf(d,'','Anrufen',()=>POST.ruf(c.id)),...c.art==='nummer'?[N.weg(d,c.k)]:[]))]:[]}),...tot.length?[el(d,'h3','','Tote Kommcodes'),...tot]:[]];
  }

  /* ---------- Gerät der eigenen Figur ---------- */
  function geraet(d){
    const g=COMMLINK.geraet(), l=EMPFANG.lage(), D=el(d,'dl'), dazu=(t,w)=>D.append(el(d,'dt','',t),el(d,'dd','',w));
    if(g.n){dazu('Gerätestufe',g.s||'nicht eingetragen');if(g.d||g.f2)dazu('Datenverarbeitung/Firewall',`${g.d}/${g.f2}`);if(g.slots||g.d||g.f2)dazu('Programmslots',String(g.slots))}
    if(g.res)dazu('Lebende Persona',`Gerätestufe ${g.res}`);
    if(l.ort)dazu('Gegend',l.ort);dazu('Rauschen',l.r>=KEINS?l.da?'kaum Signal':'kein Signal':String(l.r));dazu('Matrixproben am Standort',EMPFANG.regel()==='zier'?'ohne Abzug, Rauschen ist nur Anzeige':!l.da||l.r>=KEINS?'über Funk nicht möglich, per Kabel schon':l.r?`${l.r} Würfel weniger, per Kabel ohne Abzug`:'ohne Abzug');
    const farben=el(d,'div','sb-reihe');for(const[k,[n]]of Object.entries(COMMLINK.GLAS)){const b=knopf(d,'',n,()=>COMMLINK.setzeGlas(k));b.setAttribute('aria-pressed',String(COMMLINK.glas()===k));farben.append(b)}
    const flackern=el(d,'div','sb-reihe');for(const[k,n]of[['aus','Aus'],['dezent','Dezent'],['kraeftig','Kräftig']]){const b=knopf(d,'',n,()=>game.settings.set(ID,'flackern',k));b.dataset.fl=k;b.setAttribute('aria-pressed',String(game.settings.get(ID,'flackern')===k));flackern.append(b)}
    const schalter=(t,k)=>{const w=el(d,'label','sb-schalter'), i=el(d,'input');i.type='checkbox';i.checked=game.settings.get(ID,k);i.addEventListener('change',()=>game.settings.set(ID,k,i.checked));w.append(i,t);return w};
    const quelle=l.fest?'So viel Rauschen misst dein Kommlink gerade.':!l.ort&&!l.r?'Deine Figur steht nicht auf der Karte, darum gibt es kein Rauschen.':EMPFANG.regel()==='zier'?'Der Empfang ist in dieser Runde nur Anzeige.':'Rauschen kommt aus der Gegend, in der deine Figur auf der Karte steht. Die Werte je Bezirk sind eine Hausregel nach dem Schattenkompendium, S. 166. Ist das Rauschen höher als die Gerätestufe, flimmert dein Kommlink, aber Nachrichten und Anrufe gehen durch.';
    return[el(d,'h3','',g.n||'Kein Kommlink im Charakterbogen'),...g.n||g.res?[]:[el(d,'p','sb-hinweis','Trag im Bogen ein Kommlink ein, dann zeigt das Fenster dein Modell. Bis dahin zählt Gerätestufe 1.')],D,el(d,'p','sb-hinweis',quelle),el(d,'h3','','Glasfarbe'),farben,el(d,'h3','','Flackern bei schlechtem Empfang'),flackern,schalter('Oberfläche passend zum Kommlink','oberflaeche'),schalter('Rahmen um die Karte','rahmen'),schalter('Klingelt hörbar','ton')];
  }
  /* ---------- Empfang, nur für den GM ---------- */
  function empfang(d){
    const wahl=(jetzt,auto,tu,was,kein='Kein Signal')=>{const s=el(d,'select');s.setAttribute('aria-label',was);for(const[v,t]of[['',auto],...[0,1,2,3,4,5,6].map(n=>[n,n?'Rauschen '+n:'Kein Rauschen']),[KEINS,kein]]){const o=el(d,'option','',t);o.value=v;s.append(o)}s.value=jetzt??'';s.addEventListener('change',()=>tu(s.value===''?NaN:+s.value).catch(klage));return s};
    const W=game.settings.get(ID,'empfang')??{}, zeile=(b,k,s)=>{const z=el(d,'div','sb-kontakt sb-wertzeile'), t=el(d,'div');t.append(el(d,'b','',b),...k?[el(d,'small','',k)]:[]);z.append(t,s);return z};
    const S=spieler().filter(u=>COMMLINK.figur(u)), r=el(d,'div','sb-reihe');for(const[k,t]of[['gegend','Auch in schlechten Gegenden'],['buch','Nur wo es im Buch steht'],['zier','Nur Anzeige, ohne Folgen']]){const b=knopf(d,'',t,()=>game.settings.set(ID,'empfangregel',k));b.setAttribute('aria-pressed',String(EMPFANG.regel()===k));r.append(b)}
    return[el(d,'h3','','Wo rauscht es?'),r,el(d,'h3','','Figuren'),...S.length?S.map(u=>{const l=EMPFANG.lage(u), a=COMMLINK.figur(u);return zeile(a.name,`${ortBei(a,l)||'nicht auf der Karte'}, Gerätestufe ${l.s}, ${l.r>=KEINS?l.da?'kaum Signal':'kein Signal':'Rauschen '+l.r}: ${!l.da?'kein Netz':l.r>l.s?'flimmert, Netz ist da':'Netz ist da'}`,wahl(W.fig?.[a.id],'Nach der Gegend',v=>EMPFANG.setze('fig',a.id,v),'Rauschen für '+a.name))}):[el(d,'p','sb-hinweis','Noch hat kein Spieler einen Charakter.')],
      el(d,'p','sb-hinweis',EMPFANG.regel()==='zier'?'Zurzeit ist alles nur Anzeige, auch feste Werte trennen das Netz nicht.':'Gegenden lassen ein Kommlink nur flimmern. Gibst du einer Figur hier selbst mehr Rauschen, als ihre Gerätestufe verträgt, ist ihr Netz ganz weg: Nachrichten warten, und Anrufe kommen nicht durch.'),el(d,'h3','','Bezirke'),el(d,'p','sb-hinweis','Hausregel nach dem Schattenkompendium, S. 166: Arme Gegenden mit Sicherheitsstufe C bis E geben 1. Bezirke, die bis Z reichen, geben 2, das ist geschätzt. Laut „Berlin 2080“ haben Brunnenkiez und Schlüters kein Signal, hier flimmert es dort am stärksten, Kanazuri-dori und Q-Mall sind Spamzonen. Deren Stärke 3 und 2 ist ebenfalls geschätzt.'),
      ...Object.entries(BEZIRKE).map(([k,[n,v]])=>zeile(n,'',wahl(W.bez?.[k],v?'Rauschen '+v+' (Vorgabe)':'Kein Rauschen (Vorgabe)',x=>EMPFANG.setze('bez',k,x),'Rauschen in '+n,'Stärkstes Flimmern')))];
  }

  /* ---------- Rahmen der Apps ---------- */
  const SEITEN={start,notizen:notizSeite,kontakte,geraet:d=>gm()?empfang(d):geraet(d)};
  const einstellungen=['oberflaeche','rahmen','glas','ton','flackern','empfang','empfangregel','datum'];
  // Woran man merkt, dass die offene Seite neu gemalt werden muss
  const stand=()=>jetzt==='notizen'?JSON.stringify([notizen(),!!karte()]):jetzt==='start'?JSON.stringify([offenbar(),EMPFANG.regel(),COMMLINK.ui(),COMMLINK.farbe(),COMMLINK.geraet(),eigene(COMMLINK.figur(game.user)),EMPFANG.lage(),COMMLINK.figur(game.user)?.img,POST.letzte(99),POST.offen(),notizen().slice(0,3).map(z=>z.t),gruppe()]):jetzt==='kontakte'?JSON.stringify([offenbar(),...POST.adressen().map(({u,o,L,...r})=>[r,L,u&&EMPFANG.lage(u),u&&POST.nummern.alle(u).map(x=>[x.k,x.ok,x.tot,POST.notiz('wer',u.id+'_'+x.k)])]),gm()?0:POST.nummern.alle(game.user).map(x=>[x.k,x.ok,x.tot,x.weiss])]):JSON.stringify([offenbar(),COMMLINK.geraet(),gm()?spieler().map(u=>[name(u),EMPFANG.lage(u)]):EMPFANG.lage(),einstellungen.map(k=>game.settings.get(ID,k))]);
  function male(neu){
    wartet=false;if(!B||B.E.hidden)return;const s=stand();if(!neu&&s===alt)return;alt=s;const d=B.E.ownerDocument;
    if(jetzt==='notizen'&&E.id&&E.ich&&gm()&&COMMLINK.modus()!=='leit'){E={t:'',id:null,ich:false};if(!neu)schreibfeld()} // in „Spiel“ schauen vielleicht alle zu
    if(!neu&&jetzt==='notizen')return B.liste.replaceChildren(...notizListe(d)); // das Schreibfeld bleibt, wie es ist
    const oben=neu?0:B.E.scrollTop, setze=()=>B.E.replaceChildren(...jetzt==='start'?SEITEN.start(d):[el(d,'h2','',titel(jetzt)),...SEITEN[jetzt](d)]);
    if(neu)setze();else POST.mitFokus(d,B.E,setze);B.E.scrollTop=oben;
  }
  const sicher=f=>(...a)=>{try{return f(...a)}catch(e){console.error(ID,e)}}, malen=sicher(male);
  const bald=()=>{if(!wartet&&B&&!B.E.hidden){wartet=true;queueMicrotask(()=>malen())}};
  // Leiste unten: Zurück, Start und alle Apps. Auf dem Startbildschirm stehen die Apps schon groß da, darum fehlen sie dort in der Leiste.
  function leiste(d){
    const N=el(d,'nav','sb-nav'), taste=(b,k,p,t)=>{b.innerHTML=`<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${p}"/></svg>`;b.append(el(d,'span','sb-wort',t));b.title=t;b.setAttribute('aria-label',t);if(k)b.dataset.nav=k;N.append(b);return b};
    N.setAttribute('aria-label','Apps im Kommlink');B.zurueck=taste(knopf(d,'sb-tab sb-zurueck','',zurueck),'',PFEIL,'Zurück');taste(knopf(d,'sb-tab','',()=>zeige('start')),'start',HAUS,'Start');
    for(const k of APPS){const p=k==='post'?POST.reiter():null, b=taste(p?.b??knopf(d,'sb-tab','',()=>zeige(k)),k,BILD[k==='geraet'&&gm()?'empfang':k],titel(k));if(p)b.append(p.zahl)}
    return N;
  }
  const zurueck=()=>{if(POST.raus(true))return;zeige(weg.pop()??'start',true)};
  function zeige(k,rueck){
    if(!B)return;if(k!=='start'&&!APPS.includes(k))k='start';if(!rueck&&k!==jetzt&&B.da){weg.push(jetzt);if(weg.length>20)weg.shift()}B.da=true;if(k!=='karte')karte()?.waehleAb?.();jetzt=k;const d=B.E.ownerDocument, vorher=d.activeElement;
    B.zurueck.disabled=!weg.length&&k==='start';for(const b of B.nav.querySelectorAll('[data-nav]'))b.setAttribute('aria-pressed',String(b.dataset.nav===k));
    B.E.hidden=k==='karte'||k==='post';B.E.dataset.app=k;B.wurzel.dataset.app=k;if(k==='karte'&&!karte()){B.app.laden().catch(klage);if(rueck!=='neu')COMMLINK.schalteEin(B.wurzel.querySelector('.window-content'),B.app)}POST.schalte(k==='post');malen(true);
    if(vorher&&vorher!==d.body&&(!vorher.isConnected||B.wurzel.contains(vorher)&&(!vorher.offsetParent||vorher.disabled)))([...B.wurzel.querySelectorAll('.sb-rueck')].find(e=>k==='post'&&e.offsetParent)??B.nav.querySelector(`[data-nav=${k}]`))?.focus({preventScroll:true}); // die benutzte Taste ist weg, die Tastatur macht in der Leiste weiter
    if(B.gemerkt!==k)game.settings.set(ID,'app',B.gemerkt=k);
  }
  function baue(app){
    const L=app.element?.querySelector('.sb-leiste');if(!L)return;const d=L.ownerDocument, H=el(d,'div','sb-heim');H.hidden=true;B={app,E:H,wurzel:app.element};
    L.querySelector('.sb-start-knopf').addEventListener('click',()=>{if(!app.minimized)zeige('start')});B.nav=leiste(d);haenge(app.element.querySelector('.window-content'));
    const zuletzt=B.gemerkt=game.settings.get(ID,'app');zeige(gm()&&!geladen()?'karte':gm()&&zuletzt==='post'?'start':zuletzt,'neu'); // ohne Paket zeigt die Karte dem GM, wie er es lädt
  }
  const haenge=I=>{if(B&&I){I.prepend(B.E);I.append(B.nav)}};
  function anmelden(){
    game.settings.register(ID,'app',{scope:'client',config:false,type:String,default:'start'}); // zuletzt benutzte App
    for(const h of['updateUser','updateActor','createItem','updateItem','deleteItem'])Hooks.on(h,bald);Hooks.on('clientSettingChanged',k=>{if(String(k).startsWith(ID+'.'))bald()});
  }
  return{anmelden,baue:sicher(baue),haenge,zeige:sicher(zeige),bald,fort(){B=null;alt='';weg=[]}};
}
