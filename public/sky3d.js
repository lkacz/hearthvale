import * as T from './three.js'
import {lamps} from './kit3d.js'

import {noise3D} from './sky-noise3d.js'

// The sky stays centred for both the observer and the camera reflected in the river.
// Its bottom edge meets the same atmospheric colour as the far terrain.
function skydome(shared){
  const material=new T.ShaderMaterial({
    uniforms:shared,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vRay=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 vRay;
      uniform vec3 solar,lunar,haze,zenith;
      uniform float sunUp,time,dusk,weather;
      ${noise3D}
      // Faint curtains above the northern ridge. Their folds follow the
      // sky, so they also stay in place when the river reflects them.
      vec3 curtains(vec2 sky,float h){
        float ripple=noise(sky*5.1+time*.009);
        float drift=noise(sky*12.+time*.023);
        float base=.142+.126*ripple+.055*drift;
        float arc=h-base;
        float veil=smoothstep(-.023,.008,arc)*(1.-smoothstep(.0,.155,arc));
        float striae=noise(sky*184.+ripple*8.+time*.041);
        vec3 hue=mix(vec3(.015,.169,.104),vec3(.11,.048,.22),smoothstep(.0,.099,arc));
        float falloff=smoothstep(-.33,.16,-sky.y)*smoothstep(.02,.84,ripple+.25*drift);
        return hue*veil*falloff*(.54+.62*striae);
      }
      void main(){
        vec3 ray=normalize(vRay);
        float h=ray.y;
        vec2 lateral=normalize(ray.xz+.00001);
        float align=max(0.,dot(ray,solar));
        vec3 color=mix(haze,zenith,smoothstep(-.02,.58,h));
        float night=1.-sunUp;
        if(night>.01 && h>.06 && weather<.5){
          vec2 cell=ray.xy*104.;
          float id=hash(floor(cell));
          vec2 star=fract(cell)-.17-.66*vec2(fract(id*751.),fract(id*374.));
          float spark=step(.927,id)*(1.-smoothstep(.016,.11,length(star)));
          color+=night*(curtains(lateral,h)+spark*.49*smoothstep(.1,.32,h));
          float moon=max(0.,dot(ray,lunar));
          vec3 maria=(ray-lunar)*27.;
          float relief=.61+.37*folds(maria.xy*3.+maria.yz*2.);
          float disk=1.-smoothstep(.946,1.,length(maria));
          color+=night*vec3(.49,.67,.91)*(.185*pow(moon,13.)+.53*pow(moon,280.)+disk*relief*2.35);
        }
        vec3 light=vec3(1.,.72,.35)*smoothstep(-.18,.05,solar.y);
        color+=light*(.34*pow(align,6.)+1.6*pow(align,95.)+6.*pow(align,1300.));
        color+=light*smoothstep(.99944,.9996,align)*9.;
        vec2 cloud=ray.xz/(max(.0,h)+.09)*1.45+vec2(time*.013,0.);
        float vapour=folds(cloud+.42*folds(cloud*1.6));
        vec3 clouds=mix(haze*.83,vec3(1.62,1.58,1.39)*(.095+.905*sunUp),smoothstep(.42,.8,vapour));
        clouds+=dusk*vec3(.54,.18,.062)*pow(align,3.);
        color=mix(color,clouds,smoothstep(.49,.69,vapour)*.88*smoothstep(.04,.2,h));
        // Multiple ridgelines beyond the playable terrain, with sunward highlights.
        for(int i=0;i<3;i++){
          float id=float(i);
          vec2 uv=lateral*(5.+2.*id)+id*97.;
          float y=folds(uv)*.34+.055-id*.065+abs(noise(uv*7.)-.5)*.045;
          float d=y-h;
          vec3 hills=mix(haze,zenith*.44, .27+.16*id);
          float snow=smoothstep(.178,.26,y-d*1.32+.045*noise(uv*16.));
          hills=mix(hills,clouds,.5*snow);
          color=mix(color,hills,smoothstep(0.,.002,d));
        }
        if(weather>.5)color=mix(color,haze*(.49+.72*vapour),.78);
        gl_FragColor=vec4(mix(haze,color,smoothstep(-.03,.08,h)),1.);
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(10,32,16),material)
  sky.frustumCulled=false
  sky.renderOrder=-500
  return sky
}

export function atmosphere3D(scene){
  const uniforms={
    lightDir:{value:new T.Vector3()},solar:{value:new T.Vector3()},lunar:{value:new T.Vector3()},
    lightColor:{value:new T.Color()},sunUp:{value:1},dusk:{value:0},
    haze:{value:new T.Color()},zenith:{value:new T.Color()},time:{value:0},weather:{value:0}
  }
  const sky=skydome(uniforms)
  const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(),rim=new T.DirectionalLight()
  scene.add(sky,sun,sun.target,ambient,rim)
  sun.castShadow=true
  sun.shadow.radius=2
  sun.shadow.bias=-.00015
  sun.shadow.normalBias=.65
  scene.fog=new T.Fog(0xc2dcdf,950,2900)
  const {sin,cos,PI}=Math
  const soft=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
  const tmp=new T.Color()
  function paint(color,night,noon,evening,day,warm){
    color.set(night).lerp(tmp.set(noon),day).lerp(tmp.set(evening),warm)
  }
  function update(target,dist,t,quality,reach,weather=0){
    uniforms.weather.value=weather
    const phase=(t/480+3/24)*PI*2
    const elevation=sin(phase)
    const day=soft((elevation+.42)/.55)
    const warm=1-soft(Math.abs(elevation+.105)/.35)
    const side=soft((elevation+.42)/.26)*2-1
    const direction=uniforms.lightDir.value
    // Keep the sun and moon on independent arcs as the shadow light
    // hands over from one to the other at twilight.
    const sunDir=uniforms.solar.value.set(-cos(phase),elevation*.91,.22).normalize()
    const moonDir=uniforms.lunar.value.set(cos(phase),-elevation*.285,-.98).normalize()
    direction.copy(moonDir).lerp(sunDir,.5+.5*side)
    direction.y=Math.max(.14,direction.y)
    direction.normalize()
    uniforms.sunUp.value=day
    uniforms.dusk.value=warm
    uniforms.time.value=t%60000
    paint(uniforms.zenith.value,0x061124,0x37576d,0x654661,day,warm)
    paint(scene.fog.color,0x2d4556,0xa9bbc0,0xf5a169,day,warm)
    if(weather)scene.fog.color.lerp(tmp.set(weather===1?0x536874:0xacbbc5).multiplyScalar(day*.8+.2),.73)
    uniforms.haze.value.copy(scene.fog.color)
    scene.fog.near=dist*.82+40
    scene.fog.far=dist+(reach-270)*(weather?.68:1)
    paint(ambient.color,0x81b3dc,0xc3e1ff,0xc2bed8,day,warm*.7)
    paint(ambient.groundColor,0x746081,0xb79471,0xad6d5f,day,warm)
    ambient.intensity=.68+day*.43
    paint(sun.color,0x9bd5ff,0xffe6bc,0xff9543,day,warm)
    sun.intensity=(1.15+day*2.83)*(1-warm*.11)*(weather?.49:1)*(.16+.84*side*side)
    uniforms.lightColor.value.copy(sun.color).multiplyScalar(sun.intensity)
    rim.position.set(.5,.4,-1)
    rim.color.set(0xa6d7ff)
    rim.intensity=.34+day*.35
    lamps.color.setScalar(1.08+2.25*(1-day)+warm*.9)
    const n=[1024,2048,4096][quality]
    if(sun.shadow.mapSize.x!==n){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      sun.shadow.mapSize.set(n,n)
    }
    const shadow=sun.shadow.camera
    const span=Math.min(1520,Math.max(360,dist*.94))
    Object.assign(shadow,{left:-span,right:span,top:span,bottom:-span,near:100,far:5600})
    shadow.updateProjectionMatrix()
    sun.target.position.copy(target)
    sun.position.copy(target).addScaledVector(direction,2800)
  }
  return {uniforms,update,sun,dispose(){sun.shadow.dispose();sky.geometry.dispose();sky.material.dispose()}}
}
