// Eigene Orte der Spielleitung und Notizen der Runde. Läuft nur im Foundry-Fenster; gespeichert wird im Modul (BRUECKE.runde).
{
const F=BRUECKE.runde, K=window.KARTE, W=window.WERKZEUG, {el,setz,esc,punktBei,drin,gebiet,wo,karte,werk,ebene}=W;
const $=i=>document.getElementById(i), T=$('tafel'), svg=$('svg');
const knopf=(tu,t,v='',c='')=>`<button data-rd="${tu}" data-v="${esc(v)}"${c?` class="${c}"`:''}>${esc(t)}</button>`;
const farbe=z=>/^#[0-9a-f]{6}$/i.test(z.farbe)?z.farbe:'#cfc8cb', tag=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d.split('-').reverse().join('.'):'';
const fehler=e=>{if(!e?.klar)console.error(e);F.sag(e?.klar?e.message:'Das hat nicht geklappt. Versuch es gleich noch einmal. '+(F.leitung?'Einzelheiten stehen in der Konsole des Browsers (F12).':'Klappt es wieder nicht, sag der Spielleitung Bescheid.'),'error');zeichne()}, versuch=async f=>{try{await f();schon=null;mitFokus(zeichne)}catch(e){fehler(e)}};
// Beim Neuzeichnen bleibt der Zeiger im Schreibfeld, auch wenn gerade jemand anderes etwas ändert
function mitFokus(f){
  const a=document.activeElement,z=a?.closest?.('.zfeld'),o=a?.closest?.('.oform'),wo=a?.tagName==='BUTTON'?'':z?`.zfeld[data-k="${CSS.escape(z.dataset.k)}"] textarea`:o?`.oform [name=${a.name}]`:'',s=wo&&[a.selectionStart,a.selectionEnd,a.scrollTop];f();
  const n=wo&&document.querySelector(wo);if(!n||n===a)return;n.focus({preventScroll:true});if(n.tagName!=='SELECT')n.setSelectionRange(s[0],s[1]);n.scrollTop=s[2]}

/* ---------- Eigene Orte in die Karte einreihen ---------- */
let orteStand=null;
const meine=()=>F.orte().filter(o=>K.leit||!o.verborgen); // in „Spiel“ sieht auch der GM nichts Verborgenes
function reiheEin(){const L=meine(),s=JSON.stringify(L);if(s===orteStand)return false;const erst=orteStand===null;orteStand=s;if(erst&&!L.length)return false;K.eigene(L);return true}

/* ---------- Notizen ---------- */
// Eigene private Notizen zeigt der GM nur in „Leitung“, weil in „Spiel“ vielleicht alle auf seinen Schirm schauen
let schon=null;const notizen=()=>{if(!schon){schon=F.notizen().filter(z=>!z.ich||K.leit||!F.leitung);queueMicrotask(()=>{schon=null})}return schon};
const seiteKennt=/^(ort|bezirk|zone|person|macht|thema)\//;
K.zettel=k=>notizen().filter(z=>z.o===k).length;
const absatz=(t,f)=>String(t).split(/\n+/).filter(z=>z.trim()).map(z=>`<p>${f(z)}</p>`).join('');
const vonWem=z=>`<span class="zv"><i style="--f:${farbe(z)}"></i>${esc(z.mein&&!F.leitung?'Du':z.name)}${tag(z.d)?', '+tag(z.d):''}${z.ich?' <em>Nur für dich</em>':''}</span>`;
const tun=z=>(z.mein?knopf('zettelneu','Bearbeiten',z.id):'')+(z.weg?knopf('zettelweg','Löschen',z.von+'/'+z.id):'');
// Schreibfeld: E ist der Entwurf {t,ich,id}. Er bleibt liegen, bis er gespeichert oder verworfen ist.
const schreibfeld=(k,E)=>`<form class="zfeld" data-k="${esc(k)}"><textarea maxlength="4000" aria-label="Notiz" placeholder="Was wollt ihr euch merken?">\n${esc(E.t)}</textarea><div class="wahl" role="group" aria-label="Wer die Notiz sieht">${[[false,'Fürs Team'],[true,'Nur für mich']].map(([v,t])=>`<button type="button" data-rd="wer" data-v="${v?1:''}" aria-pressed="${E.ich===v}">${t}</button>`).join('')}</div><div class="reihe">${knopf('zettelspeichern','Speichern',k,'haupt')}${knopf('verwerfen','Abbrechen',k)}</div></form>`;
const entwurf=(k,E)=>{if(E)F.entwuerfe.set(k,E);else F.entwuerfe.delete(k)};

function abschnitt(){
  const k=K.seite;$('zettel')?.remove();T.querySelector('.zsprung')?.remove();
  if(!k||!seiteKennt.test(k)||(k.startsWith('bezirk/')&&K.teil!=='kurz'))return;
  const L=notizen().filter(z=>z.o===k),E=F.entwuerfe.get(k),s=document.createElement('section');s.id='zettel';
  s.innerHTML=`<h3>Notizen vom Team</h3>${L.map(z=>E?.id===z.id&&z.mein?schreibfeld(k,E):`<article class="zettel${z.ich?' ich':''}" style="--f:${farbe(z)}">${absatz(z.t,K.text)}<footer>${vonWem(z)}<span class="zt">${tun(z)}</span></footer></article>`).join('')}${E&&!L.some(z=>z.id===E.id&&z.mein)?schreibfeld(k,E):E?'':`<p>${knopf('notiere',L.length?'Noch eine Notiz schreiben':'Notiz schreiben',k)}</p>`}`;
  const n=$('notiz');if(n)n.previousElementSibling.before(s);else T.append(s);
  if(L.length){const b=document.createElement('p');b.className='zsprung';b.innerHTML=knopf('zuzettel',L.length===1?'Eine Notiz vom Team':L.length+' Notizen vom Team');(T.querySelector('.titel+p')??T.querySelector('.titel'))?.after(b)}
}

/* ---------- Stecknadeln ---------- */
const eNadel=el('g',{class:'nadeln'},null);ebene.before(eNadel);
const VOR='nadeln-aus';let an=null, neueNadel=null, aus=false;try{aus=localStorage.getItem((BRUECKE.vor??'')+VOR)==='1'}catch{}
const kurz=(t,n)=>{t=t.replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t};
function nadeln(){
  eNadel.textContent='';const L=aus?[]:notizen().filter(z=>!z.o);if(neueNadel)L.push({...neueNadel,id:'neu',t:'',farbe:'#ffffff'});
  for(const z of L){const g=el('g',{class:`nadel${z.ich?' ich':''}${an===z.id?' an':''}`,'data-nadel':z.id,style:`--f:${farbe(z)}`},eNadel);setzt(g,z);
    el('circle',{r:15,cy:-15,class:'griff'},g);el('path',{d:'M0 0V-14',class:'ns'},g);el('path',{d:'M0-32L10-22L0-12L-10-22Z',class:'nk'},g);if(z.t)el('text',{x:15,y:-17,class:'nt'},g).textContent=kurz(z.t,34)}
}
// Namen von Orten weichen den Nadeln und ihrem Text aus
let belegt='';K.belegt=z=>aus?[]:notizen().filter(n=>!n.o).map(n=>[n.x-13*z,n.y-34*z,n.x+(z<.42?22+kurz(n.t,34).length*6.6:13)*z,n.y+2*z]);
function machPlatz(){const s=JSON.stringify(K.belegt(1));if(s!==belegt){belegt=s;K.beschrifte()}}
const setzt=(g,z)=>{g.style.setProperty('--x',z.x);g.style.setProperty('--y',z.y)};

/* ---------- Eine Stelle auf der Karte wählen ---------- */
let waehlt=null, abbruch=null, unten=null;
function stelle(text,dann,sonst){W.ruhe();tafelAuf(false);waehlt=dann;abbruch=sonst;focus(); // sonst landet Escape im Fenster von Foundry
  karte.classList.add('misst');F.sag(text+' Escape bricht ab.')}
const fertig=()=>{waehlt=null;karte.classList.remove('misst')};
svg.addEventListener('pointerdown',e=>{unten=[e.clientX,e.clientY]},true);
svg.addEventListener('click',e=>{
  if(waehlt){e.stopPropagation();if(unten&&Math.hypot(e.clientX-unten[0],e.clientY-unten[1])>6)return;const f=waehlt,p=drin(punktBei(e));fertig();versuch(()=>f({...p,geb:gebiet(p)??null}));return}
  const g=e.target.closest?.('.nadel');if(!g||karte.classList.contains('misst')||g.dataset.nadel==='neu')return;e.stopPropagation();an=g.dataset.nadel;tafelAuf(true);zeichne();Z.querySelector('.zeilean')?.scrollIntoView({block:'nearest'});
},true);
svg.addEventListener('dblclick',e=>{if(waehlt||e.target.closest?.('.nadel'))e.stopPropagation()},true);
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(waehlt){fertig();abbruch?.()}else if(!Z.hidden&&!e.target.closest?.('textarea'))tafelAuf(false)});

