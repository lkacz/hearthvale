// The original avatar preference now selects all artwork. Keep its saved
// name so existing villages automatically get their chosen style.
let chosen='pixel'
// The atlas and flat HUD remain illustrated when the live map uses WebGL.
export const worldStyle=()=>chosen
export const is3DStyle=(style=worldStyle())=>style==='3d'||style==='iso'
// Load another small portrait sheet only as the roster grows. The
// procedural costumes repeat after the hundredth villager.
export const northFaces=id=>'northern-faces'+(Math.floor(id/10)%10||'')+'.png'
export const avatarStyle=()=>is3DStyle()?'detailed':chosen
export function setAvatarStyle(value='pixel'){
  chosen=is3DStyle(value) || value==='detailed'?value:'pixel'
  document.documentElement.dataset.avatarStyle=chosen
  document.documentElement.classList.toggle('illustrated',avatarStyle()==='detailed')
  document.documentElement.classList.toggle('world-3d',is3DStyle())
  landscape()
  if(chosen==='pixel')pixelCottages()
  return chosen
}

// Scene, atlas and style swatches share one decoded image per landscape.
// Load the second illustration only when it is actually viewed.
// Preserve the full resolution and alpha channel. PNG is also useful to
// people running a partial source checkout without the optimized assets.
function artwork(name){
  const image=new Image()
  image.onerror=()=>{
    image.onerror=name==='glade'?()=>{
      image.onerror=null
      image.src='clearing.png'
    }:null
    image.src=name+'.png'
  }
  image.src=name+'.webp'
  return image
}
let sheet
export function pixelCottages(){
  sheet??=artwork('cottages')
  return sheet
}

const art=new Map()
export function landscape(style=avatarStyle()){
  if(!art.has(style)){
    art.set(style,artwork(style==='detailed'?'glade':'clearing'))
  }
  return art.get(style)
}
