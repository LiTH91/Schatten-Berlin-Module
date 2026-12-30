// Gruppen im Kommlink: Chats mit mehreren und alle Anrufe, bei denen Spieler einander erreichen.
// Jeder schreibt nur in seinen eigenen Benutzer, so gelten Foundrys Rechte ohne eigenen Sender:
//   gruppen.<Gruppe>.e.<id>={e:'neu'|'dazu'|'weg'|'ja'|'nein'|'ruf'|'aus',z,d,n?,L?,m?,o?}   was in der Gruppe geschah
//   gruppen.<Gruppe>.m.<id>={a?,t,d,z,w?,an?,o?,e?,erst?,alt?}   Nachrichten, e und alt siehe aendern.js. a=als wer der GM schreibt, w=ohne Netz geschrieben, an=Zeit der Zustellung, o=wer gerade kein Netz hatte
//   gruf.<Schlüssel>={id,s:'an'|'aus'|'',z,von,wer,war,N}   ob jemand im Anruf ist (Schlüssel: Gruppe oder p_<Benutzer>_<Benutzer>), N=[[NSC,Stand,Zeit],…] beim GM, nur was dieser GM entschieden hat; je NSC zählt das Neueste. Foundry mischt Objekte beim Ändern, darum stehen immer alle Felder da und N ist eine Liste
// Wer dabei ist, ergibt sich aus der Reihenfolge der Ereignisse. Was jemand nicht durfte, zählt nicht.
// Mitglieder: u-<Benutzer> oder n-<Benutzer oder g>-<Kennung> für NSC
import {folge} from './uhr.js';
import {fassung,felder} from './aendern.js';
import {proLauf} from './lauf.js';
export const KLINGELN=25000, LANGE=12*3600e3, MAX=150;

// Rechnet aus allen Ereignissen, wer wann dabei war. U: Benutzer mit id, isGM
export function rechne(E,gibts=()=>true){
  E=[...E].sort((a,b)=>a.z-b.z||(a.e==='neu'?-1:b.e==='neu'?1:a.id<b.id?-1:1));const an=E.find(e=>e.e==='neu');if(!an)return null;
  const G={n:an.n,von:an.u.isGM?'g':'u-'+an.u.id,M:new Map(),L:[],ab:an.z};
  // Beim Nachspielen zählt, wer damals durfte. Erst am Ende zählt, wen es noch gibt (jetzt)
  const chef=(jetzt=()=>true)=>G.von==='g'||G.M.get(G.von)?.s==='da'&&jetzt(G.von)?G.von:[...G.M.values()].filter(m=>m.s==='da'&&m.id.startsWith('u-')&&jetzt(m.id)).sort((a,b)=>a.ab-b.ab)[0]?.id??'g';
  const setz=(m,s,z)=>{if(m.s==='da'&&s!=='da')m.Z.at(-1)[1]=z;if(m.s!=='da'&&s==='da'){m.Z.push([z,Infinity]);m.ab=z}m.s=s};
  const dazu=(e,L)=>{const N=[];for(const x of Array.isArray(L)?L:[]){if(typeof x?.id!=='string')continue;const npc=!x.id.startsWith('u-');if(npc&&!x.id.startsWith(`n-${e.u.isGM?'g':e.u.id}-`))continue;
    const m=G.M.get(x.id)??{id:x.id,n:String(x.n??'Unbekannt').slice(0,60),b:x.b??'',selbe:!!x.selbe,wert:x.wert??'',Z:[],s:'weg'};if(m.s==='da'||m.s==='ein'&&!e.u.isGM)continue;m.selbst=false;G.M.set(x.id,m);setz(m,npc&&!e.u.isGM?'ein':'da',e.z);N.push(m.id)}return N};
  const schon=new Set();for(const e of E){if(schon.has(e.id))continue;const ich='u-'+e.u.id, darf=e.u.isGM||chef()===ich;let W=null;
    if(e===an){W=dazu(e,[...e.u.isGM?[]:[{id:ich}],...Array.isArray(e.L)?e.L:[]])}
    else if(e.e==='dazu'){if(!darf)continue;W=dazu(e,e.L);if(!W.length)continue}
    else if(e.e==='weg'){const m=G.M.get(e.m), selbst=e.m===ich;if(!m||!selbst&&(!darf||m.s==='weg'))continue;if(selbst&&m.s==='weg'){m.selbst=true;continue}setz(m,'weg',e.z);m.selbst=selbst;W=[e.m]}
    else if(e.e==='ja'||e.e==='nein'){const m=G.M.get(e.m);if(!e.u.isGM||m?.s!=='ein')continue;setz(m,e.e==='ja'?'da':'weg',e.z);W=[e.m]}
    else if(e.e==='name'){if(!darf||typeof e.n!=='string'||!e.n.trim())continue;G.n=e.n.slice(0,60);W=[]}
    else if(e.e==='ruf'||e.e==='aus'){if(!e.u.isGM&&G.M.get(ich)?.s!=='da')continue;W=[]}
    else continue;
    schon.add(e.id);G.L.push({...e,W});
  }
  G.chef=chef(gibts);return G;
}
export const dabei=(G,id,z)=>!!G.M.get(id)?.Z.some(([a,b])=>z>=a&&z<=b);

// Wer ablehnt, klingelt für die anderen weiter, bis die Zeit um ist (nein): Sonst verriete der Zeitpunkt, dass jemand Netz hat und nicht will.
// Stand eines Anrufs. T: Teilnehmer {id,f:Eintrag oder null,npc}, z: jetzt
export function anruf(T,z){
  const ids=new Map();for(const t of T)if(t.f?.id&&(t.f.s==='an'||t.f.war))ids.set(t.f.id,Math.min(ids.get(t.f.id)??Infinity,t.f.von??t.f.z));
  const id=[...ids].sort((a,b)=>b[1]-a[1])[0]?.[0];if(!id)return null;const von=ids.get(id);
  const S=T.map(t=>({...t,s:t.f?.id===id&&t.f.s==='an'?'an':t.f?.id===id&&t.f.war?'war':z-von<KLINGELN?'klingelt':'fort',nein:t.f?.id===id&&t.f.s!=='an'&&!t.f.war})), dran=S.filter(t=>t.s==='an'), klingelt=S.some(t=>t.s==='klingelt');
  return{id,von,S,dran,klingelt,lebt:z-von<LANGE&&dran.some(t=>!t.npc)&&(dran.length>1||klingelt)||z-von<LANGE&&dran.length>0&&klingelt};
}

