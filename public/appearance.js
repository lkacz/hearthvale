// The original avatar preference now selects all artwork. Keep its saved
// name so existing villages automatically get their chosen style.
let chosen='pixel'
export const avatarStyle=()=>chosen
export function setAvatarStyle(value){
  chosen=value==='detailed'?'detailed':'pixel'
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
export function landscape(style=chosen){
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
