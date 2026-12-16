import {roster} from './roster.js'
import {readSave,writeSave} from './local-save.js'
import {createWorld,addAgent,removeAgent,step,clock,promptFor} from './sim.js'
import {setAvatarStyle,is3DStyle} from './appearance.js'
import {avatarSetting,bindAvatarSetting,avatarStudio} from './avatar-view.js'
import {transportView} from './transport-view.js'
import {preferVehicle} from './transport.js'
import {$,esc,headerSymbol,icon,pixel,stamp,toast} from './ui.js'
import {totals,sample,showRoster,updateRoster,detail,insights,eventRow} from './panels.js'
import {createScene} from './scene.js'
import {awaitModel,startDemo} from './control.js'
import {archiveView} from './archive-view.js'
import {housingView} from './housing-view.js'
import {storageView} from './storage-view.js'
import {techCatalog,local} from './tech-view.js'
import {compare,network} from './research.js'
import {scienceView} from './science.js'
import {socialMonitor} from './social-view.js'
import {personalityView} from './personality-view.js'
import {plansView} from './plans-view.js'
import {meaningView} from './meaning-view.js'
import {nightView} from './night-view.js'
import {restoreUsage} from './usage.js'
import {usageView} from './usage-view.js'
import {createThoughts} from './thoughts.js'
import {learningView} from './learning-view.js'
import {atlas} from './atlas.js'
import {SIGHT} from './distress.js'
import {foodEnergy} from './exchange.js'
import {parameter,setParameters} from './parameters.js'
import {parameterPanel,parameterButton} from './parameter-view.js'
import {newVillagePreset,bindVillagePreset} from './preset-view.js'
import {presetById} from './world-presets.js'
import {LOSS_SECONDS} from './experience.js'
import {assembly} from './assembly.js'
import {PENALTY,VOTING_SECONDS} from './constitution.js'
import {localizePage} from './i18n.js'
import {language} from './language.js'
import {polishGuide} from './pl-guide.js'
import {currentSite} from './sites.js'
import {introduction} from './publication.js'

