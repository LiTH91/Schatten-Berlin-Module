// Die privaten Pakete: eines mit Texten, Bildern und Grundrissen, eines mit den spielbaren Karten, dazu Zusatzpakete mit weiteren Karten, eines mit Figuren, eines mit Stimmungsbildern und eines mit Logos für Absender im Kommlink. Jedes ist eine ZIP-Datei für sich, oder mehrere stecken in einem Sammelpaket. Entpackt wird im Browser, hochgeladen über Foundrys eigene Dateiverwaltung.
const ARTEN={
  'schatten-berlin':{passt:/^(?:spiel\.json|leitung\.json|(?:bilder|plaene)\/[\w-]+\.webp)$/,muss:['spiel.json','leitung.json'],ordner:['bilder','plaene'],unter:''},
  'schatten-berlin-karten':{passt:/^(?:karten\.json|(?:karten|tueren)\/[\w-]+\.webp)$/,muss:['karten.json'],ordner:['karten','tueren'],unter:'/karten',format:7},
  'schatten-berlin-figuren':{passt:/^(?:akteure\.json|akteure\/[\w-]+\.webp)$/,muss:['akteure.json'],ordner:['akteure'],unter:'/akteure',format:2},
  'schatten-berlin-stimmung':{passt:/^(?:stimmung\.json|stimmung\/[\w-]+\.webp)$/,muss:['stimmung.json'],ordner:['stimmung'],unter:'/stimmung'},
  'schatten-berlin-logos':{passt:/^(?:logos\.json|logos\/[\w-]+\.webp)$/,muss:['logos.json'],ordner:['logos'],unter:'/logos'}
}, GROESSTE=12e6, SAMMLUNG=10; // höchstes Format eines Sammelpakets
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
      M.set(name,Object.assign(async()=>{const t=b.subarray(von,von+klein);if(!art)return t;if(art!==8)nein(falsch);return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())},{gross}));
    }
  }catch{nein(falsch)}
  return M;
}

const FREMD='Das ist kein Paket für diese Karte. Gesucht ist eine ZIP-Datei, deren Name mit „schatten-berlin-“ beginnt.', ALT='Dieses Paket gehört zu einer neueren Fassung des Moduls. Bitte aktualisiere zuerst das Modul.', GROSS='Diese kleine Datei ergänzt nur Karten, die schon geladen sind. Bitte lade zuerst „schatten-berlin-karten-und-figuren.zip“.', LUECKE='Im Paket fehlen Dateien. Bitte lade die ZIP-Datei noch einmal herunter.';
const lies=async(Z,n)=>JSON.parse(new TextDecoder().decode(await Z.get(n)()));

// Prüft ein einzelnes Paket im Ordner `vor` der ZIP-Datei
async function pruefe(Z,vor){
  let P;try{P=await lies(Z,vor+'paket.json')}catch{nein(FREMD)}
  const A=Object.hasOwn(ARTEN,P?.art??'')?ARTEN[P.art]:null;
  if(!A||!/^\d{4}-\d\d-\d\d$/.test(P.stand)||!/^[0-9a-f]{8}$/.test(P.kennung)||!Array.isArray(P.dateien))nein(FREMD);
  if(P.zusatz!==undefined&&!(A.format>=4&&/^[a-z0-9-]{1,40}$/.test(P.zusatz)))nein(FREMD); // Zusatzpakete gibt es nur bei den Karten, seit Format 4
  if(!(P.format<=(A.format??1)))nein(ALT);
  // Ein Nachtrag bringt nur neue Daten mit. `ohne` nennt die Bilder, die schon beim großen Paket dabei waren, mit ihrer Größe.
  const ohne=P.ohne??{};if(typeof ohne!=='object'||Object.keys(ohne).some(n=>!n.endsWith('.webp')))nein(FREMD);
  if(P.dateien.some(n=>!A.passt.test(n)||!Z.has(vor+n)&&!(ohne[n]>0))||!A.muss.every(n=>P.dateien.includes(n)))nein(LUECKE);
  for(const n of A.muss)try{await lies(Z,vor+n)}catch{nein('Das Paket ist beschädigt. Bitte lade die ZIP-Datei noch einmal herunter.')}
  return{P,A,vor};
}

/** Prüft die ZIP-Datei und legt ihre Pakete unter `ziel` ab. Liefert je Paket {art, stand, kennung, zusatz?, dateien: Name → Adresse}. `sag` meldet den Fortschritt.
    `frueher` nennt zu einem Paket die Dateien, die es in dieser Welt schon gibt: Bilder, die gleich groß sind, werden weiter benutzt statt noch einmal hochgeladen. */
