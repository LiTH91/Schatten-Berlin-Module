// Ergebnisse, die nur für einen Durchlauf gelten. Fragen mehrere Teile des Kommlinks zugleich dasselbe, wird es nur einmal berechnet.
// Ein Durchlauf endet, sobald der Browser mit der laufenden Arbeit fertig ist, oder sofort, wenn Foundry eine Änderung meldet. Veraltetes kann so nie stehen bleiben.
const alle=new Set();let wartet=false, hoert=false;
export function vergiss(){for(const f of alle)f()}
function hoere(){
  hoert=true;for(const h of['User','Actor','Item','Setting'])for(const t of['create','update','delete'])Hooks.on(t+h,vergiss);
  for(const h of['userConnected','clientSettingChanged'])Hooks.on(h,vergiss);
}
/** Macht aus f eine Funktion ohne Angaben, die im selben Durchlauf immer dasselbe Ergebnis liefert. Wer es bekommt, darf es nicht verändern. */
export function proLauf(f){
  if(!hoert)hoere();let da=false, w;alle.add(()=>{da=false;w=undefined});
  return()=>{if(da)return w;w=f();da=true;if(!wartet){wartet=true;queueMicrotask(()=>{wartet=false;vergiss()})}return w};
}
/** Dasselbe je Benutzer */
export function proBenutzer(f){const M=proLauf(()=>new Map());return u=>{const m=M();if(!m.has(u))m.set(u,f(u));return m.get(u)}}
/** Betrifft diese Änderung an einem Akteur nur Werte wie Schaden oder Geld? Dann bleiben Name, Bild, Rechte und Ort auf der Karte gleich. */
const WERTE=new Set(['_id','_stats','system','items','effects','sort','folder']);
export const nurWerte=d=>!!d&&Object.keys(d).length>0&&Object.keys(d).every(k=>WERTE.has(k));