export function gruppen(ID,H){
  const{zeit,gm,name,bildFigur,spieler,netz,figur,connections,kennung,flagge,stumm,el,knopf,kachel,ecke,leerEcke,ton,klage,besetzt,ORT,vorschlaege,leitung,rueck,bald,NAME,TEXT}=H;
  const alle=()=>game.users.filter(()=>true), ich=()=>game.user, mich=()=>'u-'+ich().id, zufall=()=>foundry.utils.randomID(8), P=(...t)=>[`flags.${ID}`,...t].join('.'), nutzer=id=>id.startsWith('u-')?game.users.get(id.slice(2)):null;
  const warn=t=>{ui.notifications.warn(t);return false}, ohneNetz=()=>!gm()&&!netz(ich()).da&&(warn('Du hast hier kein Netz.'),true);

  /* ---------- Namen ---------- */
  const alias=(k,echt)=>gm()?echt:flagge(ich(),'namen')[k]||echt;
  // Unter welchem Schlüssel der eigene Name eines Mitglieds steht: Wer auch im Kommlink steht, heißt überall gleich
  const schluessel=(G,id)=>{if(id.startsWith('u-'))return id;const[,o,...r]=id.split('-'),k=r.join('-');return o===ich().id||o==='g'&&G?.M.get(id)?.selbe?k:id};
  const echt=(G,id)=>{const u=nutzer(id);if(id.startsWith('u-'))return u?name(u):'Unbekannt';const m=G.M.get(id), o=game.users.get(id.split('-')[1]);if(!m)return'Unbekannt';return o&&[...G.M.values()].some(x=>x!==m&&x.s!=='weg'&&!x.id.startsWith('u-')&&kennung(x.n)===kennung(m.n))?`${m.n} (${name(o)})`:m.n};
  // Beim GM steht bei jeder Connection dabei, von wem sie ist
  const genau=(G,id)=>{const o=game.users.get(id.split('-')[1]), n=echt(G,id);return id.startsWith('u-')||!o||n.endsWith(')')?n:`${n} (${name(o)})`};
  const heisst=(G,id)=>alias(schluessel(G,id),echt(G,id)), bildVon=(G,id)=>bildFigur(nutzer(id))??G.M.get(id)?.b??'';
  const reihe=L=>new Intl.ListFormat('de').format(L);
  async function benenne(k,n,alt){n=n.trim().replace(/\s+/g,' ').slice(0,NAME);if(!n||n===alt)await(flagge(ich(),'namen')[k]?ich().unsetFlag(ID,'namen.'+k):null);else await ich().update({[P('namen',k)]:n})}

  /* ---------- Lesen ---------- */
  const G_=/^g[A-Za-z0-9]{8}$/;
  function sammle(){const A=new Map();for(const u of alle())for(const[g,x]of Object.entries(flagge(u,'gruppen')))if(G_.test(g)&&x){if(!A.has(g))A.set(g,{E:[],M:[],da:new Set()});const a=A.get(g);for(const[id,e]of folge(x.e))if(e&&+e.z)a.E.push({...e,id,u:e.als&&u.isGM?{id:e.als,isGM:!!e.alsGM}:u});for(const[id,m]of folge(x.m))if(m&&+m.z&&typeof m.t==='string'&&!a.da.has(id)&&a.da.add(id))a.M.push({...m,id,hier:u,u:m.als&&u.isGM?{id:m.als,isGM:!!m.alsGM}:u})}return A}
  const gibts=id=>!id.startsWith('u-')||!!nutzer(id), da=G=>[...G.M.values()].filter(m=>m.s==='da'&&gibts(m.id)), nsc=G=>da(G).filter(m=>!m.id.startsWith('u-')), ein=G=>[...G.M.values()].filter(m=>m.s==='ein');
  const ohne=G=>{const o=da(G).map(m=>nutzer(m.id)).filter(u=>u&&!netz(u).da).map(u=>u.id);return o.length?{o}:{}};
  function sagt(G,e,verpasst){
    const w=e.u.isGM?null:e.u.id===ich().id?'Du':heisst(G,'u-'+e.u.id), hat=w==='Du'?'hast':'hat', nn=L=>reihe(L.map(i=>i===mich()&&!gm()?'dich':heisst(G,i))), da=e.W.filter(i=>i.startsWith('u-')||e.u.isGM), g=e.W.filter(i=>!i.startsWith('u-')&&!e.u.isGM), einl=g.length?`${nn(g)} ${g.length>1?'sind':'ist'} eingeladen`:'';
    const einer=i=>i===mich()&&!gm()?['Du','bist','hast']:[heisst(G,i),'ist','hat'];
    switch(e.e){
      case'neu':return[w?`${w} ${hat} die Gruppe angelegt`:'Die Gruppe ist angelegt',einl].filter(Boolean).join('. ');
      case'dazu':return[da.length?da.length===1?`${einer(da[0]).slice(0,2).join(' ')} jetzt dabei`:`${reihe(da.map(i=>einer(i)[0]))} sind jetzt dabei`:'',einl].filter(Boolean).join('. ');
      case'ja':return`${heisst(G,e.m)} ist beigetreten`;case'nein':return`${heisst(G,e.m)} kommt nicht dazu`;
      case'weg':{const[a,b,c]=einer(e.m);return e.m==='u-'+e.u.id?`${a} ${c} die Gruppe verlassen`:`${a} ${b} nicht mehr dabei`+(gm()&&!e.u.isGM?`, entfernt von ${w}`:'')}
      case'name':return w?`${w} ${hat} die Gruppe in „${e.n}“ umbenannt`:`Die Gruppe heißt jetzt „${e.n}“`;
      case'ruf':{const r=e.a&&e.u.isGM?heisst(G,e.a):w??'Jemand';return verpasst?`Verpasster Gruppenanruf von ${r}`:`${r} ${r==='Du'?'hast':'hat'} die Gruppe angerufen`}
      case'aus':return e.c==='niemand'?'Gruppenanruf fehlgeschlagen':'Gruppenanruf beendet';
    }return''}
  const faeden=proLauf(alleFaeden); // im selben Durchlauf für alle dieselbe Liste
  function alleFaeden(){
    const L=[], gelesen=flagge(ich(),'gelesen'), I=mich();
    for(const[id,A]of sammle()){
      const G=rechne(A.E,gibts);if(!G)continue;const m=G.M.get(I);if(!gm()&&(!m||m.s==='weg'&&m.selbst))continue;
      G.id=id;const R=stand(id,G), meins=eintrag(ich(),id), Z=[], weg=(o,z)=>!gm()&&Array.isArray(o)&&o.includes(ich().id)&&stumm(ich(),z), npc=z=>[...G.M.values()].some(x=>!x.id.startsWith('u-')&&dabei(G,x.id,z));
      for(const x of A.M){const a=x.u.isGM?x.a:'u-'+x.u.id;if(typeof a!=='string'||x.u.isGM===a.startsWith('u-')||!dabei(G,a,+x.z))continue;const z=+x.an||+x.z, wartet=!!x.w&&!x.an, mein=gm()?x.u.isGM:a===I;
        if(!gm()&&!mein&&(wartet||!dabei(G,I,z)||weg(x.o,z)))continue;
        const F=fassung(x,e=>gm()||mein||(m.s==='da'||dabei(G,I,e))&&!stumm(ich(),e));
        Z.push({id:x.id,q:x,a,e:F.e,ez:x.alt?.length?F.e:0,z,d:x.d??'',t:F.t.slice(0,TEXT)||(ORT.lies(x.l)?ORT.kurz(ORT.lies(x.l)):''),l:ORT.lies(x.l),nurOrt:!F.t,art:mein?'ich':'er',wer:mein&&!gm()?'':heisst(G,a),wartet,w:!!x.o?.includes?.(ich().id),spaet:!!x.an,neu:!mein&&!wartet&&(!gm()||npc(z))})}
      for(const e of G.L){const z=+e.z, ruf=e.e==='ruf', laeuft=ruf&&R?.lebt&&R.id===e.c, war=ruf&&(e.u.id===ich().id||meins?.id===e.c||gehoert(e.c));
        if(!gm()&&(!dabei(G,I,z)&&!e.W.includes(I)||weg(e.o,z)))continue;
        const neu=e.u.id!==ich().id&&(ruf?!laeuft&&!war&&(!gm()||npc(z)):gm()?!e.u.isGM&&['neu','dazu'].includes(e.e)&&e.W.some(i=>!i.startsWith('u-')):['neu','dazu'].includes(e.e)&&e.W.includes(I));
        const t=sagt(G,e,ruf&&!laeuft&&!war&&e.u.id!==ich().id&&!gm());if(t)Z.push({id:e.id,z,d:e.d??'',t,art:'sys',wer:'',wartet:laeuft,laeuft,w:!!e.o?.includes?.(ich().id),neu,...ruf&&neu?{zn:Math.max(z,+G.L.find(x=>x.e==='aus'&&x.id==='a'+e.c)?.z||z+KLINGELN)}:{}})}
      if(!Z.length)continue;Z.sort((a,b)=>a.z-b.z);const g=+gelesen[id]||0, still=!!flagge(ich(),'still')[id];
      L.push({id,k:id,u:ich(),n:G.n,b:'',zu:'',g:G,Z,z:Z.at(-1).z,offen:Z.filter(x=>x.neu&&(x.zn??x.z)>g).length,still,ruf:R?.lebt?{id:R.id,dran:R.dran.length,ich:meins?.id===R.id&&drin(meins)}:null,drin:gm()||m.s==='da'});
    }return L}

  /* ---------- Schreiben ---------- */
  const ereignis=(g,G,e,id=zufall())=>ich().update({[P('gruppen',g,'e',id)]:{...e,z:zeit(),d:game.settings.get(ID,'datum'),...ohne(G)}});
  async function anlege(n,L){
    if(ohneNetz())return null;n=n.trim().replace(/\s+/g,' ').slice(0,NAME);if(!n){warn('Gib der Gruppe einen Namen.');return null}if(!L.length){warn('Wähle aus, wer dabei sein soll.');return null}
    const g='g'+zufall(), O=L.map(x=>nutzer(x.id)).filter(u=>u&&!netz(u).da).map(u=>u.id);
    await ich().update({[P('gruppen',g)]:{e:{[zufall()]:{e:'neu',n,L,z:zeit(),d:game.settings.get(ID,'datum'),...O.length?{o:O}:{}}},m:{}}});return g;
  }
  async function sende(f,t,wer,l){if(!t&&!l)return false;
    const G=f.g, a=gm()?nsc(G).some(m=>m.id===wer)?wer:als(f):null, z=Math.max(zeit(),1+Math.max(0,...f.Z.map(m=>m.z)));if(gm()&&!a)return warn('Wähle erst aus, als wer du schreibst.');
    if(a)await stimmt(a);await ich().update({[P('gruppen',f.id,'m',zufall())]:{t,...l?{l}:{},z,d:game.settings.get(ID,'datum'),...a?{a}:{},...gm()||netz(ich()).da?ohne(G):{w:1}}});
    const M=folge(flagge(ich(),'gruppen')[f.id]?.m).sort((a,b)=>a[1].z-b[1].z);for(const[id]of M.slice(0,Math.max(0,M.length-MAX)))await ich().unsetFlag(ID,`gruppen.${f.id}.m.${id}`);
    return true;
  }
  // Wer die Gruppe verlassen hat oder ohne Netz ist, soll die Änderung nicht sehen: Dann bleibt die frühere Fassung dabei
  function aendere(f,m,t){
    const x=m.q, fort=[...f.g.M.values()].some(y=>y.id.startsWith('u-')&&y.id!==m.a&&y.s!=='da'&&y.Z.length&&gibts(y.id)), N=felder(x,t,Math.max(zeit(),1+(+x.e||0)),m.wartet,fort||!!ohne(f.g).o);
    return x.hier.update(Object.fromEntries(Object.entries(N).map(([k,w])=>[P('gruppen',f.id,'m',x.id,k),w])));
  }
  const dazu=async(f,L)=>{if(ohneNetz())return false;if(!L.length)return warn('Wähle aus, wer dazukommen soll.');const O=L.map(x=>nutzer(x.id)).filter(u=>u&&!netz(u).da).map(u=>u.id), o=[...new Set([...ohne(f.g).o??[],...O])];await ich().update({[P('gruppen',f.id,'e',zufall())]:{e:'dazu',L,z:zeit(),d:game.settings.get(ID,'datum'),...o.length?{o}:{}}});return true};
  const stimmt=id=>{const[a,o,...r]=id.split('-'), u=a==='n'&&gm()?game.users.get(o):null, x=u?H.stimmt(u,r.join('-')):{};return Object.keys(x).length?u.update(x):null};
  const tu=async(f,e,m)=>{if(e==='ja')await stimmt(m);
    if(e==='weg'&&m!==mich()&&ohneNetz())return;
    if(e==='weg'&&m===mich()){const R=stand(f.id,f.g);if(R?.lebt&&eintrag(ich(),f.id)?.id===R.id&&drin(eintrag(ich(),f.id)))await geh(f.id,R,'aus',false,f.g)}
    return ereignis(f.id,f.g,{e,m});
  };
  const nenne=(f,n)=>{n=n.trim().replace(/\s+/g,' ').slice(0,NAME);if(!n||n===f.g.n||ohneNetz())return Promise.resolve();return ereignis(f.id,f.g,{e:'name',n})};
  // Wird ein Benutzer gelöscht, übernimmt der GM, was er in Gruppen veranlasst hat. Sonst verschwände mit dem Ersteller die ganze Gruppe.
  async function erbe(u){
    if(game.users.activeGM!==ich())return;const neu={}, als=x=>({...x,als:x.als??u.id,alsGM:x.alsGM??u.isGM});
    for(const[g,x]of Object.entries(u.flags?.[ID]?.gruppen??{}))for(const t of['e','m'])for(const[id,y]of Object.entries(x?.[t]??{}))if(y)neu[P('gruppen',g,t,id)]=als(y);
    if(Object.keys(neu).length)await ich().update(neu);
  }
  // Von Anrufen bleiben nur die letzten stehen, alles andere entscheidet, wer dabei ist
  async function kuerze(g){const L=folge(flagge(ich(),'gruppen')[g]?.e).filter(([,e])=>['ruf','aus'].includes(e?.e)).sort((a,b)=>a[1].z-b[1].z);for(const[id]of L.slice(0,Math.max(0,L.length-40)))await ich().unsetFlag(ID,`gruppen.${g}.e.${id}`)}
  async function loesche(g){for(const u of alle()){if(flagge(u,'gruppen')[g])await u.unsetFlag(ID,'gruppen.'+g);if(flagge(u,'gruf')[g])await u.unsetFlag(ID,'gruf.'+g)}}
  // Was ohne Netz geschrieben wurde, geht raus, sobald wieder Empfang da ist. Ist der Spieler nicht da, übernimmt das der GM.
  const raus=new Set();
  function zustellen(L){
    const hier=game.users.activeGM===ich();
    for(const u of alle()){if(u!==ich()&&!(hier&&u.active===false)||u.isGM||!netz(u).da)continue;
      for(const[g,x]of Object.entries(flagge(u,'gruppen'))){const G=G_.test(g)&&L.find(f=>f.id===g)?.g;if(!G)continue;const neu={};let z=zeit();
        for(const[id,m]of folge(x?.m).sort((a,b)=>a[1].z-b[1].z))if(m?.w&&!m.an&&!raus.has(id)){raus.add(id);neu[P('gruppen',g,'m',id,'an')]=z++;const{o}=ohne(G);if(o)neu[P('gruppen',g,'m',id,'o')]=o}
        if(Object.keys(neu).length)u.update(neu).catch(e=>{for(const k of Object.keys(neu))raus.delete(k.split('.').at(-2));console.error(ID,e)})}}
  }

  /* ---------- Anrufe ---------- */
  const paar=(a,b)=>'p_'+[a.id,b.id].sort().join('_'), eintrag=(u,k)=>flagge(u,'gruf')[k]??null, npcVon=x=>Object.fromEntries((Array.isArray(x?.N)?x.N:[]).map(([i,s])=>[i,s])), drin=x=>x?.s==='an'||Object.values(npcVon(x)).includes('an');
  // Welche Anrufe hier schon angekommen sind, also nicht mehr als verpasst zählen. Beim GM genügt es, wenn irgendeiner sich gekümmert hat.
  const gehoert=id=>(gm()?alle().filter(u=>u.isGM):[ich()]).some(u=>{const L=u.getFlag(ID,'gehoert');return Array.isArray(L)&&L.includes(id)}), merkeRuf=id=>{const L=ich().getFlag(ID,'gehoert'), A=Array.isArray(L)?L:[];return{[P('gehoert')]:[...A.filter(x=>x!==id),id].slice(-60)}};
  // Wer kurz weg ist, etwa beim Neuladen, bleibt im Anruf. Erst nach der Schonfrist gilt er als fort.
  const SCHON=15000, fortSeit=new Map(), fehlt=u=>{if(u.active!==false){fortSeit.delete(u.id);return false}if(!fortSeit.has(u.id))fortSeit.set(u.id,zeit());const z=fortSeit.get(u.id)+SCHON;wecke('fort'+u.id,z);return zeit()>=z};
  function teilnehmer(k,G){
    if(k.startsWith('p_')){const U=k.split('_').slice(1).map(i=>game.users.get(i));return U.every(Boolean)?U.map(u=>({id:'u-'+u.id,u,f:weilDa(u,eintrag(u,k))})):[]}
    const keiner=alle().filter(u=>u.isGM).map(u=>fehlt(u)).every(Boolean), L=alle().filter(u=>u.isGM).map(u=>{const x=eintrag(u,k);return x&&keiner&&fehlt(u)?{...x,N:x.N?.map(([i,s,z])=>[i,s==='an'?'war':s,z])}:x}).filter(x=>x?.id).flatMap(x=>(Array.isArray(x.N)?x.N:[]).map(([i,s,z])=>({i,s,x,z:+z||x.z}))).sort((a,b)=>b.z-a.z);
    return da(G).map(m=>{const u=nutzer(m.id);if(u)return{id:m.id,u,f:weilDa(u,eintrag(u,k))};const{x,s}=L.find(y=>y.i===m.id)??{};return{id:m.id,npc:true,f:x?{id:x.id,z:x.z,von:x.von,wer:x.wer,s:s==='an'?'an':'aus',war:+(s==='war')}:null}});
  }
  const weilDa=(u,f)=>f?.s==='an'&&fehlt(u)?{...f,s:'aus',war:1}:f;
  const stand=(k,G)=>{const T=teilnehmer(k,G), R=T.length?anruf(T,zeit()):null;if(R)R.wer=R.S.find(t=>t.f?.id===R.id)?.f.wer;return R};
  const laufend=L=>{const K=new Map();for(const f of L??faeden())if(f.ruf)K.set(f.id,f);const S=gm()?[]:spieler().filter(o=>o.id!==ich().id);for(const o of S)K.set(paar(ich(),o),{o});return[...K].map(([k,f])=>({k,f,R:stand(k,f.g)})).filter(x=>x.R?.lebt)};
  const imAnruf=()=>!gm()&&laufend().some(x=>eintrag(ich(),x.k)?.id===x.R.id&&eintrag(ich(),x.k).s==='an');
  async function rufe(f){
    const k=f.g?f.id:paar(ich(),f.o), R=stand(k,f.g);if(!gm()&&(besetzt()||imAnruf()))return warn('Du bist schon in einem Anruf.');if(ohneNetz())return;
    const a=gm()?als(f):null;if(gm()&&!a)return warn('Wähle erst aus, als wer du anrufst.');
    if(R?.lebt)return gm()?npcs(k,R,[a],'an',f.g):geh(k,R,'an',false,f.g);
    const id=zufall(), z=zeit(), wer=a??mich(), neu={id,z,von:z,wer,war:0,s:gm()?'':'an',N:a?[[a,'an',z]]:[]};
    await ich().update({[P('gruf',k)]:neu,...f.g?{[P('gruppen',k,'e','r'+id)]:{e:'ruf',c:id,z,d:game.settings.get(ID,'datum'),...a?{a}:{},...ohne(f.g)}}:{},...merkeRuf(id)});if(f.g)await kuerze(k);
  }
  // Ändert den eigenen Eintrag. Endet der Anruf damit, kommt eine Zeile in den Verlauf; schreiben zwei zugleich, zählt nur eine.
  async function geh(k,R,s,riss,G){
    if(s==='an'&&(besetzt()||imAnruf()))return warn('Du bist schon in einem Anruf.');if(s==='an'&&ohneNetz())return;
    const war=eintrag(ich(),k)?.id===R.id&&eintrag(ich(),k).s==='an', neu={id:R.id,s,z:zeit(),von:R.von,wer:R.wer,war:+(war&&s!=='an'),N:[]}, S=R.S.map(t=>t.id===mich()?{...t,f:neu}:t);
    await ich().update({[P('gruf',k)]:neu,...merkeRuf(R.id),...s==='an'?{}:schluss(k,R,S,riss,G)});
  }
  async function npcs(k,R,L,s,G){
    if(!L.length)return;if(s==='an')for(const i of L)await stimmt(i);
    const z=zeit(), mein=eintrag(ich(),k), alt=mein?.id===R.id&&Array.isArray(mein.N)?mein.N:[], N={};for(const i of L){const f=R.S.find(t=>t.id===i)?.f, da=f?.id===R.id;N[i]=s==='an'?'an':da&&(f.s==='an'||f.war)?'war':'aus'}
    const neu={id:R.id,s:'',z,von:R.von,wer:R.wer,war:0,N:[...alt.filter(([i])=>!N[i]),...Object.entries(N).map(([i,s])=>[i,s,z])]}, S=R.S.map(t=>N[t.id]?{...t,f:{id:R.id,z:neu.z,von:R.von,s:N[t.id]==='an'?'an':'aus',war:+(N[t.id]==='war')}}:t);
    await ich().update({[P('gruf',k)]:neu,...merkeRuf(R.id),...s==='an'?{}:schluss(k,R,S,false,G)});
  }
  function schluss(k,R,S,riss,G){
    const N=anruf(S,zeit());if(N?.lebt&&N.id===R.id)return{};const andere=S.filter(t=>t.id!==R.wer), sprach=andere.some(t=>t.f?.id===R.id&&(t.f.s==='an'||t.f.war)), z=zeit(), d=game.settings.get(ID,'datum');
    if(!k.startsWith('p_'))return{[P('gruppen',k,'e','a'+R.id)]:{e:'aus',c:sprach?'':'niemand',z,d,...G?ohne(G):{}}};
    const o=k.split('_').slice(1).find(i=>i!==ich().id), nein=andere.some(t=>t.f?.id===R.id&&t.f.s==='aus'&&!t.f.war);
    return{[P('faeden','u-'+o,'n')]:name(game.users.get(o)),[P('faeden','u-'+o,'m','r'+R.id)]:{v:'sys',r:'paar',von:R.wer,c:riss&&sprach?'abgerissen':sprach?'beendet':nein?'abgelehnt':'verpasst',z,d,...!sprach&&!netz(game.users.get(o)).da?{w:1}:{}}};
  }
  // Notizen nur für die Leitung (abgehoert.<Gruppe>, wer.<Benutzer>_<Kennung>), am Benutzer des GM. Bei mehreren GMs zählt die neueste.
  const notiz=(art,k)=>gm()?String(alle().filter(u=>u.isGM).map(u=>flagge(u,art)[k]).filter(Boolean).sort((a,b)=>b.z-a.z)[0]?.t??''):'';
  const notizEntwurf=new Map();
  function notizfeld(d,art,k,text,platz){
    const l=el(d,'label','sb-notizfeld',text), i=el(d,'input'), w=art+k;i.type='text';i.maxLength=NAME*2;i.name='notiz-'+w;i.placeholder=platz;i.autocomplete='off';i.value=notizEntwurf.get(w)??notiz(art,k);
    i.addEventListener('input',()=>notizEntwurf.set(w,i.value));i.addEventListener('change',()=>{const t=i.value.trim();ich().update({[P(art,k)]:{t,z:zeit()}}).then(()=>notizEntwurf.delete(w),klage)});i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();i.blur()}});l.append(i);return l}
  const uhren=new Map(), karten=new Map(), zu=new Set();
  const wecke=(id,z)=>{const n=z-zeit();if(n>0&&!uhren.has(id+z))uhren.set(id+z,setTimeout(()=>{uhren.delete(id+z);bald()},n+60))};
  // Zeigt laufende Anrufe und räumt beendete auf. Gibt zurück, ob es gerade hörbar klingeln soll.
  function zeige(L){
    const offen=new Set(), z=zeit(), leise=gm()&&!leitung();let laut=false;
    const K=new Map(L.filter(f=>f.g).map(f=>[f.id,f]));if(!gm())for(const o of spieler())if(o.id!==ich().id)K.set(paar(ich(),o),{o});
    for(const[k,f]of K){
      const R=stand(k,f.g);if(!R)continue;const mein=eintrag(ich(),k), ichAn=gm()?R.S.some(t=>t.npc&&t.s==='an'):mein?.id===R.id&&drin(mein), netzDa=gm()||netz(ich()).da;
      if(!R.lebt||!netzDa||f.g&&!gm()&&!f.drin){if((gm()?game.users.activeGM===ich()&&ichAn:ichAn)&&!zu.has(k+R.id)){zu.add(k+R.id);(gm()?npcs(k,R,R.S.filter(t=>t.npc&&t.s==='an').map(t=>t.id),'aus',f.g):geh(k,R,'aus',R.lebt&&!netzDa,f.g)).catch(e=>{zu.delete(k+R.id);console.error(ID,e)})}continue}
      zu.delete(k+R.id);wecke(R.id,R.von+KLINGELN);const NN=R.S.filter(t=>t.npc), klingeln=gm()?NN.filter(t=>t.s==='klingelt'&&!t.nein):R.S.filter(t=>t.id===mich()&&t.s==='klingelt'&&!t.nein);
      if(gm()&&!NN.length||!ichAn&&!klingeln.length)continue;
      const fuerMich=klingeln.length>0&&!ichAn;if(fuerMich){if(!f.g||z-R.von<5500)laut=true;if(f.g)wecke(R.id,R.von+5500)}
      offen.add(k);karte(k,f,R,{ichAn,fuerMich,klingeln,NN,leise});
    }
    for(const[k,x]of karten)if(!offen.has(k)){x.e.remove();karten.delete(k)}
    return laut;
  }
  function wie(t,R,leise){
    const u=t.u, nah=!gm()&&t.id===mich();if(t.s==='an')return'dran'+((nah||gm()&&!leise)&&u&&netz(u).r>0?', es rauscht':'');
    if(gm()&&!leise&&t.npc&&t.nein)return'geht nicht ran';if(gm()&&!leise&&u&&t.s!=='war'){if(!netz(u).da)return'kein Netz';if(u.active===false)return'nicht da';if(t.nein)return'abgelehnt';if(t.s==='fort')return'geht nicht ran'}
    return{klingelt:'klingelt',war:'nicht mehr dran',fort:'nicht erreichbar'}[t.s];
  }
  let geklickt=['',0]; // Ein Doppelklick auf „Annehmen“ soll nicht gleich wieder auflegen
  const gross=new Set(); // aufgeklappte Karten, sonst steht ein Gespräch als schmale Zeile da
  function karte(k,f,R,{ichAn,fuerMich,klingeln,NN,leise}){
    const d=document, G=f.g, S=R.S.map(t=>[t.id,wie(t,R,leise),G?heisst(G,t.id):'']), auf=leise?gross.has(R.id):!!klingeln.length||gross.has(R.id), titel=!G?alias('u-'+f.o.id,name(f.o)):leise&&!auf?'Gruppenanruf':G.n, st=JSON.stringify([R.id,auf,titel,ichAn,fuerMich,G?G.n:alias('u-'+f.o.id,name(f.o)),S]), alt=karten.get(k);if(alt?.st===st)return;
    const fokus=alt?.e.contains(d.activeElement)?[...alt.e.querySelectorAll('button')].indexOf(d.activeElement):-1, e=el(d,'div','sb-ruf'+(fuerMich?' sb-laeutet':'')), o=el(d,'div','sb-wer'), t=el(d,'div'), w=el(d,'div','sb-wahl2'), ja=(x,fn)=>knopf(d,x[0],x[1],()=>{const eben=geklickt[0]===R.id+(x[2]??'')&&Date.now()-geklickt[1]<500;geklickt=[R.id+(x[2]??''),Date.now()];if(!eben)Promise.resolve(fn()).catch(klage)});
    const mehr=()=>{const b=knopf(d,'sb-klapp',auf?'Kleiner':'Anzeigen',()=>{auf?gross.delete(R.id):gross.add(R.id);karten.get(k).st='';karte(k,f,R,{ichAn,fuerMich,klingeln,NN,leise})});b.setAttribute('aria-expanded',String(auf));return b};
    if(G){t.append(el(d,'b','',titel),el(d,'span','',leise&&!auf?`${R.dran.length} dran${klingeln.length?', es klingelt':''}`:ichAn?`Gruppenanruf, ${R.dran.length} dran`:`${R.wer?heisst(G,R.wer):'Jemand'} ruft die Gruppe an`));o.append(zeichen(d),t);
      const T=el(d,'div','sb-dran');for(const x of R.S){const r=el(d,'div');r.append(kachel(d,heisst(G,x.id),bildVon(G,x.id)),el(d,'span','',!gm()&&x.id===mich()?'Du':heisst(G,x.id)),el(d,'i','',wie(x,R,leise)));if(gm()&&x.npc)r.append(ja(['sb-klein2 '+(x.s==='an'?'sb-nein':'sb-ja'),x.s==='an'?'Auflegen':'Rangehen',x.id],()=>npcs(k,R,[x.id],x.s==='an'?'aus':'an',G)));T.append(r)}e.append(o);if(auf)e.append(T);else e.classList.add('sb-schmal')}
    else{const n=titel, r=netz(ich()).r>0?', es rauscht':'';t.append(el(d,'b','',n),el(d,'span','',ichAn?(R.dran.length>1?'im Gespräch'+r:'es klingelt'):'ruft an'));o.append(kachel(d,n,bildFigur(f.o)),t);e.append(o);if(ichAn&&R.dran.length>1)e.classList.add('sb-schmal')}
    if(gm()){const an=NN.filter(t=>t.s==='an');if(auf&&klingeln.length>1)w.append(ja(['sb-ja','Alle rangehen'],()=>npcs(k,R,klingeln.map(t=>t.id),'an',G)));
      if(auf&&(an.length||klingeln.length))w.append(ja(['sb-nein',an.length?'Alle NSC auflegen':'Kein NSC geht ran'],()=>npcs(k,R,[...an,...klingeln].map(t=>t.id),'aus',G)));if(leise||!klingeln.length)w.append(mehr())}
    else{w.append(...fuerMich?[ja(['sb-ja','Annehmen'],()=>geh(k,R,'an',false,G)),ja(['sb-nein','Ablehnen'],()=>geh(k,R,'aus',false,G))]:[ja(['sb-nein','Auflegen'],()=>geh(k,R,'aus',false,G))]);if(G&&!fuerMich)w.append(mehr())}
    e.append(w);if(alt)alt.e.replaceWith(e);else ecke().prepend(e);H.platz();karten.set(k,{e,st});if(fokus>=0)([...e.querySelectorAll('button')][fokus]??e.querySelector('button'))?.focus();
  }

  /* ---------- Ansicht ---------- */
  const zeichen=d=>{const k=el(d,'span','sb-kachel sb-gzeichen');k.setAttribute('aria-hidden','true');k.innerHTML='<svg viewBox="0 0 44 44"><circle cx="16" cy="15" r="7"/><path d="M4 37c0-8 5-12 12-12s12 4 12 12M28 9a7 7 0 0 1 0 13M33 26c4 2 7 5 7 11"/></svg>';return k};
  const STIFT='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 36l2-9L30 7l7 7-20 20zM26 11l7 7"/></svg>';
  // Stift neben einem Namen. Offen ist immer nur ein Feld, sein Inhalt übersteht neues Zeichnen.
  let offenNamen=null, heimkehr='';
  function stift(d,ort,k,alt,neu){const b=knopf(d,'sb-stift','',()=>{offenNamen={ort,k,t:flagge(ich(),'namen')[k]||alt,frisch:true};neu()});b.innerHTML=STIFT;b.title='Umbenennen';b.setAttribute('aria-label',alias(k,alt)+' umbenennen');if(heimkehr===ort+k){heimkehr='';queueMicrotask(()=>b.focus({preventScroll:true}))}return b}
  function namensfeld(d,ort,k,alt,neu){
    if(offenNamen?.ort!==ort||offenNamen.k!==k)return null;const F=el(d,'form','sb-namensfeld'), i=el(d,'input'), w=el(d,'div','sb-reihe'), s=el(d,'button','sb-b sb-sende','Speichern'), fertig=()=>{offenNamen=null;heimkehr=ort+k;neu()};
    i.type='text';i.maxLength=NAME;i.value=offenNamen.t;i.setAttribute('aria-label','Eigener Name für '+alt);i.addEventListener('input',()=>{if(offenNamen)offenNamen.t=i.value});i.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fertig()}});
    s.type='submit';w.append(s,knopf(d,'','Abbrechen',fertig));F.append(i,el(d,'small','',`Die anderen sehen weiter „${alt}“. Leer lassen, um den Namen zurückzusetzen.`),w);
    F.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();benenne(k,i.value,alt).then(fertig,klage)});const erst=offenNamen.frisch;offenNamen.frisch=false;if(erst||offenNamen.fokus)queueMicrotask(()=>{i.focus();if(erst)i.select()});i.addEventListener('focus',()=>{if(offenNamen)offenNamen.fokus=true});i.addEventListener('blur',()=>{if(i.isConnected&&offenNamen)offenNamen.fokus=false});return F}

  // Als wer der GM in einer Gruppe schreibt. Bei mehreren NSC wählt er in jeder Gruppe neu, damit niemand versehentlich spricht.
  const alsWer=new Map(), als=f=>{const N=nsc(f.g);return N.length===1?N[0].id:N.some(m=>m.id===alsWer.get(f.id))?alsWer.get(f.id):null}, verlasse=id=>{alsWer.delete(id);merkzettel.delete(id);npcText='';gruppenName=null};
  const zweimal=(b,fn,frage)=>{const w=b.querySelector('.sb-wort2')??b;if(b.dataset.sicher)return Date.now()-b.dataset.sicher>400?fn():undefined;const t=w.textContent;b.dataset.sicher=Date.now();w.textContent=frage;setTimeout(()=>{delete b.dataset.sicher;w.textContent=t},3500)};

  // Auswahl von Mitgliedern: Team, eigene Connections, beim GM beliebige NSC
  function auswahl(d,G,merk,geaendert,sofort){
    const A=el(d,'div','sb-auswahl'), drinnen=id=>G&&['da','ein'].includes(G.M.get(id)?.s), haken=(x,t)=>{const l=el(d,'label'), i=el(d,'input');i.type='checkbox';i.value=x.id;i.checked=merk.has(x.id);i.addEventListener('change',()=>{i.checked?merk.set(x.id,x):merk.delete(x.id);geaendert()});l.append(i,t);return l}, feld=(t,L)=>{const f=el(d,'fieldset'), r=el(d,'div','sb-an');f.append(el(d,'legend','',t),r);r.append(...L);A.append(f)};
    const T=spieler().filter(u=>u.id!==ich().id&&!drinnen('u-'+u.id));if(T.length)feld(gm()?'Spieler':'Team',T.map(u=>haken({id:'u-'+u.id},alias('u-'+u.id,name(u)))));
    if(!gm()){const C=connections().map(c=>({c,id:`n-${ich().id}-${kennung(c.n)}`})).filter((x,i,L)=>!drinnen(x.id)&&L.findIndex(y=>y.id===x.id)===i);if(C.length)feld('Connections und Kommcodes',C.map(({c,id})=>haken({id,n:c.n,b:c.b,wert:c.einfluss||c.treue?`Einfluss ${c.einfluss}, Loyalität ${c.treue}`:''},alias(kennung(c.n),c.n))))}
    else{const N=[...merk.values()].filter(x=>!x.id.startsWith('u-')), r=el(d,'div','sb-npcwahl'), i=el(d,'input'), bekannt=k=>spieler().filter(u=>flagge(u,'faeden')[k]?.n||H.bekannte(u).some(c=>kennung(c.n)===k)), h=()=>{const n=i.value.trim().replace(/\s+/g,' ').slice(0,NAME);if(!n)return warn('Trag einen Namen ein.');const id='n-g-'+kennung(n);if(drinnen(id)||G&&nsc(G).some(m=>kennung(m.n)===kennung(n)))return warn(`${n} ist schon dabei.`);const W=bekannt(kennung(n)), x={id,n,b:W.length?vorschlaege().get(kennung(n))?.b??'':'',selbe:W.length>0,wo:W.map(name)};npcText='';merk.set(id,x);sofort&&!W.length?sofort():geaendert(true)};
      if(N.length)feld('NSC',N.map(x=>haken(x,x.n)));for(const x of N)if(x.wo?.length){const l=el(d,'label','sb-schalter'), c=el(d,'input');c.type='checkbox';c.value='selbe-'+x.id;c.checked=x.selbe;c.addEventListener('change',()=>{x.selbe=c.checked;geaendert()});l.append(c,`Dieselbe Person wie „${x.n}“ bei ${reihe(x.wo)}`);A.append(l)}i.type='text';i.maxLength=NAME;i.placeholder='zum Beispiel Herr Schmidt';i.value=npcText;i.addEventListener('input',()=>{npcText=i.value});i.setAttribute('list','sb-gabsender');i.name='gnpc';i.dataset.npc='1';i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();h()}});{const dl=el(d,'datalist');dl.id='sb-gabsender';dl.append(...[...vorschlaege().values()].slice(0,400).map(v=>{const o=el(d,'option');o.value=v.n;return o}));const l=el(d,'label','','Name des NSC');l.append(i);r.append(l,knopf(d,'',sofort?'NSC dazuholen':'NSC eintragen',h),dl)}A.append(r)}
    const E=[...merk.values()].filter(x=>!x.id.startsWith('u-'));const n=E.map(x=>gm()?x.n:alias(kennung(x.n),x.n));A.append(el(d,'p','sb-hinweis2',(!gm()&&E.length?`${reihe(n)} ${n.length>1?'werden':'wird'} eingeladen. `:'')+(gm()&&E.length?`Alle in der Gruppe sehen dann ${reihe(n.map(x=>`„${x}“`))}. `:'')+'Wer dabei ist, liest ab dann mit und sieht die anderen Mitglieder.'));
    return A}
  // Nach dem Neuzeichnen steht der Fokus wieder auf demselben Feld oder Knopf, nicht nur an derselben Stelle
  const kenn=e=>e.name||(e.type==='checkbox'?e.value:'')||e.getAttribute('aria-label')||(e.closest('.sb-kontakt')?.querySelector('b')?.textContent??'')+'/'+(e.textContent||e.title);
  function mitFokus(d,E,fn){const a=E.contains(d.activeElement)?d.activeElement:null, k=a&&kenn(a), p=a?.selectionStart;fn();if(!a||E.contains(d.activeElement))return;const n=[...E.querySelectorAll('button,input,textarea,select')].find(x=>kenn(x)===k);n?.focus({preventScroll:true});if(n&&p!=null)try{n.setSelectionRange(p,p)}catch{}}
  const rein=merk=>[...merk.values()].map(({id,n,b,selbe,wert})=>id.startsWith('u-')?{id}:{id,n,b:gm()&&!selbe?'':b,...selbe?{selbe:1}:{},...wert?{wert}:{}});
  const neuMerk=new Map();let neuName='';
  function form(d,F,fertig){ // Neue Gruppe
    const male=fokus=>{const i=el(d,'input'), l=el(d,'label','','Name der Gruppe'), s=el(d,'button','sb-b sb-sende','Gruppe anlegen'), oben=F.scrollTop;i.maxLength=NAME;i.name='gname';i.autocomplete='off';i.placeholder='zum Beispiel Job Spandau';i.value=neuName;i.addEventListener('input',()=>{neuName=i.value});l.append(i);s.type='submit';
      const kopf=el(d,'div','sb-neukopf');kopf.append(rueck(d),el(d,'h3','','Neue Gruppe'));mitFokus(d,F,()=>F.replaceChildren(kopf,l,auswahl(d,null,neuMerk,male),s));F.scrollTop=oben;if(fokus===true)F.querySelector('[data-npc]')?.focus()};
    F.onsubmit=async e=>{e.preventDefault();if(F.dataset.geht)return;F.dataset.geht='1';try{const g=await anlege(neuName,rein(neuMerk));if(g){neuMerk.clear();neuName='';F.dataset.st='';fertig(g)}}catch(x){klage(x)}finally{delete F.dataset.geht}};
    const st=JSON.stringify([spieler().map(u=>[u.id,name(u)]),gm()?0:connections().map(c=>c.n),flagge(ich(),'namen')]);if(F.dataset.st!==st||!F.childElementCount){F.dataset.st=st;male()}
  }
  const merkzettel=new Map(), mMerk=id=>{if(!merkzettel.has(id))merkzettel.set(id,new Map());return merkzettel.get(id)};let npcText='', gruppenName=null;
  const X='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M12 12l20 20M32 12L12 32"/></svg>', HOERER='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M9 6l7-1 4 9-5 4c2 5 6 9 11 11l4-5 9 4-1 7c-1 3-4 4-7 3C18 34 10 26 6 13c-1-3 0-6 3-7z"/></svg>', LEUTE='<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="16" cy="15" r="7"/><path d="M4 37c0-8 5-12 12-12s12 4 12 12M28 9a7 7 0 0 1 0 13M33 26c4 2 7 5 7 11"/></svg>';
  // Knopf, der im engen Fenster nur sein Zeichen zeigt
  const zeichenknopf=(d,k,t,svg,fn,label=t)=>{const b=knopf(d,'sb-zk '+k,'',fn);b.innerHTML=svg;b.append(el(d,'span','sb-wort2',t));b.setAttribute('aria-label',label);b.title=label;return b};
  function mitglieder(d,E,f,neu){
    const G=f.g, darf=gm()||G.chef===mich()&&f.drin, L=[...G.M.values()].filter(m=>m.s!=='weg').sort((a,b)=>(a.s==='ein')-(b.s==='ein')||(a.ab??0)-(b.ab??0)), T=[el(d,'h3','','Mitglieder')];
    for(const m of L){const z=el(d,'div','sb-kontakt'), t=el(d,'div'), r=el(d,'div','sb-reihe'), selbst=!gm()&&m.id===mich(), alt=echt(G,m.id), k=schluessel(G,m.id), b=el(d,'b','',selbst?'Du':heisst(G,m.id));
      if(!gm()&&!selbst)b.append(stift(d,'mitgl',k,alt,neu));t.append(b);const was=[gm()&&m.id.startsWith('n-')&&game.users.get(m.id.split('-')[1])?'Connection von '+name(game.users.get(m.id.split('-')[1])):'',!selbst&&alt!==heisst(G,m.id)?'in der Gruppe: '+alt:'',m.s==='ein'?'eingeladen':'',m.id===G.chef?'verwaltet die Gruppe':''].filter(Boolean).join(', ');if(was)t.append(el(d,'small','',was));const nf=namensfeld(d,'mitgl',k,alt,neu);if(nf)t.append(nf);
      if(gm()&&m.s==='ein')r.append(knopf(d,'sb-sende','Beitreten',()=>tu(f,'ja',m.id)?.catch(klage)),knopf(d,'','Ablehnen',()=>tu(f,'nein',m.id)?.catch(klage)));
      else if(darf&&!selbst){const w=zeichenknopf(d,'','Entfernen',X,()=>zweimal(w,()=>tu(f,'weg',m.id)?.catch(klage),'Wirklich?'),heisst(G,m.id)+' entfernen');r.append(w)}
      z.append(kachel(d,heisst(G,m.id),bildVon(G,m.id)),t,r);T.push(z)}
    if(gm()&&G.von!=='g')T.push(el(d,'small','','Angelegt von '+echt(G,G.von)));
    if(darf){const mk=mMerk(f.id), hol=()=>dazu(f,rein(mk)).then(ok=>{if(ok)mk.clear();neu()},klage), A=auswahl(d,G,mk,x=>{neu();if(x===true)E.querySelector('[data-npc]')?.focus()},gm()?hol:null);if(A.querySelector('.sb-an,.sb-npcwahl'))T.push(el(d,'h3','','Dazuholen'),A,...gm()&&!mk.size?[]:[knopf(d,'sb-sende','Dazuholen',hol)])}
    if(gm()&&leitung())T.push(el(d,'h3','','Nur für die Leitung'),notizfeld(d,'abgehoert',f.id,'Abgehört von','zum Beispiel Renraku. Leer heißt: niemand'));T.push(el(d,'h3','','Gruppe'));if(darf){const F=el(d,'form','sb-gname'), l=el(d,'label','','Name der Gruppe'), i=el(d,'input'), s=el(d,'button','sb-b','Umbenennen');i.type='text';i.name='gruppenname';i.maxLength=NAME;i.value=gruppenName??G.n;i.addEventListener('input',()=>{gruppenName=i.value});s.type='submit';l.append(i);F.append(l,s);F.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();nenne(f,i.value).then(()=>{gruppenName=null},klage)});T.push(F)}const l=el(d,'label','sb-schalter'), i=el(d,'input');i.type='checkbox';i.checked=f.still;i.addEventListener('change',()=>(i.checked?ich().update({[P('still',f.id)]:true}):ich().unsetFlag(ID,'still.'+f.id)).catch(klage));l.append(i,'Stumm: keine Meldung und kein Ton bei neuen Nachrichten. Anrufe klingeln weiter.');T.push(l);
    if(!gm()){const w=knopf(d,'','Gruppe verlassen',()=>zweimal(w,()=>tu(f,'weg',mich())?.catch(klage),'Wirklich verlassen?'));T.push(w,el(d,'small','','Der Verlauf verschwindet dann bei dir. Zurück kommst du nur, wenn dich jemand dazuholt.'))}
    mitFokus(d,E,()=>E.replaceChildren(...T));
  }
  // Knöpfe im Kopf und die Zeilen des GM darunter
  function kopf(d,f,offen,umschalten){
    const K=[], G=f.g;if(!f.drin){K.push(knopf(d,'','Aus der Liste nehmen',()=>tu(f,'weg',mich())?.catch(klage)));return K}
    if((!gm()||nsc(G).length)&&!f.ruf?.ich&&(da(G).length>1||f.ruf)){const b=zeichenknopf(d,'',f.ruf?'Dazukommen':'Alle anrufen',HOERER,()=>f.ruf?Promise.resolve(rufe(f)).catch(klage):zweimal(b,()=>Promise.resolve(rufe(f)).catch(klage),'Wirklich alle?'));K.push(b)}
    const m=zeichenknopf(d,'','Mitglieder',LEUTE,umschalten);m.setAttribute('aria-pressed',String(offen));K.push(m);return K}
  const unter=f=>f.drin?[reihe([...!gm()?['Du']:[],...da(f.g).filter(m=>gm()||m.id!==mich()).map(m=>heisst(f.g,m.id))])+'.',f.ruf?`Anruf läuft, ${f.ruf.dran} dran.`:'',gm()&&leitung()&&notiz('abgehoert',f.id)?`Abgehört von ${notiz('abgehoert',f.id)}.`:''].filter(Boolean).join(' '):'Du bist nicht mehr dabei.';
  function gmZeile(d,f,neu,mitgl){
    const G=f.g, T=[];for(const m of ein(G)){const r=el(d,'div','sb-als');r.append(el(d,'span','',`${genau(G,m.id)} ist eingeladen${m.wert&&leitung()?` (${m.wert})`:''}.`),knopf(d,'sb-sende','Beitreten',()=>tu(f,'ja',m.id)?.catch(klage)),knopf(d,'','Ablehnen',()=>tu(f,'nein',m.id)?.catch(klage)));T.push(r)}
    const r=el(d,'div','sb-als'), a=als(f), N=nsc(G);r.append(el(d,'span','',N.length?a?'Du schreibst als':'Wähle, als wer du schreibst:':'Du liest nur mit.'),...N.map(m=>{const b=knopf(d,'',genau(G,m.id),()=>{alsWer.set(f.id,m.id);neu()});b.setAttribute('aria-pressed',String(m.id===a));return b}),knopf(d,'','NSC dazuholen …',mitgl));T.push(r);return T}
  const kurz=f=>`Gruppe, ${da(f.g).length} dabei`;
  // Zeile aus einem Anruf zwischen zwei Spielern, aus der Sicht dieses Browsers
  const paarzeile=m=>{const ichRief=m.von===mich();return{t:({abgerissen:'Die Verbindung ist abgerissen',beendet:'Anruf beendet',abgelehnt:ichRief?'Anruf fehlgeschlagen':'Anruf abgelehnt',verpasst:ichRief?'Anruf fehlgeschlagen':'Verpasster Anruf'})[m.c]??'Anruf',neu:!gm()&&m.c==='verpasst'&&!ichRief}};
  function start(){for(const[k,x]of Object.entries(flagge(ich(),'gruf'))){if(zeit()-x?.von<KLINGELN)continue; // es klingelt noch, nach dem Neuladen geht es weiter
    if(!drin(x)||zeit()-x.von<LANGE&&alle().some(u=>u!==ich()&&u.active!==false&&eintrag(u,k)?.id===x.id&&drin(eintrag(u,k))))continue;ich().unsetFlag(ID,'gruf.'+k).catch(e=>console.error(ID,e))}}
  Hooks.on('userConnected',()=>bald());Hooks.on('deleteUser',u=>{erbe(u).catch(e=>console.error(ID,e));bald()});
  return{aendere,ohneStand:(f,m)=>da(f.g).filter(x=>x.id!==m.a&&nutzer(x.id)&&Array.isArray(m.q.alt)&&m.q.alt.length&&stumm(nutzer(x.id),m.e)).map(x=>heisst(f.g,x.id)),istDa:(f,id)=>f.g.M.get(id)?.s==='da',nameVon:(f,id)=>heisst(f.g,id),stimmtNsc:a=>stimmt(a),warDa:(f,id,z)=>dabei(f.g,id,z),hatNsc:f=>nsc(f.g).length>0,notiz,notizfeld,kurz,mitFokus,genau,alias,faeden,sende,zustellen,rufe,zeige,imAnruf,leer:()=>!karten.size,start,loesche,stift,namensfeld,als,verlasse,form,mitglieder,kopf,unter,gmZeile,zeichen,paarzeile,tu,vonGM:(u,k)=>flagge(u,'namen')[k]??''};
}
