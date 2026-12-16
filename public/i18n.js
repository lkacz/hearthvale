import {language,selectLanguage,preferredLanguage} from './language.js'
import * as core from './pl-main.js'
import * as civic from './pl-civic.js'
import * as people from './pl-people.js'
import * as tools from './pl-tools.js'
import * as world from './pl-world.js'
import * as economy from './pl-economy.js'
import * as routines from './pl-routines.js'
import * as demo from './pl-demo.js'
import * as bonds from './pl-bonds.js'

// The English UI is the source catalogue. Exact strings take priority over
// parameterised messages. Only translate presentation strings, never data
// fields used as action names, enum values, selectors or storage keys.
const catalogs=[bonds,demo,routines,economy,civic,tools,people,world,core]
let messages,patterns
const cache=new Map()
function render(source){
  messages??=Object.assign(Object.create(null),...catalogs.map(c=>c.messages))
  patterns??=catalogs.flatMap(c=>c.patterns)
  if(messages[source]!=null)return messages[source]
  if(!/[a-zA-Z]/.test(source))return /^[+−-]?\d+\.\d+$/.test(source)?source.replace('.',','):source
  if(source.startsWith('· '))return '· '+t(source.slice(2))
  if(source.endsWith(' ·'))return t(source.slice(0,-2))+' ·'
  let value=source
  for(const [pattern,replacement] of patterns){
    pattern.lastIndex=0
    if(!pattern.test(value))continue
    pattern.lastIndex=0
    const next=value.replace(pattern,replacement)
    if(next===value)continue
    value=next
    if(messages[value]!=null)return messages[value]
    if(pattern.source.startsWith('^') && pattern.source.endsWith('$'))break
  }
  if(value.includes(' · '))return value.split(' · ').map(t).join(' · ')
  return value
}
const pending=new Set()
export function t(text){
  if(language()!=='pl' || typeof text!=='string')return text
  const key=text.trim()
  if(!key || pending.has(key) || pending.size>8)return text
  let result=cache.get(key)
  if(result==null){
    pending.add(key)
    try{result=render(key)}finally{pending.delete(key)}
    if(cache.size>=4096)cache.clear()
    cache.set(key,result)
  }
  if(key===text || result===key)return key===text?result:text
  const start=text.indexOf(key)
  return text.slice(0,start)+result+text.slice(start+key.length)
}

// Only naming templates from the local demo have language variants.
export function displayName(name){
  if(!name || language()!=='pl')return name
  if(/^(?:Collect \w+|\w+ (?:route|run))$/.test(name))return t(name)
  return civic.job(name)
}

// Keep the original text for live switching. Changes are applied only to
// new/updated UI nodes in Polish. English runs pay no observer overhead.
// Never reparse translated strings as HTML or replace a control or its state.
const attributes=['title','aria-label','aria-description','aria-valuetext','placeholder','alt']
const original=new WeakMap()
const excluded='[translate="no"],script,style,pre,code,[contenteditable="true"]'
function translateField(node,key,source){
  if(!source)return
  const fields=original.get(node)
  const prior=fields?.[key]
  const english=prior?.display===source?prior.english:source
  const display=t(english)
  if(display!==source){
    if(key==='data')node.data=display
    else node.setAttribute(key,display)
  }
  if(display!==english){
    if(!fields)original.set(node,{[key]:{english,display}})
    else fields[key]={english,display}
  }else if(fields)delete fields[key]
}
function walk(node){
  if(node.nodeType===3){
    translateField(node,'data',node.data)
    return
  }
  if(node.nodeType!==1 || node.matches(excluded))return
  for(const key of attributes)if(node.hasAttribute(key))translateField(node,key,node.getAttribute(key))
  if(node.localName==='textarea' || node.namespaceURI==='http://www.w3.org/2000/svg')return
  for(let child=node.firstChild;child;child=child.nextSibling)walk(child)
}
export function localizePage(onChange){
  const root=document.documentElement
  const watch=()=>{
    if(language()==='pl')observer.observe(document.body,{subtree:true,childList:true,characterData:true,
      attributes:true,attributeFilter:attributes})
  }
  const observer=new MutationObserver(records=>{
    observer.disconnect()
    try{
      for(const row of records){
        const el=row.target.nodeType===1?row.target:row.target.parentElement
        if(!el?.isConnected || el.closest(excluded))continue
        if(row.type==='attributes')translateField(el,row.attributeName,el.getAttribute(row.attributeName))
        else if(el.localName==='textarea')continue
        else if(row.type==='characterData')walk(row.target)
        else for(const child of row.addedNodes)if(child.isConnected)walk(child)
      }
    }finally{watch()}
  })
  const toggle=document.getElementById('languageToggle')
  function change(next,initial=false){
    observer.disconnect()
    selectLanguage(next,!initial)
    root.lang=language()
    const polish=language()==='pl'
    toggle.textContent=polish?'EN':'PL'
    toggle.title=polish?'Switch to English':'Przełącz na język polski'
    toggle.lang=polish?'en':'pl'
    toggle.setAttribute('aria-label',toggle.title)
    const chooser=document.getElementById('language')
    if(chooser)chooser.value=language()
    if(!initial)onChange()
    walk(document.querySelector('title'))
    walk(document.body)
    watch()
  }
  toggle.onclick=()=>change(language()==='pl'?'en':'pl')
  change(preferredLanguage(),true)
  return change
}
