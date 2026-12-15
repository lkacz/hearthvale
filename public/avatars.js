import {drawVillager,drawPortrait,drawIcon,villagerColors} from './sprites.js'
import {artist} from './illustration.js'
import {head} from './illustrated-heads.js'
import {outfit} from './illustrated-outfits.js'

// A viewing preference only. The simulation, portraits in journal entries
// and future generations all use the same persistent resident identity.
let chosen='pixel'
export const avatarStyle=()=>chosen
export function setAvatarStyle(value){
  chosen=value==='detailed'?'detailed':'pixel'
  document.documentElement.dataset.avatarStyle=chosen
  return chosen
}

// Keep the costly head and articulated walking cycle separate. Reuse a head
// across steps and a body across expressions, mirroring both for left turns.
// The cache is bounded by RGBA pixels even at maximum zoom and high DPI.
const cache=new Map()
const maxPixels=8*1024*1024
let pixels=0
function layer(key,pose,res,face){
  const found=cache.get(key)
  if(found){
    cache.delete(key)
    cache.set(key,found)
    return found
  }
  const canvas=document.createElement('canvas')
  canvas.width=240*res
  canvas.height=(face?200:156)*res
  const cost=canvas.width*canvas.height
  while(cache.size && pixels+cost>maxPixels){
    const first=cache.keys().next().value
    const old=cache.get(first)
    pixels-=old.width*old.height
    cache.delete(first)
  }
  const ctx=canvas.getContext('2d')
  ctx.scale(res,res)
  if(!face)ctx.translate(0,-124)
  const art=artist(ctx)
  if(face)head(art,pose)
  else outfit(art,pose)
  pixels+=cost
  cache.set(key,canvas)
  return canvas
}
function detailed(ctx,index,x,y,unit,state,portrait=false){
  const {direction='down',time=0,walking=false,resting:rest=false,carrying,expression=''}=state
  const clock=time+index*.317
  const side=direction==='left'||direction==='right'
  const back=direction==='up'
  const walk=walking && !rest
  const carry=!!carrying && !portrait
  // Fit a full stride for the visible crowd into the cache. Only reduce the
  // sampling rate when the screen contains several dozen villagers.
  const visible=state.visible||1
  const stride=visible>52?2:1
  const frame=walk?Math.floor(clock*24/stride)*stride%12:0
  const phase=frame*Math.PI/6
  const bob=rest?12:walk?-4*Math.abs(Math.sin(phase)):0
  const blink=!portrait && !back && !rest && !['dying','shocked'].includes(expression) && clock%4.7>4.55
  const pose={index,style:index%10,colors:villagerColors(index),side,back,phase,walk,rest,carry,bob,expression,blink}
  const size=unit*Math.abs(ctx.getTransform().a)
  const res=size<=3.5 || visible>14 ? .5 : size<=7 || visible>6 ? 1 : size<=13 ? 1.5 : 2
  const base=[res,index,back?'rear':side?'side':'front'].join('/')
  const face=layer([base,'head',back?'':expression,rest?'rest':blink].join('/'),pose,res,true)
  const body=layer([base,'body',walk,frame,rest,carry].join('/'),pose,res,false)
  const breath=portrait || walk?0:Math.sin(clock*(rest?2:3))*1.65
  ctx.save()
  ctx.translate(x,y)
  ctx.scale((direction==='left'?-1:1)*unit/10,unit/10)
  ctx.translate(-120,-280)
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(body,0,124,240,156)
  ctx.save()
  ctx.translate(120,156+bob+breath)
  const tilt=walk ? .036*Math.sin(phase) : rest ? -.072 : expression==='sad' ? -.058 : 0
  if(tilt)ctx.rotate(tilt)
  ctx.drawImage(face,-120,-156,240,200)
  ctx.restore()
  if(carry){
    // Retain the game's exact item symbols. A brass setting keeps them legible
    // against every fabric, including when worn on the pack.
    const cx=back?120:side?180:168,cy=(back?202:207)+bob
    ctx.translate(cx,cy)
    if(direction==='left')ctx.scale(-1,1)
    const {e,grad}=artist(ctx)
    e(0,2,34,34,grad(0,-30,0,36,'#65432e','#211d2b'),'#301723',9)
    e(0,0,34,34,null,grad(-15,-29,22,32,'#fff5b2','#ffbc52','#ab4d27'),5)
    drawIcon(ctx,carrying,-30,-31,60)
  }
  ctx.restore()
}

export function drawAvatar(ctx,index,x,y,unit=1,pose={},style=chosen){
  if(style==='detailed')detailed(ctx,Number(index),x,y,unit,pose)
  else drawVillager(ctx,index,x,y,unit,pose)
}
export function avatarPortrait(ctx,index,size,expression){
  if(chosen==='pixel')return drawPortrait(ctx,index,0,0,size,expression)
  // Crop at the cape, keeping hats and barrettes in the portrait.
  const style=index%10
  const scale=size/(style===3 || style===6?230:206)
  detailed(ctx,Number(index),size/2,280*scale,10*scale,{expression},true)
}
