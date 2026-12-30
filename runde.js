// Eigene Orte der Spielleitung und Notizen der Runde, Seite von Foundry.
// Eigene Orte stehen in einer Einstellung der Welt, die nur der GM ändern kann. Was verborgen oder nur für ihn ist, reicht das Modul Spielern nicht weiter.
// Notizen stehen als Flagge am Benutzer, der sie geschrieben hat. So gelten Foundrys eigene Rechte: Jeder ändert nur seine, der GM kann alle löschen.
import {klartext} from './klartext.js';
import {nurWerte} from './lauf.js';
const rund=v=>Math.round(v*100)/100, TEXT=4000;

export function runde(ID,nacheinander,{folge}){
  const hoerer=new Set(), entwuerfe=new Map();let letzte=''; // Entwürfe überstehen so auch das Schließen des Fensters
  const alle=()=>game.settings.get(ID,'orte')??{};
  const setzen=async(id,o)=>{await nacheinander(()=>{const A={...alle()};if(o)A[id]={...A[id],...o};else delete A[id];return game.settings.set(ID,'orte',A)});await folge(id,o&&alle()[id])}; // folge: die verknüpfte Szene zieht mit
  const bild=p=>{try{return p?new URL(p,document.baseURI).href:''}catch{return''}};
  const orte=()=>Object.entries(alle()).filter(([,o])=>game.user.isGM||!o.v).map(([id,o])=>({id,n:o.n,kat:o.k,x:o.x,y:o.y,geb:o.b??null,t:o.t??'',b:bild(o.bild),...game.user.isGM?{g:o.g??'',pfad:o.bild??'',verborgen:!!o.v}:{}}));

  const zettel=u=>Object.entries(u.getFlag(ID,'zettel')??{}).filter(([,z])=>z&&typeof z.t==='string');
  const name=u=>u.isGM?'Spielleitung':u.character?.name??u.name;
  const notizen=()=>game.users.map(u=>u).flatMap(u=>zettel(u).filter(([,z])=>z.f==='runde'||u.id===game.user.id).map(([id,z])=>({id,von:u.id,name:name(u),farbe:u.color?.css??String(u.color??''),mein:u.id===game.user.id,weg:u.id===game.user.id||game.user.isGM,ich:z.f!=='runde',o:z.o??'',x:z.x,y:z.y,t:z.t,d:z.d??'',z:z.z??0}))).sort((a,b)=>a.z-b.z);
  const melde=()=>{if(!hoerer.size)return;const s=JSON.stringify([orte(),notizen()]);if(s===letzte)return;letzte=s;for(const f of hoerer)f()};
  Hooks.on('updateUser',()=>queueMicrotask(melde));Hooks.on('updateActor',(a,d)=>{if(!nurWerte(d))queueMicrotask(melde)});

  return{melde,leeren(){hoerer.clear();letzte=''},fuerKarte:{
    get leitung(){return game.user.isGM}, hoere(f){hoerer.add(f)}, sag:(t,art='info')=>ui.notifications[art](t), entwuerfe, orte, notizen,
    async neuerOrt({x,y,geb}){const id='e-'+foundry.utils.randomID(8);await setzen(id,{n:'Neuer Ort',k:'sonst',x:rund(x),y:rund(y),b:geb??null,t:'',g:'',bild:'',v:true});return id},
    aendere:(id,{n,kat,t,g,pfad})=>setzen(id,{n:n.trim().slice(0,80)||'Neuer Ort',k:kat,t:t.trim().slice(0,TEXT),g:g.trim().slice(0,TEXT),bild:pfad.trim()}),
    versetze:(id,{x,y,geb})=>setzen(id,{x:rund(x),y:rund(y),b:geb??null}), verbirg:(id,v)=>setzen(id,{v}), loesche:id=>setzen(id,null),
    // Foundrys eigener Dateiwähler, mit allen Bildern der Welt und der Möglichkeit, eines hochzuladen
    waehleBild:jetzt=>new Promise(ja=>{const FP=foundry.applications.apps.FilePicker.implementation;new FP({type:'image',current:jetzt||`worlds/${game.world.id}`,callback:ja}).render({force:true})}),
    async schreibe(id,{o,x,y,t,ich,d,z}){
      t=t.trim().slice(0,TEXT);if(!t)throw klartext('Die Notiz ist noch leer.');
      await game.user.update({[`flags.${ID}.zettel.${id??foundry.utils.randomID(8)}`]:{o:o||'',x:o?null:rund(x),y:o?null:rund(y),t,f:ich?'ich':'runde',d:d||'',z:z||Date.now()}});
    },
    async wirfWeg(von,id){const u=game.users.get(von);if(u)await u.unsetFlag(ID,`zettel.${id}`)}
  }};
}
