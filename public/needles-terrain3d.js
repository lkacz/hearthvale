import * as T from './three.js'

// Four cutouts painted from an independent seed. The fronds curve in three
// dimensions on folded geometry. A single shared atlas lets light penetrate
// gaps between leaves and casts the same cut-out silhouette into the valley.
export function makeFoliageMap(){
  const paper=document.createElement('canvas')
  paper.width=paper.height=1024
  const p=paper.getContext('2d')
  let seed=873212
  const rnd=(width=1)=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*width
  const tint=c=>'rgb('+c+' '+c+' '+c+')'
  const {sin,cos}=Math
  function line(x,y,u,v,r,c){
    p.strokeStyle=c
    p.lineWidth=r
    p.beginPath()
    p.moveTo(x,y)
    p.lineTo(u,v)
    p.stroke()
  }
  function leaf(x,y,angle,len,w,color){
    const u=cos(angle),v=sin(angle),dx=u*len,dy=v*len
    p.fillStyle=color
    p.beginPath()
    p.moveTo(x,y)
    p.quadraticCurveTo(x+.58*dx-w*v,y+.58*dy+w*u,x+dx,y+dy)
    p.quadraticCurveTo(x+.33*dx+w*v,y+.33*dy-w*u,x,y)
    p.fill()
  }
  function branch(){
    p.lineCap='round'
    line(256,510,260,23,9,tint(131))
    // Fanned side branches, each with several whorls of needles.
    for(let i=0;i<34;i++){
      const d=i%2?1:-1,z=i/34,y=452-z*367
      const length=(175-z*169)*(.72+rnd(.33)),drop=32+rnd(37)
      const x=256+d*length
      line(257,y,x,y-drop,6,tint(161))
      for(let j=0;j<8;j++){
        const t=.1+.127*j
        const base=257+d*t*length,mid=y-t*drop
        const a=-1.64+d*(.5+rnd(1.43))
        const len=18+(1-t)*17+rnd(25)
        const u=cos(a)*len,v=sin(a)*len
        line(base,mid,base+u,mid+v,4,tint(163))
        const value=124+rnd(64)
        for(let k=0;k<15;k++){
          const f=k/16
          leaf(base+u*f,mid+v*f,a+(k%2?1:-1)*rnd(1.33),12+rnd(21),3+rnd(5),tint(value+f*62))
        }
      }
    }
  }
  function birch(){
    function limb(x,y,a,len,depth){
      const dx=cos(a)*len,dy=sin(a)*len
      line(x,y,x+dx,y+dy,1.8*depth+1,tint(135))
      if(depth){
        for(let j=0;j<5;j++){
          const t=.44+j*.14,d=(j%2?1:-1)*(.18+rnd(.91))
          limb(x+dx*t,y+dy*t,a+d,len*(.46+rnd(.29)),depth-1)
        }
      }else{
        const shade=121+rnd(88)
        for(let j=0;j<8;j++){
          const t=rnd(1.24)
          leaf(x+t*dx,y+t*dy,a+rnd(3.6)-1.8,14+rnd(21),9+rnd(13),tint(shade+rnd(43)))
        }
      }
    }
    limb(256,504,-1.62,176,3)
    limb(257,398,-.75,142,2)
    limb(245,385,-2.16,132,2)
  }
  function meadow(bloom){
    for(let i=0;i<(bloom?19:73);i++){
      const d=rnd(2)-1,a=252+d*163,t=rnd()
      const h=(bloom?208:162)+(1-Math.abs(d))*228-rnd(136)
      const bend=d*68+rnd(89)-44
      const c=156+rnd(97)
      const bottom=bloom?'#6c775a':tint(c)
      const w=1.5+rnd(4)
      p.fillStyle=bottom
      p.beginPath()
      p.moveTo(a-w,512)
      p.quadraticCurveTo(a+bend*.08-w*.5,512-h*.82,a+bend,512-h)
      p.quadraticCurveTo(a+bend*.13+w*.5,512-h*.82,a+w,512)
      p.fill()
      if(bloom || t>.97){
        for(let k=0;k<11;k++){
          const z=k/13
          const x=a+bend*z*z,y=495-h*z
          const l=bloom?19:8
          leaf(x,y,-1.57+(k%2?1:-1)*(.21+rnd(1.11)),l+rnd(12),bloom?7:4,bloom?'#7b8d61':tint(214))
        }
        const drop=bloom?rnd(81)+32:33
        for(let k=0;k<11;k++){
          const z=k/11,x=a+bend+z*bend*.23,y=514-h-drop*z
          leaf(x,y,-1.5+(k%2?1:-1)*(.27+rnd(.71)),10+rnd(6),bloom?9:4,
            bloom?['#a45483','#c985ac','#ce9ab4','#e4bfd3'][Math.floor(rnd(4))]:'#f4d0a6')
        }
      }
    }
  }
  for(const [i,draw] of [branch,birch,()=>meadow(true),()=>meadow(false)].entries()){
    p.save()
    p.translate((i%2)*512,(i>>1)*512)
    p.beginPath()
    p.rect(5,5,502,502)
    p.clip()
    draw()
    p.restore()
  }
  const map=new T.CanvasTexture(paper)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
