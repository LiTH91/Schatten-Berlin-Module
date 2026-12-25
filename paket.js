// Die privaten Pakete: je eine ZIP-Datei, eine mit Texten, Bildern und Grundrissen, eine mit den spielbaren Karten, dazu Zusatzpakete mit weiteren Karten und eines mit Figuren. Entpackt wird im Browser, hochgeladen über Foundrys eigene Dateiverwaltung.
const ARTEN={
  'schatten-berlin':{passt:/^(?:spiel\.json|leitung\.json|(?:bilder|plaene)\/[\w-]+\.webp)$/,muss:['spiel.json','leitung.json'],ordner:['bilder','plaene'],unter:''},
  'schatten-berlin-karten':{passt:/^(?:karten\.json|(?:karten|tueren)\/[\w-]+\.webp)$/,muss:['karten.json'],ordner:['karten','tueren'],unter:'/karten',format:4},
  'schatten-berlin-figuren':{passt:/^(?:akteure\.json|akteure\/[\w-]+\.webp)$/,muss:['akteure.json'],ordner:['akteure'],unter:'/akteure'}
}, GROESSTE=12e6;
const nein=t=>{throw new Error(t)};

// Liest das Verzeichnis am Ende der ZIP-Datei. Liefert Name → Funktion, die den Inhalt entpackt.
async function entpacken(datei){
  const falsch='Das ist keine lesbare ZIP-Datei. Bitte wähle das Paket so aus, wie du es bekommen hast.';
  const b=new Uint8Array(await datei.arrayBuffer()), v=new DataView(b.buffer), M=new Map;
  let e=b.length-22;for(const ende=Math.max(0,e-65535);e>=ende&&v.getUint32(e,true)!==0x06054b50;)e--;
  if(e<0||v.getUint32(e,true)!==0x06054b50)nein(falsch);
  try{
    for(let p=v.getUint32(e+16,true),n=v.getUint16(e+10,true);n--;){
      if(v.getUint32(p,true)!==0x02014b50)nein(falsch);
      const art=v.getUint16(p+10,true), klein=v.getUint32(p+20,true), gross=v.getUint32(p+24,true), nl=v.getUint16(p+28,true), name=new TextDecoder().decode(b.subarray(p+46,p+46+nl)), o=v.getUint32(p+42,true), von=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);
      p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);
      if(name.endsWith('/')||name.startsWith('__MACOSX/')||gross>GROESSTE)continue;
      M.set(name,async()=>{const t=b.subarray(von,von+klein);if(!art)return t;if(art!==8)nein(falsch);return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())});
    }
  }catch{nein(falsch)}
  return M;
}

/** Prüft das Paket und legt es unter `ziel` ab. Liefert {art, stand, kennung, zusatz?, dateien: Name → Adresse}. `sag` meldet den Fortschritt. */
export async function ladePaket(datei,ziel,sag){
  sag('Das Paket wird gelesen.');
  const Z=await entpacken(datei), pfad=[...Z.keys()].find(n=>/^(?:[^/]+\/)?paket\.json$/.test(n)), fremd='Das ist kein Paket für diese Karte. Gesucht ist „schatten-berlin-paket.zip“, „schatten-berlin-karten.zip“, „schatten-berlin-figuren.zip“ oder ein Zusatzpaket mit Karten.';
  if(!pfad)nein(fremd);
  const vor=pfad.slice(0,-'paket.json'.length), text=async n=>new TextDecoder().decode(await Z.get(vor+n)());
  let P;try{P=JSON.parse(await text('paket.json'))}catch{nein(fremd)}
  const A=Object.hasOwn(ARTEN,P?.art??'')?ARTEN[P.art]:null;
  if(!A||!/^\d{4}-\d\d-\d\d$/.test(P.stand)||!/^[0-9a-f]{8}$/.test(P.kennung)||!Array.isArray(P.dateien))nein(fremd);
  if(P.zusatz!==undefined&&!(A.format>=4&&/^[a-z0-9-]{1,40}$/.test(P.zusatz)))nein(fremd); // Zusatzpakete gibt es nur bei den Karten, seit Format 4
  if(!(P.format<=(A.format??1)))nein('Dieses Paket gehört zu einer neueren Fassung des Moduls. Bitte aktualisiere zuerst das Modul.');
  if(P.dateien.some(n=>!A.passt.test(n)||!Z.has(vor+n))||!A.muss.every(n=>P.dateien.includes(n)))nein('Im Paket fehlen Dateien. Bitte lade die ZIP-Datei noch einmal herunter.');
  for(const n of A.muss)try{JSON.parse(await text(n))}catch{nein('Das Paket ist beschädigt. Bitte lade die ZIP-Datei noch einmal herunter.')}

  // Jede Fassung bekommt ihren eigenen Ordner. Geht unterwegs etwas schief, bleibt die bisherige unberührt.
  const FP=foundry.applications.apps.FilePicker.implementation, wurzel=`${ziel}${A.unter}/${P.kennung}`, dateien={};
  const ordner=async p=>{ // legt an, was fehlt
    const oben=p.slice(0,p.lastIndexOf('/')), da=await FP.browse('data',oben);
    if(!da.dirs.some(d=>decodeURIComponent(d)===p))await FP.createDirectory('data',p);
  };
  const warum=e=>nein(`Der Server hat das Paket nicht angenommen${e?.message?` (${e.message})`:''}. Bitte prüfe, ob du in dieser Welt Dateien hochladen darfst, und versuche es noch einmal.`);
  try{for(const p of[ziel,...(A.unter?[ziel+A.unter]:[]),wurzel,...A.ordner.map(o=>`${wurzel}/${o}`)])await ordner(p)}catch(e){warum(e)}
  const liste=P.dateien.slice().sort((a,b)=>a.endsWith('.json')-b.endsWith('.json'));let fertig=0;
  const einer=async()=>{for(let n;n=liste.shift();){
    const i=n.lastIndexOf('/'), f=new File([await Z.get(vor+n)()],n.slice(i+1),{type:n.endsWith('.json')?'application/json':'image/webp'});let r;
    for(let mal=0;mal<2&&!r?.path;mal++)r=await FP.upload('data',i<0?wurzel:`${wurzel}/${n.slice(0,i)}`,f,{},{notify:false}); // ein zweiter Versuch, falls das Netz kurz hakt
    if(!r?.path)nein(n);
    dateien[n]=r.path;sag(`Das Paket wird hochgeladen, ${++fertig} von ${P.dateien.length} Dateien. Bitte lass das Fenster so lange offen.`);
  }};
  try{await Promise.all([einer(),einer(),einer()])}catch(e){liste.length=0;warum(e)}
  return{art:P.art,stand:P.stand,kennung:P.kennung,...(P.zusatz?{zusatz:P.zusatz}:{}),dateien};
}
