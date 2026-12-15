import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'

test('the atlas locates the altar without disclosing its effect, and fitted machinery is visible',async({page})=>{
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const server=makeServer({async status(){return {available:false,signedIn:false}},close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const world=createWorld({count:3,seed:42})
    world.workshops={s1:{mill:{builder:0,time:0,uses:0}}}
    await page.addInitScript(saved=>localStorage.setItem('hearthvale.v1',saved),JSON.stringify({world,paused:true}))
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.locator('#atlas').click()
    await expect(page.locator('#altarPin')).toHaveText('Altar')
    await page.locator('#altarPin').click()
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    await page.locator('#scene').hover()
    await expect(page.locator('#hint')).toHaveText('Altar')
    await page.locator('#languageToggle').click()
    await page.locator('#atlas').click()
    await expect(page.locator('#altarPin')).toHaveText('Ołtarz')
    await page.locator('#altarPin').click()
    await page.locator('#scene').click()
    await expect(page.locator('#hint')).toHaveText('Ołtarz')
    await page.locator('#stock').click()
    await page.locator('#inspectHomes').click()
    await expect(page.locator('#housing [data-site=s1]')).toContainText('Młyn')
    const art=await page.evaluate(async()=>{
      const {drawIcon}=await import('/sprites.js')
      const {altarLights}=await import('/altar-view.js')
      const {ALTAR}=await import('/map.js')
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
      canvas.width=canvas.height=16
      const icons=new Set([canvas.toDataURL()])
      for(const type of ['amber','pearl','ore','cart','mill','pump','altar']){
        ctx.clearRect(0,0,16,16)
        drawIcon(ctx,type,0,0,16)
        icons.add(canvas.toDataURL())
      }
      canvas.width=canvas.height=240
      ctx.translate(120-ALTAR.x,120-ALTAR.y)
      function glow(lastAt){
        ctx.clearRect(ALTAR.x-120,ALTAR.y-120,240,240)
        altarLights(ctx,10,lastAt)
        return canvas.toDataURL()
      }
      const idle=glow()
      return {unique:icons.size-1,burst:idle!==glow(9.5),faded:idle===glow(5)}
    })
    expect(art).toEqual({unique:7,burst:true,faded:true})
    expect(errors).toEqual([])
  }finally{
    server.closeAllConnections()
    await new Promise(r=>server.close(r))
  }
})
