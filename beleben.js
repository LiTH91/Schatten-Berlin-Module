// „Karte beleben“: stellt Passanten, Gäste und Personal auf die offene spielbare Karte und räumt sie wieder weg. Nur für die Spielleitung.
// Wo jemand stehen oder sitzen kann, steht im Kartenpaket: k.plaetze = [[Ebene, x, y, wer, fest], …], x und y in Bildpunkten für die Mitte der Figur,
// `wer` ist eine Gruppe von unten oder eine einzelne Figur, fest=1 heißt Personal, das immer da ist. Die übrigen Plätze stehen schon gemischt.
const GRUPPEN={
  strasse:'passantin passant passantin-zwerg touristin kurier arbeiter angestellte anzug obdachlose taschendiebin gangerin ganger haendler',
  besucher:'passantin passant passantin-zwerg touristin clubgast angestellte taschendiebin arbeiter stammgast',
  gaeste:'passantin passant passantin-zwerg touristin angestellte anzug arbeiter hafenarbeiter mechanikerin kurier stammgast',
  tee:'passantin passant passantin-zwerg haendler touristin angestellte schieber',
  kneipe:'stammgast bargast arbeiter hafenarbeiter mechanikerin passantin-zwerg passant gangerin kurier',
  club:'clubgast taenzerin bargast musikerin touristin gangerin ganger taschendiebin passantin stammgast kurier',
  punk:'ganger gangerin musikerin schlagzeugerin clubgast strassenmusiker mechanikerin bargast kurier stammgast',
  edel:'anzug angestellte touristin clubgast taenzerin passant passantin schieber',
  spieler:'clubgast stammgast bargast touristin passant passantin-zwerg anzug taschendiebin schieber arbeiter',
  schule:'angestellte passant passantin passantin-zwerg touristin anzug',
  frauen:'passantin passantin-zwerg touristin angestellte mechanikerin musikerin',
  bar:'barkeeper barkeeperin', bedienung:'kellnerin barkeeperin', empfang:'angestellte kellnerin', croupier:'kellnerin barkeeper', kueche:'koch',
  tuer:'tuersteher wachmann sicherheitsfrau', wache:'wachmann sicherheitsfrau', wachefrau:'sicherheitsfrau', buero:'anzug angestellte',
  laden:'haendler passantin-zwerg taliskraemerin', werk:'arbeiter mechanikerin hafenarbeiter', putz:'putzkraft', doc:'strassendoc',
  buehne:'taenzerin musikerin saenger', tanz:'taenzerin', musik:'musikerin saenger schlagzeugerin', strassenmusik:'strassenmusiker',
  vory:'tuersteher ganger gangerin wachmann schieber', ganger:'ganger gangerin tuersteher'
};
const MENGE={ruhig:.35,normal:.65,voll:1}, ENG=.9; // so viele der losen Plätze, und so nah dürfen zwei Figuren stehen, in Feldern

/** Wer steht wo? plaetze wie oben, da: Kennungen der Figuren, die es gibt, belegt: [[Ebene, x, y], …]. Liefert [[Ebene, x, y, Figur], …] */
import {tokenVon} from './klartext.js';
export function verteile({plaetze,menge,raster,da,belegt=[],zufall=Math.random}){
  const lose=plaetze.filter(p=>!p[4]), P=[...plaetze.filter(p=>p[4]),...misch(lose,zufall).slice(0,Math.ceil(lose.length*menge))];
  const steht=belegt.map(b=>[...b]), oft=new Map(), aus=[], fern=(a,b)=>Math.hypot(a[1]-b[1],a[2]-b[2])/raster;
  for(const p of P){
    const [e,x,y,wer]=p, W=(GRUPPEN[wer]?.split(' ')??[wer]).filter(f=>da.has(f));if(!W.length||steht.some(b=>b[0]===e&&fern(b,p)<ENG))continue;
    // Dieselbe Figur möglichst nicht zweimal in Sichtweite
    const wie=f=>(oft.get(f)??0)+aus.reduce((n,b)=>n+(b[3]===f&&b[0]===e&&fern(b,p)<9?9:0),0)+zufall(), f=W.map(f=>[wie(f),f]).sort((a,b)=>a[0]-b[0])[0][1];
    oft.set(f,(oft.get(f)??0)+1);steht.push(p);aus.push([e,x,y,f]);
  }
  return aus;
}
function misch(L,zufall){L=[...L];for(let i=L.length;i>1;){const j=Math.floor(zufall()*i--);[L[i],L[j]]=[L[j],L[i]]}return L}

