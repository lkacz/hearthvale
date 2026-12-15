import * as T from './three.js'
import {noise3D} from './sky-noise3d.js'

const surface=-3
const vertexShader=`
  varying vec2 coord;
  void main(){
    coord=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`
const readDepth=`
  uniform sampler2D depthMap;
  uniform mat4 unproject;
  // Width and height in view units, or zero for perspective.
  uniform vec2 orthoSize;
  varying vec2 coord;
  vec3 fromDepth(vec2 uv,float z){
    vec4 pos=unproject*vec4(uv*2.-1.,z*2.-1.,1.);
    return pos.xyz/pos.w;
  }
  vec3 positionAt(vec2 uv){return fromDepth(uv,texture2D(depthMap,uv).r);}
`
const surfaceShader=`
  ${readDepth}
  ${noise3D}
  uniform sampler2D raw,mirror;
  uniform mat4 cameraWorld;
  uniform vec3 lightDir,lightColor,eye,haze;
  uniform float sunUp,time,reflection,quality,weather;
  uniform vec2 fogRange,pixel;
  const float waterY=${surface.toFixed(1)};
  vec3 rayAt(vec3 world){
    return orthoSize.y>0.?-cameraWorld[2].xyz:normalize(world-eye);
  }
  float ambient(vec3 p){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    float total=0.;
    float radius=clamp(orthoSize.y>0.?11./orthoSize.y:14./(-p.z),pixel.y*3.,.045);
    float phi=hash(floor(coord/pixel))*.55;
    int count=quality>1.5?16:8;
    vec2 aspect=vec2(orthoSize.y>0.?orthoSize.y/orthoSize.x:pixel.x/pixel.y,1.);
    vec2 arm=vec2(cos(phi),sin(phi));
    for(int i=0;i<16;i++){
      if(i>=count)break;
      arm=mat2(-.737,.675,-.675,-.737)*arm;
      float f=(float(i)+1.)/float(count);
      vec3 delta=positionAt(coord+arm*aspect*radius*f)-p;
      float d=length(delta);
      total+=max(dot(n,delta)/(d+.02)-.12,0.)*(1.-smoothstep(8.,36.,d));
    }
    return clamp(1.-total*(2.45/float(count)),.43,1.);
  }
  // Two independently moving ripple fields. Shore depth and refraction are
  // taken from the actual riverbed and rocks, including procedural ponds.
  vec3 river(vec3 base,vec3 world,vec3 p){
    vec3 ray=rayAt(world);
    float depth=waterY-world.y;
    // Trace backwards from the bed. Parallel rays have different origins.
    vec3 hit=world+ray*(depth/min(-.0001,ray.y));
    float deep=smoothstep(.15,12.,depth);
    vec2 u=hit.xz*vec2(.045,.094);
    float a=folds(u+time*vec2(.19,-.45));
    float b=folds(u.yx*1.72+time*vec2(-.41,-.22));
    if(weather==1.){
      vec2 uv=hit.xz*.052;
      float tick=fract(time*1.4+hash(floor(uv)));
      float ring=(1.-smoothstep(.0,.046,abs(length(fract(uv)-.5)-tick*.5)))*(1.-tick);
      a+=ring*.49;
      b+=ring*.86;
    }
    vec3 normal=normalize(vec3(a-.49,3.8,b-.47));
    vec2 drift=vec2(a-.5,b-.5)*vec2(.022,.048)*deep;
    if(orthoSize.y>0.)drift*=clamp(vec2(850.,600.)/orthoSize,.2,2.);
    vec2 refractUV=coord+drift*.51;
    vec3 below=(cameraWorld*vec4(positionAt(refractUV),1.)).xyz;
    vec3 bottom=below.y<waterY?texture2D(raw,refractUV).rgb:base;
    float wave=sin(a*39.+sin(b*20.));
    float gleam=smoothstep(.78,.999,wave)*smoothstep(.41,.69,b);
    vec3 water=mix(vec3(.079,.36,.28),vec3(.012,.102,.136),deep)*(.17+.83*sunUp);
    vec3 result=mix(bottom,water,.45+deep*.45);
    result+=gleam*vec3(.25,.5,.5)*(.17+.83*sunUp);
    vec3 r=reflect(ray,normal);
    vec3 sky=mix(haze,vec3(.29,.72,1.)*(.25+.75*sunUp),clamp(r.y,0.,1.));
    vec3 image=texture2D(mirror,clamp(vec2(1.-coord.x,coord.y)+drift,.003,.997)).rgb;
    float fresnel=pow(1.-clamp(dot(normal,-ray),0.,1.),3.);
    result=mix(result,mix(sky,image,reflection),.29+fresnel*.58);
    result+=lightColor*(pow(max(dot(r,lightDir),0.),88.)*.44+pow(max(dot(r,lightDir),0.),490.)*3.);
    float edge=1.-smoothstep(.42,1.96,depth+.53*wave+1.6*(b-.5));
    result=mix(result,vec3(.79,1.,.98)*(.25+.75*sunUp),edge*.88);
    return mix(result,haze,smoothstep(fogRange.x,fogRange.y,-p.z));
  }
  // Integrate a moving low bank of fog along each sight line. The air
  // stays clear around the observer and thickens close to wet ground.
  vec3 air(vec3 color,vec3 world,vec3 p){
    float reach=orthoSize.y>0.?-p.z:length(p);
    vec3 ray=rayAt(world);
    float originY=orthoSize.y>0.?world.y-ray.y*reach:eye.y;
    float top=clamp((originY-98.)/max(-ray.y,.001),0.,reach);
    float stride=min(reach-top,1000.)*.125;
    float scatter=0.;
    vec2 flow=vec2(time*.013,0.);
    for(int i=0;i<8;i++){
      vec3 q=world-ray*(float(i)+.5)*stride;
      float ridge=noise(q.xz*.0033-flow);
      float low=noise(q.xz*.009-.74*flow);
      float mist=smoothstep(.35,.91,ridge*.7+.3*low);
      float waterBank=1.-smoothstep(80.,275.,abs(q.x-170.)+max(0.,abs(q.z-512.)-512.));
      scatter+=mist*(1.-smoothstep(11.,87.,q.y))*(.48+waterBank*1.1);
    }
    float layer=min(scatter*stride*.0018,.44);
    float broad=folds(world.xz*.002-flow*.85);
    float shade=1.-smoothstep(.41,.69,broad)*.32*sunUp;
    color*=mix(shade,1.,smoothstep(.44,1.,max(max(color.r,color.g),color.b)));
    vec3 vapor=haze*.68+vec3(.01,.025,.023);
    return mix(color,vapor,layer*smoothstep(32.,330.,reach));
  }
  void main(){
    float z=texture2D(depthMap,coord).r;
    vec3 p=fromDepth(coord,z);
    vec3 world=(cameraWorld*vec4(p,1.)).xyz;
    vec3 color=texture2D(raw,coord).rgb;
    if(z<.99999 && world.y<waterY && eye.y>waterY)color=river(color,world,p);
    else if(z<.99999 && quality>.5)color*=mix(ambient(p),1.,smoothstep(fogRange.x,fogRange.y,-p.z));
    if(z<.99999 && quality>1.5)color=air(color,world,p);
    if(weather>.5 && z<.99999 && world.y>-.6){
      vec3 dx=dFdx(world),dy=dFdy(world);
      vec3 n=normalize(cross(dx,dy));
      float c=folds(world.xz*.028);
      // Avoid isolated wet glints at discontinuities in the depth buffer.
      float continuous=1.-smoothstep(3.,10.,max(length(dx),length(dy)));
      float level=smoothstep(.57,1.,n.y)*(1.-smoothstep(50.,155.,world.y))*continuous;
      if(weather>1.5 && orthoSize.y>0.){
        // Keep the shadows under the canopy readable from high above.
        float luma=dot(color,vec3(.2126,.7152,.0722));
        float cover=smoothstep(.13,.68,c)*(1.-.62*smoothstep(22.,132.,world.y));
        float pile=smoothstep(.35,1.,n.y)*continuous;
        vec3 snow=haze*(.17+1.55*sqrt(max(0.,luma)))*(.7+sunUp*.73);
        color=mix(color,snow,(.08+.48*pile)*cover);
      }else if(weather>1.5){
        float powder=level*smoothstep(.24,.57,c)*.74;
        color=mix(color,mix(color,haze,.92)*(.83+sunUp*.5),powder);
      }else{
        float wet=smoothstep(.4,.7,c)*level;
        vec3 ray=rayAt(world);
        vec3 r=reflect(ray,n);
        vec3 gloss=haze*(.19+pow(1.-clamp(-dot(ray,n),0.,1.),3.));
        gloss+=lightColor*pow(max(0.,dot(r,lightDir)),64.);
        color=color*(.87+.13*(1.-level))+wet*gloss*.72;
      }
    }
    gl_FragColor=vec4(color,1.);
  }`
