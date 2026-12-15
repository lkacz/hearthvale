import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

let server,base
const errors=[]
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')))
const choice=(page,key)=>page.locator('#avatarStyles [data-style="'+key+'"]')
const ready=page=>expect(page.locator('#world3d')).toHaveAttribute('data-ready','true',{timeout:30000})
test.use({
  locale:'pl-PL',viewport:{width:1280,height:800},
  launchOptions:{args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:[]}
})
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
  test.setTimeout(90000)
  errors.length=0
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error')errors.push(message.text().slice(0,200))
  })
  await page.route('**/api/**',route=>{
    errors.push(route.request().url())
    return route.abort()
  })
  const world=createWorld({count:5,seed:77,discovery:true})
  startDemo(world)
  // Two clearings at different depths make perspective distortion easy to detect.
  Object.assign(world.agents[0],{x:397,y:306})
  Object.assign(world.agents[1],{x:1081,y:695})
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true,options:{quality3d:'eco'}}))
  await page.goto(base)
})
test.afterEach(()=>expect(errors).toEqual([]))

async function switchTo(page,key){
  await page.locator('#settings').click()
  await choice(page,key).click()
  await expect(choice(page,key)).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('html')).toHaveAttribute('data-avatar-style',key)
  await page.locator('#close').click()
  const surface=page.locator('#world3d')
  if(key==='iso'||key==='3d'){
    await expect(surface).toHaveAttribute('data-projection',key==='iso'?'orthographic':'perspective',{timeout:30000})
    await ready(page)
  }else await expect(surface).toHaveCount(0)
}

test('Isometric is a fourth saved style in both languages and keeps the same paused village',async({page})=>{
  await page.locator('#settings').click()
  await expect(page.locator('#avatarStyles [data-style]')).toHaveCount(4)
  await expect(choice(page,'iso')).toContainText('3D – izometryczna')
  await expect.poll(()=>choice(page,'iso').locator('canvas').evaluate(canvas=>{
    const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
    return new Set(new Uint32Array(data.buffer)).size
  })).toBeGreaterThan(100)
  await page.locator('#close').click()
  await switchTo(page,'3d')
  const before=await saved(page)
  await switchTo(page,'iso')
  await page.locator('#lens').click()
  await expect(page.locator('#lensMap')).toHaveText('Układ mapy')
  await page.locator('#lensClassic').click()
  expect((await saved(page)).options).toMatchObject({avatarStyle:'iso',isoLayout:'classic'})
  await page.reload()
  await ready(page)
  await expect(page.locator('#world3d')).toHaveAttribute('data-projection','orthographic')
  await page.locator('#languageToggle').click()
  await page.locator('#lens').click()
  await expect(page.locator('#lensClassic')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#lensClassic')).toHaveText('Classic isometric')
  await page.locator('#hideLens').click()
  await page.locator('#settings').click()
  await page.locator('#browseAvatars').click()
  await expect(choice(page,'iso')).toContainText('3D – Isometric')
  await expect(choice(page,'iso')).toHaveAttribute('aria-pressed','true')
  await page.locator('#close').click()
  await switchTo(page,'3d')
  await switchTo(page,'detailed')
  await switchTo(page,'pixel')
  const after=await saved(page)
  expect(after.paused).toBe(true)
  expect(after.world).toEqual(before.world)
})

test('north-up 3D picks villagers and storage at the same map positions as 2D',async({page})=>{
  const scene=page.locator('#scene')
  await switchTo(page,'detailed')
  const {world}=await saved(page)
  const {x,y,width,height}=await scene.boundingBox()
  const scale=.88*Math.max(width/1536,height/1024)
  const pick=({x,y},dx=0,dy=0)=>scene.click({position:{
    x:width/2+(x-768)*scale+dx,
    y:height/2+(y-512)*scale+dy-9
  }})
  for(const key of ['detailed','iso']){
    if(key==='iso')await switchTo(page,key)
    for(const a of world.agents.slice(0,2)){
      await pick(a)
      await expect(page.locator('.hero')).toContainText(a.name)
      await page.locator('#back').click()
    }
    const chest=world.stores[0]
    await pick(chest)
    await expect(page.locator('#storage [data-chest="'+chest.id+'"]')).toHaveAttribute('aria-current','true')
    await page.locator('#close').click()
  }
  // Parallel rays should translate the whole village by the drag distance.
  await scene.hover()
  await page.mouse.down()
  await page.mouse.move(x+width/2+96,y+height/2+64)
  await page.mouse.up()
  await ready(page)
  await pick(world.agents[1],96,64)
  await expect(page.locator('.hero')).toContainText(world.agents[1].name)
  await page.locator('#back').click()
  await page.locator('#zoomIn').click()
  await ready(page)
  await page.keyboard.press('0')
  await ready(page)
  await pick(world.agents[0])
  await page.locator('#follow').click()
  await expect(page.locator('#follow')).toHaveClass(/\bon\b/)
  await scene.hover()
  await expect(scene).toHaveCSS('cursor','pointer')
  expect((await saved(page)).world.time).toBe(0)
})

test('classic isometric view turns by quarters and returns to the north-up map',async({page})=>{
  await switchTo(page,'iso')
  await page.locator('#lens').click()
  const bearing=page.locator('#bearing')
  await expect(bearing).toHaveText('0°')
  await page.locator('#lensClassic').click()
  await expect(bearing).toHaveText('45°')
  await expect(page.locator('#elevation')).toHaveText('35°')
  await page.keyboard.press('e')
  await expect(bearing).toHaveText('135°')
  await page.keyboard.press('q')
  await expect(bearing).toHaveText('45°')
  await page.locator('#hideLens').click()
  await expect(page.locator('#scene')).toBeFocused()
  await ready(page)
  // In the classic projection the ground axes run at ±30° on screen.
  const scene=page.locator('#scene')
  const {width,height}=await scene.boundingBox()
  const scale=.88*Math.max(width/1536,height/1024)
  const rowan=(await saved(page)).world.agents[0]
  const dx=rowan.x-768,dy=rowan.y-512
  await scene.click({position:{
    x:width/2+(dx-dy)*scale/Math.sqrt(2),
    y:height/2+(dx+dy)*scale/Math.sqrt(6)-9
  }})
  await expect(page.locator('.hero')).toContainText(rowan.name)
  await page.locator('#back').click()
  await page.locator('#lens').click()
  await page.locator('#lensMap').click()
  await expect(bearing).toHaveText('0°')
  await page.locator('#lensClassic').click()
  await page.locator('#lensHome').click()
  await expect(bearing).toHaveText('0°')
  await page.locator('#hideLens').click()
  await page.keyboard.press('e')
  await page.keyboard.press('0')
  await page.locator('#lens').click()
  await expect(bearing).toHaveText('0°')
  await expect(page.locator('#world3d')).toHaveAttribute('data-projection','orthographic')
})