/* ---------- Tafel mit allen Notizen ---------- */
const auf=document.createElement('button');auf.dataset.rd='tafel';auf.setAttribute('aria-pressed',false);auf.setAttribute('aria-controls','zetteltafel');auf.textContent='Notizen';werk.children[0].after(auf);
const Z=document.createElement('section');Z.id='zetteltafel';Z.hidden=true;Z.setAttribute('aria-label','Notizen');karte.append(Z);
function tafelAuf(ein){if(ein)W.ruhe();else{an=null;if(neueNadel){neueNadel=null;entwurf('neu')}}Z.hidden=!ein;karte.classList.toggle('figoffen',ein||!$('figtafel').hidden);auf.setAttribute('aria-pressed',ein);nadeln();if(ein)tafel()}
K.zettelZu=()=>{if(!Z.hidden)tafelAuf(false)};
function tafel(){
  if(Z.hidden)return;const L=notizen().reverse(),N=L.filter(z=>!z.o),lose=L.filter(z=>z.o==='frei'),S=L.filter(z=>z.o&&K.gibt(z.o)),weg=L.filter(z=>z.o&&z.o!=='frei'&&!K.gibt(z.o)&&z.mein),E=F.entwuerfe.get('neu');
  const nadel=z=>{const E=F.entwuerfe.get('nadel/'+z.id),da=an===z.id;return`<div class="zzeile${da?' zeilean':''}" style="--f:${farbe(z)}">${E?schreibfeld('nadel/'+z.id,E):`<button class="fw" data-rd="hin" data-v="${esc(z.id)}" title="Auf der Karte zeigen">${da?absatz(z.t,esc):`<p>${esc(kurz(z.t,90))}</p>`}</button>${vonWem(z)}<small>${esc(wo(z))}</small>${da?`<div class="ft">${z.mein?knopf('nadelneu','Bearbeiten',z.id)+knopf('nadelversetzen','Versetzen',z.id):''}${z.weg?knopf('zettelweg','Löschen',z.von+'/'+z.id):''}</div>`:''}`}</div>`};
  Z.innerHTML=`<header><b>Notizen</b><button data-rd="tafel">Schließen</button></header>${neueNadel&&E?`<h3>Neue Stecknadel</h3><p>${esc(wo(neueNadel))}</p>${schreibfeld('neu',E)}`:`<div class="reihe">${knopf('nadel','Nadel setzen','','haupt')}${N.length||aus?knopf('nadelnaus',aus?'Nadeln einblenden':'Nadeln ausblenden'):''}</div>`}
    ${N.length?`<h3>Auf der Karte</h3>${N.map(nadel).join('')}`:''}${S.length?`<h3>Auf den Seiten</h3>${S.map(z=>`<div class="zzeile" style="--f:${farbe(z)}"><button class="fw" data-rd="seite" data-v="${esc(z.o)}"><b>${esc(K.name(z.o))}</b><p>${esc(kurz(z.t,90))}</p></button>${vonWem(z)}</div>`).join('')}`:''}
    ${lose.length?`<h3>Ohne Ort</h3>${lose.map(z=>`<div class="zzeile" style="--f:${farbe(z)}">${absatz(z.t,esc)}${vonWem(z)}${z.weg?`<div class="ft">${knopf('zettelweg','Löschen',z.von+'/'+z.id)}</div>`:''}</div>`).join('')}`:''}
    ${weg.length?`<h3>Seite nicht mehr da</h3>${weg.map(z=>`<div class="zzeile" style="--f:${farbe(z)}">${absatz(z.t,esc)}${vonWem(z)}<div class="ft">${knopf('zettelweg','Löschen',z.von+'/'+z.id)}</div></div>`).join('')}`:''}
    ${L.length?'':'<p>Hier sammelt ihr, was ihr euch merken wollt. Setz eine Stecknadel an eine Stelle der Karte oder schreib eine Notiz unten auf die Seite eines Orts, Bezirks oder einer Person.</p>'}`;
}

