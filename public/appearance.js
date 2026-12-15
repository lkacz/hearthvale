// The original avatar preference now selects all artwork. Keep its saved
// name so existing villages automatically get their chosen style.
let chosen='pixel'
// The atlas and flat HUD remain illustrated when the live map uses WebGL.
export const worldStyle=()=>chosen
// Load another small portrait sheet only as the roster grows. The
// procedural costumes repeat after the hundredth villager.
export const northFaces=id=>'northern-faces'+(Math.floor(id/10)%10||'')+'.png'
export const avatarStyle=()=>chosen==='3d'?'detailed':chosen
export function setAvatarStyle(value){
  chosen=value==='3d' || value==='detailed'?value:'pixel'
  document.documentElement.dataset.avatarStyle=chosen
  landscape()
  if(chosen==='pixel')pixelCottages()
  return chosen
}

// Scene, atlas and style swatches share one decoded image per landscape.
// Load the second illustration only when it is actually viewed.
let sheet
export function pixelCottages(){
  if(!sheet){
    sheet=new Image()
    sheet.src='cottages.png'
  }
  return sheet
}

const art=new Map()
export function landscape(style=avatarStyle()){
  if(!art.has(style)){
    const image=new Image()
    if(style==='detailed'){
      image.onerror=()=>{
        image.onerror=null
        image.src='clearing.png'
      }
    }
    image.src=style==='detailed'?'glade.png':'clearing.png'
    art.set(style,image)
  }
  return art.get(style)
}
