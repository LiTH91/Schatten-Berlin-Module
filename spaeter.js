// Teile, die beim Anmelden niemand braucht, holt das Modul erst, wenn es so weit ist. Schlägt das fehl, etwa bei kurz unterbrochener Verbindung, versucht es der nächste Aufruf noch einmal.
import {klartext} from './klartext.js';
const holt=new Map(), fertig=new Map(), versuche=new Map();
/** Schon geladener Teil oder undefined */
export const da=f=>fertig.get(f);
export function hol(f){
  if(!holt.has(f)){
    const n=versuche.get(f)??0;versuche.set(f,n+1); // Browser merken sich einen Fehlschlag unter der Adresse, darum bekommt der nächste Versuch eine andere
    holt.set(f,import(n?`${f}?versuch=${n}`:f).then(m=>{fertig.set(f,m);return m},e=>{holt.delete(f);console.error('schatten-berlin-karte',e);throw klartext('Ein Teil des Kommlinks ließ sich nicht laden. Versuch es gleich noch einmal.')}));
  }
  return holt.get(f);
}