/* ---------- Eigene Orte: anlegen und bearbeiten, nur für den GM in „Leitung“ ---------- */
function eigenerOrt(){
  $('eigen')?.remove();if(!F.leitung||!K.leit)return;
  if(K.seite==='liste/orte'){const p=document.createElement('p');p.id='eigen';p.innerHTML=knopf('neuerort','Eigenen Ort setzen');T.querySelector('h2')?.nextElementSibling?.after(p);return}
  const o=K.ort&&F.orte().find(o=>o.id===K.ort.id);if(!o||!K.seite?.startsWith('ort/'))return;
  const E=F.entwuerfe.get('ort/'+o.id+'/form'),s=document.createElement('section');s.id='eigen';
  s.innerHTML=E?`<form class="oform" data-id="${esc(o.id)}"><label>Name<input name="n" maxlength="80" value="${esc(E.n)}"></label><label>Art<select name="kat">${Object.entries(K.arten).map(([k,t])=>`<option value="${k}"${E.kat===k?' selected':''}>${esc(t)}</option>`).join('')}</select></label><label>Text für alle<textarea name="t" maxlength="4000" placeholder="Was man über den Ort weiß">\n${esc(E.t)}</textarea></label><label>Nur für die Leitung<textarea name="g" maxlength="4000" placeholder="Was dahintersteckt">\n${esc(E.g)}</textarea></label><label>Bild<input name="pfad" value="${esc(E.pfad)}" placeholder="Kein Bild"></label><div class="reihe">${knopf('bild','Bild wählen',o.id)}</div><div class="reihe">${knopf('ortspeichern','Speichern',o.id,'haupt')}${knopf('ortzu','Abbrechen',o.id)}</div></form>`
    :`<p>${o.verborgen?'Diesen Ort siehst bisher nur du.':'Diesen Ort sehen alle.'}</p><div class="reihe">${knopf(o.verborgen?'zeigen':'verbergen',o.verborgen?'Spielern zeigen':'Verbergen',o.id,o.verborgen?'haupt':'')}${knopf('ortneu','Bearbeiten',o.id)}${knopf('versetzen','Versetzen',o.id)}${knopf('ortweg','Löschen',o.id)}</div>`;
  (T.querySelector('.titel+p')??T.querySelector('.titel')).after(s);
}
const formular=o=>({n:o.n,kat:o.kat,t:o.t,g:o.g,pfad:o.pfad}), ortForm=id=>'ort/'+id+'/form';

