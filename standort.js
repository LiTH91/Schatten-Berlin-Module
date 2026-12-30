// Standorte in Nachrichten: ein Ort der Karte, ein freier Punkt oder die eigene Position hängt als Feld l an der Nachricht.
//   l={o?:Kennung des Orts,n:Name,s:Zeile darunter,x,y,b?:Kennung des Bezirks}   Mit b ist nur der Bezirk gemeint, x und y sind dann seine Mitte. Name und Stelle stehen dabei, damit die Karte auch ohne geladene Stadtkarte lesbar bleibt
import {BEZIRKE,stelle} from './empfang.js';
import {GRENZEN} from './gebiete.js';
const BILD={x:104,y:133,k:1.6129,w:1600,h:1100}; // Ausschnitt von bilder/stadt.webp, siehe heim.js
const NADEL='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M22 4a13 13 0 0 0-13 13c0 9 13 23 13 23s13-14 13-23A13 13 0 0 0 22 4zM22 22a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>';
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss');

export function standort(ID,{el,knopf,karte,ladeKarte,eigene,ich,gehe,oeffne,name,leitung,decke,faden,klage,geaendert}){
  // Je Verlauf ein Entwurf {mit,auf,suche}. reise: Verlauf, in dem ein auf der Karte geteilter Ort gerade liegt. Er zieht mit, bis er in einem anderen landet oder raus ist.
  const E=new Map(), jetzt=(k=faden())=>{if(!E.has(k))E.set(k,{mit:null,auf:false,suche:''});return E.get(k)};let reise=null;
  const rund=v=>Math.round(v*100)/100, gegend=(x,y)=>{const g=stelle(x,y);return BEZIRKE[g.bez]?.[0]??'außerhalb der Stadt'};
  const ausOrt=o=>({o:o.id,n:o.n,s:(o.kat==='sonst'?'':(karte()?.arten?.[o.kat]??'Ort')+', ')+gegend(o.x,o.y),x:rund(o.x),y:rund(o.y),verborgen:!!o.verborgen});
  const ausPunkt=(p,n,s='')=>({n,s:gegend(p.x,p.y)+s,x:rund(p.x),y:rund(p.y)});
  // Zwischen Auswählen und Senden kann der GM einen eigenen Ort verbergen, umbenennen oder löschen. Darum zählt immer, was jetzt gilt.
  function frisch(Z){
    const l=Z.mit;if(!l?.o?.startsWith('e-'))return;const o=eigene().find(o=>o.id===l.o);
    if(!o){Z.mit=null;return}if(l.n!==o.n||l.verborgen!==!!o.verborgen||l.x!==rund(o.x)||l.y!==rund(o.y))Z.mit={...ausOrt(o),auf:l.auf&&o.verborgen};
  }
  const lies=l=>l&&Number.isFinite(l.x)&&Number.isFinite(l.y)&&typeof l.n==='string'?{o:typeof l.o==='string'?l.o:'',n:l.n.slice(0,80),s:String(l.s??'').slice(0,80),x:l.x,y:l.y,...typeof l.b==='string'&&Object.hasOwn(BEZIRKE,l.b)?{b:l.b}:{}}:null;
  // Nur der Bezirk: Die genaue Stelle und der Name eines Orts bleiben im Entwurf und gehen nicht mit hinaus
  function ungenau(l){
    const b=stelle(l.x,l.y).bez, P=GRENZEN[b];if(!P)return null;const X=P.filter((_,i)=>!(i%2)), Y=P.filter((_,i)=>i%2), m=A=>rund((Math.min(...A)+Math.max(...A))/2);
    return{n:BEZIRKE[b][0],s:'irgendwo im Bezirk',x:m(X),y:m(Y),b,genau:l};
  }
  const kurz=l=>'Standort: '+l.n;

  /* ---------- In der Nachricht ---------- */
  function bildchen(d,l,w,h){
    const b=el(d,'span','sb-obild'), px=(l.x-BILD.x)*BILD.k, py=(l.y-BILD.y)*BILD.k;b.style.width=w+'px';b.style.height=h+'px';
    if(px>0&&py>0&&px<BILD.w&&py<BILD.h)b.style.backgroundPosition=`${Math.round(w/2-px)}px ${Math.round(h/2-py)}px`;else b.style.backgroundImage='none';
    if(!l.b){const n=el(d,'span','sb-onadel');n.innerHTML=NADEL;b.append(n)}return b;
  }
  const namen=(d,l)=>{const t=el(d,'span','sb-otext');t.append(el(d,'b','',l.n),el(d,'small','',l.s));return t};
  async function zeige(l){
    gehe('karte');const K=await ladeKarte().catch(()=>null);if(!K?.ping)return;
    const B=l.b&&['bezirk/','zone/'].map(a=>a+l.b).find(k=>K.gibt(k));if(B)return K.geh(B);
    if(l.o&&K.gibt('ort/'+l.o))K.geh('ort/'+l.o);else K.flieg(l.x,l.y,.14);K.ping(l);
  }
  const imVerlauf=(d,l)=>{const b=knopf(d,'sb-ort','',()=>zeige(l).catch(klage));b.title='Auf der Karte zeigen';b.setAttribute('aria-label',`Standort ${l.n}, ${l.s}, auf der Karte zeigen`);b.append(bildchen(d,l,300,116),namen(d,l));return b};

  /* ---------- Auswählen ---------- */
  const nimm=(l,k=faden())=>{Object.assign(jetzt(k),{mit:l,auf:false,suche:''});if(!l&&reise===k)reise=null;geaendert()};
  function liste(q){
    const O=[...karte()?.orte??[]], w=norm(q.trim()).split(/\s+/).filter(Boolean), p=ich();
    if(w.length)return O.map(o=>[o,norm(o.n),norm(o.n+' '+gegend(o.x,o.y))]).filter(([,,t])=>w.every(x=>t.includes(x))).sort((a,b)=>b[1].startsWith(w[0])-a[1].startsWith(w[0])||a[0].n.localeCompare(b[0].n,'de')).slice(0,8).map(x=>x[0]);
    return p?O.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,4):[];
  }
  function auswahl(d){
    const Z=jetzt(), k=faden(), W=el(d,'div','sb-ortwahl'), p=ich(), oben=el(d,'div','sb-ortweg'), L=el(d,'div','sb-ortliste'), i=el(d,'input');
    const gross=(t,s,tu)=>{const b=knopf(d,'','',tu);b.append(el(d,'b','',t),el(d,'small','',s));return b};
    if(p&&!game.user.isGM)oben.append(gross('Meine Position',gegend(p.x,p.y),()=>{const q=ich();if(q)nimm(ausPunkt(q,'Position von '+name(),', Momentaufnahme'),k)})); // der GM spricht als NSC, seine eigene Figur geht niemanden etwas an
    oben.append(gross('Punkt auf der Karte','Stelle anklicken',async()=>{gehe('karte');const K=await ladeKarte().catch(()=>null);if(!K?.waehleStelle)return;K.waehleStelle('Klicke auf die Stelle, die du schicken willst.',q=>{gehe('post');if(q)nimm(ausPunkt(q,'Treffpunkt'),k);if(faden()!==k)oeffne(k)})}));
    i.type='search';i.placeholder='Ort suchen';i.value=Z.suche;i.autocomplete='off';i.setAttribute('aria-label','Ort suchen');
    i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(Z.suche.trim())L.querySelector('button')?.click()}});
    W.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const f=W.closest('form');Z.auf=false;geaendert();f?.querySelector('.sb-ortknopf')?.focus()}});
    const fuelle=()=>{const q=Z.suche, O=liste(q);L.replaceChildren(...!q.trim()&&O.length?[el(d,'small','sb-nah','In deiner Nähe')]:[],...O.map(o=>{const l=ausOrt(o), b=knopf(d,'sb-ortzeile','',()=>nimm(l,k));b.append(el(d,'b','',l.n),el(d,'small','',l.s+(l.verborgen?', für Spieler verborgen':'')));return b}),...q.trim()&&!O.length?[el(d,'small','sb-nah','Dazu gibt es keinen Ort.')]:[])};
    i.addEventListener('input',()=>{Z.suche=i.value;fuelle()});
    if(karte())fuelle();else{const wort=el(d,'small','sb-nah','Orte werden geladen …');L.append(wort);ladeKarte().then(fuelle,e=>{wort.textContent='Die Orte ließen sich nicht laden. Schließ die Suche und öffne sie noch einmal.';klage(e)})} // die Orte kennt nur die Karte
    W.append(oben,i,L);return W;
  }
  function anhang(d){
    const{mit}=jetzt(), k=faden(), A=el(d,'div','sb-anhang'), weg=knopf(d,'sb-weg','×',()=>nimm(null,k));weg.title='Standort entfernen';weg.setAttribute('aria-label','Standort entfernen');const T=namen(d,mit);A.append(bildchen(d,mit,84,52),T,weg);
    if(!mit.o&&!mit.b){const i=el(d,'input');i.type='text';i.value=mit.n;i.maxLength=60;i.setAttribute('aria-label','Name des Standorts');i.addEventListener('input',()=>{mit.n=i.value});i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();A.closest('form').querySelector('textarea').focus()}});T.firstChild.replaceWith(i)}
    if(mit.verborgen){const w=el(d,'div','sb-owarn');w.append(...mit.auf?[el(d,'span','','Beim Senden wird der Ort für alle Spieler aufgedeckt.'),knopf(d,'','Doch nicht',()=>{mit.auf=false;geaendert()})]:
      [el(d,'span','','Diesen Ort sehen die Spieler noch nicht.'),knopf(d,'','Für alle aufdecken',()=>{mit.auf=true;geaendert()}),knopf(d,'','Nur den Punkt schicken',()=>nimm(ausPunkt(mit,'Treffpunkt'),k))]);A.append(w)}
    else{const h=el(d,'div','sb-owarn sb-omit'), u=mit.b?null:ungenau(mit);h.append(el(d,'span','',mit.b?'Verschickt wird nur der Bezirk.':'Auch wer hier mitliest, sieht diesen Standort.'),...mit.b?[knopf(d,'','Doch genau',()=>nimm(mit.genau,k))]:u?[knopf(d,'','Nur den Bezirk',()=>nimm(u,k))]:[]);A.append(h)}
    return A;
  }
  // Neu gebaut wird nur, wenn sich hier etwas geändert hat: Eine ankommende Nachricht soll beim Suchen nicht stören
  function male(d,feld){
    const Z=jetzt();frisch(Z);if(Z.mit?.verborgen&&!leitung())Z.mit=null; // in „Spiel“ schauen beim GM vielleicht alle zu
    const s=JSON.stringify([faden(),Z.auf,Z.mit&&{...Z.mit,n:Z.mit.o||Z.mit.b?Z.mit.n:'',genau:0},Z.auf&&[leitung(),!!ich(),eigene().map(o=>[o.id,o.n,o.verborgen])]]);feld.closest('form').querySelector('.sb-ortknopf').setAttribute('aria-expanded',String(Z.auf));
    if(feld.dataset.stand===s)return;feld.dataset.stand=s;const sucht=feld.contains(d.activeElement)&&d.activeElement.type==='search';feld.replaceChildren(...Z.auf?[auswahl(d)]:Z.mit?[anhang(d)]:[]);if(sucht)feld.querySelector('input[type=search]')?.focus();
  }
  return{lies,kurz,imVerlauf,male,get mit(){return jetzt().mit},
    gesperrt(){const Z=jetzt(), alt=Z.mit;frisch(Z);if(alt&&!Z.mit){ui.notifications.warn('Den angehängten Ort gibt es nicht mehr.');geaendert();return true}if(!Z.mit?.verborgen||Z.mit.auf)return false;ui.notifications.warn('Diesen Ort sehen die Spieler noch nicht. Deck ihn auf oder schick nur den Punkt.');geaendert();return true},
    // Zum Senden: nimmt den Standort aus dem Entwurf. Klappt es nicht, legt zurueck ihn wieder hinein.
    heraus(k=faden()){const Z=jetzt(k);if(!Z.mit)return null;const{verborgen,auf,genau,...l}=Z.mit;l.n=l.n.trim()||'Treffpunkt';if(verborgen&&auf)l.auf=true;nimm(null,k);return l}, zurueck(k,l){if(!jetzt(k).mit)nimm(l,k)},
    // Verschickt mit f. Aufgedeckt wird erst jetzt: Klappt das nicht, geht nichts raus. Klappt das Senden nicht, ist der Ort wieder verborgen.
    async raus(l,f){if(!l?.auf)return f(l);const{auf,...rest}=l;await decke(l.o,false);let ok=false;try{ok=await f(rest)}finally{if(!ok)await decke(l.o,true)}return ok},
    bring(o){const k=faden();if(reise!==null&&reise!==k)jetzt(reise).mit=null;reise=k;nimm(ausOrt(o),k)},
    wechsel(alt,neu){if(reise===null||reise!==alt||alt===neu)return;const l=jetzt(alt).mit;jetzt(alt).mit=null;reise=null;if(l)Object.assign(jetzt(neu),{mit:l,auf:false})},
    knopf(d,wort){const b=knopf(d,'sb-ortknopf'+(wort?' sb-mitwort':''),'',()=>{const Z=jetzt();Z.auf=!Z.auf;geaendert();if(Z.auf)b.closest('form').querySelector('.sb-ortwahl input')?.focus()});b.innerHTML=NADEL;if(wort)b.append(el(d,'span','','Standort'));b.title='Standort mitschicken';b.setAttribute('aria-label','Standort mitschicken');return b}};
}