// Only the canonical HTTPS origin can pair with a visitor's local window.
// Copies hosted elsewhere remain offline demos, even with a Codex save.
const browserDemo=!['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const pairable=location.origin===currentSite
const hasController=!browserDemo || pairable
const saveKey='hearthvale.v1'
let saved,saveError=false
try {saved=readSave(localStorage.getItem(saveKey))} catch {}
let w=saved?.world || createWorld()
if(w.parameters)setParameters(w,w.parameters)
step(w,0)
restoreUsage(w)
if(browserDemo ? !pairable || w.decisionMode!=='codex' : w.decisionMode==='local')startDemo(w)
else awaitModel(w)
const options={labels:true,resources:true,speech:true,thoughtBubbles:true,collapsed:false,pauseOnCollapse:false,...saved?.options}
options.avatarStyle=setAvatarStyle(options.avatarStyle)
let selected=null,tab='villagers',paused=w.decisionMode==='codex'||!!saved?.paused,speed=1
let prevEvent=null,prevStock='',prevSky='',panelDirty=true
let prevPanelTime=-1,sound=null
let updateThoughts=null
sample(w)
function persist(world){
  try {writeSave(localStorage,saveKey,{world,options,paused})}
  catch {
    if(!saveError) toast('Could not save in this browser. Export from World settings.',5500)
    saveError=true
    return false
  }
}
// Observer edits (including edits while paused) invalidate the 3D frame.
let revision=0
function save(){revision++;return persist(w)}
setInterval(()=>persist(w),5000)

document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
headerSymbol($('brand'),'mindsettlers')
const tuning=parameterPanel(()=>w,save,()=>{panelDirty=true})
const social=socialMonitor(()=>w,()=>paused)
$('tune').addEventListener('click',()=>social.close())
const scene=createScene({
  getWorld:()=>w,getSelected:()=>w.agents[selected],options,select,showDialog,save,
  onHousing:house=>openHousing(house),
  onStorage:chest=>storageView(w,scene,showDialog,chest),
  onPan:()=>panelDirty=true
})
// Avoid opening on an empty village. This moves the camera only, without
// selecting a resident, following them or changing anyone's view of the world.
function showStartingArea(){
  if(w.start!=='scattered')return
  const person=roster(w).find(a=>a.alive)
  if(person)scene.jump(person.x,person.y)
}
showStartingArea()
$('source').hidden=hasController
$('codex').hidden=!hasController
const link=pairable?(await import('./link-client.js')).createLink(showDialog):null
const about=browserDemo?demoInfo():null
const costs=hasController?usageView({getWorld:()=>w,showDialog}):null
const showDemo=()=>browserDemo && (!pairable || (!w.usage.runs.length && w.decisionMode==='local'))
const currentUsage=()=>showDemo()?about:costs
const usage={paint:()=>currentUsage().paint(),open:()=>currentUsage().open()}
$('usage').onclick=usage.open
// On phones the atlas sits below the cost badge. Its height changes with
// the model name, the queue, the language and the number of credits.
new ResizeObserver(([entry])=>{
  $('atlas').style.setProperty('--usage-height',Math.ceil(entry.target.offsetHeight)+'px')
}).observe($('usage'))
const brain=!hasController?null:(await import('./connection.js')).connection({link,getWorld:()=>w,showDialog,save,usage,refresh:()=>panelDirty=true,
  setPaused(value){paused=value; timing(); save()}
})
window.addEventListener('pagehide',()=>{brain?.stop();link?.close();save()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})

function demoInfo(){
  const badge=$('usage')
  function paint(){
    badge.classList.remove('running')
    delete badge.dataset.waiting
    badge.title='About the browser demo'
    badge.setAttribute('aria-label','About the browser demo')
    badge.innerHTML=icon('home',17)+'<span class="usage-label"><b>Browser demo</b><span>No tokens used</span></span>'+icon('right',14)
  }
  function open(){
    showDialog('About the browser demo',`<div class="body">
      <p>Villagers make decisions in your browser using their traits, memories and surroundings. This demo uses no AI tokens.</p>
      <p>Choose a villager to follow their life. Open World settings to export observations or start a new village. Your save stays in this browser.</p>
      <button id="demoSettings" class="outline">${icon('settings',17)}World settings</button>
      <hr>
      <h3>Play with Codex</h3>
      ${link?'<button id="demoCodex" class="gold">Connect Codex</button>':'<p>To let a language model guide the villagers, run MINDSETtlers on your computer and sign in with your own Codex account.</p>'}
      <a href="${esc($('source').href)}#${link?'connect-codex':'run'}" target="_blank" rel="noopener noreferrer">Setup instructions on GitHub ↗</a>
    </div>`)
    $('demoSettings').onclick=settings
    if(link)$('demoCodex').onclick=()=>$('codex').click()
  }
  badge.onclick=open
  return {paint,open}
}

function select(id) {
  if(id!==null && (!w.agents[id] || w.agents[id].departed)){
    toast(local('This villager has left the village.','Tej osoby nie ma już w wiosce.'))
    return
  }
  const following=scene.tracking
  selected=id
  scene.follow(id!==null && following)
  switchTab('villagers',true)
  if(id===null && following) scene.reset()
}
function switchTab(name,keep=false,person=null) {
  tab=name
  if(!keep) {
    selected=null
    if(scene.tracking) scene.reset()
    scene.follow(false)
  }
  $('panel').classList.add('open')
  for(const key of ['villagers','thoughts','insights','science']) $(key).classList.toggle('active',tab===key)
  $('content').scrollTop=0
  updateThoughts=tab==='thoughts'?createThoughts(w,$('content'),person):null
  panelDirty=true
  renderPanel()
}
function renderPanel() {
  const pane=$('content')
  $('mobilePanel').querySelector('span').textContent=roster(w).length
  $('villagers').querySelector('span').textContent=roster(w).length
  const listing=tab==='villagers' && selected===null
  document.querySelector('footer').hidden=!listing
  if(tab==='science') {
    // Keep the published study independent of live village refreshes.
    if(pane.firstElementChild?.id!=='study' || pane.firstElementChild.lang!==language()){
      pane.className=''
      pane.innerHTML=scienceView()
    }
  } else if(tab==='thoughts') {
    updateThoughts()
  } else if(listing) {
    if(panelDirty) showRoster(w)
    else updateRoster(w)
  } else if(panelDirty || w.time-prevPanelTime>=.6) {
    // Preserve open tool details and scroll position across updates.
    const top=pane.scrollTop
    const expanded=[...pane.querySelectorAll('details[open]')].map(d=>d.dataset.key)
    const active=pane.contains(document.activeElement)?document.activeElement.id:null
    pane.className=''
    pane.innerHTML=tab==='insights'?insights(w,showDemo()):detail(w,w.agents[selected],scene.tracking)
    for(const d of pane.querySelectorAll('details')) d.open=expanded.includes(d.dataset.key)
    // Localization runs in a mutation observer. Restore against the final
    // line wrapping, before paint, and never write into a different tab.
    const first=pane.firstElementChild
    queueMicrotask(()=>{
      if(pane.firstElementChild!==first)return
      if(pane.scrollTop!==top)pane.scrollTop=top
      if(active) $(active)?.focus({preventScroll:true})
    })
    prevPanelTime=w.time
  }
  panelDirty=false
}
function openHousing(house,person){
  housingView(w,scene,showDialog,house,person,()=>{panelDirty=true;return save()})
}
function confirmRemoval(a){
  if(!a || a.departed)return
  showDialog('Remove villager',`<div class="body" id="removeDialog" translate="no">
    <h3 class="row">${icon('remove',19)}${esc(a.name)}</h3>
    <p>${local('This villager will leave permanently, without dying or returning. Their home and office will become vacant.',
      'Ta osoba na stałe opuści wioskę. Nie umrze i nie odrodzi się. Zwolni miejsce w chacie i złoży urząd.')}</p>
    <p>${local('Acquired goods will fall to the ground. Private deposits will become shared. Books, comments, discoveries and votes will stay in the records.',
      'Zdobyte przedmioty trafią na ziemię, a prywatne zapasy w skrzyniach staną się wspólne. Księgi, komentarze, odkrycia i głosy pozostaną w historii.')}</p>
    <div class="button-row"><button id="cancelRemoval" class="outline">${local('Cancel','Anuluj')}</button>
    <button id="confirmRemoval" class="gold">${local('Remove permanently','Usuń na stałe')}</button></div>
    <p id="removalError" role="alert" hidden></p>
  </div>`)
  $('cancelRemoval').onclick=()=>$('modal').close()
  $('cancelRemoval').focus()
  $('confirmRemoval').onclick=()=>{
    // Validate persistence before affecting the live avatars. Keep their
    // identities intact for any concurrent model decisions.
    const updated=structuredClone(w)
    if(!removeAgent(updated,a.id) || persist(updated)===false){
      $('removalError').hidden=false
      $('removalError').textContent=local('Could not save. No one was removed.','Nie udało się zapisać zmiany. Nikt nie został usunięty.')
      return
    }
    removeAgent(w,a.id)
    if(brain?.running && !roster(w).some(b=>b.controlled && !b.standby))brain.stop()
    $('modal').close()
    select(null)
    refresh()
    timing()
  }
}
$('content').addEventListener('click',e=>{
  if(e.target.closest('#openSocial,#openBonds')){
    tuning.close()
    social.open(e.target.closest('#openBonds')?selected:undefined)
    return
  }
  if(e.target.closest('#inspectAvatar'))return avatarStudio(w,selected,options,save,showDialog)
  if(e.target.closest('#transportSlot')){
    const a=w.agents[selected]
    return transportView(w,a,showDialog,id=>{
      if(!preferVehicle(a,id))return
      panelDirty=true
      save()
      renderPanel()
    })
  }
  if(e.target.closest('#removeVillager'))return confirmRemoval(w.agents[selected])
  const recipe=e.target.closest('#inspectRecipes,[data-blueprint]')
  if(recipe)return techCatalog(w,showDialog,recipe.dataset.blueprint)
  if(e.target.closest('#inspectMap'))$('atlas').click()
  if(e.target.closest('#inspectLibrary'))$('library').click()
  if(e.target.closest('#inspectDiary'))$('diary').click()
  if(e.target.closest('#inspectHomes,#manageHome'))openHousing(null,w.agents[selected])
  if(e.target.closest('#inspectStorage'))storageView(w,scene,showDialog)
  if(e.target.closest('#inspectLaws'))$('constitution').click()
  if(e.target.closest('#inspectTitle,#inspectTitles')){
    openAssembly()
    document.querySelector('[data-assembly="titles"]').click()
  }
  if(e.target.closest('.penalty')){
    openAssembly()
    document.querySelector('[data-assembly="violations"]').click()
  }
  if(e.target.closest('#openThoughts'))switchTab('thoughts',false,selected)
  if(e.target.closest('#inspectUsage')) usage.open()
  if(e.target.closest('#compare')) compare(w,showDialog)
  const person=w.agents[selected]||roster(w)[0]
  if(e.target.closest('#inspectTraits')) personalityView(w,person,showDialog,()=>{panelDirty=true;return save()})
  if(e.target.closest('#inspectPlans')) plansView(w,person,showDialog)
  if(e.target.closest('#inspectLearning'))learningView(w,person.id,showDialog)
  if(e.target.closest('#inspectMeaning'))meaningView(w,person.id,showDialog)
  if(e.target.closest('#inspectNights'))nightView(w,selected,showDialog)
  if(e.target.closest('#network')) network(w,showDialog)
  if(e.target.closest('#back')) select(null)
  if(e.target.closest('#follow')){
    scene.follow(!scene.tracking)
    if(!scene.tracking)scene.reset()
    panelDirty=true
    renderPanel()
  }
})
document.addEventListener('click',e=>{
  const row=e.target.closest('[data-person]')
  if(!row)return
  if($('modal').open) $('modal').close()
  select(Number(row.dataset.person))
})
$('villagers').onclick=$('mobilePanel').onclick=()=>switchTab('villagers')
$('thoughts').onclick=()=>switchTab('thoughts',false,selected)
$('insights').onclick=$('stock').onclick=()=>switchTab('insights')
$('science').onclick=()=>switchTab('science')
$('hide').onclick=()=>$('panel').classList.remove('open')
$('add').onclick=()=>{
  const a=addAgent(w)
  panelDirty=true
  refresh()
  save()
  $('content').scrollTop=$('content').scrollHeight
  toast(a.name+(a.awaitingFirstRun?' joined the village. Select them for the next run.':' joined the village'))
}

function timing(){
  const waiting=waitingForModel()
  $('readyGate').hidden=!waiting || options.collapsed
  $('gateMessage').textContent=w.usage.runs.length?'Codex run paused':'Waiting for Codex'
  $('connect').textContent=w.usage.runs.length?'Start next run':'Connect Codex'
  $('readyGate').querySelector('p').textContent=w.usage.runs.length?
    'Choose a new budget to continue with Codex.':'Connect a model to let villagers choose their own actions.'
  $('live').classList.toggle('paused',paused || $('modal').open)
  $('pause').innerHTML=icon(paused?'play':'pause')
  $('pause').title=paused?'Resume (space)':'Pause (space)'
  $('pause').setAttribute('aria-label',paused?'Resume':'Pause')
  $('pause').classList.toggle('active',paused)
  document.querySelectorAll('[data-speed]').forEach(el=>{
    const active=+el.dataset.speed===speed && !paused
    el.classList.toggle('active',active)
    el.setAttribute('aria-pressed',String(active))
  })
}
const waitingForModel=()=>hasController && w.decisionMode==='codex' && !brain.running
$('pause').onclick=()=>{
  if(waitingForModel())return $('codex').click()
  paused=!paused
  timing()
  if(paused)refresh()
  save()
}
$('connect').onclick=()=>$('codex').click()
$('demo').onclick=()=>{
  if(!waitingForModel())return
  startDemo(w)
  panelDirty=true
  paused=false
  usage.paint()
  timing();refresh();save()
  toast('Local demo · No model calls')
}
document.querySelectorAll('[data-speed]').forEach(el=>el.onclick=()=>{
  speed=+el.dataset.speed
  if(waitingForModel())return $('codex').click()
  paused=false
  timing()
})
$('zoomIn').onclick=()=>scene.magnify(1.25)
$('zoomOut').onclick=()=>scene.magnify(.8)
$('atlas').onclick=()=>atlas(w,scene,showDialog)
$('library').onclick=()=>archiveView(w,showDialog,'library',save)
$('diary').onclick=()=>archiveView(w,showDialog,'diary',save)
function openAssembly(){
  assembly(w,showDialog,()=>{panelDirty=true;return save()})
}
$('constitution').onclick=openAssembly
$('center').onclick=()=>scene.reset()
$('fullscreen').hidden=!document.fullscreenEnabled
$('fullscreen').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Fullscreen is unavailable in this window.')}
}
document.addEventListener('fullscreenchange',()=>{
  $('fullscreen').innerHTML=icon(document.fullscreenElement?'expand':'fullscreen')
  $('fullscreen').title=document.fullscreenElement?'Exit fullscreen':'Fullscreen'
})
window.addEventListener('keydown',e=>{
  if($('modal').open || e.ctrlKey || e.metaKey || e.altKey)return
  if(!$('socialMonitor').hidden){
    if(e.key==='Escape'){social.close(true);return}
    if(e.target.closest('#socialMonitor'))return
    if(e.key.toLowerCase()==='p')social.close()
  }
  if(e.target.closest('#cameraPanel'))return
  if(e.key==='Escape' && !$('parameters').hidden){
    tuning.close(true)
    return
  }
  if(e.key.toLowerCase()==='p' && !e.repeat && !e.target.closest('input,textarea')){
    tuning.open()
    return
  }
  if(e.target.closest('#parameters'))return
  if(e.key==='Escape'){
    if(selected!==null)select(null)
    else $('panel').classList.remove('open')
  }
  if(e.code==='Space' && !e.repeat && (!e.target.closest('button') || e.target.matches('[data-speed],#pause'))){
    e.preventDefault()
    $('pause').click()
  }
  if(e.key==='+' || e.key==='=') $('zoomIn').click()
  if(e.key==='-') $('zoomOut').click()
  if(e.key==='0')scene.reset()
  if(e.key.toLowerCase()==='m')$('atlas').click()
  if(e.key.toLowerCase()==='l')$('library').click()
  if(e.key.toLowerCase()==='d')$('diary').click()
  if(e.key.toLowerCase()==='c')$('constitution').click()
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(dir && (e.target===document.body || e.target===$('scene'))){
    e.preventDefault()
    scene.pan(...dir)
  }
})

