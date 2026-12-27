// Die Uhr für Nachrichten und Anrufe. game.time.serverTime taugt dafür nicht: Foundry zählt sie ab dem Start der Welt, nach jedem Neustart also wieder von vorn.
const ECHT=1e12, SPRUNG=3e4, LAUF=1e10; // darunter ist es keine Uhrzeit, sondern Laufzeit der Welt (Module bis 3.24.1)
let versatz=0;
export const zeit=()=>Date.now()+versatz;
// Geht die Uhr dieses Rechners falsch, zählt die des Servers. Die Kopfzeile ist nur auf eine Sekunde genau, kleine Abweichungen bleiben darum stehen.
export async function stelleUhr(){
  const a=Date.now(), r=await fetch(`${import.meta.url.split('?')[0]}?uhr=${a}`,{method:'HEAD',cache:'no-store'}), b=Date.now(), s=Date.parse(r.headers.get('date')??'');
  const v=s+500-(a+b)/2;versatz=Math.abs(v)>2000?Math.round(v):0;
}
// Einträge einer Flagge als [Kennung, Eintrag] in ihrer wahren Folge. Alte Laufzeiten springen bei jedem Neustart zurück, Foundry hängt neue Einträge aber immer hinten an:
// Jeder Sprung zurück ist ein neuer Lauf der Welt und rückt hinter den vorigen. Echte Uhrzeiten bleiben, wie sie sind, und stehen damit immer dahinter.
export function folge(M){
  let n=0, hoch=0;return Object.entries(M??{}).map(([id,x])=>{const z=+x?.z||0;if(!z||z>=ECHT)return[id,x];if(z<hoch-SPRUNG){n++;hoch=z}else hoch=Math.max(hoch,z);
    const an=+x.an||0;return[id,{...x,z:z+n*LAUF,...an&&an<ECHT?{an:an+(n+(an<z?1:0))*LAUF}:{}}]});
}
