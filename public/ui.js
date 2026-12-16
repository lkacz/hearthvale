import { drawIcon } from './sprites.js'
import { drawMark } from './brand.js'
import { avatarStyle, avatarPortrait } from './avatars.js'
import {is3DStyle,northFaces} from './appearance.js'
import { clock } from './sim.js'
export const $ = id => document.getElementById(id)
export const esc = val => String(val ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const cap = s => s[0].toUpperCase()+s.slice(1)
export const stamp = time => {
  const c = clock({time})
  return [c.hour,c.minute].map(t=>String(t).padStart(2,'0')).join(':')
}
const paths = {
  external:'M14 4h6v6M20 4 10 14M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
  code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
  speech:'M9 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 4 1-4Z M8 11h.3m3.55 0h.3m3.55 0h.3',
  chest:'M3 11V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v3M3 11h7m4 0h7v9H3v-9M10 9h4v5h-4zM7 4v16M17 4v16',
  crown:'M3 6l5 4 4-7 4 7 5-4-2 12H5L3 6ZM6 21h12',
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  quill:'M3 21 16 8m-9 9 2-8 7-6c2-1 4-1 5 0s1 3 0 5l-4 4h-4l1 2-3 3H7ZM13 21h8',
  home:'M2 11 12 3l10 8M5 10v11h14V10M10 21v-7h4v7',
  scales:'M12 3v17M7 21h10M4 7l8-2 8 2M5 7l-4 9h8L5 7zM19 7l-4 9h8l-4-9zM2 16q3 4 6 0m8 0q3 4 6 0',
  pause:'M7 5h3v14H7zM14 5h3v14h-3z', play:'M6 4l13 8-13 8z',
  tune:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M13 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  settings:'M9.6 3l.6-1h3.6l.6 2 2.6 1.4 2.3-.4 2 3.4-1.6 1.8v3.6l1.6 1.8-2 3.4-2.3-.4-2.6 1.4-.6 2h-3.6l-.6-2L7 18.6l-2.3.4-2-3.4 1.6-1.8v-3.6L2.7 8.4 4.7 5l2.3.4L9.6 4Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  muted:'M11 4L6 9H2v6h4l5 5z M16 9l6 6m0-6-6 6',
  sound:'M11 4L6 9H2v6h4l5 5z M15 8q4 4 0 8m3-11q7 7 0 14',
  terminal:'M7 3h10l5 9-5 9H7l-5-9z M8 9l3 3-3 3m5 0h3',
  people:'M13.5 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20v-1a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1M17 4q6 3.5 0 7m2 3q3 1 3 6',
  chart:'M4 20V10m8 10V4m8 16v-7',
  flask:'M8 3h8M10 3v6L3.8 18.5A1.7 1.7 0 0 0 5.2 21h13.6a1.7 1.7 0 0 0 1.4-2.5L14 9V3M7 14c3-2 7 2 10 0',
  thought:'M6 14a4 4 0 0 1-1-7.9A5 5 0 0 1 13 4a4.5 4.5 0 0 1 7 4 4 4 0 0 1-2 7.5h-3A5 5 0 0 1 6 14ZM6 18a1 1 0 1 1-2 0 1 1 0 0 1 2 0M2.5 21.5h.2',
  scroll:'M6 17V5a2 2 0 0 0-4 0v3h4M4 3h13a2 2 0 0 1 2 2v12M6 17h16v1a3 3 0 0 1-3 3H8a2 2 0 0 1-2-2zM10 8h5m-5 4h3',
  expand:'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',
  fullscreen:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  focus:'M4 9V4h5m6 0h5v5M4 15v5h5m11-5v5h-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus:'M12 5v14M5 12h14', minus:'M5 12h14', down:'M6 9l6 6 6-6', up:'M6 15l6-6 6 6',
  rotate:'M20 9a8 8 0 1 0 0 6M20 3v6h-6',left:'M15 6l-6 6 6 6',
  right:'M9 6l6 6-6 6', back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14m0-14L5 19',
  remove:'M3 6h18M9 6V3h6v3m-10 0 1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14m-9 4v7m4-7v7',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  tick:'M4 12l5 5L20 6', map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17M15 5v17',
  mail:'M3 5h18v14H3z M3 6l9 7 9-7',
}
export function icon(name, size = 20) {
  const fill = ['pause','play'].includes(name) ? 'currentColor':'none'
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${name==='chart'?3:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
}
export const colors = ['#ffa66f','#ff8186','#a5d77b','#caa6ff','#f8ca75','#6ed5ed','#e6b07f','#c6d6ef','#ff985b','#f4a3db']
export const tint = id => colors[id%10]
const cache = new Map()
function render(key, size, draw) {
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas')
    canvas.width=canvas.height=size
    draw(canvas.getContext('2d'))
    if(cache.size>=400)cache.delete(cache.keys().next().value)
    cache.set(key,canvas.toDataURL())
  }
  return cache.get(key)
}
function portraitSource(id,expression){
  if(is3DStyle())return northFaces(id)
  const style=avatarStyle()
  const size=style==='detailed'?144:60
  return render(style+'/'+id+'/'+expression,size,ctx=>avatarPortrait(ctx,id,size,expression))
}
export function face(id,size=42,expression='') {
  const url=portraitSource(id,expression)
  const row=({happy:1,sad:2,shocked:3,dying:2})[expression]||0
  return `<span class="portrait" data-avatar="${id}" data-mood="${expression}" style="--tint:${tint(id)};--look-x:${-10*(id%10)}%;--look-y:${-25*row}%;width:${size}px;height:${size}px"><img src="${url}" alt=""></span>`
}
// Some journal views deliberately keep older entries mounted while reading.
export function refreshArtwork(){
  for(const node of document.querySelectorAll('.portrait[data-avatar]')){
    node.querySelector('img').src=portraitSource(Number(node.dataset.avatar),node.dataset.mood)
  }
  for(const image of document.querySelectorAll('img[data-item-art]'))
    image.src=itemSource(image.dataset.itemArt)
  for(const canvas of document.querySelectorAll('header canvas[data-symbol]'))
    headerSymbol(canvas,canvas.dataset.symbol)
}
export function headerSymbol(canvas,type){
  canvas.dataset.symbol=type
  if(type==='mindsettlers'){
    drawMark(canvas,avatarStyle()==='pixel')
    document.querySelector('link[rel=icon]').href=canvas.toDataURL()
    return
  }
  const side=26*(avatarStyle()==='detailed'?3:1)
  canvas.width=canvas.height=side
  drawIcon(canvas.getContext('2d'),type,0,0,side)
}
function itemSource(type){
  const style=avatarStyle(),size=style==='detailed'?84:32
  return render(style+'/item/'+type,size,ctx=>drawIcon(ctx,type,0,0,size))
}
export function pixel(type,size=20) {
  return `<img width="${size}" height="${size}" src="${itemSource(type)}" data-item-art="${esc(type)}" alt="" class="pixel">`
}
let toasting
export function toast(text,ms=3200) {
  clearTimeout(toasting)
  $('toast').textContent=text
  $('toast').hidden=false
  toasting=setTimeout(()=>$('toast').hidden=true,ms)
}
