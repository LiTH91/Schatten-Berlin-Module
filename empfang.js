// Empfang des Kommlinks. Wo die Figur auf der Stadtkarte steht, bestimmt das Rauschen, das Kommlink am Charakter, wie viel davon es verträgt.
// Hausregel (Dominik, 27.12.2026): Schlechte Gegenden lassen das Kommlink nur flimmern, Nachrichten und Anrufe gehen trotzdem durch, passend zu Berlin 2080 S. 138.
// Ganz weg ist das Netz nur, wenn der GM einer Figur selbst mehr Rauschen gibt, als ihr Gerät verträgt (Grundregelwerk S. 177). Die Werte je Bezirk sind eine Hausregel nach dem Schattenkompendium S. 166 (arme Gegenden mit Sicherheit C bis E: Malus 1).
// Gerechnet wird überall gleich aus Flaggen und Einstellungen, die jeder Browser kennt. Verschickt und gespeichert wird hier nichts, nur der GM stellt etwas ein.
import {GRENZEN} from './gebiete.js';
import {proBenutzer,nurWerte} from './lauf.js';

export const KEINS=99; // kein Signal, egal mit welchem Gerät
// Name und Rauschen je Bezirk: Sicherheit C bis E gibt 1, Bezirke mit E bis Z geben 2 (geschätzt)
export const BEZIRKE={mitte:['Mitte',0],kreuzhain:['Kreuzhain',1],renrakusan:['Renrakusan',0],pankow:['Pankow',2],lichtenberg:['Lichtenberg',2],marzahn:['Marzahn',2],koepenick:['Köpenick',1],schoenefeld:['Schönefeld',0],gropiusstadt:['Gropiusstadt',2],tempelhof:['Tempelhof',0],charlottenburg:['Charlottenburg-Wilmersdorf',0],zehlendorf:['Zehlendorf',0],potsdam:['Potsdam',0],spandau:['Spandau',1],siemensstadt:['Siemensstadt',1],jewuehl:['Jewühl',1],westhafen:['Westhafen',1],tegel:['Tegel',0],reinickendorf:['Reinickendorf',1],oranienburg:['Oranienburg',0],falkensee:['Falkensee',2],schoenwalde:['Schönwalde',0],strausberg:['Strausberg-Fredersdorf',1]};
// Stellen, über deren Netz das Buch etwas sagt: Name, Rauschen, Umkreis, Punkt oder Strecke. 1 Karteneinheit sind 60 Meter.
const STELLEN=[['Brunnenkiez',KEINS,.8,541.3,476.7],['Schlüters',KEINS,.8,423.4,493.4],['Kanazuri-dori',3,4,577,506,589.5,471],
  // Von der Metropolis-Arkologie über den Kudamm bis zum Uraniakreisel, 4,5 km (Berlin 2080 S. 85)
  ...[[426.9,575.6,452.8,566],[452.8,566,482.6,557.65],[482.6,557.65,497.5,563.7]].map(p=>['Q-Mall',2,2.5,...p])];

const abstand=(x,y,a,b,c=a,d=b)=>{const l=(c-a)**2+(d-b)**2, t=l?Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/l)):0;return Math.hypot(x-a-t*(c-a),y-b-t*(d-b))};
const drin=(x,y,P)=>{let i=false;for(let a=0,b=P.length-2;a<P.length;b=a,a+=2)if(P[a+1]>y!==P[b+1]>y&&x<(P[b]-P[a])*(y-P[a+1])/(P[b+1]-P[a+1])+P[a])i=!i;return i};
const gemerkt=new Map();
export function stelle(x,y){
  const k=x+','+y;if(gemerkt.has(k))return gemerkt.get(k);if(gemerkt.size>500)gemerkt.clear();
  const s=STELLEN.find(([,,um,...p])=>abstand(x,y,...p)<=um), e={bez:Object.keys(GRENZEN).find(b=>drin(x,y,GRENZEN[b]))??null,punkt:s?.[0]??'',r:s?.[1]??0};gemerkt.set(k,e);return e;
}

