// Fehlertexte für Menschen: Eigene Sätze zeigt das Modul so, wie sie sind. Was Foundry oder der Browser auf Englisch meldet, steht nur in der Konsole.
export const klartext=t=>Object.assign(new Error(t),{klar:true});
export const satz=e=>e?.klar?e.message:'Das hat nicht geklappt. Versuch es gleich noch einmal. '+(game.user.isGM?'Einzelheiten stehen in der Konsole des Browsers (F12).':'Klappt es wieder nicht, sag der Spielleitung Bescheid.');
// Namen in Foundrys Meldungen: Sonst deutet Foundry sie als HTML
export const rein=t=>String(t).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
// Foundry liest seine Tasten am ganzen Fenster mit: Leertaste pausiert, Pfeile bewegen die Szene, Entf löscht Token. Wer gerade mit der Tastatur auf einer Taste des Kommlinks steht, meint die Taste.
// Nach einem Mausklick bleibt alles wie gewohnt, Escape und die F-Tasten gehen immer durch.
export const eigeneTasten=E=>E.addEventListener('keydown',e=>{if(!/^(Escape|F\d+)$/.test(e.key)&&e.target.closest?.('button,[tabindex]')&&e.target.matches(':focus-visible'))e.stopPropagation()});
export const klage=(ID,e)=>{console.error(ID,e);ui.notifications.error(satz(e))};
// Token zu einem Akteur ohne Foundrys englisches Zufallswort davor („Sad Koch“). Foundry fragt dafür nur den Akteur, eine Angabe beim Anlegen wirkt nicht.
export async function tokenVon(a,daten,wahl){
  const t=(await a.getTokenDocument({...daten,prependAdjective:false},wahl)).toObject(),n=a.prototypeToken?.name,i=n&&a.prototypeToken.prependAdjective&&!a.prototypeToken.actorLink?t.name.indexOf(n):-1;
  if(i>0)t.name=t.name.slice(i);return t;
}
