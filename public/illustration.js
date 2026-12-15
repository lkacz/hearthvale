// Vector art is specified on a 240 × 280 drawing board with the feet at
// (120, 280). Reuse outlines between frames. Paint belongs to one context.
const outlines=new Map()
function path(d){
  if(typeof d!=='string')return d
  let shape=outlines.get(d)
  if(!shape){
    shape=new Path2D(d)
    if(outlines.size>=2048)outlines.delete(outlines.keys().next().value)
    outlines.set(d,shape)
  }
  return shape
}
function stops(ramp,colors){
  colors.forEach((value,i)=>{
    const [at,color]=Array.isArray(value)?value:[i/(colors.length-1),value]
    ramp.addColorStop(at,color)
  })
  return ramp
}
export function artist(ctx){
  ctx.lineJoin=ctx.lineCap='round'
  function p(d,fill,stroke='#352133',width=3.6){
    const shape=path(d)
    if(fill){ctx.fillStyle=fill;ctx.fill(shape)}
    if(stroke && width>0){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(shape)}
  }
  function e(x,y,rx,ry,fill,stroke=null,width=3,rotation=0){
    const shape=new Path2D()
    shape.ellipse(x,y,rx,ry,rotation,0,Math.PI*2)
    p(shape,fill,stroke,width)
  }
  function line(d,color,width=2){p(d,null,color,width)}
  function grad(x1,y1,x2,y2,...colors){return stops(ctx.createLinearGradient(x1,y1,x2,y2),colors)}
  function rad(x,y,r,...colors){return stops(ctx.createRadialGradient(x,y,0,x,y,r),colors)}
  function g(x,y,angle,paint){
    ctx.save()
    ctx.translate(x,y)
    if(angle)ctx.rotate(angle)
    paint()
    ctx.restore()
  }
  return {ctx,p,e,line,grad,rad,g}
}
