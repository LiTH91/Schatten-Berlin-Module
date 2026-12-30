// Das Kartenfenster als Kommlink. Welches Gerät es ist, entscheidet das Kommlink am eigenen Charakter: Stufe 1 und 2 Straße, 3 und 4 Glas, 5 und 6 AR.
// Reiner Schmuck am Fensterrahmen: nichts läuft dauernd, nichts wird gespeichert oder verschickt. Fällt hier etwas aus, bleibt das Fenster ohne Rahmen benutzbar.
// Die Zeichen der Hersteller sind selbst gezeichnet, keine Logos aus den Büchern.
import {proBenutzer} from './lauf.js';
import {klage} from './klartext.js';
const MODELLE={
  meta_link:{n:'Meta Link',h:'Meta Link',s:1,f:'#ffa04d',z:'<path d="M9 6H6a6 6 0 0 0 0 12h3v-3H6a3 3 0 0 1 0-6h3zM15 6h3a6 6 0 0 1 0 12h-3v-3h3a3 3 0 0 0 0-6h-3zM8 10.6h8v2.8H8z"/>'},
  sony_emperor:{n:'Sony Emperor',h:'Sony',s:2,f:'#dfe6ee',z:'<path d="M2 18V7l5.5 4.5L12 4l4.5 7.5L22 7v11zM2 20h20v1.5H2z"/>'},
  renraku_sensei:{n:'Renraku Sensei',h:'Renraku',s:3,f:'#ff5247',z:'<path fill-rule="evenodd" d="M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zM9.5 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM10 12.5a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z"/>'},
  erika_elite:{n:'Erika Elite',h:'Erika',s:4,f:'#6cb4ff',z:'<path d="M6 3h15l-3 4H5zM4.3 10h12.5l-3 4H3.3zM2.5 17H17l-3 4H1.5z"/>'},
  hermes_ikon:{n:'Hermes Ikon',h:'Hermes',s:5,f:'#ff6f57',z:'<path d="M2 4c7 0 14 1 20 5-3 1.5-6 1.5-9 1C8.5 9 5 7 2 4zM5 10.5c4 2 8 3 13 2.5-2 2.5-5 3-7.5 2.5C8 15 6 13 5 10.5zM9 17c2 .8 4 1 6.5.7C14 20 12 21 9 20z"/>'},
  transys_avalon:{n:'Transys Avalon',h:'Transys',s:6,f:'#7feaff',z:'<path fill-rule="evenodd" d="M12 1l10 5.5v11L12 23 2 17.5v-11zM6 7.5v2.8h4.5V18h3v-7.7H18V7.5z"/>'}
};
const OHNE={n:'',h:'',s:0,f:'#7feaff',z:''}, rahmenVon=s=>s>4?'ar':s>2?'glas':'strasse';
// Farbe des Displays, je Browser gewählt. „Passend zum Gerät“ nimmt die Farbe des Herstellers.
const GLAS={klar:['Klar',''],geraet:['Passend zum Gerät',null],gruen:['Grün','#4dff8f'],rot:['Rot','#ff4a40'],blau:['Blau','#3fa9ff'],bernstein:['Bernstein','#ffab2e'],violett:['Violett','#b66bff']};
const klar=t=>String(t??'').toLowerCase().replace(/[^a-z]+/g,'_').replace(/^_+|_+$/g,'');
const modellVon=g=>{const k=[klar(g.system?.genesisID),klar(g.name)], id=Object.keys(MODELLE).find(m=>k.some(t=>t===m||t.includes(m)));return id&&{id,...MODELLE[id]}};
const istKommlink=g=>g?.type==='gear'&&(g.system?.subtype==='COMMLINK'||!g.system?.subtype&&!!modellVon(g));
// Im Spielsystem steht die Gerätestufe unter matrix.deviceRating, ohne Eintrag mit 2. Bei einem bekannten Modell heißt 2 darum: nichts eingetragen, es gilt der Wert des Modells.
const stufe=g=>{const e=Number(g.system?.matrix?.deviceRating??g.system?.devRating)||0, m=modellVon(g)?.s;return m&&(!e||e===2&&g.system?.matrix)?m:e};

