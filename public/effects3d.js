import * as T from './three.js'

function radial(){
  const data=new Uint8Array(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=4*(x+y*64)
    const f=Math.hypot((x-31.5)/32,(y-31.5)/32)
    data[i]=data[i+1]=data[i+2]=255
    data[i+3]=255*Math.max(0,1-f*f)**3
  }
  const tex=new T.DataTexture(data,64,64)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

function cloth(){
  const c=document.createElement('canvas')
  c.width=128;c.height=384
  const p=c.getContext('2d')
  p.beginPath()
  p.moveTo(0,0)
  for(const [x,y] of [[128,0],[128,356],[111,333],[110,362],[73,333],[64,383],[59,340],[19,370],[11,322],[7,349],[0,354]])p.lineTo(x,y)
  p.closePath()
  p.clip()
  p.fillStyle='#871f20';p.fillRect(0,0,128,384)
  p.strokeStyle='#d5a55f';p.lineWidth=3
  p.strokeRect(7,5,114,381);p.strokeRect(14,14,100,380)
  p.fillStyle='#ddb76f'
  p.fill(new Path2D('M64 285L56 181L28 126L54 146L57 125L30 85L57 102L64 47L71 102L98 85L71 125L74 146L100 126L72 181Z'))
  p.lineWidth=4
  p.stroke(new Path2D('M22 97L64 26L106 97L64 210Z M23 182L64 254L105 182'))
  for(let i=0;i<384;i++){
    p.fillStyle='rgba(20,10,8,'+(.065+.055*Math.sin(i*37.27))+')'
    p.fillRect(i%128,0,1,384)
    p.fillRect(0,i,128,1)
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

export function effects3D(scene,origin){
  const spot=radial(),banner=cloth(),time={value:0}
  const weave=new T.MeshStandardMaterial({map:banner,alphaTest:.5,roughness:.92,side:T.DoubleSide})
  weave.onBeforeCompile=shader=>{
    shader.uniforms.seconds=time
    shader.vertexShader='uniform float seconds;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      float l=1.-uv.y;
      float breeze=seconds*2.7+modelMatrix[3].x+l*6.;
      vec3 transformed=position+vec3(l*l*(.16+.1*sin(breeze)),.022*l*sin(uv.x*4.+breeze),
        l*(.12*sin(uv.x*10.+l*3.+1.2*sin(breeze))+.19*cos(breeze)));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=.79+.2*sin(vMapUv.x*10.+vMapUv.y*1.25);')
  }
  const sheet=new T.PlaneGeometry(1,1,10,20).translate(0,-.5,0)
  const smoke=new T.SpriteMaterial({map:spot,transparent:true,depthWrite:false,color:0xbbc5c6})
  const shine=new T.SpriteMaterial({map:spot,blending:T.AdditiveBlending,depthWrite:false})
  const shadowMat=new T.MeshBasicMaterial({map:spot,color:0x100b0b,transparent:true,depthWrite:false,opacity:.57})
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),shadowMat,512)
  shadows.frustumCulled=false
  shadows.renderOrder=-5
  const matrix=new T.Matrix4()
  const ring=new T.RingGeometry(.93,1,64).rotateX(-Math.PI/2)
  const selection=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const route=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0xffe399,dashSize:7,gapSize:7}))
  scene.add(shadows,route)
  const lists=[],emitters=[]
  function pool(create){
    const members={list:[],index:0}
    lists.push(members)
    return (x,y,z)=>{
      const {list,index}=members
      members.index++
      let o=list[index]
      if(!o){
        o=create()
        scene.add(o)
        list.push(o)
      }
      o.visible=true
      o.position.set(x-origin.x,y,z-origin.z)
      return o
    }
  }
  const flag=pool(()=>{
    const m=new T.Mesh(sheet,weave)
    m.receiveShadow=true
    return m
  })
  const halo=pool(()=>new T.Sprite(shine.clone()))
  const mist=pool(()=>new T.Sprite(smoke.clone()))
  const circle=pool(()=>new T.Mesh(ring,selection.clone()))
  const lamps=Array.from({length:4},()=>new T.PointLight(0xff9d42,0,175,1.55))
  scene.add(...lamps)
  let t,night,center,hidden
  function begin(w,now,day,target,cinema){
    time.value=t=now
    night=1-day
    center=target;hidden=cinema
    for(const list of lists)list.index=0
    shadows.count=emitters.length=0
  }
  function shade(x,y,z,rx,rz){
    if(shadows.count>=512)return
    shadows.setMatrixAt(shadows.count++,matrix.makeScale(rx,1,rz).setPosition(x-origin.x,y,z-origin.z))
  }
  function lamp(x,y,z,r,color=0xff952f,emit=true){
    const o=halo(x,y,z)
    o.scale.setScalar(r*(1+night*.9))
    o.material.color.set(color).multiplyScalar(.34+night*.59)
    if(emit)emitters.push({x:x-origin.x,y,z:z-origin.z,color,r,d:hypot(x-origin.x-center.x,z-origin.z-center.z)/r})
  }
  const {sin,cos,hypot}=Math
  function fire(x,y,z,size){
    const flicker=1+.1*sin(t*9+x)+.13*sin(t*6-z)
    lamp(x,y,z,42*flicker*size)
    for(let i=0;i<3;i++){
      const a=sin(t*(4+i)+i+x),s=cos(11*t+i)
      const flame=halo(x+size*(a*2-2+i*2),y+i*1.74*size,z+size*s*2.5)
      flame.scale.set(size*(8+a),size*(16+s*4+a*5),1)
      flame.material.color.set(i===0?0xffdda3:0xff7214).multiplyScalar(3.1)
    }
  }
  function hearth(x,y,z,big){
    if(big){
      lamp(x+28,y+54,z-3,42)
      lamp(x-19,y+119,z-4,38,0xffac3a,false)
      lamp(x+60,y+58,z-16,38,0xffab35,false)
      flag(x-121,y+117,z-9).scale.set(29,79,29)
    }else{
      lamp(x+14,y+35,z-10,32)
      flag(x-39,y+64,z-9).scale.set(16,44,16)
    }
    const hotX=x+(big?70:27),hotY=y+(big?218:110),hotZ=z-(big?111:56)
    for(let i=0;i<12;i++){
      const a=(t*.19+i/12+hotX)%1
      const age=a<0?a+1:a
      const puff=mist(hotX+age*age*97+4*sin(11*age+x),hotY+age*122,hotZ+12*sin(age*7+z))
      puff.material.opacity=.32*(1-age)**1.5
      puff.scale.setScalar((big?23:14)+age*68)
    }
  }
  function altar(x,z,last){
    const pulse=last===undefined?0:Math.max(0,1-(t-last)/3)
    shade(x,.62,z,71,55)
    flag(x-45,81,z-18).scale.set(17,64,17)
    fire(x-31,33,z,1)
    fire(x+31,33,z,1)
    lamp(x,55,z,47+4*sin(t*1.62)+92*pulse,0x6ad5dd)
  }
  function mark(a,y,chosen,hot,dying,shocked,x,z){
    if(hidden || !(chosen||hot||dying||shocked||a.webbedUntil>t||a.guardUntil>t))return
    const light=circle(x,y+1.6,z)
    light.material.color.set(dying?0xff3316:shocked?0xffb03a:a.webbedUntil>t?0xede8d3:a.guardUntil>t?0x6aeaff:chosen?0xffc457:0xffffff)
    light.scale.setScalar(23+(shocked||dying?3*sin(t*4):0))
    light.material.opacity=.94
  }
  function finish(focus,at){
    for(const list of lists)for(let i=list.index;i<list.list.length;i++)list.list[i].visible=false
    shadows.instanceMatrix.needsUpdate=true
    emitters.sort((a,b)=>a.d-b.d)
    for(const [i,l] of lamps.entries()){
      const e=emitters[i]
      if(!e){l.intensity=0;continue}
      l.position.set(e.x,e.y,e.z+9)
      l.color.set(e.color)
      l.intensity=(1.68+night*8.6)*e.r*(1+sin(e.z+t*5)*.043)
    }
    route.visible=!hidden && !!focus?.path?.length
    if(route.visible){
      const points=[focus,...focus.path].map(p=>new T.Vector3(p.x-origin.x,at(p.x,p.y)+2,p.y-origin.z))
      if(route.geometry.attributes.position?.count!==points.length){
        route.geometry.dispose()
        route.geometry=new T.BufferGeometry()
      }
      route.geometry.setFromPoints(points)
      route.geometry.computeBoundingSphere()
      const pos=route.geometry.attributes.position
      let length=route.geometry.attributes.lineDistance
      if(!length){
        length=new T.BufferAttribute(new Float32Array(pos.count),1)
        route.geometry.setAttribute('lineDistance',length)
      }
      for(let i=1;i<points.length;i++)length.setX(i,length.getX(i-1)+points[i-1].distanceTo(points[i]))
      length.needsUpdate=true
    }
  }
  function dispose(){
    for(const item of [spot,banner,sheet,ring,weave,smoke,shine,shadowMat,shadows,shadows.geometry,selection,route.material,route.geometry])item.dispose()
    for(const list of lists)for(const obj of list.list)if(obj.material!==weave)obj.material.dispose()
  }
  return {begin,shade,lamp,mark,hearth,fire,altar,finish,dispose}
}
