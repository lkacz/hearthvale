import {ALTAR,WELL,shelters} from './map.js'
import {HOUSING} from './housing.js'
import {deviceAt} from './industry.js'
import {chests} from './storage.js'
const {hypot,sin}=Math

export function populate(w,t,nodes,camps,radius,cx,cy,targets,at,box,visible,props,effects,resources,bounds,blocks){
  const place=props.place
  props.start()
  if(visible(WELL.x,WELL.y,133) && !blocks(WELL.x,0,WELL.y+37,40,107,74)){
    place('well',WELL.x,0,WELL.y)
    effects.shade(WELL.x,.6,WELL.y,83,68)
    effects.lamp(WELL.x-25,54,WELL.y+30,33)
  }
  if(visible(ALTAR.x,ALTAR.y,143) && !blocks(ALTAR.x,0,ALTAR.y+23,31,76,45)){
    const {x,y:z}=ALTAR
    place('altar',x,0,z)
    targets.push({...box(x,0,z,90,84,17),altar:true})
    effects.altar(x,z,w.altar?.lastAt)
  }
  for(const z of [230,716])if(visible(110,z,175))place('bridge',110,0,z)
  if(visible(1340,350,240)){
    place('garden',1322,0,292,0)
    place('garden',1358,0,405,1)
  }
  for(const h of [...shelters,...w.houses]){
    const x=h.x,z=h.y,big=!h.id
    if(!visible(x,z,big?325:173))continue
    const y=at(x,z),site=h.complete===false
    if(blocks(x,y,z-6,big?119:50,site?51:big?173:91,big?174:91)){
      place('site',x,y,z,0,big?1.95:1)
      continue
    }
    place(site?'site':big?'starter':'cottage',x,y,z,site?Math.floor(h.progress/HOUSING.seconds*4):'')
    const b=bounds(x,y,z,big?122:55,site?55:big?184:99,big?180:94)
    if(b)targets.push({...b,house:h})
    effects.shade(x,y+.6,z-(big?110:52),big?192:88,big?158:80)
    if(site)continue
    effects.hearth(x,y,z,big)
    const workshop=deviceAt(w,h.id||'s1')
    if(workshop){
      const dx=big?89:57
      place('workshop',x+dx,y,z,workshop)
      if(workshop==='mill'||workshop==='granary')place('rotor',x+dx,y+39,z+19,'',1,0,t*.84)
    }
  }
  for(const s of camps)if(visible(s.x,s.y)){
    const x=s.x-22,z=s.y,y=at(x,z)
    place('camp',x,y,z)
    effects.fire(x,y+21,z,1.5)
  }
  for(const s of chests(w,camps)){
    const x=s.x+(s.capacity===12?18:0),z=s.y
    if(!visible(x,z))continue
    const y=at(x,z)
    place('chest',x,y,z)
    targets.push({...box(x,y,z,54,39,9),chest:s})
    effects.shade(x,y+.7,z,32,24)
  }
  for(const n of nodes){
    const x=n.x,z=n.y
    if(!resources || !visible(x,z,54) || hypot(x-cx,z-cy)>radius)continue
    const y=at(x,z)
    const scale=n.amount?(n.dropped?.7:1.04):.39
    place('item',x,y,z,n.type,scale,.22*sin(n.x+n.y))
    effects.shade(x,y+.55,z,22*scale,17*scale)
    targets.push({...box(x,y,z,40*scale,33*scale,7),node:n})
  }
  props.finish()
}