function zeichne(){if(reiheEin())return;nadeln();machPlatz();abschnitt();eigenerOrt();tafel()} // reiheEin zeichnet die Seite neu und landet danach wieder hier
const zweimal=(b,f)=>{if(b.dataset.sicher)return Date.now()-b.dataset.sicher<500?null:f();b.dataset.sicher=Date.now();const t=b.textContent;b.textContent='Wirklich löschen?';setTimeout(()=>{if(b.isConnected){delete b.dataset.sicher;b.textContent=t}},2500)};
const finde=id=>notizen().find(z=>z.id===id&&z.mein), ort=id=>F.orte().find(o=>o.id===id);
const insFeld=s=>{const f=document.querySelector(s);f?.focus({preventScroll:true});f?.scrollIntoView({block:'nearest'});if(f?.select&&f.name==='n')f.select()};
const TU={
  tafel(){tafelAuf(Z.hidden);zeichne()}, zuzettel(){$('zettel').scrollIntoView({behavior:'smooth',block:'start'})},
  notiere(k){entwurf(k,{t:'',ich:false});zeichne();insFeld('#zettel textarea')},
  zettelneu(id){const z=finde(id);entwurf(z.o,{t:z.t,ich:z.ich,id});zeichne();insFeld('#zettel textarea')},
  wer(v,b){const k=b.closest('.zfeld').dataset.k;F.entwuerfe.get(k).ich=!!v;for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b)},
  verwerfen(k){entwurf(k);if(k==='neu')neueNadel=null;zeichne()},
  async zettelspeichern(k){const E=F.entwuerfe.get(k),alt=E.id&&finde(E.id),d=alt?alt.d:K.datum;
    if(k==='neu')await F.schreibe(null,{...neueNadel,t:E.t,ich:E.ich,d});else if(k.startsWith('nadel/'))await F.schreibe(alt?.id??E.id,{x:alt?.x??E.x,y:alt?.y??E.y,t:E.t,ich:E.ich,d,z:alt?.z});else await F.schreibe(alt?.id??null,{o:k,t:E.t,ich:E.ich,d,z:alt?.z});
    entwurf(k);if(k==='neu')neueNadel=null},
  zettelweg(v,b){return zweimal(b,()=>{const [u,id]=v.split('/');an=null;return F.wirfWeg(u,id)})},
  nadel(){stelle('Klicke auf die Stelle für die Stecknadel.',p=>{neueNadel=p;entwurf('neu',{t:'',ich:false});tafelAuf(true);zeichne();insFeld('#zetteltafel textarea')})},
  nadelneu(id){const z=finde(id);entwurf('nadel/'+id,{t:z.t,ich:z.ich,id,x:z.x,y:z.y});zeichne();insFeld('#zetteltafel textarea')},
  nadelversetzen(id){stelle('Klicke auf die neue Stelle.',p=>{const z=finde(id);tafelAuf(true);an=id;return z&&F.schreibe(id,{...p,t:z.t,ich:z.ich,d:z.d,z:z.z})})},
  nadelnaus(){aus=!aus;try{localStorage.setItem((BRUECKE.vor??'')+VOR,aus?'1':'')}catch{}zeichne()},
  hin(id){const z=notizen().find(z=>z.id===id);if(an===id){an=null;return zeichne()}an=id;if(aus)TU.nadelnaus();zeichne();const s=K.sicht;K.flieg(z.x-(innerWidth>820?-120*s.z:0),z.y,Math.min(s.z,.2))},
  seite(k){tafelAuf(false);K.geh(k)},
  neuerort(){stelle('Klicke auf die Stelle für den neuen Ort.',async p=>{const id=await F.neuerOrt(p);reiheEin();entwurf(ortForm(id),formular(ort(id)));K.geh('ort/'+id);zeichne();insFeld('#eigen input')})},
  ortneu(id){entwurf(ortForm(id),formular(ort(id)));zeichne();insFeld('#eigen input')}, ortzu(id){entwurf(ortForm(id));zeichne()},
  async ortspeichern(id){await F.aendere(id,F.entwuerfe.get(ortForm(id)));entwurf(ortForm(id))},
  async bild(id){const E=F.entwuerfe.get(ortForm(id));E.pfad=await F.waehleBild(E.pfad)||E.pfad},
  zeigen:id=>F.verbirg(id,false), verbergen:id=>F.verbirg(id,true), versetzen(id){stelle('Klicke auf die neue Stelle.',p=>F.versetze(id,p))},
  ortweg(id,b){return zweimal(b,async()=>{entwurf(ortForm(id));await F.loesche(id)})}
};
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-rd]');if(!b)return;e.preventDefault();e.stopPropagation();const f=TU[b.dataset.rd](b.dataset.v,b);if(f?.then)versuch(()=>f)},true);
document.addEventListener('input',e=>{
  const z=e.target.closest?.('.zfeld'),o=e.target.closest?.('.oform');
  if(z&&e.target.tagName==='TEXTAREA')F.entwuerfe.get(z.dataset.k).t=e.target.value;else if(o)F.entwuerfe.get(ortForm(o.dataset.id))[e.target.name]=e.target.value});
document.addEventListener('submit',e=>{if(e.target.matches('.zfeld,.oform'))e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.target.closest?.('.zfeld')&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();versuch(()=>TU.zettelspeichern(e.target.closest('.zfeld').dataset.k))}});
T.addEventListener('error',e=>{if(e.target.closest?.('.eigenbild'))e.target.closest('.eigenbild').remove()},true);

K.zeigNotiz=z=>{if(z.o)return K.geh(z.o);tafelAuf(true);an=null;TU.hin(z.id)}; // für die App „Notizen“
K.wo=p=>wo(p);K.waehleStelle=(t,f)=>stelle(t,f,()=>f(null));K.waehleAb=()=>{if(waehlt)fertig()};
const vorher=K.beiSeite;K.beiSeite=()=>{vorher?.();zeichne()};F.hoere(()=>{schon=null;mitFokus(()=>{if(!reiheEin())K.neu();nadeln();machPlatz();tafel()})});zeichne();
}
