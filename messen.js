// Misst, wie lange was dauert. Läuft nur, wenn man es im eigenen Browser einschaltet: game.modules.get('schatten-berlin-karte').api.messen(true), dann F5.
// Ausgegeben werden nur Zahlen, nie Namen, Texte oder Nachrichten. Nichts davon verlässt den Browser, nichts wird in der Welt gespeichert.
const haenger=[], r1=n=>Math.round(n*10)/10, mb=n=>Math.round(n/1e4)/100;let art='';
export function beginne(){
  if(art)return;
  try{if(!PerformanceObserver.supportedEntryTypes.includes('longtask'))throw 0;new PerformanceObserver(L=>{for(const e of L.getEntries())haenger.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true});art='longtask'}
  catch{ // Firefox kennt das nicht. Dort zählt, um wie viel sich eine Uhr verspätet, die alle 50 ms läuft.
    art='uhr';let alt=performance.now();setInterval(()=>{const t=performance.now(), d=t-alt-50;if(d>50&&!document.hidden)haenger.push([alt+50,d]);alt=t},50)}
}
export function bericht(ID){
  const vor=ID+'.', M=performance.getEntriesByType('mark').filter(m=>m.name.startsWith(vor)), wann=n=>M.find(m=>m.name===vor+n)?.startTime, dauer=(a,b)=>{const x=wann(a),y=wann(b);return x!=null&&y!=null?y-x:null};
  const Z={}, dazu=(n,ms)=>{if(ms!=null)Z[n]={Sekunden:Math.round(ms/10)/100}};
  for(const[k,n]of[['init','Seite bis init'],['setup','Seite bis setup'],['ready','Seite bis ready'],['szene','Seite bis Spielfläche']])dazu(n,wann(k));
  dazu('Kommlink zum ersten Mal öffnen',dauer('fenster-los','fenster-da'));dazu('Karte zum ersten Mal laden',dauer('karte-los','karte-da'));
  const bis=wann('ready')??0, H=[['beim Anmelden',haenger.filter(([t])=>t<=bis)],['danach',haenger.filter(([t])=>t>bis)]], B=Object.fromEntries(H.map(([n,L])=>[n,{Anzahl:L.length,'längster in ms':r1(Math.max(0,...L.map(x=>x[1]))),'zusammen in ms':r1(L.reduce((s,x)=>s+x[1],0))}]));
  const D=performance.getEntriesByType('resource').filter(e=>e.name.includes(`/modules/${ID}/`)), F={};
  for(const[n,L]of[['für den Start',D.filter(e=>e.responseEnd<=bis)],['später',D.filter(e=>e.responseEnd>bis)]])F[n]={Dateien:L.length,'MB übertragen':mb(L.reduce((s,e)=>s+(e.transferSize||0),0)),'MB ausgepackt':mb(L.reduce((s,e)=>s+(e.decodedBodySize||0),0))};
  const W={}, gross=d=>new Blob([JSON.stringify(d.toObject?.()??d)]).size;for(const[n,C]of game.collections?.entries?.()??[])if(C.size)W[n]={Anzahl:C.size,MB:mb(Array.from(C.values()).reduce((s,d)=>s+gross(d),0))};
  console.table(Z);console.table(B);console.table(F);console.table(W);
  return{zeiten:Z,haenger:B,dateien:F,welt:W,gemessen:art||'aus'};
}
