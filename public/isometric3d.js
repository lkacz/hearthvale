// The map preset compensates for ground foreshortening. Each village pixel
// moves the same distance on screen as in 2D. Classic keeps equal scale on
// all three axes and the traditional diagonal bearings.
export const isoViews={
  map:{layout:'map',yaw:0,pitch:51},
  classic:{layout:'classic',yaw:Math.PI/4,pitch:Math.atan(1/Math.sqrt(2))*180/Math.PI}
}

export function frameIsometric(camera,width,height,scale,pitch,layout){
  const halfWidth=width/(2*scale)
  const halfHeight=height/(2*scale)*(layout==='map'?Math.sin(pitch):1)
  Object.assign(camera,{left:-halfWidth,right:halfWidth,top:halfHeight,bottom:-halfHeight})
  // Parallel rays cross the terrain in a rectangle, even at the far
  // corners. Leave room above the near edge for the tallest trees.
  const halfDepth=halfHeight/Math.sin(pitch)
  const reach=Math.hypot(halfWidth,halfDepth)+256
  const distance=Math.max(740,halfDepth*Math.cos(pitch)+520,halfWidth*1.04)
  return {reach,distance}
}

// Convert a drag, cursor position or arrow-key step into a parallel
// displacement on the horizontal plane through the centre of the view.
export function mapOffset(camera,u,v){
  const m=camera.matrixWorld.elements
  const dx=u*camera.right,dy=v*camera.top
  const along=-(m[1]*dx+m[5]*dy)/m[9]
  return {x:m[0]*dx+m[4]*dy+m[8]*along,y:m[2]*dx+m[6]*dy+m[10]*along}
}
