// Emoji-Reaktionen auf Nachrichten. Jeder schreibt sie an den eigenen Benutzer: reakt.<Nachricht>.<wer>={e:Kennung aus emojis.js,z:Zeit}
//   wer: u-<Benutzer>, in Gruppen beim GM der NSC, als der er spricht, in privaten Verläufen beim GM g.
// Sie sind keine Nachrichten: kein Ton, keine Meldung, kein Zähler, und der Verlauf rückt in der Liste nicht nach oben.
import{hol,da}from'./spaeter.js';
import{proLauf}from'./lauf.js';
const FACE='<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="16"/><path d="M14 26c2 4 5 6 8 6s6-2 8-6M16 17v2M28 17v2"/></svg>';

// Welche Kennungen es gibt. Die Bilder dazu (emojis.js) kommen erst mit dem Fenster.
const KENNT=new Set('daumen runter lachen herz staunen wut schaedel frage grinsen zwinkern cool spoettisch verlegen weinen schreck gruebeln augenrollen schlafen uebel clown johnson drache funkstille ghul baer augen okay faust sieg winken bitte stark handschlag ja nein moment unterwegs auto uhr geld wuerfel cyberdeck drohne pistole messer bombe pille btl feuer bier kaffee drek karoshi'.split(' '));

export function reaktionen(ID,{el,knopf,zeit,gm,flagge,netz,stumm,warn,klage,geaendert}){
  let offen='', mehr=false, ziel='', taste='', frisch=false;const VIELE=500; // so viele bleiben je Benutzer gespeichert, die ältesten fallen weg
  const schluessel=m=>m.rid??m.id;
  // werIst: Kennung, Benutzer, Nachricht → Name, wie ihn dieser Browser kennt; leer, wenn derjenige die Nachricht nicht sehen konnte.
  // Je Kennung zählt nur die neueste Reaktion, falls zwei Browser der Leitung für denselben NSC reagieren.
  // Einmal je Durchlauf nach Nachricht sortiert, sonst ginge jede Nachricht alle Benutzer durch
  const nachNachricht=proLauf(()=>{const A=new Map();for(const u of game.users)for(const[k,W]of Object.entries(flagge(u,'reakt')))for(const[wer,r]of Object.entries(W??{})){if(!A.has(k))A.set(k,[]);A.get(k).push([u,wer,r])}return A});
  function lies(m,werIst){
    const M=new Map(), R=nachNachricht().get(schluessel(m));if(!R)return M;const J=new Map();for(const[u,wer,r]of R){
      if(!KENNT.has(r?.e)||(wer==='g'||wer.startsWith('n-'))!==u.isGM||!u.isGM&&wer!=='u-'+u.id||u!==game.user&&stumm(game.user,+r.z||0))continue;
      const n=werIst(wer,u,m);if(n&&!(J.get(wer)?.z>=(+r.z||0)))J.set(wer,{e:r.e,z:+r.z||0,n,fremd:u!==game.user});
    }
    for(const[wer,{e,z,n,fremd}]of[...J].sort((a,b)=>a[1].z-b[1].z)){if(!M.has(e))M.set(e,[]);M.get(e).push({wer,n,z,fremd})}return M;
  }
  async function setze(m,wer,e,davor){
    offen='';mehr=false;ziel=schluessel(m);if(!wer){geaendert();return warn('Wähle erst aus, als wer du reagierst.')}if(!gm()&&!netz(game.user).da){geaendert();return warn('Du hast hier kein Netz.')}
    await davor?.();const k=schluessel(m), W=flagge(game.user,'reakt')[k]??{}, hat=W[wer]?.e===e, letzte=Object.keys(W).every(w=>w===wer);
    await(hat?game.user.unsetFlag(ID,`reakt.${k}${letzte?'':'.'+wer}`):game.user.update({[`flags.${ID}.reakt.${k}.${wer}`]:{e,z:zeit()}}));
    const alt=Object.entries(flagge(game.user,'reakt')).map(([i,W])=>[i,Math.max(0,...Object.values(W??{}).map(r=>+r?.z||0))]).sort((a,b)=>b[1]-a[1]).slice(VIELE);for(const[i]of alt)await game.user.unsetFlag(ID,'reakt.'+i);
    geaendert();
  }
  // Die Bilder stammen aus dem Modul, nie aus gespeicherten Daten
  function bild(d,k){const x=el(d,'span','sb-emo');x.innerHTML=da('./emojis.js').EMOJIS[k][1];x.setAttribute('aria-hidden','true');return x}
  const stand=(Z,werIst)=>[offen,mehr,Z.map(m=>[...lies(m,werIst)].map(([e,W])=>[e,W.map(w=>[w.wer,w.n])]))];
  // davor: was vor dem Reagieren zu speichern ist, etwa dass ein Kommcode stimmt
  // Hängt Knopf und Reaktionen an eine Nachricht. ich: Kennung, unter der man hier reagiert; null: nur lesen
  let geklagt=false;const holeBilder=()=>hol('./emojis.js').then(()=>geaendert(),e=>{if(!geklagt){geklagt=true;klage(e)}});
  function male(d,p,m,ich,werIst,davor){
    if(!da('./emojis.js')){holeBilder();return[]}const{EMOJIS,GRUPPEN}=da('./emojis.js');
    const L=lies(m,werIst), k=schluessel(m), R=el(d,'span','sb-reakt');
    for(const[e,W]of L){W.sort((a,b)=>(b.wer===ich)-(a.wer===ich));const mein=W.some(w=>w.wer===ich), b=knopf(d,'sb-rk','',()=>ich===null||setze(m,ich,e,davor).catch(klage)), N=W.map(w=>w.wer===ich?'Du':w.n).join(', ')+(W.every(w=>w.z<(m.e??0))?' (vor der Bearbeitung)':'');b.classList.toggle('sb-vorher',W.every(w=>w.z<(m.e??0)));b.append(bild(d,e),...W.length>1?[String(W.length)]:[]);b.title=N;b.setAttribute('aria-label',`${EMOJIS[e][0]}: ${N}`);b.setAttribute('aria-pressed',String(mein));b.disabled=ich===null;R.append(b)}
    if(L.size)p.append(R);if(ich===null)return[];
    const b=knopf(d,'sb-rknopf','',()=>{offen=offen===k?'':k;mehr=false;frisch=true;ziel=k;geaendert()});b.dataset.k=k;b.innerHTML=FACE;b.title='Reagieren';b.setAttribute('aria-label','Reagieren');b.setAttribute('aria-expanded',String(offen===k));p.append(b);if(offen!==k)return[];
    const A=el(d,'div','sb-rwahl sb-r'+m.art);A.setAttribute('role','group');A.setAttribute('aria-label','Reaktion wählen');let art='';for(const[e,[,,g]]of Object.entries(EMOJIS)){if(g&&!mehr)break;if(g!==art){art=g;A.append(el(d,'small','sb-rart',GRUPPEN[g]))}const x=knopf(d,'sb-ewahl','',()=>setze(m,ich,e,davor).catch(klage));x.dataset.e=e;x.title=EMOJIS[e][0];x.setAttribute('aria-label',EMOJIS[e][0]);x.append(bild(d,e));A.append(x)}
    A.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();offen='';ziel=k;geaendert()}});
    if(!mehr){const x=knopf(d,'','Mehr',()=>{mehr=frisch=true;ziel=k;geaendert()});A.append(x)}
    if(L.size)A.append(el(d,'small','sb-rwer',[...L].map(([e,W])=>`${EMOJIS[e][0]}: ${W.map(w=>w.wer===ich?'Du':w.n).join(', ')}`).join('. ')));
    if(frisch){frisch=false;queueMicrotask(()=>A.scrollIntoView?.({block:'nearest'}))}return[A];
  }
  // Nach dem Neuzeichnen steht die Tastatur wieder am Knopf der Nachricht, an der gerade etwas geschah
  function merke(V){const a=V.ownerDocument.activeElement, w=V.contains(a)&&a.closest('.sb-rwahl');if(w&&!ziel&&offen){ziel=offen;taste=a.dataset.e??''}}
  function fokus(V){const t=taste;taste='';if(!ziel)return;const b=[...V.querySelectorAll('.sb-rknopf')].find(b=>b.dataset.k===ziel);ziel='';if(!b)return;const w=offen&&b.closest('.sb-n').nextElementSibling;(w&&w.matches('.sb-rwahl')?w.querySelector(`[data-e="${t}"]`)??w.firstChild:b).focus({preventScroll:true})}
  // Zeit der neuesten Reaktion, die hier zu sehen ist: Sie gilt als angekommen und bleibt im Funkloch stehen
  function neueste(Z,werIst){let z=0;if(nachNachricht().size)for(const m of Z)for(const L of lies(m,werIst).values())for(const r of L)if(r.fremd&&r.z>z)z=r.z;return z}
  return{male,stand,merke,fokus,neueste};
}
