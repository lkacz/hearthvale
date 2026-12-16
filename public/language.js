// The locale belongs to the viewer. Keep it separate from the world, saved
// actions and model protocol, even when a village is exported or restarted.
let current='en'
const preference='hearthvale.language'
export const language=()=>current
export function preferredLanguage(){
  if(globalThis.location?.pathname==='/pl')return 'pl'
  try{
    const saved=localStorage.getItem(preference)
    if(saved==='pl'||saved==='en')return saved
  }catch{}
  return /^pl(?:-|$)/i.test(navigator.language)?'pl':'en'
}
export function selectLanguage(value,persist=true){
  if(value!=='en' && value!=='pl')return
  current=value
  if(persist)try{localStorage.setItem(preference,value)}catch{}
}

export function localizePrompt(prompt){
  // Only free prose changes language. JSON keys, enum values, plans,
  // discovery evidence and quoted entries remain interoperable across saves.
  const prose=current==='pl'?'Polish':'English'
  return 'Write all new prose (speech, thoughts, books, laws, reasons) in '+prose+'. Preserve names, quotes and protocol codes.\n'+prompt
}
