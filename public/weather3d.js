import * as T from './three.js'

// An observer-only lens. The same seed and camera path produce the same
// precipitation without consuming a single draw from the village RNG.
export function weather3D(scene){
  let seed=73
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const uniforms={second:{value:0},around:{value:new T.Vector3()},light:{value:1},screenHeight:{value:1}}
  function bank(snow){
    const count=snow?17000:23500
    const geo=new T.BufferGeometry(),pos=[],params=[]
    for(let i=0;i<count;i++){
      const x=random(),y=random(),z=random(),size=random()
      pos.push(x,y,z);params.push(size,0)
      if(!snow){pos.push(x,y,z);params.push(size,1)}
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('drop',new T.Float32BufferAttribute(params,2))
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,
      defines:snow?{SNOW:1}:{},
      vertexShader:`
        attribute vec2 drop;
        uniform vec3 around;
        uniform float second,screenHeight;
        varying float alpha;
        void main(){
          vec3 size=vec3(2080.,706.,2080.);
          vec3 back=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          if(isOrthographic){
            float halfWidth=1./projectionMatrix[0][0];
            float halfDepth=1./(projectionMatrix[1][1]*max(.4,back.y));
            size.xz=vec2(max(size.x,2.55*length(vec2(halfWidth,halfDepth))));
          }
          vec3 loc=position*size;
          #ifdef SNOW
            loc.y-=second*(29.+drop.x*22.);
            loc.x+=second*16.+sin(second*1.63+loc.z)*7.;
            loc.z+=cos(loc.y*.03+position.x*37.)*8.;
          #else
            loc.y-=second*(515.+drop.x*110.);
            loc.x+=second*91.;
          #endif
          loc.y=mod(loc.y,size.y);
          // Wrap each layer around its own intersection with the centre ray
          // so rain remains visible all the way to the map corners.
          vec2 center=around.xz;
          if(isOrthographic)center+=back.xz*(loc.y-around.y)/max(.4,back.y);
          loc.xz=mod(loc.xz-center+size.xz*.5,size.xz)-size.xz*.5;
          float edge=1.-smoothstep(isOrthographic?.79:.71154,1.,2.*length(loc.xz)/size.x);
          loc.xz+=center;
          #ifndef SNOW
            loc+=drop.y*vec3(2.,-12.,-.45);
          #endif
          vec4 mv=viewMatrix*vec4(loc,1.);
          float fade=smoothstep(0.,18.,loc.y)*(1.-smoothstep(535.,706.,loc.y))*smoothstep(60.,180.,-mv.z);
          #ifdef SNOW
            float sizeScale=isOrthographic?.8*projectionMatrix[1][1]:1./max(1.,-mv.z);
            gl_PointSize=clamp(screenHeight*(.54+drop.x*1.1)*sizeScale,1.,7.);
            alpha=fade*edge*(.16+.63*drop.x);
          #else
            alpha=fade*edge*(.05+.19*drop.x);
          #endif
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform float light;
        varying float alpha;
        void main(){
          float strength=alpha;
          #ifdef SNOW
            strength*=1.-smoothstep(.07,.49,distance(gl_PointCoord,vec2(.5)));
          #endif
          gl_FragColor=vec4(vec3(.64,.77,.88)*light,strength);
        }`
    })
    const group=snow?new T.Points(geo,material):new T.LineSegments(geo,material)
    group.frustumCulled=false
    group.renderOrder=8
    group.layers.set(1)
    scene.add(group)
    return group
  }
  const banks=new Map()
  return {update(mode,t,day,target,height){
    if(mode && !banks.has(mode))banks.set(mode,bank(mode===2))
    for(const [key,list] of banks)list.visible=mode===key
    uniforms.second.value=t
    uniforms.around.value.copy(target)
    uniforms.light.value=.14+day*.71
    uniforms.screenHeight.value=height
  },dispose(){for(const o of banks.values()){o.geometry.dispose();o.material.dispose()}}}
}
