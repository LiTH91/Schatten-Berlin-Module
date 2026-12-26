// Ein- und Ausgänge der spielbaren Karten. Ein Ausgang ist eine Zeichnung am Boden mit der Flagge `ausgang`:
//   {id, name, ziel?: [Karte, id des Gegenstücks dort], haupt?: hier kommt man herein, an?: [x, y] und zwar genau hier}
// Ohne Ziel führt er auf die Stadtkarte. Der GM kann die Zeichnungen verschieben, löschen und in andere Szenen kopieren.
export const FARBE='#ff4fa3';
const sperrt=w=>(w.move??20)>0&&!(w.door>0&&w.ds===1), hat=(levels,e)=>!levels||[...levels].length===0||[...levels].includes(e);

/** Freie Felder rund um eine Stelle, die man von dort zu Fuß erreicht, die nächsten zuerst.
    von: {x,y,b,h} in Bildpunkten, meide: Ausgänge als {x,y,b,h}, belegt: Mittelpunkte der Token, die schon da stehen. Liefert linke obere Ecken. */
export function plaetze({waende,raster:r,breite,hoehe,von,meide=[],belegt=[],n}){
  const W=waende.filter(sperrt).map(w=>w.c), seite=(ax,ay,bx,by,x,y)=>Math.sign((bx-ax)*(y-ay)-(by-ay)*(x-ax));
  const frei=(ax,ay,bx,by)=>!W.some(([a,b,c,d])=>seite(ax,ay,bx,by,a,b)!==seite(ax,ay,bx,by,c,d)&&seite(a,b,c,d,ax,ay)!==seite(a,b,c,d,bx,by));
  const S=Math.floor(breite/r), Z=Math.floor(hoehe/r), mitte=i=>(i+.5)*r, in_=(q,s,z)=>mitte(s)>q.x&&mitte(s)<q.x+q.b&&mitte(z)>q.y&&mitte(z)<q.y+q.h;
  const voll=new Set(belegt.map(([x,y])=>`${Math.floor(x/r)} ${Math.floor(y/r)}`)), da=new Set, reihe=[], gut=[], not=[];
  const dazu=(s,z)=>{const k=`${s} ${z}`;if(s<0||z<0||s>=S||z>=Z||da.has(k))return;da.add(k);reihe.push([s,z])};
  const mx=Math.floor((von.x+von.b/2)/r), my=Math.floor((von.y+von.h/2)/r);dazu(Math.max(0,Math.min(S-1,mx)),Math.max(0,Math.min(Z-1,my)));
  for(let i=0;i<reihe.length&&i<900&&gut.length<n;i++){
    const [s,z]=reihe[i];if(!voll.has(`${s} ${z}`))(meide.some(q=>in_(q,s,z))?not:gut).push([s*r,z*r]);
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(frei(mitte(s),mitte(z),mitte(s+a),mitte(z+b)))dazu(s+a,z+b);
  }
  const L=[...gut,...not];while(L.length<n)L.push(L[0]??[mx*r,my*r]);return L.slice(0,n);
}

const mitte=(t,g)=>{const q=t._source??t;return[q.x+(q.width??1)*g/2,q.y+(q.height??1)*g/2]};
const kasten=d=>({x:d.x,y:d.y,b:d.shape?.width??0,h:d.shape?.height??0});

export function ausgaenge(ID){
  const flagge=d=>d.flags?.[ID]?.ausgang, felder=s=>[...s?.drawings??[]].filter(d=>flagge(d)&&!d.hidden);
  return{
    flagge,
    /** Aus den Angaben im Kartenpaket werden Zeichnungen. e: Ebene im Paket → Kennung der Ebene in der Szene, unten: ihre Höhe */
    zeichnungen:(L,e,unten)=>(L??[]).map(a=>({name:a.name,x:a.x,y:a.y,shape:{type:'r',width:a.b,height:a.h},levels:[e(a.ebene)],elevation:unten(a.ebene),interface:false,locked:true,
      fillType:CONST.DRAWING_FILL_TYPES.SOLID,fillColor:FARBE,fillAlpha:.25,strokeWidth:3,strokeColor:FARBE,strokeAlpha:.85,
      text:a.name,fontSize:Math.round(Math.max(14,Math.min(30,a.b/(.62*Math.max(...a.name.split(' ').map(w=>w.length)))))),textColor:'#ffffff',textAlpha:.9,
      flags:{[ID]:{ausgang:{id:a.id,name:a.name,...(a.ziel?{ziel:a.ziel}:{}),...(a.haupt?{haupt:true}:{}),...(a.an?{an:[a.an[0]-a.x,a.an[1]-a.y]}:{})}}}})),
    /** Auf welchem Ausgang steht dieses Token? */
    unter(t){
      const s=t.parent, e=(t._source??t).level;if(!s?.grid?.size)return null;const [x,y]=mitte(t,s.grid.size);
      return felder(s).find(d=>{const q=kasten(d);return x>q.x&&x<q.x+q.b&&y>q.y&&y<q.y+q.h&&(e==null||hat(d.levels,e))})??null;
    },
    eingang:s=>{const F=felder(s);return F.find(d=>flagge(d).haupt)??F.find(d=>!flagge(d).ziel)??F[0]??null},
    /** Stellt Token (als Daten) an den Eingang der Szene oder neben den Ausgang `id`. */
    async stelle(s,T,id){
      const F=felder(s), z=(id&&F.find(d=>flagge(d).id===id))||this.eingang(s);if(!z||!T.length)return;
      const r=s.grid.size, e=[...z.levels??[]][0], an=!id&&flagge(z).an, von=an?{x:z.x+an[0]-r/2,y:z.y+an[1]-r/2,b:r,h:r}:kasten(z), hier=t=>{const l=(t._source??t).level;return l==null||l===e};
      const P=plaetze({waende:[...s.walls].filter(w=>hat(w.levels,e)),raster:r,breite:s.width,hoehe:s.height,von,meide:F.filter(d=>hat(d.levels,e)).map(kasten),belegt:[...s.tokens].filter(hier).map(t=>mitte(t,r)),n:T.length});
      return s.createEmbeddedDocuments('Token',T.map(({_id,_movementHistory,_regions,...t},i)=>({...t,x:Math.round(P[i][0]),y:Math.round(P[i][1]),elevation:z.elevation??0,...(e?{level:e}:{})})));
    }
  };
}
