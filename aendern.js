// Eigene Nachrichten nachträglich bearbeiten, und markierter Text, der ein Neuzeichnen übersteht.
// An der Nachricht stehen dann: t neuer Text, e=Zeit der Änderung, erst=ursprünglicher Text (zeigt nur „Leitung“), alt=[[früherer Text,seit wann],…].
//   alt gibt es nur, solange jemand die Änderung noch nicht sehen kann, weil er ohne Netz ist oder die Gruppe verlassen hat. Er liest die letzte Fassung, die ihn erreicht hat.
// Eine Änderung ist keine neue Nachricht: kein Ton, keine Meldung, kein Zähler, und die Nachricht bleibt, wo sie steht.
const FASSUNGEN=8, WARTE=20000, STIFT='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 36l2-9L30 7l7 7-20 20zM26 11l7 7"/></svg>';

// Welchen Text dieser Browser zeigt. sieht: Zeit → ob eine Änderung von dann hier angekommen ist
export function fassung(m,sieht){
  const e=+m.e||0, A=Array.isArray(m.alt)?m.alt.filter(x=>Array.isArray(x)&&typeof x[0]==='string'):[];if(!e||!A.length||sieht(e))return{t:m.t??'',e};
  const[t,z]=A.findLast(x=>+x[1]&&sieht(+x[1]))??A[0];return{t,e:+z||0};
}
// Die Felder für eine geänderte Nachricht. wartet: noch bei niemandem angekommen, dann zählt nur der neue Text. behalte: Jemand sieht die Änderung noch nicht
export function felder(m,t,z,wartet,behalte){
  if(wartet)return{t};const A=Array.isArray(m.alt)?m.alt:[], N=[...A,[m.t,+m.e||0]];
  return{t,e:z,...m.erst==null?{erst:m.t}:{},...behalte?{alt:N.length>FASSUNGEN?[N[0],...N.slice(1-FASSUNGEN)]:N}:A.length?{alt:[]}:{}};
}

export function aendern({el,knopf,warn,klage,TEXT,zuLang,speichere,geaendert}){
  const angefangen=new Map(); // Verlauf/Nachricht → {t,von}: Wer mittendrin eine andere Nachricht öffnet, findet seinen Text später wieder
  let J=null, heimkehr=''; // J: die eine Nachricht, die gerade offen ist, {f:Verlauf,m:Nachricht,F:Formular,feld}. Dasselbe Formular wandert beim Neuzeichnen mit
  const hoch=x=>{x.style.height='auto';x.style.height=Math.min(240,x.scrollHeight+2)+'px'}, offen=(f,m)=>J?.f===f.id&&J.m===m.id;
  const schliesse=()=>{if(J?.F.dataset.geht)return;if(J)angefangen.delete(J.f+'/'+J.m);heimkehr=J?.m??'';J=null;geaendert()};
  function oeffne(d,f,m){
    const F=el(d,'form','sb-aendern'), feld=el(d,'textarea'), w=el(d,'div','sb-reihe'), s=el(d,'button','sb-b sb-sende','Speichern'), k=f.id+'/'+m.id, A=angefangen.get(k)??{t:m.q.t,von:m.q.t}, sperre=x=>{feld.readOnly=x;for(const b of w.children)b.disabled=x};
    if(J?.F.dataset.geht)return;const ich=J={f:f.id,m:m.id,F,feld,frisch:true};
    feld.rows=1;feld.maxLength=TEXT;feld.value=A.t;zuLang(feld);feld.setAttribute('aria-label','Nachricht bearbeiten');s.type='submit';w.append(s,knopf(d,'','Abbrechen',schliesse));F.append(feld,w);
    feld.addEventListener('input',()=>{hoch(feld);angefangen.set(k,{t:feld.value,von:A.von})});
    F.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();schliesse()}else if(e.target===feld&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();F.requestSubmit()}});
    F.addEventListener('submit',async e=>{
      e.preventDefault();e.stopPropagation();if(F.dataset.geht)return;if(feld.value.trim()===A.von.trim())return schliesse();F.dataset.geht='1';sperre(true);let uhr;
      // Reißt die Verbindung ab, meldet sich Foundry unter Umständen nie. Der Text bleibt dann stehen.
      const spaet=new Promise(ja=>{uhr=setTimeout(()=>{warn('Die Änderung ist noch nicht bestätigt. Versuch es gleich noch einmal.');ja(false)},WARTE)});
      let ok=false;try{ok=await Promise.race([speichere(ich.f,ich.m,feld.value,A),spaet])}catch(x){klage(x)}
      clearTimeout(uhr);delete F.dataset.geht;sperre(false);if(ok&&J===ich)schliesse();
    });
    geaendert();
  }
  return{offen,stand:()=>J&&[J.f,J.m],feld:()=>J.F,
    stift(d,p,f,m){const b=knopf(d,'sb-nstift','',()=>oeffne(d,f,m));b.innerHTML=STIFT;b.title='Bearbeiten';b.setAttribute('aria-label','Nachricht bearbeiten');b.dataset.m=m.id;p.append(b)},
    // Vor dem Neuzeichnen: Steht der Zeiger im Formular, steht er danach wieder dort
    merke:V=>!!J&&V.contains(J.F)&&J.F.contains(V.ownerDocument.activeElement),
    fokus(V,war){
      if(J&&V.contains(J.F)){if(J.frisch||war)J.feld.focus({preventScroll:true});if(J.frisch){J.frisch=false;hoch(J.feld);J.feld.setSelectionRange(J.feld.value.length,J.feld.value.length);J.F.scrollIntoView?.({block:'nearest'})}}
      else if(heimkehr){const b=[...V.querySelectorAll('.sb-nstift')].find(b=>b.dataset.m===heimkehr);heimkehr='';b?.focus({preventScroll:true})}
    }};
}

