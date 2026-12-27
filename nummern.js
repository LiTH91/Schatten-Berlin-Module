// Nummern ohne Eintrag im Bogen: Der Spieler speichert einen Namen und kann sofort schreiben und anrufen. Der GM entscheidet dann, was es mit der Nummer auf sich hat.
//   nummern.<Kennung>={n,was,z} schreibt der Spieler, nummernok.<Kennung>={z,ok,tot} der GM (z = Zeit des Eintrags, über den er entschieden hat)
// ok: stimmt. Nicht ok: Es geht nie jemand ran, der Spieler merkt nur, dass Anrufe fehlschlagen. „Tot“ merkt er beim nächsten Versuch: kein Anschluss (totweiss.<Kennung>).
// Schreibt der GM selbst unter dem Namen oder nimmt er ab, stimmt die Nummer von da an.
import {rein} from './klartext.js';
export function nummern(ID,H){
  const{zeit,gm,name,spieler,kennung,flagge,el,knopf,zweimal,klage,vorhanden,imBogen,NAME}=H, P=(...t)=>[`flags.${ID}`,...t].join('.');
  const alle=u=>{const O=flagge(u,'nummernok'), W=flagge(u,'totweiss');return Object.entries(flagge(u,'nummern')).filter(([,x])=>x?.n&&+x.z).map(([k,x])=>({k,n:String(x.n).slice(0,NAME),was:String(x.was??'').slice(0,NAME*2),z:+x.z,...O[k]?.z===x.z?{ok:!!O[k].ok,tot:!!O[k].tot,weiss:W[k]===x.z}:{ok:null,tot:false},u})).sort((a,b)=>a.n.localeCompare(b.n,'de'))};
  const frei=u=>alle(u).filter(x=>!(x.tot&&(x.weiss||gm()))), offene=()=>gm()?spieler().flatMap(alle).filter(x=>x.ok===null):[];
  // Stand einer Nummer, auch wenn der Spieler sie inzwischen aus den Kontakten genommen hat. Was im Bogen steht, ist keine Nummer mehr.
  const von=(u,k)=>{if(!u||imBogen(u,k))return null;const x=alle(u).find(x=>x.k===k), o=flagge(u,'nummernok')[k];return x??(o?{k,u,n:'',was:'',z:o.z,ok:!!o.ok,tot:!!o.tot,weiss:flagge(u,'totweiss')[k]===o.z}:null)};
  const merkeTot=k=>{const x=von(game.user,k);if(x&&!x.weiss)game.user.update({[P('totweiss',k)]:x.z}).catch(klage)};
  const stand=(x,ok)=>({[P('nummernok',x.k)]:{z:x.z,ok:ok===true,tot:ok==='tot'}}), entscheide=(x,ok)=>x.u.update(stand(x,ok)).catch(klage);
  const stimmt=(u,k)=>{const x=gm()?von(u,k):null;return x&&x.ok!==true?stand(x,true):{}}; // gehört in dieselbe Änderung, mit der der GM schreibt oder abnimmt
  const knoepfe=(d,x)=>[['Stimmt',true],['Geht nie ran',false],['Kommcode ist tot','tot']].map(([t,w])=>{const b=knopf(d,'',t,()=>{if(x.ok===false&&w===true)H.gelesen(x).catch(klage);return entscheide(x,w)}), an=x.ok!==null&&(w==='tot'?x.tot:w?x.ok:!x.ok&&!x.tot);b.setAttribute('aria-pressed',String(an));return b});
  let E={n:'',was:''};
  function formular(d,neu){
    const F=el(d,'form','sb-nummer'), feld=(k,t,p)=>{const l=el(d,'label','',t), i=el(d,'input');i.type='text';i.maxLength=k==='n'?NAME:NAME*2;i.value=E[k];i.placeholder=p;i.autocomplete='off';i.name='nummer-'+k;i.addEventListener('input',()=>{E[k]=i.value});l.append(i);return l}, s=el(d,'button','sb-b','Kommcode speichern');s.type='submit';
    F.append(feld('n','Name','zum Beispiel Herr Dachs'),feld('was','Woher hast du den Kommcode?','zum Beispiel Zettel aus dem Chiptelefon'),s,el(d,'small','','Danach kannst du schreiben und anrufen. Ob jemand antwortet, zeigt sich dann.'));
    F.addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();const n=E.n.trim().replace(/\s+/g,' ').slice(0,NAME), k=kennung(n);if(!n)return ui.notifications.warn('Trag einen Namen ein.');if((flagge(game.user,'nummern')[k]||vorhanden(k))&&!von(game.user,k)?.tot)return ui.notifications.warn(`${rein(n)} steht schon in deinen Kontakten.`);
      try{await game.user.update({[P('nummern',k)]:{n,was:E.was.trim().slice(0,NAME*2),z:zeit()}});E={n:'',was:''};offen=false;neu()}catch(x){klage(x)}});return F}
  let offen=false;
  const klappe=(d,neu)=>{const b=knopf(d,'sb-nummerauf',offen?'Doch nicht speichern':'Kommcode speichern',()=>{offen=!offen;neu();if(offen)queueMicrotask(()=>d.querySelector('.sb-nummer input')?.focus())});b.setAttribute('aria-expanded',String(offen));return[b,...offen?[formular(d,neu)]:[]]};
  const weg=(d,k)=>{const b=knopf(d,'','Entfernen',()=>zweimal(b,()=>game.user.unsetFlag(ID,'nummern.'+k).catch(klage),'Wirklich?'));return b};
  return{merkeTot,alle,frei,offene,entscheide,von,stimmt,knoepfe,klappe,weg,tote:()=>alle(game.user).filter(x=>x.tot&&x.weiss)};
}
