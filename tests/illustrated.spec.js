import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld,step,decide} from '../public/sim.js'
import {startDemo} from '../public/control.js'

let server,base
const errors=[]
test.beforeAll(async()=>{
  server=makeServer({close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
})
test.beforeEach(async({page})=>{
  errors.length=0
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',req=>{if(req.url().includes('/api/'))errors.push(req.url())})
  const world=createWorld({count:10,seed:77,discovery:true})
  const rowan=world.agents[0]
  rowan.controlled=true
  step(world,0)
  expect(decide(world,0,{action:'publish',name:'Home',text:'Notice the colour of the berries.'})).toBe(true)
  rowan.journal.push({time:0,life:1,kind:'thought',source:'Local',text:'I remember the river.'})
  startDemo(world)
  // Older saves have no appearance option. A reload must use the live save.
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true}))
})
test.afterEach(()=>expect(errors).toEqual([]))

const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')))
const style=(page,key)=>page.locator('#avatarStyles [data-style="'+key+'"]')
async function choose(page,key){
  const button=style(page,key)
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('html')).toHaveAttribute('data-avatar-style',key)
  expect((await saved(page)).options.avatarStyle).toBe(key)
}
async function portrait(container){
  return container.locator('.portrait img').evaluate(async img=>{
    await img.decode()
    return img.currentSrc
  })
}
// Follow centers this resident. Sample live artwork, independent of the DOM
// portraits. The simulation clock and camera stay still between captures.
async function mapCrop(page){
  return page.locator('#scene').evaluate(async canvas=>{
    for(let i=0;i<4;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
    const sample=document.createElement('canvas')
    sample.width=sample.height=64
    sample.getContext('2d').drawImage(canvas,canvas.width/2-32,canvas.height/2-32,64,64,0,0,64,64)
    return sample.toDataURL()
  })
}

test('the appearance switch repaints the same village, persists and restores the original pixel art',async({page},info)=>{
  await page.setViewportSize({width:1400,height:940})
  await page.goto(base)
  const first=page.locator('.person').first()
  const original=await portrait(first)
  await expect(first.locator('.portrait img')).toHaveCSS('image-rendering','pixelated')
  await page.locator('#thoughts').click()
  const thought=page.locator('#mindList [data-person="0"]').first()
  const author=await portrait(thought)
  await page.locator('#settings').click()
  await expect(style(page,'pixel')).toHaveAttribute('aria-pressed','true')
  await expect(style(page,'detailed')).toContainText(/2D.*Detailed/i)
  await choose(page,'detailed')
  const detailed=await saved(page)
  expect(detailed.paused).toBe(true)
  expect(detailed.world.time).toBe(0)
  await page.locator('#close').click()
  await expect.poll(async()=>await portrait(thought)!==author).toBe(true)
  await expect(thought.locator('.portrait img')).not.toHaveCSS('image-rendering','pixelated')
  await page.locator('#library').click()
  const byline=page.locator('.library-writer[data-person="0"]').first()
  expect(await portrait(byline)!==author).toBe(true)
  await byline.click()
  const hero=page.locator('.hero')
  await expect(hero).toContainText('Rowan')
  const large=await portrait(hero)
  await page.locator('#follow').click()
  const painted=await mapCrop(page)
  await page.screenshot({path:info.outputPath('detailed-world.png')})
  await page.locator('#settings').click()
  await choose(page,'pixel')
  await page.locator('#close').click()
  expect((await saved(page)).world).toEqual(detailed.world)
  expect(await portrait(hero)!==large).toBe(true)
  expect(await mapCrop(page)!==painted).toBe(true)
  await page.locator('#back').click()
  expect(await portrait(first)===original).toBe(true)
  await page.locator('#settings').click()
  await choose(page,'detailed')
  await page.locator('#close').click()
  await expect.poll(async()=>await portrait(first)!==original).toBe(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-avatar-style','detailed')
  expect(await portrait(first)!==original).toBe(true)
  await page.locator('#add').click()
  await expect(page.locator('.person')).toHaveCount(11)
  const arrival=page.locator('.person').last()
  const arrivalImage=await portrait(arrival)
  expect(await portrait(first)!==arrivalImage).toBe(true)
  await page.locator('#settings').click()
  await choose(page,'pixel')
  await page.locator('#close').click()
  await expect.poll(async()=>await portrait(arrival)!==arrivalImage).toBe(true)
  await page.reload()
  expect(await portrait(first)===original).toBe(true)
})

test('Polish settings and the character preview fit a phone and share one style choice',async({page},info)=>{
  await page.setViewportSize({width:320,height:740})
  await page.goto(base)
  await page.locator('#languageToggle').click()
  await page.locator('#settings').click()
  await expect(style(page,'pixel')).toContainText(/2D.*pikselowa/i)
  await expect(style(page,'detailed')).toContainText(/2D.*szczegółowa/i)
  for(const key of ['pixel','detailed'])await expect(style(page,key).locator('canvas')).toBeVisible()
  const widthFits=()=>page.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1)
  await page.evaluate(()=>document.fonts.ready)
  expect(await widthFits()).toBe(true)
  await choose(page,'detailed')
  await page.screenshot({path:info.outputPath('choices-pl.png')})
  await page.locator('#close').click()
  await page.locator('#mobilePanel').click()
  await page.locator('.person').first().click()
  await page.locator('#inspectAvatar').click()
  await expect(page.locator('#avatarStudio')).toBeVisible()
  await expect(style(page,'detailed')).toHaveAttribute('aria-pressed','true')
  const preview=page.locator('#avatarPreview')
  await expect(preview).toBeVisible()
  await expect.poll(()=>preview.evaluate(canvas=>{
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
    return new Set(new Uint32Array(data.data.buffer)).size
  })).toBeGreaterThan(32)
  expect(await widthFits()).toBe(true)
  await page.screenshot({path:info.outputPath('studio-pl.png')})
  await page.locator('#avatarNext').click()
  await expect(preview).toHaveAccessibleName('Pip')
  await page.locator('#avatarTurn').click()
  for(const key of ['walk','rest']){
    const pose=page.locator('[data-pose="'+key+'"]')
    await pose.click()
    await expect(pose).toHaveAttribute('aria-pressed','true')
  }
  await page.locator('#avatarPrev').click()
  await expect(preview).toHaveAccessibleName('Rowan')
  await choose(page,'pixel')
  await page.locator('#close').click()
  await expect(page.locator('.hero')).toContainText('Rowan')
  await page.locator('#hide').click()
  await page.locator('#settings').click()
  await expect(style(page,'pixel')).toHaveAttribute('aria-pressed','true')
  await page.locator('#browseAvatars').click()
  await page.locator('#avatarBack').click()
  await expect(page.locator('#language')).toHaveValue('pl')
  expect((await saved(page)).world.time).toBe(0)
})

test('full-size illustrations retain silhouettes, movement, expressions and carried objects',async({page})=>{
  await page.goto(base)
  const art=await page.evaluate(async()=>{
    const {drawAvatar}=await import('./avatars.js')
    const {drawVillager}=await import('./sprites.js')
    const canvas=document.createElement('canvas')
    canvas.width=280
    canvas.height=320
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    // Leave room outside the design rectangle so cropped hats or boots are
    // distinguishable from a canvas that simply ends at the character's feet.
    function draw(index,pose={},style='detailed',paint=drawAvatar){
      ctx.clearRect(0,0,canvas.width,canvas.height)
      paint(ctx,index,140,300,10,pose,style)
      return ctx.getImageData(0,0,canvas.width,canvas.height).data
    }
    function hash(data){
      let digest=0
      for(const pixel of new Uint32Array(data.buffer))digest=Math.imul(digest,31)^pixel
      return digest
    }
    const ids=new Set()
    const clipped=[]
    for(let id=0;id<11;id++){
      for(const direction of ['down','up']){
        const data=draw(id,{direction})
        ids.add(hash(data))
        let left=canvas.width,top=canvas.height,right=0,bottom=0
        for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
          if(data[4*(y*canvas.width+x)+3]<64)continue
          left=Math.min(x,left)
          right=Math.max(x,right)
          top=Math.min(y,top)
          bottom=Math.max(y,bottom)
        }
        if(left<=20 || right>=259 || top<=20 || bottom>300 || bottom<280)
          clipped.push({id,direction,left,right,top,bottom})
      }
    }
    const frame=pose=>hash(draw(0,pose))
    const distinct=frames=>new Set(frames.map(frame)).size
    const walking=Array.from({length:9},(_,i)=>({direction:'right',walking:true,time:i*.07}))
    const classic=hash(draw(0,{},'pixel',drawVillager))
    return {clipped,identities:ids.size,
      directions:distinct(['left','right','up','down'].map(direction=>({direction}))),
      moods:distinct(['','sad','shocked','happy','dying'].map(expression=>({expression}))),
      poses:distinct([{}, {resting:true}, {carrying:'apple'}, {carrying:'wood'}]),
      stride:distinct(walking),
      pixelOriginal:hash(draw(0,{},'pixel'))===classic,
      detailedDistinct:frame({})!==classic}
  })
  expect(art.clipped).toEqual([])
  expect(art.identities).toBe(22)
  expect(art.directions).toBe(4)
  expect(art.moods).toBe(5)
  expect(art.poses).toBe(4)
  expect(art.stride).toBeGreaterThan(2)
  expect(art.pixelOriginal).toBe(true)
  expect(art.detailedDistinct).toBe(true)
})