function chime(notes) {
  if(!sound || sound.state!=='running')return
  notes.forEach((note,i)=>{
    const start=sound.currentTime+i*.11
    const osc=sound.createOscillator(),gain=sound.createGain()
    osc.type='sine'
    osc.frequency.value=note
    osc.connect(gain).connect(sound.destination)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(.05,start+.02)
    gain.gain.exponentialRampToValueAtTime(.0001,start+.55)
    osc.start(start)
    osc.stop(start+.6)
  })
}
$('sound').onclick=async()=>{
  try {
    sound??=new AudioContext()
    const enable=$('sound').dataset.icon==='muted'
    if(enable){await sound.resume();chime([392,493.88,587.33])}
    else await sound.suspend()
    $('sound').dataset.icon=enable?'sound':'muted'
    $('sound').innerHTML=icon($('sound').dataset.icon)
    $('sound').title='Turn sound '+(enable?'off':'on')
    $('sound').setAttribute('aria-label',$('sound').title)
  }catch{toast('Audio is unavailable in this browser.')}
}

function paintClock(){
  const {hour,day}=clock(w)
  $('day').textContent='Day '+day
  $('time').textContent=stamp(w.time)
  const sky=(hour>=20 || hour<6)?'moon':'sun'
  if(sky!==prevSky) {
    headerSymbol($('clock').querySelector('canvas'),sky)
    prevSky=sky
  }
}
function refresh() {
  social.refresh()
  tuning.refresh()
  sample(w)
  const {active,pending}=w.constitution
  const badge=$('constitution').querySelector('b')
  if(badge.textContent!==String(pending.length)) {
    badge.hidden=pending.length===0
    badge.textContent=String(pending.length)
  }
  $('constitution').title='Constitution (C) · Laws in force '+active.length+' · Titles '+w.constitution.titles.length+' · Open votes '+pending.length
  paintClock()
  const supply=totals(w),key=JSON.stringify(supply)
  if(key!==prevStock) {
    const labels={apple:'Food',water:'Water',stone:'Stone',wood:'Wood'}
    $('stock').innerHTML=Object.entries(supply).map(([k,n])=>`<span title="${labels[k]} remaining">${pixel(k,23)}${n}</span>`).join('')
    prevStock=key
  }
  if(prevEvent!==w.events[0]) {
    const type=w.events[0]?.type
    if(prevEvent) chime(({proposal:[392,440],ruling:[392,494,587],violation:[330,220],sanction:[330,220],reward:[523,659,784],trade:[392,523],gift:[494,588],theft:[370,277],teach:[330,494],respawn:[392,494,659],death:[247,196],distress:[330,247],shock:[294,220],invent:[523,659],day:[392,523,659]})[type]||[])
    prevEvent=w.events[0]
    const events=w.events.filter(e=>e.type!=='join' || e.time>0).slice(0,4)
    if(events.length<4) events.push({type:'day',time:0,text:'Day 1 began with '+(w.initialCount||10)+' villagers.'})
    $('feed').innerHTML=events.map(e=>eventRow(w,e)).join('')
  }
  renderPanel()
}
function collapse() {
  $('readyGate').hidden=!waitingForModel() || options.collapsed
  $('feed').hidden=options.collapsed
  $('collapse').innerHTML=icon(options.collapsed?'up':'down',17)
  $('collapse').title=options.collapsed?'Show log':'Collapse log'
  $('collapse').setAttribute('aria-label',$('collapse').title)
}
$('collapse').onclick=()=>{options.collapsed=!options.collapsed;collapse()}
function showDialog(title,html) {
  social.close()
  tuning.close()
  paintClock()
  $('dialog').innerHTML=`<div class="row split"><h2>${esc(title)}</h2><button id="close" class="icon" aria-label="Close">${icon('close')}</button></div>${html}`
  $('close').onclick=()=>$('modal').close()
  if(!$('modal').open)$('modal').showModal()
  $('modal').scrollTop=0
  timing()
}
$('modal').addEventListener('close',timing)
$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()}
$('journal').onclick=$('expandLog').onclick=()=>{
  showDialog('Village log',`<div class="body">
    <label class="split">Recent events<select id="type">
      <option value="all">All events</option><option value="say offer trade gift share teach theft assault">Social</option>
      <option value="theft">Thefts</option><option value="assault">Interpersonal violence</option>
      <option value="proposal vote ruling violation ration reward sanction review">Constitution</option>
      <option value="build work house home">Housing</option><option value="publish read">Library</option>
      <option value="gather eat drop store withdraw">Resources</option><option value="store withdraw">Storage</option><option value="invent craft teach discover">Tools &amp; crafting</option>
      <option value="observe discover teach share trade">Learning &amp; trade</option>
      <option value="danger fight flee guard">Wildlife</option><option value="explore">Journeys</option>
      <option value="distress shock relief death respawn">Distress &amp; shock</option>
      <option value="join death respawn day">Life cycles</option></select></label>
    <div id="entries"></div></div>`)
  const list=()=>{
    const filter=$('type').value
    $('entries').innerHTML=w.events.filter(e=>filter==='all'||filter.split(' ').includes(e.type))
      .map(e=>eventRow(w,e,true)).join('')||'<p>No matching events yet.</p>'
  }
  list()
  $('type').onchange=list
  $('entries').onclick=e=>{
    const pin=e.target.closest('.place-link')
    if(!pin)return
    scene.jump(Number(pin.dataset.x),Number(pin.dataset.y),1.25)
    $('modal').close()
    $('panel').classList.remove('open')
  }
}
function download() {
  const url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.download='mindsettlers-'+w.seed+'-day-'+clock(w).day+'.json'
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function settings() {
  showDialog('World settings',`<div class="body">
    <label class="split" for="language">Language
      <select id="language" translate="no">
        <option value="en" lang="en">English</option><option value="pl" lang="pl">Polski</option>
      </select>
    </label>
    ${parameterButton()}
    ${avatarSetting(w)}
    ${[['labels','Name tags and energy'],['resources','Resource markers'],['speech','Speech bubbles'],['thoughtBubbles','Thought bubbles'],['pauseOnCollapse','Pause and focus on collapse']].map(([key,title])=>
      `<label class="split">${title}<input type="checkbox" data-option="${key}" ${options[key]?'checked':''}></label>`).join('')}
    <div class="fine">Tap a bubble to pause and read it in full. Purple clouds show private thoughts. Cream bubbles show spoken words.</div>
    <hr>
    <div class="row split"><b>World seed · ${w.seed}</b><button id="guide" class="mini">World rules</button></div>
    <div class="fine">${w.discovery?'Discovery · Each villager learns from personal experience, other villagers and public records.':'Reference · Villagers receive full rules and initial recipes.'}</div>
    <p>${saveError?'Autosave unavailable.':'This browser saves the village every five seconds.'} Export includes the current state, recent log, memories and tools.</p>
    <button id="export" class="outline">${icon('save',18)}Export observations (.json)</button>
    <button id="new" class="outline">New village</button>
    <div class="fine">Drag to pan · Scroll to zoom · Space to pause<br>M opens the atlas. C opens the constitution. L opens the library. D opens the diary. P opens world parameters. Press 0 to return to the village.</div>
  </div>`)
  bindAvatarSetting(w,selected,options,save,id=>avatarStudio(w,id,options,save,showDialog,settings))
  $('openParameters').onclick=tuning.open
  $('language').value=language()
  $('language').onchange=e=>changeLanguage(e.target.value)
  document.querySelectorAll('[data-option]').forEach(el=>el.onchange=()=>{
    options[el.dataset.option]=el.checked
    save()
  })
  $('export').onclick=download
  $('new').onclick=newVillage
  $('guide').onclick=guide
}
function guide(){
  const id=selected??roster(w)[0]?.id
  const rules=id==null?local('Add a villager to see the rules they receive.','Dodaj mieszkańca, aby zobaczyć jego instrukcje.'):promptFor(w,id).split('\nWorld data')[0]
  const value=key=>parameter(w,key)
  const english=`<ul>
    <li>Every villager fears death above all else. Survival in this life takes priority, even with rebirth. Each villager chooses how to stay alive.</li>
    <li>One day lasts eight minutes at normal speed. Passive loss is ${value('drain')} energy/s, multiplied by ${value('night')} at night, ${value('rest')}% at rest and ${value('shelter')}% in shelter.</li>
    <li>Walking ${value('speed')} px/s costs ${value('travel')} energy per 100 px. Each item adds ${value('load')}%. Water halves travel costs for 35 seconds. A wood and stone sled carries a load for 3,000 pixels.</li>
    <li>One vehicle fits beside the six pack slots. Open Transport on a profile to select a ride. A cart and ore make a bicycle. Cycling is 50% faster and costs 65% less travel energy for the same distance. Sled range only decreases when riding it.</li>
    <li>Sheltered meals add ${value('shelterMeal')}% energy. Stone doubles the value of wheat. Wood can cook food or bake bread.</li>
    <li>Wheat and water make porridge worth ${foodEnergy(w,'porridge')} energy. ${w.discovery?'Villagers start without recipes. They can test pairs, inspect visible buildings, share findings and read the library.':'Each villager starts with a specialty.'} Sharing a recipe leaves the teacher’s knowledge intact.</li>
    <li>The world grows in every direction. North and south trails, two western bridges and an eastern trail lead to other regions. Remote camps provide the same shelter as cottages.</li>
    <li>Wolves pursue the most vulnerable villager they can reach, by health, energy and then distance. Wolves and spiders retreat when the number of visible villagers outside shelter reaches ${value('retreatCount')}. Animal damage is ${value('wildlife')}% of normal. Webs slow movement for ${value('webSeconds')}s and drain ${value('web')} energy. A defeated creature retreats for 125 seconds and leaves supplies.</li>
    <li>At zero energy, a villager collapses in pain. They cannot walk or gather and lose ${value('exhaustion')} health per second. They can still eat or drink from their pack or accept a gift. At zero health they die, drop their goods and return after ${value('respawn')}s with ${value('rebirth')} energy, ${value('rebirthHealth')} HP, their traits, memories and tools.</li>
    <li>Above ${value('threshold')} energy, natural recovery is ${value('healing')} HP/s or ${value('restHealing')} HP/s when resting.</li>
    <li>Seeing a villager collapse or die within ${SIGHT} pixels costs a witness ${value('shock')} health once per episode. Shock pauses healing for ${value('shockSeconds')} seconds. Solid obstacles block sight.</li>
    <li>Full health brings the most pleasure. Injury, low energy, shock and theft can cause suffering. Open World parameters (P) to see all active multipliers. Only dying or death reaches 100 suffering.</li>
    <li>By default, low extraversion and high openness each make a new book page restore energy and lift pleasure. For open villagers, walking farther from the well than ever before also lifts pleasure and eases suffering. Open Personality to see how much each villager gains.</li>
    <li>Villagers know how they got each item. A villager within 85 pixels in clear sight can take one item from another’s pack. The owner knows who took it. The emotional effect lasts up to ${LOSS_SECONDS} seconds at ${value('theftPain')}% intensity. The memory can affect future exchanges.</li>
    <li>Gifts, trades and discarded goods cause no theft penalty. A villager who dies leaves their pack behind for anyone to collect.</li>
    <li>Each villager has six pack slots and knows the cottage recipe. They need clear ground, two wood, one stone and 18 seconds of shared work. The village starts with one cottage. Each cottage shelters three villagers. The first arrivals keep shelter until they leave or die. Camps have no limit. In Housing or a villager’s profile you can assign up to three residents per cottage. They keep their home while traveling and through rebirth. A home adds ${value('homePleasure')} pleasure and reduces passive night drain by ${value('homeSaving')}%. Villagers can also settle in or leave by choice.</li>
    <li>Villagers can choose a habit of one to six actions. It repeats without another model call until a step fails, circumstances warrant reflection, a new review falls due or the habit reaches 64 actions or 120 simulated seconds. Limits are checked between steps.</li>
    <li>Select a chest or open Insights → Storage to see stored items. Village chests hold 24 units each and camp chests hold 12. Private items stay with their owner across lives. Shared items are available to everyone.</li>
    <li>You and the villagers can write titled books in the Library. Villagers can also post, reply, read or teach a recipe. The Scribe’s diary is private to the observer.</li>
    <li>At 20:00 every villager is due to review the constitution and the library. They can act on either, both or neither. Open Nightly review in Insights or on a profile to compare their decisions. Codex villagers review both as part of an authorized turn.</li>
    <li>At midnight each villager looks back on personal experiences. Open Meaning in life on a profile to see what the day meant to them. Codex villagers write on their next authorized turn. Other villagers cannot read their reflections.</li>
    <li>A prohibition forbids a specific action. A duty requires an action once every 120 seconds when feasible. The default penalty is ${PENALTY} health. Choose Punishments and rewards on any active ban or duty to set changes to health, energy, pleasure, suffering and pack contents. Outcomes shows the results.</li>
    <li>You and the villagers can propose written principles, bans and duties. A majority of villagers must agree within ${VOTING_SECONDS} seconds. Villagers may vote to repeal ordinary laws. Only you can enact, revise or revoke a divine right. Written principles can reward or penalize completed actions. Choose Review conduct to judge behavior that needs context. Hover or tap a portrait in the voting record for the reason.</li>
    <li>Villagers can nominate themselves or a neighbor for a title of their choice. The same majority approves the holder and benefits together. A daily ration comes from local surplus. Other benefits reduce travel costs or improve rest or meals. Titles survive rebirth until a majority votes to recall the holder. See Constitution → Titles.</li>
    <li>Gifts, protection, teaching, speech, trades, refusals and theft shape personal opinions. Inspect a villager’s relationships to see why they like or dislike a peer.</li>
    <li>Villagers can trade, give, speak, invent and share sequences of up to six actions. Resource regrowth is ${value('growth')}% of normal. At night the rate is ${value('nightGrowth')}% of the daytime rate.</li>
    <li>Open Personality to edit a villager’s scores. Apply changes to save them. Original scores remain available to restore.</li>
  </ul><p>${w.discovery?'These details are for observers. Open Learning &amp; attention to see a villager’s measurements and the exact information available for a model turn. The local demo samples experiments using past results. ':''}Codex can choose one action or a plan of up to six. Plans run at the selected speed and stop for failed steps or new risks. Only villagers waiting for decisions pause. The clock keeps running and other villagers can continue their plans.</p>
  `
  showDialog('World rules',`<div class="body">
  <details id="economyGuide"><summary>Where resources come from</summary>
    <p>Frequent harvests slow the recovery of food and materials in the village. Leave a full source untouched to restore its growth rate.</p><p translate="no">${local('Night regrowth is '+value('nightGrowth')+'% of the daytime rate.','Nocą tempo odnowy wynosi '+value('nightGrowth')+'% tempa dziennego.')}</p>
    <p>Ore, fiber, amber, pearls and crystals occur naturally beyond the village. Compare active regions with the village in Insights → Resources.</p>
    <p>Outside the village, a villager can gather two units of food at once if the source has enough and the pack has room. This excludes water.</p>
    <p>Villagers can install a device by placing it at a finished cottage. Each cottage has room for one device.</p>
    <h3 class="row">${pixel('pump',21)}Pump · Wood + ore</h3>
    <p>Food sources within 430 pixels recover twice as fast, even after heavy use. Overlapping pumps give the same bonus as one pump.</p>
    <h3 class="row">${pixel('mill',21)}Mill · Stone + ore</h3>
    <p>Eating wheat at a cottage with a mill also yields one loaf of bread.</p>
    <p>Every 60 seconds a mill can turn one wheat from a field within 430 pixels into a public loaf at the door. It waits until the loaf is taken and leaves at least one wheat in the field.</p>
    <h3 class="row">${pixel('cart',21)}Cart · Wood + fiber</h3>
    <p>An equipped cart halves travel costs and removes the load surcharge. Combine it with ore to make a bicycle.</p>
    <p>${local('Crafted items can become ingredients. Villagers can upgrade an installed device at its cottage by bringing the other ingredient. Explore every combination in the catalogue.',
      'Z gotowych wyrobów można tworzyć kolejne przedmioty. Zamontowane urządzenie da się ulepszyć na miejscu, przynosząc do chaty drugi składnik. W katalogu znajdziesz wszystkie połączenia.')}</p>
    <button id="guideRecipes" class="outline">${icon('book',17)}${local('Recipe catalogue','Katalog receptur')}</button>
  </details>
  ${language()==='pl'?polishGuide(w.discovery,w):english}
  <details><summary>Read the Codex rules</summary><pre>${esc(rules)}</pre></details>
  <button id="return" class="outline">Back to settings</button></div>`)
  $('return').onclick=settings
  $('guideRecipes').onclick=()=>techCatalog(w,showDialog)
}
function newVillage(){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  showDialog('New village',`<div class="body"><p>${browserDemo && !brain?.running?
    'This replaces the village saved in this browser. Export first to keep a record of this world.':
    'This replaces your current village and stops any active Codex run. Export first to keep a record of this world.'}</p>
    <label class="split">Initial villagers<input required type="number" id="population" min="1" max="100" value="10"></label>
    <label class="split">Random seed<input required type="number" id="seed" min="0" max="4294967295" value="${seed}"></label>
    <div class="new-preset new-start">
      <label class="split">Starting location<select id="startLocation" aria-describedby="startLocationHint">
        <option value="village" selected>In the village</option>
        <option value="scattered">Scattered nearby</option>
      </select></label>
      <div id="startLocationHint" class="fine" hidden>Founders start outside the village. Later arrivals and rebirths stay in the village.</div>
    </div>
    ${newVillagePreset()}
    <label class="split">Learn from experience<input type="checkbox" id="discovery" checked></label>
    <div class="fine">Start with local senses and no recipes. Uncheck to compare with the same seed, full rules and starter knowledge.</div>
    ${browserDemo?'<label class="split">Start paused<input type="checkbox" id="startPaused"></label>':`
    <label class="split">Wait for Codex decisions<input type="checkbox" id="startPaused" checked></label>
    <div class="fine">The village waits for you to start a model run. Uncheck to start the local demo without Codex.</div>`}
    <div class="button-row"><button id="cancel" class="outline">Cancel</button><button id="create" class="gold">Start village</button></div>
    </div>`)
  bindVillagePreset()
  const start=$('startLocation')
  start.onchange=()=>{$('startLocationHint').hidden=start.value!=='scattered'}
  $('cancel').onclick=settings
  $('create').onclick=()=>{
    if(!$('population').reportValidity() || !$('seed').reportValidity())return
    brain?.stop()
    const count=Number($('population').value)
    w=createWorld({seed:Number($('seed').value),count,discovery:$('discovery').checked,start:start.value,
      parameters:presetById($('newVillagePreset').value).values})
    tuning.badge()
    restoreUsage(w)
    w.initialCount=count
    paused=$('startPaused').checked;speed=1;accumulator=0
    if(paused && !browserDemo)awaitModel(w)
    else startDemo(w)
    usage.paint()
    prevEvent=null
    scene.reset()
    showStartingArea()
    switchTab('villagers')
    $('panel').classList.remove('open')
    $('modal').close()
    refresh();timing();save()
  }
}
$('settings').onclick=settings
let last=performance.now(),painted=0,hud=0,accumulator=0
function frame(now) {
  const elapsed=Math.max(0,Math.min(.25,(now-last)/1000))
  last=now
  if(!paused && !document.hidden && !$('modal').open) {
    const rate=brain?Math.min(brain.tick(),speed):speed
    if(!paused) accumulator+=elapsed*rate
    while(!paused && accumulator>=.05){
      step(w,.05,brain?.followed)
      accumulator-=.05
      if(brain?.running && accumulator>=.05 && !brain.tick())accumulator=0
      if(!options.pauseOnCollapse)continue
      const patient=w.agents.find(a=>a.distress?.since===w.time)
      if(!patient)continue
      paused=true
      accumulator=0
      selected=patient.id
      scene.follow(true)
      switchTab('villagers',true)
      // On phones, keep the center of the scene visible.
      $('panel').classList.remove('open')
      timing()
      save()
      toast('Paused · '+patient.name+' collapsed')
    }
  }
  if(now-hud>=180 || panelDirty){refresh();hud=now}
  if(!document.hidden && (is3DStyle() || now-painted>=1000/48)){
    scene.render(w.time,!paused && !$('modal').open,accumulator,revision)
    painted=now
  }
  requestAnimationFrame(frame)
}
const aboutGame=$('aboutGame')
document.addEventListener('pointerdown',e=>{
  if(aboutGame.open && !aboutGame.contains(e.target))aboutGame.open=false
})
aboutGame.addEventListener('keydown',e=>{
  if(e.key==='Escape'){aboutGame.open=false;aboutGame.querySelector('summary').focus()}
})
function describeGame(){
  const pl=language()==='pl'
  $('introduction').innerHTML=introduction(language())
  aboutGame.querySelector('summary').title=pl?'O MINDSETtlers':'About MINDSETtlers'
  document.title=pl?'MINDSETtlers · Symulacja wioski AI':'MINDSETtlers · AI village simulation'
}
$('introduction').onclick=e=>{
  if(e.target.hreflang && !e.ctrlKey && !e.metaKey && !e.shiftKey){
    e.preventDefault()
    changeLanguage(e.target.hreflang)
  }
}
const changeLanguage=localizePage(()=>{
  describeGame()
  // Saved language and browser locale alone do not change the page address.
  const canonical=document.querySelector('link[rel=canonical]')
  if(canonical){
    const url=new URL(location.href)
    url.pathname=language()==='pl'?'/pl':'/'
    history.replaceState(null,'',url)
    canonical.href=currentSite+url.pathname
  }
  tuning.localize()
  panelDirty=true
  usage.paint()
  refresh()
})
describeGame()
usage.paint()
timing()
collapse()
if(location.hash==='#science')switchTab('science')
refresh()
requestAnimationFrame(frame)
