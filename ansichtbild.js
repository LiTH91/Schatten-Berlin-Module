// Zeichnet, was Magier und Decker sehen: den Boden einer Karte in der Astral- und in der Matrixansicht, Auren, Personas und Zeichen.
// Alles entsteht einmal im Browser aus dem vorhandenen Kartenbild und den Wänden der Szene und bleibt dann stehen. Keine Bilddateien, keine Animation, kein Filter.
export const FARBE={cy:'#2be4f0',mg:'#ff2f9e',gn:'#5affa0',am:'#ffc34d'};
export const AUREN={neutral:['Lebendig, mehr nicht',['#dfe9dc','#a9c4b4']],ruhig:['Ruhig',['#6fd08a','#4fae9a']],froh:['Fröhlich',['#ffcf5a','#ff9d3a','#ffe9a0']],verliebt:['Verliebt',['#ff7ac0','#c86bff','#ffb0d8']],
  wut:['Wütend',['#ff4a3a','#c22a4a','#ff8a4a']],trauer:['Bedrückt',['#5a86d8','#4a5aa8']],magie:['Erwacht',['#c08bff','#46e0ff','#fff2b0','#ff7ad8']],keine:['Keine Aura (Maschine)',null]};
const RUND=Math.PI*2, hex=(h,a)=>h+Math.round(Math.max(0,Math.min(1,a))*255).toString(16).padStart(2,'0');
const zufall=s=>()=>(s=s*16807%2147483647)/2147483647, zwischen=(R,a,b)=>a+R()*(b-a);
const flaeche=(b,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(b));c.height=Math.max(1,Math.round(h));return[c,c.getContext('2d')]};
const striche=(g,L)=>{g.beginPath();for(const [a,b,c,d] of L){g.moveTo(a,b);g.lineTo(c,d)}g.stroke()};
const glueh=(g,c,b,f)=>{g.save();g.shadowColor=c;g.shadowBlur=b;f();g.shadowBlur=b/3;f();g.restore()};
const LANG=3000; // längste Seite des Bildes, damit auch die größten Karten die Grafikkarte nicht belasten

