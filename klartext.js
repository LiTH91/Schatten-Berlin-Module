// Fehlertexte für Menschen: Eigene Sätze zeigt das Modul so, wie sie sind. Was Foundry oder der Browser auf Englisch meldet, steht nur in der Konsole.
export const klartext=t=>Object.assign(new Error(t),{klar:true});
export const satz=e=>e?.klar?e.message:'Das hat nicht geklappt. Versuch es gleich noch einmal. '+(game.user.isGM?'Einzelheiten stehen in der Konsole des Browsers (F12).':'Klappt es wieder nicht, sag der Spielleitung Bescheid.');
export const klage=(ID,e)=>{console.error(ID,e);ui.notifications.error(satz(e))};
