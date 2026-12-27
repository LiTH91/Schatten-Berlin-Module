// Zeigt einen Standort aus einer Nachricht auf der Karte: drei Ringe, danach bleibt eine Nadel stehen, bis man sie anklickt.
{
const K=window.KARTE, W=window.WERKZEUG, {el,ebene}=W, g0=el('g',{class:'pings'},null);ebene.after(g0);
K.ping=l=>{const ort=!!l.o&&K.gibt('ort/'+l.o);if(!ort)document.getElementById('schild').hidden=true;g0.textContent='';const g=el('g',{class:'ping'},g0);g.style.setProperty('--x',l.x);g.style.setProperty('--y',l.y);
  for(let i=0;i<3;i++)el('circle',{r:16,class:'ring',style:`animation-delay:${i*.45}s`},g);
  if(!ort){el('path',{d:'M0 0C-5-9-13-15-13-25A13 13 0 0 1 13-25C13-15 5-9 0 0Z',class:'pn'},g);el('circle',{r:4.5,cy:-25,class:'pl'},g);el('text',{y:-46,class:'wn'},g).textContent=l.n;g.addEventListener('click',e=>{e.stopPropagation();g.remove()})}
};
// Auf der Seite eines Orts: Standort teilen
const T=document.getElementById('tafel'), vorher=K.beiSeite;
K.beiSeite=()=>{vorher?.();const o=K.ort, t=T.querySelector('.titel');if(!o||!t||!K.seite?.startsWith('ort/')||T.querySelector('.teile'))return;
  const b=document.createElement('button');b.className='teile';b.textContent='Standort teilen';b.addEventListener('click',()=>BRUECKE.teile(o));const p=document.createElement('p');p.className='reihe teilzeile';p.append(b);(T.querySelector('.titel+p')??t).after(p)};
K.beiSeite();
}