/* ---------- Boden ---------- */
/** art: 'astral' | 'matrix', bild: das Kartenbild oder null, b/h: Größe der Szene, raster, waende/glas/tueren: [[x,y,x,y]…], dinge: [[x,y,art]…]. Liefert ein Canvas. */
export function boden(art,o){
  const q=Math.min(1,LANG/Math.max(o.b,o.h)), [c,g]=flaeche(o.b*q,o.h*q);(art==='astral'?astral:matrix)(g,c,q,o);
  if(o.bild){g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';g.drawImage(o.bild,0,0,c.width,c.height)} // Löcher im Bild, durch die man die Ebene darunter sieht, bleiben Löcher
  return c;
}
// Unscharf ohne Filter: klein zeichnen und groß zurückholen. Das kann jeder Browser, und es kostet fast nichts.
function weich(g,c,teil,f){const [k,z]=flaeche(c.width/teil,c.height/teil);z.imageSmoothingQuality='high';z.scale(k.width/c.width,k.height/c.height);f(z);g.save();g.setTransform(1,0,0,1,0,0);g.imageSmoothingQuality='high';g.drawImage(k,0,0,c.width,c.height);g.restore()}
const fuelle=(g,c,wie,f)=>{g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation=wie;g.fillStyle=f;g.fillRect(0,0,c.width,c.height);g.restore()};
function astral(g,c,q,o){
  const u=o.raster/100, R=zufall(11);fuelle(g,c,'source-over','#4c4640');
  if(o.bild){weich(g,c,Math.max(2,9*u*q),z=>z.drawImage(o.bild,0,0,c.width,c.height));fuelle(g,c,'saturation','#808080');fuelle(g,c,'multiply','#a8a4a0');fuelle(g,c,'color','#686058')}
  g.save();g.globalAlpha=.5;weich(g,c,24,z=>{for(let i=0;i<150;i++){z.fillStyle=hex(['#5b5048','#474a58','#6a5a66','#2f2a30'][i%4],zwischen(R,.1,.4));z.beginPath();z.ellipse(R()*c.width,R()*c.height,zwischen(R,90,420)*u*q,zwischen(R,50,180)*u*q,zwischen(R,-.6,.6),0,RUND);z.fill()}});g.restore();
  const wand=(teil,f,b,L)=>weich(g,c,teil,z=>{z.scale(q,q);z.strokeStyle=f;z.lineWidth=b*u;striche(z,L)});
  wand(Math.max(2,14*u*q),'rgba(214,204,198,.42)',40,o.waende);wand(Math.max(1.5,4*u*q),'rgba(200,192,188,.5)',15,o.waende);wand(Math.max(1.5,4*u*q),'rgba(190,190,200,.13)',9,[...o.glas,...o.tueren]);
  g.scale(q,q);for(const [x,y,a] of o.dinge)if(a==='pflanze')pflanze(g,x,y,46*u,R);
}
function pflanze(g,x,y,r,R){
  g.save();g.globalCompositeOperation='screen';const v=g.createRadialGradient(x,y,2,x,y,r*1.7);v.addColorStop(0,'#8dffb0aa');v.addColorStop(.5,'#2fd07a55');v.addColorStop(1,'#2fd07a00');g.fillStyle=v;g.fillRect(x-2*r,y-2*r,4*r,4*r);g.strokeStyle='#a9ffc4cc';
  for(let i=0;i<16;i++){const w=i/16*RUND+zwischen(R,-.1,.1), l=r*zwischen(R,.75,1.15);g.lineWidth=zwischen(R,.05,.11)*r;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(w)*l*.6,y+Math.sin(w)*l*.6,x+Math.cos(w+.25)*l,y+Math.sin(w+.25)*l);g.stroke()}g.restore();
}
function matrix(g,c,q,o){
  const u=o.raster/100, R=zufall(21), {b,h,raster:r}=o;fuelle(g,c,'source-over','#040814');
  if(o.bild){
    const [e,z]=flaeche(c.width,c.height);z.drawImage(o.bild,0,0,e.width,e.height);g.globalAlpha=.15;g.drawImage(e,0,0);g.globalAlpha=1;fuelle(g,c,'color','#0f3a66');
    // Umrisse der Möbel: das Bild, um einen Punkt verschoben, von sich selbst abgezogen
    z.globalCompositeOperation='difference';z.drawImage(o.bild,1.4,1.4,e.width,e.height);z.globalCompositeOperation='color-dodge';z.fillStyle='#d8d8d8';z.fillRect(0,0,e.width,e.height);z.globalCompositeOperation='multiply';z.fillStyle='#1c5f86';z.fillRect(0,0,e.width,e.height);
    g.globalCompositeOperation='screen';g.globalAlpha=.6;g.drawImage(e,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  g.scale(q,q);g.strokeStyle='rgba(43,228,240,.1)';g.lineWidth=1.5*u;const G=[];for(let x=0;x<b;x+=r)G.push([x,0,x,h]);for(let y=0;y<h;y+=r)G.push([0,y,b,y]);striche(g,G);
  g.fillStyle='#78f0ff';g.font=`500 ${13*u}px monospace`;const n=Math.min(400,b*h/r/r/8);for(let i=0;i<n;i++){const x=Math.floor(R()*b/r)*r+zwischen(R,4,60)*u, y=R()*h;g.globalAlpha=zwischen(R,.06,.2);for(let j=0;j<5;j++)g.fillText((R()<.5?'0':'1')+Math.floor(R()*255).toString(16),x,y+j*15*u)}g.globalAlpha=1;
  g.lineCap='round';weich(g,c,Math.max(2,9*u*q),z=>{z.scale(q,q);z.strokeStyle='rgba(43,200,240,.55)';z.lineWidth=26*u;striche(z,o.waende)});
  g.strokeStyle='#1c8fb8';g.lineWidth=7*u;striche(g,o.waende);g.strokeStyle='#b6f6ff';g.lineWidth=2.4*u;striche(g,o.waende);
  g.strokeStyle='rgba(120,220,255,.5)';g.lineWidth=2*u;g.setLineDash([10*u,8*u]);striche(g,o.glas);g.setLineDash([]);g.strokeStyle='rgba(120,220,255,.35)';g.lineWidth=4*u;striche(g,o.tueren);
  const host=o.dinge.find(d=>d[2]==='host'), M=o.dinge.filter(d=>SINNBILD[d[2]]);
  if(host)for(const [x,y,a] of M)strom(g,[x,y],[host[0],host[1]-45*u],sicher(a),u,R);
  if(host){g.save();g.translate(host[0],host[1]);g.scale(u*.85,u*.85);hostbild(g,FARBE.cy,R);g.restore()}
  for(const [x,y,a] of M){g.save();g.translate(x,y);g.scale(u*1.1,u*1.1);sinnbild(g,a,sicher(a));g.restore()}
}
const sicher=a=>a==='schloss'||a==='kamera'?FARBE.mg:FARBE.cy;
function strom(g,a,b,c,u,R){
  const mx=(a[0]+b[0])/2, my=Math.min(a[1],b[1])-Math.abs(a[0]-b[0])*.12-20*u;g.save();g.strokeStyle=hex(c,.23);g.lineWidth=2.2*u;g.beginPath();g.moveTo(...a);g.quadraticCurveTo(mx,my,...b);g.stroke();g.fillStyle=hex(c,.8);
  for(let i=0;i<4;i++){const t=(i+R())/4, v=1-t, s=zwischen(R,3,6)*u;g.fillRect(v*v*a[0]+2*v*t*mx+t*t*b[0]-s/2,v*v*a[1]+2*v*t*my+t*t*b[1]-s/2,s,s)}g.restore();
}
function hostbild(g,c,R){
  const v=g.createRadialGradient(0,-60,10,0,-60,230);v.addColorStop(0,hex(c,.3));v.addColorStop(1,hex(c,0));g.fillStyle=v;g.fillRect(-240,-300,480,480);
  const weg=P=>{g.beginPath();for(const p of P)g.lineTo(...p);g.closePath()};
  for(const [w,y0,y1] of[[74,38,-40],[52,-40,-112],[30,-112,-170]]){
    const d=w/2;g.fillStyle='rgba(5,14,30,.94)';weg([[-w,y0],[0,y0+d],[w,y0],[w,y1],[0,y1-d],[-w,y1]]);g.fill();g.fillStyle=hex(c,.12);weg([[-w,y0],[0,y0+d],[0,y1+d],[-w,y1]]);g.fill();g.fillStyle=hex(c,.36);weg([[-w,y1],[0,y1+d],[w,y1],[0,y1-d]]);g.fill();
    g.strokeStyle=c;g.lineWidth=2.4;g.lineJoin='round';glueh(g,c,18,()=>{weg([[-w,y0],[0,y0+d],[w,y0],[w,y1],[0,y1-d],[-w,y1]]);g.moveTo(-w,y1);g.lineTo(0,y1+d);g.lineTo(w,y1);g.moveTo(0,y1+d);g.lineTo(0,y0+d);g.stroke()});
    for(let y=y1+13;y<y0-6;y+=13)for(const s of[-1,1])for(let i=1;i<6;i++){if(R()<.28)continue;g.fillStyle=hex(R()<.12?FARBE.mg:c,zwischen(R,.35,.95));g.fillRect(s*w*i/6-3,y+d*(1-i/6)-1,6,4)}
  }
  g.strokeStyle=hex(c,.6);g.lineWidth=2;for(const r of[110,130]){g.setLineDash([r/5,9]);g.beginPath();g.ellipse(0,44,r,r*.46,0,0,RUND);g.stroke()}g.setLineDash([]);
}

/* ---------- Sinnbilder der Geräte, gezeichnet um den Nullpunkt, etwa 40 breit ---------- */
const zug=(g,...P)=>{g.beginPath();for(const p of P)g.lineTo(...p)}, kasten=(g,...k)=>{g.fillRect(...k);g.strokeRect(...k)}, kreis=(g,x,y,r,a=0,b=RUND)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke()};
const SINNBILD={
  schloss(g){kasten(g,-15,-4,30,24);kreis(g,0,-5,10,Math.PI,0);kreis(g,0,8,3)},
  kamera(g){kasten(g,-20,-9,26,18);zug(g,[6,-4],[19,-12],[19,12],[6,4]);g.closePath();g.fill();g.stroke()},
  rechner(g){kasten(g,-19,-15,38,24);zug(g,[-10,17],[10,17]);g.stroke();zug(g,[-12,-7],[2,-7]);g.stroke();zug(g,[-12,0],[9,0]);g.stroke()},
  automat(g){kasten(g,-13,-8,22,22);kreis(g,9,3,7,-1.4,1.4);zug(g,[-7,-13],[-4,-20]);g.stroke();zug(g,[1,-13],[4,-20]);g.stroke()},
  trideo(g){zug(g,[-9,-13],[14,0],[-9,13]);g.closePath();g.fill();g.stroke()},
  kasse(g){kasten(g,-16,-3,32,18);g.strokeRect(-9,-17,18,10);zug(g,[0,-7],[0,-3]);g.stroke()},
  spiel(g){zug(g,[0,-18],[17,0],[0,18],[-17,0]);g.closePath();g.fill();g.stroke();kreis(g,0,0,5)},
  funk(g){for(const r of[3,11,19,27])kreis(g,0,12,r,r===3?0:-2.3,r===3?RUND:-.84)},
  aufzug(g){g.strokeRect(-14,-18,28,36);zug(g,[-6,-3],[0,-10],[6,-3]);g.stroke();zug(g,[-6,4],[0,11],[6,4]);g.stroke()},
  drohne(g){for(const [x,y] of[[-14,-14],[14,-14],[-14,14],[14,14]]){zug(g,[0,0],[x,y]);g.stroke();kreis(g,x,y,7)}kasten(g,-6,-6,12,12)}
};
export const GERAETE=Object.keys(SINNBILD);
function sinnbild(g,art,c){
  g.fillStyle='rgba(4,9,20,.88)';g.beginPath();for(let i=0;i<6;i++){const w=i*Math.PI/3+Math.PI/6;g.lineTo(Math.cos(w)*37,Math.sin(w)*37)}g.closePath();g.fill();g.lineWidth=1.4;g.strokeStyle=hex(c,.55);g.stroke();
  g.fillStyle=hex(c,.2);g.strokeStyle=c;g.lineWidth=2.6;g.lineJoin=g.lineCap='round';glueh(g,c,18,()=>SINNBILD[art](g));
}

/* ---------- Was über einer Figur liegt. Ein Canvas von 320 Punkten, darin ist ein Feld 128 breit. ---------- */
export const FIGUR=320, FELD=128;
const figur=f=>{const [c,g]=flaeche(FIGUR,FIGUR);g.translate(FIGUR/2,FIGUR/2);f(g);return c};
/** Aura: gefärbter Schleier über dem Porträt, darum ein Kranz. Cyberware reißt Lücken hinein. */
export const aura=(name,cyber)=>figur(g=>{
  const F=AUREN[name]?.[1], R=zufall(name.length*77+5), r=70;
  if(!F){g.fillStyle='rgba(74,68,66,.86)';g.beginPath();g.arc(0,0,r,0,RUND);g.fill();return}
  g.save();g.globalCompositeOperation='lighter';const v=g.createRadialGradient(0,0,r*.8,0,0,r*1.95);v.addColorStop(0,hex(F[0],.42));v.addColorStop(.35,hex(F[1],.26));v.addColorStop(1,hex(F[1],0));g.fillStyle=v;g.fillRect(-160,-160,320,320);
  const ring=(p,amp,ph,k)=>{g.beginPath();for(let i=0;i<=90;i++){const w=i/90*RUND, q=p+amp*(Math.sin(w*3+ph)+.6*Math.sin(w*5-ph*1.7)+.45*Math.sin(w*k+ph*2.3));g.lineTo(Math.cos(w)*q,Math.sin(w)*q)}g.closePath();g.stroke()};
  for(const [n,al,b] of[[9,.12,9],[26,name==='neutral'?.24:.4,1.7]])for(let i=0;i<n;i++){g.strokeStyle=hex(F[i%F.length],al*zwischen(R,.4,1));g.lineWidth=b*zwischen(R,.6,1.5);ring(r*(1+.42*R()**1.3),r*.045*(1+i/n*2),R()*7,7+i%4)}
  g.lineCap='round';for(let i=0;i<34;i++){const w=R()*RUND, l=zwischen(R,.2,.7)*r;g.strokeStyle=hex(F[i%F.length],zwischen(R,.12,.34));g.lineWidth=zwischen(R,2,6);g.beginPath();g.moveTo(Math.cos(w)*r,Math.sin(w)*r);g.quadraticCurveTo(Math.cos(w+.22)*(r+l*.6),Math.sin(w+.22)*(r+l*.6),Math.cos(w+.12)*(r+l),Math.sin(w+.12)*(r+l));g.stroke()}
  g.restore();
  if(cyber){g.save();g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.36)';for(const [a,b] of[[-.6,.7],[2.3,3.9]])for(let i=0;i<4;i++){g.beginPath();g.arc(0,0,158,a+i*.06,b-i*.06);g.arc(0,0,20,b-i*.06,a+i*.06,true);g.fill()}g.restore()}
  g.globalCompositeOperation='destination-over';g.fillStyle=hex(F[1],.5);g.beginPath();g.arc(0,0,r,0,RUND);g.fill();g.fillStyle='rgba(40,34,32,.35)';g.fill();
});
const KOPF={
  fuchs:[[0,34],[-14,16],[-30,2],[-32,-38],[-12,-18],[12,-18],[32,-38],[30,2],[14,16]], katze:[[0,28],[-20,20],[-30,0],[-27,-36],[-11,-22],[11,-22],[27,-36],[30,0],[20,20]],
  robo:[[-24,28],[-30,10],[-30,-22],[-18,-32],[18,-32],[30,-22],[30,10],[24,28]], ritter:[[0,38],[-24,18],[-30,-14],[-16,-32],[0,-40],[16,-32],[30,-14],[24,18]],
  rabe:[[0,40],[-9,14],[-28,4],[-28,-20],[-12,-34],[12,-34],[28,-20],[28,4],[9,14]], kopf:[[0,34],[-16,24],[-25,4],[-24,-20],[-10,-34],[10,-34],[24,-20],[25,4],[16,24]]
};
export const PERSONAS=Object.keys(KOPF);
/** art: eine Persona, 'drohne' oder 'aus'. leise: auf Schleichfahrt entdeckt */
export const persona=(art,farbe,leise)=>figur(g=>{
  const r=70, c=farbe, P=KOPF[art];g.fillStyle='rgba(4,9,20,.93)';
  if(art==='aus'){g.fillStyle='rgba(7,14,26,.8)';g.beginPath();g.arc(0,0,r,0,RUND);g.fill();g.strokeStyle='#5d7488aa';g.lineWidth=2;g.stroke();return}
  const v=g.createRadialGradient(0,0,r*.8,0,0,r*1.6);v.addColorStop(0,hex(c,.34));v.addColorStop(1,hex(c,0));g.save();g.fillStyle=v;g.fillRect(-160,-160,320,320);g.restore();
  g.beginPath();g.arc(0,0,r,0,RUND);g.fill();g.strokeStyle=hex(c,.85);g.lineWidth=3;if(leise)g.setLineDash([11,9]);g.stroke();g.setLineDash([]);
  if(!leise){g.lineWidth=5;g.strokeStyle=c;for(let i=0;i<4;i++)kreis(g,0,0,r+8,i*RUND/4+.25,i*RUND/4+.75)}
  g.scale(1.25,1.25);g.lineJoin='round';
  if(!P){g.fillStyle=hex(c,.2);g.strokeStyle=c;g.lineWidth=2.6;glueh(g,c,18,()=>SINNBILD.drohne(g));return}
  P.forEach((a,i)=>{g.fillStyle=hex(c,[.5,.22,.36,.14,.3][i%5]*(leise?.4:1));zug(g,[0,-4],a,P[(i+1)%P.length]);g.closePath();g.fill()});
  g.strokeStyle=c;g.lineWidth=2.4;if(leise)g.setLineDash([4,6]);glueh(g,c,18,()=>{zug(g,...P);g.closePath();g.stroke()});g.setLineDash([]);
  g.fillStyle='#f4ffff';if(art==='ritter'||art==='robo')g.fillRect(-17,-8,34,5);else for(const s of[-1,1]){zug(g,[s*6,-3],[s*18,-10],[s*15,-1]);g.closePath();g.fill()}
});

/* ---------- Zeichen, die der GM setzt ---------- */
const GEISTER={luft:['Luftgeist',['#bfe9ff','#6fb6ff','#9a8bff','#eaffff']],feuer:['Feuergeist',['#ffd08a','#ff7a3a','#ff3a2a','#fff2c0']],wasser:['Wassergeist',['#8affea','#2fb6c8','#3a6bff','#e0fff8']],erde:['Erdgeist',['#e0c48a','#a8803a','#7a9a4a','#fff0c8']],geist:['Anderer Geist',['#e6d6ff','#b08bff','#ff8ae0','#ffffff']]};
/** Welche es gibt: Art → [Name, Ansicht, Größe in Feldern (0: aufgezogenes Rechteck)] */
export const ZEICHEN={...Object.fromEntries(Object.entries(GEISTER).map(([k,[n]])=>[k,[n,'astral',4]])),spur:['Spur eines Zaubers','astral',4],hueter:['Hüter','astral',0],ic:['IC','matrix',1.6],host:['Host','matrix',5],persona:['Persona','matrix',2.5],...Object.fromEntries([['schloss','Schloss'],['kamera','Kamera'],['rechner','Gerät'],['drohne','Drohne']].map(([k,n])=>[k,[n,'matrix',1]]))};
export function zeichen(art,b=1,h=1){
  if(art==='hueter')return hueter(b,h);if(art==='persona')return persona('kopf',FARBE.am,true);
  const [c,g]=flaeche(400,400);g.translate(200,200);
  if(GEISTER[art])geist(g,GEISTER[art][1]);else if(art==='spur')spur(g);else if(art==='ic'){g.scale(3,3);ic(g,FARBE.mg)}else if(art==='host'){g.translate(0,70);g.scale(.85,.85);hostbild(g,FARBE.cy,zufall(9))}else{g.scale(5,5);sinnbild(g,art,sicher(art))}
  return c;
}
function geist(g,F){
  const R=zufall(31);let v=g.createRadialGradient(0,0,20,0,0,190);v.addColorStop(0,'#0a0f24dd');v.addColorStop(.4,'#0a0f2466');v.addColorStop(1,'#0a0f2400');g.fillStyle=v;g.fillRect(-200,-200,400,400);
  g.save();g.globalCompositeOperation='lighter';v=g.createRadialGradient(0,0,10,0,0,180);v.addColorStop(0,hex(F[1],.5));v.addColorStop(1,hex(F[1],0));g.fillStyle=v;g.fillRect(-200,-200,400,400);
  for(const [n,al,br] of[[18,.12,9],[70,.6,2]])for(let i=0;i<n;i++){const w0=i%5/5*RUND+zwischen(R,-.34,.34), e=zwischen(R,85,165), k=zwischen(R,2.1,2.9);g.strokeStyle=hex(F[i%4],al*zwischen(R,.3,1));g.lineWidth=br*zwischen(R,.5,1.4);g.beginPath();for(let j=0;j<=30;j++){const p=j/30, r=18+p*e, w=w0+p*k;g.lineTo(Math.cos(w)*r,Math.sin(w)*r)}g.stroke()}g.restore();
  g.fillStyle='#0c1424f0';g.beginPath();g.ellipse(0,0,36,41,0,0,RUND);g.fill();g.strokeStyle=hex(F[0],.8);g.lineWidth=3;glueh(g,F[0],16,()=>g.stroke());g.fillStyle='#f8ffff';for(const s of[-1,1]){g.beginPath();g.ellipse(s*13,-4,8,3.6,s*.35,0,RUND);g.fill()}
}
function spur(g){
  const R=zufall(41), F=['#ff8a3a','#ffd05a','#ff4a6a'];g.translate(0,40);g.lineCap='round';for(const [n,al,b] of[[14,.14,9],[36,.7,2.4]])for(let i=0;i<n;i++){const w=zwischen(R,-2.4,.2), p=zwischen(R,8,50), l=zwischen(R,40,120);g.strokeStyle=hex(F[i%3],al*zwischen(R,.3,1));g.lineWidth=b*zwischen(R,.5,1.5);g.beginPath();g.moveTo(Math.cos(w)*p,Math.sin(w)*p);g.quadraticCurveTo(Math.cos(w+.3)*(p+l*.5),Math.sin(w+.3)*(p+l*.5),Math.cos(w+.1)*(p+l),Math.sin(w+.1)*(p+l));g.stroke()}
  for(let i=0;i<40;i++){g.fillStyle=hex(F[i%3],zwischen(R,.3,.9));g.beginPath();g.arc(zwischen(R,-140,140),zwischen(R,-150,70),zwischen(R,1.5,4.5),0,RUND);g.fill()}
}
function ic(g,c){
  g.lineWidth=2.6;g.lineJoin='round';g.strokeStyle=c;for(let i=0;i<9;i++){const w=i/9*RUND, P=(d,r)=>[Math.cos(w+d)*r,Math.sin(w+d)*r];g.fillStyle=hex(c,.45);zug(g,P(-.2,30),P(.12,58),P(.25,30));g.fill();g.stroke()}
  g.fillStyle='#12030d';g.beginPath();g.arc(0,0,33,0,RUND);g.fill();glueh(g,c,14,()=>{kreis(g,0,0,33);kreis(g,0,0,12)});g.fillStyle='#fff';g.beginPath();g.arc(0,0,5,0,RUND);g.fill();
}
/** Ein Hüter um einen Raum von b mal h Feldern, 64 Punkte je Feld */
function hueter(b,h){
  const f=Math.min(64,1600/Math.max(b,h)), [c,g]=flaeche(b*f,h*f), B=c.width, H=c.height, R=zufall(51), F=['#7f6bff','#46d9ff','#c79bff'], s=f/64;g.fillStyle='rgba(58,50,118,.36)';g.fillRect(0,0,B,H);
  weich(g,c,10,z=>{for(let i=0;i<60;i++){z.fillStyle=hex(['#5a4bd8','#3f7fd0','#8a6bff'][i%3],zwischen(R,.02,.07));z.beginPath();z.ellipse(R()*B,R()*H,zwischen(R,50,160)*s,zwischen(R,25,80)*s,zwischen(R,-.6,.6),0,RUND);z.fill()}});
  const n=Math.round(2*(B+H)/(14*s));g.lineCap='butt';for(let i=0;i<n;i++){let t=i/n*2*(B+H);const l=zwischen(R,10,46)*s, [x,y,nx,ny]=t<B?[t,0,0,1]:(t-=B)<H?[B,t,-1,0]:(t-=H)<B?[t,H,0,-1]:[0,t-B,1,0], v=g.createLinearGradient(x,y,x+nx*l,y+ny*l);v.addColorStop(0,hex(F[i%3],.75));v.addColorStop(1,hex(F[i%3],0));g.strokeStyle=v;g.lineWidth=zwischen(R,2,8)*s;g.beginPath();g.moveTo(x,y);g.lineTo(x+nx*l,y+ny*l);g.stroke()}
  g.strokeStyle='#dcd2ff';g.lineWidth=4*s;glueh(g,F[0],22*s,()=>g.strokeRect(2*s,2*s,B-4*s,H-4*s));return c;
}