export async function ladePakete(datei,ziel,sag,frueher=()=>null){
  sag('Das Paket wird gelesen.');
  const Z=await entpacken(datei), pfad=[...Z.keys()].find(n=>/^(?:[^/]+\/)?paket\.json$/.test(n));if(!pfad)nein(FREMD);
  const vor=pfad.slice(0,-'paket.json'.length);let kopf;try{kopf=await lies(Z,pfad)}catch{nein(FREMD)}
  // Ein Sammelpaket nennt in `pakete` seine Ordner. Darin liegt je ein ganzes Paket.
  let teile=[vor];
  if(kopf?.pakete!==undefined){
    if(!(kopf.format<=SAMMLUNG))nein(ALT);
    if(!Array.isArray(kopf.pakete)||!kopf.pakete.length||kopf.pakete.some(n=>!/^[\w-]{1,60}$/.test(n)||!Z.has(`${vor}${n}/paket.json`)))nein(LUECKE);
    teile=[...new Set(kopf.pakete)].map(n=>`${vor}${n}/`);
  }
  let L=[];for(const t of teile)L.push(await pruefe(Z,t)); // erst alles prüfen, dann hochladen
  L=L.filter(({P})=>!P.ohne||frueher(P));if(!L.length)nein(GROSS); // ein Nachtrag gilt nur für Pakete, die diese Welt schon hat

  // Jede Fassung bekommt ihren eigenen Ordner. Geht unterwegs etwas schief, bleibt die bisherige unberührt.
  const FP=foundry.applications.apps.FilePicker.implementation, liste=[], alle=L.reduce((n,{P})=>n+P.dateien.length,0);let fertig=0;
  const ordner=async p=>{ // legt an, was fehlt
    const oben=p.slice(0,p.lastIndexOf('/')), da=await FP.browse('data',oben);
    if(!da.dirs.some(d=>decodeURIComponent(d)===p))await FP.createDirectory('data',p);
  };
  const warum=e=>nein(e?.message===GROSS?GROSS:`Der Server hat das Paket nicht angenommen${e?.message?` (${e.message})`:''}. Bitte prüfe, ob du in dieser Welt Dateien hochladen darfst, und versuche es noch einmal.`);
  try{for(const T of L){
    T.wurzel=`${ziel}${T.A.unter}/${T.P.kennung}`;T.dateien={};T.da=new Map;
    for(const p of[ziel,...(T.A.unter?[ziel+T.A.unter]:[]),T.wurzel,...T.A.ordner.map(o=>`${T.wurzel}/${o}`)])await ordner(p);
    // Was von einem früheren Laden schon daliegt, muss nicht noch einmal hinauf
    for(const o of T.A.ordner)for(const f of(await FP.browse('data',`${T.wurzel}/${o}`)).files??[])T.da.set(`${o}/${decodeURIComponent(f).split('/').pop()}`,f);
    for(const[n,f]of Object.entries(frueher(T.P)??{}))if(n.endsWith('.webp')&&!T.da.has(n))T.da.set(n,f);
    liste.push(...T.P.dateien.map(n=>({T,n})).sort((a,b)=>a.n.endsWith('.json')-b.n.endsWith('.json')));
  }}catch(e){warum(e)}
  const ganz=async(f,gross)=>{const r=await fetch(new URL(f,document.baseURI),{method:'HEAD',cache:'no-store'}).catch(()=>null);return !!r?.ok&&+(r.headers.get('content-length')??-1)===gross};
  const einer=async()=>{for(let x;x=liste.shift();){
    const{T,n}=x, i=n.lastIndexOf('/'), q=Z.get(T.vor+n), da=T.da.get(n);
    if(da&&await ganz(da,q?.gross??T.P.ohne[n]))T.dateien[n]=da;
    else if(!q)nein(GROSS);
    else{
      const f=new File([await q()],n.slice(i+1),{type:n.endsWith('.json')?'application/json':'image/webp'});let r;
      for(let mal=0;mal<2&&!r?.path;mal++)r=await FP.upload('data',i<0?T.wurzel:`${T.wurzel}/${n.slice(0,i)}`,f,{},{notify:false}); // ein zweiter Versuch, falls das Netz kurz hakt
      if(!r?.path)nein(n);
      T.dateien[n]=r.path;
    }
    sag(`Das Paket wird hochgeladen, ${++fertig} von ${alle} Dateien. Bitte lass das Fenster so lange offen.`);
  }};
  try{await Promise.all([einer(),einer(),einer()])}catch(e){liste.length=0;warum(e)}
  return L.map(({P,dateien})=>({art:P.art,stand:P.stand,kennung:P.kennung,...(P.zusatz?{zusatz:P.zusatz}:{}),dateien}));
}
