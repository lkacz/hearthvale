import {$,icon,toast,refreshArtwork} from './ui.js'
import {worldStyle,setAvatarStyle,is3DStyle} from './appearance.js'
import {isoViews} from './isometric3d.js'
import {language} from './language.js'

const local=(en,pl)=>language()==='pl'?pl:en
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const rad=Math.PI/180
const defaults={yaw:-18*rad,pitch:40}
const tiers=['eco','high','ultra']
const weather=['dry','rain','snow']

// Camera and capture are observer state. The map remains the only pointer
// surface, so 2D and 3D share selection, thoughts, tooltips and shortcuts.
export function orbitControls(options,save,move,home){
  const button=$('lens'),panel=$('cameraPanel'),map=$('map')
  const view={...defaults,iso:false,auto:false,cinema:false,quality:tiers.includes(options.quality3d)?options.quality3d:'auto',
    weather:Math.max(0,weather.indexOf(options.weather3d)),blur:!!options.blur3d,capture:false}
  let engine,loading=false,stamp=0,frames=0,locale,active=false
  const status=document.createElement('span')
  status.id='read3d'
  status.className='glass'
  status.hidden=true
  status.translate=false
  status.setAttribute('role','status')
  const exit=document.createElement('button')
  exit.id='exitCinema'
  exit.className='glass'
  exit.translate=false
  exit.hidden=true
  map.append(status,exit)
  function close(){
    button.setAttribute('aria-expanded','false')
    if(panel.contains(document.activeElement))$('scene').focus({preventScroll:true})
    panel.hidden=true
  }
  function cinema(on){
    close()
    document.documentElement.classList.toggle('cinema',on)
    exit.hidden=!on
    view.cinema=on
    if(on)$('scene').focus({preventScroll:true})
  }
  exit.onclick=()=>cinema(false)
  let north={...defaults},layout=options.isoLayout==='classic'?'classic':'map'
  function preset(name){
    const changed=layout!==name
    layout=name
    Object.assign(view,isoViews[name])
    if(changed){options.isoLayout=name;save()}
    sync()
  }
  function reset(){
    view.auto=false
    if(view.iso && active)preset('map')
    else Object.assign(view,defaults)
  }
  function snap(){
    if(!view.iso)return
    const zero=isoViews[layout].yaw,step=Math.PI/2
    view.yaw=zero+Math.round((view.yaw-zero)/step)*step
  }
  function quarter(direction){
    view.yaw+=direction*Math.PI/2
    snap()
  }
  function mapControls(){
    return `<div class="lens-section">
        <div class="lens-options">
          <button id="lensMap">${local('Map layout','Układ mapy')}</button>
          <button id="lensClassic">${local('Classic isometric','Klasyczna izometria')}</button>
        </div>
        <p class="fine" id="projectionNote"></p>
        <div class="lens-options">
          <button id="lensLeft">${icon('back',15)}${local('Left','W lewo')}</button>
          <button id="lensRight">${local('Right','W prawo')}${icon('right',15)}</button>
        </div>
        <div class="row split fine">
          <span>${local('Orbit','Obrót')} <output id="bearing"></output></span>
          <span>${local('Elevation','Kąt kamery')} <output id="elevation"></output></span>
        </div>
      </div>`
  }
  function applyQuality(){
    const eco=view.quality==='eco'
    for(const b of panel.querySelectorAll('[data-tier]'))b.setAttribute('aria-pressed',String(b.dataset.tier===view.quality))
    $('qualityNote').textContent=eco?local('Reduced resolution, simple water and lighter shadows.','Niższa rozdzielczość, uproszczona woda i cienie.'):
      view.quality==='ultra' && view.iso?local('4K shadows, detailed reflections, ambient occlusion, ground mist and bloom.','Cienie 4K, szczegółowe odbicia, okluzja otoczenia, niska mgła i poświata.'):
      view.quality==='ultra'?local('4K shadow map, high-resolution reflections, ambient occlusion, bloom and light shafts.','Cienie 4K, szczegółowe odbicia, okluzja otoczenia, poświata i promienie światła.'):
      local('Reflections, soft shadows, ambient occlusion and bloom.','Odbicia, miękkie cienie, okluzja otoczenia i poświata.')
  }
  function translate(){
    locale=language()
    status.textContent=local('Preparing the 3D landscape…','Przygotowywanie świata 3D…')
    exit.innerHTML=icon('close',16)+local('Show controls','Pokaż interfejs')
    button.setAttribute('aria-label',button.title=local('3D camera and graphics','Kamera i grafika 3D'))
    const help=view.iso?local('Drag to pan. Scroll or pinch to zoom. Q / E turn the map by 90°. Press 0 to return to the village.',
      'Przeciągaj mapę. Przybliżaj kółkiem myszy lub dwoma palcami. Q / E obracają mapę o 90°. Klawisz 0 przywraca widok wioski.'):
      local('Right-drag or Shift + drag to orbit. Use two fingers to turn, tilt and zoom. Q / E rotate. Press H to bring controls back.',
        'Obracaj prawym przyciskiem, z Shift lub klawiszami Q / E. Na ekranie dotykowym użyj dwóch palców do obrotu, pochylenia i zbliżenia. H przywraca panel.')
    panel.innerHTML=`<div class="lens-title">${view.iso?local('Isometric camera','Kamera izometryczna'):local('3D camera','Kamera 3D')}<small id="lensFPS"></small>
      <button class="icon" id="hideLens" aria-label="${local('Close','Zamknij')}">${icon('close',17)}</button></div>
      <div class="lens-options">
        <button id="lensHome">${local('Village','Wioska')}</button>
        <button id="lensNear">${local('Close-up','Zbliżenie')}</button>
        <button id="lensAbove" ${view.iso?'hidden':''}>${local('Overhead','Z góry')}</button>
      </div>
      ${view.iso?mapControls():`<div class="lens-section">
        <label for="lensPitch">${local('Elevation','Kąt kamery')}<output id="elevation"></output></label>
        <input type="range" id="lensPitch" min="2" max="86" step="1">
        <label for="lensYaw">${local('Orbit','Obrót')}<output id="bearing"></output></label>
        <input type="range" id="lensYaw" min="-180" max="180" step="1">
      </div>`}
      <div class="lens-section">
        <span class="quality-label">${local('Graphics quality','Jakość grafiki')}</span>
        <div class="lens-options">${tiers.map((k,i)=>`<button data-tier="${k}">${['Eco',local('High','Wysoka'),'Ultra'][i]}</button>`).join('')}</div>
        <p class="fine" id="qualityNote"></p>
      </div>
      <div class="lens-section">
        <span class="quality-label">${local('Weather · visual only','Pogoda · tylko efekt wizualny')}</span>
        <div class="lens-options">${weather.map((key,i)=>`<button data-weather="${key}" aria-pressed="${view.weather===i}">${[local('Clear','Pogodnie'),local('Rain','Deszcz'),local('Snow','Śnieg')][i]}</button>`).join('')}</div>
      </div>
      <label>${local('Depth of field','Głębia ostrości')}<input type="checkbox" id="lensBlur"></label>
      <label ${view.iso?'hidden':''}>${local('Slow orbit','Powolny obrót')}<input type="checkbox" id="lensAuto"></label>
      <div class="actions">
        <button id="lensHide" class="outline">${local('Hide UI · H','Ukryj panel · H')}</button>
        <button id="lensSave" class="gold">${local('Save photo','Zapisz zdjęcie')}</button>
      </div>
      <p class="fine">${help}</p>`
    $('hideLens').onclick=close
    $('lensHome').onclick=home
    if(view.iso){
      $('lensMap').onclick=()=>preset('map')
      $('lensClassic').onclick=()=>preset('classic')
      $('lensLeft').onclick=()=>quarter(-1)
      $('lensRight').onclick=()=>quarter(1)
      $('lensNear').onclick=()=>move(2.35)
    }else{
      $('lensNear').onclick=()=>{Object.assign(view,{pitch:22,auto:false});move(3.2)}
      $('lensAbove').onclick=()=>{Object.assign(view,{pitch:82,yaw:0,auto:false});move(.84)}
      $('lensPitch').oninput=e=>{view.pitch=+e.target.value}
      $('lensYaw').oninput=e=>{view.auto=false;view.yaw=+e.target.value*rad}
      $('lensAuto').onchange=e=>{view.auto=e.target.checked}
    }
    $('lensBlur').checked=view.blur
    $('lensBlur').onchange=e=>{options[view.iso?'blurIso':'blur3d']=view.blur=e.target.checked;save()}
    $('lensHide').onclick=()=>cinema(true)
    $('lensSave').onclick=()=>{view.capture=true}
    for(const b of panel.querySelectorAll('[data-weather]'))b.onclick=()=>{
      options.weather3d=b.dataset.weather
      view.weather=weather.indexOf(options.weather3d)
      for(const choice of b.parentNode.children)choice.setAttribute('aria-pressed',String(choice===b))
      save()
    }
    for(const b of panel.querySelectorAll('[data-tier]'))b.onclick=()=>{
      options.quality3d=view.quality=b.dataset.tier
      applyQuality()
      save()
    }
    applyQuality()
  }
  button.onclick=()=>{
    if(!panel.hidden)return close()
    if(!$('parameters').hidden)$('closeParameters')?.click()
    translate()
    panel.hidden=false
    button.setAttribute('aria-expanded','true')
    sync()
  }
  document.addEventListener('pointerdown',e=>{
    if(!panel.hidden && !panel.contains(e.target) && !button.contains(e.target) && e.target!==$('scene'))close()
  })
  window.addEventListener('keydown',e=>{
    if(!active || $('modal').open || e.ctrlKey || e.metaKey || e.altKey)return
    if(!panel.contains(e.target) && e.target.closest('input,textarea'))return
    const key=e.key.toLowerCase()
    if(key==='p' && !e.repeat && (view.cinema || !panel.hidden)){
      cinema(false)
      $('tune').click()
      e.stopImmediatePropagation()
      return
    }
    if(key==='escape' && (view.cinema || !panel.hidden)){
      cinema(false)
      e.stopImmediatePropagation()
    }else if(key==='h' && !e.repeat)cinema(!view.cinema)
    else if(key==='q'||key==='e'){
      const direction=key==='q'?-1:1
      if(!view.iso)turn(7*direction,0)
      else if(!e.repeat)quarter(direction)
    }else if(view.iso && key==='0' && panel.contains(e.target))home()
  },true)
  function turn(dx,dy){
    view.yaw+=dx*rad
    if(!view.iso)view.pitch=clamp(view.pitch+dy,2,86)
    view.auto=false
  }
  function sync(){
    if(locale!==language())translate()
    const yaw=Math.round(Math.atan2(Math.sin(view.yaw),Math.cos(view.yaw))/rad)
    if(button.style.getPropertyValue('--bearing')!==-yaw+'deg')button.style.setProperty('--bearing',-yaw+'deg')
    if(!panel.hidden){
      if(view.iso && $('lensMap').getAttribute('aria-pressed')!==String(layout==='map')){
        $('lensMap').setAttribute('aria-pressed',String(layout==='map'))
        $('lensClassic').setAttribute('aria-pressed',String(layout==='classic'))
        $('projectionNote').textContent=layout==='map'?
          local('The same ground layout and scale as the 2D map.','Układ i skala terenu jak na mapie 2D.'):
          local('A diagonal view with equal scale on all three axes.','Widok po przekątnej z równą skalą na wszystkich trzech osiach.')
      }
      if($('lensAuto').checked!==view.auto)$('lensAuto').checked=view.auto
      const pitch=Math.round(view.pitch)
      if($('elevation').textContent!==pitch+'°'){
        if(!view.iso)$('lensPitch').value=pitch
        $('elevation').textContent=pitch+'°'
      }
      if($('bearing').textContent!==yaw+'°'){
        if(!view.iso)$('lensYaw').value=yaw
        $('bearing').textContent=yaw+'°'
      }
    }
  }
  function stop(){
    cinema(false)
    active=false
    if(view.iso)Object.assign(view,north,{iso:false,blur:!!options.blur3d})
    button.hidden=status.hidden=true
    view.auto=false
    if(engine){engine.dispose();engine=null}
    $('world3d')?.remove()
  }
  function fallback(error){
    console.warn('Mindsettlers WebGL',error)
    stop()
    if(!is3DStyle())return
    options.avatarStyle=setAvatarStyle('detailed')
    save()
    refreshArtwork()
    for(const item of document.querySelectorAll('#avatarStyles [data-style]'))
      item.setAttribute('aria-pressed',String(item.dataset.style==='detailed'))
    toast(local('3D unavailable. Check WebGL 2 and hardware acceleration. Switched to detailed 2D.',
      'Tryb 3D jest niedostępny. Sprawdź WebGL 2 i akcelerację sprzętową. Włączono szczegółowe 2D.'),8500)
  }
  async function load(){
    loading=true
    translate()
    status.hidden=false
    try{
      const {world3D}=await import('./renderer3d.js')
      if(!is3DStyle())return
      const surface=document.createElement('canvas')
      surface.id='world3d'
      surface.setAttribute('aria-hidden','true')
      map.prepend(surface)
      engine=world3D(surface,view)
      surface.addEventListener('webglcontextlost',e=>{
        if(surface.isConnected){e.preventDefault();fallback('context lost')}
      })
      button.hidden=false
      applyQuality()
    }catch(error){fallback(error)}
    finally{loading=false;status.hidden=true}
  }
  let last=0
  function render(frame){
    if(!is3DStyle()){
      if(active)stop()
      return
    }
    const iso=worldStyle()==='iso'
    if(view.iso!==iso){
      if(iso)north={pitch:view.pitch,yaw:view.yaw}
      Object.assign(view,iso?isoViews[layout]:north,{iso,auto:false,capture:false,
        blur:!!options[iso?'blurIso':'blur3d']})
      if(engine)translate()
    }
    active=true
    if(!engine){if(!loading)load();return}
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000)
    last=now
    if(view.auto && !$('modal').open)view.yaw+=dt*.095
    sync()
    frames++
    if(now-stamp>900){
      if(stamp)$('lensFPS').textContent=frame.playing || view.auto?Math.round(1000*frames/(now-stamp))+' FPS':local('Paused','Pauza')
      frames=0;stamp=now
    }
    try{return engine.render(frame,dt)}
    catch(error){fallback(error)}
  }
  return {view,turn,snap,render,reset,
    offset(x,y){return engine?.offset(x,y)},get ready(){return !!engine}}
}
