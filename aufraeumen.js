// Räumt weg, was nach dem Löschen von Nachrichten und Verläufen übrig bliebe: Reaktionen darauf und die Merker, bis wohin jemand gelesen hat.
// Nur der aktive GM räumt auf, für alle Benutzer, beim Start und kurz nach jeder Änderung. Nachrichten selbst fasst er nicht an.
export function aufraeumen(ID,{flagge,warte=10000}){
  let uhr=0, laeuft=false;
  const hat=(o,k)=>!!o&&typeof o==='object'&&Object.hasOwn(o,k)&&o[k]!=null, dran=()=>game.users.activeGM===game.user;
  // Was es noch gibt, unabhängig davon, wer es gerade sehen darf
  function bestand(){
    const N=new Set(), G=new Set();
    for(const u of game.users){
      for(const f of Object.values(flagge(u,'faeden')))for(const id of Object.keys(f?.m??{}))N.add(id);
      for(const[g,x]of Object.entries(flagge(u,'gruppen')))if(x){G.add(g);for(const t of['m','e'])for(const id of Object.keys(x[t]??{}))N.add(id)}
    }return{N,G};
  }
  const paar=(a,b)=>!!a&&!!b&&(hat(flagge(a,'faeden'),'u-'+b.id)||hat(flagge(b,'faeden'),'u-'+a.id));
  // Kennungen der Verläufe wie in post.js: Gruppe, beim Spieler k oder u-<Spieler>, beim GM <Spieler>_k oder p_<Spieler>_<Spieler>
  function verlauf(u,id,G){
    if(G.has(id))return true;if(!u.isGM)return id.startsWith('u-')?paar(u,game.users.get(id.slice(2))):hat(flagge(u,'faeden'),id);
    const[a,...r]=id.split('_');if(a==='p')return paar(game.users.get(r[0]),game.users.get(r[1]));
    const s=game.users.get(a), k=r.join('_');return!!s&&['faeden','nummern','nummernok'].some(x=>hat(flagge(s,x),k)); // auch ein gespeicherter Kommcode ohne Verlauf gilt als gelesen
  }
  function reste(){
    const{N,G}=bestand(), R=[];
    for(const u of game.users){
      for(const k of Object.keys(flagge(u,'reakt')))if(!N.has(k))R.push([u,'reakt.'+k]);
      for(const w of['gelesen','reaktgelesen'])for(const k of Object.keys(flagge(u,w)))if(!verlauf(u,k,G))R.push([u,w+'.'+k]);
      for(const k of Object.keys(flagge(u,'still')))if(!G.has(k))R.push([u,'still.'+k]);
    }return R;
  }
  async function los(){
    if(laeuft||!dran())return;laeuft=true;
    try{
      const J=new Map();for(const[u,k]of reste())J.has(u)?J.get(u).push(k):J.set(u,[k]);
      for(const[u,K]of J){
        if(!game.users.get(u.id)||!dran())continue;
        if(globalThis._del)await u.update({flags:{[ID]:Object.fromEntries(K.map(k=>[k,_del]))}}); // wie unsetFlag in Foundry 14, nur alles auf einmal: jede Speicherung geht an alle Browser
        else for(const k of K)if(dran())await u.unsetFlag(ID,k);
      }
    }finally{laeuft=false}
  }
  const bald=()=>{if(!dran())return;clearTimeout(uhr);uhr=setTimeout(()=>los().catch(e=>console.error(ID,e)),warte)};
  return{los,bald,reste};
}
