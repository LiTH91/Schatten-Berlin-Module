// Figuren auf der Karte, Seite von Foundry. Eine Figur gehört zu einem Akteur: Ort und Sichtbarkeit stehen in einer Flagge am Akteur.
// So gelten Foundrys eigene Rechte: Wer den Akteur besitzt, darf seine Figur bewegen, der GM alle.
// Dazu kommen freie Figuren ohne Akteur, die nur der GM anlegt. Sie stehen in einer Einstellung der Welt.
import {klartext} from './klartext.js';
import {nurWerte} from './lauf.js';
const VIDEO=/\.(webm|mp4|m4v|ogg)(\?|$)/i, rund=v=>Math.round(v*100)/100;

export function figuren(ID,nacheinander){
  const hoerer=new Set();let letzte='';
  const flagge=a=>{const f=a.getFlag(ID,'figur');return f&&Number.isFinite(f.x)&&Number.isFinite(f.y)?f:null};
  const besitzt=(u,a)=>a.ownership?.[u.id]===CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  const spielerVon=a=>game.users.find(u=>!u.isGM&&u.character?.id===a.id)??game.users.find(u=>!u.isGM&&besitzt(u,a));
  const bildVon=a=>{const t=a.prototypeToken, b=t?.randomImg?null:t?.texture?.src, p=[b,a.img].find(p=>p&&!VIDEO.test(p)&&!p.includes('*'))??'icons/svg/mystery-man.svg';return new URL(p,document.baseURI).href};
  // Den Namen eines NSC sehen Spieler nur, wenn sein Token ihn auch auf einer Szene allen zeigt
  const nameVon=(a,u)=>{const M=CONST.TOKEN_DISPLAY_MODES,t=a.prototypeToken;return a.isOwner||u||[M.HOVER,M.ALWAYS].includes(t?.displayName)?(game.user.isGM||u?a.name:t?.name||a.name):''};
  // Wessen Namen Spieler nicht sehen, dessen Bild auch nicht: Es kann verraten, wer oder was die Figur wirklich ist
  const aus=a=>{const f=flagge(a),u=spielerVon(a),n=nameVon(a,u);return{id:'a-'+a.id,name:n,bild:n||game.user.isGM?bildVon(a):'',farbe:u?u.color?.css??String(u.color??''):'',x:f?.x,y:f?.y,da:!!f,verborgen:!!f?.verborgen,mein:a.isOwner,spieler:!!u}};
  const frei=()=>game.settings.get(ID,'figuren')??{};
  const akteur=id=>{const a=game.actors.get(id.slice(2));if(!a)throw klartext('Diesen Akteur gibt es nicht mehr.');return a};
  const freiSetzen=(id,o)=>nacheinander(()=>{const L={...frei()};if(o)L[id]={...L[id],...o};else delete L[id];return game.settings.set(ID,'figuren',L)});

  const liste=()=>[...game.actors.filter(flagge).map(aus),...Object.entries(frei()).map(([k,f])=>({id:'f-'+k,name:f.n,bild:'',farbe:'',x:f.x,y:f.y,da:true,verborgen:!!f.verborgen,mein:game.user.isGM,spieler:false}))].filter(f=>f.mein||!f.verborgen);
  // Für den GM die Charaktere aller Spieler, für Spieler der eigene und was ihnen sonst gehört
  const eigene=()=>{const L=game.user.isGM?game.users.filter(u=>!u.isGM).map(u=>u.character):[game.user.character,...game.actors.filter(a=>besitzt(game.user,a))];return[...new Set(L.filter(Boolean))].map(aus)};
  const melde=()=>{if(!hoerer.size)return;const s=JSON.stringify([liste(),eigene()]);if(s===letzte)return;letzte=s;for(const f of hoerer)f()};
  for(const h of['createActor','deleteActor','updateUser'])Hooks.on(h,()=>queueMicrotask(melde));Hooks.on('updateActor',(a,d)=>{if(!nurWerte(d))queueMicrotask(melde)});

  // Wem eine Figur gehört: dem Spieler, dessen Charakter sie ist, sonst allen Spielern mit Besitzrecht
  const nutzer=a=>{const S=game.users.filter(u=>!u.isGM),C=S.filter(u=>u.character?.id===a.id);return C.length?C:S.filter(u=>besitzt(u,a))};

  return{melde,lage:aus,ort:flagge,nutzer,leeren:()=>{hoerer.clear();letzte=''},fuerKarte:{
    get leitung(){return game.user.isGM}, liste, eigene, hoere(f){hoerer.add(f)}, sag:(t,art='warn')=>ui.notifications[art](t),
    suche(q){q=q.trim().toLowerCase();return game.user.isGM&&q?game.actors.filter(a=>a.name.toLowerCase().includes(q)&&!flagge(a)).slice(0,8).map(aus):[]},
    kenne:id=>game.actors.get(id)?aus(game.actors.get(id)):null,
    async setze(id,{x,y},verborgen){x=rund(x);y=rund(y);
      if(id.startsWith('f-'))return freiSetzen(id.slice(2),{x,y,...verborgen===undefined?{}:{verborgen}});
      const a=akteur(id);if(!a.isOwner)throw klartext('Diese Figur gehört dir nicht.');
      return a.update({[`flags.${ID}.figur`]:{x,y,verborgen:verborgen??flagge(a)?.verborgen??false}},{render:false})},
    async verbirg(id,verborgen){if(id.startsWith('f-'))return freiSetzen(id.slice(2),{verborgen});const a=akteur(id),f=flagge(a);if(f)return a.update({[`flags.${ID}.figur`]:{x:f.x,y:f.y,verborgen}},{render:false})},
    async weg(id){return id.startsWith('f-')?freiSetzen(id.slice(2),null):akteur(id).unsetFlag(ID,'figur')},
    neu:(n,{x,y},verborgen)=>freiSetzen(foundry.utils.randomID(8),{n:n.trim().slice(0,60),x:rund(x),y:rund(y),verborgen}),
  }};
}