const glowShader=`
  varying vec2 coord;
  uniform sampler2D source;
  uniform float extract;
  uniform vec2 stepSize;
  void main(){
    vec2 s=stepSize;
    vec3 color=texture2D(source,coord).rgb*4.;
    color+=texture2D(source,coord+s).rgb+texture2D(source,coord-s).rgb;
    color+=texture2D(source,coord+vec2(-s.x,s.y)).rgb+texture2D(source,coord+vec2(s.x,-s.y)).rgb;
    color*=.125;
    float fade=smoothstep(.58,1.98,max(color.r,max(color.g,color.b)));
    gl_FragColor=vec4(min(color,vec3(5.))*mix(1.,fade,extract),1.);
  }`
const gradeShader=`
  ${readDepth}
  uniform sampler2D lit,l1,l2,l3,l4;
  uniform sampler2D figures,figureDepth;
  uniform float figureRange;
  uniform float focus,blur,quality,shafts;
  uniform vec2 pixel,sunAt;
  uniform vec3 lightColor;
  float defocus(float z){
    return abs(z-focus)/(orthoSize.y>0.?orthoSize.y:max(.001,z));
  }
  vec3 lens(vec3 c){
    float z=-positionAt(coord).z;
    float coc=defocus(z);
    float radius=smoothstep(.085,.97,coc);
    if(radius<.01)return c;
    vec3 sum=c;
    float weights=1.;
    vec2 v=vec2(0.,1.);
    for(int i=0;i<16;i++){
      v=mat2(-.737,.675,-.675,-.737)*v;
      vec2 uv=coord+v*pixel*radius*9.*sqrt((float(i)+1.)/16.);
      float offset=-fromDepth(uv,textureLod(depthMap,uv,0.).r).z;
      float w=smoothstep(.04,.28,defocus(offset));
      sum+=textureLod(lit,uv,0.).rgb*w;
      weights+=w;
    }
    return mix(c,sum/weights,smoothstep(.02,.19,coc));
  }
  void main(){
    vec3 c=texture2D(lit,coord).rgb;
    if(blur>.5)c=lens(c);
    if(quality>.5){
      vec3 glow=texture2D(l1,coord).rgb*.09+texture2D(l2,coord).rgb*.095
        +texture2D(l3,coord).rgb*.105+texture2D(l4,coord).rgb*.12;
      c+=glow;
    }
    if(shafts>.001){
      float visibility=0.;
      vec2 ray=(sunAt-coord)*.032;
      vec2 uv=coord+ray*fract(dot(gl_FragCoord.xy,vec2(.219,.471)));
      for(int i=0;i<26;i++){
        visibility+=step(.99999,texture2D(depthMap,uv).r)*(1.-float(i)/26.);
        uv+=ray;
      }
      c+=lightColor*visibility*shafts*.006*(1.-smoothstep(.06,.77,distance(coord,sunAt)));
    }
    vec2 d=coord-.5;
    c*=1.01-.58*dot(d,d);
    // Filmic shoulder and a soft toe, with warm highlights and cool shade.
    c=max(c,vec3(0.));
    c=(c*(1.72*c+.21))/(c*(1.58*c+.83)+.15);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,.89)+vec3(.002,.006,.008)*(1.-l);
    c*=mix(vec3(.89,1.,1.04),vec3(1.11,1.01,.92),smoothstep(.04,.62,l));
    // The map stays readable under roofs and tree crowns. Only reveal
    // the parts hidden well behind other geometry, using the costume dye.
    if(figureRange>0.){
      float actor=texture2D(figureDepth,coord).r;
      float gap=(actor-texture2D(depthMap,coord).r)*figureRange;
      if(actor<1. && gap>9.){
        vec2 s=1./vec2(textureSize(figureDepth,0));
        float edge=max(max(texture2D(figureDepth,coord+vec2(s.x,0.)).r,texture2D(figureDepth,coord-vec2(s.x,0.)).r),
                       max(texture2D(figureDepth,coord+vec2(0.,s.y)).r,texture2D(figureDepth,coord-vec2(0.,s.y)).r));
        vec3 dye=texture2D(figures,coord).rgb;
        vec3 trace=mix(.074+1.25*dye,vec3(1.,.79,.44),step(.99999,edge));
        c=mix(c,trace,.75*smoothstep(9.,25.,gap));
      }
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

// Reflect across the waterline and move the near clipping plane onto the
// surface. This excludes the submerged bank without touching world geometry.
function reflectCamera(camera,other){
  other.copy(camera,false)
  other.layers.disable(1)
  other.position.y=surface*2-camera.position.y
  const forward=camera.getWorldDirection(new T.Vector3())
  forward.y*=-1
  other.up.set(0,-1,0)
  other.lookAt(forward.add(other.position))
  other.updateMatrixWorld()
  const plane=new T.Plane(new T.Vector3(0,1,0),-surface).applyMatrix4(other.matrixWorldInverse)
  const clip=new T.Vector4(...plane.normal,plane.constant)
  const p=other.projectionMatrix.elements
  // Unproject the far corner and replace row three relative to row four.
  // The fourth row differs for perspective and orthographic cameras.
  const q=new T.Vector4(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(other.projectionMatrixInverse)
  clip.multiplyScalar(2/clip.dot(q))
  p[2]=clip.x-p[3];p[6]=clip.y-p[7];p[10]=clip.z-p[11];p[14]=clip.w-p[15]
  other.projectionMatrixInverse.copy(other.projectionMatrix).invert()
}

export function compositor(renderer,scene,camera,atmosphere){
  const perspectiveMirror=new T.PerspectiveCamera(),orthoMirror=new T.OrthographicCamera()
  const drawCamera=new T.OrthographicCamera()
  const screen=new T.BufferGeometry()
  screen.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const pass=new T.Mesh(screen)
  pass.frustumCulled=false
  const shaders=[]
  const shader=(fragmentShader,uniforms)=>{
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false})
    shaders.push(material)
    return material
  }
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer,type:hdr?T.HalfFloatType:T.UnsignedByteType})
  const raw=target(true),mirror=target(true),lit=target(),pyramid=[target(),target(),target(),target()]
  const figures=new T.WebGLRenderTarget(1,1)
  const dye=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  figures.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  raw.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const v=value=>({value})
  const u={...atmosphere.uniforms,eye:v(null),cameraWorld:v(null),unproject:v(null),orthoSize:v(new T.Vector2()),
    figures:v(figures.texture),figureDepth:v(figures.depthTexture),figureRange:v(0),
    fogRange:v(new T.Vector2()),pixel:v(new T.Vector2()),sunAt:v(new T.Vector2()),shafts:v(0),
    raw:v(raw.texture),depthMap:v(raw.depthTexture),mirror:v(mirror.texture),reflection:v(0),quality:v(0),
    source:v(null),stepSize:v(new T.Vector2()),extract:v(0),focus:v(0),blur:v(0),lit:v(lit.texture),
    l1:v(pyramid[0].texture),l2:v(pyramid[1].texture),l3:v(pyramid[2].texture),l4:v(pyramid[3].texture)}
  const surfacePass=shader(surfaceShader,u),glow=shader(glowShader,u),grade=shader(gradeShader,u)
  const scratch=new T.Vector3()
  function setCamera(next){
    camera=next
    u.eye.value=next.position
    u.cameraWorld.value=next.matrixWorld
    u.unproject.value=next.projectionMatrixInverse
    atmosphere.setCamera(next)
  }
  setCamera(camera)
  function apply(material,dest){
    renderer.setRenderTarget(dest)
    pass.material=material
    renderer.render(pass,drawCamera)
  }
  function draw(width,height,tier,distance,withWater,blur,residents){
    const size=renderer.getSize(new T.Vector2())
    if(size.x!==width || size.y!==height)renderer.setSize(width,height,false)
    const samples=Math.min(renderer.capabilities.maxSamples,[0,2,4][tier])
    if(samples!==raw.samples){raw.dispose();raw.samples=samples}
    raw.setSize(width,height)
    lit.setSize(width,height)
    u.pixel.value.set(1/width,1/height)
    if(camera.isOrthographicCamera){
      const m=camera.projectionMatrix.elements
      u.orthoSize.value.set(2/m[0],2/m[5])
    }else u.orthoSize.value.set(0,0)
    u.fogRange.value.set(scene.fog.near,scene.fog.far)
    u.focus.value=distance
    u.quality.value=tier
    u.blur.value=+blur
    u.reflection.value=+(tier>0 && withWater)
    if(!tier){
      // Going back to Eco should also release the high-resolution targets.
      mirror.setSize(1,1)
      for(const level of pyramid)level.setSize(1,1)
    }
    renderer.setRenderTarget(raw)
    renderer.render(scene,camera)
    if(u.reflection.value){
      const res=tier===2?.65:.37
      mirror.setSize(Math.ceil(width*res),Math.ceil(height*res))
      const mirrorCamera=camera.isOrthographicCamera?orthoMirror:perspectiveMirror
      reflectCamera(camera,mirrorCamera)
      renderer.setRenderTarget(mirror)
      renderer.render(scene,mirrorCamera)
    }
    apply(surfacePass,lit)
    if(tier){
      let last=lit
      for(const level of pyramid){
        level.setSize(Math.ceil(last.width*.5),Math.ceil(last.height*.5))
        u.extract.value=+(last===lit)
        u.source.value=last.texture
        u.stepSize.value.set(1.38/last.width,1.38/last.height)
        apply(glow,level)
        last=level
      }
    }
    // Parallel light rays have no vanishing point in the map projection.
    u.shafts.value=0
    if(tier===2 && camera.isPerspectiveCamera){
      const sun=scratch.copy(u.lightDir.value).transformDirection(camera.matrixWorldInverse)
      if(sun.z<-.1){
        sun.applyMatrix4(camera.projectionMatrix)
        u.sunAt.value.set(sun.x*.5+.5,sun.y*.5+.5)
        u.shafts.value=1-T.MathUtils.smoothstep(Math.max(Math.abs(sun.x),Math.abs(sun.y)),1.,1.3)
      }
    }
    u.figureRange.value=0
    if(residents){
      // The unlit pass needs at most one sample per display pixel.
      const ratio=Math.min(1,Math.sqrt(2100000/(width*height)))
      figures.setSize(Math.ceil(width*ratio),Math.ceil(height*ratio))
      renderer.setRenderTarget(figures)
      residents.overrideMaterial=dye
      renderer.render(residents,camera)
      residents.overrideMaterial=null
      u.figureRange.value=camera.far-camera.near
    }else if(!camera.isOrthographicCamera)figures.setSize(1,1)
    apply(grade,null)
  }
  return {draw,setCamera,dispose(){
    for(const a of [raw,mirror,figures,dye,lit,...pyramid,screen,...shaders])a.dispose()
  }}
}
