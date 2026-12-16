import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

test('both 2D modes show the ride, animate by distance and preserve cargo and rider identity',async({page})=>{
  const server=makeServer({close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const world=createWorld({count:2,seed:77})
    world.agents[0].inventory={bicycle:1,apple:1}
    world.agents[1].sledRemaining=100
    startDemo(world)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.addInitScript(saved=>localStorage.setItem('hearthvale.v1',saved),JSON.stringify({world,paused:true}))
    await page.goto('http://127.0.0.1:'+server.address().port)
    await expect(page.locator('.person')).toHaveCount(2)
    const images=await page.evaluate(async()=>{
      const {drawAvatar}=await import('./avatars.js')
      const {drawIcon}=await import('./sprites.js')
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=256
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      function hash(paint,strip=0){
        ctx.clearRect(0,0,256,256)
        paint()
        const data=ctx.getImageData(0,strip,256,256-strip).data
        let n=0
        for(const v of new Uint32Array(data.buffer))n=Math.imul(n,31)^v
        return n
      }
      return ['pixel','detailed'].map(style=>{
        const draw=(options,id=1,strip=0)=>hash(()=>drawAvatar(ctx,id,128,245,6,
          {direction:'right',walking:true,time:1,distance:0,...options},style),strip)
        const modes=['bicycle','sled']
        return {
          onFoot:draw({}),
          icons:modes.map(item=>hash(()=>drawIcon(ctx,item,0,0,64,style))),
          rides:modes.map(vehicle=>({
            poses:['right','up','left','down'].map(direction=>draw({vehicle,direction})),
            // Look below the torso so breathing and blinking are irrelevant.
            phases:[0,7,18,31].map(distance=>draw({vehicle,distance},1,182)),
            cargo:draw({vehicle,carrying:'apple'}),
            sameItem:draw({vehicle,carrying:vehicle}),
            other:draw({vehicle},2),
            still:draw({vehicle,time:1.2},1,182)
          }))
        }
      })
    })
    for(const {onFoot,icons,rides} of images){
      expect(new Set([0,...icons]).size).toBe(3)
      expect(new Set([onFoot,...rides.flatMap(r=>r.poses)]).size).toBe(9)
      for(const ride of rides){
        const pose=ride.poses[0]
        expect(new Set(ride.phases).size).toBeGreaterThan(2)
        expect(ride.still).toBe(ride.phases[0])
        expect(ride.sameItem).toBe(pose)
        expect(ride.cargo).not.toBe(pose)
        expect(ride.other).not.toBe(pose)
      }
    }
    expect(images[0].icons[0]).not.toBe(images[1].icons[0])
    expect(errors).toEqual([])
  }finally{
    server.closeAllConnections()
    await new Promise(resolve=>server.close(resolve))
  }
})
