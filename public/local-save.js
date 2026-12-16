// Synchronous by design. Departures and other observer edits commit only
// after storage accepts the replacement, including during pagehide.
import {gzipSync,gunzipSync} from './fflate.js'

const format='hearthvale.gzip.1'
function encode(bytes){
  if(bytes.toBase64)return bytes.toBase64()
  let binary=''
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(binary)
}
function decode(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  return Uint8Array.from(atob(s),c=>c.charCodeAt(0))
}

export function readSave(raw){
  const saved=JSON.parse(raw)
  if(saved?.format!==format)return saved
  const json=gunzipSync(decode(saved.data))
  return JSON.parse(new TextDecoder().decode(json))
}

export function writeSave(storage,key,state){
  const raw=JSON.stringify(state)
  // Keep small worlds human readable. For a large village avoid a failed
  // multi-megabyte write on every autosave. The JSON export is unaffected.
  if(raw.length<=2400000){
    try{return storage.setItem(key,raw)}
    catch(e){if(e.name!=='QuotaExceededError')throw e}
  }
  const bytes=gzipSync(new TextEncoder().encode(raw),{level:1})
  const compact=JSON.stringify({format,data:encode(bytes)})
  storage.setItem(key,compact.length<raw.length?compact:raw)
}