/* ---------- Markierter Text ---------- */
// Kommt beim Markieren etwas Neues an, wird der Verlauf neu gezeichnet. Die Markierung hängt darum an der Nachricht und der Stelle im Text.
export function markiert(V){
  const s=V.ownerDocument.getSelection();if(!s||s.isCollapsed||!V.contains(s.anchorNode)||!V.contains(s.focusNode))return null;
  const ort=(k,n)=>{const p=(k.nodeType===1?k:k.parentElement).closest('[data-zeile]');if(!p)return null;const r=V.ownerDocument.createRange();r.setStart(p,0);r.setEnd(k,n);return[p.dataset.zeile,r.toString().length]};
  const a=ort(s.anchorNode,s.anchorOffset), b=ort(s.focusNode,s.focusOffset);return a&&b?{a,b,t:String(s.getRangeAt(0))}:null; // die Auswahl selbst nennt Firefox nach dem Tippen in einem Feld manchmal leer
}
export function markiere(V,M){
  if(!M)return;const d=V.ownerDocument, s=d.getSelection();
  const stelle=([z,n])=>{const p=[...V.children].find(p=>p.dataset.zeile===z);if(!p)return null;const W=d.createTreeWalker(p,4);let k, letzter=null;while(k=W.nextNode()){if(n<=k.length)return[k,n];n-=k.length;letzter=k}return letzter?[letzter,letzter.length]:[p,0]};
  const a=stelle(M.a), b=stelle(M.b);if(!a||!b)return;s.setBaseAndExtent(...a,...b);if(String(s.getRangeAt(0))!==M.t)s.removeAllRanges(); // der Text darunter hat sich geändert
}
// Kopieren mit Strg+C und Rechtsklick. Zwei Dinge stehen dem im Weg:
//   Foundry sperrt das Rechtsklickmenü und nimmt Strg+C für Token, sobald getSelection().toString() leer ist.
//   Firefox liefert dort nach dem Tippen in einem Feld leer, obwohl Text markiert ist, bis man denselben Bereich noch einmal setzt.
// Darum fangen wir beides vor Foundry ab, aber nur, wenn im Verlauf Text markiert ist. Alles andere bleibt bei Foundry.
const bereit=new WeakSet();
export function kopierbar(W){
  if(!W||bereit.has(W))return;bereit.add(W);const d=W.document;
  const nimm=()=>{ // steht der Zeiger noch in einem Feld, kopiert Firefox aus dem Feld: darum verlässt er es
    const s=d.getSelection(), n=s?.anchorNode, a=d.activeElement, feld=/^(INPUT|TEXTAREA)$/.test(a?.tagName);if(!s?.rangeCount||s.isCollapsed||!(n.nodeType===1?n:n.parentElement)?.closest('#schatten-berlin-karte .sb-verlauf'))return false;
    if(feld&&a.selectionStart!==a.selectionEnd)return false; // im Feld ist selbst etwas markiert
    const r=s.getRangeAt(0);if(r.toString()&&(feld||!s.toString())){const k=r.cloneRange();if(feld)a.blur();s.removeAllRanges();s.addRange(k)}return true};
  W.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='c'&&nimm())e.stopPropagation()},true);
  W.addEventListener('contextmenu',e=>{if(e.target.closest?.('#schatten-berlin-karte .sb-verlauf')&&!e.target.closest('button,textarea')&&nimm())e.stopPropagation()},true);
}
