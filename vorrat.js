// Straßen und Wegenetz sind zusammen gut 1,6 MB groß und ändern sich fast nie. Der Browser hebt sie auf, mit ihrer Prüfsumme als Schlüssel:
// Eine neue Fassung bringt eine neue Prüfsumme mit und lädt neu, alles andere bleibt liegen. Geht das nicht, etwa ohne https, gilt der Text bis zum nächsten Neuladen der Seite.
import {STEMPEL} from './karte/seite.js';
const NAME='schatten-berlin-karte', ORT=new URL('karte/',import.meta.url).href, da=new Map();
const adresse=f=>`${ORT}${f}?stempel=${STEMPEL[f]}`;
const oeffne=async()=>{try{return await globalThis.caches?.open(NAME)??null}catch{return null}}; // im privaten Fenster kann das verboten sein
const stimmt=async(f,b)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(n=>n.toString(16).padStart(2,'0')).join('')===STEMPEL[f];
async function lade(f){
  const C=await oeffne(), a=adresse(f);
  try{const r=await C?.match(a);if(r)return{text:await r.text(),liegt:true}}catch{}
  const r=await fetch(ORT+f);if(!r.ok)throw new Error(`${f}: ${r.status}`);const b=await r.arrayBuffer();
  return{text:new TextDecoder().decode(b),liegt:C&&globalThis.crypto?.subtle?hebeAuf(C,f,a,b):false}; // Prüfen und Aufheben laufen nebenher, die Karte wartet nicht darauf
}
async function hebeAuf(C,f,a,b){
  try{ // nur aufheben, was wirklich zu dieser Fassung gehört
    if(!await stimmt(f,b))return false;
    await C.put(a,new Response(b,{headers:{'content-type':'text/javascript; charset=utf-8'}}));for(const k of await C.keys())if(k.url!==a&&k.url.startsWith(ORT+f+'?'))await C.delete(k);return true;
  }catch(e){console.warn(NAME,e);return false}
}
/** Text einer Datei aus karte/. Fragen zwei zugleich, lädt sie nur einmal. Was der Browser aufgehoben hat, bleibt nicht noch einmal im Speicher. */
export function hole(f){
  if(!STEMPEL[f])return Promise.reject(new Error('Keine Prüfsumme für '+f));
  if(!da.has(f))da.set(f,lade(f).then(({text,liegt})=>{Promise.resolve(liegt).then(l=>{if(l)da.delete(f)});return text},e=>{da.delete(f);throw e}));
  return da.get(f);
}