export function beleben(ID,{karten,akteure}){
  const flagge=t=>!!t.flags?.[ID]?.belebt, akteur=a=>a.getFlag(ID,'akteur'), sag=(t,art='info')=>ui.notifications[art](t);let beschaeftigt=false;
  async function frage(text,K){
    const D=foundry.applications.api.DialogV2;await foundry.applications.instances.get('sb-beleben')?.close({animate:false});
    return new Promise(ja=>{
      const d=new D({id:'sb-beleben',window:{title:'Karte beleben',icon:'fa-solid fa-people-group'},position:{width:460},content:text,buttons:K.map(([action,label,icon],i)=>({action,label,...(icon?{icon}:{}),default:!i,callback:()=>ja(action)}))});
      d.addEventListener('close',()=>ja('nein'));d.render({force:true}); // auch das Kreuz oben ist ein Nein
    });
  }
  async function raeume(s){
    const kampf=new Set(game.combats.filter(c=>c.started).flatMap(c=>[...c.combatants].filter(k=>k.sceneId===s.id).map(k=>k.tokenId)));
    const T=[...s.tokens].filter(flagge), weg=T.filter(t=>!kampf.has(t.id)).map(t=>t.id);
    if(weg.length)await s.deleteEmbeddedDocuments('Token',weg);return[weg.length,T.length-weg.length];
  }
  async function fuelle(s,k,menge){
    const ort=s.getFlag(ID,'karte'), r=s.grid.size, ebene=e=>karten.kennung(ort,e), E=new Map(k.ebenen.map(e=>[ebene(e.id),e.unten])), hier=new Set([...s.levels].map(l=>l._id)), A=new Map;
    for(const a of game.actors)if(akteur(a)&&!A.has(akteur(a)))A.set(akteur(a),a);
    const belegt=[...s.tokens].map(t=>{const q=t._source??t;return[q.level,q.x+(q.width??1)*r/2,q.y+(q.height??1)*r/2]});
    const L=verteile({plaetze:k.plaetze.map(([e,...p])=>[ebene(e),...p]).filter(p=>hier.has(p[0])),menge:MENGE[menge],raster:r,da:new Set(A.keys()),belegt});
    const daten=await Promise.all(L.map(async([level,x,y,f])=>{
      const {_id,...t}=await tokenVon(A.get(f),{x:Math.round(x-r/2),y:Math.round(y-r/2),elevation:E.get(level),level,hidden:false},{parent:s});
      return{...t,flags:{...t.flags,[ID]:{...t.flags?.[ID],belebt:true}}};
    }));
    for(let i=0;i<daten.length;i+=60)await s.createEmbeddedDocuments('Token',daten.slice(i,i+60)); // in Teilen, damit eine große Karte nicht stockt
    return daten.length;
  }
  async function los(){
    const s=canvas?.scene, ort=s?.getFlag(ID,'karte');
    if(!ort)return sag('Öffne zuerst eine der spielbaren Karten. Dort verteilt dieser Knopf Gäste, Passanten und Personal.','warn');
    if([...s.tokens].some(flagge)){
      const was=await frage('<p>Auf dieser Karte stehen schon Figuren, die der Knopf verteilt hat. Sollen sie weg?</p><p>Figuren, die du selbst hingestellt hast, und alle in einem laufenden Kampf bleiben stehen.</p>',[['weg','Wegräumen','fa-solid fa-broom'],['neu','Neu verteilen','fa-solid fa-shuffle'],['nein','Abbrechen']]);
      if(was==='nein')return;
      const [n,bleibt]=await raeume(s);if(was==='weg')return sag(`${n===1?'Eine Figur ist':n+' Figuren sind'} weggeräumt.${bleibt?` ${bleibt===1?'Eine bleibt':bleibt+' bleiben'}, weil der Kampf noch läuft.`:''}`);
    }
    const k=(await karten.alle())[ort]?.k;
    if(!k?.plaetze)return sag('Im geladenen Kartenpaket steht noch nicht, wo auf dieser Karte Figuren stehen können. Bitte lade ein neueres.','warn');
    if(!k.plaetze.length)return sag('Diese Karte bleibt mit Absicht leer. Wer hier ist, entscheidest du.');
    if(!game.actors.find(akteur)){
      if(!akteure.geladen())return sag('Dafür braucht es das Figurenpaket. Lade es in der Karte von Berlin unter „Leitung“ und „Stadt“.','warn');
      if(!await akteure.anlegen())return;
    }
    const fest=k.plaetze.filter(p=>p[4]).length, etwa=m=>Math.max(1,fest+Math.ceil((k.plaetze.length-fest)*MENGE[m]));
    const menge=await frage(`<p>Wie viel ist gerade los? Der Knopf verteilt Gäste, Passanten und Personal auf <strong>alle Ebenen</strong> dieser Karte. Noch ein Klick darauf räumt sie wieder weg.</p>`,[['normal',`Normal, etwa ${etwa('normal')}`,'fa-solid fa-users'],['ruhig',`Ruhig, etwa ${etwa('ruhig')}`,'fa-solid fa-user'],['voll',`Voll, etwa ${etwa('voll')}`,'fa-solid fa-people-group'],['nein','Abbrechen']]);
    if(menge==='nein')return;
    const n=await fuelle(s,k,menge);sag(!n?'Hier ist gerade kein Platz für weitere Figuren.':n===1?'Eine Figur steht jetzt auf der Karte.':n+' Figuren stehen jetzt auf der Karte.');
  }
  return async()=>{
    if(!game.user.isGM)return sag('Karten beleben kann nur die Spielleitung.','warn');
    if(!(game.release.generation>=14))return sag('Die spielbaren Karten brauchen Foundry 14.','warn');
    if(beschaeftigt)return;beschaeftigt=true;
    try{await los()}catch(e){console.error(ID,e);sag(e.message,'error')}finally{beschaeftigt=false}
  };
}