export function commlink(ID,{netz}){
  const figur=proBenutzer(u=>{if(u.character||u.isGM)return u.character??null;const E=game.actors.filter(a=>a.type==='Player'&&(a.ownership?.[u.id]??a.ownership?.default)===3);return E.length===1?E[0]:null});
  // Das eingeschaltete Kommlink zählt, sonst das beste
  const geraet=(u=game.user)=>geraetVon(u), geraetVon=proBenutzer(u=>{
    const a=figur(u);if(!a)return{...OHNE,rahmen:u.isGM?'glas':'strasse',wer:u.name};
    // Technomancer brauchen kein Kommlink: Die Gerätestufe ihrer Lebenden Persona ist die Resonanz (Grundregelwerk S. 188)
    const res=a.system?.mortype==='technomancer'?Number(a.system.attributes?.res?.pool)||0:0;
    const L=[...(a.items??[])].filter(istKommlink), [g]=(L.some(g=>g.system?.usedForPool)?L.filter(g=>g.system?.usedForPool):L).sort((x,y)=>stufe(y)-stufe(x));
    if(!g)return{...OHNE,rahmen:'strasse',wer:a.name,res};
    const s=stufe(g);return{...(modellVon(g)??{...OHNE,n:g.name}),s,d:Number(g.system?.d)||0,f2:Number(g.system?.f)||0,slots:Number(g.system?.progSlots)||0,rahmen:rahmenVon(s),wer:a.name,res};
  });
  // Oberfläche des Modells (modelle.css). Leer heißt schlichte Ansicht: ohne Kommlink, bei unbekanntem Modell oder wenn man sie abschaltet.
  const ui=(g=geraet())=>game.settings.get(ID,'oberflaeche')&&g.id||'';
  const an=()=>game.settings.get(ID,'rahmen'), glas=()=>{const k=game.settings.get(ID,'glas');return GLAS[k]?k:'klar'};
  let app=null, B=null, erst=true, alt='', modus='spiel';
  const el=(d,art,klasse,text)=>{const e=d.createElement(art);if(klasse)e.className=klasse;if(text)e.textContent=text;return e};
  const zeichen=(d,g)=>{const s=el(d,'span','sb-marke');if(g.z)s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${g.z}</svg>`;s.append(el(d,'span','',g.h));return s};
  const knopf=(d,klasse,titel,pfad)=>{const b=el(d,'button','header-control sb-k '+klasse);b.type='button';b.title=titel;b.setAttribute('aria-label',titel);if(pfad)b.innerHTML=`<svg viewBox="0 0 18 18" aria-hidden="true"><path d="${pfad}"/></svg>`;return b};
  const logo=d=>{const s=el(d,'span','sb-logo','Schatten-');s.append(el(d,'b','','Berlin'));return s};

  function kleide(){
    const E=app?.element;if(!E||!B)return;const g=geraet(), d=E.ownerDocument, l=netz(), o=ui(g), neu=[o,g.rahmen,g.n,g.wer,g.s,an(),glas(),l.r,l.s,l.da,l.balken].join('|');if(neu===alt)return;alt=neu;
    E.dataset.rahmen=an()?g.rahmen:'aus';E.dataset.modell=an()&&g.id||'';if(o)E.dataset.ui=o;else delete E.dataset.ui;kleideKarte();const k=glas(), farbe=k==='geraet'?g.f:GLAS[k][1];E.style.setProperty('--sb-akz',farbe||g.f);
    if(farbe){E.style.setProperty('--sb-glas',farbe);E.dataset.glas=k}else{E.style.removeProperty('--sb-glas');delete E.dataset.glas}
    B.glas.title=`Glasfarbe: ${GLAS[k][0]}`;B.glas.setAttribute('aria-label',`Glasfarbe wechseln, jetzt ${GLAS[k][0]}`);
    B.pan.textContent='PAN '+g.wer;B.pan.title=g.n?`${g.n}, Gerätestufe ${g.s}`:'';
    [...B.netz.querySelectorAll('i')].forEach((i,n)=>i.classList.toggle('sb-weg',n>=l.balken));B.kein.hidden=l.da;B.netz.title=l.da?l.r>=99?'Kaum Signal':l.r?`Rauschen ${l.r}`:'Voller Empfang':'Kein Netz';B.netz.setAttribute('aria-label',`Empfang ${l.balken} von 4`);
    const schwach=l.r>l.s, st=!l.r?0:schwach?3:l.r/l.s<=.4?1:2;if(st!==stoerung){stoerung=st;plane(true)}
    const S=B.stoer;S.hidden=!l.r;S.style.setProperty('--sb-s',!schwach?Math.min(.5,l.r/l.s*.4).toFixed(2):.7);
    B.voll.setAttribute('aria-pressed',String(!an()));B.voll.title=an()?'Rahmen ausblenden':'Rahmen einblenden';B.voll.setAttribute('aria-label',B.voll.title);
    B.zier.replaceChildren(...['o1','o2','u1','u2'].map(k=>el(d,'i','sb-schraube sb-'+k)),el(d,'span','sb-band',g.wer),...(g.h?[zeichen(d,g)]:[]));
  }
  // Auch die Knöpfe auf der Karte passen zum Modell. Die Karte läuft im eigenen Rahmen und lädt dafür eine kleine Datei nach, aber erst, wenn ein Modell sie braucht.
  function kleideKarte(){
    const i=app?.element?.querySelector('.window-content>iframe'), d=i?.contentDocument;if(!d?.head||!d.getElementById('karte'))return;const o=app.element.dataset.ui;
    if(o){if(!d.getElementById('sb-modelle')){const l=d.createElement('link');l.id='sb-modelle';l.rel='stylesheet';l.href=new URL('karte/modelle.css',import.meta.url).href;d.head.append(l)}d.documentElement.dataset.ui=o}else delete d.documentElement.dataset.ui;
  }
  const kleideSpaeter=I=>I?.querySelector('iframe')?.addEventListener('load',()=>{try{kleideKarte()}catch(e){console.error(ID,e)}});
  // Schlechter Empfang stört das Bild ab und zu für weniger als eine Sekunde. Dazwischen läuft nichts außer einer Uhr. Die Karte selbst wird nie bewegt.
  // Stufe 1 leicht, 2 deutlich, 3 mehr Rauschen, als das Gerät verträgt. Wer in seinem System weniger Bewegung eingestellt hat, sieht nur das stehende Bild.
  const PAUSE=[0,[14,24],[8,15],[6,12]], DAUER=[0,220,380,600];let stoerung=0, uhr=0, ende=0, laeuft=[];
  // Jede Störung endet spätestens nach ihrer Zeit, auch wenn ein langsamer Rechner die Bewegung verspätet anfängt.
  const ruhe=()=>{clearTimeout(ende);for(const a of laeuft)a?.cancel();laeuft=[]};
  const flackern=()=>({aus:0,dezent:1,kraeftig:1.7})[game.settings.get(ID,'flackern')]??1;
  function stoere(){
    const E=app?.element, k=flackern(), st=stoerung;if(!B||!E||!st||!k||app.minimized)return false;const W=E.ownerDocument.defaultView;if(E.ownerDocument.hidden||W.matchMedia('(prefers-reduced-motion:reduce)').matches)return false;
    const t=DAUER[st]*(k>1?1.3:1), g=+W.getComputedStyle(B.stoer).opacity, x=(1+st)*k, o={duration:t,easing:'steps(1)'}, um=n=>Math.max(0,Math.min(.85,g+n));
    ruhe();laeuft=[B.stoer.animate([{opacity:g},{opacity:um(.18*st*k),transform:'translateY(9px)'},{opacity:um(-.1),transform:'translateY(-14px)'},{opacity:um(.1*st*k),transform:'translateY(4px)'},{opacity:g}],o),
    E.querySelector('.window-content>:is(.sb-heim,.sb-post):not([hidden])')?.animate([{transform:'none'},{transform:`translateX(${x}px)`},{transform:`translateX(${-x*1.5}px)`},{transform:`translateX(${x/2}px)`},{transform:'none'}],o)];
    if(st>1||k>1){const H=B.riss.parentNode?.clientHeight??0;laeuft.push(B.riss.animate([{opacity:.35*k,transform:`translateY(${H*.1}px)`},{opacity:.5*k,transform:`translateY(${H*(.4+Math.random()*.4)}px)`},{opacity:0,transform:`translateY(${H*.8}px)`}],{duration:t*1.3,easing:'steps(5)'}))}
    ende=setTimeout(ruhe,t*1.3+100);
    return true;
  }
  function plane(gleich){clearTimeout(uhr);const k=flackern();if(!B||!stoerung||!k)return ruhe();const[a,b]=PAUSE[stoerung];uhr=setTimeout(()=>{try{stoere();plane()}catch(e){console.error(ID,e)}},gleich?800:(a+Math.random()*(b-a))*1000*(k>1?.55:1))}
  // Datum und Ansicht kommen aus der Karte, die ihre eigene Kopfzeile hier nicht zeigt
  function kopf(k){
    if(!B)return;B.datum.textContent=k.text;B.datum.hidden=!k.text;B.datum.disabled=k.fest;B.datum.title=k.fest?'':'Datum ändern';
    modus=k.modus;if(B.wahl)for(const b of B.wahl.children){b.setAttribute('aria-pressed',String(b.dataset.v===k.modus));if(!b.dataset.sicher)b.textContent=b.dataset.v==='leit'?'Leitung':'Spiel'}
  }
  function baue(a){
    app=a;alt='';const E=a.element, d=E.ownerDocument, H=E.querySelector('.window-header'), I=E.querySelector('.window-content');if(!H||!I)return;
    // Datum und Ansicht wechselt die Karte. Ist sie noch nicht da, lädt sie erst.
    const klick=async(w,b)=>{if(b.classList.contains('sb-wartet'))return;if(!app?.bruecke?.klick){b.classList.add('sb-wartet');try{await app?.laden()}catch(e){klage(ID,e)}finally{b.classList.remove('sb-wartet')}}return app?.bruecke?.klick?.(w)}, L=el(d,'div','sb-leiste'), start=knopf(d,'sb-start-knopf','Zum Startbildschirm');start.append(logo(d));
    B={datum:knopf(d,'sb-datum','Datum ändern'),pan:el(d,'span','sb-pan'),netz:el(d,'span','sb-netz'),zier:el(d,'div','sb-zier'),glas:knopf(d,'sb-glas','Glasfarbe wechseln','M9 2.5c2.6 3 4.5 5.3 4.5 8a4.5 4.5 0 0 1-9 0c0-2.7 1.9-5 4.5-8z'),klein:knopf(d,'sb-klein','Einklappen','M3 14h12'),voll:knopf(d,'sb-voll','Rahmen ausblenden','M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4')};
    B.datum.removeAttribute('aria-label');B.datum.hidden=true;B.netz.innerHTML='<i></i><i></i><i></i><i></i>';B.netz.setAttribute('role','img');B.kein=el(d,'span','sb-kein','Kein Netz');B.kein.hidden=true;B.stoer=el(d,'div','sb-stoer');B.stoer.hidden=true;B.riss=el(d,'div','sb-riss');B.zier.setAttribute('aria-hidden','true');
    B.datum.addEventListener('click',()=>klick('#datum',B.datum));
    if(game.user.isGM){B.wahl=el(d,'span','sb-wahl');for(const[v,n]of[['spiel','Spiel'],['leit','Leitung']]){const b=knopf(d,'',n==='Spiel'?'Geheimnisse, Notizen und Grundrisse sind ausgeblendet':'Zeigt auch, was nur die Leitung wissen darf');b.removeAttribute('aria-label');b.textContent=n;b.dataset.v=v;b.setAttribute('aria-pressed',String(v==='spiel'));b.addEventListener('click',async()=>{
      const w=`[data-tu=modus][data-v=${v}]`, sag=t=>{b.textContent=t;clearTimeout(b.sbUhr);b.sbUhr=setTimeout(()=>{b.textContent=n;delete b.dataset.sicher},2500)};
      // Solange die Karte noch lädt, fragt die Leiste selbst nach, statt den Klick liegen zu lassen. Die Frist zum zweiten Tippen beginnt erst, wenn die Karte da ist
      if(v==='leit'&&!b.dataset.sicher&&!app?.bruecke?.klick){if(b.classList.contains('sb-wartet'))return;b.dataset.sicher='1';b.textContent='Nochmal tippen';app?.laden().catch(e=>klage(ID,e)).finally(()=>{if(b.dataset.sicher)sag('Nochmal tippen')});return}
      const schon=b.dataset.sicher;if(schon){delete b.dataset.sicher;clearTimeout(b.sbUhr);b.textContent=n}
      let t=await klick(w,b);if(schon&&t&&t!==n)t=await klick(w,b);if(t&&t!==n)sag(t)});B.wahl.append(b)}}
    B.klein.addEventListener('click',()=>app?.minimized?app.maximize():app?.minimize());
    B.voll.addEventListener('click',()=>{game.settings.set(ID,'rahmen',!an())});
    B.glas.addEventListener('click',()=>{const K=Object.keys(GLAS);game.settings.set(ID,'glas',K[(K.indexOf(glas())+1)%K.length])});
    L.append(start,B.datum,...(B.wahl?[B.wahl]:[]),el(d,'span','sb-luecke'),B.pan,B.kein,B.netz,B.glas,B.klein,B.voll);
    L.addEventListener('dblclick',e=>{if(!e.target.closest('button,.sb-wahl'))return;e.stopPropagation();if(app?.minimized&&e.target.closest('.sb-start-knopf'))app.maximize()});start.addEventListener('pointerenter',()=>{start.title=app?.minimized?'Doppelklick öffnet das Fenster':'Zum Startbildschirm'}); // sonst klappt Foundry das Fenster ein, sobald jemand zügig zweimal auf eine Taste der Leiste drückt, etwa auf „Leitung“
    H.querySelector('.window-title')?.after(L);if(!L.parentNode)H.prepend(L);
    const R=el(d,'div','sb-rand');R.setAttribute('aria-hidden','true');R.append(...[1,2,3,4].map(n=>el(d,'i','sb-r'+n)));E.append(R,B.zier);E.classList.add('sb-commlink');I.append(B.stoer,B.riss);kleideSpaeter(I);kleide();schalteEin(I,a);
  }
  // Startbild liegt nur so lange über dem Fenster, wie die Karte lädt, beim ersten Öffnen mindestens gut eine Sekunde. Ein Klick überspringt es.
  function schalteEin(I,a){
    I.querySelector('.sb-start')?.remove();
    const d=I.ownerDocument, g=geraet(), S=el(d,'div','sb-start'), zeile=el(d,'span','sb-zeile',g.n&&an()?`${g.n} verbunden`:'Karte wird geladen'), da=performance.now(), min=erst?1300:0;erst=false;
    S.append(...(g.h&&an()?[zeichen(d,g)]:[]),logo(d),el(d,'u'),zeile);I.append(S);
    let weg=false;const fort=()=>{if(weg)return;weg=true;S.classList.add('sb-fort');setTimeout(()=>S.remove(),260)};
    S.addEventListener('click',fort);const bereit=()=>setTimeout(fort,Math.max(0,min-(performance.now()-da)));setTimeout(fort,8000);
    queueMicrotask(()=>{if(a.laedt)return a.laedt.then(bereit,fort);if(!(g.n&&an()))zeile.textContent='Kommlink wird gestartet';bereit()}); // ob die Karte gebraucht wird, steht erst fest, wenn die erste App offen ist
  }
  const meins=a=>app&&a&&a===figur(game.user);
  function anmelden(){
    game.settings.register(ID,'rahmen',{name:'Kommlink-Rahmen um die Karte',hint:'Zeigt die Karte von Berlin im Kommlink deines Charakters. Ohne Rahmen hat die Karte etwas mehr Platz. Gilt nur für dich.',scope:'client',config:true,type:Boolean,default:true,onChange:()=>kleide()});
    game.settings.register(ID,'oberflaeche',{name:'Eigene Oberfläche je Kommlink',hint:'Startbildschirm, Leiste und Apps sehen aus wie das Modell deines Charakters. Ausgeschaltet haben alle die schlichte Ansicht. Gilt nur für dich.',scope:'client',config:true,type:Boolean,default:true,onChange:()=>kleide()});
    game.settings.register(ID,'glas',{name:'Glasfarbe des Kommlinks',hint:'Färbt das Display der Karte leicht ein. Der Tropfen in der Leiste wechselt sie ebenfalls. Gilt nur für dich.',scope:'client',config:true,type:String,choices:Object.fromEntries(Object.entries(GLAS).map(([k,[n]])=>[k,n])),default:'klar',onChange:()=>kleide()});
    game.settings.register(ID,'flackern',{name:'Kommlink flackert bei schlechtem Empfang',hint:'Kurze Störungen im Bild, je schlechter der Empfang, desto öfter. Gilt nur für dich.',scope:'client',config:true,type:String,choices:{aus:'Aus',dezent:'Dezent',kraeftig:'Kräftig'},default:'dezent',onChange:()=>plane(true)});
    for(const h of['createItem','updateItem','deleteItem'])Hooks.on(h,i=>{if(meins(i.parent))kleide()});
    Hooks.on('updateActor',a=>{if(meins(a))kleide()});Hooks.on('updateUser',u=>{if(app&&u.id===game.user.id)kleide()});
  }
  const farbe=()=>{const k=glas(), g=geraet();return(k==='geraet'?g.f:GLAS[k][1])||g.f};
  const setzeGlas=k=>game.settings.set(ID,'glas',k);
  return{anmelden,kopf,kleideKarte(){try{kleideKarte()}catch(e){console.error(ID,e)}},figur,farbe,schalteEin,geraet,kleide,GLAS,glas,setzeGlas,ui,an,modus:()=>modus,haenge(I){if(B&&I){I.append(B.stoer,B.riss);kleideSpaeter(I)}},baue:(...a)=>{try{baue(...a)}catch(e){console.error(ID,e);a[0].element?.classList.remove('sb-commlink')}},stoere,fort(){clearTimeout(uhr);ruhe();stoerung=0;app=B=null;alt='';modus='spiel'}};
}