export function empfang(ID,{figur,geraet}){
  const hoerer=[], regel=()=>game.settings.get(ID,'empfangregel'), werte=()=>game.settings.get(ID,'empfang')??{};
  const wertVon=(b,W=werte())=>W.bez?.[b]??BEZIRKE[b]?.[1]??0;
  // Lage eines Benutzers: s Gerätestufe, r Rauschen, ort Name der Gegend, da ob das Netz reicht, balken 0 bis 4
  const lage=(u=game.user)=>lageVon(u), lageVon=proBenutzer(u=>{
    const a=figur(u), g=geraet(u), s=Math.max(g.s||1,g.res||0);if(!a||u.isGM)return{s,r:0,ort:'',da:true,balken:4,fest:false};
    const R=regel(), W=werte(), f=a.getFlag(ID,'figur'), o=f&&Number.isFinite(f.x)&&Number.isFinite(f.y)?stelle(f.x,f.y):null, eigen=W.fig?.[a.id], fest=Number.isFinite(eigen);
    const r=fest?eigen:o?Math.max(o.r,R==='buch'?0:wertVon(o.bez,W)):0, reicht=r<=s, da=reicht||!fest||R==='zier'; // nur die stärkste Quelle zählt
    return{s,r,ort:o?.punkt||BEZIRKE[o?.bez]?.[0]||'',da,balken:reicht?Math.max(1,Math.min(4,Math.ceil((s-r+1)/(s+1)*4))):da?1:0,fest};
  });
  let alt='', wartet=false;
  const stand=()=>JSON.stringify(game.users.filter(u=>!u.isGM).map(u=>{const l=lage(u);return[u.id,l.s,l.r,l.ort,l.da,l.fest]}));
  // Nur wenn sich wirklich etwas am Empfang ändert, erfahren es die anderen Teile
  const pruefe=()=>{if(wartet)return;wartet=true;queueMicrotask(()=>{wartet=false;try{const s=stand();if(s===alt)return;alt=s;for(const f of hoerer)f()}catch(e){console.error(ID,e)}})};
  function anmelden(){
    game.settings.register(ID,'empfangregel',{name:'Kommlink: Wo rauscht es?',hint:'In schlechten Gegenden flimmert das Kommlink, Nachrichten und Anrufe gehen trotzdem durch. Ganz ohne Netz ist eine Figur nur, wenn du ihr in der App „Empfang“ selbst mehr Rauschen gibst, als ihr Kommlink verträgt. Die Werte je Gegend sind eine Hausregel und stehen in der App „Empfang“.',scope:'world',config:true,type:String,choices:{gegend:'Auch in schlechten Gegenden',buch:'Nur wo es im Buch steht',zier:'Nur Anzeige, ohne Folgen'},default:'gegend',onChange:pruefe});
    game.settings.register(ID,'empfang',{scope:'world',config:false,type:Object,default:{},onChange:pruefe}); // {bez:{Bezirk:Rauschen},fig:{Akteur:Rauschen}}, nur was der GM anders haben will
    // Am Empfang ändern nur die Figuren der Runde etwas: Werte und Gegenstände von NSC nicht, beim Benutzer nur seine Figur und seine Rolle
    const zaehlt=a=>(a.type==='Player'||game.users.some(u=>u.character===a))&&game.users.some(u=>figur(u)===a);
    for(const h of['createItem','updateItem','deleteItem'])Hooks.on(h,i=>{if(i?.parent&&zaehlt(i.parent))pruefe()});
    Hooks.on('updateActor',(a,d)=>{if(!nurWerte(d)||zaehlt(a))pruefe()});
    Hooks.on('updateUser',(u,d)=>{if(!d||!Object.keys(d).length||'character' in d||'role' in d)pruefe()});
  }
  let reihe=Promise.resolve();
  const setze=(art,id,r)=>{const p=reihe.then(()=>{const W=structuredClone(werte());W[art]??={};if(Number.isFinite(r))W[art][id]=r;else delete W[art][id];return game.settings.set(ID,'empfang',W)});reihe=p.catch(()=>{});return p};
  return{anmelden,lage,wertVon,setze,regel,start(){alt=stand()},hoere(f){hoerer.push(f)}};
}
